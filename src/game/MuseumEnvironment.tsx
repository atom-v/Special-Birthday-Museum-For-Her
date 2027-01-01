/** Composes the whole museum: architecture, lighting, decor, interactive objects. */
import { useMemo } from "react";
import { Sparkles } from "@react-three/drei";
import { messageConfig } from "../config/messageConfig.ts";
import { HT, LAYOUT, ROOMS, WALL_HEIGHT } from "../config/museumConfig.ts";
import { photos } from "../config/photoConfig.ts";
import { BirthdayCake } from "./BirthdayCake.tsx";
import { Confetti, FloatingHearts, SparkleAndSmokeBursts } from "./CelebrationEffects.tsx";
import {
  CELEBRATION_BANNER_Y,
  CelebrationAisleRunner,
  CelebrationBackdropStageArch,
  CelebrationCeilingBalloons,
  CelebrationConfettiCannons,
  CelebrationCornerPedestals,
  CelebrationFloorEdges,
  CelebrationLighting,
  CelebrationLounges,
  CelebrationParticles,
  CelebrationPhotoBooth,
  CelebrationWelcomeEasel,
  InteractiveGiftDisplay,
  VideoSpeakerPair,
} from "./CelebrationRoomDecor.tsx";
import { FavoriteGalleryShowcase } from "./FavoriteGalleryRoom.tsx";
import { InteractionManager } from "./InteractionManager.tsx";
import { GALLERY_CHANDELIER_POSITIONS } from "./MemoryGalleryCeiling.tsx";
import { PhotoFrame } from "./PhotoFrame.tsx";
import { OpaqueMuseumDoorLeaf, PortalDoors, useMuseumDoorMaterials } from "./PortalDoors.tsx";
import { SurpriseRoomDetails } from "./SurpriseRoom.tsx";
import {
  BlobShadow,
  Balloons,
  BALLOON_PALETTE,
  CELEBRATION_BALLOON_PALETTE,
  Bench,
  Bunting,
  Chandelier,
  Column,
  Drape,
  FairyLights,
  FlowerStand,
  Flowers,
  GalleryPillar,
  Lantern,
  Loveseat,
  RoundRug,
  Streamers,
  TextPlane,
  balloonCluster,
  mats,
  shared,
  type Strand,
  type VasePlacement,
} from "./props.tsx";
import { useGame, type Quality } from "./store.ts";
import { runnerTexture } from "./textures.ts";
import { FloorsAndCeilings, Walls } from "./Walls.tsx";
import { SurpriseVideoDisplay } from "./VideoDisplay.tsx";

type V3 = [number, number, number];
const CEIL = WALL_HEIGHT;

// ------------------------------------------------------------------ lighting
function Lights({ quality }: { quality: Quality }) {
  const low = quality === "low";
  // Few real lights (cost scales per light): one per room on low, two for the big rooms otherwise.
  const pts = useMemo(() => {
    const entrance = { p: [0, 3.4, 6] as V3, c: "#ffe3c4", i: 22 };
    const memories = { p: [0, 3.4, -23] as V3, c: "#ffc7a0", i: 24 };
    const surprise = { p: [17, 2.95, -38] as V3, c: "#fff2eb", i: 13 };
    const surpriseRoom = { p: [28, 2.45, -38] as V3, c: "#fff2eb", i: 9.5 };
    if (low) {
      return [
        entrance,
        { p: [0, 2.45, -9] as V3, c: "#ffdce8", i: 26 },
        memories,
        { p: [0, 2.8, -39] as V3, c: "#ffe3f0", i: 16 },
        surprise,
        surpriseRoom,
      ];
    }
    return [
      entrance,
      { p: [0, 2.45, -4.5] as V3, c: "#ffdce8", i: 14 },
      { p: [0, 2.45, -13.5] as V3, c: "#ffe0ed", i: 14 },
      memories,
      { p: [0, 2.7, -33.5] as V3, c: "#ffe3f0", i: 7.5 },
      { p: [0, 2.7, -43.5] as V3, c: "#ffddec", i: 6.5 },
      { p: [17, 2.9, -34.2] as V3, c: "#fff1ea", i: 7.5 },
      { p: [17, 2.9, -41.8] as V3, c: "#f2e4ff", i: 7.5 },
      { p: [28, 2.6, -34.0] as V3, c: "#fff1ea", i: 6.2 },
      { p: [28, 2.6, -42.0] as V3, c: "#f3e5ff", i: 6.2 },
    ];
  }, [low]);
  return (
    <>
      <hemisphereLight args={["#fff2f7", "#e8d8ff", 1.15]} />
      <ambientLight intensity={0.55} color="#ffeef5" />
      {pts.map((l, i) => (
        <pointLight key={`${quality}-${i}`} position={l.p} color={l.c} intensity={l.i} distance={0} decay={2} />
      ))}
    </>
  );
}

// ------------------------------------------------------------------ helpers
const strandsAcross = (zs: number[], x0: number, x1: number, y: number, sag: number, n: number): Strand[] =>
  zs.map((z) => ({ a: [x0, y, z], b: [x1, y, z], sag, n }));

function RoomSparkles({ room, count = 40, color = "#ffd9ec" }: { room: (typeof ROOMS)[number]; count?: number; color?: string }) {
  const low = useGame((s) => s.settings.quality === "low");
  return (
    <Sparkles
      count={low ? Math.max(12, Math.round(count * 0.5)) : count}
      scale={[room.maxX - room.minX - 1, 3.4, room.maxZ - room.minZ - 1]}
      position={[(room.minX + room.maxX) / 2, 1.9, (room.minZ + room.maxZ) / 2]}
      size={4}
      speed={0.25}
      opacity={0.85}
      color={color}
    />
  );
}

function Runner({ x, z0, z1, w }: { x: number; z0: number; z1: number; w: number }) {
  const len = Math.abs(z1 - z0);
  const tex = useMemo(() => runnerTexture(Math.max(1, Math.round(len / 4))), [len]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.014, (z0 + z1) / 2]}>
      <planeGeometry args={[w, len]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
}

function FlowerTable({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.8, 0]} scale={[1.8, 0.08, 0.9]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.74, 0]} scale={[1.86, 0.04, 0.96]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} geometry={shared.geo.cylLow} material={mats.gold} position={[sx * 0.8, 0.38, sz * 0.36]} scale={[0.04, 0.76, 0.04]} />
        ))
      )}
      <BlobShadow position={[0, 0]} radius={1.2} />
    </group>
  );
}

// ------------------------------------------------------------------ A: Entrance Hall
function EntranceHall() {
  const room = ROOMS[0];
  const { upperMat: doorUpperMat, lowerMat: doorLowerMat } = useMuseumDoorMaterials();
  const balloons = useMemo(
    () => [
      ...balloonCluster(-4.85, 10.45, 5, 1, BALLOON_PALETTE, room),
      ...balloonCluster(4.85, 10.45, 5, 2, BALLOON_PALETTE, room),
      ...balloonCluster(-4.85, 4.95, 4, 3, BALLOON_PALETTE, room),
      ...balloonCluster(4.85, 4.95, 4, 4, BALLOON_PALETTE, room),
    ],
    [room]
  );
  const vases = useMemo<VasePlacement[]>(
    () => [
      { p: [-5.2, 0.95, 2.4], s: 0.9, seed: 1 },
      { p: [5.2, 0.95, 2.4], s: 0.9, seed: 2 },
      { p: [-2.6, 0, 11.3], s: 1.5, seed: 3 },
      { p: [2.6, 0, 11.3], s: 1.5, seed: 4 },
    ],
    []
  );
  const strands = useMemo(() => strandsAcross([3, 6, 9], -5.8, 5.8, 4.15, 0.55, 18), []);
  return (
    <group>
      <Chandelier position={[0, CEIL - 1.1, 6]} scale={1.15} />
      <Runner x={0} z0={11.2} z1={0.3} w={2.6} />
      <FairyLights strands={strands} />
      <Column position={[-4.6, 7.5]} />
      <Column position={[4.6, 7.5]} />
      <FlowerStand position={[-5.2, 2.4]} />
      <FlowerStand position={[5.2, 2.4]} />
      <Flowers vases={vases} />
      <Balloons items={balloons} />
      <RoomSparkles room={room} count={36} />

      {/* Welcome sign above the doorway to the gallery (faces the visitor at spawn) */}
      <TextPlane
        width={6.4}
        height={1.15}
        position={[0, 3.62, HT + 0.035]}
        resolution={1536}
        bg={{ fill: "#fff5f6", border: "#d9b36a", radius: 0.22 }}
        lines={[
          { text: messageConfig.museumTitle, y: 0.4, size: 0.42, family: "script", color: "#a34d7c" },
          { text: messageConfig.subtitle, y: 0.79, size: 0.18, family: "serif", color: "#8a4a6e", weight: "700" },
        ]}
      />

      {/* Grand (decorative, closed) entrance doors on the south wall framed without solid Z-fighting behind glass */}
      <group position={[0, 0, 12 - HT - 0.05]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={shared.geo.box} material={mats.gold} position={[-1.76, 1.65, 0.04]} scale={[0.2, 3.3, 0.1]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[1.76, 1.65, 0.04]} scale={[0.2, 3.3, 0.1]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 3.21, 0.04]} scale={[3.32, 0.18, 0.1]} />
        <group position={[-1.66, 0.004, 0.05]}>
          <OpaqueMuseumDoorLeaf
            sideSign={1}
            width={1.648}
            height={3.112}
            upperPanelMat={doorUpperMat}
            lowerPanelMat={doorLowerMat}
            includeAstragal
            astragalOffset={0.012}
          />
        </group>
        <group position={[1.66, 0.004, 0.05]}>
          <OpaqueMuseumDoorLeaf
            sideSign={-1}
            width={1.648}
            height={3.112}
            upperPanelMat={doorUpperMat}
            lowerPanelMat={doorLowerMat}
          />
        </group>
        <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 3.58, 0.02]} scale={[3.5, 0.56, 0.05]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 3.58, 0.054]} scale={[3.26, 0.38, 0.014]} />
        <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 3.58, 0.07]} scale={[3.14, 0.28, 0.014]} />
      </group>
      <Drape width={2.6} position={[-3.4, 2.0, 11.75]} rotation={[0, Math.PI, 0]} />
      <Drape width={2.6} position={[3.4, 2.0, 11.75]} rotation={[0, Math.PI, 0]} />
    </group>
  );
}

// ------------------------------------------------------------------ B: Memory Gallery
function MemoryGallery() {
  const room = ROOMS[1];
  const balloons = useMemo(
    () => [...balloonCluster(-8.75, -1.35, 5, 11, BALLOON_PALETTE, room), ...balloonCluster(8.75, -1.35, 5, 12, BALLOON_PALETTE, room)],
    [room]
  );
  const vases = useMemo<VasePlacement[]>(
    () => [
      { p: [-2.7, 0, -0.9], s: 1.4, seed: 21 },
      { p: [2.7, 0, -0.9], s: 1.4, seed: 22 },
      { p: [-2.7, 0, -17.1], s: 1.4, seed: 23 },
      { p: [2.7, 0, -17.1], s: 1.4, seed: 24 },
    ],
    []
  );
  const strands = useMemo<Strand[]>(
    () => [
      { a: [-9.58, 4.14, -0.7], b: [-9.58, 4.14, -17.3], sag: 0.2, n: 26 },
      { a: [9.58, 4.14, -0.7], b: [9.58, 4.14, -17.3], sag: 0.2, n: 26 },
      ...strandsAcross([-3, -9, -15], -9.7, 9.7, 4.2, 0.7, 24),
    ],
    []
  );
  const streamers = useMemo(
    () => [
      { p: [-5.5, CEIL, -3] as V3, len: 2.2, color: "#ffc4d9" },
      { p: [5.5, CEIL, -3] as V3, len: 2.0, color: "#d9c6f7" },
      { p: [-5.5, CEIL, -15] as V3, len: 2.1, color: "#d9c6f7" },
      { p: [5.5, CEIL, -15] as V3, len: 2.3, color: "#ffc4d9" },
    ],
    []
  );
  return (
    <group>
      {GALLERY_CHANDELIER_POSITIONS.map(([cx, cz]) => (
        <Chandelier key={`gal-chan-${cx}-${cz}`} position={[cx, CEIL - 1.1, cz]} scale={1.1} />
      ))}
      <Runner x={0} z0={-0.3} z1={-17.7} w={2.6} />
      <FairyLights strands={strands} />
      <Streamers items={streamers} />
      <Bench position={[-6, 0, -9]} rotY={Math.PI / 2} />
      <Bench position={[6, 0, -9]} rotY={Math.PI / 2} />
      {[
        [-2.55, -6.2],
        [2.55, -6.2],
        [-2.55, -11.8],
        [2.55, -11.8],
      ].map(([x, z]) => (
        <GalleryPillar key={`gp-${x}-${z}`} position={[x, z]} />
      ))}
      <Flowers vases={vases} />
      <Balloons items={balloons} />
      <RoomSparkles room={room} count={50} />
      <RoundRug x={-6} z={-9} r={1.9} kind="pink" />
      <RoundRug x={6} z={-9} r={1.9} kind="lavender" />
    </group>
  );
}

// ------------------------------------------------------------------ C: Special Memories
function SpecialMemories() {
  const room = ROOMS[2];
  const garlands = useMemo<Strand[]>(() => strandsAcross([-20.2, -26], -6.8, 6.8, 3.95, 0.7, 15), []);
  const fairy = useMemo<Strand[]>(() => strandsAcross([-22, -24.2], -6.8, 6.8, 4.15, 0.6, 20), []);
  return (
    <group>
      <Chandelier position={[0, CEIL - 1.1, -23]} scale={1.0} />
      <RoundRug x={0} z={-23} r={3.1} kind="rose" />
      <Loveseat position={[-3.9, 0, -23]} rotY={Math.PI / 2} />
      <Loveseat position={[3.9, 0, -23]} rotY={-Math.PI / 2} />
      {[
        [-6.3, -18.9],
        [6.3, -18.9],
        [-6.3, -27.1],
        [6.3, -27.1],
      ].map(([x, z]) => (
        <Lantern key={`${x}${z}`} position={[x, z]} />
      ))}
      <Bunting strands={garlands} shape="card" colors={["#fff7f2", "#ffd9e6", "#fff7f2", "#e9defa"]} />
      <FairyLights strands={fairy} />
      <RoomSparkles room={room} count={40} color="#ffd4b0" />
    </group>
  );
}

// ------------------------------------------------------------------ D: Celebration Room
function CelebrationRoom() {
  const room = ROOMS[3];
  const balloons = useMemo(
    () => [
      ...balloonCluster(-10.55, -30.55, 6, 31, CELEBRATION_BALLOON_PALETTE, room),
      ...balloonCluster(10.55, -30.55, 6, 32, CELEBRATION_BALLOON_PALETTE, room),
      ...balloonCluster(-10.55, -45.45, 6, 33, CELEBRATION_BALLOON_PALETTE, room),
      ...balloonCluster(10.55, -45.45, 6, 34, CELEBRATION_BALLOON_PALETTE, room),
    ],
    [room]
  );
  const vases = useMemo<VasePlacement[]>(
    () => [
      { p: [-5.6, 0.84, -47.1], s: 1.0, seed: 41 },
      { p: [-4.4, 0.84, -47.1], s: 0.9, seed: 42 },
      { p: [4.4, 0.84, -47.1], s: 0.9, seed: 43 },
      { p: [5.6, 0.84, -47.1], s: 1.0, seed: 44 },
    ],
    []
  );
  return (
    <group>
      <CelebrationLighting />
      <Chandelier position={[-8, CEIL - 1.1, -34]} scale={0.9} />
      <Chandelier position={[8, CEIL - 1.1, -34]} scale={0.9} />
      <RoundRug x={0} z={-40} r={3.7} kind="pink" y={0.018} />
      <CelebrationAisleRunner />
      <CelebrationLounges />
      <CelebrationBackdropStageArch />
      <CelebrationConfettiCannons />
      <CelebrationCeilingBalloons />
      <Balloons items={balloons} celebrationStyle />
      <FlowerTable x={-5} z={-47.1} />
      <FlowerTable x={5} z={-47.1} />
      <Flowers vases={vases} />
      <CelebrationCornerPedestals />
      <CelebrationFloorEdges />
      <CelebrationPhotoBooth />
      <CelebrationWelcomeEasel />
      <InteractiveGiftDisplay />
      <RoomSparkles room={room} count={64} />
      <CelebrationParticles />

      {/* banner */}
      <TextPlane
        width={9}
        height={1.85}
        position={[0, CELEBRATION_BANNER_Y, -48 + HT + 0.035]}
        resolution={1536}
        bg={{ fill: "#fff3f6", border: "#d9b36a", radius: 0.2 }}
        lines={[
          { text: messageConfig.banner, y: 0.36, size: 0.26, family: "serif", color: "#b25a86", weight: "700" },
          { text: messageConfig.bannerName, y: 0.7, size: 0.36, family: "script", color: "#a34d7c" },
        ]}
      />
      <Bunting strands={[{ a: [-4.6, 4.05, -47.8], b: [4.6, 4.05, -47.8], sag: 0.35, n: 14 }]} />
      {/* big pastel ribbons draped from the banner */}
      <Drape width={2.4} height={3.9} position={[-6.8, 2.0, -47.75]} color="#e0d2fb" />
      <Drape width={2.4} height={3.9} position={[6.8, 2.0, -47.75]} color="#e0d2fb" />
    </group>
  );
}

// ------------------------------------------------------------------ E: Favorite Gallery Room
const GALLERY_FLORAL_PALETTE = ["#f5c9da", "#fff9f5", "#dcd3f2", "#d993b2", "#fffdfb"];

function FavoriteGalleryRoom() {
  const room = ROOMS[4];
  const balloons = useMemo(
    () => [
      ...balloonCluster(20.75, -33.0, 5, 61, CELEBRATION_BALLOON_PALETTE, room),
      ...balloonCluster(20.75, -43.0, 5, 62, CELEBRATION_BALLOON_PALETTE, room),
    ],
    [room]
  );
  const streamers = useMemo(
    () => [
      { p: [13.2, CEIL, -31.2] as V3, len: 2.0, color: "#f5c9da" },
      { p: [13.2, CEIL, -44.8] as V3, len: 2.0, color: "#dcd3f2" },
    ],
    []
  );
  return (
    <group>
      <Chandelier position={[17, CEIL - 1.15, -38]} scale={1.18} />
      <Streamers items={streamers} />
      <Balloons items={balloons} celebrationStyle />
      {/* Sheer blush silk corner drapes framing North & South walls cleanly outside frames */}
      <Drape width={1.15} height={3.9} position={[12.82, 2.0, -45.7]} color="#f5c9da" />
      <Drape width={1.15} height={3.9} position={[21.18, 2.0, -45.7]} color="#f5c9da" />
      {([13.25, 20.9] as const).map((dx) => (
        <Drape key={`sr-s-${dx}`} width={1.75} height={3.9} position={[dx, 2.0, -30.3]} rotation={[0, Math.PI, 0]} color="#f5c9da" />
      ))}
      <RoomSparkles room={room} count={90} color="#f5c9da" />
      <FavoriteGalleryShowcase />
    </group>
  );
}

// ------------------------------------------------------------------ F: Surprise Room
function SurpriseRoom() {
  const room = ROOMS[5];
  const vases = useMemo<VasePlacement[]>(
    () => [
      { p: [23.6, 0.82, -31.4], s: 1.0, seed: 71, palette: GALLERY_FLORAL_PALETTE },
      { p: [23.6, 1.02, -44.6], s: 1.24, seed: 72, palette: GALLERY_FLORAL_PALETTE },
      { p: [32.4, 1.02, -31.4], s: 1.24, seed: 73, palette: GALLERY_FLORAL_PALETTE },
      { p: [32.4, 0.82, -44.6], s: 1.0, seed: 74, palette: GALLERY_FLORAL_PALETTE },
    ],
    []
  );
  const balloons = useMemo(
    () => [
      ...balloonCluster(32.55, -34.4, 5, 81, CELEBRATION_BALLOON_PALETTE, room),
      ...balloonCluster(32.55, -41.6, 5, 82, CELEBRATION_BALLOON_PALETTE, room),
    ],
    [room]
  );
  const streamers = useMemo(
    () => [
      { p: [23.0, CEIL, -31.2] as V3, len: 2.0, color: "#dcd3f2" },
      { p: [23.0, CEIL, -44.8] as V3, len: 2.0, color: "#f5c9da" },
      { p: [32.8, CEIL, -31.2] as V3, len: 2.0, color: "#f5c9da" },
      { p: [32.8, CEIL, -44.8] as V3, len: 2.0, color: "#dcd3f2" },
    ],
    []
  );
  return (
    <group>
      <Chandelier position={[28, CEIL - 1.15, -38]} scale={1.25} softLighting />
      <pointLight position={[28, 2.75, -38]} color="#ffeedd" intensity={1.8} distance={7.5} decay={2} />
      <Streamers items={streamers} />
      <Balloons items={balloons} celebrationStyle />
      <FlowerStand position={[23.6, -31.4]} h={0.78} />
      <FlowerStand position={[23.6, -44.6]} h={0.98} />
      <FlowerStand position={[32.4, -31.4]} h={0.98} />
      <FlowerStand position={[32.4, -44.6]} h={0.78} />
      <Flowers vases={vases} />
      {/* Sheer silk curtains framing East alcove and entrance flanks cleanly away from doorways and frames */}
      <Drape width={1.35} height={3.9} position={[33.7, 2.0, -40.1]} rotation={[0, -Math.PI / 2, 0]} color="#f5c9da" />
      <Drape width={1.35} height={3.9} position={[33.7, 2.0, -35.9]} rotation={[0, -Math.PI / 2, 0]} color="#dcd3f2" />
      <Drape width={1.6} height={3.9} position={[22.3, 2.0, -43.0]} rotation={[0, Math.PI / 2, 0]} color="#dcd3f2" />
      <Drape width={1.6} height={3.9} position={[22.3, 2.0, -33.0]} rotation={[0, Math.PI / 2, 0]} color="#f5c9da" />
      <RoomSparkles room={room} count={95} color="#f5d0eb" />
      <SurpriseRoomDetails />
    </group>
  );
}

// ------------------------------------------------------------------ whole museum
export function MuseumEnvironment() {
  const quality = useGame((s) => s.settings.quality);
  return (
    <>
      <Lights quality={quality} />
      <FloorsAndCeilings />
      <Walls />
      <PortalDoors />

      <EntranceHall />
      <MemoryGallery />
      <SpecialMemories />
      <CelebrationRoom />
      <FavoriteGalleryRoom />
      <SurpriseRoom />

      {photos.map((p, i) => (
        <PhotoFrame key={p.id} photo={p} index={i} />
      ))}
      <BirthdayCake />
      <SurpriseVideoDisplay />
      <VideoSpeakerPair x={LAYOUT.surpriseVideo.x} z={LAYOUT.surpriseVideo.z} rotY={LAYOUT.surpriseVideo.rotY} />

      <Confetti />
      <SparkleAndSmokeBursts />
      <FloatingHearts low={quality === "low"} />
      <InteractionManager />
    </>
  );
}
