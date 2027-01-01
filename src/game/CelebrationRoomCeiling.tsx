/**
 * Upgraded Pastel Blush-Ivory Ceiling for the Birthday Celebration Room.
 * Replaces the plain flat ceiling & simple center circle with:
 *  - Soft blush-ivory ceiling panels & delicate lavender-blush stepped perimeter tray (no white glare spots)
 *  - Slim metallic-gold rectangular ceiling coffer trim & rosette accents around existing chandeliers
 *  - Graceful draped warm fairy-light canopy, 3D pastel/gold hanging stars, and gently swaying ribbons
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { WALL_HEIGHT } from "../config/museumConfig.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { Bunting, FairyLights, mats, shared, type Strand } from "./props.tsx";

type V3 = [number, number, number];
const CEIL = WALL_HEIGHT;

function SwayingCeilingStarRibbon({
  position,
  len,
  ribbonColor,
  starColor,
  phase,
  withStar = true,
}: {
  position: V3;
  len: number;
  ribbonColor: string;
  starColor: string;
  phase: number;
  withStar?: boolean;
}) {
  const grp = useRef<THREE.Group>(null);
  const reduced = useRef(prefersReducedMotion());

  const geo = useMemo(() => {
    const N = 22;
    const pos: number[] = [];
    const idxs: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const cx = Math.sin(t * 7 + phase) * 0.05 * Math.sqrt(t);
      const cz = Math.cos(t * 7 + phase) * 0.05 * Math.sqrt(t);
      const y = -len * t;
      const ang = t * 6 + phase;
      const wx = Math.cos(ang) * 0.026;
      const wz = Math.sin(ang) * 0.026;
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
  }, [len, phase]);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame(({ clock }) => {
    if (reduced.current || !grp.current) return;
    const t = clock.elapsedTime;
    grp.current.rotation.z = Math.sin(t * 0.8 + phase) * 0.042;
    grp.current.rotation.x = Math.cos(t * 0.68 + phase) * 0.032;
  });

  return (
    <group position={position} ref={grp}>
      <mesh geometry={shared.geo.sphereLow} material={mats.gold} scale={0.03} />
      <mesh geometry={geo}>
        <meshStandardMaterial color={ribbonColor} side={THREE.DoubleSide} roughness={0.55} emissive={ribbonColor} emissiveIntensity={0.04} />
      </mesh>
      {withStar && (
        <group position={[0, -len - 0.04, 0]}>
          <mesh geometry={shared.geo.octa} scale={[0.075, 0.098, 0.032]}>
            <meshStandardMaterial color={starColor} metalness={0.45} roughness={0.32} emissive={starColor} emissiveIntensity={0.05} />
          </mesh>
          <mesh geometry={shared.geo.octa} rotation={[0, 0, Math.PI / 4]} scale={[0.075, 0.098, 0.032]}>
            <meshStandardMaterial color={starColor} metalness={0.45} roughness={0.32} emissive={starColor} emissiveIntensity={0.05} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function CelebrationRoomCeiling() {
  const { blushMat, trayMat } = useMemo(
    () => ({
      // Soft matte pale blush-ivory finishes keep lighting balanced with zero white hotspot glare.
      blushMat: new THREE.MeshStandardMaterial({
        color: "#f5e3eb",
        roughness: 0.92,
        metalness: 0.0,
      }),
      trayMat: new THREE.MeshStandardMaterial({
        color: "#ecd6e6",
        roughness: 0.88,
        metalness: 0.02,
      }),
    }),
    []
  );

  useEffect(
    () => () => {
      blushMat.dispose();
      trayMat.dispose();
    },
    [blushMat, trayMat]
  );

  const canopyFairyStrands = useMemo<Strand[]>(
    () => [
      // Gentle catenary fairy light strands connecting the chandeliers, center ceiling rosette, and stage canopy
      { a: [-8, CEIL - 0.08, -34], b: [0, CEIL - 0.08, -34], sag: 0.42, n: 14 },
      { a: [0, CEIL - 0.08, -34], b: [8, CEIL - 0.08, -34], sag: 0.42, n: 14 },
      { a: [0, CEIL - 0.08, -34], b: [-4.8, CEIL - 0.08, -39.6], sag: 0.34, n: 12 },
      { a: [0, CEIL - 0.08, -34], b: [4.8, CEIL - 0.08, -39.6], sag: 0.34, n: 12 },
      { a: [-5.2, CEIL - 0.08, -31.8], b: [5.2, CEIL - 0.08, -31.8], sag: 0.38, n: 16 },
      { a: [-5.2, CEIL - 0.08, -44.2], b: [5.2, CEIL - 0.08, -44.2], sag: 0.38, n: 16 },
    ],
    []
  );

  const buntingStrands = useMemo<Strand[]>(
    () => [
      { a: [-8, CEIL - 0.08, -34], b: [0, CEIL - 0.08, -34], sag: 0.42, n: 14 },
      { a: [0, CEIL - 0.08, -34], b: [8, CEIL - 0.08, -34], sag: 0.42, n: 14 },
    ],
    []
  );

  const starDrops = useMemo(
    () => [
      { p: [-2.4, CEIL - 0.02, -34.0] as V3, len: 0.52, r: "#ffc4d9", s: "#f1cf86", phase: 0.3, star: true },
      { p: [2.4, CEIL - 0.02, -34.0] as V3, len: 0.52, r: "#d9c6f7", s: "#f1cf86", phase: 1.5, star: true },
      { p: [0.0, CEIL - 0.02, -34.0] as V3, len: 0.64, r: "#fff0d6", s: "#f7a8c8", phase: 2.2, star: true },
      { p: [-1.1, CEIL - 0.02, -31.8] as V3, len: 0.44, r: "#ffd8e8", s: "#e0cffc", phase: 0.8, star: true },
      { p: [1.1, CEIL - 0.02, -31.8] as V3, len: 0.44, r: "#e0d2fb", s: "#f1cf86", phase: 2.7, star: true },
      { p: [-5.6, CEIL - 0.02, -34.0] as V3, len: 0.5, r: "#e0d2fb", s: "#f1cf86", phase: 1.1, star: true },
      { p: [5.6, CEIL - 0.02, -34.0] as V3, len: 0.5, r: "#ffc4d9", s: "#f1cf86", phase: 3.1, star: true },
      { p: [-2.6, CEIL - 0.02, -37.8] as V3, len: 0.46, r: "#fff0d6", s: "#f1cf86", phase: 1.9, star: true },
      { p: [2.6, CEIL - 0.02, -37.8] as V3, len: 0.46, r: "#ffc4d9", s: "#d9c6f7", phase: 3.7, star: true },
      { p: [-4.2, CEIL - 0.02, -42.5] as V3, len: 0.54, r: "#d9c6f7", s: "#f1cf86", phase: 2.4, star: true },
      { p: [4.2, CEIL - 0.02, -42.5] as V3, len: 0.54, r: "#ffc4d9", s: "#f1cf86", phase: 0.6, star: true },
      { p: [-8.8, CEIL - 0.02, -31.5] as V3, len: 1.25, r: "#ffc4d9", s: "#f1cf86", phase: 1.3, star: false },
      { p: [8.8, CEIL - 0.02, -31.5] as V3, len: 1.25, r: "#d9c6f7", s: "#f1cf86", phase: 2.9, star: false },
    ],
    []
  );

  return (
    <group>
      {/* Main soft pale blush-ivory ceiling plane */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, -38]} material={blushMat}>
        <planeGeometry args={[24, 20]} />
      </mesh>

      {/* Recessed lavender-blush perimeter frame strips & thin gold tray trim */}
      {([-10.9, 10.9] as const).map((x) => (
        <mesh key={`px${x}`} position={[x, CEIL - 0.014, -38]} material={trayMat}>
          <boxGeometry args={[1.6, 0.028, 19.2]} />
        </mesh>
      ))}
      {([-29.1, -46.9] as const).map((z) => (
        <mesh key={`pz${z}`} position={[0, CEIL - 0.014, z]} material={trayMat}>
          <boxGeometry args={[20.2, 0.028, 1.6]} />
        </mesh>
      ))}

      {/* Slim metallic-gold rectangular coffer trim around central bay (5.4 m x 12.4 m) */}
      {([-5.2, 5.2] as const).map((x) => (
        <mesh key={`gx${x}`} position={[x, CEIL - 0.022, -38]} material={mats.gold}>
          <boxGeometry args={[0.075, 0.044, 12.4]} />
        </mesh>
      ))}
      {([-31.8, -44.2] as const).map((z) => (
        <mesh key={`gz${z}`} position={[0, CEIL - 0.022, z]} material={mats.gold}>
          <boxGeometry args={[10.48, 0.044, 0.075]} />
        </mesh>
      ))}

      {/* Ornamental ceiling medallions at center (z = -34) and over cake stage (z = -40) */}
      {([-34, -40] as const).map((rz) => (
        <group key={rz} position={[0, CEIL, rz]}>
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, -0.015, 0]} scale={[0.56, 0.03, 0.56]} />
          <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, -0.025, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.54} />
          <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.25} />
        </group>
      ))}

      {/* Draped warm fairy lights, garland swags, stars & gentle swaying ribbons */}
      <FairyLights strands={canopyFairyStrands} />
      <Bunting strands={buntingStrands} colors={["#ffc4d9", "#fff0d6", "#e0cffc", "#ffd6be"]} />
      {starDrops.map((d, i) => (
        <SwayingCeilingStarRibbon
          key={i}
          position={d.p}
          len={d.len}
          ribbonColor={d.r}
          starColor={d.s}
          phase={d.phase}
          withStar={d.star}
        />
      ))}
    </group>
  );
}
