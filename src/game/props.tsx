/** Reusable procedural decoration props. Geometries / materials are shared to keep draw cost low. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { HT, WALL_HEIGHT } from "../config/museumConfig.ts";
import { clamp01, prefersReducedMotion } from "../utils/transitions.ts";
import { fx } from "./fx.ts";
import { getState } from "./store.ts";
import { drawTextCanvas, glowTexture, rugTexture, seededRandom, shadowTexture, type TextLine } from "./textures.ts";

type V3 = [number, number, number];

// ---------------------------------------------------------------- shared materials
export const mats = {
  gold: new THREE.MeshStandardMaterial({ color: "#e9c677", metalness: 0.45, roughness: 0.32, emissive: "#5a4012", emissiveIntensity: 0.4 }),
  ivory: new THREE.MeshStandardMaterial({ color: "#fff6ea", roughness: 0.55 }),
  blush: new THREE.MeshStandardMaterial({ color: "#f6bfd2", roughness: 0.7 }),
  rose: new THREE.MeshStandardMaterial({ color: "#e48aa9", roughness: 0.75 }),
  lavender: new THREE.MeshStandardMaterial({ color: "#c9b5ef", roughness: 0.7 }),
  porcelain: new THREE.MeshStandardMaterial({ color: "#fffafb", roughness: 0.25, metalness: 0.05 }),
  leaf: new THREE.MeshStandardMaterial({ color: "#a6d9b4", roughness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: "#d9b997", roughness: 0.6 }),
  glowWarm: new THREE.MeshBasicMaterial({ color: "#ffe6b0", toneMapped: false }),
  glowPink: new THREE.MeshBasicMaterial({ color: "#ffc4de", toneMapped: false }),
};

export const PASTELS = ["#ffc4d9", "#f9a8c9", "#e0cffc", "#c8b6f0", "#fff0d6", "#ffd9b8", "#fbc4e8", "#d6ecff"];
export const BALLOON_PALETTE = ["#ffc4dc", "#d8c4f8", "#c4e2ff", "#fff3dd", "#ffd6be", "#f7a6c8"];
export const CHAMPAGNE_GOLD_COLOR = "#f5d784";
export const CELEBRATION_BALLOON_PALETTE = ["#f9b2cd", "#ffd7e7", "#d8c5f8", "#fff6ea", CHAMPAGNE_GOLD_COLOR];

/** Shared satin-sheen latex material for Celebration Room balloons (no harsh glare). */
export function createSatinLatexBalloonMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
  });
}

/** Shared bright metallic champagne-gold material tuned for un-HDRI indoor scenes (avoids dark muddy brown). */
export function createChampagneGoldBalloonMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: CHAMPAGNE_GOLD_COLOR,
    metalness: 0.32,
    roughness: 0.22,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    emissive: "#8a6824",
    emissiveIntensity: 0.26,
  });
}

const geo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLow: new THREE.SphereGeometry(1, 8, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 10),
  box: new THREE.BoxGeometry(1, 1, 1),
  octa: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.06, 8, 40),
  cone: new THREE.ConeGeometry(1, 1, 12),
};
export const shared = { geo };

const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

// ---------------------------------------------------------------- text sign
export interface TextPlaneProps {
  width: number;
  height: number;
  lines: TextLine[];
  bg?: { fill: string; border?: string; radius?: number } | null;
  position: V3;
  rotation?: V3;
  resolution?: number;
  /** Optional per-frame opacity (0..1) for reveals. */
  opacityFn?: () => number;
}

export function TextPlane({ width, height, lines, bg = null, position, rotation = [0, 0, 0], resolution = 1024, opacityFn }: TextPlaneProps) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = resolution;
    c.height = Math.max(64, Math.round((resolution * height) / width));
    return c;
  }, [resolution, width, height]);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = getState().settings.quality === "low" ? 2 : 8;
    return t;
  }, [canvas]);
  const key = JSON.stringify([lines, bg]);

  useEffect(() => {
    let alive = true;
    const draw = () => {
      drawTextCanvas(canvas, lines, bg);
      tex.needsUpdate = true;
    };
    draw();
    // Redraw once web fonts arrive (canvas text does not re-render by itself).
    if (document.fonts?.load) {
      Promise.all([document.fonts.load("48px 'Great Vibes'"), document.fonts.load("600 48px 'Cormorant Garamond'")])
        .then(() => alive && draw())
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, canvas, tex]);

  useEffect(() => () => tex.dispose(), [tex]);

  useFrame(() => {
    if (opacityFn && matRef.current) {
      const o = opacityFn();
      matRef.current.opacity = o;
      matRef.current.visible = o > 0.01;
    }
  });

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial ref={matRef} map={tex} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} opacity={opacityFn ? 0 : 1} />
    </mesh>
  );
}

// ---------------------------------------------------------------- blob shadow
export function BlobShadow({ position, radius = 1 }: { position: [number, number]; radius?: number }) {
  return (
    <mesh position={[position[0], 0.012, position[1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial map={shadowTexture()} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// ---------------------------------------------------------------- glow sprite
export function GlowSprite({ position, color = "#ffd9a0", size = 1, opacity = 0.7 }: { position: V3; color?: string; size?: number; opacity?: number }) {
  return (
    <sprite position={position} scale={[size, size, size]}>
      <spriteMaterial map={glowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

// ---------------------------------------------------------------- chandelier
const MEDALLION_PETAL_ANGLES = Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5);

/** Sculpted pastel-and-gold ceiling medallion anchoring every unified chandelier flush to the ceiling. */
function ChandelierMedallion({ x, z, goldMat = mats.gold }: { x: number; z: number; goldMat?: THREE.Material }) {
  return (
    <group position={[x, WALL_HEIGHT, z]}>
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, -0.014, 0]} scale={[0.58, 0.028, 0.58]} />
      <mesh geometry={geo.cyl} material={mats.blush} position={[0, -0.022, 0]} scale={[0.45, 0.022, 0.45]} />
      {MEDALLION_PETAL_ANGLES.map((a, i) => (
        <mesh
          key={a}
          geometry={geo.sphereLow}
          material={i % 2 === 0 ? goldMat : mats.ivory}
          position={[Math.cos(a) * 0.41, -0.018, Math.sin(a) * 0.41]}
          scale={[0.125, 0.024, 0.125]}
        />
      ))}
      <mesh geometry={geo.torus} material={goldMat} position={[0, -0.023, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.55} />
      <mesh geometry={geo.torus} material={goldMat} position={[0, -0.029, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.27} />
      <mesh geometry={geo.cyl} material={goldMat} position={[0, -0.032, 0]} scale={[0.13, 0.055, 0.13]} />
    </group>
  );
}

const softChandelierMats = {
  gold: new THREE.MeshStandardMaterial({
    color: "#dcb464",
    metalness: 0.38,
    roughness: 0.4,
    emissive: "#583d10",
    emissiveIntensity: 0.2,
  }),
  flame: new THREE.MeshStandardMaterial({
    color: "#ffe7bd",
    emissive: "#ffd596",
    emissiveIntensity: 0.72,
    roughness: 0.38,
    toneMapped: true,
  }),
  crystal: new THREE.MeshStandardMaterial({
    color: "#faeef4",
    emissive: "#e3b2ca",
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.14,
    toneMapped: true,
  }),
  crystalFinial: new THREE.MeshStandardMaterial({
    color: "#faeef4",
    emissive: "#e3b2ca",
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.14,
    toneMapped: true,
  }),
};

export function Chandelier({ position, scale = 1, softLighting = false }: { position: V3; scale?: number; softLighting?: boolean }) {
  const bulbs = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), []);
  const drops = useMemo(() => Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2), []);
  const goldMat = softLighting ? softChandelierMats.gold : mats.gold;
  const flameMat = softLighting ? softChandelierMats.flame : mats.glowWarm;

  return (
    <group>
      <ChandelierMedallion x={position[0]} z={position[2]} goldMat={goldMat} />
      <group position={position} scale={scale}>
        <mesh geometry={geo.cyl} material={goldMat} position={[0, 0.65, 0]} scale={[0.025, 1.3, 0.025]} />
        <mesh geometry={geo.cyl} material={goldMat} position={[0, 0.0, 0]} scale={[0.07, 0.5, 0.07]} />
        <mesh geometry={geo.torus} material={goldMat} rotation={[Math.PI / 2, 0, 0]} scale={[0.9, 0.9, 0.9]} />
        <mesh geometry={geo.torus} material={goldMat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} scale={[0.5, 0.5, 0.5]} />
        {bulbs.map((a, i) => (
          <group key={i} position={[Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9]}>
            <mesh geometry={geo.cylLow} material={mats.ivory} position={[0, 0.1, 0]} scale={[0.035, 0.2, 0.035]} />
            <mesh geometry={geo.sphereLow} material={flameMat} position={[0, 0.25, 0]} scale={[0.05, 0.075, 0.05]} />
          </group>
        ))}
        {drops.map((a, i) =>
          softLighting ? (
            <mesh key={i} geometry={geo.octa} material={softChandelierMats.crystal} position={[Math.cos(a) * 0.9, -0.14 - (i % 2) * 0.05, Math.sin(a) * 0.9]} scale={[0.035, 0.09, 0.035]} />
          ) : (
            <mesh key={i} geometry={geo.octa} position={[Math.cos(a) * 0.9, -0.14 - (i % 2) * 0.05, Math.sin(a) * 0.9]} scale={[0.035, 0.09, 0.035]}>
              <meshStandardMaterial color="#fff4fb" emissive="#ffd9ec" emissiveIntensity={0.5} roughness={0.1} metalness={0.2} />
            </mesh>
          )
        )}
        {softLighting ? (
          <mesh geometry={geo.octa} material={softChandelierMats.crystalFinial} position={[0, -0.45, 0]} scale={[0.09, 0.22, 0.09]} />
        ) : (
          <mesh geometry={geo.octa} position={[0, -0.45, 0]} scale={[0.09, 0.22, 0.09]}>
            <meshStandardMaterial color="#fff4fb" emissive="#ffd9ec" emissiveIntensity={0.6} roughness={0.1} />
          </mesh>
        )}
        {!softLighting && <GlowSprite position={[0, 0.1, 0]} size={3.2} opacity={0.35} />}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- balloons
export interface BalloonItem {
  p: V3;
  c: string;
  s: number;
  anchor: [number, number];
  phase: number;
  speed: number;
  metallic?: boolean;
}

export interface BalloonBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Generates an airy, non-overlapping bouquet of 4-6 helium balloons above an anchor weight.
 * Optional `bounds` (room centre-lines) keep all balloons clear of walls even during gentle sway.
 */
export function balloonCluster(
  cx: number,
  cz: number,
  n: number,
  seed: number,
  palette: string[] = BALLOON_PALETTE,
  bounds?: BalloonBounds
): BalloonItem[] {
  const r = seededRandom(seed);
  const count = Math.max(1, n);

  const items = Array.from({ length: count }, (_, i) => {
    // Golden-angle spiral keeps initial positions naturally distributed around the weight.
    const angle = i * 2.39996 + (r() - 0.5) * 0.55;
    const rad = count === 1 ? 0.08 : 0.18 + 0.34 * Math.sqrt((i + 0.35) / count);
    const scale = 0.88 + r() * 0.2;
    const tier = count > 1 ? i / (count - 1) : 0.5;
    const y = 1.9 + tier * 0.98 + (r() - 0.5) * 0.24;
    return {
      x: cx + Math.cos(angle) * rad,
      y: Math.max(1.85, Math.min(3.1, y)),
      z: cz + Math.sin(angle) * rad,
      c: palette[(i + Math.floor(r() * 2)) % palette.length],
      s: scale,
      phase: r() * Math.PI * 2,
      speed: 0.55 + r() * 0.3,
    };
  });

  const innerMinX = bounds ? bounds.minX + HT : -Infinity;
  const innerMaxX = bounds ? bounds.maxX - HT : Infinity;
  const innerMinZ = bounds ? bounds.minZ + HT : -Infinity;
  const innerMaxZ = bounds ? bounds.maxZ - HT : Infinity;

  // Iterative 3D separation pass prevents balloon-to-balloon or balloon-to-wall intersections.
  for (let iter = 0; iter < 32; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * 0.85;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz) || 1e-4;
        const minDist = 0.295 * (a.s + b.s) + 0.1;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.55;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          a.x -= nx * push;
          a.y -= ny * push * 0.65;
          a.z -= nz * push;
          b.x += nx * push;
          b.y += ny * push * 0.65;
          b.z += nz * push;
        }
      }
    }

    for (const it of items) {
      const dx = it.x - cx;
      const dz = it.z - cz;
      const dist = Math.hypot(dx, dz);
      const maxSpread = 0.64;
      if (dist > maxSpread) {
        it.x = cx + (dx / dist) * maxSpread;
        it.z = cz + (dz / dist) * maxSpread;
      }
      it.y = Math.max(1.85, Math.min(3.12, it.y));
      const wallMargin = 0.3 * it.s + 0.08;
      if (bounds) {
        it.x = Math.max(innerMinX + wallMargin, Math.min(innerMaxX - wallMargin, it.x));
        it.z = Math.max(innerMinZ + wallMargin, Math.min(innerMaxZ - wallMargin, it.z));
      }
    }
  }

  return items.map((it) => ({
    p: [it.x, it.y, it.z] as V3,
    c: it.c,
    s: it.s,
    anchor: [cx, cz] as [number, number],
    phase: it.phase,
    speed: it.speed,
    metallic: it.c === CHAMPAGNE_GOLD_COLOR,
  }));
}

/** Shared smooth latex balloon silhouette with origin (0, 0, 0) at the cinched neck knot. */
const balloonGeo = (() => {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.06),
    new THREE.Vector2(0.115, -0.056),
    new THREE.Vector2(0.048, -0.025),
    new THREE.Vector2(0.068, 0.01),
    new THREE.Vector2(0.16, 0.14),
    new THREE.Vector2(0.36, 0.35),
    new THREE.Vector2(0.62, 0.62),
    new THREE.Vector2(0.84, 0.92),
    new THREE.Vector2(0.97, 1.24),
    new THREE.Vector2(1.0, 1.53),
    new THREE.Vector2(0.93, 1.81),
    new THREE.Vector2(0.76, 2.05),
    new THREE.Vector2(0.51, 2.23),
    new THREE.Vector2(0.23, 2.34),
    new THREE.Vector2(0.0, 2.38),
  ];
  return new THREE.LatheGeometry(pts, 24);
})();
export const sharedBalloonGeo = balloonGeo;

const RIBBON_SEGS = 8;
const RIBBON_RINGS = RIBBON_SEGS + 1;
const RIBBON_SIDES = 3;
const RIBBON_R = 0.0046;
const WEIGHT_LOOP_Y = 0.145;

const _euler = new THREE.Euler();
const _knotPos = new THREE.Vector3();
const _curvePt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _uAxis = new THREE.Vector3();
const _vAxis = new THREE.Vector3();
const _refX = new THREE.Vector3(1, 0, 0);

export function Balloons({ items, celebrationStyle = false }: { items: BalloonItem[]; celebrationStyle?: boolean }) {
  const body = useRef<THREE.InstancedMesh>(null);
  const goldBody = useRef<THREE.InstancedMesh>(null);
  const reduced = useRef(prefersReducedMotion());

  const { latexIndices, goldIndices } = useMemo(() => {
    const latex: number[] = [];
    const gold: number[] = [];
    items.forEach((it, idx) => {
      if (celebrationStyle && (it.metallic || it.c === CHAMPAGNE_GOLD_COLOR)) gold.push(idx);
      else latex.push(idx);
    });
    return { latexIndices: latex, goldIndices: gold };
  }, [items, celebrationStyle]);

  const { ribbonGeo, ribbonMat, balloonMat, goldMat } = useMemo(() => {
    const vertCount = items.length * RIBBON_RINGS * RIBBON_SIDES;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let i = 0; i < items.length; i++) {
      const base = i * RIBBON_RINGS * RIBBON_SIDES;
      for (let s = 0; s < RIBBON_SEGS; s++) {
        const r0 = base + s * RIBBON_SIDES;
        const r1 = base + (s + 1) * RIBBON_SIDES;
        for (let k = 0; k < RIBBON_SIDES; k++) {
          const next = (k + 1) % RIBBON_SIDES;
          indices.push(r0 + k, r0 + next, r1 + k);
          indices.push(r1 + k, r0 + next, r1 + next);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", posAttr);
    g.setAttribute("normal", normAttr);
    g.setIndex(indices);

    const rMat = new THREE.MeshStandardMaterial({
      color: "#f7e3bd",
      roughness: 0.36,
      metalness: 0.35,
      emissive: "#5a4218",
      emissiveIntensity: 0.22,
    });

    const bMat = celebrationStyle
      ? createSatinLatexBalloonMaterial()
      : new THREE.MeshStandardMaterial({
          roughness: 0.2,
          metalness: 0.06,
          emissive: "#ffffff",
          emissiveIntensity: 0.07,
        });
    const gMat = celebrationStyle ? createChampagneGoldBalloonMaterial() : null;

    return { ribbonGeo: g, ribbonMat: rMat, balloonMat: bMat, goldMat: gMat };
  }, [items.length, celebrationStyle]);

  useEffect(
    () => () => {
      ribbonGeo.dispose();
      ribbonMat.dispose();
      balloonMat.dispose();
      goldMat?.dispose();
    },
    [ribbonGeo, ribbonMat, balloonMat, goldMat]
  );

  const slotLookup = useMemo(() => {
    const out = new Array<{ isGold: boolean; slot: number }>(items.length);
    latexIndices.forEach((idx, slot) => {
      out[idx] = { isGold: false, slot };
    });
    goldIndices.forEach((idx, slot) => {
      out[idx] = { isGold: true, slot };
    });
    return out;
  }, [items.length, latexIndices, goldIndices]);

  const anchors = useMemo(() => {
    const seen = new Map<string, [number, number]>();
    items.forEach((i) => seen.set(i.anchor.join(","), i.anchor));
    return Array.from(seen.values());
  }, [items]);

  const updatePose = (t: number) => {
    const mesh = body.current;
    const gMesh = goldBody.current;
    if (!mesh && !gMesh) return;
    const posAttr = ribbonGeo.getAttribute("position") as THREE.BufferAttribute;
    const normAttr = ribbonGeo.getAttribute("normal") as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const ringAngleStep = (Math.PI * 2) / RIBBON_SIDES;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const rScale = 0.285 * it.s;
      const ph = it.phase;
      const sp = it.speed;

      // Gentle desynchronised helium buoyancy & indoor air sway
      const floatY = t === 0 ? 0 : Math.sin(t * sp + ph) * 0.042 + Math.sin(t * sp * 0.47 + ph * 1.6) * 0.016;
      const swayX = t === 0 ? 0 : Math.sin(t * (sp * 0.72) + ph * 1.1) * 0.032 + Math.cos(t * 0.34 + ph) * 0.012;
      const swayZ = t === 0 ? 0 : Math.cos(t * (sp * 0.68) + ph * 0.9) * 0.032 + Math.sin(t * 0.31 + ph) * 0.012;

      const nx = it.p[0] + swayX;
      const ny = it.p[1] + floatY;
      const nz = it.p[2] + swayZ;

      const ax = it.anchor[0];
      const az = it.anchor[1];
      const pullDx = nx - ax;
      const pullDz = nz - az;
      const pullDy = ny - WEIGHT_LOOP_Y;

      // Balloon tilts subtly away from anchor tension with a slow gentle rock
      const baseTiltX = (pullDz / Math.max(1.2, pullDy)) * 0.24;
      const baseTiltZ = -(pullDx / Math.max(1.2, pullDy)) * 0.24;
      const rockX = t === 0 ? 0 : Math.sin(t * (sp * 0.85) + ph * 1.4) * 0.042;
      const rockZ = t === 0 ? 0 : Math.cos(t * (sp * 0.8) + ph * 0.7) * 0.042;
      const yaw = Math.sin(ph) * 0.25 + (t === 0 ? 0 : Math.sin(t * 0.28 + ph * 2.1) * 0.14);

      _euler.set(baseTiltX + rockX, yaw, baseTiltZ + rockZ, "YXZ");
      _q.setFromEuler(_euler);
      _p.set(nx, ny, nz);
      _s.setScalar(rScale);
      _m.compose(_p, _q, _s);

      const sl = slotLookup[i];
      if (sl.isGold && gMesh) gMesh.setMatrixAt(sl.slot, _m);
      else if (!sl.isGold && mesh) mesh.setMatrixAt(sl.slot, _m);

      // Exact world-space bottom knot attachment point of the rotated balloon
      _knotPos.set(0, -0.055 * rScale, 0).applyQuaternion(_q).add(_p);

      // Cubic Bezier curve from gold weight top loop (P0) -> balloon knot (P3)
      const dx = _knotPos.x - ax;
      const dy = _knotPos.y - WEIGHT_LOOP_Y;
      const dz = _knotPos.z - az;
      const horiz = Math.hypot(dx, dz);
      const perpX = horiz > 0.02 ? -dz / horiz : Math.cos(ph);
      const perpZ = horiz > 0.02 ? dx / horiz : Math.sin(ph);
      const bowSign = i % 2 === 0 ? 1 : -1;
      const bowAmp = (0.048 + Math.min(0.032, horiz * 0.035)) * bowSign;
      const breeze = t === 0 ? 0 : Math.sin(t * (sp * 0.9) + ph) * 0.022;
      const midBx = perpX * (bowAmp + breeze);
      const midBz = perpZ * (bowAmp - breeze * 0.6);

      const p1x = ax + dx * 0.16 + midBx * 0.85;
      const p1y = WEIGHT_LOOP_Y + dy * 0.32;
      const p1z = az + dz * 0.16 + midBz * 0.85;

      // Approach knot along tension vector so ribbon never pierces the balloon body
      const p2x = _knotPos.x - dx * 0.22 + midBx * 0.45;
      const p2y = _knotPos.y - dy * 0.26;
      const p2z = _knotPos.z - dz * 0.22 + midBz * 0.45;

      const baseVert = i * RIBBON_RINGS * RIBBON_SIDES;
      for (let s = 0; s < RIBBON_RINGS; s++) {
        const u = s / RIBBON_SEGS;
        const inv = 1 - u;
        const inv2 = inv * inv;
        const u2 = u * u;
        const w0 = inv2 * inv;
        const w1 = 3 * inv2 * u;
        const w2 = 3 * inv * u2;
        const w3 = u2 * u;

        _curvePt.set(
          w0 * ax + w1 * p1x + w2 * p2x + w3 * _knotPos.x,
          w0 * WEIGHT_LOOP_Y + w1 * p1y + w2 * p2y + w3 * _knotPos.y,
          w0 * az + w1 * p1z + w2 * p2z + w3 * _knotPos.z
        );

        // Derivative tangent dB/du (always predominantly +Y so stable cross frame never flips)
        const d1x = p1x - ax;
        const d1y = p1y - WEIGHT_LOOP_Y;
        const d1z = p1z - az;
        const d2x = p2x - p1x;
        const d2y = p2y - p1y;
        const d2z = p2z - p1z;
        const d3x = _knotPos.x - p2x;
        const d3y = _knotPos.y - p2y;
        const d3z = _knotPos.z - p2z;
        const tw1 = inv2;
        const tw2 = 2 * inv * u;
        const tw3 = u2;
        _tan
          .set(tw1 * d1x + tw2 * d2x + tw3 * d3x, tw1 * d1y + tw2 * d2y + tw3 * d3y, tw1 * d1z + tw2 * d2z + tw3 * d3z)
          .normalize();

        _vAxis.crossVectors(_tan, _refX);
        if (_vAxis.lengthSq() < 1e-4) _vAxis.set(0, 0, 1);
        else _vAxis.normalize();
        _uAxis.crossVectors(_vAxis, _tan).normalize();

        // Slight decorative taper at the weight/knot tie ends
        const taper = 0.85 + 0.25 * clamp01(Math.sin(u * Math.PI));
        const rad = RIBBON_R * taper;

        for (let k = 0; k < RIBBON_SIDES; k++) {
          const ang = k * ringAngleStep;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const rx = _uAxis.x * ca + _vAxis.x * sa;
          const ry = _uAxis.y * ca + _vAxis.y * sa;
          const rz = _uAxis.z * ca + _vAxis.z * sa;

          const idx3 = (baseVert + s * RIBBON_SIDES + k) * 3;
          posArr[idx3] = _curvePt.x + rx * rad;
          posArr[idx3 + 1] = _curvePt.y + ry * rad;
          posArr[idx3 + 2] = _curvePt.z + rz * rad;
          normArr[idx3] = rx;
          normArr[idx3 + 1] = ry;
          normArr[idx3 + 2] = rz;
        }
      }
    }

    if (mesh) mesh.instanceMatrix.needsUpdate = true;
    if (gMesh) gMesh.instanceMatrix.needsUpdate = true;
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const mesh = body.current;
    if (mesh) {
      latexIndices.forEach((origIdx, slot) => {
        mesh.setColorAt(slot, _c.set(items[origIdx].c));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    updatePose(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, ribbonGeo, latexIndices, goldIndices]);

  useFrame(({ clock }) => {
    if (reduced.current) return;
    updatePose(clock.elapsedTime);
  });

  return (
    <group>
      {latexIndices.length > 0 && <instancedMesh ref={body} args={[balloonGeo, balloonMat, latexIndices.length]} frustumCulled={false} />}
      {goldIndices.length > 0 && goldMat && <instancedMesh ref={goldBody} args={[balloonGeo, goldMat, goldIndices.length]} frustumCulled={false} />}
      <mesh geometry={ribbonGeo} material={ribbonMat} frustumCulled={false} />
      {anchors.map((a, i) => (
        <group key={i}>
          <BlobShadow position={a} radius={0.28} />
          {/* sculpted golden floor balloon weight with tie ring at WEIGHT_LOOP_Y */}
          <mesh geometry={geo.cyl} material={mats.gold} position={[a[0], 0.015, a[1]]} scale={[0.13, 0.03, 0.13]} />
          <mesh geometry={geo.cyl} material={mats.gold} position={[a[0], 0.068, a[1]]} scale={[0.088, 0.082, 0.088]} />
          <mesh geometry={geo.cyl} material={mats.ivory} position={[a[0], 0.112, a[1]]} scale={[0.058, 0.016, 0.058]} />
          <mesh geometry={geo.torus} material={mats.gold} position={[a[0], WEIGHT_LOOP_Y, a[1]]} scale={0.026} />
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- flowers
export interface VasePlacement {
  p: V3;
  s?: number;
  palette?: string[];
  seed?: number;
}

const vaseGeo = (() => {
  const pts = [
    [0.0, 0],
    [0.14, 0],
    [0.17, 0.05],
    [0.12, 0.2],
    [0.09, 0.32],
    [0.15, 0.45],
    [0.17, 0.5],
    [0.14, 0.5],
    [0.0, 0.5],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
})();

export const FLOWER_PALETTE = ["#ff9fc3", "#ffc2d8", "#fff0f5", "#d9c2ff", "#ffd1a8", "#f77fb0"];

export function Flowers({ vases }: { vases: VasePlacement[] }) {
  const blossom = useRef<THREE.InstancedMesh>(null);
  const center = useRef<THREE.InstancedMesh>(null);
  const stems = useRef<THREE.InstancedMesh>(null);
  const leaves = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    const out = { blossoms: [] as { p: THREE.Vector3; r: number; c: string; base: THREE.Vector3 }[], leaves: [] as { p: THREE.Vector3; rot: number; s: number }[] };
    vases.forEach((v, vi) => {
      const rnd = seededRandom((v.seed ?? 7) + vi * 31);
      const s = v.s ?? 1;
      const pal = v.palette ?? FLOWER_PALETTE;
      const base = new THREE.Vector3(v.p[0], v.p[1] + 0.5 * s, v.p[2]);
      for (let i = 0; i < 15; i++) {
        const a = rnd() * Math.PI * 2;
        const rad = Math.pow(rnd(), 0.7) * 0.34 * s;
        const h = (0.45 + (1 - rad / (0.34 * s)) * 0.22 + rnd() * 0.12) * s;
        out.blossoms.push({ p: new THREE.Vector3(base.x + Math.cos(a) * rad, base.y + h, base.z + Math.sin(a) * rad), r: (0.085 + rnd() * 0.04) * s, c: pal[Math.floor(rnd() * pal.length)], base });
      }
      for (let i = 0; i < 7; i++) {
        const a = rnd() * Math.PI * 2;
        out.leaves.push({ p: new THREE.Vector3(base.x + Math.cos(a) * 0.2 * s, base.y + (0.1 + rnd() * 0.2) * s, base.z + Math.sin(a) * 0.2 * s), rot: a, s: s * (0.8 + rnd() * 0.5) });
      }
    });
    return out;
  }, [vases]);

  useLayoutEffect(() => {
    if (!blossom.current || !center.current || !stems.current || !leaves.current) return;
    data.blossoms.forEach((b, i) => {
      _m.compose(b.p, _q.identity(), _s.set(b.r, b.r * 0.8, b.r));
      blossom.current!.setMatrixAt(i, _m);
      blossom.current!.setColorAt(i, _c.set(b.c));
      _p.copy(b.p);
      _p.y += b.r * 0.55;
      _m.compose(_p, _q.identity(), _s.set(b.r * 0.38, b.r * 0.38, b.r * 0.38));
      center.current!.setMatrixAt(i, _m);
      const dir = _p.clone().copy(b.p).sub(b.base);
      const len = dir.length();
      dir.normalize();
      _q.setFromUnitVectors(UP, dir);
      _p.copy(b.base).addScaledVector(dir, len / 2);
      _m.compose(_p, _q, _s.set(0.012, len, 0.012));
      stems.current!.setMatrixAt(i, _m);
    });
    data.leaves.forEach((l, i) => {
      _q.setFromEuler(new THREE.Euler(0.5, -l.rot, 0.9));
      _m.compose(l.p, _q, _s.set(0.15 * l.s, 0.025, 0.06 * l.s));
      leaves.current!.setMatrixAt(i, _m);
    });
    [blossom, center, stems, leaves].forEach((r) => {
      r.current!.instanceMatrix.needsUpdate = true;
      if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true;
    });
  }, [data]);

  return (
    <group>
      {vases.map((v, i) => (
        <group key={i}>
          <mesh geometry={vaseGeo} material={mats.porcelain} position={v.p} scale={v.s ?? 1} />
          <mesh geometry={geo.torus} material={mats.gold} position={[v.p[0], v.p[1] + 0.5 * (v.s ?? 1), v.p[2]]} rotation={[Math.PI / 2, 0, 0]} scale={0.145 * (v.s ?? 1)} />
        </group>
      ))}
      <instancedMesh ref={blossom} args={[geo.sphere, undefined, data.blossoms.length]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.6} emissive="#ffffff" emissiveIntensity={0.12} />
      </instancedMesh>
      <instancedMesh ref={center} args={[geo.sphereLow, undefined, data.blossoms.length]} frustumCulled={false} material={mats.gold} />
      <instancedMesh ref={stems} args={[geo.cylLow, undefined, data.blossoms.length]} frustumCulled={false} material={mats.leaf} />
      <instancedMesh ref={leaves} args={[geo.sphereLow, undefined, data.leaves.length]} frustumCulled={false} material={mats.leaf} />
    </group>
  );
}

// ---------------------------------------------------------------- strands (fairy lights / bunting)
export interface Strand {
  a: V3;
  b: V3;
  sag?: number;
  n?: number;
}

function strandPoint(s: Strand, t: number, out: THREE.Vector3): THREE.Vector3 {
  out.set(s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t - (s.sag ?? 0.4) * 4 * t * (1 - t), s.a[2] + (s.b[2] - s.a[2]) * t);
  return out;
}

function strandWire(strands: Strand[], color: string, opacity = 0.9): THREE.LineSegments {
  const pts: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  strands.forEach((s) => {
    for (let i = 0; i < 24; i++) {
      strandPoint(s, i / 24, a);
      strandPoint(s, (i + 1) / 24, b);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}

const BULB_COLORS = ["#ffe2a8", "#ffbfdc", "#e3d1ff", "#fff3d6"];

export function FairyLights({ strands }: { strands: Strand[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lastUpdate = useRef(0);
  const wire = useMemo(() => strandWire(strands, "#d6b36c"), [strands]);
  const bulbs = useMemo(() => {
    const list: { p: THREE.Vector3; c: THREE.Color }[] = [];
    let k = 0;
    strands.forEach((s) => {
      const n = s.n ?? 14;
      for (let i = 1; i < n; i++) {
        list.push({ p: strandPoint(s, i / n, new THREE.Vector3()), c: new THREE.Color(BULB_COLORS[k++ % BULB_COLORS.length]) });
      }
    });
    return list;
  }, [strands]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    bulbs.forEach((b, i) => {
      _m.compose(b.p, _q.identity(), _s.set(0.045, 0.06, 0.045));
      mesh.current!.setMatrixAt(i, _m);
      mesh.current!.setColorAt(i, b.c);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [bulbs]);

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m || !m.instanceColor) return;
    const s = getState();
    const now = clock.elapsedTime;
    // Throttle instance color buffer uploads only on low quality (~24 Hz) so mobile matches desktop fidelity on medium/high.
    if (s.settings.quality === "low" && now - lastUpdate.current < 0.042) return;
    lastUpdate.current = now;
    const t = now * (1 + fx.celebrate * 3.5);
    for (let i = 0; i < bulbs.length; i++) {
      const v = 0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.93) + fx.celebrate * 0.3;
      _c.copy(bulbs[i].c).multiplyScalar(Math.min(1.4, Math.max(0.25, v)));
      m.setColorAt(i, _c);
    }
    m.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <primitive object={wire} />
      <instancedMesh ref={mesh} args={[geo.sphereLow, undefined, bulbs.length]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const flagGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.15, 0);
  s.lineTo(0.15, 0);
  s.lineTo(0, -0.38);
  s.closePath();
  return new THREE.ShapeGeometry(s);
})();
const cardGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.14, 0);
  s.lineTo(0.14, 0);
  s.lineTo(0.14, -0.36);
  s.lineTo(-0.14, -0.36);
  s.closePath();
  return new THREE.ShapeGeometry(s);
})();

export function Bunting({ strands, shape = "flag", colors = PASTELS }: { strands: Strand[]; shape?: "flag" | "card"; colors?: string[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const wire = useMemo(() => strandWire(strands, "#f3e3c6", 1), [strands]);
  const flags = useMemo(() => {
    const list: { m: THREE.Matrix4; c: string }[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    let k = 0;
    strands.forEach((s) => {
      const n = s.n ?? 12;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        strandPoint(s, t, a);
        strandPoint(s, Math.min(1, t + 0.01), b);
        const rotY = Math.atan2(-(b.z - a.z), b.x - a.x);
        const m = new THREE.Matrix4().compose(a.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(1, 1, 1));
        list.push({ m, c: colors[k++ % colors.length] });
      }
    });
    return list;
  }, [strands, colors]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    flags.forEach((f, i) => {
      mesh.current!.setMatrixAt(i, f.m);
      mesh.current!.setColorAt(i, _c.set(f.c));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [flags]);

  return (
    <group>
      <primitive object={wire} />
      <instancedMesh ref={mesh} args={[shape === "flag" ? flagGeo : cardGeo, undefined, flags.length]} frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} emissive="#ffffff" emissiveIntensity={0.18} />
      </instancedMesh>
    </group>
  );
}

// ---------------------------------------------------------------- streamers (ribbons)
export function Streamers({ items }: { items: { p: V3; len: number; color: string; phase?: number }[] }) {
  const meshes = useMemo(
    () =>
      items.map((it, idx) => {
        const N = 40;
        const pos: number[] = [];
        const idxs: number[] = [];
        const ph = it.phase ?? idx * 1.7;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const cx = Math.sin(t * 9 + ph) * 0.14 * Math.sqrt(t);
          const cz = Math.cos(t * 9 + ph) * 0.14 * Math.sqrt(t);
          const y = -it.len * t;
          const ang = t * 7 + ph;
          const wx = Math.cos(ang) * 0.045;
          const wz = Math.sin(ang) * 0.045;
          pos.push(cx - wx, y, cz - wz, cx + wx, y, cz + wz);
          if (i < N) {
            const o = i * 2;
            idxs.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idxs);
        g.computeVertexNormals();
        return g;
      }),
    [items]
  );
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} geometry={meshes[i]} position={it.p}>
          <meshStandardMaterial color={it.color} side={THREE.DoubleSide} roughness={0.5} emissive={it.color} emissiveIntensity={0.15} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- sheer drape
export function Drape({ width, height = 3.8, position, rotation = [0, 0, 0], color = "#ffd6e8" }: { width: number; height?: number; position: V3; rotation?: V3; color?: string }) {
  const g = useMemo(() => {
    const pg = new THREE.PlaneGeometry(width, height, Math.round(width * 6), 1);
    const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5) * 0.09);
    pg.computeVertexNormals();
    return pg;
  }, [width, height]);
  return (
    <mesh geometry={g} position={position} rotation={rotation}>
      <meshStandardMaterial color={color} transparent opacity={0.4} side={THREE.DoubleSide} roughness={0.9} depthWrite={false} emissive={color} emissiveIntensity={0.2} />
    </mesh>
  );
}

// ---------------------------------------------------------------- furniture
export function Column({ position, height = WALL_HEIGHT - 0.1 }: { position: [number, number]; height?: number }) {
  const [x, z] = position;
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={geo.box} material={mats.ivory} position={[0, 0.12, 0]} scale={[0.8, 0.24, 0.8]} />
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, 0.27, 0]} scale={[0.36, 0.06, 0.36]} />
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, height / 2, 0]} scale={[0.27, height - 0.5, 0.27]} />
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, height - 0.25, 0]} scale={[0.34, 0.07, 0.34]} />
      <mesh geometry={geo.box} material={mats.ivory} position={[0, height - 0.1, 0]} scale={[0.78, 0.2, 0.78]} />
      <BlobShadow position={[0, 0]} radius={0.9} />
    </group>
  );
}

/** Architectural ivory-and-gold exhibition pillar sized cleanly from floor to ceiling with warm capital detail. */
export function GalleryPillar({ position, height = WALL_HEIGHT }: { position: [number, number]; height?: number }) {
  const [x, z] = position;
  const shaftBottom = 0.38;
  const shaftTop = height - 0.48;
  const shaftH = shaftTop - shaftBottom;

  return (
    <group position={[x, 0, z]}>
      <BlobShadow position={[0, 0]} radius={0.92} />

      {/* Grounded square plinth and golden base mouldings */}
      <mesh geometry={geo.box} material={mats.ivory} position={[0, 0.1, 0]} scale={[0.78, 0.2, 0.78]} />
      <mesh geometry={geo.box} material={mats.gold} position={[0, 0.215, 0]} scale={[0.73, 0.035, 0.73]} />
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, 0.285, 0]} scale={[0.325, 0.11, 0.325]} />
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, 0.36, 0]} scale={[0.29, 0.05, 0.29]} />
      <mesh geometry={geo.torus} material={mats.gold} position={[0, 0.335, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.295} />

      {/* Smooth cylindrical ivory shaft with subtle chair-rail and astragal gold bands */}
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, shaftBottom + shaftH / 2, 0]} scale={[0.235, shaftH, 0.235]} />
      <mesh geometry={geo.torus} material={mats.gold} position={[0, 1.06, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.242} />
      <mesh geometry={geo.torus} material={mats.gold} position={[0, shaftTop - 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.245} />

      {/* Flared golden & ivory capital with soft warm accent glow */}
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, shaftTop + 0.03, 0]} scale={[0.275, 0.06, 0.275]} />
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, shaftTop + 0.13, 0]} scale={[0.31, 0.15, 0.31]} />
      <mesh geometry={geo.torus} material={mats.gold} position={[0, shaftTop + 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.31} />
      <mesh geometry={geo.box} material={mats.gold} position={[0, height - 0.235, 0]} scale={[0.73, 0.055, 0.73]} />
      <mesh geometry={geo.box} material={mats.ivory} position={[0, height - 0.1, 0]} scale={[0.78, 0.21, 0.78]} />

      <GlowSprite position={[0, shaftTop + 0.08, 0]} color="#ffe4b8" size={1.35} opacity={0.18} />
    </group>
  );
}

export function Bench({ position, rotY = 0, length = 2.0 }: { position: V3; rotY?: number; length?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh geometry={geo.box} material={mats.blush} position={[0, 0.46, 0]} scale={[length, 0.14, 0.62]} />
      <mesh geometry={geo.box} material={mats.gold} position={[0, 0.37, 0]} scale={[length + 0.04, 0.04, 0.66]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} geometry={geo.cylLow} material={mats.gold} position={[sx * (length / 2 - 0.1), 0.17, sz * 0.24]} scale={[0.03, 0.34, 0.03]} />
        ))
      )}
      <BlobShadow position={[0, 0]} radius={length * 0.65} />
    </group>
  );
}

export function Loveseat({ position, rotY = 0 }: { position: V3; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh geometry={geo.box} material={mats.rose} position={[0, 0.32, 0]} scale={[2.1, 0.4, 1.0]} />
      <mesh geometry={geo.box} material={mats.rose} position={[0, 0.78, -0.42]} scale={[2.1, 0.7, 0.2]} />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={geo.box} material={mats.rose} position={[s * 1.0, 0.55, 0]} scale={[0.2, 0.55, 1.0]} />
      ))}
      {[-0.46, 0.46].map((x) => (
        <mesh key={x} geometry={geo.box} material={mats.blush} position={[x, 0.58, 0.05]} scale={[0.9, 0.18, 0.78]} />
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`f${sx}`} geometry={geo.cylLow} material={mats.gold} position={[sx * 0.95, 0.06, 0.4]} scale={[0.04, 0.12, 0.04]} />
      ))}
      <BlobShadow position={[0, 0]} radius={1.5} />
    </group>
  );
}

export function GiftBox({ position, size = 0.5, color = "#f6a9c6", ribbon = "#fff1c9", rotY = 0 }: { position: V3; size?: number; color?: string; ribbon?: string; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={size}>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.5, 0]} scale={[1.02, 1.02, 0.16]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={ribbon} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.5, 0]} scale={[0.16, 1.02, 1.02]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={ribbon} roughness={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.16, 1.1, 0]} rotation={[0, 0, s * 0.6]} scale={[0.22, 0.12, 0.1]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={ribbon} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Floor lantern with a warm glow. */
export function Lantern({ position }: { position: [number, number] }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, 0.04, 0]} scale={[0.22, 0.08, 0.22]} />
      <mesh geometry={geo.cylLow} material={mats.gold} position={[0, 0.75, 0]} scale={[0.025, 1.4, 0.025]} />
      <mesh geometry={geo.sphere} material={mats.glowWarm} position={[0, 1.55, 0]} scale={[0.17, 0.2, 0.17]} />
      <mesh geometry={geo.torus} material={mats.gold} position={[0, 1.38, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.14} />
      <GlowSprite position={[0, 1.55, 0]} size={1.8} opacity={0.5} />
      <BlobShadow position={[0, 0]} radius={0.5} />
    </group>
  );
}

export function FlowerStand({ position, h = 0.9 }: { position: [number, number]; h?: number }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh geometry={geo.cyl} material={mats.ivory} position={[0, h / 2, 0]} scale={[0.2, h, 0.2]} />
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, h, 0]} scale={[0.28, 0.05, 0.28]} />
      <mesh geometry={geo.cyl} material={mats.gold} position={[0, 0.04, 0]} scale={[0.3, 0.08, 0.3]} />
      <BlobShadow position={[0, 0]} radius={0.55} />
    </group>
  );
}

/** Decorative woven circular rug (cream, pastel & champagne-gold trim) with polygonOffset to avoid z-fighting. */
export function RoundRug({ x, z, r, kind, y = 0.014 }: { x: number; z: number; r: number; kind: "pink" | "lavender" | "rose"; y?: number }) {
  const tex = useMemo(() => rugTexture(kind), [kind]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]}>
      <circleGeometry args={[r, 64]} />
      <meshStandardMaterial
        map={tex}
        transparent
        alphaTest={0.5}
        roughness={0.95}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </mesh>
  );
}


