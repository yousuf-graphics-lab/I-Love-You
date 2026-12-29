import * as THREE from 'three';

export type Rng = () => number;

/** Small deterministic PRNG so the garden looks the same on every visit. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(arr: readonly T[], r: Rng): T {
  return arr[Math.min(arr.length - 1, Math.floor(r() * arr.length))];
}

export function between(r: Rng, a: number, b: number): number {
  return a + (b - a) * r();
}

/** Soft round sprite used for glows, fireflies and sparkles. */
export function radialTexture(inner = 'rgba(255,255,255,1)'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Shared heart-curve helper: returns true for points inside the heart implicit curve. */
export function heartField(x: number, y: number): number {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y;
}

/**
 * Samples a filled heart in unit coordinates (roughly x: -1.2..1.2, y: -1..1.2).
 * `edge` marks points near the outline so they can get a different flower.
 */
export function sampleHeart(step: number): { u: number; v: number; edge: boolean }[] {
  const out: { u: number; v: number; edge: boolean }[] = [];
  let row = 0;
  for (let v = -1.2; v <= 1.4; v += step * 0.87, row++) {
    const off = row % 2 ? step * 0.5 : 0;
    for (let u = -1.4 + off; u <= 1.4; u += step) {
      const f = heartField(u, v);
      if (f < 0) out.push({ u, v, edge: f > -0.22 });
    }
  }
  return out;
}
