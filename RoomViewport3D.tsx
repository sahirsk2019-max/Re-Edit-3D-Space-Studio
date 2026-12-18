import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STYLE_DEFINITIONS } from '../data/presets';
import { buildFurniturePiece, type BuiltFurnitureResult } from '../three/furnitureBuilder';
import { createContactShadowTexture } from '../three/proceduralTextures';
import { buildArchitecturalRoom, type BuiltRoomResult } from '../three/roomBuilder';
import type { CameraPreset, RoomBlueprint, StyleId, TimeOfDay } from '../types/studio';

export interface RoomViewportHandle {
  captureSnapshot: () => string | null;
  resetCamera: () => void;
}

interface RoomViewport3DProps {
  blueprint: RoomBlueprint;
  activeStyle: StyleId;
  timeOfDay: TimeOfDay;
  cameraPreset: CameraPreset;
  selectedItemId: string | null;
  autoOrbit: boolean;
  useStylePaletteOnShell: boolean;
  onSelectItem: (id: string | null) => void;
  onUserCameraControl?: () => void;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function getCameraPresetVectors(
  preset: CameraPreset,
  blueprint: RoomBlueprint
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { width, depth, height } = blueprint.dimensions;
  switch (preset) {
    case 'corner':
      return {
        position: new THREE.Vector3(width * 0.68, height * 0.78, depth * 0.72),
        target: new THREE.Vector3(-0.2, height * 0.25, -0.25),
      };
    case 'topdown':
      return {
        position: new THREE.Vector3(0.01, Math.max(width, depth) * 1.48, 0.35),
        target: new THREE.Vector3(0, 0, 0),
      };
    case 'detail':
      return {
        position: new THREE.Vector3(width * 0.28, height * 0.42, depth * 0.36),
        target: new THREE.Vector3(-0.15, 0.48, -0.2),
      };
    case 'perspective':
    default:
      return {
        position: new THREE.Vector3(0, height * 0.48, depth * 0.76),
        target: new THREE.Vector3(0, height * 0.36, -depth * 0.16),
      };
  }
}

export const RoomViewport3D = forwardRef<RoomViewportHandle, RoomViewport3DProps>(
  function RoomViewport3D(
    {
      blueprint,
      activeStyle,
      timeOfDay,
      cameraPreset,
      selectedItemId,
      autoOrbit,
      useStylePaletteOnShell,
      onSelectItem,
      onUserCameraControl,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const onSelectItemRef = useRef(onSelectItem);
    onSelectItemRef.current = onSelectItem;
    const onUserCameraControlRef = useRef(onUserCameraControl);
    onUserCameraControlRef.current = onUserCameraControl;

    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      shadowTex: THREE.CanvasTexture;
      roomGroup: THREE.Group;
      furnitureGroup: THREE.Group;
      selectionRing: THREE.Mesh;
      keyLight: THREE.DirectionalLight;
      fillLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      roomResult: BuiltRoomResult | null;
      furnitureResults: BuiltFurnitureResult[];
      transitioning: boolean;
      autoOrbit: boolean;
      requestRender: () => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const eng = engineRef.current;
        if (!eng) return null;
        eng.renderer.render(eng.scene, eng.camera);
        try {
          return eng.renderer.domElement.toDataURL('image/jpeg', 0.92);
        } catch {
          return null;
        }
      },
      resetCamera: () => {
        const eng = engineRef.current;
        if (!eng) return;
        const { position, target } = getCameraPresetVectors(cameraPreset, blueprint);
        _targetPos.copy(position);
        _targetLook.copy(target);
        eng.transitioning = true;
        eng.requestRender();
      },
    }));

    // Initialize WebGLRenderer & Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EAEAE6');
      scene.fog = new THREE.FogExp2('#EAEAE6', 0.022);

      const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 60);
      const initCam = getCameraPresetVectors('perspective', blueprint);
      camera.position.copy(initCam.position);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      container.appendChild(renderer.domElement);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const maxAnisotropy = isSoftwareGl
        ? 1
        : Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(initCam.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 1.8;
      controls.maxDistance = 13.5;
      controls.minPolarAngle = 0.08;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.autoRotate = false;
      controls.autoRotateSpeed = 0.55;
      controls.update();

      // 3-Point Architectural Lighting
      const keyLight = new THREE.DirectionalLight('#FFF4E4', 1.65);
      keyLight.position.set(-5.5, 5.2, 2.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -5.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);
      scene.add(keyLight.target);

      const fillLight = new THREE.HemisphereLight('#E7EFF6', '#C9B9A6', 0.95);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight('#DDE8F2', 0.45);
      rimLight.position.set(5, 4, 6);
      scene.add(rimLight);

      const roomGroup = new THREE.Group();
      const furnitureGroup = new THREE.Group();
      scene.add(roomGroup);
      scene.add(furnitureGroup);

      const selectionRing = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.53, 40),
        new THREE.MeshBasicMaterial({
          color: '#1E3A34',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      selectionRing.rotation.x = -Math.PI / 2;
      selectionRing.position.y = 0.028;
      selectionRing.visible = false;
      scene.add(selectionRing);

      const shadowTex = createContactShadowTexture();

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const stateObj = {
        scene,
        camera,
        renderer,
        controls,
        isSoftwareGl,
        maxAnisotropy,
        shadowTex,
        roomGroup,
        furnitureGroup,
        selectionRing,
        keyLight,
        fillLight,
        rimLight,
        roomResult: null as BuiltRoomResult | null,
        furnitureResults: [] as BuiltFurnitureResult[],
        transitioning: false,
        autoOrbit: false,
        requestRender: () => {},
      };

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const delta = Math.min(0.1, (now - lastTime) / 1000);
          lastTime = now;

          let needsMore = false;
          if (stateObj.transitioning) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7.5, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7.5, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7.5, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7.5, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7.5, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7.5, delta);

            if (
              camera.position.distanceTo(_targetPos) < 0.015 &&
              controls.target.distanceTo(_targetLook) < 0.015
            ) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
              stateObj.transitioning = false;
            } else {
              needsMore = true;
            }
          }

          if (stateObj.autoOrbit && !isSoftwareGl) {
            needsMore = true;
          }

          controls.update();
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsMore) {
              requestRender();
            }
          };

          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      stateObj.requestRender = requestRender;
      engineRef.current = stateObj;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Raycasting for click-to-select furniture
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const handlePointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const handlePointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 6) return; // Dragged camera, not a click

        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(furnitureGroup.children, true);
        if (hits.length > 0) {
          const id = hits[0].object.userData.furnitureId as string | undefined;
          if (id) {
            onSelectItemRef.current(id);
            return;
          }
        }
        onSelectItemRef.current(null);
      };

      const handleControlsStart = () => {
        stateObj.transitioning = false;
        onUserCameraControlRef.current?.();
      };

      const handleControlsChange = () => {
        requestRender();
      };

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };

      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };

      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      controls.addEventListener('start', handleControlsStart);
      controls.addEventListener('change', handleControlsChange);
      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', handleControlsStart);
        controls.removeEventListener('change', handleControlsChange);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();

        stateObj.roomResult?.dispose();
        stateObj.furnitureResults.forEach((f) => f.dispose());
        selectionRing.geometry.dispose();
        (selectionRing.material as THREE.Material).dispose();
        shadowTex.dispose();
        envTexture.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Rebuild architectural room + furniture when blueprint, style, or shell palette changes
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      const styleDef = STYLE_DEFINITIONS[activeStyle] ?? STYLE_DEFINITIONS.nordic_minimal;

      // Clear previous room
      if (eng.roomResult) {
        eng.roomGroup.remove(eng.roomResult.group);
        eng.roomResult.dispose();
      }
      const nextRoom = buildArchitecturalRoom(
        blueprint,
        styleDef,
        useStylePaletteOnShell,
        eng.maxAnisotropy,
        eng.isSoftwareGl
      );
      eng.roomResult = nextRoom;
      eng.roomGroup.add(nextRoom.group);

      // Clear previous furniture
      eng.furnitureResults.forEach((f) => {
        eng.furnitureGroup.remove(f.group);
        f.dispose();
      });
      const builtFurniture = blueprint.furnitureLayout.map((item) => {
        const res = buildFurniturePiece(
          item,
          styleDef,
          eng.shadowTex,
          eng.maxAnisotropy,
          eng.isSoftwareGl
        );
        eng.furnitureGroup.add(res.group);
        return res;
      });
      eng.furnitureResults = builtFurniture;

      // Update selection ring position
      const selected = blueprint.furnitureLayout.find((i) => i.id === selectedItemId && i.visible);
      if (selected) {
        eng.selectionRing.position.set(selected.x, 0.028, selected.z);
        eng.selectionRing.visible = true;
      } else {
        eng.selectionRing.visible = false;
      }

      // Apply Time of Day lighting immediately
      const dir = blueprint.lighting.naturalDirection;
      const sunX = dir === 'left' ? -6.5 : dir === 'right' ? 6.5 : 0;
      const sunZ = dir === 'back' ? -6.5 : dir === 'front' ? 6.5 : 2.2;

      if (timeOfDay === 'morning') {
        eng.scene.background = new THREE.Color('#EAEAE6');
        (eng.scene.fog as THREE.FogExp2).color.set('#EAEAE6');
        eng.keyLight.color.set('#FFF7EB');
        eng.keyLight.intensity = 1.65 * blueprint.lighting.intensity;
        eng.keyLight.position.set(sunX, 5.8, sunZ);
        eng.fillLight.color.set('#EBF2F8');
        eng.fillLight.groundColor.set('#CFC3B3');
        eng.fillLight.intensity = 1.0;
        eng.rimLight.intensity = 0.45;
        eng.renderer.toneMappingExposure = 1.08;
        nextRoom.windowGlowMaterials.forEach((m) => m.color.set('#EDF3F7'));
        nextRoom.coveMaterials.forEach((m) => (m.emissiveIntensity = 0.25));
        builtFurniture.forEach((f) => {
          f.lampLights.forEach((l) => (l.intensity = 0.25));
          f.lampEmissives.forEach((m) => (m.emissiveIntensity = 0.15));
        });
      } else if (timeOfDay === 'afternoon') {
        eng.scene.background = new THREE.Color('#E6E2DA');
        (eng.scene.fog as THREE.FogExp2).color.set('#E6E2DA');
        eng.keyLight.color.set('#FFD8A6');
        eng.keyLight.intensity = 1.85 * blueprint.lighting.intensity;
        eng.keyLight.position.set(sunX * 1.1, 3.6, sunZ + 1.2);
        eng.fillLight.color.set('#DDE4EC');
        eng.fillLight.groundColor.set('#C5AE92');
        eng.fillLight.intensity = 0.82;
        eng.rimLight.intensity = 0.38;
        eng.renderer.toneMappingExposure = 1.05;
        nextRoom.windowGlowMaterials.forEach((m) => m.color.set('#F7E8D0'));
        nextRoom.coveMaterials.forEach((m) => (m.emissiveIntensity = 0.45));
        builtFurniture.forEach((f) => {
          f.lampLights.forEach((l) => (l.intensity = 0.65));
          f.lampEmissives.forEach((m) => (m.emissiveIntensity = 0.45));
        });
      } else {
        // Evening warm interior
        eng.scene.background = new THREE.Color('#D4D6DC');
        (eng.scene.fog as THREE.FogExp2).color.set('#D4D6DC');
        eng.keyLight.color.set('#8FA7C7');
        eng.keyLight.intensity = 0.45;
        eng.keyLight.position.set(sunX, 4.5, sunZ);
        eng.fillLight.color.set('#7A8BA3');
        eng.fillLight.groundColor.set('#6E5C4A');
        eng.fillLight.intensity = 0.62;
        eng.rimLight.intensity = 0.3;
        eng.renderer.toneMappingExposure = 1.15;
        nextRoom.windowGlowMaterials.forEach((m) => m.color.set('#445369'));
        nextRoom.coveMaterials.forEach((m) => (m.emissiveIntensity = 0.95));
        builtFurniture.forEach((f) => {
          f.lampLights.forEach((l) => (l.intensity = 2.6));
          f.lampEmissives.forEach((m) => (m.emissiveIntensity = 1.15));
        });
      }

      eng.requestRender();
    }, [blueprint, activeStyle, timeOfDay, selectedItemId, useStylePaletteOnShell]);

    // Smooth camera preset transitions
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const { position, target } = getCameraPresetVectors(cameraPreset, blueprint);
      _targetPos.copy(position);
      _targetLook.copy(target);
      eng.transitioning = true;
      eng.requestRender();
    }, [cameraPreset, blueprint.id]);

    // Auto-orbit toggle
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const allowOrbit = autoOrbit && !eng.isSoftwareGl;
      eng.autoOrbit = allowOrbit;
      eng.controls.autoRotate = allowOrbit;
      if (allowOrbit) {
        eng.requestRender();
      }
    }, [autoOrbit]);

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#EAEAE6]">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-100/95 text-zinc-800 p-8 text-center">
            <div className="max-w-md space-y-2">
              <p className="font-serif text-2xl">3D Viewport Paused</p>
              <p className="text-sm text-zinc-600">
                Graphics context was temporarily suspended. Reloading the scene automatically when ready.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
