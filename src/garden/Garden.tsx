import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Sparkles } from '@react-three/drei';
import { DEFS, createBatch, type FlowerBatch } from './flowers';
import { buildWorld, CIRCLE_RADIUS, type World } from './layout';
import { Butterflies, FallingPetals, Fireflies, GrassField, WindClock } from './Effects';
import { CAMERA_POSES, subscribeCamera, type CamCommand } from './cameraBus';
import { FLOWER_MESSAGES, SECRET_HEART_MESSAGE, SECRET_MESSAGES } from '../messages';
import { radialTexture } from './utils';

export interface GardenMessage {
  title: string;
  body: string;
}

interface GardenProps {
  onMessage: (m: GardenMessage) => void;
  onReady: () => void;
}

type Controls = ComponentRef<typeof OrbitControls>;

export default function Garden({ onMessage, onReady }: GardenProps) {
  return (
    <Canvas
      className="garden-canvas"
      dpr={[1, 1.5]}
      camera={{ fov: 52, near: 0.1, far: 500, position: [0, 10, 100] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <Scene onMessage={onMessage} onReady={onReady} />
    </Canvas>
  );
}

function Scene({ onMessage, onReady }: GardenProps) {
  const world = useMemo<World>(() => buildWorld(), []);
  const controlsRef = useRef<Controls>(null);

  // Camera poses that depend on the layout.
  const finaleBatches = useMemo(() => {
    const P = world.finalePos;
    const n = [Math.sin(world.finaleTheta), 0, Math.cos(world.finaleTheta)];
    CAMERA_POSES.finale = {
      pos: [P.x + n[0] * 30, 7, P.z + n[2] * 30],
      target: [P.x, 8, P.z],
      arc: 3,
      dur: 5,
    };
    return buildBatches(world.finaleSpots, false);
  }, [world]);

  const batches = useMemo(() => buildBatches(world.spots, true), [world]);

  // Signal to the app once the scene exists.
  useEffect(() => {
    onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <fogExp2 attach="fog" args={['#f5d2e2', 0.0105]} />
      <hemisphereLight args={['#ffe6f2', '#5c8f4c', 1.5]} />
      <directionalLight position={[40, 60, 25]} color="#fff0d8" intensity={2.1} />
      <directionalLight position={[-40, 30, -30]} color="#ffb9dd" intensity={0.5} />

      <SkyDome />
      <Ground />
      <LoveCircleBed />
      <Paths world={world} />
      <Trees world={world} />

      <Garden3D batches={batches} onMessage={onMessage} />

      <FinaleHeart world={world} batches={finaleBatches} />
      <SecretSparkles world={world} />

      <GrassField world={world} />
      <Butterflies />
      <FallingPetals world={world} />
      <Fireflies />
      <Sparkles position={[0, 2.5, 0]} count={90} scale={[60, 6, 60]} size={5} speed={0.12} color="#fff1c4" opacity={0.7} />
      <WindClock />

      <CameraRig controlsRef={controlsRef} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.06}
        enablePan={false}
        rotateSpeed={0.55}
        zoomSpeed={0.8}
        minDistance={3}
        maxDistance={110}
        maxPolarAngle={1.5}
        target={[0, 1.6, 0]}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Batches
// ---------------------------------------------------------------------------

function buildBatches(spots: World['spots'], interactive: boolean): FlowerBatch[] {
  const out: FlowerBatch[] = [];
  for (const [key, list] of Object.entries(spots)) {
    const [base, mode] = key.split('|');
    const d = DEFS[base];
    const b = createBatch(d, list, !mode && d.stem);
    if (b) {
      b.heads.userData.batch = b;
      b.heads.userData.interactive = interactive;
      out.push(b);
    }
  }
  return out;
}

/** Garden flowers, with hover glow and click messages. */
function Garden3D({ batches, onMessage }: { batches: FlowerBatch[]; onMessage: (m: GardenMessage) => void }) {
  const glowRef = useRef<THREE.Sprite>(null);
  const hoverRef = useRef<{ batch: FlowerBatch; id: number } | null>(null);
  const glowTex = useMemo(() => radialTexture('rgba(255,214,236,1)'), []);

  const clearHover = () => {
    const h = hoverRef.current;
    if (!h) return;
    h.batch.heads.setColorAt(h.id, h.batch.spots[h.id].color);
    if (h.batch.heads.instanceColor) h.batch.heads.instanceColor.needsUpdate = true;
    hoverRef.current = null;
    if (glowRef.current) glowRef.current.visible = false;
    document.body.style.cursor = '';
  };

  const setHover = (batch: FlowerBatch, id: number) => {
    const h = hoverRef.current;
    if (h && h.batch === batch && h.id === id) return;
    clearHover();
    const sp = batch.spots[id];
    if (!sp) return;
    batch.heads.setColorAt(id, sp.color.clone().multiplyScalar(1.45));
    if (batch.heads.instanceColor) batch.heads.instanceColor.needsUpdate = true;
    hoverRef.current = { batch, id };
    if (glowRef.current) {
      glowRef.current.position.set(sp.x, sp.h + 0.12, sp.z);
      glowRef.current.scale.setScalar(0.7 + sp.s * 0.5);
      glowRef.current.visible = true;
    }
    document.body.style.cursor = 'pointer';
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const batch = (e.object.userData as { batch?: FlowerBatch }).batch;
    if (!batch || e.instanceId === undefined) return;
    setHover(batch, e.instanceId);
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const batch = (e.object.userData as { batch?: FlowerBatch }).batch;
    if (!batch || e.instanceId === undefined) return;
    const id = e.instanceId;
    const sp = batch.spots[id];
    if (sp.tag === 'secret') {
      onMessage({ title: 'A golden secret ✨', body: SECRET_MESSAGES[id % SECRET_MESSAGES.length] });
    } else if (sp.tag === 'secretHeart') {
      onMessage({ title: 'My secret heart 💛', body: SECRET_HEART_MESSAGE });
    } else {
      const idx = (id * 5 + Math.floor(Math.abs(sp.x) * 3 + Math.abs(sp.z))) % FLOWER_MESSAGES.length;
      onMessage({ title: batch.def.label, body: FLOWER_MESSAGES[idx] });
    }
  };

  return (
    <>
      {batches.map((b) => (
        <group key={b.def.key + '-' + b.spots.length + '-' + (b.stems ? 's' : 'f')}>
          <primitive object={b.heads} onPointerMove={onMove} onPointerOut={clearHover} onClick={onClick} />
          {b.stems && <primitive object={b.stems} />}
        </group>
      ))}
      <sprite ref={glowRef} visible={false}>
        <spriteMaterial map={glowTex} color="#ffd1e8" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </>
  );
}

// ---------------------------------------------------------------------------
// Scenery
// ---------------------------------------------------------------------------

function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color('#8f78d6') },
          mid: { value: new THREE.Color('#eaa9cf') },
          hor: { value: new THREE.Color('#fff0dc') },
          sun: { value: new THREE.Vector3(0.45, 0.45, -0.5).normalize() },
        },
        vertexShader: `varying vec3 vDir;
          void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sun; varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 c = mix(hor, mid, smoothstep(0.0, 0.3, h));
            c = mix(c, top, smoothstep(0.3, 0.95, h));
            float s = max(dot(normalize(vDir), normalize(sun)), 0.0);
            c += vec3(1.0, 0.85, 0.7) * (pow(s, 8.0) * 0.35 + pow(s, 140.0) * 0.9);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  );
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[320, 32, 16]} />
    </mesh>
  );
}

function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(320, 320, 140, 140);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const dark = new THREE.Color('#4f9a4a');
    const light = new THREE.Color('#9ccf6a');
    const base = new THREE.Color('#6fae52');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const n = 0.5 + 0.25 * Math.sin(x * 0.11 + z * 0.05) * Math.cos(z * 0.09 - x * 0.03) + 0.15 * Math.sin(x * 0.31) * Math.sin(z * 0.27);
      c.copy(base).lerp(n < 0.5 ? dark : light, Math.min(1, Math.abs(n - 0.5) * 2));
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  }, []);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial vertexColors roughness={0.95} />
    </mesh>
  );
}

/** The circular lawn bed under the love circle, plus its white marble edge. */
function LoveCircleBed() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[CIRCLE_RADIUS, 128]} />
        <meshStandardMaterial color="#2c6b35" roughness={0.9} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <torusGeometry args={[CIRCLE_RADIUS - 0.4, 0.12, 8, 180]} />
        <meshStandardMaterial color="#fff6f0" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Paths({ world }: { world: World }) {
  return (
    <>
      {world.paths.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial vertexColors roughness={0.95} />
        </mesh>
      ))}
    </>
  );
}

function Trees({ world }: { world: World }) {
  const objs = useMemo(() => {
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.42, 1, 7);
    trunkGeo.translate(0, 0.5, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#7a5548', roughness: 0.9 }), world.trees.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    world.trees.forEach((t, i) => {
      p.set(t.x, 0, t.z);
      s.set(t.r, t.h, t.r);
      m.compose(p, q, s);
      trunks.setMatrixAt(i, m);
    });
    trunks.instanceMatrix.needsUpdate = true;

    const blobGeo = new THREE.SphereGeometry(1, 7, 5);
    const canopy = new THREE.InstancedMesh(
      blobGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: new THREE.Color('#3a1a2a'), emissiveIntensity: 0.12 }),
      world.blobs.length,
    );
    const c = new THREE.Color();
    world.blobs.forEach((b, i) => {
      p.set(b.x, b.y, b.z);
      s.setScalar(b.r);
      m.compose(p, q, s);
      canopy.setMatrixAt(i, m);
      canopy.setColorAt(i, c.set(b.color));
    });
    canopy.instanceMatrix.needsUpdate = true;

    const bushes = new THREE.InstancedMesh(blobGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), world.bushes.length);
    world.bushes.forEach((b, i) => {
      p.set(b.x, b.y, b.z);
      s.setScalar(b.r);
      m.compose(p, q, s);
      bushes.setMatrixAt(i, m);
      bushes.setColorAt(i, c.set(b.color));
    });
    bushes.instanceMatrix.needsUpdate = true;

    // Sakura branches: thin arching limbs that carry the blossom clusters.
    const brGeo = new THREE.CylinderGeometry(0.7, 1, 1, 5);
    brGeo.translate(0, 0.5, 0);
    const branches = new THREE.InstancedMesh(brGeo, new THREE.MeshStandardMaterial({ color: '#4a2f2a', roughness: 0.95 }), world.branches.length);
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    world.branches.forEach((b, i) => {
      dir.set(b.dx, b.dy, b.dz).normalize();
      q.setFromUnitVectors(up, dir);
      p.set(b.x, b.y, b.z);
      s.set(b.r, b.len, b.r);
      m.compose(p, q, s);
      branches.setMatrixAt(i, m);
    });
    branches.instanceMatrix.needsUpdate = true;
    return { trunks, canopy, bushes, branches };
  }, [world]);

  return (
    <>
      <primitive object={objs.trunks} />
      <primitive object={objs.branches} />
      <primitive object={objs.canopy} />
      <primitive object={objs.bushes} />
    </>
  );
}

/** Glowing hidden surprises: sparkles over the golden roses and the secret heart. */
function SecretSparkles({ world }: { world: World }) {
  const glow = useMemo(() => radialTexture('rgba(255,215,120,1)'), []);
  return (
    <>
      {world.goldenSpots.map((p, i) => (
        <Sparkles key={i} position={[p.x, 1.2, p.z]} count={14} scale={[2.2, 2.2, 2.2]} size={5} speed={0.35} color="#ffd87a" opacity={0.9} />
      ))}
      <sprite position={[world.secretHeartPos.x, 0.8, world.secretHeartPos.z]} scale={[7, 7, 1]}>
        <spriteMaterial map={glow} color="#ffd98a" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <Sparkles position={[world.secretHeartPos.x, 1.5, world.secretHeartPos.z]} count={26} scale={[7, 3, 7]} size={6} speed={0.3} color="#ffe39a" opacity={0.9} />
    </>
  );
}

/** A glowing heart made of flowers, standing in its own clearing for the finale. */
function FinaleHeart({ world, batches }: { world: World; batches: FlowerBatch[] }) {
  const groupRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Sprite>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const glow = useMemo(() => radialTexture('rgba(255,120,175,1)'), []);
  const P = world.finalePos;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    if (groupRef.current) groupRef.current.scale.setScalar(1 + pulse * 0.03);
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.SpriteMaterial;
      mat.opacity = 0.35 + pulse * 0.35;
    }
    if (lightRef.current) lightRef.current.intensity = 18 + pulse * 14;
  });

  return (
    <group ref={groupRef} position={[P.x, 0, P.z]} rotation={[0, world.finaleTheta, 0]}>
      {batches.map((b) => (
        <primitive key={b.def.key + '-' + b.spots.length} object={b.heads} />
      ))}
      <sprite ref={glowRef} position={[0, 9, -2.5]} scale={[40, 40, 1]}>
        <spriteMaterial map={glow} color="#ff7fb0" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight ref={lightRef} position={[0, 9, 6]} color="#ff8fbf" intensity={18} distance={70} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

interface Tween {
  fromP: THREE.Vector3;
  fromT: THREE.Vector3;
  toP: THREE.Vector3;
  toT: THREE.Vector3;
  arc: number;
  dur: number;
  t: number;
}

const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** Cinematic moves (intro, aerial reveal, finale, return to entrance) plus free orbit. */
function CameraRig({ controlsRef }: { controlsRef: RefObject<Controls | null> }) {
  const camera = useThree((s) => s.camera);
  const tween = useRef<Tween | null>(null);

  useEffect(() => {
    const start = (cmd: CamCommand) => {
      const pose = CAMERA_POSES[cmd];
      const ctrl = controlsRef.current;
      tween.current = {
        fromP: camera.position.clone(),
        fromT: ctrl ? ctrl.target.clone() : new THREE.Vector3(0, 1.6, 0),
        toP: new THREE.Vector3(...pose.pos),
        toT: new THREE.Vector3(...pose.target),
        arc: pose.arc,
        dur: pose.dur,
        t: 0,
      };
      if (ctrl) ctrl.enabled = false;
    };
    const unsub = subscribeCamera(start);
    start('intro');
    return unsub;
  }, [camera, controlsRef]);

  useFrame((_, dt) => {
    const tw = tween.current;
    if (!tw) return;
    const ctrl = controlsRef.current;
    tw.t += dt;
    const k = easeInOut(Math.min(1, tw.t / tw.dur));
    camera.position.lerpVectors(tw.fromP, tw.toP, k);
    camera.position.y += Math.sin(Math.PI * k) * tw.arc;
    const tgt = new THREE.Vector3().lerpVectors(tw.fromT, tw.toT, k);
    if (ctrl) ctrl.target.copy(tgt);
    camera.lookAt(tgt);
    if (k >= 1) {
      tween.current = null;
      if (ctrl) {
        ctrl.target.copy(tw.toT);
        ctrl.enabled = true;
        ctrl.update();
      }
    }
  });

  return null;
}
