/**
 * Surprise Room (`id: "surprise-room"`, x: 22..34, z: -46..-30):
 *  - Accessible through the east doorway from Favorite Gallery Room (`E/F` at x = 22, z = -38)
 *  - Four reserved display pedestals under protective glass domes & clean frameless walls ready for future surprises
 *  - Clean open ivory marble center floor beneath the ornate golden chandelier, floral urns, corner balloons & drapes
 */
import * as THREE from "three";
import { SURPRISE_PEDESTAL_SPOTS, WALL_HEIGHT } from "../config/museumConfig.ts";
import { BlobShadow, mats, shared } from "./props.tsx";

const champagneMat = new THREE.MeshStandardMaterial({
  color: "#c9a45c",
  metalness: 0.42,
  roughness: 0.32,
  emissive: "#5e4314",
  emissiveIntensity: 0.28,
});

const warmIvoryMat = new THREE.MeshStandardMaterial({
  color: "#fff9f5",
  roughness: 0.46,
  emissive: "#f5e3ec",
  emissiveIntensity: 0.05,
});

const silkBlushMat = new THREE.MeshStandardMaterial({
  color: "#f5c9da",
  roughness: 0.52,
  emissive: "#dca0b8",
  emissiveIntensity: 0.05,
});

const silkLavenderMat = new THREE.MeshStandardMaterial({
  color: "#dcd3f2",
  roughness: 0.54,
  emissive: "#b9a8e0",
  emissiveIntensity: 0.05,
});

const glassCoverMat = new THREE.MeshPhysicalMaterial({
  color: "#fffdfb",
  transparent: true,
  opacity: 0.16,
  roughness: 0.06,
  metalness: 0.04,
  clearcoat: 0.9,
  clearcoatRoughness: 0.08,
  depthWrite: false,
});

/** Reserved illuminated museum pedestals with protective crystal glass domes ready for future reveals. */
function ReservedDisplayPedestal({ spot }: { spot: (typeof SURPRISE_PEDESTAL_SPOTS)[number] }) {
  return (
    <group position={[spot.x, 0, spot.z]} rotation={[0, spot.rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={0.76} />

      <mesh geometry={shared.geo.box} material={warmIvoryMat} position={[0, 0.042, 0]} scale={[0.78, 0.084, 0.78]} />
      <mesh geometry={shared.geo.box} material={champagneMat} position={[0, 0.106, 0]} scale={[0.68, 0.046, 0.68]} />
      <mesh geometry={shared.geo.box} material={warmIvoryMat} position={[0, 0.505, 0]} scale={[0.5, 0.76, 0.5]} />
      <mesh geometry={shared.geo.box} material={silkBlushMat} position={[0, 0.505, 0]} scale={[0.514, 0.62, 0.36]} />
      <mesh geometry={shared.geo.box} material={silkBlushMat} position={[0, 0.505, 0]} scale={[0.36, 0.62, 0.514]} />
      {([-0.248, 0.248] as const).map((x) =>
        ([-0.248, 0.248] as const).map((z) => (
          <mesh key={`${x}${z}`} geometry={shared.geo.box} material={champagneMat} position={[x, 0.505, z]} scale={[0.028, 0.76, 0.028]} />
        ))
      )}
      <mesh geometry={shared.geo.box} material={champagneMat} position={[0, 0.908, 0]} scale={[0.66, 0.044, 0.66]} />
      <mesh geometry={shared.geo.box} material={mats.glowWarm} position={[0, 0.935, 0]} scale={[0.67, 0.012, 0.67]} />
      <mesh geometry={shared.geo.box} material={warmIvoryMat} position={[0, 0.968, 0]} scale={[0.72, 0.06, 0.72]} />
      <mesh geometry={shared.geo.box} material={silkLavenderMat} position={[0, 1.01, 0]} scale={[0.54, 0.024, 0.54]} />

      {/* Subtle golden ornament jewel on cushion beneath clear glass cloche */}
      <group position={[0, 1.022, 0]}>
        <mesh geometry={shared.geo.cyl} material={champagneMat} position={[0, 0.018, 0]} scale={[0.13, 0.036, 0.13]} />
        <mesh geometry={shared.geo.octa} material={champagneMat} position={[0, 0.13, 0]} scale={[0.08, 0.11, 0.08]} />
        <mesh geometry={shared.geo.torus} material={champagneMat} position={[0, 0.014, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.255, 0.255, 0.2]} />
        <mesh position={[0, 0.17, 0]} material={glassCoverMat}>
          <cylinderGeometry args={[0.245, 0.25, 0.32, 24, 1, true]} />
        </mesh>
        <mesh position={[0, 0.33, 0]} material={glassCoverMat}>
          <sphereGeometry args={[0.245, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh geometry={shared.geo.sphereLow} material={champagneMat} position={[0, 0.585, 0]} scale={0.024} />
      </group>

      {/* Subtle floor glow ring */}
      <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.56, 0.64, 36]} />
        <meshBasicMaterial color="#dcd3f2" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Structural corners, doorway pediment, pedestals & delicate wall star accents (clean frameless walls). */
export function SurpriseRoomDetails() {
  const corners: [number, number][] = [
    [22.2, -45.8],
    [22.2, -30.2],
    [33.8, -45.8],
    [33.8, -30.2],
  ];

  return (
    <group>
      {/* Structural perpendicular corner joints */}
      {corners.map(([cx, cz]) => (
        <group key={`sr-c-${cx}-${cz}`} position={[cx, 0, cz]}>
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 2.18, 0]} scale={[0.13, 4.36, 0.13]} />
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.082, 0]} scale={[0.175, 0.164, 0.175]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.06, 0]} scale={[0.175, 0.054, 0.175]} />
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 4.3, 0]} scale={[0.16, 0.2, 0.16]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 4.16, 0]} scale={[0.18, 0.064, 0.18]} />
        </group>
      ))}

      {/* Entrance pediment trim above E/F doorway inside Surprise Room (facing +X) */}
      <group position={[22.19, 3.04, -38.0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={shared.geo.box} material={champagneMat} scale={[3.44, 0.08, 0.06]} />
        <mesh geometry={shared.geo.box} material={warmIvoryMat} position={[0, 0.08, 0]} scale={[3.56, 0.075, 0.07]} />
        <mesh geometry={shared.geo.box} material={champagneMat} position={[0, 0.14, 0]} scale={[3.64, 0.028, 0.08]} />
      </group>

      {/* Four Reserved Exhibition Pedestals */}
      {SURPRISE_PEDESTAL_SPOTS.map((spot) => (
        <ReservedDisplayPedestal key={`sr-ped-${spot.x}-${spot.z}`} spot={spot} />
      ))}

      {/* Hanging Delicate Stars Flanking the East Rear Wall (high >= 3.6 m) */}
      {([-42.6, -41.0, -35.0, -33.4] as const).map((sz, i) => (
        <group key={sz} position={[33.6, WALL_HEIGHT - 0.18, sz]}>
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, -(0.28 + (i % 2) * 0.16), 0]} scale={[0.005, 0.56 + (i % 2) * 0.32, 0.005]} />
          <mesh geometry={shared.geo.octa} material={mats.gold} position={[0, -(0.58 + (i % 2) * 0.32), 0]} scale={[0.055, 0.075, 0.024]} />
          <mesh geometry={shared.geo.octa} material={mats.gold} position={[0, -(0.58 + (i % 2) * 0.32), 0]} rotation={[0, 0, Math.PI / 4]} scale={[0.055, 0.075, 0.024]} />
        </group>
      ))}
    </group>
  );
}
