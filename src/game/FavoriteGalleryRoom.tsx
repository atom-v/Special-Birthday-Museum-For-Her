/**
 * Favorite Gallery Room – Vintage Music Lounge:
 *  - Architectural corner joints & doorway pediments preserved intact
 *  - Circular cream, lavender & champagne-gold decorative rug centered under the Vintage Gramophone
 *  - Two upholstered pastel accent chairs angled softly toward the gramophone with wide clear walkways
 *  - Subtle music-themed wall ornaments (mounted vinyl records, champagne-gold musical notes & lyre crest)
 *    with soft warm wall sconce illumination and ZERO photo/picture frames
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { HT, LAYOUT, LOUNGE_CHAIR_SCALE, LOUNGE_CHAIR_SPOTS } from "../config/museumConfig.ts";
import { FairyLights, mats, RoundRug, shared, type Strand } from "./props.tsx";
import { useGame } from "./store.ts";
import { MusicalCornerShowcase } from "./MusicalCornerDecor.tsx";
import { VintageGramophone } from "./VintageGramophone.tsx";
import { VintageLoungeChair } from "./VintageLoungeChair.tsx";

type V3 = [number, number, number];

const roomCorners: [number, number][] = [
  [12.2, -45.8],
  [12.2, -30.2],
  [21.8, -45.8],
  [21.8, -30.2],
];

const champagneGoldMat = new THREE.MeshStandardMaterial({
  color: "#d4ae5e",
  metalness: 0.52,
  roughness: 0.3,
  emissive: "#5e4314",
  emissiveIntensity: 0.22,
});

const sconceGlassMat = new THREE.MeshStandardMaterial({
  color: "#f9ece0",
  roughness: 0.42,
  transparent: true,
  opacity: 0.92,
  emissive: "#ffe2a8",
  emissiveIntensity: 0.36,
  toneMapped: true,
  side: THREE.DoubleSide,
});

const sconceBulbMat = new THREE.MeshStandardMaterial({
  color: "#fff3dc",
  emissive: "#ffe2a8",
  emissiveIntensity: 0.48,
  roughness: 0.34,
  toneMapped: true,
});

function makeWallVinylTexture(labelColor: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const cx = 128;
  const cy = 128;

  g.fillStyle = "#151217";
  g.fillRect(0, 0, 256, 256);

  // Specular highlights across micro-grooves
  for (const ang of [0.45, 0.45 + Math.PI]) {
    const gr = g.createRadialGradient(cx, cy, 42, cx, cy, 124);
    gr.addColorStop(0, "rgba(255,255,255,0.02)");
    gr.addColorStop(0.5, "rgba(245,220,235,0.16)");
    gr.addColorStop(1, "rgba(255,255,255,0.02)");
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 124, -0.25, 0.25);
    g.closePath();
    g.fillStyle = gr;
    g.fill();
    g.restore();
  }

  for (let r = 46; r < 122; r += 2.5) {
    g.strokeStyle = r % 15 === 0 ? "rgba(225,205,220,0.22)" : "rgba(255,255,255,0.08)";
    g.lineWidth = r % 15 === 0 ? 1.1 : 0.65;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  g.fillStyle = labelColor;
  g.beginPath();
  g.arc(cx, cy, 42, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = accentHex;
  g.lineWidth = 2.5;
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, 34, 0, Math.PI * 2);
  g.lineWidth = 1;
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Mounted circular vinyl LP disc with pastel center label & gold rim (no outer frame). */
function WallVinylRecord({
  position,
  rotation,
  radius = 0.33,
  labelColor = "#f4bfd4",
}: {
  position: V3;
  rotation: V3;
  radius?: number;
  labelColor?: string;
}) {
  const { tex, mat } = useMemo(() => {
    const t = makeWallVinylTexture(labelColor, "#e4c06f");
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.28, metalness: 0.2 });
    return { tex: t, mat: m };
  }, [labelColor]);

  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat]
  );

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0, 0, 0.014]} rotation={[Math.PI / 2, 0, 0]} scale={[0.055, 0.026, 0.055]} />
      <mesh geometry={shared.geo.cyl} material={mat} position={[0, 0, 0.028]} rotation={[Math.PI / 2, 0, 0]} scale={[radius, 0.01, radius]} />
      <mesh geometry={shared.geo.torus} material={champagneGoldMat} position={[0, 0, 0.032]} scale={[radius * 0.99, radius * 0.99, 0.24]} />
      <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0, 0, 0.036]} rotation={[Math.PI / 2, 0, 0]} scale={[0.018, 0.016, 0.018]} />
    </group>
  );
}

/** Sculpted 3D champagne-gold musical note ornament mounted flush off the wall. */
function WallMusicNote({ position, rotation, doubleNote = false }: { position: V3; rotation: V3; doubleNote?: boolean }) {
  return (
    <group position={position} rotation={rotation}>
      {/* Stand-off brass pin into wall */}
      <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} scale={[0.014, 0.024, 0.014]} />
      <group position={[0, 0, 0.028]}>
        {doubleNote ? (
          <>
            <mesh geometry={shared.geo.sphereLow} material={champagneGoldMat} position={[-0.075, -0.09, 0]} rotation={[0, 0, 0.35]} scale={[0.052, 0.038, 0.018]} />
            <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[-0.032, 0.025, 0]} scale={[0.011, 0.23, 0.011]} />
            <mesh geometry={shared.geo.sphereLow} material={champagneGoldMat} position={[0.068, -0.06, 0]} rotation={[0, 0, 0.35]} scale={[0.052, 0.038, 0.018]} />
            <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0.111, 0.055, 0]} scale={[0.011, 0.23, 0.011]} />
            <mesh geometry={shared.geo.box} material={champagneGoldMat} position={[0.04, 0.145, 0]} rotation={[0, 0, 0.21]} scale={[0.165, 0.034, 0.018]} />
          </>
        ) : (
          <>
            <mesh geometry={shared.geo.sphereLow} material={champagneGoldMat} position={[-0.03, -0.09, 0]} rotation={[0, 0, 0.35]} scale={[0.054, 0.04, 0.018]} />
            <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0.014, 0.03, 0]} scale={[0.011, 0.24, 0.011]} />
            <mesh geometry={shared.geo.box} material={champagneGoldMat} position={[0.055, 0.11, 0]} rotation={[0, 0, -0.52]} scale={[0.095, 0.028, 0.016]} />
          </>
        )}
      </group>
    </group>
  );
}

/** Circular champagne-gold lyre & musical note medallion centered above the Vintage Gramophone. */
function WallMusicCrest({ position, rotation }: { position: V3; rotation: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={shared.geo.torus} material={champagneGoldMat} position={[0, 0, 0.025]} scale={[0.38, 0.38, 0.32]} />
      <mesh geometry={shared.geo.torus} material={champagneGoldMat} position={[0, 0, 0.024]} scale={[0.29, 0.29, 0.22]} />
      {([-0.14, -0.07, 0.07, 0.14] as const).map((x) => (
        <mesh key={x} geometry={shared.geo.cylLow} material={champagneGoldMat} position={[x, 0, 0.02]} scale={[0.005, 0.56, 0.005]} />
      ))}
      <WallMusicNote position={[0, 0, 0.015]} rotation={[0, 0, 0]} doubleNote />
    </group>
  );
}

/** Vintage brass & warm frosted-cream glass wall sconce providing gentle ambient illumination. */
function WallMusicSconce({ position, rotation, emitLight = false }: { position: V3; rotation: V3; emitLight?: boolean }) {
  const low = useGame((s) => s.settings.quality === "low");
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={shared.geo.cyl} material={champagneGoldMat} position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} scale={[0.068, 0.02, 0.068]} />
      <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0, 0.02, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.012, 0.075, 0.012]} />
      <mesh geometry={shared.geo.cylLow} material={champagneGoldMat} position={[0, 0.06, 0.09]} scale={[0.014, 0.08, 0.014]} />
      {/* Upward tulip glass shade */}
      <mesh position={[0, 0.14, 0.095]} material={sconceGlassMat}>
        <cylinderGeometry args={[0.085, 0.036, 0.13, 18, 1, true]} />
      </mesh>
      <mesh geometry={shared.geo.sphereLow} material={sconceBulbMat} position={[0, 0.125, 0.095]} scale={0.028} />
      {emitLight && !low && (
        <pointLight position={[0, 0.16, 0.42]} color="#ffe5be" intensity={0.38} distance={3.2} decay={2} />
      )}
    </group>
  );
}

/** Structural corner trims & doorway pediments matching the ivory-and-gold museum walls. */
function FavoriteGalleryArchitecture() {
  return (
    <group>
      {roomCorners.map(([cx, cz]) => (
        <group key={`corner-${cx}-${cz}`} position={[cx, 0, cz]}>
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 2.18, 0]} scale={[0.13, 4.36, 0.13]} />
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.082, 0]} scale={[0.175, 0.164, 0.175]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.06, 0]} scale={[0.175, 0.054, 0.175]} />
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 4.3, 0]} scale={[0.16, 0.2, 0.16]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 4.16, 0]} scale={[0.18, 0.064, 0.18]} />
        </group>
      ))}

      {/* Entrance doorway interior pediment trim above D/E opening */}
      <group position={[12.19, 3.04, -38.0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={shared.geo.box} material={mats.gold} scale={[3.44, 0.08, 0.06]} />
        <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.08, 0]} scale={[3.56, 0.075, 0.07]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.14, 0]} scale={[3.64, 0.028, 0.08]} />
      </group>

      {/* East doorway pediment trim above E/F opening leading into Surprise Room */}
      <group position={[21.81, 3.04, -38.0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh geometry={shared.geo.box} material={mats.gold} scale={[3.44, 0.08, 0.06]} />
        <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.08, 0]} scale={[3.56, 0.075, 0.07]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.14, 0]} scale={[3.64, 0.028, 0.08]} />
      </group>
    </group>
  );
}

function FavoriteBackWallAccents() {
  const strands = useMemo<Strand[]>(
    () => [
      { a: [21.7, 4.1, -44.8], b: [21.7, 4.05, -40.1], sag: 0.36, n: 10 },
      { a: [21.7, 4.05, -35.9], b: [21.7, 4.1, -31.2], sag: 0.36, n: 10 },
    ],
    []
  );
  const stars = useMemo(
    () => [
      { z: -43.5, len: 0.48 },
      { z: -42.0, len: 0.62 },
      { z: -40.6, len: 0.44 },
      { z: -35.4, len: 0.44 },
      { z: -34.0, len: 0.62 },
      { z: -32.5, len: 0.48 },
    ],
    []
  );

  return (
    <group>
      <FairyLights strands={strands} />
      {stars.map((s) => (
        <group key={s.z} position={[21.66, 4.14, s.z]}>
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, -s.len / 2, 0]} scale={[0.005, s.len, 0.005]} />
          <mesh geometry={shared.geo.octa} material={mats.gold} position={[0, -s.len - 0.04, 0]} scale={[0.06, 0.08, 0.026]} />
          <mesh geometry={shared.geo.octa} material={mats.gold} position={[0, -s.len - 0.04, 0]} rotation={[0, 0, Math.PI / 4]} scale={[0.06, 0.08, 0.026]} />
        </group>
      ))}
    </group>
  );
}

function FavoriteMusicWallDecor() {
  const northZ = -46 + HT;
  const southZ = -30 - HT;
  const westX = 12 + HT;
  const eastX = 22 - HT;

  return (
    <group>
      {/* North Wall: Curated Vinyl Trio + Sculpted Gold Notes + Soft Wall Sconces (no frames!) */}
      <WallVinylRecord position={[14.9, 2.38, northZ]} rotation={[0, 0, 0]} radius={0.33} labelColor="#f4bfd4" />
      <WallVinylRecord position={[17.0, 2.5, northZ]} rotation={[0, 0, 0]} radius={0.38} labelColor="#f6e6c2" />
      <WallVinylRecord position={[19.1, 2.38, northZ]} rotation={[0, 0, 0]} radius={0.33} labelColor="#d7c6f6" />
      <WallMusicNote position={[15.95, 2.42, northZ]} rotation={[0, 0, 0]} />
      <WallMusicNote position={[18.05, 2.42, northZ]} rotation={[0, 0, 0]} doubleNote />
      <WallMusicSconce position={[13.85, 2.32, northZ]} rotation={[0, 0, 0]} />
      <WallMusicSconce position={[20.15, 2.32, northZ]} rotation={[0, 0, 0]} />

      {/* South Gramophone Wall: Central Musical Crest + Soft Warm Sconce Wash */}
      <WallMusicCrest position={[LAYOUT.gramophone.x, 2.74, southZ]} rotation={[0, Math.PI, 0]} />
      <WallMusicSconce position={[14.75, 2.32, southZ]} rotation={[0, Math.PI, 0]} emitLight />
      <WallMusicSconce position={[19.25, 2.32, southZ]} rotation={[0, Math.PI, 0]} emitLight />

      {/* West Wall (D/E doorway flanks): Subtle Vinyl + Note Accents */}
      <WallVinylRecord position={[westX, 2.38, -42.7]} rotation={[0, Math.PI / 2, 0]} radius={0.3} labelColor="#d7c6f6" />
      <WallMusicNote position={[westX, 2.38, -33.3]} rotation={[0, Math.PI / 2, 0]} doubleNote />

      {/* East Wall (E/F doorway flanks): Symmetrical Note + Vinyl Accents clear of Corner Balloons */}
      <WallMusicNote position={[eastX, 2.38, -42.7]} rotation={[0, -Math.PI / 2, 0]} doubleNote />
      <WallVinylRecord position={[eastX, 2.38, -33.3]} rotation={[0, -Math.PI / 2, 0]} radius={0.3} labelColor="#f4bfd4" />
    </group>
  );
}

export function FavoriteGalleryShowcase() {
  return (
    <group>
      <FavoriteGalleryArchitecture />
      <FavoriteBackWallAccents />
      <FavoriteMusicWallDecor />

      {/* Decorative Cream, Lavender & Champagne-Gold Rug Beneath the Gramophone */}
      <RoundRug x={LAYOUT.gramophone.x} z={LAYOUT.gramophone.z} r={1.52} kind="lavender" y={0.009} />

      {/* Cozy Two-Chair Listening Area Angled Softly Toward the Gramophone */}
      {LOUNGE_CHAIR_SPOTS.map((spot) => (
        <VintageLoungeChair
          key={`chair-${spot.x}-${spot.z}`}
          position={[spot.x, spot.z]}
          rotY={spot.rotY}
          variant={spot.variant}
          scale={LOUNGE_CHAIR_SCALE}
        />
      ))}

      <VintageGramophone />
      <MusicalCornerShowcase />
    </group>
  );
}
