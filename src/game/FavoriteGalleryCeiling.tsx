/**
 * Bespoke European-Palace Coffered Ceiling for the Favorite Gallery Room (`id: "surprise"`).
 * Design highlights:
 *  - Soft Warm Ivory (#FFF9F5) base & perimeter plaster cornice framed by Blush Pink (#F5C9DA)
 *  - Recessed three-bay Pastel Lavender (#DCD3F2) & Ivory-Blush coffered ceiling trays
 *  - Champagne-gold (#C9A45C) beams, corner rosettes & grand central chandelier medallion
 *  - Delicate overhead fairy-light swags & subtle suspended golden star charms (kept high >= 3.6 m)
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WALL_HEIGHT } from "../config/museumConfig.ts";
import { FairyLights, mats, shared, type Strand } from "./props.tsx";

const CEIL = WALL_HEIGHT;
const CX = 17.0;
const CZ = -38.0;

const galleryCeilMats = {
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
  lavenderSky: new THREE.MeshStandardMaterial({
    color: "#dcd3f2",
    roughness: 0.82,
    emissive: "#b9a8e0",
    emissiveIntensity: 0.07,
  }),
  champagneGold: new THREE.MeshStandardMaterial({
    color: "#c9a45c",
    metalness: 0.42,
    roughness: 0.34,
    emissive: "#5e4314",
    emissiveIntensity: 0.3,
  }),
  softPearl: new THREE.MeshStandardMaterial({
    color: "#fffdfb",
    roughness: 0.65,
    emissive: "#f5e3ec",
    emissiveIntensity: 0.06,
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

export function FavoriteGalleryCeiling() {
  const geos = useMemo(() => {
    const outerTray = makeRectBorderMesh(9.8, 15.8, 7.0, 12.8, 0.08);
    const goldLip = makeRectBorderMesh(7.16, 12.96, 6.96, 12.76, 0.045);
    const midBayTrimN = makeRectBorderMesh(6.4, 3.8, 6.24, 3.64, 0.03);
    const midBayTrimC = makeRectBorderMesh(6.4, 4.1, 6.24, 3.94, 0.03);
    return { outerTray, goldLip, midBayTrimN, midBayTrimC };
  }, []);

  useEffect(
    () => () => {
      geos.outerTray.dispose();
      geos.goldLip.dispose();
      geos.midBayTrimN.dispose();
      geos.midBayTrimC.dispose();
    },
    [geos]
  );

  const strands = useMemo<Strand[]>(
    () => [
      { a: [13.6, CEIL - 0.14, -40.25], b: [13.6, CEIL - 0.14, -35.75], sag: 0.36, n: 10 },
      { a: [20.4, CEIL - 0.14, -40.25], b: [20.4, CEIL - 0.14, -35.75], sag: 0.36, n: 10 },
      { a: [13.6, CEIL - 0.14, -44.3], b: [20.4, CEIL - 0.14, -44.3], sag: 0.38, n: 14 },
      { a: [13.6, CEIL - 0.14, -31.7], b: [20.4, CEIL - 0.14, -31.7], sag: 0.38, n: 14 },
    ],
    []
  );

  const starDrops: [number, number, number][] = [
    [14.2, -43.0, 0.42],
    [19.8, -43.0, 0.42],
    [14.2, -33.0, 0.42],
    [19.8, -33.0, 0.42],
    [15.1, -38.0, 0.36],
    [18.9, -38.0, 0.36],
  ];

  const cornerRosettes: [number, number][] = [
    [14.4, -33.0],
    [19.6, -33.0],
    [14.4, -43.0],
    [19.6, -43.0],
  ];

  return (
    <group>
      {/* Main Warm Ivory upper plaster plane */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[CX, CEIL, CZ]} material={galleryCeilMats.ivoryPlaster}>
        <planeGeometry args={[10, 16]} />
      </mesh>

      {/* Stepped Blush-Pink outer cornice border framing the room */}
      <mesh geometry={geos.outerTray} material={galleryCeilMats.blushTray} position={[CX, CEIL, CZ]} />
      <mesh geometry={geos.goldLip} material={galleryCeilMats.champagneGold} position={[CX, CEIL - 0.055, CZ]} />

      {/* Transversal sculpted beams creating North, Center & South palace ceiling coffers */}
      {([-40.25, -35.75] as const).map((bz) => (
        <group key={bz} position={[CX, CEIL - 0.055, bz]}>
          <mesh geometry={shared.geo.box} material={galleryCeilMats.softPearl} scale={[7.1, 0.08, 0.32]} />
          <mesh geometry={shared.geo.box} material={galleryCeilMats.champagneGold} position={[0, -0.044, 0]} scale={[7.12, 0.018, 0.35]} />
        </group>
      ))}

      {/* North & South recessed Soft Lavender coffered bays */}
      {([-42.65, -33.35] as const).map((bz) => (
        <group key={bz} position={[CX, CEIL - 0.015, bz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.lavenderSky}>
            <planeGeometry args={[6.28, 3.68]} />
          </mesh>
          <mesh geometry={geos.midBayTrimN} material={galleryCeilMats.champagneGold} position={[0, 0, 0]} />
        </group>
      ))}

      {/* Central Blush-Ivory coffered medallion bay */}
      <group position={[CX, CEIL - 0.015, CZ]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.blushTray}>
          <planeGeometry args={[6.28, 3.98]} />
        </mesh>
        <mesh geometry={geos.midBayTrimC} material={galleryCeilMats.champagneGold} />

        {/* Grand circular champagne-gold & ivory chandelier medallion */}
        <mesh position={[0, -0.01, 0]} rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.softPearl}>
          <circleGeometry args={[1.65, 48]} />
        </mesh>
        <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.champagneGold}>
          <ringGeometry args={[1.58, 1.68, 48]} />
        </mesh>
        <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.champagneGold}>
          <ringGeometry args={[1.18, 1.24, 48]} />
        </mesh>
        <mesh position={[0, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.champagneGold}>
          <ringGeometry args={[0.42, 0.48, 36]} />
        </mesh>
        {/* Radial rosette ribs */}
        {Array.from({ length: 8 }, (_, idx) => {
          const ang = (idx * Math.PI) / 4;
          return (
            <mesh
              key={idx}
              geometry={shared.geo.box}
              material={galleryCeilMats.champagneGold}
              position={[Math.sin(ang) * 0.85, -0.02, Math.cos(ang) * 0.85]}
              rotation={[0, ang, 0]}
              scale={[0.028, 0.018, 0.72]}
            />
          );
        })}
      </group>

      {/* Four delicate ceiling quadrant rosettes with warm soft pendant beads */}
      {cornerRosettes.map(([rx, rz], i) => (
        <group key={i} position={[rx, CEIL - 0.025, rz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={galleryCeilMats.champagneGold}>
            <ringGeometry args={[0.24, 0.3, 24]} />
          </mesh>
          <mesh geometry={shared.geo.cylLow} material={galleryCeilMats.champagneGold} position={[0, -0.11, 0]} scale={[0.012, 0.22, 0.012]} />
          <mesh geometry={shared.geo.sphereLow} material={mats.glowWarm} position={[0, -0.23, 0]} scale={0.042} />
        </group>
      ))}

      {/* High graceful fairy-light swags & tiny golden star drops (always >= 3.6 m above floor) */}
      <FairyLights strands={strands} />
      {starDrops.map(([sx, sz, len], idx) => (
        <group key={idx} position={[sx, CEIL - 0.08, sz]}>
          <mesh geometry={shared.geo.cylLow} material={galleryCeilMats.champagneGold} position={[0, -len / 2, 0]} scale={[0.005, len, 0.005]} />
          <mesh geometry={shared.geo.octa} material={galleryCeilMats.champagneGold} position={[0, -len - 0.04, 0]} scale={[0.055, 0.075, 0.022]} />
          <mesh geometry={shared.geo.octa} material={galleryCeilMats.champagneGold} position={[0, -len - 0.04, 0]} rotation={[0, 0, Math.PI / 4]} scale={[0.055, 0.075, 0.022]} />
        </group>
      ))}
    </group>
  );
}
