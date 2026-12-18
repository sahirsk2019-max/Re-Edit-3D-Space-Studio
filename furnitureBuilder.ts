import * as THREE from 'three';
import type { FurnitureItem, StyleDefinition } from '../types/studio';
import { createArtworkTexture, createRugTexture } from './proceduralTextures';

function createRoundedBoxGeometry(width: number, height: number, depth: number, radius = 0.04, bevel = 0.025) {
  const w = Math.max(0.05, width - bevel * 2);
  const d = Math.max(0.05, depth - bevel * 2);
  const r = Math.min(radius, w * 0.4, d * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r);
  shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r);
  shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, height - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}

function addShadowDisc(
  group: THREE.Group,
  width: number,
  depth: number,
  shadowTex: THREE.CanvasTexture
) {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.15, depth * 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.004;
  plane.userData.nonSelectable = true;
  group.add(plane);
}

function tagSelectable(group: THREE.Group, itemId: string) {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.nonSelectable) {
      child.userData.furnitureId = itemId;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export interface BuiltFurnitureResult {
  group: THREE.Group;
  lampLights: THREE.PointLight[];
  lampEmissives: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function buildFurniturePiece(
  item: FurnitureItem,
  style: StyleDefinition,
  shadowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BuiltFurnitureResult {
  const group = new THREE.Group();
  group.name = item.id;
  group.position.set(item.x, 0, item.z);
  group.rotation.y = item.rotationY;
  group.scale.setScalar(item.scale);
  group.visible = item.visible;

  const lampLights: THREE.PointLight[] = [];
  const lampEmissives: THREE.MeshStandardMaterial[] = [];
  const texturesToDispose: THREE.Texture[] = [];

  const upholsteryMat = new THREE.MeshPhysicalMaterial({
    color: item.primaryColor || style.upholsteryColor,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.5,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffffff),
  });

  const accentFabricMat = new THREE.MeshPhysicalMaterial({
    color: style.accentColor,
    roughness: 0.86,
    metalness: 0.02,
    sheen: 0.4,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: item.type === 'credenza' || item.type === 'nightstand' || item.type === 'dining_table'
      ? item.primaryColor || style.woodColor
      : item.accentColor || style.woodColor,
    roughness: 0.52,
    metalness: 0.04,
  });

  const metalMat = new THREE.MeshPhysicalMaterial({
    color: style.metalColor,
    roughness: 0.24,
    metalness: 0.9,
    anisotropy: 0.75,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: item.primaryColor || style.stoneColor,
    roughness: 0.38,
    metalness: 0.04,
  });

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: '#EAE6DE',
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.6,
  });

  switch (item.type) {
    case 'area_rug': {
      const rugTex = createRugTexture(
        item.primaryColor || style.rugColor,
        item.accentColor || style.accentColor,
        maxAnisotropy
      );
      texturesToDispose.push(rugTex);
      const rugMat = new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.95,
        metalness: 0.0,
      });
      const rugGeo = createRoundedBoxGeometry(3.1, 0.022, 2.25, 0.04, 0.008);
      const rugMesh = new THREE.Mesh(rugGeo, rugMat);
      rugMesh.position.y = 0.015;
      rugMesh.castShadow = false;
      rugMesh.receiveShadow = true;
      rugMesh.userData.furnitureId = item.id;
      group.add(rugMesh);

      // Trim border tassels on two ends
      const fringeMat = new THREE.MeshStandardMaterial({
        color: item.accentColor || style.accentColor,
        roughness: 0.96,
      });
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 2.2), fringeMat);
        strip.position.set(side * 1.56, 0.016, 0);
        strip.userData.furnitureId = item.id;
        group.add(strip);
      }
      break;
    }

    case 'sofa': {
      addShadowDisc(group, 2.5, 1.05, shadowTex);
      // 4 tapered legs + timber plinth
      const plinth = new THREE.Mesh(createRoundedBoxGeometry(2.36, 0.08, 0.88, 0.03, 0.01), woodMat);
      plinth.position.y = 0.14;
      group.add(plinth);

      for (const lx of [-1.05, 1.05]) {
        for (const lz of [-0.34, 0.34]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.14, 12), woodMat);
          leg.position.set(lx, 0.07, lz);
          group.add(leg);
        }
      }

      // Main back & arm shell
      const backFrame = new THREE.Mesh(createRoundedBoxGeometry(2.38, 0.56, 0.22, 0.05, 0.02), upholsteryMat);
      backFrame.position.set(0, 0.21, -0.34);
      group.add(backFrame);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(createRoundedBoxGeometry(0.22, 0.42, 0.92, 0.05, 0.02), upholsteryMat);
        arm.position.set(side * 1.08, 0.21, 0.01);
        group.add(arm);
      }

      // 3 plush seat cushions
      for (let i = -1; i <= 1; i++) {
        const seat = new THREE.Mesh(createRoundedBoxGeometry(0.65, 0.17, 0.74, 0.04, 0.025), upholsteryMat);
        seat.position.set(i * 0.66, 0.22, 0.07);
        group.add(seat);

        const backCushion = new THREE.Mesh(
          createRoundedBoxGeometry(0.63, 0.34, 0.16, 0.04, 0.022),
          upholsteryMat
        );
        backCushion.position.set(i * 0.66, 0.38, -0.18);
        backCushion.rotation.x = -0.16;
        group.add(backCushion);
      }

      // 2 accent throw pillows
      for (const side of [-1, 1]) {
        const pillow = new THREE.Mesh(
          createRoundedBoxGeometry(0.32, 0.32, 0.11, 0.05, 0.02),
          accentFabricMat
        );
        pillow.position.set(side * 0.8, 0.42, -0.05);
        pillow.rotation.set(-0.22, side * -0.45, side * 0.15);
        group.add(pillow);
      }
      break;
    }

    case 'lounge_chair': {
      addShadowDisc(group, 0.9, 0.9, shadowTex);
      // Sled metal frame
      for (const side of [-1, 1]) {
        const railCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.36, 0.02, 0.36),
          new THREE.Vector3(side * 0.36, 0.02, -0.34),
          new THREE.Vector3(side * 0.36, 0.56, -0.34),
          new THREE.Vector3(side * 0.36, 0.56, 0.25),
        ]);
        const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.016, 10, false), metalMat);
        group.add(rail);
      }
      // Cross bars
      for (const cz of [-0.3, 0.3]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 10), metalMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 0.03, cz);
        group.add(bar);
      }

      const seat = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.15, 0.68, 0.05, 0.025), upholsteryMat);
      seat.position.set(0, 0.26, 0.02);
      seat.rotation.x = -0.08;
      group.add(seat);

      const back = new THREE.Mesh(createRoundedBoxGeometry(0.66, 0.42, 0.15, 0.05, 0.025), upholsteryMat);
      back.position.set(0, 0.38, -0.27);
      back.rotation.x = -0.24;
      group.add(back);

      // Timber armrest pads
      for (const side of [-1, 1]) {
        const pad = new THREE.Mesh(createRoundedBoxGeometry(0.07, 0.03, 0.42, 0.015, 0.008), woodMat);
        pad.position.set(side * 0.36, 0.57, -0.04);
        group.add(pad);
      }
      break;
    }

    case 'coffee_table': {
      addShadowDisc(group, 1.45, 0.9, shadowTex);
      const top = new THREE.Mesh(createRoundedBoxGeometry(1.32, 0.065, 0.78, 0.18, 0.02), stoneMat);
      top.position.y = 0.31;
      group.add(top);

      // Fluted twin pedestal cylinders
      for (const px of [-0.36, 0.36]) {
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.31, 20), stoneMat);
        ped.position.set(px, 0.155, 0);
        group.add(ped);
      }

      // Ceramic tray + stoneware vase + art book
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.025, 24), woodMat);
      tray.position.set(0.24, 0.385, 0.04);
      group.add(tray);

      const vasePoints = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.06, 0),
        new THREE.Vector2(0.085, 0.09),
        new THREE.Vector2(0.042, 0.2),
        new THREE.Vector2(0.052, 0.24),
        new THREE.Vector2(0.038, 0.24),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePoints, 24), ceramicMat);
      vase.position.set(0.21, 0.398, 0.02);
      group.add(vase);

      const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.24), accentFabricMat);
      book1.position.set(-0.28, 0.39, -0.05);
      book1.rotation.y = 0.18;
      group.add(book1);

      const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.21), stoneMat);
      book2.position.set(-0.28, 0.422, -0.05);
      book2.rotation.y = 0.06;
      group.add(book2);
      break;
    }

    case 'credenza': {
      addShadowDisc(group, 2.2, 0.58, shadowTex);
      // Legs
      for (const lx of [-0.92, 0.92]) {
        for (const lz of [-0.16, 0.16]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.18, 10), metalMat);
          leg.position.set(lx, 0.09, lz);
          group.add(leg);
        }
      }
      // Cabinet body
      const body = new THREE.Mesh(createRoundedBoxGeometry(2.08, 0.44, 0.46, 0.025, 0.012), woodMat);
      body.position.y = 0.18;
      group.add(body);

      // 4 front doors + brass pulls
      const doorMat = woodMat.clone();
      doorMat.roughness = 0.62;
      for (let i = 0; i < 4; i++) {
        const dx = -0.76 + i * 0.506;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.39, 0.02), doorMat);
        door.position.set(dx, 0.4, 0.235);
        group.add(door);

        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.1, 0.022), metalMat);
        pull.position.set(dx + (i % 2 === 0 ? 0.19 : -0.19), 0.41, 0.25);
        group.add(pull);
      }

      // Sculptural bowl + stack of design books on top
      const bowlPts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.09, 0.01),
        new THREE.Vector2(0.16, 0.075),
        new THREE.Vector2(0.145, 0.075),
        new THREE.Vector2(0.08, 0.02),
        new THREE.Vector2(0, 0.015),
      ];
      const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 24), ceramicMat);
      bowl.position.set(0.45, 0.62, 0);
      group.add(bowl);

      const artBook = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.26), accentFabricMat);
      artBook.position.set(-0.48, 0.64, 0.02);
      group.add(artBook);
      break;
    }

    case 'floor_lamp': {
      addShadowDisc(group, 0.5, 0.5, shadowTex);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 24), stoneMat);
      base.position.y = 0.025;
      group.add(base);

      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.05, 0),
        new THREE.Vector3(0, 1.45, 0),
        new THREE.Vector3(0.14, 1.88, 0),
        new THREE.Vector3(0.38, 1.94, 0),
        new THREE.Vector3(0.5, 1.72, 0),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 32, 0.015, 10, false), metalMat);
      group.add(stem);

      const shadeMat = new THREE.MeshStandardMaterial({
        color: item.accentColor || '#F4EFE4',
        roughness: 0.78,
        emissive: new THREE.Color('#FFCF8B'),
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      });
      lampEmissives.push(shadeMat);

      const shadePts = [
        new THREE.Vector2(0.16, 0),
        new THREE.Vector2(0.21, 0.06),
        new THREE.Vector2(0.19, 0.22),
        new THREE.Vector2(0.08, 0.28),
      ];
      const shade = new THREE.Mesh(new THREE.LatheGeometry(shadePts, 24), shadeMat);
      shade.position.set(0.5, 1.44, 0);
      group.add(shade);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe6b8 })
      );
      bulb.position.set(0.5, 1.56, 0);
      group.add(bulb);

      const ptLight = new THREE.PointLight(0xffcf8b, 0.8, 5.5, 2);
      ptLight.position.set(0.5, 1.45, 0);
      group.add(ptLight);
      lampLights.push(ptLight);
      break;
    }

    case 'indoor_plant': {
      addShadowDisc(group, 0.7, 0.7, shadowTex);
      const planterPts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.18, 0),
        new THREE.Vector2(0.24, 0.22),
        new THREE.Vector2(0.22, 0.44),
        new THREE.Vector2(0.19, 0.44),
      ];
      const planter = new THREE.Mesh(new THREE.LatheGeometry(planterPts, 24), stoneMat);
      group.add(planter);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.185, 0.185, 0.04, 18),
        new THREE.MeshStandardMaterial({ color: '#3B2F27', roughness: 0.96 })
      );
      soil.position.y = 0.4;
      group.add(soil);

      const trunkMat = new THREE.MeshStandardMaterial({ color: '#6E5A47', roughness: 0.88 });
      const branches = [
        [new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0.04, 0.95, 0.02), new THREE.Vector3(0.14, 1.45, 0.08)],
        [new THREE.Vector3(0.02, 0.78, 0), new THREE.Vector3(-0.12, 1.22, -0.06), new THREE.Vector3(-0.22, 1.62, -0.1)],
        [new THREE.Vector3(0.01, 0.92, 0.01), new THREE.Vector3(0.02, 1.38, -0.12), new THREE.Vector3(0.08, 1.78, -0.18)],
      ];
      branches.forEach((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.022, 8, false), trunkMat);
        group.add(branch);
      });

      // Instanced leaves for crisp architectural canopy
      const leafGeo = new THREE.SphereGeometry(0.085, 8, 6);
      leafGeo.scale(1.4, 0.25, 0.75);
      const leafMat = new THREE.MeshStandardMaterial({
        color: item.primaryColor || '#53664F',
        roughness: 0.68,
      });
      const leafCount = 34;
      const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      for (let i = 0; i < leafCount; i++) {
        const angle = (i / leafCount) * Math.PI * 6;
        const radius = 0.08 + ((i * 7) % 10) * 0.028;
        const h = 1.18 + (i / leafCount) * 0.68;
        dummy.position.set(Math.cos(angle) * radius, h, Math.sin(angle) * radius);
        dummy.rotation.set(((i % 5) - 2) * 0.22, angle, ((i % 3) - 1) * 0.28);
        const s = 0.8 + ((i * 3) % 5) * 0.1;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
        tint.set(item.primaryColor || '#53664F').offsetHSL(0, 0, ((i % 4) - 1.5) * 0.03);
        leaves.setColorAt(i, tint);
      }
      leaves.instanceMatrix.needsUpdate = true;
      if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
      leaves.computeBoundingSphere();
      if (!isSoftwareGl) leaves.castShadow = true;
      group.add(leaves);
      break;
    }

    case 'dining_table': {
      addShadowDisc(group, 2.55, 1.35, shadowTex);
      const top = new THREE.Mesh(createRoundedBoxGeometry(2.35, 0.055, 1.05, 0.08, 0.015), woodMat);
      top.position.y = 0.72;
      group.add(top);

      // Twin architectural trestle legs
      for (const px of [-0.72, 0.72]) {
        const legSlab = new THREE.Mesh(createRoundedBoxGeometry(0.14, 0.72, 0.68, 0.03, 0.01), woodMat);
        legSlab.position.set(px, 0, 0);
        group.add(legSlab);
      }
      const stretcher = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.09), woodMat);
      stretcher.position.set(0, 0.24, 0);
      group.add(stretcher);

      // 6 dining chairs (3 per side)
      const chairMat = new THREE.MeshPhysicalMaterial({
        color: item.accentColor || style.upholsteryColor,
        roughness: 0.84,
        sheen: 0.4,
      });
      for (const side of [-1, 1]) {
        for (const cx of [-0.72, 0, 0.72]) {
          const chair = new THREE.Group();
          chair.position.set(cx, 0, side * 0.64);
          chair.rotation.y = side === 1 ? Math.PI : 0;

          for (const lx of [-0.2, 0.2]) {
            for (const lz of [-0.2, 0.2]) {
              const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.45, 8), woodMat);
              leg.position.set(lx, 0.225, lz);
              chair.add(leg);
            }
          }
          const seat = new THREE.Mesh(createRoundedBoxGeometry(0.46, 0.06, 0.45, 0.04, 0.012), chairMat);
          seat.position.y = 0.44;
          chair.add(seat);

          const back = new THREE.Mesh(createRoundedBoxGeometry(0.45, 0.34, 0.06, 0.04, 0.012), chairMat);
          back.position.set(0, 0.5, -0.2);
          back.rotation.x = -0.1;
          chair.add(back);

          group.add(chair);
        }
      }

      // Centerpiece ceramic vessel
      const centerVase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 20), ceramicMat);
      centerVase.position.set(0, 0.88, 0);
      group.add(centerVase);
      break;
    }

    case 'platform_bed': {
      addShadowDisc(group, 2.35, 2.05, shadowTex);
      // Timber platform frame
      const frame = new THREE.Mesh(createRoundedBoxGeometry(1.88, 0.22, 2.18, 0.04, 0.015), woodMat);
      frame.position.y = 0.08;
      group.add(frame);

      for (const lx of [-0.82, 0.82]) {
        for (const lz of [-0.96, 0.96]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.08, 10), woodMat);
          leg.position.set(lx, 0.04, lz);
          group.add(leg);
        }
      }

      // Channel-tufted headboard
      const headboard = new THREE.Mesh(createRoundedBoxGeometry(1.96, 1.05, 0.14, 0.04, 0.02), upholsteryMat);
      headboard.position.set(0, 0.08, -1.04);
      group.add(headboard);

      // Mattress + duvet
      const mattressMat = new THREE.MeshStandardMaterial({ color: '#F2EFEA', roughness: 0.9 });
      const mattress = new THREE.Mesh(createRoundedBoxGeometry(1.74, 0.24, 1.98, 0.05, 0.02), mattressMat);
      mattress.position.set(0, 0.28, 0.04);
      group.add(mattress);

      const duvet = new THREE.Mesh(createRoundedBoxGeometry(1.8, 0.18, 1.38, 0.06, 0.025), upholsteryMat);
      duvet.position.set(0, 0.37, 0.34);
      group.add(duvet);

      // 4 sleeping & accent pillows
      for (const px of [-0.44, 0.44]) {
        const pBack = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.16, 0.42, 0.06, 0.025), mattressMat);
        pBack.position.set(px, 0.52, -0.74);
        pBack.rotation.x = 0.24;
        group.add(pBack);

        const pFront = new THREE.Mesh(createRoundedBoxGeometry(0.54, 0.14, 0.34, 0.05, 0.02), accentFabricMat);
        pFront.position.set(px, 0.5, -0.5);
        pFront.rotation.x = 0.32;
        group.add(pFront);
      }
      break;
    }

    case 'nightstand': {
      addShadowDisc(group, 0.6, 0.5, shadowTex);
      const body = new THREE.Mesh(createRoundedBoxGeometry(0.52, 0.44, 0.42, 0.025, 0.012), woodMat);
      body.position.y = 0.08;
      group.add(body);

      for (const lx of [-0.21, 0.21]) {
        for (const lz of [-0.16, 0.16]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.08, 8), metalMat);
          leg.position.set(lx, 0.04, lz);
          group.add(leg);
        }
      }

      // Bedside ceramic lamp
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.18, 16), ceramicMat);
      lampBase.position.set(0, 0.61, 0);
      group.add(lampBase);

      const shadeMat = new THREE.MeshStandardMaterial({
        color: '#F4EFE4',
        roughness: 0.78,
        emissive: new THREE.Color('#FFCF8B'),
        emissiveIntensity: 0.3,
        side: THREE.DoubleSide,
      });
      lampEmissives.push(shadeMat);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.17, 18, 1, true), shadeMat);
      shade.position.set(0, 0.76, 0);
      group.add(shade);
      break;
    }

    case 'desk_set': {
      addShadowDisc(group, 1.75, 0.95, shadowTex);
      const top = new THREE.Mesh(createRoundedBoxGeometry(1.65, 0.05, 0.78, 0.03, 0.012), woodMat);
      top.position.y = 0.73;
      group.add(top);

      for (const lx of [-0.72, 0.72]) {
        for (const lz of [-0.3, 0.3]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.73, 10), metalMat);
          leg.position.set(lx, 0.365, lz);
          group.add(leg);
        }
      }

      // Monitor + brass task lamp
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.04), metalMat);
      stand.position.set(0, 0.85, -0.22);
      group.add(stand);

      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.36, 0.02),
        new THREE.MeshStandardMaterial({ color: '#1F2124', roughness: 0.25, metalness: 0.3 })
      );
      screen.position.set(0, 1.02, -0.21);
      group.add(screen);

      // Task chair
      const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16), metalMat);
      cBase.position.set(0, 0.02, 0.56);
      group.add(cBase);
      const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), metalMat);
      cStem.position.set(0, 0.23, 0.56);
      group.add(cStem);
      const cSeat = new THREE.Mesh(createRoundedBoxGeometry(0.5, 0.08, 0.48, 0.04, 0.015), upholsteryMat);
      cSeat.position.set(0, 0.43, 0.56);
      group.add(cSeat);
      const cBack = new THREE.Mesh(createRoundedBoxGeometry(0.46, 0.38, 0.08, 0.04, 0.015), upholsteryMat);
      cBack.position.set(0, 0.5, 0.78);
      group.add(cBack);
      break;
    }

    case 'wall_art': {
      const artTex = createArtworkTexture(style.artTheme, style.accentColor, maxAnisotropy);
      texturesToDispose.push(artTex);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.08, 0.045), woodMat);
      frame.position.y = 1.62;
      group.add(frame);

      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(1.38, 0.98),
        new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.82 })
      );
      canvas.position.set(0, 1.62, 0.025);
      group.add(canvas);
      break;
    }
  }

  tagSelectable(group, item.id);

  return {
    group,
    lampLights,
    lampEmissives,
    dispose: () => {
      texturesToDispose.forEach((t) => t.dispose());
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
