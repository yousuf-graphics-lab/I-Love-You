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

/** Darkens the base and brightens the top, so each flower reads as a 3D form. */
export function shadeVertical(g: THREE.BufferGeometry, low = 0.55, high = 1.0): THREE.BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const y0 = bb.min.y;
  const span = Math.max(1e-6, bb.max.y - bb.min.y);
  const pos = g.attributes.position;
  const col = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - y0) / span));
    const f = low + (high - low) * t;
    col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f);
  }
  col.needsUpdate = true;
  return g;
}

/** Ring of n petals around the centre. Each petal is an ellipsoid pointing outward. */
function ring(
  n: number,
  radius: number,
  y: number,
  size: V3,
  offset = 0,
  color = '#ffffff',
  seg: [number, number] = [5, 4],
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    out.push(part(sph(seg[0], seg[1]), [Math.sin(a) * radius, y, Math.cos(a) * radius], a, size, color));
  }
  return out;
}

const pts = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));

const roseHead = () =>
  shadeVertical(
    merge([
      part(sph(5, 4), [0, 0.04, 0], 0, [0.042, 0.04, 0.042], '#b98a94'), // deep core
      ...ring(5, 0.032, 0.034, [0.04, 0.032, 0.048], 0.2, '#f6e4ea'), // tight inner curl
      ...ring(6, 0.06, 0.024, [0.05, 0.03, 0.062], 0.0, '#ffffff', [5, 4]),
      ...ring(7, 0.09, 0.012, [0.055, 0.026, 0.072], 0.4, '#ffffff', [4, 3]), // middle petals
      ...ring(7, 0.12, 0.0, [0.062, 0.02, 0.08], 0.1, '#ffffff', [4, 3]), // outer petals
    ]),
    0.5,
    1.05,
  );

const tulipHead = () =>
  shadeVertical(
    merge([
      part(
        new THREE.LatheGeometry(
          pts([[0, 0], [0.02, 0.006], [0.036, 0.04], [0.046, 0.09], [0.05, 0.13], [0.043, 0.166], [0.026, 0.19], [0.012, 0.172], [0, 0.15]]),
          12,
        ),
      ),
      part(sph(4, 3), [0, 0.012, 0], 0, [0.018, 0.012, 0.018], '#4a2030'),
    ]),
    0.45,
    1.05,
  );

const sunflowerHead = () => {
  const seeds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const rr = 0.04 * Math.sqrt((i + 1) / 26);
    const phi = i * 2.39996;
    seeds.push(part(sph(3, 2), [Math.cos(phi) * rr, 0.024, Math.sin(phi) * rr], 0, [0.0065, 0.0065, 0.0065], '#3a2008'));
  }
  return shadeVertical(
    merge([
      part(sph(6, 4), [0, 0.02, 0], 0, [0.044, 0.022, 0.044], '#5a3212'),
      ...seeds,
      ...ring(21, 0.1, 0.0, [0.03, 0.007, 0.082], 0, '#ffffff', [4, 3]),
      ...ring(13, 0.066, 0.006, [0.026, 0.008, 0.056], 0.13, '#fff2b0', [4, 3]),
    ]),
    0.7,
    1.0,
  );
};

const daisyHead = () =>
  merge([
    ...ring(14, 0.064, 0.004, [0.013, 0.004, 0.04], 0, '#ffffff', [4, 3]),
    part(sph(5, 4), [0, 0.01, 0], 0, [0.024, 0.016, 0.024], '#ffb800'),
    ...ring(14, 0.02, 0.018, [0.005, 0.005, 0.005], 0.2, '#ffd23a', [3, 2]),
  ]);

const lilyHead = () =>
  shadeVertical(
    merge([
      ...ring(6, 0.062, 0.02, [0.022, 0.008, 0.09], 0.3, '#ffffff', [5, 3]),
      ...ring(6, 0.03, 0.04, [0.016, 0.007, 0.05], 0.0, '#ffffff', [4, 3]),
      ...ring(6, 0.03, 0.03, [0.006, 0.006, 0.006], 0.0, '#b0506e', [3, 2]), // petal spots
      ...ring(6, 0.024, 0.07, [0.004, 0.02, 0.004], 0.5, '#8a4a2a', [3, 2]), // stamens
    ]),
    0.6,
    1.05,
  );

const hydrangeaHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 22; i++) {
    const phi = i * 2.399;
    const rr = 0.04 + 0.065 * Math.sqrt(i / 22);
    const y = 0.035 + 0.045 * (1 - rr / 0.11);
    const s = 0.024 + 0.006 * ((i * 37) % 5) / 5;
    out.push(part(sph(4, 3), [Math.cos(phi) * rr, y, Math.sin(phi) * rr], 0, [s, s, s]));
  }
  return shadeVertical(merge(out), 0.6, 1.05);
};

const peonyHead = () =>
  shadeVertical(
    merge([
      ...ring(6, 0.03, 0.0, [0.05, 0.03, 0.05], 0, '#ffffff', [5, 4]),
      ...ring(7, 0.07, 0.02, [0.052, 0.03, 0.052], 0.3, '#ffffff', [5, 4]),
      ...ring(8, 0.105, 0.045, [0.046, 0.028, 0.046], 0.1, '#ffffff', [4, 3]),
      ...ring(9, 0.13, 0.07, [0.038, 0.02, 0.038], 0.5, '#ffffff', [4, 3]),
      part(sph(5, 4), [0, 0.09, 0], 0, [0.03, 0.026, 0.03], '#ffe3ec'),
    ]),
    0.55,
    1.1,
  );

const lavenderHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const y = 0.012 + k * 0.018;
    const s = 0.02 - k * 0.0013;
    out.push(part(sph(4, 3), [0.006, y, 0], 0, [s, 0.013, s]));
    out.push(part(sph(4, 3), [-0.006, y + 0.008, 0.003], 0, [s, 0.013, s]));
  }
  return shadeVertical(merge(out), 0.7, 1.1);
};

const bluebellHead = () => {
  const bell = new THREE.LatheGeometry(pts([[0, 0], [0.012, -0.002], [0.02, -0.02], [0.018, -0.04], [0.01, -0.052], [0, -0.054]]), 10);
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    out.push(part(bell, [Math.sin(a) * 0.022, 0, Math.cos(a) * 0.022], a, [1, 1, 1]));
  }
  return shadeVertical(merge(out), 0.6, 1.1);
};

const daffodilHead = () =>
  shadeVertical(
    merge([
      part(
        new THREE.LatheGeometry(pts([[0, 0], [0.01, 0.004], [0.022, 0.03], [0.034, 0.052], [0.04, 0.062], [0.034, 0.066], [0.0, 0.06]]), 12),
        [0, 0, 0],
        0,
        [1, 1, 1],
        '#ff9a00',
      ),
      ...ring(6, 0.046, 0.038, [0.014, 0.006, 0.046], 0, '#fff7c2', [4, 3]),
      ...ring(3, 0.03, 0.03, [0.01, 0.006, 0.02], 0.5, '#ffffff', [4, 3]),
    ]),
    0.6,
    1.05,
  );

const orchidHead = () =>
  shadeVertical(
    merge([
      ...ring(5, 0.04, 0.012, [0.034, 0.006, 0.054], 0, '#ffffff', [5, 4]),
      part(sph(5, 4), [0, 0.006, 0.042], 0, [0.022, 0.014, 0.03], '#ffd1ea'),
      part(sph(4, 3), [0, 0.012, 0.012], 0, [0.012, 0.012, 0.012], '#b8307a'),
    ]),
    0.7,
    1.05,
  );

const jasmineHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const phi = i * 2.1;
    const y = 0.02 + (i % 3) * 0.012;
    out.push(part(sph(3, 3), [Math.cos(phi) * 0.026, y, Math.sin(phi) * 0.026], phi, [0.013, 0.004, 0.005]));
    out.push(part(sph(3, 3), [Math.cos(phi) * 0.026, y, Math.sin(phi) * 0.026], phi + 1.57, [0.013, 0.004, 0.005]));
  }
  return merge(out);
};

/**
 * A notched sakura petal lying flat in the XZ plane, base at the origin, tip along +z.
 * Gently cupped so it catches light like a real petal.
 */
export function sakuraPetal(len: number, w: number, lift = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w * 0.95, len * 0.12, w * 0.8, len * 0.98, w * 0.26, len);
  s.quadraticCurveTo(w * 0.08, len * 0.86, 0, len * 0.9);
  s.quadraticCurveTo(-w * 0.08, len * 0.86, -w * 0.26, len);
  s.bezierCurveTo(-w * 0.8, len * 0.98, -w * 0.95, len * 0.12, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setXYZ(i, x, lift + 0.35 * w * (x / w) * (x / w), y); // (x, y) -> (x, height, z)
  }
  // The swap above flips winding; reverse triangles so normals point up.
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const t = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, t);
  }
  g.computeVertexNormals();
  return g;
}

const SAKURA_PETAL = sakuraPetal(0.04, 0.036, 0);

const cherryHead = () =>
  shadeVertical(
    merge([
      ...Array.from({ length: 5 }, (_, i) => part(SAKURA_PETAL, [0, 0.002, 0], (i / 5) * Math.PI * 2 + 0.3, [1, 1, 1], '#ffffff')),
      ...Array.from({ length: 5 }, (_, i) =>
        part(SAKURA_PETAL, [0, 0.004, 0], (i / 5) * Math.PI * 2 + 0.9, [0.62, 1, 0.62], '#fff4f8'),
      ),
      ...ring(7, 0.012, 0.008, [0.0022, 0.007, 0.0022], 0.0, '#ffe066', [3, 2]),
      part(sph(4, 3), [0, 0.008, 0], 0, [0.007, 0.007, 0.007], '#ffd84a'),
    ]),
    0.7,
    1.06,
  );

const wisteriaHead = () => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const s = 0.014 - i * 0.0005;
    out.push(part(sph(4, 3), [Math.sin(i * 1.7) * 0.014, -0.016 * i, Math.cos(i * 1.7) * 0.014], 0, [s + 0.003 * (i % 3), s, s]));
  }
  return shadeVertical(merge(out), 0.7, 1.05);
};

const boxwoodHead = () =>
  shadeVertical(
    merge([
      part(sph(6, 5), [0, 0, 0], 0, [0.2, 0.18, 0.2]),
      part(sph(5, 4), [0.12, -0.02, 0.06], 0, [0.12, 0.12, 0.12]),
      part(sph(5, 4), [-0.1, -0.02, -0.07], 0, [0.12, 0.11, 0.12]),
    ]),
    0.6,
    1.1,
  );

const STEM = merge([
  (() => {
    const c = new THREE.CylinderGeometry(0.009, 0.014, 1, 6, 1);
    c.translate(0, 0.5, 0);
    return shadeVertical(part(c, [0, 0, 0], 0, [1, 1, 1], '#4d8a3a'), 0.7, 1.0);
  })(),
  part(sph(5, 3), [0.036, 0.34, 0], 0.55, [0.036, 0.007, 0.095], '#5fa84a'),
  part(sph(5, 3), [-0.034, 0.5, 0], -0.55, [0.036, 0.007, 0.095], '#6cb84a'),
  part(sph(5, 3), [0.03, 0.66, 0], 0.9, [0.028, 0.006, 0.07], '#5fa84a'),
]);

// ---------- Shared materials ----------

const headMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.4,
  metalness: 0,
  sheen: 0.6,
  sheenRoughness: 0.45,
  sheenColor: new THREE.Color('#ffd0e0'),
  clearcoat: 0.3,
  clearcoatRoughness: 0.35,
  side: THREE.DoubleSide,
  emissive: new THREE.Color('#3a0f1f'),
  emissiveIntensity: 0.18,
});
swayMaterial(headMat, 'head', 0.12);

const stemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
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
  cherry: def('cherry', 'Sakura Blossom', cherryHead(), false, ['#ffd6e4', '#ffc4da', '#fff0f5', '#ffb8d0', '#ffe0ea'], [0.03, 0.06], [1.4, 1.9]),
  wisteria: def('wisteria', 'Wisteria', wisteriaHead(), false, ['#b58cff', '#a077ff', '#c9a6ff'], [0.9, 1.2], [1.6, 2.2]),
  boxwood: def('boxwood', 'Greenery', boxwoodHead(), false, ['#2f6e3a', '#3d8a48', '#25592f', '#4a9a52'], [0.12, 0.2], [1.0, 1.4]),
};

export const FLOWER_LABELS = Object.fromEntries(Object.values(DEFS).map((d) => [d.key, d.label]));

// ---------- Instanced batches ----------

const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();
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
    // Small per-flower brightness variation so beds don't look copy-pasted.
    const j = 0.9 + 0.2 * (Math.abs(Math.sin(i * 12.9898 + sp.x * 3.7 + sp.z * 1.3) * 43758.5453) % 1);
    _c.copy(sp.color).multiplyScalar(j);
    heads.setColorAt(i, _c);
  });
  heads.instanceMatrix.needsUpdate = true;
  if (stems) stems.instanceMatrix.needsUpdate = true;
  return { def: d, heads, stems, spots };
}
