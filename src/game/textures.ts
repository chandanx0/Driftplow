import * as THREE from 'three';
import type { BlockLayout } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Generates a crisp high-contrast base ground texture for a town block:
 * - Warm slate-charcoal cobblestone roads with subtle stone joints
 * - Golden-ochre dashed lane lines & crosswalk stripes
 * - Light stone curbs bordering every road
 * - Soft frosted courtyard stone / grass tint under snow yards
 */
export function createGroundTexture(layout: BlockLayout, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size, size);
  const scale = size / layout.worldSize;
  const half = layout.worldSize * 0.5;

  // Base winter meadow / yard soil beneath untouched outer snow
  ctx.fillStyle = '#c4d2df';
  ctx.fillRect(0, 0, size, size);

  // Subtle snowy grain across yard
  for (let i = 0; i < 1600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(130,152,175,0.14)';
    ctx.fillRect(px, py, 4, 4);
  }

  // First pass: raised stone curb borders slightly wider than road
  ctx.fillStyle = '#9aa6b5';
  for (const r of layout.roadRects) {
    const rx = (r.x - r.w * 0.5 + half) * scale;
    const rz = (r.z - r.d * 0.5 + half) * scale;
    ctx.fillRect(rx - 7, rz - 7, r.w * scale + 14, r.d * scale + 14);
  }

  // Second pass: deep rich slate cobblestone road surface so clearing snow pops brilliantly!
  for (const r of layout.roadRects) {
    const rx = (r.x - r.w * 0.5 + half) * scale;
    const rz = (r.z - r.d * 0.5 + half) * scale;
    ctx.fillStyle = '#364150';
    ctx.fillRect(rx, rz, r.w * scale, r.d * scale);
  }

  // Subtle cobblestone brick grid clipped inside roads
  ctx.save();
  ctx.beginPath();
  for (const r of layout.roadRects) {
    const rx = (r.x - r.w * 0.5 + half) * scale;
    const rz = (r.z - r.d * 0.5 + half) * scale;
    ctx.rect(rx, rz, r.w * scale, r.d * scale);
  }
  ctx.clip();

  const stoneW = 16;
  const stoneH = 10;
  for (let row = 0; row * stoneH < size; row++) {
    const offset = (row % 2) * (stoneW * 0.5);
    for (let col = -1; col * stoneW < size + stoneW; col++) {
      const sx = col * stoneW + offset;
      const sy = row * stoneH;
      const hash = Math.abs(Math.sin(row * 17.3 + col * 31.7) * 1000) % 1;
      if (hash > 0.55) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
      } else if (hash < 0.25) {
        ctx.fillStyle = 'rgba(15,23,34,0.12)';
      } else {
        ctx.fillStyle = 'rgba(180,200,220,0.03)';
      }
      ctx.fillRect(sx + 1, sy + 1, stoneW - 2, stoneH - 2);
    }
  }

  // Subtle warm-amber dashed road centerlines
  ctx.strokeStyle = 'rgba(239, 194, 96, 0.72)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 16]);
  for (const r of layout.roadRects) {
    if (r.w >= 11 && r.d >= 11) continue; // skip square plaza
    const cx = (r.x + half) * scale;
    const cz = (r.z + half) * scale;
    ctx.beginPath();
    if (r.w > r.d) {
      ctx.moveTo(cx - r.w * 0.42 * scale, cz);
      ctx.lineTo(cx + r.w * 0.42 * scale, cz);
    } else {
      ctx.moveTo(cx, cz - r.d * 0.42 * scale);
      ctx.lineTo(cx, cz + r.d * 0.42 * scale);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Subtle stone plaza inlay ring if central square exists
  const plaza = layout.roadRects.find((r) => r.w >= 11 && r.d >= 11);
  if (plaza) {
    const px = (plaza.x + half) * scale;
    const pz = (plaza.z + half) * scale;
    ctx.strokeStyle = 'rgba(218, 206, 184, 0.38)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(px, pz, 4.6 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(239, 194, 96, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, pz, 3.2 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle tileable snow micro-sparkle bump texture so sunlit snow feels crisp & powdery.
 */
export function createSnowBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 95 + Math.floor(Math.random() * 110);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Soft powdery drifts
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 14 + Math.random() * 34;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, 'rgba(215,215,215,0.18)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

/**
 * Generates a soft radial contact shadow disc texture for vehicles & props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(24, 38, 58, 0.55)');
  g.addColorStop(0.6, 'rgba(24, 38, 58, 0.22)');
  g.addColorStop(1, 'rgba(24, 38, 58, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Generates a crisp circular clockface texture for the town clocktower landmark.
 */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#333b4a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r0 = i % 3 === 0 ? 74 : 84;
    const r1 = 96;
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Cozy 4:20 winter afternoon hands
  ctx.strokeStyle = '#232833';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 48, cy + 28);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 12, cy - 68);
  ctx.stroke();

  ctx.fillStyle = '#c84b31';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
