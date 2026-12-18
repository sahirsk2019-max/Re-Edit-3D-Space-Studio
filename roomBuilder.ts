import * as THREE from 'three';
import type { DoorwayOpening, RoomBlueprint, StyleDefinition, WallSide, WindowOpening } from '../types/studio';
import { createFloorTextures, createWallPlasterTexture } from './proceduralTextures';

export interface BuiltRoomResult {
  group: THREE.Group;
  windowGlowMaterials: THREE.MeshBasicMaterial[];
  coveMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

interface WallOpening {
  kind: 'window' | 'doorway';
  start: number; // local horizontal start from -wallLen/2
  end: number;
  bottom: number;
  top: number;
  style?: WindowOpening['style'];
}

function buildWallWithOpenings(
  wallLength: number,
  wallHeight: number,
  thickness: number,
  openings: WallOpening[],
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  mullionMat: THREE.Material,
  glassMat: THREE.Material,
  skyBackdropMat: THREE.MeshBasicMaterial,
  wallSide: WallSide
): THREE.Group {
  const wallGroup = new THREE.Group();
  const halfL = wallLength / 2;

  // Sort openings left to right
  const sorted = [...openings].sort((a, b) => a.start - b.start);

  let cursor = -halfL;
  sorted.forEach((op) => {
    const start = Math.max(cursor, Math.min(halfL - 0.2, op.start));
    const end = Math.max(start + 0.2, Math.min(halfL, op.end));

    // Solid wall segment before opening
    if (start - cursor > 0.04) {
      const segW = start - cursor;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segW, wallHeight, thickness), wallMat);
      seg.position.set(cursor + segW / 2, wallHeight / 2, 0);
      seg.receiveShadow = true;
      seg.castShadow = true;
      wallGroup.add(seg);

      const base = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.11, thickness + 0.025), trimMat);
      base.position.set(cursor + segW / 2, 0.055, 0);
      wallGroup.add(base);
    }

    const opW = end - start;
    const opCenter = start + opW / 2;

    // Below sill
    if (op.bottom > 0.04) {
      const sillWall = new THREE.Mesh(new THREE.BoxGeometry(opW, op.bottom, thickness), wallMat);
      sillWall.position.set(opCenter, op.bottom / 2, 0);
      sillWall.receiveShadow = true;
      sillWall.castShadow = true;
      wallGroup.add(sillWall);

      const base = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.11, thickness + 0.025), trimMat);
      base.position.set(opCenter, 0.055, 0);
      wallGroup.add(base);
    }

    // Above header
    if (wallHeight - op.top > 0.04) {
      const hdrH = wallHeight - op.top;
      const hdrWall = new THREE.Mesh(new THREE.BoxGeometry(opW, hdrH, thickness), wallMat);
      hdrWall.position.set(opCenter, op.top + hdrH / 2, 0);
      hdrWall.receiveShadow = true;
      hdrWall.castShadow = true;
      wallGroup.add(hdrWall);
    }

    const opH = op.top - op.bottom;

    if (op.kind === 'window') {
      // Steel frame perimeter
      const frameDepth = thickness + 0.03;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.045, frameDepth), mullionMat);
      topBar.position.set(opCenter, op.top - 0.022, 0);
      wallGroup.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.05, frameDepth + 0.04), mullionMat);
      botBar.position.set(opCenter, op.bottom + 0.025, 0);
      wallGroup.add(botBar);

      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.045, opH, frameDepth), mullionMat);
        jamb.position.set(opCenter + side * (opW / 2 - 0.022), op.bottom + opH / 2, 0);
        wallGroup.add(jamb);
      }

      // Vertical & horizontal architectural mullions
      const mullions = opW > 2.2 ? 3 : 2;
      for (let m = 1; m < mullions; m++) {
        const mx = start + (opW * m) / mullions;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.026, opH, frameDepth * 0.7), mullionMat);
        bar.position.set(mx, op.bottom + opH / 2, 0);
        wallGroup.add(bar);
      }
      const transomY = op.bottom + opH * 0.65;
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.024, frameDepth * 0.7), mullionMat);
      hBar.position.set(opCenter, transomY, 0);
      wallGroup.add(hBar);

      // Glazing pane
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(opW - 0.06, opH - 0.06), glassMat);
      glass.position.set(opCenter, op.bottom + opH / 2, 0);
      wallGroup.add(glass);

      // Outdoor daylight glow card positioned just outside window
      const outDir = wallSide === 'back' ? -0.45 : -0.45;
      const skyCard = new THREE.Mesh(new THREE.PlaneGeometry(opW + 1.2, opH + 0.9), skyBackdropMat);
      skyCard.position.set(opCenter, op.bottom + opH / 2, outDir);
      wallGroup.add(skyCard);
    } else {
      // Doorway trim casing + shadowed hallway depth plane
      const jambDepth = thickness + 0.03;
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.055, opH, jambDepth), trimMat);
        jamb.position.set(opCenter + side * (opW / 2 - 0.027), op.bottom + opH / 2, 0);
        wallGroup.add(jamb);
      }
      const headerTrim = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.055, jambDepth), trimMat);
      headerTrim.position.set(opCenter, op.top - 0.027, 0);
      wallGroup.add(headerTrim);

      const hallShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(opW, opH),
        new THREE.MeshBasicMaterial({ color: '#C7C2B8' })
      );
      hallShadow.position.set(opCenter, op.bottom + opH / 2, -0.35);
      wallGroup.add(hallShadow);
    }

    cursor = end;
  });

  // Remaining solid wall after last opening
  if (halfL - cursor > 0.04) {
    const segW = halfL - cursor;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(segW, wallHeight, thickness), wallMat);
    seg.position.set(cursor + segW / 2, wallHeight / 2, 0);
    seg.receiveShadow = true;
    seg.castShadow = true;
    wallGroup.add(seg);

    const base = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.11, thickness + 0.025), trimMat);
    base.position.set(cursor + segW / 2, 0.055, 0);
    wallGroup.add(base);
  }

  return wallGroup;
}

export function buildArchitecturalRoom(
  blueprint: RoomBlueprint,
  style: StyleDefinition,
  useStylePaletteOnShell: boolean,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BuiltRoomResult {
  const group = new THREE.Group();
  const { width, depth, height } = blueprint.dimensions;
  const wallColor = useStylePaletteOnShell ? style.wallColor : blueprint.architecture.wallColor;
  const trimColor = useStylePaletteOnShell ? style.trimColor : blueprint.architecture.trimColor;
  const floorMatType = blueprint.architecture.floorMaterial;
  const floorColor = blueprint.architecture.floorColor;

  const floorTexSet = createFloorTextures(
    floorMatType,
    floorColor,
    maxAnisotropy,
    Math.max(2, Math.round(width / 1.8)),
    Math.max(2, Math.round(depth / 1.8))
  );
  const wallTex = createWallPlasterTexture(wallColor, maxAnisotropy);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexSet.map,
    roughnessMap: floorTexSet.roughnessMap,
    roughness: floorMatType === 'polished_concrete' ? 0.42 : 0.62,
    metalness: 0.04,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.55,
    metalness: 0.02,
  });

  const mullionMat = new THREE.MeshStandardMaterial({
    color: '#202224',
    roughness: 0.32,
    metalness: 0.78,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#E9F1F5',
    roughness: 0.06,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.25 : 1,
    ior: 1.5,
    depthWrite: false,
  });

  const skyBackdropMat = new THREE.MeshBasicMaterial({
    color: '#E8EFF2',
    side: THREE.DoubleSide,
  });
  const windowGlowMaterials = [skyBackdropMat];
  const coveMaterials: THREE.MeshStandardMaterial[] = [];

  // Floor slab
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.14, depth + 0.3), floorMat);
  floor.position.y = -0.07;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle architectural ceiling
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#F5F4F0',
    roughness: 0.92,
  });
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.12, depth + 0.3), ceilingMat);
  ceiling.position.y = height + 0.06;
  ceiling.receiveShadow = false;
  group.add(ceiling);

  if (blueprint.architecture.ceilingStyle === 'cove') {
    const coveMat = new THREE.MeshStandardMaterial({
      color: '#FFF6E5',
      emissive: new THREE.Color('#FFD9A0'),
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });
    coveMaterials.push(coveMat);
    const coveBorder = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.06, depth - 0.8), coveMat);
    coveBorder.position.y = height - 0.03;
    group.add(coveBorder);
  } else if (blueprint.architecture.ceilingStyle === 'beamed') {
    const beamMat = new THREE.MeshStandardMaterial({ color: style.woodColor, roughness: 0.6 });
    for (let i = -1; i <= 1; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.14), beamMat);
      beam.position.set(0, height - 0.07, i * (depth * 0.28));
      group.add(beam);
    }
  }

  // Group openings by wall
  const wallThickness = 0.16;
  const collectOpenings = (side: WallSide, wallLen: number): WallOpening[] => {
    const ops: WallOpening[] = [];
    blueprint.architecture.windows
      .filter((w) => w.wall === side)
      .forEach((w: WindowOpening) => {
        const center = w.offset * wallLen;
        ops.push({
          kind: 'window',
          start: center - w.width / 2,
          end: center + w.width / 2,
          bottom: w.sillHeight,
          top: Math.min(height - 0.18, w.sillHeight + w.height),
          style: w.style,
        });
      });
    blueprint.architecture.doorways
      .filter((d) => d.wall === side)
      .forEach((d: DoorwayOpening) => {
        const center = d.offset * wallLen;
        ops.push({
          kind: 'doorway',
          start: center - d.width / 2,
          end: center + d.width / 2,
          bottom: 0,
          top: Math.min(height - 0.2, d.height),
        });
      });
    return ops;
  };

  // Back wall (-Z)
  const backWall = buildWallWithOpenings(
    width + wallThickness * 2,
    height,
    wallThickness,
    collectOpenings('back', width),
    wallMat,
    trimMat,
    mullionMat,
    glassMat,
    skyBackdropMat,
    'back'
  );
  backWall.position.set(0, 0, -depth / 2 - wallThickness / 2);
  group.add(backWall);

  // Left wall (-X) - rotated +90 deg so local +Z points inward toward +X
  const leftWall = buildWallWithOpenings(
    depth,
    height,
    wallThickness,
    collectOpenings('left', depth),
    wallMat,
    trimMat,
    mullionMat,
    glassMat,
    skyBackdropMat,
    'left'
  );
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-width / 2 - wallThickness / 2, 0, 0);
  group.add(leftWall);

  // Right wall (+X) - rotated -90 deg so local +Z points inward toward -X
  const rightWall = buildWallWithOpenings(
    depth,
    height,
    wallThickness,
    collectOpenings('right', depth),
    wallMat,
    trimMat,
    mullionMat,
    glassMat,
    skyBackdropMat,
    'right'
  );
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(width / 2 + wallThickness / 2, 0, 0);
  group.add(rightWall);

  return {
    group,
    windowGlowMaterials,
    coveMaterials,
    dispose: () => {
      floorTexSet.dispose();
      wallTex.dispose();
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
