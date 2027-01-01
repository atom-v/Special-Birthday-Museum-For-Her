/**
 * Walls, doorways, mouldings, floors and ceilings.
 * Wall solids are generated from `wallSegments()` — the exact same list the collision
 * world uses — so every visible doorway is a real, walkable opening.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  HT,
  ROOMS,
  WALLS,
  WALL_HEIGHT,
  WALL_T,
  wallSegments,
  type StyleName,
  type Wall,
} from "../config/museumConfig.ts";
import { setOccluders } from "./InteractionManager.tsx";
import { CelebrationRoomCeiling } from "./CelebrationRoomCeiling.tsx";
import { FavoriteGalleryCeiling } from "./FavoriteGalleryCeiling.tsx";
import { MemoryGalleryCeiling } from "./MemoryGalleryCeiling.tsx";
import { SurpriseRoomCeiling } from "./SurpriseRoomCeiling.tsx";
import { mats, TextPlane, shared } from "./props.tsx";
import { floorTexture, WALL_STYLES, wallpaperTexture } from "./textures.ts";

const wallMatCache = new Map<string, THREE.MeshStandardMaterial>();
function wallMaterial(style: StyleName, len: number, height: number): THREE.MeshStandardMaterial {
  const key = `${style}-${len.toFixed(1)}-${height.toFixed(1)}`;
  let m = wallMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: wallpaperTexture(style, len, height), roughness: 0.85 });
    wallMatCache.set(key, m);
  }
  return m;
}

const trimMats = new Map<StyleName, THREE.MeshStandardMaterial>();
function trimMat(style: StyleName) {
  let m = trimMats.get(style);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: WALL_STYLES[style].trim, roughness: 0.6 });
    trimMats.set(style, m);
  }
  return m;
}

interface BoxSpec {
  axis: "x" | "z";
  c: number;
  a: number;
  b: number;
  y0: number;
  y1: number;
}

function WallBox({ spec, pos, neg }: { spec: BoxSpec; pos: StyleName; neg: StyleName }) {
  const { axis, c, a, b, y0, y1 } = spec;
  const len = b - a;
  const h = y1 - y0;
  const materials = useMemo(() => {
    const p = wallMaterial(pos, len, h);
    const n = wallMaterial(neg, len, h);
    const t = mats.ivory;
    return axis === "x" ? [t, t, t, t, p, n] : [p, n, t, t, t, t];
  }, [axis, pos, neg, len, h]);
  const position: [number, number, number] = axis === "x" ? [(a + b) / 2, (y0 + y1) / 2, c] : [c, (y0 + y1) / 2, (a + b) / 2];
  const size: [number, number, number] = axis === "x" ? [len, h, WALL_T] : [WALL_T, h, len];
  return <mesh position={position} scale={size} geometry={shared.geo.box} material={materials} />;
}

/** Wainscot, chair-rail and baseboard for one wall segment (both faces). */
function SegmentTrim({ axis, c, a, b, pos, neg }: { axis: "x" | "z"; c: number; a: number; b: number; pos: StyleName; neg: StyleName }) {
  const len = b - a;
  const mid = (a + b) / 2;
  const at = (y: number): [number, number, number] => (axis === "x" ? [mid, y, c] : [c, y, mid]);
  const sz = (h: number, t: number): [number, number, number] => (axis === "x" ? [len, h, t] : [t, h, len]);
  const g = shared.geo.box;
  return (
    <group>
      <mesh geometry={g} material={trimMat(pos)} position={at(0.52)} scale={sz(1.04, WALL_T + 0.04)} />
      <mesh geometry={g} material={mats.gold} position={at(1.06)} scale={sz(0.05, WALL_T + 0.08)} />
      <mesh geometry={g} material={mats.ivory} position={at(0.08)} scale={sz(0.16, WALL_T + 0.08)} />
      {/* subtle panel mouldings (thin gold insets) on the wainscot */}
      {Array.from({ length: Math.max(0, Math.floor(len / 1.6)) }, (_, i) => {
        const o = a + ((i + 0.5) * len) / Math.floor(len / 1.6);
        const w = Math.min(1.2, len / Math.floor(len / 1.6) - 0.3);
        const posn = (side: 1 | -1): [number, number, number] => (axis === "x" ? [o, 0.58, c + side * (HT + 0.022)] : [c + side * (HT + 0.022), 0.58, o]);
        const size: [number, number, number] = axis === "x" ? [w, 0.62, 0.012] : [0.012, 0.62, w];
        return (
          <group key={i}>
            <mesh geometry={g} material={mats.gold} position={posn(1)} scale={size} />
            <mesh geometry={g} material={mats.gold} position={posn(-1)} scale={size} />
          </group>
        );
      })}
      {void neg}
    </group>
  );
}

function Crown({ wall }: { wall: Wall }) {
  const len = wall.to - wall.from;
  const mid = (wall.from + wall.to) / 2;
  const pos: [number, number, number] = wall.axis === "x" ? [mid, WALL_HEIGHT - 0.1, wall.c] : [wall.c, WALL_HEIGHT - 0.1, mid];
  const size: [number, number, number] = wall.axis === "x" ? [len, 0.2, WALL_T + 0.12] : [WALL_T + 0.12, 0.2, len];
  const pos2: [number, number, number] = [pos[0], WALL_HEIGHT - 0.24, pos[2]];
  const size2: [number, number, number] = wall.axis === "x" ? [len, 0.06, WALL_T + 0.16] : [WALL_T + 0.16, 0.06, len];
  return (
    <group>
      <mesh geometry={shared.geo.box} material={mats.ivory} position={pos} scale={size} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={pos2} scale={size2} />
    </group>
  );
}

function DoorFrame({ wall, at, width, height }: { wall: Wall; at: number; width: number; height: number }) {
  // Inset the jambs/header 2 cm inside the wall opening so they cleanly cover
  // the coplanar WallBox and SegmentTrim end-caps (preventing Z-fighting).
  const inset = 0.02;
  const trim = 0.14;
  const post = trim + inset;
  const postH = height - inset;
  const t = WALL_T + 0.14;
  const g = shared.geo.box;
  const place = (along: number, y: number): [number, number, number] => (wall.axis === "x" ? [along, y, wall.c] : [wall.c, y, along]);
  const size = (alongSize: number, h: number): [number, number, number] => (wall.axis === "x" ? [alongSize, h, t] : [t, h, alongSize]);
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={g} material={mats.gold} position={place(at + s * (width / 2 - inset + post / 2), postH / 2)} scale={size(post, postH)} />
      ))}
      <mesh geometry={g} material={mats.gold} position={place(at, height - inset + post / 2)} scale={size(width + trim * 2, post)} />
    </group>
  );
}

function DoorPlaque({ wall, at, side, text }: { wall: Wall; at: number; side: 1 | -1; text: string }) {
  const off = (HT + 0.035) * side;
  const position: [number, number, number] = wall.axis === "x" ? [at, 3.65, wall.c + off] : [wall.c + off, 3.65, at];
  const rotY = wall.axis === "x" ? (side === 1 ? 0 : Math.PI) : side === 1 ? Math.PI / 2 : -Math.PI / 2;
  return (
    <TextPlane
      width={3.0}
      height={0.6}
      position={position}
      rotation={[0, rotY, 0]}
      resolution={768}
      bg={{ fill: "#fff6f0", border: "#d9b36a", radius: 0.3 }}
      lines={[{ text: text, y: 0.52, size: 0.4, family: "serif", color: "#8a4a6e", weight: "700" }]}
    />
  );
}

export function Walls() {
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    setOccluders(group.current);
    return () => setOccluders(null);
  }, []);

  return (
    <group>
      <group ref={group}>
        {WALLS.map((wall) => (
          <group key={wall.id}>
            {wallSegments(wall).map((seg, i) => (
              <WallBox key={i} spec={{ axis: wall.axis, c: wall.c, a: seg.a, b: seg.b, y0: 0, y1: WALL_HEIGHT }} pos={wall.pos} neg={wall.neg} />
            ))}
            {wall.doors.map((d, i) => (
              <WallBox
                key={`l${i}`}
                spec={{ axis: wall.axis, c: wall.c, a: d.at - d.width / 2, b: d.at + d.width / 2, y0: d.height, y1: WALL_HEIGHT }}
                pos={wall.pos}
                neg={wall.neg}
              />
            ))}
          </group>
        ))}
      </group>

      {WALLS.map((wall) => (
        <group key={`t-${wall.id}`}>
          {wallSegments(wall).map((seg, i) => (
            <SegmentTrim key={i} axis={wall.axis} c={wall.c} a={seg.a} b={seg.b} pos={wall.pos} neg={wall.neg} />
          ))}
          <Crown wall={wall} />
          {wall.doors.map((d, i) => (
            <group key={`d${i}`}>
              <DoorFrame wall={wall} at={d.at} width={d.width} height={d.height} />
              {d.labelPos && !(wall.id === "A/B") && <DoorPlaque wall={wall} at={d.at} side={1} text={d.labelPos} />}
              {d.labelNeg && <DoorPlaque wall={wall} at={d.at} side={-1} text={d.labelNeg} />}
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

export function FloorsAndCeilings() {
  const items = useMemo(
    () =>
      ROOMS.map((r) => {
        const w = r.maxX - r.minX;
        const d = r.maxZ - r.minZ;
        return { r, w, d, tex: floorTexture(r.floor, w, d) };
      }),
    []
  );
  return (
    <group>
      {items.map(({ r, w, d, tex }) => (
        <group key={r.id}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2]}>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial
              map={tex}
              roughness={r.floor === "carpet" ? 0.95 : r.id === "surprise" || r.id === "surprise-room" ? 0.26 : 0.38}
              metalness={r.floor === "carpet" ? 0 : r.id === "surprise" || r.id === "surprise-room" ? 0.09 : 0.08}
            />
          </mesh>
          {r.id === "gallery" ? (
            <MemoryGalleryCeiling />
          ) : r.id === "celebration" ? (
            <CelebrationRoomCeiling />
          ) : r.id === "surprise" ? (
            <FavoriteGalleryCeiling />
          ) : r.id === "surprise-room" ? (
            <SurpriseRoomCeiling />
          ) : (
            <>
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[(r.minX + r.maxX) / 2, WALL_HEIGHT, (r.minZ + r.maxZ) / 2]}>
                <planeGeometry args={[w, d]} />
                <meshStandardMaterial color="#fff4f6" roughness={0.9} emissive="#ffe8f0" emissiveIntensity={0.25} />
              </mesh>
              {/* ceiling coffer frame */}
              <mesh position={[(r.minX + r.maxX) / 2, WALL_HEIGHT - 0.02, (r.minZ + r.maxZ) / 2]} rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[Math.min(w, d) * 0.2, Math.min(w, d) * 0.2 + 0.08, 48]} />
                <meshStandardMaterial color="#e9c677" emissive="#5a4012" emissiveIntensity={0.4} metalness={0.4} roughness={0.4} side={THREE.DoubleSide} />
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}
