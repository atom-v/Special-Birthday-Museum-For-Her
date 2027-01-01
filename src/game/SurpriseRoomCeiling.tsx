/**
 * Bespoke Architectural Rotunda Coffered Ceiling for the Surprise Room (`id: "surprise-room"`).
 * Matches the museum's Warm Ivory, Soft Blush Pink, Lavender, and Champagne Gold design language
 * while giving the Surprise Room its own distinctive octagonal star-rotunda silhouette.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WALL_HEIGHT } from "../config/museumConfig.ts";
import { FairyLights, mats, shared, type Strand } from "./props.tsx";

const CEIL = WALL_HEIGHT;
const CX = 28.0;
const CZ = -38.0;

const surpriseCeilMats = {
  ivoryPlaster: new THREE.MeshStandardMaterial({
    color: "#fff9f5",
    roughness: 0.88,
    emissive: "#f4dce5",
    emissiveIntensity: 0.08,
  }),
  blushTray: new THREE.MeshStandardMaterial({
    color: "#f5c9da",
    roughness: 0.78,
    emissive: "#dca0b8",
    emissiveIntensity: 0.06,
  }),
  lavenderDome: new THREE.MeshStandardMaterial({
    color: "#dcd3f2",
    roughness: 0.8,
    emissive: "#b9a8e0",
    emissiveIntensity: 0.08,
  }),
  champagneGold: new THREE.MeshStandardMaterial({
    color: "#c9a45c",
    metalness: 0.4,
    roughness: 0.38,
    emissive: "#5e4314",
    emissiveIntensity: 0.22,
  }),
  softPearl: new THREE.MeshStandardMaterial({
    color: "#f6e7ed",
    roughness: 0.88,
    emissive: "#f0d4df",
    emissiveIntensity: 0.03,
  }),
};

function makeRectBorderMesh(outerW: number, outerD: number, innerW: number, innerD: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-outerW / 2, -outerD / 2);
  s.lineTo(outerW / 2, -outerD / 2);
  s.lineTo(outerW / 2, outerD / 2);
  s.lineTo(-outerW / 2, outerD / 2);
  s.closePath();

  const h = new THREE.Path();
  h.moveTo(-innerW / 2, -innerD / 2);
  h.lineTo(-innerW / 2, innerD / 2);
  h.lineTo(innerW / 2, innerD / 2);
  h.lineTo(innerW / 2, -innerD / 2);
  h.closePath();
  s.holes.push(h);

  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
}

export function SurpriseRoomCeiling() {
  const geos = useMemo(() => {
    const outerTray = makeRectBorderMesh(11.8, 15.8, 8.8, 12.8, 0.08);
    const goldLip = makeRectBorderMesh(8.96, 12.96, 8.76, 12.76, 0.045);
    const northBayTrim = makeRectBorderMesh(7.6, 3.0, 7.42, 2.82, 0.028);
    return { outerTray, goldLip, northBayTrim };
  }, []);

  useEffect(
    () => () => {
      geos.outerTray.dispose();
      geos.goldLip.dispose();
      geos.northBayTrim.dispose();
    },
    [geos]
  );

  const strands = useMemo<Strand[]>(
    () => [
      { a: [23.8, CEIL - 0.14, -44.2], b: [32.2, CEIL - 0.14, -44.2], sag: 0.34, n: 16 },
      { a: [23.8, CEIL - 0.14, -31.8], b: [32.2, CEIL - 0.14, -31.8], sag: 0.34, n: 16 },
      { a: [23.8, CEIL - 0.14, -44.2], b: [23.8, CEIL - 0.14, -31.8], sag: 0.36, n: 16 },
      { a: [32.2, CEIL - 0.14, -44.2], b: [32.2, CEIL - 0.14, -31.8], sag: 0.36, n: 16 },
    ],
    []
  );

  const cornerMedallions: [number, number][] = [
    [24.6, -33.2],
    [31.4, -33.2],
    [24.6, -42.8],
    [31.4, -42.8],
  ];

  return (
    <group>
      {/* Main Warm Ivory upper ceiling plane */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[CX, CEIL, CZ]} material={surpriseCeilMats.ivoryPlaster}>
        <planeGeometry args={[12, 16]} />
      </mesh>

      {/* Stepped Blush-Pink outer cornice border */}
      <mesh geometry={geos.outerTray} material={surpriseCeilMats.blushTray} position={[CX, CEIL, CZ]} />
      <mesh geometry={geos.goldLip} material={surpriseCeilMats.champagneGold} position={[CX, CEIL - 0.055, CZ]} />

      {/* Two transversal ivory-and-gold architectural ceiling ribs */}
      {([-41.15, -34.85] as const).map((bz) => (
        <group key={bz} position={[CX, CEIL - 0.055, bz]}>
          <mesh geometry={shared.geo.box} material={surpriseCeilMats.softPearl} scale={[8.9, 0.08, 0.32]} />
          <mesh geometry={shared.geo.box} material={surpriseCeilMats.champagneGold} position={[0, -0.044, 0]} scale={[8.94, 0.018, 0.35]} />
        </group>
      ))}

      {/* North & South recessed soft pastel lavender bays */}
      {([-42.85, -33.15] as const).map((bz) => (
        <group key={bz} position={[CX, CEIL - 0.015, bz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.lavenderDome}>
            <planeGeometry args={[7.46, 2.86]} />
          </mesh>
          <mesh geometry={geos.northBayTrim} material={surpriseCeilMats.champagneGold} />
        </group>
      ))}

      {/* Central Grand Octagonal Surprise Rotunda Coffer directly above chandelier & gift pavilion */}
      <group position={[CX, CEIL - 0.015, CZ]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.blushTray}>
          <planeGeometry args={[8.4, 5.95]} />
        </mesh>
        <mesh position={[0, -0.008, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]} material={surpriseCeilMats.lavenderDome}>
          <circleGeometry args={[2.72, 8]} />
        </mesh>
        <mesh position={[0, -0.014, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]} material={surpriseCeilMats.champagneGold}>
          <ringGeometry args={[2.64, 2.75, 8]} />
        </mesh>
        <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.softPearl}>
          <circleGeometry args={[1.62, 48]} />
        </mesh>
        <mesh position={[0, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.champagneGold}>
          <ringGeometry args={[1.55, 1.64, 48]} />
        </mesh>
        <mesh position={[0, -0.024, 0]} rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.champagneGold}>
          <ringGeometry args={[0.42, 0.48, 36]} />
        </mesh>
        {/* 12 delicate radial golden star-burst ceiling inlays */}
        {Array.from({ length: 12 }, (_, idx) => {
          const ang = (idx * Math.PI) / 6;
          return (
            <mesh
              key={idx}
              geometry={shared.geo.box}
              material={surpriseCeilMats.champagneGold}
              position={[Math.sin(ang) * 1.0, -0.022, Math.cos(ang) * 1.0]}
              rotation={[0, ang, 0]}
              scale={[0.022, 0.016, 1.02]}
            />
          );
        })}
      </group>

      {/* Four corner quadrant rosettes with delicate glowing pearl drops (high >= 3.7 m) */}
      {cornerMedallions.map(([rx, rz], idx) => (
        <group key={idx} position={[rx, CEIL - 0.025, rz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={surpriseCeilMats.champagneGold}>
            <ringGeometry args={[0.26, 0.32, 24]} />
          </mesh>
          <mesh geometry={shared.geo.cylLow} material={surpriseCeilMats.champagneGold} position={[0, -0.14, 0]} scale={[0.01, 0.28, 0.01]} />
          <mesh geometry={shared.geo.octa} material={surpriseCeilMats.champagneGold} position={[0, -0.32, 0]} scale={[0.048, 0.068, 0.022]} />
          <mesh geometry={shared.geo.sphereLow} material={mats.glowWarm} position={[0, -0.42, 0]} scale={0.036} />
        </group>
      ))}

      {/* Graceful perimeter fairy-light canopy high overhead */}
      <FairyLights strands={strands} />
    </group>
  );
}
