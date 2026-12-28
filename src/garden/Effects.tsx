import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { part, merge, sakuraPetal } from './flowers';
import { swayMaterial, windTime } from './sway';
import { mulberry32, radialTexture, pick } from './utils';
import type { World } from './layout';

/** Sets the shared wind clock every frame. */
export function WindClock() {
  useFrame(({ clock }) => {
    windTime.value = clock.elapsedTime;
  });
  return null;
}

/** Tens of thousands of swaying grass blades, one instanced draw call. */
export function GrassField({ world }: { world: World }) {
  const mesh = useMemo(() => {
    const blade = new THREE.BufferGeometry();
    const w = 0.035;
    const h = 0.42;
    blade.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.55, h * 0.5, 0, w * 0.55, h * 0.5, 0, 0, h, 0], 3),
    );
    blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    blade.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide });
    swayMaterial(mat, 'grass', 0.1);
    const count = world.grass.length / 5;
    const im = new THREE.InstancedMesh(blade, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const greens = [new THREE.Color('#5fa84a'), new THREE.Color('#7cbf56'), new THREE.Color('#3f8a3e'), new THREE.Color('#9bd66a')];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const o = i * 5;
      q.setFromAxisAngle(up, world.grass[o + 2]);
      p.set(world.grass[o], 0, world.grass[o + 1]);
      s.setScalar(world.grass[o + 3]);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
      c.copy(greens[Math.min(3, Math.floor(world.grass[o + 4] * 4))]);
      im.setColorAt(i, c);
    }
    im.instanceMatrix.needsUpdate = true;
    return im;
  }, [world]);
  return <primitive object={mesh} />;
}

const BUTTERFLY_COLORS = ['#ffd23f', '#ff8a3d', '#b98cff', '#ff7fb2', '#ffe98a', '#8fd6ff'];

/** Butterflies that wander the garden on smooth loops, flapping as they go. */
export function Butterflies() {
  const { mesh, flies } = useMemo(() => {
    const r = mulberry32(777);
    const wing = merge([
      part(new THREE.SphereGeometry(1, 6, 4), [0.07, 0.01, 0], 0, [0.075, 0.06, 0.006]),
      part(new THREE.SphereGeometry(1, 6, 4), [-0.07, 0.01, 0], 0, [0.075, 0.06, 0.006]),
      part(new THREE.SphereGeometry(1, 6, 4), [0.05, -0.04, 0], 0, [0.04, 0.03, 0.005]),
      part(new THREE.SphereGeometry(1, 6, 4), [-0.05, -0.04, 0], 0, [0.04, 0.03, 0.005]),
      part(new THREE.SphereGeometry(1, 5, 4), [0, 0, 0], 0, [0.01, 0.01, 0.1], '#2a1a1a'),
    ]);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, side: THREE.DoubleSide, emissive: new THREE.Color('#402010'), emissiveIntensity: 0.25 });
    const N = 26;
    const im = new THREE.InstancedMesh(wing, mat, N);
    const flies = Array.from({ length: N }, (_, i) => ({
      cx: (r() - 0.5) * 60,
      cz: (r() - 0.5) * 60,
      R: 4 + r() * 14,
      speed: 0.12 + r() * 0.12,
      phase: r() * Math.PI * 2,
      h: 1.6 + r() * 4,
      flap: 10 + r() * 6,
      color: new THREE.Color(BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length]),
    }));
    flies.forEach((f, i) => im.setColorAt(i, f.color));
    return { mesh: im, flies };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const dummy = new THREE.Object3D();
    const target = new THREE.Vector3();
    flies.forEach((f, i) => {
      const a = t * f.speed + f.phase;
      const pos = (aa: number) =>
        new THREE.Vector3(f.cx + Math.cos(aa) * f.R, f.h + Math.sin(aa * 2.0) * 0.9, f.cz + Math.sin(aa) * f.R);
      dummy.position.copy(pos(a));
      target.copy(pos(a + 0.05));
      dummy.lookAt(target);
      const flap = 0.25 + 0.75 * Math.abs(Math.cos(t * f.flap + f.phase));
      dummy.scale.set(flap, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={mesh} />;
}

const PETAL_COLORS = ['#ffd0e2', '#ffc2da', '#fff0f6', '#ffb3cf', '#ffe2ec'];

/**
 * Sakura petal shower ("pata jhora"): petals drift from the blossom trees, flutter
 * side to side, catch gusts of wind, then settle on the grass until they fade away.
 */
export function FallingPetals({ world }: { world: World }) {
  const { mesh, sim, spawn } = useMemo(() => {
    const r = mulberry32(31337);
    const N = 900;
    const geo = sakuraPetal(0.075, 0.07, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.55,
      side: THREE.DoubleSide,
      emissive: new THREE.Color('#4a1e30'),
      emissiveIntensity: 0.22,
    });
    const im = new THREE.InstancedMesh(geo, mat, N);
    const sim = {
      p: new Float32Array(N * 3),
      v: new Float32Array(N),
      ry: new Float32Array(N),
      spin: new Float32Array(N),
      ph: new Float32Array(N),
      life: new Float32Array(N),
      landed: new Uint8Array(N),
      scale: new Float32Array(N),
    };
    const spawn = (i: number, first: boolean) => {
      if (r() < 0.8 && world.tops.length > 0) {
        const t = pick(world.tops, r);
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 5;
        sim.p[i * 3] = t.x + Math.cos(a) * d;
        sim.p[i * 3 + 1] = first ? 0.5 + r() * (t.y - 0.5) : t.y - r() * 1.0;
        sim.p[i * 3 + 2] = t.z + Math.sin(a) * d;
      } else {
        sim.p[i * 3] = (r() - 0.5) * 120;
        sim.p[i * 3 + 1] = first ? 1 + r() * 8 : 9 + r() * 2;
        sim.p[i * 3 + 2] = (r() - 0.5) * 120;
      }
      sim.v[i] = 0.5 + r() * 0.5;
      sim.ry[i] = r() * Math.PI * 2;
      sim.spin[i] = (r() - 0.5) * 1.6;
      sim.ph[i] = r() * Math.PI * 2;
      sim.life[i] = 14 + r() * 12;
      sim.landed[i] = 0;
      sim.scale[i] = 0.8 + r() * 0.4;
    };
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      spawn(i, true);
      im.setColorAt(i, c.set(pick(PETAL_COLORS, r)));
    }
    return { mesh: im, sim, spawn };
  }, [world]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    // Gusts: slow waves of stronger wind that push the petals sideways.
    const gust = Math.pow(Math.max(0, Math.sin(t * 0.21) * 0.7 + Math.sin(t * 0.53 + 1.3) * 0.3), 2) * 2.2;
    const dummy = new THREE.Object3D();
    const N = sim.v.length;
    for (let i = 0; i < N; i++) {
      const ph = sim.ph[i];
      sim.life[i] -= dt;
      if (sim.landed[i]) {
        // Resting petals fade out gently near the end of their life.
        dummy.position.set(sim.p[i * 3], 0.025, sim.p[i * 3 + 2]);
        dummy.rotation.set(0, sim.ry[i], 0);
        dummy.scale.setScalar(sim.scale[i] * Math.min(1, Math.max(0, sim.life[i] / 2)));
        if (sim.life[i] <= 0) spawn(i, false);
      } else {
        const flutter = Math.sin(t * 2.1 + ph);
        sim.p[i * 3] += (Math.sin(t * 0.9 + ph) * 0.5 + gust) * dt;
        sim.p[i * 3 + 2] += Math.cos(t * 0.7 + ph) * 0.45 * dt;
        sim.p[i * 3 + 1] -= sim.v[i] * (1 + 0.35 * flutter) * dt;
        sim.ry[i] += sim.spin[i] * dt;
        dummy.position.set(sim.p[i * 3], sim.p[i * 3 + 1], sim.p[i * 3 + 2]);
        // Tilted while falling so each petal tumbles like a real one.
        dummy.rotation.set(1.25 + 0.45 * flutter, sim.ry[i], 0.55 * Math.sin(t * 1.7 + ph));
        dummy.scale.setScalar(sim.scale[i]);
        if (sim.p[i * 3 + 1] < 0.05) {
          sim.landed[i] = 1;
          sim.p[i * 3 + 1] = 0.025;
        }
        if (sim.life[i] <= 0) spawn(i, false);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={mesh} />;
}

/** Glowing fireflies that drift and blink in the evening light. */
export function Fireflies() {
  const { points, base, pos, phase } = useMemo(() => {
    const r = mulberry32(2024);
    const N = 260;
    const pos = new Float32Array(N * 3);
    const base = new Float32Array(N * 3);
    const phase = new Float32Array(N);
    const c = new THREE.Color('#e9ff9a');
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 62;
      pos[i * 3] = Math.cos(a) * d;
      pos[i * 3 + 1] = 0.6 + r() * 3.4;
      pos[i * 3 + 2] = Math.sin(a) * d;
      phase[i] = r() * 100;
      base[i * 3] = c.r * (0.7 + r() * 0.3);
      base[i * 3 + 1] = c.g * (0.7 + r() * 0.3);
      base[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.32,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      map: radialTexture(),
    });
    const points = new THREE.Points(geo, mat);
    return { points, base, pos, phase };
  }, []);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const geo = points.geometry;
    const colAttr = geo.getAttribute('color') as THREE.BufferAttribute;
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const N = phase.length;
    for (let i = 0; i < N; i++) {
      pos[i * 3] += Math.sin(t * 0.35 + phase[i]) * 0.25 * dt;
      pos[i * 3 + 1] += Math.sin(t * 0.5 + phase[i] * 0.7) * 0.12 * dt;
      pos[i * 3 + 2] += Math.cos(t * 0.3 + phase[i]) * 0.25 * dt;
      const blink = Math.pow(Math.max(0, Math.sin(t * (0.9 + (i % 5) * 0.2) + phase[i])), 4);
      const k = 0.05 + blink * 1.4;
      colAttr.setXYZ(i, base[i * 3] * k, base[i * 3 + 1] * k, base[i * 3 + 2] * k);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  return <primitive object={points} />;
}

