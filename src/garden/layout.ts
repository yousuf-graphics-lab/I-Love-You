import * as THREE from 'three';
import { DEFS, type FlowerSpot } from './flowers';
import { mulberry32, pick, sampleHeart, between, type Rng } from './utils';

export interface Tree {
  x: number;
  z: number;
  h: number;
  r: number;
}

export interface Blob {
  x: number;
  y: number;
  z: number;
  r: number;
  color: string;
}

export interface Branch {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  len: number;
  r: number;
}

export interface World {
  branches: Branch[];
  paths: THREE.BufferGeometry[];
  isBlocked: (x: number, z: number) => boolean;
  trees: Tree[];
  blobs: Blob[];
  bushes: Blob[];
  /** Canopy centres, used as spawn points for falling petals. */
  tops: THREE.Vector3[];
  /** Per blade: x, z, rotation, scale, shade (5 floats). */
  grass: Float32Array;
  spots: Record<string, FlowerSpot[]>;
  /** Finale heart in local space (x = across, y = up, z = 0), placed by `finalePos`. */
  finaleSpots: Record<string, FlowerSpot[]>;
  finalePos: THREE.Vector3;
  finaleTheta: number;
  secretHeartPos: THREE.Vector3;
  goldenSpots: THREE.Vector3[];
}

/** Ring around the centre where the love circle lives (keeps trees and beds away). */
/** Scale of the love circle relative to the first design (bigger = more flowers per letter). */
export const K = 1.4;
export const CIRCLE_RADIUS = 19.6 * K;
export const FINALE_POS = { x: -34, z: -59 };
export const SECRET_HEART = { x: -26, z: 55, s: 3.4 };
export const ENTRANCE_ARCH_Z = 44;

const GRID = 200; // covers [-100, 100] with 1-unit cells
const PATH_ANGLES = [30, 90, 150, 210, 270, 330];
const PATH_WIDTH = 2.6;

export function buildWorld(): World {
  const r = mulberry32(90210);

  // ----- Paths -------------------------------------------------------------
  const grid = new Uint8Array(GRID * GRID);
  const isPath = (x: number, z: number): boolean => {
    const ix = Math.floor(x + 100);
    const iz = Math.floor(z + 100);
    return ix >= 0 && ix < GRID && iz >= 0 && iz < GRID && grid[iz * GRID + ix] === 1;
  };

  const paths: THREE.BufferGeometry[] = [];
  PATH_ANGLES.forEach((deg, k) => {
    const a = (deg * Math.PI) / 180;
    const phase = k * 1.37;
    const ctrl: THREE.Vector3[] = [];
    for (let rad = 28; rad <= 104; rad += 4) {
      // Straight near the love circle, then gently winding further out.
      const t = Math.min(1, Math.max(0, (rad - 50) / 25));
      const lat = Math.sin(rad * 0.085 + phase) * 5 * t;
      ctrl.push(new THREE.Vector3(Math.cos(a) * rad - Math.sin(a) * lat, 0, Math.sin(a) * rad + Math.cos(a) * lat));
    }
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const samples = curve.getSpacedPoints(360);
    for (const p of samples) {
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          if (dx * dx + dz * dz > 2.4 * 2.4) continue;
          const ix = Math.floor(p.x + dx + 100);
          const iz = Math.floor(p.z + dz + 100);
          if (ix >= 0 && ix < GRID && iz >= 0 && iz < GRID) grid[iz * GRID + ix] = 1;
        }
      }
    }
    paths.push(ribbon(samples, PATH_WIDTH, r));
  });

  // ----- Blocked zones (circle, finale heart, secret heart) ---------------
  const excl = [
    { x: 0, z: 0, r: 29 },
    { x: FINALE_POS.x, z: FINALE_POS.z, r: 17 },
    { x: SECRET_HEART.x, z: SECRET_HEART.z, r: 9 },
  ];
  const isBlocked = (x: number, z: number) => isPath(x, z) || excl.some((e) => (x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r);

  // ----- Trees -------------------------------------------------------------
  const trees: Tree[] = [];
  for (let tries = 0; tries < 4000 && trees.length < 90; tries++) {
    const a = r() * Math.PI * 2;
    const d = 33 + r() * 66;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isBlocked(x, z)) continue;
    if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 36)) continue;
    trees.push({ x, z, h: 4.2 + r() * 2.4, r: 0.8 + r() * 0.4 });
  }

  const blobs: Blob[] = [];
  const tops: THREE.Vector3[] = [];
  for (const t of trees) {
    tops.push(new THREE.Vector3(t.x, t.h + 2.2, t.z));
    for (let i = 0; i < 12; i++) {
      const ang = r() * Math.PI * 2;
      const rad = Math.sqrt(r());
      const green = r() < 0.14;
      const color = green ? pick(['#7fb86a', '#9ccf7e'], r) : r() < 0.7 ? pick(['#ffb7d0', '#ff9ec4', '#ffd1e3'], r) : pick(['#ffffff', '#ffeef5'], r);
      blobs.push({
        x: t.x + Math.cos(ang) * rad * 2.9,
        y: t.h + 1.5 + (r() - 0.35) * 2.2,
        z: t.z + Math.sin(ang) * rad * 2.9,
        r: 0.75 + r() * 0.6,
        color,
      });
    }
  }

  // ----- Bushes & grass ----------------------------------------------------
  const bushes: Blob[] = [];
  for (let tries = 0; tries < 2000 && bushes.length < 420; tries++) {
    const a = r() * Math.PI * 2;
    const d = 30 + Math.sqrt(r()) * 76;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isBlocked(x, z)) continue;
    const rad = 0.7 + r() * 0.6;
    bushes.push({ x, y: rad * 0.45, z, r: rad, color: pick(['#3f8a3f', '#4f9a45', '#2f7236', '#5aa85a'], r) });
  }

  const BLADES = 9000;
  const grass = new Float32Array(BLADES * 5);
  let gi = 0;
  for (let tries = 0; tries < BLADES * 3 && gi < BLADES; tries++) {
    const a = r() * Math.PI * 2;
    const d = 30 + Math.sqrt(r()) * 100;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isBlocked(x, z)) continue;
    grass[gi * 5] = x;
    grass[gi * 5 + 1] = z;
    grass[gi * 5 + 2] = r() * Math.PI * 2;
    grass[gi * 5 + 3] = 0.7 + r() * 0.8;
    grass[gi * 5 + 4] = r();
    gi++;
  }

  // ----- Flower patches (garden beds) --------------------------------------
  const spots: Record<string, FlowerSpot[]> = {};
  const push = (map: Record<string, FlowerSpot[]>, key: string, x: number, z: number, h: number, s: number, rr: Rng, tag?: FlowerSpot['tag']) => {
    const d = DEFS[key.split('|')[0]];
    const sp: FlowerSpot = {
      x,
      z,
      h,
      s,
      ry: rr() * Math.PI * 2,
      color: new THREE.Color(pick(d.colors, rr)),
      tag,
    };
    (map[key] ??= []).push(sp);
  };

  // ----- Sakura branches: each tree gets arching branches covered in blossoms ----
  const branches: Branch[] = [];
  for (const t of trees) {
    for (let b = 0; b < 5; b++) {
      const az = r() * Math.PI * 2;
      const el = 0.3 + r() * 0.5;
      const dx = Math.cos(az) * Math.cos(el);
      const dy = Math.sin(el);
      const dz = Math.sin(az) * Math.cos(el);
      const len = 2.4 + r() * 1.8;
      const sx = t.x;
      const sy = t.h * 0.7 + r() * t.h * 0.2;
      const sz = t.z;
      branches.push({ x: sx, y: sy, z: sz, dx, dy, dz, len, r: 0.085 });
      for (let k = 0; k < 15; k++) {
        const tt = 0.3 + r() * 0.7;
        const px = sx + dx * len * tt + (r() - 0.5) * 1.6;
        const py = sy + dy * len * tt + r() * 0.7 - 0.1;
        const pz = sz + dz * len * tt + (r() - 0.5) * 1.6;
        push(spots, 'cherry', px, pz, py, 2.1 + r() * 0.7, r);
      }
    }
  }

  // 14 garden flower types (roses come in four colours and count as one type).
  const bedKeys = [
    'rose', 'whiteRose', 'pinkRose', 'blueRose', 'tulip', 'sunflower', 'daisy', 'lily',
    'hydrangea', 'peony', 'lavender', 'bluebell', 'daffodil', 'orchid', 'jasmine', 'cherry', 'wisteria',
  ];
  for (let round = 0; round < 6; round++) {
    for (const key of bedKeys) {
      const d = DEFS[key];
      const isLav = key === 'lavender';
      const count = isLav ? 110 : key === 'cherry' ? 80 : 60;
      // Find a free patch centre.
      let cx = 0;
      let cz = 0;
      for (let t = 0; t < 200; t++) {
        const a = r() * Math.PI * 2;
        const dd = 34 + r() * 62;
        cx = Math.cos(a) * dd;
        cz = Math.sin(a) * dd;
        if (!isBlocked(cx, cz)) break;
      }
      const rad = isLav ? 5 : 2.6 + r() * 2;
      let placed = 0;
      for (let t = 0; t < count * 5 && placed < count; t++) {
        const a = r() * Math.PI * 2;
        const dd = Math.sqrt(r()) * rad;
        const x = cx + Math.cos(a) * dd;
        const z = cz + Math.sin(a) * dd;
        if (isBlocked(x, z)) continue;
        const h = between(r, d.hRange[0], d.hRange[1]);
        const s = between(r, d.sRange[0], d.sRange[1]);
        push(spots, key, x, z, h, s, r);
        placed++;
      }
    }
  }

  // Ground cover: scatter the flower types across every open patch of the forest
  // so the floor reads as a flower meadow rather than grass.
  const meadowKeys = bedKeys.filter((k) => k !== 'wisteria');
  let meadow = 0;
  for (let t = 0; t < 40000 && meadow < 6000; t++) {
    const a = r() * Math.PI * 2;
    const dd = 28 + Math.sqrt(r()) * 70;
    const x = Math.cos(a) * dd;
    const z = Math.sin(a) * dd;
    if (isBlocked(x, z)) continue;
    const key = pick(meadowKeys, r);
    const d = DEFS[key];
    push(spots, key, x, z, between(r, d.hRange[0] * 0.7, d.hRange[1] * 0.9), between(r, d.sRange[0], d.sRange[1]), r);
    meadow++;
  }

  // Wisteria hangs from the canopy edges of the nearest trees.
  trees.slice(0, 34).forEach((t) => {
    for (let k = 0; k < 2; k++) {
      const a = r() * Math.PI * 2;
      const x = t.x + Math.cos(a) * 3.1;
      const z = t.z + Math.sin(a) * 3.1;
      if (isPath(x, z)) continue;
      push(spots, 'wisteria', x, z, t.h + 0.7 + r() * 0.6, between(r, 1.6, 2.2), r);
    }
  });

  // Hidden golden roses scattered through the forest.
  const goldenSpots: THREE.Vector3[] = [];
  for (let t = 0; t < 400 && goldenSpots.length < 6; t++) {
    const a = r() * Math.PI * 2;
    const dd = 30 + r() * 42;
    const x = Math.cos(a) * dd;
    const z = Math.sin(a) * dd;
    if (isBlocked(x, z)) continue;
    if (goldenSpots.some((g) => (g.x - x) ** 2 + (g.z - z) ** 2 < 900)) continue;
    push(spots, 'goldenRose', x, z, 0.7, 1.6, r, 'secret');
    goldenSpots.push(new THREE.Vector3(x, 0.7, z));
  }

  // Hidden heart of cherry blossoms on the ground.
  const secretHeartPos = new THREE.Vector3(SECRET_HEART.x, 0, SECRET_HEART.z);
  for (const p of sampleHeart(0.62 / SECRET_HEART.s)) {
    const x = SECRET_HEART.x + p.u * SECRET_HEART.s;
    const z = SECRET_HEART.z - (p.v - 0.1) * SECRET_HEART.s;
    push(spots, 'cherry|flat', x, z, 0.04, 1.4, r, 'secretHeart');
  }

  // ----- The giant love circle --------------------------------------------
  const letters = sampleLetters(0.19);
  for (const L of letters) {
    const k = L.line === 0 ? (r() < 0.3 ? 'whiteRose' : 'rose') : r() < 0.4 ? 'whiteRose' : 'pinkRose';
    push(spots, `${k}|flat`, L.x + (r() - 0.5) * 0.04, -L.y + (r() - 0.5) * 0.04, 0.07 + r() * 0.03, 0.82, r);
  }

  // Heart-shaped floral decoration beneath the words.
  const HEART_S = 2.9 * K;
  const HEART_CY = -8.6 * K;
  for (const p of sampleHeart(0.22 / HEART_S)) {
    const x = p.u * HEART_S;
    const y = HEART_CY + (p.v - 0.1) * HEART_S;
    const key = p.edge ? 'whiteRose|flat' : r() < 0.3 ? 'pinkRose|flat' : 'rose|flat';
    push(spots, key, x, -y, 0.08, 0.85, r);
  }

  // Rose border, colourful tulip ring, and hydrangea outer ring: all perfectly circular.
  const ROSES = 230;
  for (let i = 0; i < ROSES; i++) {
    const a = (i / ROSES) * Math.PI * 2;
    const x = Math.cos(a) * 16.5 * K;
    const z = Math.sin(a) * 16.5 * K;
    const key = i % 3 === 0 ? 'whiteRose|flat' : i % 4 === 1 ? 'pinkRose|flat' : 'rose|flat';
    push(spots, key, x, z, 0.2, 1.05, r);
  }
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2 + 0.013;
    push(spots, 'tulip|flat', Math.cos(a) * 17.9 * K, Math.sin(a) * 17.9 * K, 0.12, 1.2, r);
  }
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    push(spots, 'hydrangea|flat', Math.cos(a) * 19.1 * K, Math.sin(a) * 19.1 * K, 0.18, 1.2, r);
  }
  // Greenery fill inside the circle and a dense boxwood hedge around it.
  const FILL = 17 * K;
  for (let row = -FILL, rowI = 0; row <= FILL; row += 0.6, rowI++) {
    for (let col = -FILL + (rowI % 2) * 0.3; col <= FILL; col += 0.6) {
      const x = col + (r() - 0.5) * 0.15;
      const z = row + (r() - 0.5) * 0.15;
      if (Math.hypot(x, z) < 16.2 * K) push(spots, 'boxwood|flat', x, z, 0.1, 1.0, r);
    }
  }
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2;
    push(spots, 'boxwood|flat', Math.cos(a) * CIRCLE_RADIUS, Math.sin(a) * CIRCLE_RADIUS, 0.2, 1.5, r);
  }

  // ----- Entrance arch of roses on the first path --------------------------
  for (let i = 0; i <= 28; i++) {
    const th = (i / 28) * Math.PI;
    const x = -Math.cos(th) * 3.3;
    const y = Math.sin(th) * 3.3 + 0.2;
    for (const dz of [-0.9, 0, 0.9]) {
      push(spots, 'rose|flat', x, ENTRANCE_ARCH_Z + dz, y, 1.15, r);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      for (const dz of [-0.9, 0, 0.9]) {
        push(spots, 'pinkRose|flat', side * 3.3, ENTRANCE_ARCH_Z + dz, i * 0.36, 1.15, r);
      }
    }
  }

  // ----- Finale heart (vertical, in local space) ---------------------------
  const nrm = new THREE.Vector3(-FINALE_POS.x, 0, -FINALE_POS.z).normalize();
  const finaleTheta = Math.atan2(nrm.x, nrm.z);
  const finalePos = new THREE.Vector3(FINALE_POS.x, 0, FINALE_POS.z);
  const finaleSpots: Record<string, FlowerSpot[]> = {};
  const FS = 8;
  for (const p of sampleHeart(0.7 / FS)) {
    const key = p.edge ? 'whiteRose|flat' : r() < 0.25 ? 'pinkRose|flat' : 'rose|flat';
    push(finaleSpots, key, p.u * FS, (r() - 0.5) * 0.3, (p.v + 1.0) * FS, 1.7, r);
  }
  // A few golden roses glimmer in the middle of the finale heart.
  for (const p of sampleHeart(0.9 / FS)) {
    if (!p.edge && r() < 0.5) push(finaleSpots, 'goldenRose|flat', p.u * FS, 0.3, (p.v + 1.0) * FS, 1.6, r);
  }

  return {
    branches,
    paths,
    isBlocked,
    trees,
    blobs,
    bushes,
    tops,
    grass,
    spots,
    finaleSpots,
    finalePos,
    finaleTheta,
    secretHeartPos,
    goldenSpots,
  };
}

function ribbon(samples: THREE.Vector3[], width: number, r: Rng): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const a = samples[Math.max(0, i - 1)];
    const b = samples[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const L = Math.hypot(tx, tz) || 1;
    tx /= L;
    tz /= L;
    const nx = -tz;
    const nz = tx;
    const w = (width * 0.5) * (0.94 + r() * 0.12);
    const p = samples[i];
    pos.push(p.x + nx * w, 0.03, p.z + nz * w, p.x - nx * w, 0.03, p.z - nz * w);
    const shade = 0.9 + r() * 0.1;
    const c = [0.96 * shade, 0.9 * shade, 0.88 * shade];
    col.push(...c, ...c);
    if (i < n - 1) {
      const a0 = 2 * i;
      const b0 = a0 + 1;
      const c0 = a0 + 2;
      const d0 = a0 + 3;
      idx.push(a0, c0, b0, b0, c0, d0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Renders "I LOVE YOU" / "SAMIYA" to an offscreen canvas and samples a hex grid of
 * points inside the glyphs. Each point becomes one flower, so the words are built
 * from real flowers rather than text. Coordinates are world units with +y up.
 */
function sampleLetters(step: number): { x: number; y: number; line: 0 | 1 }[] {
  const W = 2000;
  const H = 1000;
  const PPU = 30; // pixels per world unit
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return [];
  g.fillStyle = '#000';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const family = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
  const lines = [
    { text: 'I LOVE YOU', y: 3.3 * K },
    { text: 'SAMIYA', y: -2.1 * K },
  ];
  // Fit the first line to 26K world units wide; reuse the size for the second line.
  g.font = `700 100px ${family}`;
  const measured = g.measureText('I LOVE YOU').width || 1;
  const fontPx = (26 * K * PPU * 100) / measured;
  g.font = `700 ${fontPx}px ${family}`;
  const capH = g.measureText('H').actualBoundingBoxAscent || fontPx * 0.7;
  for (const L of lines) {
    const baseline = H / 2 - L.y * PPU + capH / 2;
    g.fillText(L.text, W / 2, baseline);
  }
  const data = g.getImageData(0, 0, W, H).data;
  const out: { x: number; y: number; line: 0 | 1 }[] = [];
  let row = 0;
  for (let y = -10 * K; y <= 10 * K; y += step * 0.87, row++) {
    const off = row % 2 ? step * 0.5 : 0;
    for (let x = -14 * K + off; x <= 14 * K; x += step) {
      const px = Math.round(W / 2 + x * PPU);
      const py = Math.round(H / 2 - y * PPU);
      if (px < 0 || px >= W || py < 0 || py >= H) continue;
      if (data[(py * W + px) * 4 + 3] > 127) out.push({ x, y, line: y > 0.5 ? 0 : 1 });
    }
  }
  return out;
}
