/**
 * Complete visual & interactive furnishings exclusive to the Birthday Celebration Room:
 *  - Soft pink/lavender/gold ambient, warm backlit banner glow, and photo-booth wash
 *  - Central pastel-pink & gold aisle carpet runner with symmetrical floral/fairy-light stands
 *  - Curved pastel-pink lounge sofas paired with miniature refreshment tables
 *  - Lush asymmetric 3D pastel & metallic-gold balloon arch framing cake & banner
 *  - Interactive pastel-pink & gold confetti cannon stands around the cake stage
 *  - Four interactive openable surprise gift displays near the stage & lounge areas
 *  - East-wall Birthday Photo Booth, ceiling balloon clusters, corner flower urns, floor edge trim, and ambient particles
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { audio } from "../audio/AudioManager.ts";
import { messageConfig } from "../config/messageConfig.ts";
import {
  CELEBRATION_ARCH,
  CELEBRATION_PHOTO_BOOTH,
  CELEBRATION_WELCOME_EASEL,
  WELCOME_EASEL_FRAME_SCALE,
  ROOMS,
  VIDEO_SPEAKER_OFFSET,
  WALL_HEIGHT,
} from "../config/museumConfig.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { openBirthdayLetter, openGift } from "./actions.ts";
import { burst, onCannonSalvo } from "./fx.ts";
import { registerInteractable } from "./InteractionManager.tsx";
import {
  BALLOON_PALETTE,
  BlobShadow,
  createChampagneGoldBalloonMaterial,
  createSatinLatexBalloonMaterial,
  FairyLights,
  FLOWER_PALETTE,
  Flowers,
  FlowerStand,
  GlowSprite,
  Lantern,
  mats,
  shared,
  sharedBalloonGeo,
  type Strand,
} from "./props.tsx";
import { getState, useGame } from "./store.ts";
import { glowTexture, runnerTexture, seededRandom } from "./textures.ts";

type V3 = [number, number, number];
const CEIL = WALL_HEIGHT;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _e = new THREE.Euler();

// ------------------------------------------------------------------ Lighting
export function CelebrationLighting() {
  return (
    <group>
      {/* Balanced, diffused pink & lavender fills positioned cleanly below ceiling to prevent white hotspots */}
      <pointLight position={[-6.2, 2.65, -34.5]} color="#ffd4e8" intensity={2.4} distance={13} decay={2} />
      <pointLight position={[6.2, 2.65, -35.8]} color="#e2d0ff" intensity={2.4} distance={13} decay={2} />
      {/* Gentle warm illumination for the north banner and balloon arch backdrop */}
      <pointLight position={[0, 2.75, -45.6]} color="#ffe4c4" intensity={2.2} distance={9} decay={2} />
      {/* Soft photo-booth accent wash (offset inward into room from east wall) */}
      <pointLight
        position={[CELEBRATION_PHOTO_BOOTH.x - 1.55, 2.55, CELEBRATION_PHOTO_BOOTH.z]}
        color="#ffe5f2"
        intensity={1.1}
        distance={6.0}
        decay={2}
      />
    </group>
  );
}

// ------------------------------------------------------------------ Central Aisle Runner & Floral Stands
export function CelebrationAisleRunner() {
  // Ends at z = -36.60 so both the runner and its ±1.28 m gold rails tuck cleanly under the RoundRug rim (r = 3.7 at z = -40 -> -36.537 at x = ±1.28) with zero overlap zone.
  const runnerLen = 8.1;
  const runnerZ = -32.55;
  const runnerTex = useMemo(() => runnerTexture(2.5), []);

  useEffect(() => () => runnerTex.dispose(), [runnerTex]);

  const aisleStands = useMemo<[number, number, number][]>(
    () => [
      [-2.15, -30.4, 101],
      [2.15, -30.4, 102],
      [-2.15, -33.3, 103],
      [2.15, -33.3, 104],
    ],
    []
  );

  const bulbAngles = useMemo(() => Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2), []);

  return (
    <group>
      {/* Plush pastel-pink & gold center aisle carpet leading cleanly to the circular cake rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, runnerZ]}>
        <planeGeometry args={[2.5, runnerLen]} />
        <meshStandardMaterial
          map={runnerTex}
          roughness={0.94}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      {([-1.28, 1.28] as const).map((rx) => (
        <mesh key={rx} position={[rx, 0.0115, runnerZ]} material={mats.gold}>
          <boxGeometry args={[0.045, 0.003, runnerLen]} />
        </mesh>
      ))}

      {/* Symmetrical low ivory-and-gold floral & fairy-light pedestals flanking the runner */}
      {aisleStands.map(([x, z, seed]) => (
        <group key={seed} position={[x, 0, z]}>
          <BlobShadow position={[0, 0]} radius={0.44} />
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.04, 0]} scale={[0.2, 0.08, 0.2]} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.095, 0]} scale={[0.17, 0.03, 0.17]} />
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.38, 0]} scale={[0.115, 0.56, 0.115]} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.67, 0]} scale={[0.2, 0.045, 0.2]} />
          <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.69, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.195} />
          {bulbAngles.map((a, bi) => (
            <mesh
              key={bi}
              geometry={shared.geo.sphereLow}
              material={mats.glowWarm}
              position={[Math.cos(a) * 0.2, 0.68, Math.sin(a) * 0.2]}
              scale={0.016}
            />
          ))}
        </group>
      ))}
      <Flowers vases={aisleStands.map(([x, z, seed]) => ({ p: [x, 0.69, z], s: 0.56, seed, palette: FLOWER_PALETTE }))} />
    </group>
  );
}

// ------------------------------------------------------------------ Party Lounges & Refreshment Tables
function CurvedPastelSofa({ position, rotY }: { position: V3; rotY: number }) {
  const cushions = useMemo(() => [-0.62, 0, 0.62], []);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={1.25} />
      {/* Base plinth & tapered golden legs */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.22, 0]} scale={[2.0, 0.14, 0.88]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.145, 0]} scale={[2.04, 0.04, 0.92]} />
      {([-0.88, 0.88] as const).map((lx) =>
        ([-0.34, 0.34] as const).map((lz) => (
          <mesh key={`${lx}${lz}`} geometry={shared.geo.cylLow} material={mats.gold} position={[lx, 0.065, lz]} scale={[0.032, 0.13, 0.032]} />
        ))
      )}

      {/* Three contoured blush seat cushions */}
      {cushions.map((cx, idx) => (
        <group key={cx} position={[cx, 0.36, 0.05]} rotation={[0, idx === 0 ? 0.08 : idx === 2 ? -0.08 : 0, 0]}>
          <mesh geometry={shared.geo.box} position={[0, 0, 0]} scale={[0.63, 0.16, 0.74]}>
            <meshStandardMaterial color="#fbd0e0" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Curved wrap-around tufted pink backrest & sculpted bolsters */}
      {[
        { p: [0, 0.66, -0.34] as V3, ry: 0, sx: 1.32 },
        { p: [-0.82, 0.66, -0.22] as V3, ry: 0.34, sx: 0.62 },
        { p: [0.82, 0.66, -0.22] as V3, ry: -0.34, sx: 0.62 },
      ].map((seg, idx) => (
        <mesh key={idx} geometry={shared.geo.box} position={seg.p} rotation={[0, seg.ry, 0]} scale={[seg.sx, 0.56, 0.2]}>
          <meshStandardMaterial color="#f5a6c4" roughness={0.76} />
        </mesh>
      ))}
      {([-0.98, 0.98] as const).map((ax) => (
        <mesh key={ax} geometry={shared.geo.cyl} position={[ax, 0.5, 0.02]} rotation={[Math.PI / 2, 0, ax < 0 ? 0.22 : -0.22]} scale={[0.13, 0.82, 0.13]}>
          <meshStandardMaterial color="#f5a6c4" roughness={0.72} />
        </mesh>
      ))}

      {/* Throw pillows in cream & pastel lavender */}
      <mesh position={[-0.64, 0.54, -0.14]} rotation={[-0.25, 0.28, 0.1]} scale={[0.32, 0.3, 0.12]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e0d0fa" roughness={0.82} />
      </mesh>
      <mesh position={[0.64, 0.54, -0.14]} rotation={[-0.25, -0.28, -0.1]} scale={[0.32, 0.3, 0.12]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#fff3e2" roughness={0.82} />
      </mesh>
    </group>
  );
}

function RefreshmentPartyTable({ position, rotY = 0 }: { position: V3; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={0.72} />
      {/* Ivory-and-gold round cocktail table */}
      <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.03, 0]} scale={[0.3, 0.06, 0.3]} />
      <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.34, 0]} scale={[0.085, 0.58, 0.085]} />
      <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.36, 0]} scale={[0.11, 0.05, 0.11]} />
      <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.65, 0]} scale={[0.56, 0.045, 0.56]} />
      <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.56} />

      {/* Center mini warm glowing tea-light candle */}
      <mesh geometry={shared.geo.cylLow} position={[0, 0.71, 0]} scale={[0.045, 0.075, 0.045]}>
        <meshStandardMaterial color="#fff8ef" roughness={0.4} transparent opacity={0.9} />
      </mesh>
      <mesh geometry={shared.geo.sphereLow} material={mats.glowWarm} position={[0, 0.765, 0]} scale={[0.015, 0.028, 0.015]} />
      <GlowSprite position={[0, 0.77, 0]} color="#ffdca4" size={0.18} opacity={0.26} />

      {/* Two miniature pastel plates & frosted cupcakes */}
      {([-0.24, 0.24] as const).map((px, idx) => (
        <group key={px} position={[px, 0.675, idx === 0 ? 0.12 : -0.1]}>
          <mesh geometry={shared.geo.cyl} material={mats.porcelain} scale={[0.11, 0.015, 0.11]} />
          <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.005, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.105} />
          <mesh geometry={shared.geo.cylLow} position={[0, 0.032, 0]} scale={[0.042, 0.055, 0.042]}>
            <meshStandardMaterial color={idx === 0 ? "#f7aec8" : "#d7c4f7"} roughness={0.7} />
          </mesh>
          <mesh geometry={shared.geo.sphere} position={[0, 0.07, 0]} scale={[0.05, 0.038, 0.05]}>
            <meshStandardMaterial color="#fffaf5" roughness={0.4} />
          </mesh>
          <mesh geometry={shared.geo.sphereLow} position={[0, 0.112, 0]} scale={0.014}>
            <meshStandardMaterial color="#e54b76" roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Two miniature pastel drinks with tiny gold straws */}
      {([-0.14, 0.18] as const).map((dx, idx) => (
        <group key={dx} position={[dx, 0.675, idx === 0 ? -0.2 : 0.22]}>
          <mesh geometry={shared.geo.cylLow} position={[0, 0.06, 0]} scale={[0.04, 0.12, 0.04]}>
            <meshStandardMaterial color={idx === 0 ? "#ffb8d2" : "#dcc8ff"} transparent opacity={0.85} roughness={0.15} />
          </mesh>
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0.018, 0.135, 0]} rotation={[0, 0, -0.25]} scale={[0.006, 0.1, 0.006]} />
        </group>
      ))}
    </group>
  );
}

export function CelebrationLounges() {
  return (
    <group>
      {/* Left (West) Lounge */}
      <CurvedPastelSofa position={[-8.2, 0, -31.8]} rotY={2.15} />
      <RefreshmentPartyTable position={[-5.7, 0, -32.9]} rotY={0.4} />
      {/* Right (East) Lounge */}
      <CurvedPastelSofa position={[8.2, 0, -31.8]} rotY={-2.15} />
      <RefreshmentPartyTable position={[5.7, 0, -32.9]} rotY={-0.4} />
    </group>
  );
}

// ------------------------------------------------------------------ Asymmetric Grand Balloon Arch & Backlit Banner
// Centered pear/teardrop silhouette sharing props.tsx's sculpted knot & rounded dome profile.
const archBalloonGeo = sharedBalloonGeo.clone().translate(0, -1.42, 0);
const _up = new THREE.Vector3(0, 1, 0);

/** 10% lowered Y elevation (`3.0 * 0.9 = 2.7`) keeping the north banner cleanly beneath the balloon arch. */
export const CELEBRATION_BANNER_Y = 2.7;

export function CelebrationBackdropStageArch() {
  const latexRef = useRef<THREE.InstancedMesh>(null);
  const goldRef = useRef<THREE.InstancedMesh>(null);

  const { archCurve, archCurveGeo, latexMat, goldMat } = useMemo(() => {
    const ax = CELEBRATION_ARCH.x;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-ax, 2.12, 0),
      new THREE.Vector3(-ax + 0.2, 3.12, 0),
      new THREE.Vector3(-(ax - 1.02), 3.84, 0),
      new THREE.Vector3(-4.1, 4.03, 0),
      new THREE.Vector3(0, 4.08, 0),
      new THREE.Vector3(4.1, 4.03, 0),
      new THREE.Vector3(ax - 1.02, 3.84, 0),
      new THREE.Vector3(ax - 0.2, 3.12, 0),
      new THREE.Vector3(ax, 2.12, 0),
    ]);
    return {
      archCurve: curve,
      archCurveGeo: new THREE.TubeGeometry(curve, 56, 0.038, 12, false),
      latexMat: createSatinLatexBalloonMaterial(),
      goldMat: createChampagneGoldBalloonMaterial(),
    };
  }, []);

  useEffect(
    () => () => {
      archCurveGeo.dispose();
      latexMat.dispose();
      goldMat.dispose();
    },
    [archCurveGeo, latexMat, goldMat]
  );

  // Lush, gap-free staggered spiral clusters wrapping the support tube & columns
  const { pastelBalloons, goldBalloons } = useMemo(() => {
    const r = seededRandom(2026);
    const palette = ["#f9b2cd", "#ffd7e7", "#d8c5f8", "#fff6ea"];
    const pastel: { p: V3; q: [number, number, number, number]; s: V3; c: string }[] = [];
    const gold: { p: V3; q: [number, number, number, number]; s: V3 }[] = [];

    const ax = CELEBRATION_ARCH.x;
    const az = CELEBRATION_ARCH.z;
    const legMinY = 0.5;
    const legTopY = 2.12;

    // Sample uniform spine nodes: left column (6) -> arch curve (30) -> right column (6) = 42 stations
    const spine: { pt: THREE.Vector3; tan: THREE.Vector3; asym: number }[] = [];
    const legCount = 6;
    for (let i = 0; i < legCount; i++) {
      const k = i / legCount;
      spine.push({
        pt: new THREE.Vector3(-ax, legMinY + k * (legTopY - legMinY), 0),
        tan: new THREE.Vector3(0, 1, 0),
        asym: 1.08,
      });
    }
    const curveCount = 31;
    for (let i = 0; i < curveCount; i++) {
      const u = i / (curveCount - 1);
      const pt = archCurve.getPointAt(u);
      const tan = archCurve.getTangentAt(u).normalize();
      // Fuller asymmetric cluster along left shoulder & crown
      const asym = u < 0.55 ? 1.12 - u * 0.14 : 1.0 - (u - 0.55) * 0.2;
      spine.push({ pt, tan, asym });
    }
    for (let i = 1; i <= legCount; i++) {
      const k = i / legCount;
      spine.push({
        pt: new THREE.Vector3(ax, legTopY - k * (legTopY - legMinY), 0),
        tan: new THREE.Vector3(0, -1, 0),
        asym: 0.92,
      });
    }

    const normalA = new THREE.Vector3();
    const normalB = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const outVec = new THREE.Vector3();
    const qOut = new THREE.Quaternion();
    const qJit = new THREE.Quaternion();
    const eJit = new THREE.Euler();

    spine.forEach((node, si) => {
      normalA.crossVectors(node.tan, zAxis).normalize();
      normalB.copy(zAxis);

      const lobes = si % 2 === 0 ? 4 : 3;
      const baseTheta = si * 1.18;
      for (let li = 0; li < lobes; li++) {
        const theta = baseTheta + (li * Math.PI * 2) / lobes + (r() - 0.5) * 0.35;
        outVec
          .copy(normalA)
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(normalB, Math.sin(theta))
          .normalize();

        const isGold = (si * 3 + li) % 5 === 1;
        const baseRad = (isGold ? 0.17 : 0.21) + r() * 0.08;
        const rad = baseRad * node.asym;
        const offsetAlong = (r() - 0.5) * 0.12;
        const radialOff = rad * 0.58 + r() * 0.04;

        let bx = node.pt.x + node.tan.x * offsetAlong + outVec.x * radialOff;
        let by = node.pt.y + node.tan.y * offsetAlong + outVec.y * radialOff;
        let bz = az + node.pt.z * offsetAlong + outVec.z * radialOff;

        // Keep lower column balloons clear of FlowerTable (±5.90, y <= 1.85) & rear wall
        if (by < 1.9 && Math.abs(bx) < ax) {
          bx = Math.sign(node.pt.x || 1) * Math.max(Math.abs(bx), ax - 0.04);
          bz = Math.max(bz, az + 0.06);
        }
        // Keep crown balloons strictly below ceiling tray (y = 4.372) and well above banner text
        by = Math.min(by, 4.34 - rad * 0.96);
        if (Math.abs(bx) < 4.55 && by > 3.2) {
          by = Math.max(by, 3.88);
        }
        bz = Math.max(bz, -47.42);

        const dir = outVec.clone().addScaledVector(node.tan, (r() - 0.5) * 0.45).normalize();
        qOut.setFromUnitVectors(_up, dir);
        eJit.set((r() - 0.5) * 0.28, r() * Math.PI * 2, (r() - 0.5) * 0.28);
        qJit.setFromEuler(eJit);
        qOut.multiply(qJit);

        const q: [number, number, number, number] = [qOut.x, qOut.y, qOut.z, qOut.w];
        const s: V3 = [rad * 0.96, rad * 0.94, rad * 0.96];
        if (isGold) {
          gold.push({ p: [bx, by, bz], q, s });
        } else {
          pastel.push({ p: [bx, by, bz], q, s, c: palette[(si + li) % palette.length] });
        }
      }
    });

    // Extra luxury mini champagne-gold & pearl accents tucked into seams along left & right shoulders + crest
    for (let j = 0; j < 28; j++) {
      const u = 0.06 + (j / 27) * 0.88;
      const pt = archCurve.getPointAt(u);
      const tan = archCurve.getTangentAt(u).normalize();
      normalA.crossVectors(tan, zAxis).normalize();
      const ang = j * 2.35;
      outVec
        .copy(normalA)
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(zAxis, Math.sin(ang) * 0.8 + 0.35)
        .normalize();
      const rad = 0.1 + r() * 0.045;
      const radialOff = rad * 0.95 + 0.1;
      const bx = pt.x + outVec.x * radialOff;
      const by = Math.min(4.33 - rad, pt.y + outVec.y * radialOff);
      const bz = Math.max(-47.38, az + outVec.z * radialOff);

      qOut.setFromUnitVectors(_up, outVec);
      const q: [number, number, number, number] = [qOut.x, qOut.y, qOut.z, qOut.w];
      const s: V3 = [rad, rad, rad];
      if (j % 3 === 2) {
        pastel.push({ p: [bx, by, bz], q, s, c: "#fff6ea" });
      } else {
        gold.push({ p: [bx, by, bz], q, s });
      }
    }

    return { pastelBalloons: pastel, goldBalloons: gold };
  }, [archCurve]);

  useLayoutEffect(() => {
    if (latexRef.current) {
      pastelBalloons.forEach((b, i) => {
        _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
        _p.set(b.p[0], b.p[1], b.p[2]);
        _s.set(b.s[0], b.s[1], b.s[2]);
        _m.compose(_p, _q, _s);
        latexRef.current!.setMatrixAt(i, _m);
        latexRef.current!.setColorAt(i, _c.set(b.c));
      });
      latexRef.current.instanceMatrix.needsUpdate = true;
      if (latexRef.current.instanceColor) latexRef.current.instanceColor.needsUpdate = true;
    }
    if (goldRef.current) {
      goldBalloons.forEach((b, i) => {
        _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
        _p.set(b.p[0], b.p[1], b.p[2]);
        _s.set(b.s[0], b.s[1], b.s[2]);
        _m.compose(_p, _q, _s);
        goldRef.current!.setMatrixAt(i, _m);
      });
      goldRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [pastelBalloons, goldBalloons]);

  return (
    <group>
      {/* Subtle warm-gold border frame behind the north banner */}
      <group position={[0, CELEBRATION_BANNER_Y, -47.83]}>
        <mesh>
          <planeGeometry args={[9.36, 2.18]} />
          <meshStandardMaterial color="#e8c274" emissive="#7d5e20" emissiveIntensity={0.12} roughness={0.42} metalness={0.32} />
        </mesh>
      </group>

      {/* Supporting champagne-gold columns & curve framing the banner cleanly along the rear wall */}
      {([-CELEBRATION_ARCH.x, CELEBRATION_ARCH.x] as const).map((x) => (
        <group key={x} position={[x, 0, CELEBRATION_ARCH.z]}>
          <BlobShadow position={[0, 0]} radius={0.55} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.05, 0]} scale={[0.28, 0.1, 0.28]} />
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.16, 0]} scale={[0.22, 0.12, 0.22]} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 1.12, 0]} scale={[0.042, 1.9, 0.042]} />
        </group>
      ))}
      <mesh geometry={archCurveGeo} material={mats.gold} position={[0, 0, CELEBRATION_ARCH.z]} />

      {/* Lush, gap-free teardrop satin pastel & bright champagne-gold balloon garland */}
      <instancedMesh ref={latexRef} args={[archBalloonGeo, latexMat, pastelBalloons.length]} frustumCulled={false} />
      <instancedMesh ref={goldRef} args={[archBalloonGeo, goldMat, goldBalloons.length]} frustumCulled={false} />
    </group>
  );
}

// ------------------------------------------------------------------ Interactive Pink-and-Gold Confetti Cannons
interface CannonSpec {
  id: string;
  index: number;
  pos: V3;
  rotY: number;
}

const _muzzlePos = new THREE.Vector3();
const _breechPos = new THREE.Vector3();
const _barrelDir = new THREE.Vector3();

function ConfettiCannonStand({ spec }: { spec: CannonSpec }) {
  const hitRef = useRef<THREE.Mesh>(null);
  const barrelRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Object3D>(null);
  const breechRef = useRef<THREE.Object3D>(null);
  const flashRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.MeshBasicMaterial>(null);
  const recoil = useRef(0);
  const focusK = useRef(0);
  const focusId = useGame((s) => s.focus?.id ?? null);
  const focused = focusId === spec.id;

  const fireCannon = (playAudio = true) => {
    recoil.current = 1;
    let mx = spec.pos[0] + Math.sin(spec.rotY) * 0.26;
    let my = 1.22;
    let mz = spec.pos[2] + Math.cos(spec.rotY) * 0.26;
    let dx = Math.sin(spec.rotY) * 0.58;
    let dy = 0.81;
    let dz = Math.cos(spec.rotY) * 0.58;

    if (muzzleRef.current && breechRef.current) {
      muzzleRef.current.updateWorldMatrix(true, false);
      breechRef.current.updateWorldMatrix(true, false);
      muzzleRef.current.getWorldPosition(_muzzlePos);
      breechRef.current.getWorldPosition(_breechPos);
      _barrelDir.copy(_muzzlePos).sub(_breechPos).normalize();
      mx = _muzzlePos.x;
      my = _muzzlePos.y;
      mz = _muzzlePos.z;
      dx = _barrelDir.x;
      dy = _barrelDir.y;
      dz = _barrelDir.z;
    }

    burst("confetti", mx, my, mz, 135, {
      speed: 5.4 + (spec.index % 2) * 0.45,
      spread: 3.3,
      upBias: 0.4,
      dir: [dx, dy, dz],
      cone: 0.36 + (spec.index % 2) * 0.06,
    });
    burst("sparkles", mx, my, mz, 36, { speed: 1.5, upBias: 2.6 });
    burst("hearts", mx, my, mz, 14);
    if (playAudio) audio.playCelebrationSfx("cannon");
  };

  useEffect(() => {
    const obj = hitRef.current;
    const unsubSalvo = onCannonSalvo(() => fireCannon(false));
    const unsubInteract = obj
      ? registerInteractable({
        id: spec.id,
        object: obj,
        prompt: messageConfig.prompts.cannon,
        maxDistance: 4.5,
        onActivate: () => fireCannon(true),
      })
      : undefined;
    return () => {
      unsubSalvo();
      unsubInteract?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.id]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    recoil.current = Math.max(0, recoil.current - dt * 3.4);
    focusK.current += ((focused ? 1 : 0) - focusK.current) * Math.min(1, dt * 10);

    if (barrelRef.current) {
      const kick = Math.sin(recoil.current * Math.PI);
      barrelRef.current.position.y = 0.86 - kick * 0.07;
      barrelRef.current.rotation.x = 0.62 - kick * 0.14;
    }
    if (flashRef.current) {
      flashRef.current.visible = recoil.current > 0.45;
      const sc = 0.55 + (1 - recoil.current) * 0.3;
      flashRef.current.scale.set(sc, sc, sc);
    }
    if (haloRef.current) {
      haloRef.current.opacity = 0.14 + focusK.current * 0.55 + Math.sin(clock.elapsedTime * 3.5) * 0.05;
    }
  });

  return (
    <group position={spec.pos} rotation={[0, spec.rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={0.44} />
      {/* Sculpted ivory & gold stand */}
      <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.04, 0]} scale={[0.24, 0.08, 0.24]} />
      <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.36, 0]} scale={[0.1, 0.56, 0.1]} />
      <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.66, 0]} scale={[0.15, 0.06, 0.15]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.78, 0]} scale={[0.22, 0.2, 0.06]} />

      {/* Glossy pink & metallic gold mortar cannon barrel aimed skyward */}
      <group ref={barrelRef} position={[0, 0.86, 0]} rotation={[0.62, 0, 0]}>
        <mesh geometry={shared.geo.cyl} position={[0, 0.14, 0]} scale={[0.1, 0.56, 0.1]}>
          <meshStandardMaterial color="#f69ec0" roughness={0.32} metalness={0.12} />
        </mesh>
        <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, -0.08, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.11} />
        <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.106} />
        <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.125} />
        <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.42, 0]} scale={[0.12, 0.05, 0.12]} />
        <object3D ref={breechRef} position={[0, -0.08, 0]} />
        <object3D ref={muzzleRef} position={[0, 0.44, 0]} />
        <sprite ref={flashRef} visible={false} position={[0, 0.48, 0]}>
          <spriteMaterial map={glowTexture()} color="#ffe39c" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      </group>

      {/* Floor aim glow halo */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.34, 32]} />
        <meshBasicMaterial ref={haloRef} color="#ffd37d" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      <mesh ref={hitRef} visible={false} position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 1.4, 12]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}

export function CelebrationConfettiCannons() {
  const cannons = useMemo<CannonSpec[]>(
    () => [
      { id: "cannon-fl", index: 0, pos: [-2.95, 0, -39.05], rotY: Math.atan2(2.95, -0.95) },
      { id: "cannon-fr", index: 1, pos: [2.95, 0, -39.05], rotY: Math.atan2(-2.95, -0.95) },
      { id: "cannon-rl", index: 2, pos: [-2.95, 0, -41.15], rotY: Math.atan2(2.95, 1.15) },
      { id: "cannon-rr", index: 3, pos: [2.95, 0, -41.15], rotY: Math.atan2(-2.95, 1.15) },
    ],
    []
  );
  return (
    <group>
      {cannons.map((c) => (
        <ConfettiCannonStand key={c.id} spec={c} />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Ceiling Balloon Clusters (attached hanging ribbons)
interface CeilingBalloonSpec {
  p: V3;
  anchor: V3;
  c: string;
  s: number;
  ribbonLen: number;
  phase: number;
  speed: number;
}

const ceilingBalloonGeo = (() => {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.05),
    new THREE.Vector2(0.11, -0.048),
    new THREE.Vector2(0.046, -0.02),
    new THREE.Vector2(0.068, 0.015),
    new THREE.Vector2(0.17, 0.16),
    new THREE.Vector2(0.38, 0.38),
    new THREE.Vector2(0.65, 0.66),
    new THREE.Vector2(0.86, 0.96),
    new THREE.Vector2(0.98, 1.26),
    new THREE.Vector2(1.0, 1.54),
    new THREE.Vector2(0.92, 1.82),
    new THREE.Vector2(0.75, 2.06),
    new THREE.Vector2(0.5, 2.24),
    new THREE.Vector2(0.22, 2.34),
    new THREE.Vector2(0.0, 2.38),
  ];
  return new THREE.LatheGeometry(pts, 20);
})();

const CRIB_SEGS = 8;
const CRIB_RINGS = CRIB_SEGS + 1;
const CRIB_SIDES = 3;
const CRIB_R = 0.0045;
const _cknot = new THREE.Vector3();
const _cpt = new THREE.Vector3();
const _ctan = new THREE.Vector3();
const _cu = new THREE.Vector3();
const _cv = new THREE.Vector3();
const _crefX = new THREE.Vector3(1, 0, 0);

export function CelebrationCeilingBalloons() {
  const specs = useMemo<CeilingBalloonSpec[]>(() => {
    const centers: [number, number][] = [
      [-4.2, -34.0],
      [4.2, -34.0],
    ];
    const out: CeilingBalloonSpec[] = [];
    centers.forEach(([cx, cz], ci) => {
      const offsets: [number, number, number, number][] = [
        [-0.36, 3.68, -0.22, 0.58],
        [0.32, 3.74, 0.24, 0.54],
        [-0.14, 3.82, 0.34, 0.64],
        [0.28, 3.62, -0.32, 0.5],
      ];
      offsets.forEach(([ox, y, oz, rLen], bi) => {
        out.push({
          p: [cx + ox, y, cz + oz],
          anchor: [cx, CEIL, cz],
          c: BALLOON_PALETTE[(ci * 3 + bi) % BALLOON_PALETTE.length],
          s: 0.9 + (bi % 2) * 0.1,
          ribbonLen: rLen,
          phase: ci * 2.1 + bi * 1.4,
          speed: 0.65 + bi * 0.08,
        });
      });
    });
    return out;
  }, []);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const reduced = useRef(prefersReducedMotion());

  const { ribbonGeo, ribbonMat, balloonMat } = useMemo(() => {
    const vertCount = specs.length * CRIB_RINGS * CRIB_SIDES;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < specs.length; i++) {
      const base = i * CRIB_RINGS * CRIB_SIDES;
      for (let s = 0; s < CRIB_SEGS; s++) {
        const r0 = base + s * CRIB_SIDES;
        const r1 = base + (s + 1) * CRIB_SIDES;
        for (let k = 0; k < CRIB_SIDES; k++) {
          const next = (k + 1) % CRIB_SIDES;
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
      emissiveIntensity: 0.2,
    });
    const bMat = createSatinLatexBalloonMaterial();
    return { ribbonGeo: g, ribbonMat: rMat, balloonMat: bMat };
  }, [specs.length]);

  useEffect(
    () => () => {
      ribbonGeo.dispose();
      ribbonMat.dispose();
      balloonMat.dispose();
    },
    [ribbonGeo, ribbonMat, balloonMat]
  );

  const anchors = useMemo(() => {
    const map = new Map<string, V3>();
    specs.forEach((sp) => map.set(sp.anchor.join(","), sp.anchor));
    return Array.from(map.values());
  }, [specs]);

  const updatePose = (t: number) => {
    const mesh = bodyRef.current;
    if (!mesh) return;
    const posAttr = ribbonGeo.getAttribute("position") as THREE.BufferAttribute;
    const normAttr = ribbonGeo.getAttribute("normal") as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const step = (Math.PI * 2) / CRIB_SIDES;

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const rScale = 0.24 * sp.s;
      const swayX = t === 0 ? 0 : Math.sin(t * sp.speed + sp.phase) * 0.022;
      const swayZ = t === 0 ? 0 : Math.cos(t * sp.speed * 0.85 + sp.phase) * 0.022;
      const bobY = t === 0 ? 0 : Math.sin(t * sp.speed * 0.7 + sp.phase * 1.3) * 0.014;

      const nx = sp.p[0] + swayX;
      const ny = sp.p[1] + bobY;
      const nz = sp.p[2] + swayZ;

      const tiltX = t === 0 ? 0 : Math.sin(t * 0.6 + sp.phase) * 0.05;
      const tiltZ = t === 0 ? 0 : Math.cos(t * 0.55 + sp.phase) * 0.05;
      const yaw = Math.sin(sp.phase) * 0.35;
      _e.set(tiltX, yaw, tiltZ, "YXZ");
      _q.setFromEuler(_e);
      _p.set(nx, ny, nz);
      _s.setScalar(rScale);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);

      _cknot.set(0, -0.05 * rScale, 0).applyQuaternion(_q).add(_p);
      const tx = _cknot.x + Math.sin(t * 0.9 + sp.phase) * 0.045;
      const ty = _cknot.y - sp.ribbonLen;
      const tz = _cknot.z + Math.cos(t * 0.8 + sp.phase) * 0.045;

      const p1x = _cknot.x + Math.cos(sp.phase) * 0.035;
      const p1y = _cknot.y - sp.ribbonLen * 0.36;
      const p1z = _cknot.z + Math.sin(sp.phase) * 0.035;

      const p2x = tx - Math.cos(sp.phase) * 0.045;
      const p2y = _cknot.y - sp.ribbonLen * 0.72;
      const p2z = tz - Math.sin(sp.phase) * 0.045;

      const baseVert = i * CRIB_RINGS * CRIB_SIDES;
      for (let s = 0; s < CRIB_RINGS; s++) {
        const u = s / CRIB_SEGS;
        const inv = 1 - u;
        const inv2 = inv * inv;
        const u2 = u * u;
        const w0 = inv2 * inv;
        const w1 = 3 * inv2 * u;
        const w2 = 3 * inv * u2;
        const w3 = u2 * u;
        _cpt.set(
          w0 * _cknot.x + w1 * p1x + w2 * p2x + w3 * tx,
          w0 * _cknot.y + w1 * p1y + w2 * p2y + w3 * ty,
          w0 * _cknot.z + w1 * p1z + w2 * p2z + w3 * tz
        );
        const d1x = p1x - _cknot.x;
        const d1y = p1y - _cknot.y;
        const d1z = p1z - _cknot.z;
        const d2x = p2x - p1x;
        const d2y = p2y - p1y;
        const d2z = p2z - p1z;
        const d3x = tx - p2x;
        const d3y = ty - p2y;
        const d3z = tz - p2z;
        _ctan.set(inv2 * d1x + 2 * inv * u * d2x + u2 * d3x, inv2 * d1y + 2 * inv * u * d2y + u2 * d3y, inv2 * d1z + 2 * inv * u * d2z + u2 * d3z).normalize();
        _cv.crossVectors(_ctan, _crefX);
        if (_cv.lengthSq() < 1e-4) _cv.set(0, 0, 1);
        else _cv.normalize();
        _cu.crossVectors(_cv, _ctan).normalize();

        for (let k = 0; k < CRIB_SIDES; k++) {
          const ang = k * step;
          const rx = _cu.x * Math.cos(ang) + _cv.x * Math.sin(ang);
          const ry = _cu.y * Math.cos(ang) + _cv.y * Math.sin(ang);
          const rz = _cu.z * Math.cos(ang) + _cv.z * Math.sin(ang);
          const idx3 = (baseVert + s * CRIB_SIDES + k) * 3;
          posArr[idx3] = _cpt.x + rx * CRIB_R;
          posArr[idx3 + 1] = _cpt.y + ry * CRIB_R;
          posArr[idx3 + 2] = _cpt.z + rz * CRIB_R;
          normArr[idx3] = rx;
          normArr[idx3 + 1] = ry;
          normArr[idx3 + 2] = rz;
        }
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const mesh = bodyRef.current;
    if (!mesh) return;
    specs.forEach((sp, i) => mesh.setColorAt(i, _c.set(sp.c)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    updatePose(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specs, ribbonGeo]);

  useFrame(({ clock }) => {
    if (reduced.current) return;
    updatePose(clock.elapsedTime);
  });

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[ceilingBalloonGeo, balloonMat, specs.length]} frustumCulled={false} />
      <mesh geometry={ribbonGeo} material={ribbonMat} frustumCulled={false} />
      {anchors.map((a, i) => (
        <mesh key={i} geometry={shared.geo.cyl} material={mats.gold} position={[a[0], CEIL - 0.015, a[2]]} scale={[0.14, 0.03, 0.14]} />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Corner Flower Pedestals & Floor Edges
export function CelebrationCornerPedestals() {
  const corners = useMemo<[number, number, number][]>(
    () => [
      [-11.32, -28.68, 71],
      [11.32, -28.68, 72],
      [-11.32, -47.32, 73],
      [11.32, -47.32, 74],
    ],
    []
  );
  return (
    <group>
      {corners.map(([x, z, seed]) => (
        <group key={seed}>
          <FlowerStand position={[x, z]} h={0.86} />
        </group>
      ))}
      <Flowers vases={corners.map(([x, z, seed]) => ({ p: [x, 0.86, z], s: 1.15, seed, palette: FLOWER_PALETTE }))} />
    </group>
  );
}

export function CelebrationFloorEdges() {
  const petals = useMemo(() => {
    const r = seededRandom(818);
    const cols = ["#ffb8d2", "#ffd6e6", "#d9c6f7", "#ffe4c4"];
    const out: { p: V3; rotY: number; sx: number; sz: number; c: string }[] = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (10.7 + r() * 0.9);
      const z = -46.8 + r() * 17.6;
      out.push({ p: [x, 0.014, z], rotY: r() * Math.PI * 2, sx: 0.08 + r() * 0.06, sz: 0.05 + r() * 0.04, c: cols[i % cols.length] });
    }
    return out;
  }, []);

  return (
    <group>
      <Lantern position={[-2.35, -28.56]} />
      <Lantern position={[2.35, -28.56]} />
      {([-11.35, 11.35] as const).map((x) => (
        <mesh key={x} position={[x, 0.008, -38]} material={mats.gold}>
          <boxGeometry args={[0.04, 0.004, 15.6]} />
        </mesh>
      ))}
      {petals.map((pt, i) => (
        <mesh key={i} position={pt.p} rotation={[-Math.PI / 2, 0, pt.rotY]} scale={[pt.sx, pt.sz, 1]} renderOrder={1}>
          <circleGeometry args={[1, 10]} />
          <meshBasicMaterial color={pt.c} transparent opacity={0.75} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Birthday Photo Booth (East Wall Left of Musical Room Door)
const BOOTH_CANVAS_W = 2048;
const BOOTH_CANVAS_H = 2100; // Matches 2.38 × 2.44 inner backdrop aspect ratio cleanly
const BOOTH_BODY_FONT_FAMILY =
  "'Cormorant Garamond', Georgia, 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', serif";
const BOOTH_SCRIPT_FONT_FAMILY =
  "'Great Vibes', 'Cormorant Garamond', Georgia, 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', serif";

function wrapCanvasParagraph(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && g.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawFourPointStar(g: CanvasRenderingContext2D, sx: number, sy: number, sr: number): void {
  g.beginPath();
  g.moveTo(sx, sy - sr);
  g.lineTo(sx + sr * 0.35, sy - sr * 0.35);
  g.lineTo(sx + sr, sy);
  g.lineTo(sx + sr * 0.35, sy + sr * 0.35);
  g.lineTo(sx, sy + sr);
  g.lineTo(sx - sr * 0.35, sy + sr * 0.35);
  g.lineTo(sx - sr, sy);
  g.lineTo(sx - sr * 0.35, sy - sr * 0.35);
  g.closePath();
  g.fill();
}

function paintBoothBackdrop(c: HTMLCanvasElement): void {
  const g = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  g.clearRect(0, 0, W, H);

  // Soft matte cream-blush backdrop gradient with rich contrast for burgundy-brown ink
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#fff0f6");
  grad.addColorStop(0.5, "#fbf1fc");
  grad.addColorStop(1, "#fff6ec");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Subtle pastel bokeh orbs (kept gentle so letterforms remain razor-sharp)
  const r = seededRandom(505);
  for (let i = 0; i < 32; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${0.12 + r() * 0.16})`;
    g.beginPath();
    g.arc(140 + r() * (W - 280), 140 + r() * (H - 280), 28 + r() * 96, 0, Math.PI * 2);
    g.fill();
  }

  // Delicate subtle champagne-gold starburst rays in the background
  g.save();
  g.translate(W / 2, H * 0.44);
  g.strokeStyle = "rgba(207, 167, 93, 0.08)";
  g.lineWidth = 4;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 240, Math.sin(a) * 240);
    g.lineTo(Math.cos(a) * 860, Math.sin(a) * 860);
    g.stroke();
  }
  g.restore();

  // Outer & inner metallic gold stationery borders
  g.strokeStyle = "#cfa75d";
  g.lineWidth = 16;
  g.strokeRect(56, 56, W - 112, H - 112);
  g.strokeStyle = "rgba(207, 167, 93, 0.55)";
  g.lineWidth = 5;
  g.strokeRect(92, 92, W - 184, H - 184);

  // Delicate four-point corner & crown sparkle accents safely outside the text block
  g.fillStyle = "rgba(207, 167, 93, 0.65)";
  const stars: [number, number, number][] = [
    [150, 152, 20],
    [W - 150, 152, 20],
    [150, H - 152, 18],
    [W - 150, H - 152, 18],
    [W / 2, 134, 22],
  ];
  for (const [sx, sy, sr] of stars) {
    drawFourPointStar(g, sx, sy, sr);
  }

  // Full verbatim birthday letter layout inside generous safe margins
  const letter = messageConfig.birthdayLetter;
  const padX = 188;
  const textX = padX;
  const maxTextW = W - padX * 2;
  const topBound = 190;
  const bottomBound = H - 175;
  const availH = bottomBound - topBound;

  // Choose the largest body size that leaves comfortable vertical breathing room
  const candidates = [48, 46, 44, 42, 40, 38];
  let chosen = {
    bodySize: 44,
    lineHeight: 58,
    paraGap: 30,
    salutationSize: 88,
    signatureSize: 80,
    wrappedParagraphs: [] as string[][],
    totalHeight: 0,
  };

  for (const bodySize of candidates) {
    const lineHeight = Math.round(bodySize * 1.32);
    const paraGap = Math.round(bodySize * 0.72);
    const salutationSize = Math.round(bodySize * 1.95);
    const signatureSize = Math.round(bodySize * 1.8);

    g.font = `600 ${bodySize}px ${BOOTH_BODY_FONT_FAMILY}`;
    const wrappedParagraphs = letter.paragraphs.map((p) => wrapCanvasParagraph(g, p, maxTextW));
    const totalLines = wrappedParagraphs.reduce((sum, lines) => sum + lines.length, 0);

    const salutationBlockH = Math.round(salutationSize * 1.15) + 34;
    const bodyBlockH = totalLines * lineHeight + Math.max(0, wrappedParagraphs.length - 1) * paraGap;
    const signatureBlockH = 44 + Math.round(signatureSize * 1.15);
    const totalHeight = salutationBlockH + bodyBlockH + signatureBlockH;

    chosen = {
      bodySize,
      lineHeight,
      paraGap,
      salutationSize,
      signatureSize,
      wrappedParagraphs,
      totalHeight,
    };
    if (totalHeight <= availH) break;
  }

  let cursorY = topBound + Math.max(0, Math.round((availH - chosen.totalHeight) * 0.45));
  g.textAlign = "left";
  g.textBaseline = "alphabetic";

  // Salutation ("Dear Visitor,")
  g.fillStyle = "#94406e";
  g.font = `400 ${chosen.salutationSize}px ${BOOTH_SCRIPT_FONT_FAMILY}`;
  cursorY += Math.round(chosen.salutationSize * 0.88);
  g.fillText(letter.salutation, textX, cursorY);
  cursorY += Math.round(chosen.salutationSize * 0.27) + 34;

  // Body paragraphs (verbatim, deep warm burgundy-brown ink for crisp contrast)
  g.fillStyle = "#4a2533";
  g.font = `600 ${chosen.bodySize}px ${BOOTH_BODY_FONT_FAMILY}`;
  for (let pi = 0; pi < chosen.wrappedParagraphs.length; pi++) {
    const lines = chosen.wrappedParagraphs[pi];
    for (const line of lines) {
      cursorY += Math.round(chosen.lineHeight * 0.78);
      g.fillText(line, textX, cursorY);
      cursorY += chosen.lineHeight - Math.round(chosen.lineHeight * 0.78);
    }
    if (pi < chosen.wrappedParagraphs.length - 1) {
      cursorY += chosen.paraGap;
    }
  }

  // Delicate champagne-gold divider rule above signature
  cursorY += 26;
  const ruleGrad = g.createLinearGradient(textX, cursorY, textX + 340, cursorY);
  ruleGrad.addColorStop(0, "rgba(207, 167, 93, 0.85)");
  ruleGrad.addColorStop(1, "rgba(207, 167, 93, 0)");
  g.strokeStyle = ruleGrad;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(textX, cursorY);
  g.lineTo(textX + 340, cursorY);
  g.stroke();

  // Signature ("— Interactive 3D Gallery")
  cursorY += 18 + Math.round(chosen.signatureSize * 0.86);
  g.fillStyle = "#8a3d68";
  g.font = `400 ${chosen.signatureSize}px ${BOOTH_SCRIPT_FONT_FAMILY}`;
  g.fillText(letter.signature, textX, cursorY);
}

export function CelebrationPhotoBooth() {
  const gl = useThree((s) => s.gl);
  const hitRef = useRef<THREE.Mesh>(null);
  const { backdropCanvas, backdropTex } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = BOOTH_CANVAS_W;
    c.height = BOOTH_CANVAS_H;
    paintBoothBackdrop(c);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return { backdropCanvas: c, backdropTex: tex };
  }, [gl]);

  useEffect(() => {
    let alive = true;
    if (document.fonts) {
      const loads = [
        document.fonts.ready,
        document.fonts.load(`400 80px 'Great Vibes'`),
        document.fonts.load(`600 44px 'Cormorant Garamond'`),
      ];
      Promise.all(loads)
        .then(() => {
          if (!alive) return;
          paintBoothBackdrop(backdropCanvas);
          backdropTex.needsUpdate = true;
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [backdropCanvas, backdropTex]);

  const { archGeo, innerGeo, fairyStrands } = useMemo(() => {
    const outerPts: THREE.Vector3[] = [];
    const inPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const a = Math.PI - (i / 36) * Math.PI;
      outerPts.push(new THREE.Vector3(Math.cos(a) * 1.24, 2.08 + Math.sin(a) * 1.08, 0.02));
      inPts.push(new THREE.Vector3(Math.cos(a) * 1.12, 2.08 + Math.sin(a) * 0.96, 0.02));
    }
    const aGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerPts), 44, 0.04, 12, false);
    const iGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inPts), 40, 0.018, 10, false);
    const strands: Strand[] = [
      { a: [-1.18, 2.05, 0.08], b: [-1.18, 0.28, 0.08], sag: 0, n: 8 },
      { a: [1.18, 2.05, 0.08], b: [1.18, 0.28, 0.08], sag: 0, n: 8 },
    ];
    return { archGeo: aGeo, innerGeo: iGeo, fairyStrands: strands };
  }, []);

  const archBlossoms = useMemo(() => {
    const r = seededRandom(909);
    const pts: { p: V3; s: number; c: string }[] = [];
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const a = Math.PI - t * Math.PI;
      const spread = (r() - 0.5) * 0.14;
      pts.push({
        p: [Math.cos(a) * (1.24 + spread), 2.06 + Math.sin(a) * (1.08 + spread), 0.06 + (r() - 0.5) * 0.08],
        s: 0.075 + r() * 0.045,
        c: FLOWER_PALETTE[i % FLOWER_PALETTE.length],
      });
    }
    return pts;
  }, []);

  useEffect(
    () => () => {
      backdropTex.dispose();
      archGeo.dispose();
      innerGeo.dispose();
    },
    [backdropTex, archGeo, innerGeo]
  );

  useEffect(() => {
    const obj = hitRef.current;
    if (!obj) return;
    return registerInteractable({
      id: "photo-booth-letter",
      object: obj,
      prompt: messageConfig.prompts.birthdayLetter,
      maxDistance: 4.3,
      facing: true,
      enabled: () => getState().overlay === "none",
      onActivate: openBirthdayLetter,
    });
  }, []);

  return (
    <group
      position={[CELEBRATION_PHOTO_BOOTH.x, 0, CELEBRATION_PHOTO_BOOTH.z]}
      rotation={[0, CELEBRATION_PHOTO_BOOTH.rotY, 0]}
    >
      <mesh position={[0, 0.019, 0.16]}>
        <boxGeometry args={[2.76, 0.008, 1.05]} />
        <meshStandardMaterial color="#f9d2e2" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.008, 0.16]} material={mats.gold}>
        <boxGeometry args={[2.82, 0.014, 1.11]} />
      </mesh>
      <BlobShadow position={[0, 0.16]} radius={1.6} />

      <mesh position={[0, 1.48, -0.34]} material={mats.gold}>
        <boxGeometry args={[2.52, 2.58, 0.06]} />
      </mesh>
      <mesh position={[0, 1.48, -0.3]}>
        <planeGeometry args={[2.38, 2.44]} />
        <meshStandardMaterial
          map={backdropTex}
          roughness={0.84}
          metalness={0}
          emissiveIntensity={0}
          toneMapped
        />
      </mesh>

      {([-1.24, 1.24] as const).map((x) => (
        <group key={x} position={[x, 0, 0.02]}>
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.09, 0]} scale={[0.3, 0.18, 0.3]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.19, 0]} scale={[0.26, 0.035, 0.26]} />
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 1.14, 0]} scale={[0.075, 1.88, 0.075]} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 1.14, 0]} scale={[0.045, 1.9, 0.045]} />
          <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 2.08, 0]} scale={[0.11, 0.06, 0.11]} />
        </group>
      ))}
      <mesh geometry={archGeo} material={mats.gold} />
      <mesh geometry={innerGeo} material={mats.gold} />

      {archBlossoms.map((b, i) => (
        <mesh key={i} geometry={shared.geo.sphere} position={b.p} scale={[b.s, b.s * 0.85, b.s]}>
          <meshStandardMaterial color={b.c} roughness={0.55} emissive={b.c} emissiveIntensity={0.14} />
        </mesh>
      ))}
      <Flowers
        vases={[
          { p: [-1.24, 0.19, 0.28], s: 0.62, seed: 81, palette: FLOWER_PALETTE },
          { p: [1.24, 0.19, 0.28], s: 0.62, seed: 82, palette: FLOWER_PALETTE },
        ]}
      />
      <FairyLights strands={fairyStrands} />
      {/* Proximity trigger (facing inward face cleanly; clear of nearby Musical Room doorway) */}
      <mesh ref={hitRef} visible={false} position={[0, 1.45, 0.2]}>
        <boxGeometry args={[2.35, 2.35, 0.9]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------ Birthday Welcome Easel (Decorative Only)
const WELCOME_POSTER_PHOTO_SRC = "assets/photos/sample-welcome.jpg";
const MATTE_CANVAS_W = 1024;
const MATTE_CANVAS_H = 1365;
const MATTE_FRAME_W = 738;
const MATTE_FRAME_H = 984;
const MATTE_FRAME_Y = 192;
const MATTE_FRAME_RADIUS = 24;

function createRoundedPhotoGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ShapeGeometry(shape, 14);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / w, (pos.getY(i) + hh) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function applyCoverCrop(tex: THREE.Texture, targetAspect: number): void {
  const img = tex.image as { width?: number; height?: number } | undefined;
  const iw = img?.width ?? 0;
  const ih = img?.height ?? 0;
  if (iw <= 0 || ih <= 0) return;
  const srcAspect = iw / ih;
  if (srcAspect > targetAspect) {
    const rx = targetAspect / srcAspect;
    tex.repeat.set(rx, 1);
    tex.offset.set((1 - rx) * 0.5, 0);
  } else if (srcAspect < targetAspect) {
    const ry = srcAspect / targetAspect;
    tex.repeat.set(1, ry);
    tex.offset.set(0, (1 - ry) * 0.5);
  } else {
    tex.repeat.set(1, 1);
    tex.offset.set(0, 0);
  }
}

function makeEaselWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e3c28d";
  g.fillRect(0, 0, 512, 512);

  const r = seededRandom(419);
  for (let i = 0; i < 110; i++) {
    const x = r() * 512;
    const w = 1 + r() * 5;
    g.fillStyle = i % 3 === 0 ? "rgba(182, 134, 72, 0.22)" : i % 3 === 1 ? "rgba(244, 224, 186, 0.25)" : "rgba(155, 110, 54, 0.14)";
    g.fillRect(x, 0, w, 512);
  }
  g.strokeStyle = "rgba(165, 118, 60, 0.16)";
  g.lineWidth = 1.5;
  for (let i = 0; i < 28; i++) {
    const sx = r() * 512;
    g.beginPath();
    g.moveTo(sx, 0);
    g.bezierCurveTo(sx + (r() - 0.5) * 18, 170, sx + (r() - 0.5) * 18, 340, sx + (r() - 0.5) * 12, 512);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = getState().settings.quality === "low" ? 2 : 8;
  tex.needsUpdate = true;
  return tex;
}

function drawFloralSprig(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  angle: number,
  blossomColors: readonly string[]
): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.scale(scale, scale);

  // Soft sage-olive eucalyptus leaves
  const leaves: [number, number, number, number][] = [
    [-34, 16, -0.5, 22],
    [-16, -28, -0.2, 20],
    [28, -22, 0.45, 21],
    [36, 18, 0.7, 19],
  ];
  g.fillStyle = "rgba(143, 174, 146, 0.78)";
  for (const [lx, ly, rot, len] of leaves) {
    g.save();
    g.translate(lx, ly);
    g.rotate(rot);
    g.beginPath();
    g.ellipse(0, 0, len, len * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Layered pastel rosettes
  const blooms: [number, number, number, string][] = [
    [-18, -4, 21, blossomColors[0]],
    [18, 6, 19, blossomColors[1]],
    [0, 18, 17, blossomColors[2]],
    [2, -16, 16, "#fffaf5"],
  ];
  for (const [bx, by, br, col] of blooms) {
    g.fillStyle = col;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      g.beginPath();
      g.arc(bx + Math.cos(a) * br * 0.42, by + Math.sin(a) * br * 0.42, br * 0.56, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(232, 194, 116, 0.85)";
    g.beginPath();
    g.arc(bx, by, br * 0.24, 0, Math.PI * 2);
    g.fill();
  }

  g.restore();
}

function paintWelcomePoster(c: HTMLCanvasElement): void {
  const g = c.getContext("2d")!;
  const w = c.width;
  const h = c.height;
  g.clearRect(0, 0, w, h);

  // Soft pastel cream, blush-pink & lavender watercolor gradient base
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#fae2ec");
  bg.addColorStop(0.45, "#fff8f3");
  bg.addColorStop(1, "#f2e7fa");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Delicate ambient pastel bokeh blooms
  const r = seededRandom(727);
  for (let i = 0; i < 28; i++) {
    g.fillStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${0.22 + r() * 0.18})` : `rgba(236, 196, 224, ${0.14 + r() * 0.14})`;
    g.beginPath();
    g.arc(r() * w, r() * h, 30 + r() * 88, 0, Math.PI * 2);
    g.fill();
  }

  // Soft warm gold invitation border frame
  g.strokeStyle = "#d9b36a";
  g.lineWidth = 10;
  g.strokeRect(28, 28, w - 56, h - 56);
  g.strokeStyle = "rgba(217, 179, 106, 0.58)";
  g.lineWidth = 3;
  g.strokeRect(46, 46, w - 92, h - 92);

  // Central inner portrait opening backed cleanly behind the dedicated 3D photo plane
  const frameW = MATTE_FRAME_W;
  const frameH = MATTE_FRAME_H;
  const frameX = (w - frameW) / 2;
  const frameY = MATTE_FRAME_Y;
  const frameRadius = MATTE_FRAME_RADIUS;

  // Soft shadow behind central photo panel
  g.save();
  g.shadowColor = "rgba(130, 68, 96, 0.22)";
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  g.fillStyle = "#fff9f5";
  g.beginPath();
  g.roundRect(frameX - 10, frameY - 10, frameW + 20, frameH + 20, frameRadius + 6);
  g.fill();
  g.restore();

  const ph = g.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
  ph.addColorStop(0, "#fbd8e6");
  ph.addColorStop(1, "#e7d9fb");
  g.fillStyle = ph;
  g.beginPath();
  g.roundRect(frameX, frameY, frameW, frameH, frameRadius);
  g.fill();

  // Champagne-gold inner rim wrapping the rounded collage opening cleanly
  g.strokeStyle = "#d9b36a";
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(frameX, frameY, frameW, frameH, frameRadius);
  g.stroke();

  // Delicate pastel floral corner garlands (clear of the photo opening)
  const palette = ["#f7a8c6", "#fbd5e5", "#dfd0f8"] as const;
  drawFloralSprig(g, 118, 122, 1.05, -0.35, palette);
  drawFloralSprig(g, w - 118, 122, 1.05, 0.35, palette);
  drawFloralSprig(g, 118, h - 165, 0.92, -2.5, palette);
  drawFloralSprig(g, w - 118, h - 165, 0.92, 2.5, palette);
}

function buildEaselLegTransform(from: V3, to: V3): { position: V3; quaternion: THREE.Quaternion; length: number } {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return { position: [mid.x, mid.y, mid.z], quaternion: q, length: len };
}

export function CelebrationWelcomeEasel() {
  const posterW = 0.84;
  const posterH = 1.12;
  const posterBottomLocalY = 0.012;
  const scaledPosterTopY = posterBottomLocalY + posterH * WELCOME_EASEL_FRAME_SCALE;
  const legRadius = 0.036;

  // Inner photo opening sized strictly inside the 8 px champagne-gold inner border
  const innerW = ((MATTE_FRAME_W - 6) / MATTE_CANVAS_W) * posterW;
  const innerH = ((MATTE_FRAME_H - 6) / MATTE_CANVAS_H) * posterH;
  const innerR = ((MATTE_FRAME_RADIUS - 3) / MATTE_CANVAS_W) * posterW;
  const innerCenterY = posterH * (1 - (MATTE_FRAME_Y + MATTE_FRAME_H / 2) / MATTE_CANVAS_H);

  const gl = useThree((s) => s.gl);
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const [collageTex, setCollageTex] = useState<THREE.Texture | null>(null);

  const { woodTex, woodMat, posterTex, innerPhotoGeo, legLeft, legRight, legRear, shelfY, shelfZ, frontTiltX } = useMemo(() => {
    const wTex = makeEaselWoodTexture();
    const wMat = new THREE.MeshStandardMaterial({ map: wTex, roughness: 0.54, metalness: 0.04 });

    const pCanvas = document.createElement("canvas");
    pCanvas.width = MATTE_CANVAS_W;
    pCanvas.height = MATTE_CANVAS_H;
    paintWelcomePoster(pCanvas);

    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;
    pTex.anisotropy = getState().settings.quality === "low" ? 2 : 8;
    pTex.needsUpdate = true;

    const pGeo = createRoundedPhotoGeometry(innerW, innerH, innerR);

    // Three grounded tripod legs meeting cleanly at top apex (~2.16 m)
    const apexZ = -0.06;
    const apexY = 2.18;
    const frontFootZ = 0.24;
    const leftLeg = buildEaselLegTransform([-0.5, 0.008, frontFootZ], [-0.02, apexY, apexZ]);
    const rightLeg = buildEaselLegTransform([0.5, 0.008, frontFootZ], [0.02, apexY, apexZ]);
    const rearLeg = buildEaselLegTransform([0, 0.008, -0.62], [0, 2.09, -0.075]);

    const tShelf = 0.42;
    const sY = tShelf * apexY;
    const sZ = frontFootZ + tShelf * (apexZ - frontFootZ);
    const tilt = -Math.atan2(frontFootZ - apexZ, apexY);

    return {
      woodTex: wTex,
      woodMat: wMat,
      posterTex: pTex,
      innerPhotoGeo: pGeo,
      legLeft: leftLeg,
      legRight: rightLeg,
      legRear: rearLeg,
      shelfY: sY,
      shelfZ: sZ,
      frontTiltX: tilt,
    };
  }, [innerW, innerH, innerR]);

  useEffect(() => {
    let alive = true;
    let activeTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load(
      WELCOME_POSTER_PHOTO_SRC,
      (loadedTex) => {
        if (!alive) {
          loadedTex.dispose();
          return;
        }
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = getState().settings.quality === "low" ? Math.min(4, maxAniso) : Math.min(16, maxAniso);
        loadedTex.wrapS = THREE.ClampToEdgeWrapping;
        loadedTex.wrapT = THREE.ClampToEdgeWrapping;
        applyCoverCrop(loadedTex, innerW / innerH);
        loadedTex.needsUpdate = true;
        activeTex = loadedTex;
        setCollageTex(loadedTex);
      },
      undefined,
      () => {
        // Keep pastel matte inner background if static image asset fails to load
      }
    );
    return () => {
      alive = false;
      activeTex?.dispose();
    };
  }, [innerW, innerH, maxAniso]);

  useEffect(
    () => () => {
      woodTex.dispose();
      woodMat.dispose();
      posterTex.dispose();
      innerPhotoGeo.dispose();
    },
    [woodTex, woodMat, posterTex, innerPhotoGeo]
  );

  return (
    <group
      position={[CELEBRATION_WELCOME_EASEL.x, 0, CELEBRATION_WELCOME_EASEL.z]}
      rotation={[0, CELEBRATION_WELCOME_EASEL.rotY, 0]}
    >
      {/* Subtle ambient shadow beneath 1.0x tripod stance */}
      <BlobShadow position={[0, -0.05]} radius={0.82} />

      {/* Three wooden tripod legs resting cleanly at y = 0 (original 1.0x stand size) */}
      {[legLeft, legRight, legRear].map((leg, i) => (
        <mesh
          key={i}
          geometry={shared.geo.box}
          material={woodMat}
          position={leg.position}
          quaternion={leg.quaternion}
          scale={[legRadius, leg.length, legRadius]}
        />
      ))}

      {/* Subtle floor-level brass/wood protective leg caps at all three tripod feet */}
      {(
        [
          [-0.5, 0.007, 0.24],
          [0.5, 0.007, 0.24],
          [0, 0.007, -0.62],
        ] as V3[]
      ).map((fp, i) => (
        <mesh key={i} geometry={shared.geo.cylLow} material={mats.gold} position={fp} scale={[0.022, 0.014, 0.022]} />
      ))}

      {/* Top wooden apex saddle block & brass pivot bolt (1.0x stand hardware) */}
      <mesh geometry={shared.geo.box} material={woodMat} position={[0, 2.09, -0.062]} scale={[0.11, 0.075, 0.068]} />
      <mesh
        geometry={shared.geo.cylLow}
        material={mats.gold}
        position={[0, 2.09, -0.062]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.014, 0.098, 0.014]}
      />

      {/* Front-plane tilted shelf ledger (1.0x), brass fasteners, mast & clamp, and 1.5x enlarged Welcome Poster */}
      <group position={[0, shelfY, shelfZ]} rotation={[frontTiltX, 0, 0]}>
        {/* Horizontal wooden support shelf spanning front legs */}
        <mesh geometry={shared.geo.box} material={woodMat} position={[0, 0, 0.026]} scale={[1.06, 0.024, 0.078]} />
        {/* Brass shelf screws & center under-shelf hinge clasp */}
        {([-0.275, 0.275] as const).map((bx) => (
          <mesh
            key={bx}
            geometry={shared.geo.sphereLow}
            material={mats.gold}
            position={[bx, -0.022, 0.022]}
            scale={0.01}
          />
        ))}
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, -0.022, 0.012]} scale={[0.024, 0.03, 0.02]} />

        {/* Slim rear mast slide & top wooden clamp adjusted cleanly to grip the top edge of the taller 1.5x frame */}
        <mesh
          geometry={shared.geo.box}
          material={woodMat}
          position={[0, (1.18 + scaledPosterTopY + 0.04) / 2, 0.006]}
          scale={[0.036, scaledPosterTopY + 0.04 - 1.18, 0.024]}
        />
        <mesh
          geometry={shared.geo.box}
          material={woodMat}
          position={[0, scaledPosterTopY + 0.022, 0.032]}
          scale={[0.092, 0.044, 0.068]}
        />

        {/* Only the Welcome portrait photo frame is scaled 2.4x (60% larger than 1.5x), seated cleanly at y = posterBottomLocalY on the ledge */}
        <group position={[0, posterBottomLocalY, 0.022]} scale={WELCOME_EASEL_FRAME_SCALE}>
          <mesh
            geometry={shared.geo.box}
            material={mats.ivory}
            position={[0, posterH / 2, 0.011]}
            scale={[posterW, posterH, 0.022]}
          />
          <mesh position={[0, posterH / 2, 0.023]}>
            <planeGeometry args={[posterW, posterH]} />
            <meshStandardMaterial
              map={posterTex}
              roughness={0.55}
              metalness={0.02}
              emissive="#fff6fa"
              emissiveIntensity={0.04}
            />
          </mesh>
          {/* Dedicated inner photo surface positioned cleanly in front of backing matte (zero z-fighting or glare) */}
          {collageTex && (
            <mesh position={[0, innerCenterY, 0.025]} geometry={innerPhotoGeo}>
              <meshStandardMaterial
                map={collageTex}
                color="#ffffff"
                roughness={0.82}
                metalness={0}
                emissive="#000000"
                emissiveIntensity={0}
              />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ Interactive Openable Surprise Gift Displays
function DetailedGiftBox({
  position,
  size,
  color,
  ribbon = "#f1cf86",
  rotY = 0,
  lidOpen = false,
  focused = false,
}: {
  position: V3;
  size: number;
  color: string;
  ribbon?: string;
  rotY?: number;
  lidOpen?: boolean;
  focused?: boolean;
}) {
  const lidRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.MeshBasicMaterial>(null);
  const popSpring = useRef(0);
  const prevOpen = useRef(lidOpen);
  const openAmt = useRef(0);
  const focusAmt = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (lidOpen && !prevOpen.current) {
      popSpring.current = 1;
    }
    prevOpen.current = lidOpen;
    popSpring.current = Math.max(0, popSpring.current - dt * 3.5);
    const bounce = Math.sin(popSpring.current * Math.PI) * 0.22;

    openAmt.current += ((lidOpen ? 1 : 0) - openAmt.current) * Math.min(1, dt * 8);
    focusAmt.current += ((focused ? 1 : 0) - focusAmt.current) * Math.min(1, dt * 10);
    if (lidRef.current) {
      lidRef.current.rotation.x = -(0.88 * openAmt.current + bounce);
      lidRef.current.position.y = 0.86 + 0.12 * openAmt.current + bounce * 0.25;
    }
    if (haloRef.current) {
      haloRef.current.opacity = 0.08 + focusAmt.current * 0.5 + (focused ? Math.sin(clock.elapsedTime * 3.5) * 0.05 : 0);
    }
  });

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={size * 0.85} />
      <group scale={size}>
        {/* Gift box interior (dark blush velvet revealed when lid pops open) & outer body */}
        <mesh position={[0, 0.43, 0]}>
          <boxGeometry args={[1, 0.86, 1]} />
          <meshStandardMaterial color={color} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.855, 0]}>
          <planeGeometry args={[0.88, 0.88]} />
          <meshStandardMaterial color="#ffe4d8" roughness={0.65} emissive="#ffd9c4" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, 0.43, 0]} material={mats.gold}>
          <boxGeometry args={[1.025, 0.865, 0.16]} />
        </mesh>
        <mesh position={[0, 0.43, 0]} material={mats.gold}>
          <boxGeometry args={[0.16, 0.865, 1.025]} />
        </mesh>

        {/* Hinged bevel lid + multi-loop golden satin bow */}
        <group ref={lidRef} position={[0, 0.86, -0.5]}>
          <group position={[0, 0, 0.5]}>
            <mesh position={[0, 0.09, 0]}>
              <boxGeometry args={[1.08, 0.18, 1.08]} />
              <meshStandardMaterial color={color} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.09, 0]} material={mats.gold}>
              <boxGeometry args={[1.1, 0.185, 0.17]} />
            </mesh>
            <mesh position={[0, 0.09, 0]} material={mats.gold}>
              <boxGeometry args={[0.17, 0.185, 1.1]} />
            </mesh>
            {([-1, 1] as const).map((s) => (
              <mesh key={`a${s}`} position={[s * 0.19, 0.25, 0]} rotation={[0, 0, s * 0.52]} scale={[0.22, 0.13, 0.1]}>
                <sphereGeometry args={[1, 12, 10]} />
                <meshStandardMaterial color={ribbon} metalness={0.35} roughness={0.32} />
              </mesh>
            ))}
            {([-1, 1] as const).map((s) => (
              <mesh key={`b${s}`} position={[0, 0.24, s * 0.17]} rotation={[-s * 0.45, Math.PI / 2, 0]} scale={[0.18, 0.1, 0.09]}>
                <sphereGeometry args={[1, 10, 8]} />
                <meshStandardMaterial color={ribbon} metalness={0.35} roughness={0.32} />
              </mesh>
            ))}
            <mesh position={[0, 0.21, 0]} geometry={shared.geo.sphereLow} material={mats.gold} scale={0.085} />
          </group>
        </group>
      </group>
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[size * 0.72, size * 0.84, 32]} />
        <meshBasicMaterial ref={haloRef} color="#ff9ec7" transparent opacity={0.08} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

interface GiftStationSpec {
  id: keyof typeof messageConfig.giftMessages;
  pos: V3;
  rotY: number;
  color: string;
  size: number;
  companions: { offset: V3; size: number; color: string; rotY: number }[];
}

function InteractiveGiftStation({ spec }: { spec: GiftStationSpec }) {
  const hitRef = useRef<THREE.Mesh>(null);
  const focusId = useGame((s) => s.focus?.id ?? null);
  const opened = useGame((s) => s.openedGifts.includes(spec.id));

  useEffect(() => {
    const obj = hitRef.current;
    if (!obj) return;
    return registerInteractable({
      id: spec.id,
      object: obj,
      prompt: opened ? messageConfig.prompts.giftOpened : messageConfig.prompts.gift,
      maxDistance: 4.5,
      onActivate: () => {
        burst("hearts", spec.pos[0], 1.15, spec.pos[2], 18);
        burst("sparkles", spec.pos[0], 1.15, spec.pos[2], 42, { speed: 0.9, upBias: 1.9 });
        burst("confetti", spec.pos[0], 1.2, spec.pos[2], 40);
        openGift(spec.id);
      },
    });
  }, [spec.id, spec.pos, opened]);

  return (
    <group>
      <DetailedGiftBox position={spec.pos} size={spec.size} color={spec.color} rotY={spec.rotY} lidOpen={opened} focused={focusId === spec.id} />
      {spec.companions.map((c, idx) => (
        <DetailedGiftBox
          key={idx}
          position={[spec.pos[0] + c.offset[0], spec.pos[1] + c.offset[1], spec.pos[2] + c.offset[2]]}
          size={c.size}
          color={c.color}
          rotY={c.rotY}
        />
      ))}
      <mesh ref={hitRef} visible={false} position={[spec.pos[0], 0.55, spec.pos[2]]}>
        <cylinderGeometry args={[0.55, 0.55, 1.1, 12]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}

export function InteractiveGiftDisplay() {
  const stations = useMemo<GiftStationSpec[]>(
    () => [
      {
        id: "gift-stage-left",
        pos: [-2.3, 0, -44.4],
        rotY: 0.28,
        color: "#f7aec8",
        size: 0.72,
        companions: [
          { offset: [-0.52, 0, 0.34], size: 0.42, color: "#d7c4f7", rotY: -0.25 },
          { offset: [0.44, 0, -0.34], size: 0.34, color: "#fff0d6", rotY: 0.55 },
        ],
      },
      {
        id: "gift-stage-right",
        pos: [2.3, 0, -44.4],
        rotY: -0.28,
        color: "#d7c4f7",
        size: 0.72,
        companions: [
          { offset: [0.52, 0, 0.34], size: 0.42, color: "#f9b7cf", rotY: 0.28 },
          { offset: [-0.44, 0, -0.34], size: 0.34, color: "#ffd9c4", rotY: -0.5 },
        ],
      },
      {
        id: "gift-lounge-left",
        pos: [-9.4, 0, -34.4],
        rotY: 0.52,
        color: "#ffd8bd",
        size: 0.68,
        companions: [{ offset: [0.46, 0, 0.36], size: 0.38, color: "#f7aec8", rotY: -0.2 }],
      },
      {
        id: "gift-lounge-right",
        pos: [9.4, 0, -34.4],
        rotY: -0.52,
        color: "#fce0eb",
        size: 0.68,
        companions: [{ offset: [-0.46, 0, 0.36], size: 0.38, color: "#d7c4f7", rotY: 0.25 }],
      },
    ],
    []
  );

  return (
    <group>
      {stations.map((s) => (
        <InteractiveGiftStation key={s.id} spec={s} />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Slow-moving Pastel & Gold Ambient Particles
const PARTICLE_COUNT = 84;
const PARTICLE_COLORS = ["#ffe2a8", "#ffb8d4", "#d9c4f7", "#fff5e2"];

export function CelebrationParticles() {
  const ptsRef = useRef<THREE.Points>(null);
  const reduced = useRef(prefersReducedMotion());
  const room = ROOMS[3];

  const { geometry, particles } = useMemo(() => {
    const r = seededRandom(3141);
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const meta: { bx: number; by: number; bz: number; speed: number; phase: number; drift: number }[] = [];

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const nearCake = i < 28;
      const x = nearCake ? (r() - 0.5) * 6.4 : room.minX + 1.0 + r() * (room.maxX - room.minX - 2.0);
      const z = nearCake ? -40 + (r() - 0.5) * 6.4 : room.minZ + 1.0 + r() * (room.maxZ - room.minZ - 2.0);
      const y = 0.4 + r() * (CEIL - 0.9);
      meta.push({ bx: x, by: y, bz: z, speed: 0.08 + r() * 0.14, phase: r() * Math.PI * 2, drift: 0.12 + r() * 0.16 });
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      _c.set(PARTICLE_COLORS[i % PARTICLE_COLORS.length]);
      colors[i * 3] = _c.r;
      colors[i * 3 + 1] = _c.g;
      colors[i * 3 + 2] = _c.b;
    }

    const g = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", posAttr);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return { geometry: g, particles: meta };
  }, [room]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }, delta) => {
    if (reduced.current) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const m = particles[i];
      m.by += m.speed * dt;
      if (m.by > CEIL - 0.45) m.by = 0.35;
      arr[i * 3] = m.bx + Math.sin(t * 0.45 + m.phase) * m.drift;
      arr[i * 3 + 1] = m.by;
      arr[i * 3 + 2] = m.bz + Math.cos(t * 0.4 + m.phase) * m.drift;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={ptsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.12}
        map={glowTexture()}
        vertexColors
        transparent
        opacity={0.48}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

// ------------------------------------------------------------------ Flanking Pastel-and-Gold Tower Speakers
const SPEAKER_DRIVERS = [
  { y: 1.62, r: 0.075 }, // Upper tweeter
  { y: 1.18, r: 0.125 }, // Center mid-range driver
  { y: 0.62, r: 0.175 }, // Lower woofer
] as const;

// Shared shallow concave cone ordered rim -> center so normals face +Z when rotated [PI/2, 0, 0].
const CONE_DEPTH = 0.11;
const speakerConeGeo = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.92, 0.0),
    new THREE.Vector2(0.6, -0.06),
    new THREE.Vector2(0.24, -0.102),
    new THREE.Vector2(0.0, -CONE_DEPTH),
  ],
  28
);
const speakerSurroundMat = new THREE.MeshStandardMaterial({
  color: "#ead7df",
  roughness: 0.78,
  metalness: 0.04,
});

/** Single floor-standing pastel-blush, cream, and gold 3-way tower speaker (total height 2.00 m). */
export function TowerSpeaker({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <BlobShadow position={[0, 0]} radius={0.55} />

      {/* Stepped metallic-gold plinth base sitting flush on y = 0 */}
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.03, 0]} scale={[0.66, 0.06, 0.58]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.075, 0]} scale={[0.6, 0.03, 0.52]} />

      {/* Blush-pink cabinet core & proud front recess frame */}
      <mesh geometry={shared.geo.box} material={mats.blush} position={[0, 1.025, -0.02]} scale={[0.56, 1.87, 0.44]} />
      {([-0.252, 0.252] as const).map((x) => (
        <mesh key={`sc${x}`} geometry={shared.geo.box} material={mats.blush} position={[x, 1.025, 0.22]} scale={[0.056, 1.87, 0.04]} />
      ))}
      {([0.125, 1.925] as const).map((y) => (
        <mesh key={`sr${y}`} geometry={shared.geo.box} material={mats.blush} position={[0, y, 0.22]} scale={[0.448, 0.07, 0.04]} />
      ))}

      {/* Recessed warm cream front baffle panel bordered by a thin gold frame */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 1.025, 0.204]} scale={[0.44, 1.72, 0.012]} />
      {([-0.212, 0.212] as const).map((x) => (
        <mesh key={`gtv${x}`} geometry={shared.geo.box} material={mats.gold} position={[x, 1.025, 0.214]} scale={[0.018, 1.72, 0.016]} />
      ))}
      {([0.174, 1.876] as const).map((y) => (
        <mesh key={`gth${y}`} geometry={shared.geo.box} material={mats.gold} position={[0, y, 0.214]} scale={[0.442, 0.018, 0.016]} />
      ))}

      {/* Stepped metallic-gold top cap */}
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.972, 0]} scale={[0.58, 0.024, 0.5]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.992, 0]} scale={[0.6, 0.016, 0.52]} />

      {/* Three vertically aligned circular drivers (tweeter, mid-range, woofer) */}
      {SPEAKER_DRIVERS.map((d) => {
        const s = d.r * 0.92;
        const rimZ = 0.003 + CONE_DEPTH * s;
        return (
          <group key={d.y} position={[0, d.y, 0.214]}>
            <mesh geometry={shared.geo.cyl} material={speakerSurroundMat} rotation={[Math.PI / 2, 0, 0]} scale={[d.r * 0.97, 0.006, d.r * 0.97]} />
            <mesh geometry={speakerConeGeo} material={mats.ivory} position={[0, 0, rimZ]} rotation={[Math.PI / 2, 0, 0]} scale={[s, s, s]} />
            <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0, rimZ]} scale={[d.r, d.r, 0.72]} />
            <mesh geometry={shared.geo.sphere} material={mats.gold} position={[0, 0, 0.004]} scale={[d.r * 0.25, d.r * 0.25, d.r * 0.14]} />
          </group>
        );
      })}
    </group>
  );
}

/** Symmetrical pair of tower speakers flanking any VideoDisplay anchor. */
export function VideoSpeakerPair({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <TowerSpeaker position={[-VIDEO_SPEAKER_OFFSET, 0, 0]} />
      <TowerSpeaker position={[VIDEO_SPEAKER_OFFSET, 0, 0]} />
    </group>
  );
}
