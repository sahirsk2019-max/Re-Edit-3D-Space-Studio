import * as THREE from 'three';
import type { FloorMaterial, StyleDefinition } from '../types/studio';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return [200, 185, 165];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface FloorTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createFloorTextures(
  material: FloorMaterial,
  baseHex: string,
  maxAnisotropy: number,
  repeatX = 3,
  repeatY = 3
): FloorTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const [br, bg, bb] = hexToRgb(baseHex);
  const rand = seededRand(material.length * 97 + br);

  ctx.fillStyle = `rgb(${br}, ${bg}, ${bb})`;
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(145, 145, 145)';
  rCtx.fillRect(0, 0, size, size);

  if (material === 'oak_plank' || material === 'walnut_plank') {
    const plankCount = 6;
    const plankW = size / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const offset = Math.floor(rand() * 180);
      for (let seg = -1; seg < 2; seg++) {
        const y = seg * (size * 0.65) + offset;
        const h = size * 0.65;
        const delta = (rand() - 0.5) * 18;
        const r = Math.min(255, Math.max(0, Math.round(br + delta)));
        const g = Math.min(255, Math.max(0, Math.round(bg + delta * 0.9)));
        const b = Math.min(255, Math.max(0, Math.round(bb + delta * 0.75)));
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(i * plankW + 1, y + 1, plankW - 2, h - 2);

        const roughVal = Math.round(125 + rand() * 45);
        rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
        rCtx.fillRect(i * plankW + 1, y + 1, plankW - 2, h - 2);

        // Subtle wood grain lines
        ctx.strokeStyle = `rgba(${Math.max(0, r - 28)}, ${Math.max(0, g - 28)}, ${Math.max(0, b - 28)}, 0.16)`;
        ctx.lineWidth = 1;
        for (let gLine = 0; gLine < 10; gLine++) {
          const gx = i * plankW + 4 + rand() * (plankW - 8);
          ctx.beginPath();
          ctx.moveTo(gx, y + 2);
          ctx.bezierCurveTo(
            gx + (rand() - 0.5) * 6,
            y + h * 0.33,
            gx + (rand() - 0.5) * 6,
            y + h * 0.66,
            gx,
            y + h - 2
          );
          ctx.stroke();
        }
      }
      // Vertical plank seam
      ctx.fillStyle = `rgba(${Math.max(0, br - 55)}, ${Math.max(0, bg - 55)}, ${Math.max(0, bb - 55)}, 0.45)`;
      ctx.fillRect(i * plankW, 0, 2, size);
      rCtx.fillStyle = 'rgb(220, 220, 220)';
      rCtx.fillRect(i * plankW, 0, 2, size);
    }
  } else if (material === 'herringbone_oak') {
    const step = 64;
    for (let row = -2; row < size / step + 4; row++) {
      for (let col = -2; col < size / step + 4; col++) {
        const x = col * step;
        const y = row * step;
        const delta = (rand() - 0.5) * 16;
        const r = Math.min(255, Math.max(0, Math.round(br + delta)));
        const g = Math.min(255, Math.max(0, Math.round(bg + delta * 0.9)));
        const b = Math.min(255, Math.max(0, Math.round(bb + delta * 0.8)));

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((col + row) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(-step * 0.65, -step * 0.22, step * 1.3, step * 0.44);
        ctx.strokeStyle = `rgba(${Math.max(0, br - 45)}, ${Math.max(0, bg - 45)}, ${Math.max(0, bb - 45)}, 0.35)`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-step * 0.65, -step * 0.22, step * 1.3, step * 0.44);
        ctx.restore();

        const rv = Math.round(130 + rand() * 38);
        rCtx.save();
        rCtx.translate(x, y);
        rCtx.rotate((col + row) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rCtx.fillRect(-step * 0.65, -step * 0.22, step * 1.3, step * 0.44);
        rCtx.restore();
      }
    }
  } else if (material === 'limestone_tile') {
    const cols = 3;
    const rows = 4;
    const tileW = size / cols;
    const tileH = size / rows;
    for (let rIdx = 0; rIdx < rows; rIdx++) {
      const stagger = rIdx % 2 === 0 ? 0 : tileW * 0.5;
      for (let cIdx = -1; cIdx <= cols; cIdx++) {
        const tx = cIdx * tileW + stagger;
        const ty = rIdx * tileH;
        const delta = (rand() - 0.5) * 12;
        const r = Math.min(255, Math.max(0, Math.round(br + delta)));
        const g = Math.min(255, Math.max(0, Math.round(bg + delta)));
        const b = Math.min(255, Math.max(0, Math.round(bb + delta)));
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(tx + 2, ty + 2, tileW - 4, tileH - 4);

        // Mineral mottling
        for (let s = 0; s < 18; s++) {
          ctx.fillStyle = `rgba(${Math.max(0, r - 22)}, ${Math.max(0, g - 22)}, ${Math.max(0, b - 20)}, 0.14)`;
          ctx.beginPath();
          ctx.arc(
            tx + 8 + rand() * (tileW - 16),
            ty + 8 + rand() * (tileH - 16),
            2 + rand() * 8,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        const rv = Math.round(145 + rand() * 35);
        rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rCtx.fillRect(tx + 2, ty + 2, tileW - 4, tileH - 4);
      }
    }
  } else {
    // Polished concrete
    for (let i = 0; i < 240; i++) {
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgba(${Math.round(br + delta)}, ${Math.round(bg + delta)}, ${Math.round(bb + delta)}, 0.12)`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 8 + rand() * 32, 0, Math.PI * 2);
      ctx.fill();

      const rv = Math.round(85 + rand() * 50);
      rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.15)`;
      rCtx.beginPath();
      rCtx.arc(rand() * size, rand() * size, 10 + rand() * 30, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  return {
    map,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createWallPlasterTexture(baseHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [br, bg, bb] = hexToRgb(baseHex);
  const rand = seededRand(br * 13 + bg);

  ctx.fillStyle = `rgb(${br}, ${bg}, ${bb})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const delta = (rand() - 0.5) * 14;
    ctx.fillStyle = `rgba(${Math.min(255, Math.max(0, Math.round(br + delta)))}, ${Math.min(255, Math.max(0, Math.round(bg + delta)))}, ${Math.min(255, Math.max(0, Math.round(bb + delta)))}, 0.16)`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 12 + rand() * 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRugTexture(
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [pr, pg, pb] = hexToRgb(primaryHex);
  const [ar, ag, ab] = hexToRgb(accentHex);
  const rand = seededRand(pr + ag);

  ctx.fillStyle = `rgb(${pr}, ${pg}, ${pb})`;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven loop texture
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const n = (rand() - 0.5) * 16;
      ctx.fillStyle = `rgba(${Math.min(255, Math.max(0, Math.round(pr + n)))}, ${Math.min(255, Math.max(0, Math.round(pg + n)))}, ${Math.min(255, Math.max(0, Math.round(pb + n)))}, 0.6)`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Subtle geometric border inset
  ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.45)`;
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createArtworkTexture(
  theme: StyleDefinition['artTheme'],
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 384;
  const h = 288;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3F0EA';
  ctx.fillRect(0, 0, w, h);

  // Matte board inset
  ctx.fillStyle = '#E8E3D9';
  ctx.fillRect(24, 24, w - 48, h - 48);

  if (theme === 'monochrome') {
    ctx.fillStyle = '#2A2C2A';
    ctx.beginPath();
    ctx.arc(w * 0.42, h * 0.48, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6A6E6B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.6, h * 0.52, 52, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme === 'ochre_abstract') {
    ctx.fillStyle = '#8F6240';
    ctx.fillRect(58, 48, 125, h - 96);
    ctx.fillStyle = '#C9B59B';
    ctx.beginPath();
    ctx.arc(245, 145, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2D2A26';
    ctx.fillRect(198, 175, 108, 14);
  } else if (theme === 'botanical_ink') {
    ctx.strokeStyle = '#2C2F2B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.38, h - 38);
    ctx.quadraticCurveTo(w * 0.46, h * 0.48, w * 0.62, 52);
    ctx.stroke();
    ctx.fillStyle = '#526055';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.44 + i * 11, h * 0.68 - i * 24, 18, 8, i % 2 === 0 ? -0.6 : 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'terracotta_geo') {
    ctx.fillStyle = '#8C5230';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.55, 72, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#5B6A50';
    ctx.fillRect(w * 0.25, h * 0.58, w * 0.5, 42);
  } else {
    const grad = ctx.createLinearGradient(0, 30, 0, h - 30);
    grad.addColorStop(0, '#D4DCE0');
    grad.addColorStop(0.55, '#738592');
    grad.addColorStop(1, '#3E4B54');
    ctx.fillStyle = grad;
    ctx.fillRect(36, 36, w - 72, h - 72);
    ctx.fillStyle = accentHex;
    ctx.fillRect(36, h * 0.56, w - 72, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 18, 20, 0.36)');
  grad.addColorStop(0.55, 'rgba(18, 18, 20, 0.14)');
  grad.addColorStop(1, 'rgba(18, 18, 20, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}
