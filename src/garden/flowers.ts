import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { swayMaterial } from './sway';

export type V3 = [number, number, number];

export interface FlowerDef {
  key: string;
  label: string;
  head: THREE.BufferGeometry;
  stem: boolean;
  colors: string[];
  hRange: [number, number];
  sRange: [number, number];
}

export interface FlowerSpot {
  x: number;
  z: number;
  /** Height of the flower head above the ground. */
  h: number;
  s: number;
  ry: number;
  color: THREE.Color;
  tag?: 'secret' | 'secretHeart';
}

export interface FlowerBatch {
  def: FlowerDef;
  heads: THREE.InstancedMesh;
  stems: THREE.InstancedMesh | null;
  spots: FlowerSpot[];
}

const sph = (w = 6, h = 4) => new THREE.SphereGeometry(1, w, h);

/** Positions, rotates and scales a primitive, then tints it with a vertex color. */
export function part(
  g: THREE.BufferGeometry,
  pos: V3 = [0, 0, 0],
  rotY = 0,
  scale: V3 = [1, 1, 1],
  color = '#ffffff',
  rotX = 0,
): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g.clone();
  ng.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0)),
    new THREE.Vector3(...scale),
  );
  ng.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = ng.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return ng;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(parts, false);
  if (!out) throw new Error('Could not merge flower geometry');
  return out;
}

/** n petals arranged in a perfect circle (keeps every bed symmetrical). */
function ring(n: number, radius: number, y: number, size: V3, offset = 0): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    out.push(part(sph(5, 4), [Math.sin(a) * radius, y, Math.cos(a) * radius], a, size));
  }
  return out;
}

const pts = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));

// ---------- Head geometries (all built around the origin, stem top at y = 0) ----------

const roseHead = () =>
  merge([
    part(sph(5, 4), [0, 0.035, 0], 0, [0.05, 0.045, 0.05], '#f4e6ea'),
    ...ring(5, 0.036, 0.03, [0.045, 0.036, 0.05], 0.2),
    ...ring(5, 0.07, 0.016, [0.05, 0.03, 0.06]),
    ...ring(5, 0.1, 0.0, [0.055, 0.022, 0.07], 0.5),
  ]);

const tulipHead = () =>
  merge([
    part(new THREE.LatheGeometry(pts([[0, 0], [0.028, 0.01], [0.04, 0.05], [0.046, 0.1], [0.04, 0.15], [0.02, 0.178], [0, 0.14]]), 10)),
    part(sph(4, 3), [0, 0.006, 0], 0, [0.02, 0.01, 0.02]),
  ]);

const sunflowerHead = () =>
  merge([
    part(sph(6, 4), [0, 0.02, 0], 0, [0.035, 0.02, 0.035], '#6b3d12'),
    ...ring(14, 0.085, 0.0, [0.028, 0.008, 0.07]),
  ]);

const daisyHead = () =>
  merge([
    ...ring(12, 0.06, 0.004, [0.012, 0.004, 0.035]),
    part(sph(5, 4), [0, 0.008, 0], 0, [0.022, 0.014, 0.022], '#ffcc2e'),
  ]);

const lilyHead = () =>
  merge([
    ...ring(6, 0.06, 0.02, [0.02, 0.008, 0.08], 0.3),
    ...ring(6, 0.03, 0.05, [0.006, 0.006, 0.014], 0.0, ),
    part(sph(4, 3), [0, 0.07, 0], 0, [0.01, 0.01, 0.01], '#8a4a2a'),
  ]);

const hydrangeaHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const phi = i * 2.399;
    const rr = 0.035 + 0.06 * Math.sqrt(i / 16);
    const y = 0.03 + 0.04 * (1 - rr / 0.1);
    out.push(part(sph(4, 3), [Math.cos(phi) * rr, y, Math.sin(phi) * rr], 0, [0.028, 0.028, 0.028]));
  }
  return merge(out);
};

const peonyHead = () =>
  merge([
    ...ring(6, 0.03, 0.0, [0.05, 0.03, 0.05]),
    ...ring(7, 0.075, 0.025, [0.05, 0.03, 0.05], 0.3),
    ...ring(8, 0.11, 0.05, [0.045, 0.028, 0.045], 0.1),
    part(sph(5, 4), [0, 0.08, 0], 0, [0.03, 0.025, 0.03], '#ffe3ec'),
  ]);

const lavenderHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    out.push(part(sph(4, 3), [0, 0.012 + k * 0.02, 0], 0, [0.02 - k * 0.0012, 0.014, 0.02 - k * 0.0012]));
  }
  return merge(out);
};

const bluebellHead = () => {
  const bell = new THREE.LatheGeometry(pts([[0, 0], [0.012, -0.002], [0.02, -0.02], [0.017, -0.04], [0.008, -0.05], [0, -0.05]]), 8);
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    out.push(part(bell, [Math.sin(a) * 0.02, 0, Math.cos(a) * 0.02], a, [1, 1, 1]));
  }
  return merge(out);
};

const daffodilHead = () =>
  merge([
    part(new THREE.LatheGeometry(pts([[0, 0], [0.012, 0.004], [0.024, 0.03], [0.036, 0.05], [0.032, 0.058], [0, 0.058]]), 10), [0, 0, 0], 0, [1, 1, 1], '#ffb300'),
    ...ring(6, 0.045, 0.04, [0.012, 0.006, 0.04]),
  ]);

const orchidHead = () =>
  merge([
    ...ring(5, 0.035, 0.0, [0.03, 0.006, 0.05]),
    part(sph(5, 4), [0, 0.004, 0.035], 0, [0.02, 0.012, 0.03], '#ff5fa8'),
  ]);

const jasmineHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const phi = i * 2.1;
    out.push(part(sph(4, 3), [Math.cos(phi) * 0.024, 0.02 + (i % 3) * 0.012, Math.sin(phi) * 0.024], 0, [0.011, 0.011, 0.011]));
  }
  return merge(out);
};

const cherryHead = () =>
  merge([
    ...ring(5, 0.025, 0.0, [0.014, 0.004, 0.022]),
    part(sph(4, 3), [0, 0.004, 0], 0, [0.006, 0.006, 0.006], '#ffe066'),
  ]);

const wisteriaHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    out.push(part(sph(4, 3), [Math.sin(i * 1.7) * 0.012, -0.018 * i, Math.cos(i * 1.7) * 0.012], 0, [0.012 + 0.003 * (i % 3), 0.012, 0.012]));
  }
  return merge(out);
};

const boxwoodHead = () => merge([part(sph(6, 5), [0, 0, 0], 0, [0.2, 0.18, 0.2])]);

const STEM = merge([
  (() => {
    const c = new THREE.CylinderGeometry(0.008, 0.011, 1, 5, 1);
    c.translate(0, 0.5, 0);
    return part(c, [0, 0, 0], 0, [1, 1, 1], '#4d8a3a');
  })(),
  part(sph(5, 3), [0.03, 0.45, 0], 0.5, [0.03, 0.006, 0.075], '#5fa84a'),
  part(sph(5, 3), [-0.03, 0.62, 0], -0.5, [0.03, 0.006, 0.075], '#5fa84a'),
]);

// ---------- Shared materials ----------

const headMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.5,
  side: THREE.DoubleSide,
  emissive: new THREE.Color('#3a0f1f'),
  emissiveIntensity: 0.18,
});
swayMaterial(headMat, 'head', 0.12);

const stemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
swayMaterial(stemMat, 'stem', 0.12);

// ---------- Flower catalogue ----------

const ROSE_RED = ['#d4183d', '#c2123a', '#e02f4e', '#b00f30'];
const ROSE_WHITE = ['#ffffff', '#fff7f9', '#fbeef2'];
const ROSE_PINK = ['#ff8fb1', '#ffb0c8', '#f77fa6', '#ff9cbc'];
const ROSE_BLUE = ['#6f9dff', '#8fb4ff', '#5b86f0'];
const ROSE_GOLD = ['#ffd76a', '#ffe08a'];

function def(
  key: string,
  label: string,
  head: THREE.BufferGeometry,
  stem: boolean,
  colors: string[],
  hRange: [number, number],
  sRange: [number, number],
): FlowerDef {
  return { key, label, head, stem, colors, hRange, sRange };
}

const roseGeo = roseHead();
const tulipGeo = tulipHead();
const sunflowerGeo = sunflowerHead();

export const DEFS: Record<string, FlowerDef> = {
  rose: def('rose', 'Red Rose', roseGeo, true, ROSE_RED, [0.45, 0.8], [0.9, 1.2]),
  whiteRose: def('whiteRose', 'White Rose', roseGeo, true, ROSE_WHITE, [0.45, 0.8], [0.9, 1.2]),
  pinkRose: def('pinkRose', 'Pink Rose', roseGeo, true, ROSE_PINK, [0.45, 0.8], [0.9, 1.2]),
  blueRose: def('blueRose', 'Blue Rose', roseGeo, true, ROSE_BLUE, [0.45, 0.8], [0.9, 1.2]),
  goldenRose: def('goldenRose', 'Golden Rose', roseGeo, true, ROSE_GOLD, [0.6, 0.9], [1.4, 1.6]),
  tulip: def('tulip', 'Tulip', tulipGeo, true, ['#ff3b5c', '#ff8fb0', '#ffffff', '#ffd23f', '#ff7a2e', '#a66bff'], [0.35, 0.6], [1.0, 1.3]),
  sunflower: def('sunflower', 'Sunflower', sunflowerGeo, true, ['#ffd21f', '#ffb81c', '#ffe03a'], [0.9, 1.3], [1.2, 1.6]),
  daisy: def('daisy', 'Daisy', daisyHead(), true, ['#ffffff', '#fffbf0'], [0.3, 0.5], [1.0, 1.3]),
  lily: def('lily', 'Lily', lilyHead(), true, ['#ffffff', '#ffd6e8', '#ffb37a'], [0.5, 0.8], [1.2, 1.6]),
  hydrangea: def('hydrangea', 'Hydrangea', hydrangeaHead(), true, ['#8fb6ff', '#c59bff', '#ff9fd0', '#9fd8ff'], [0.4, 0.6], [1.6, 2.2]),
  peony: def('peony', 'Peony', peonyHead(), true, ['#ff7eb0', '#ff9ac3', '#ffc2d6', '#ff5c8a'], [0.35, 0.55], [1.3, 1.7]),
  lavender: def('lavender', 'Lavender', lavenderHead(), true, ['#9b7bff', '#8a6bff', '#b59cff'], [0.35, 0.6], [1.0, 1.3]),
  bluebell: def('bluebell', 'Bluebell', bluebellHead(), true, ['#5d7bff', '#7b6cff', '#4fa2ff'], [0.25, 0.4], [1.0, 1.4]),
  daffodil: def('daffodil', 'Daffodil', daffodilHead(), true, ['#ffe14d', '#fff06b', '#ffd23a'], [0.45, 0.7], [1.1, 1.4]),
  orchid: def('orchid', 'Orchid', orchidHead(), true, ['#ff8fd8', '#ffffff', '#c48bff'], [0.5, 0.7], [1.1, 1.4]),
  jasmine: def('jasmine', 'Jasmine', jasmineHead(), true, ['#ffffff', '#fffbe6'], [0.25, 0.45], [1.6, 2.2]),
  cherry: def('cherry', 'Cherry Blossom', cherryHead(), false, ['#ffc2dc', '#ffdbe9', '#ff9ccb', '#ffffff'], [0.03, 0.06], [1.0, 1.6]),
  wisteria: def('wisteria', 'Wisteria', wisteriaHead(), false, ['#b58cff', '#a077ff', '#c9a6ff'], [0.9, 1.2], [1.6, 2.2]),
  boxwood: def('boxwood', 'Greenery', boxwoodHead(), false, ['#2f6e3a', '#3d8a48', '#25592f', '#4a9a52'], [0.12, 0.2], [1.0, 1.4]),
};

export const FLOWER_LABELS = Object.fromEntries(Object.values(DEFS).map((d) => [d.key, d.label]));

// ---------- Instanced batches ----------

const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Creates one instanced head mesh (plus an optional instanced stem mesh) for a
 * group of flowers that share a geometry. A few draw calls can hold thousands of
 * flowers this way.
 */
export function createBatch(d: FlowerDef, spots: FlowerSpot[], withStem: boolean): FlowerBatch | null {
  const n = spots.length;
  if (n === 0) return null;
  const heads = new THREE.InstancedMesh(d.head, headMat, n);
  const stems = withStem && d.stem ? new THREE.InstancedMesh(STEM, stemMat, n) : null;
  spots.forEach((sp, i) => {
    _q.setFromAxisAngle(UP, sp.ry);
    if (stems) {
      _p.set(sp.x, 0, sp.z);
      _s.set(1, Math.max(sp.h, 0.001), 1);
      _m.compose(_p, _q, _s);
      stems.setMatrixAt(i, _m);
    }
    _p.set(sp.x, sp.h, sp.z);
    _s.setScalar(sp.s);
    _m.compose(_p, _q, _s);
    heads.setMatrixAt(i, _m);
    heads.setColorAt(i, sp.color);
  });
  heads.instanceMatrix.needsUpdate = true;
  if (stems) stems.instanceMatrix.needsUpdate = true;
  return { def: d, heads, stems, spots };
}
