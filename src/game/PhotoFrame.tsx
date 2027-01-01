/** One interactive, softly glowing photo frame. */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { messageConfig } from "../config/messageConfig.ts";
import type { FrameStyle, PhotoConfig } from "../config/photoConfig.ts";
import { openPhoto } from "./actions.ts";
import { registerInteractable } from "./InteractionManager.tsx";
import { getPhotoTexture } from "./photoAssets.ts";
import { mats, shared } from "./props.tsx";
import { getState } from "./store.ts";
import { haloTexture } from "./textures.ts";

export const FRAME_STYLE: Record<FrameStyle, { border: string; bw: number; metal: boolean }> = {
  gold: { border: "#e6c27a", bw: 0.1, metal: true },
  rose: { border: "#eaa4bf", bw: 0.12, metal: false },
  lavender: { border: "#bba6e8", bw: 0.11, metal: false },
  ivory: { border: "#fff3e3", bw: 0.1, metal: false },
};

const frameMats = new Map<FrameStyle, THREE.MeshStandardMaterial>();
export function frameMaterial(style: FrameStyle) {
  let m = frameMats.get(style);
  if (!m) {
    const s = FRAME_STYLE[style];
    m = new THREE.MeshStandardMaterial({
      color: s.border,
      metalness: s.metal ? 0.45 : 0.1,
      roughness: s.metal ? 0.32 : 0.5,
      emissive: s.metal ? "#5a4012" : s.border,
      emissiveIntensity: s.metal ? 0.4 : 0.18,
    });
    frameMats.set(style, m);
  }
  return m;
}

const frameGeos = new Map<string, THREE.ExtrudeGeometry>();
export function frameGeometry(w: number, h: number, bw: number) {
  const key = `${w}x${h}x${bw}`;
  let g = frameGeos.get(key);
  if (!g) {
    const ow = w / 2 + bw;
    const oh = h / 2 + bw;
    const shape = new THREE.Shape();
    shape.moveTo(-ow, -oh);
    shape.lineTo(ow, -oh);
    shape.lineTo(ow, oh);
    shape.lineTo(-ow, oh);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w / 2, -h / 2);
    hole.lineTo(-w / 2, h / 2);
    hole.lineTo(w / 2, h / 2);
    hole.lineTo(w / 2, -h / 2);
    hole.closePath();
    shape.holes.push(hole);
    g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 1 });
    frameGeos.set(key, g);
  }
  return g;
}

export interface WallPhotoFrameProps {
  id: string;
  texture: THREE.Texture;
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];
  scale?: number;
  style: FrameStyle;
  prompt: string;
  maxDistance?: number;
  onActivate: () => void;
}

/** Standard museum wall frame (halo, beveled molding, picture light, and proximity trigger). */
export function WallPhotoFrame({
  id,
  texture,
  position,
  rotation,
  size,
  scale = 1,
  style,
  prompt,
  maxDistance = 3.8,
  onActivate,
}: WallPhotoFrameProps) {
  const [w, h] = size;
  const { bw } = FRAME_STYLE[style];
  const hit = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const haloMesh = useRef<THREE.Mesh>(null);
  const photoMat = useRef<THREE.MeshBasicMaterial>(null);
  const glow = useRef(0);
  const onActivateRef = useRef(onActivate);
  onActivateRef.current = onActivate;

  const geom = useMemo(() => frameGeometry(w, h, bw), [w, h, bw]);

  useEffect(() => {
    if (!hit.current) return;
    return registerInteractable({
      id,
      object: hit.current,
      prompt,
      maxDistance,
      facing: true,
      onActivate: () => onActivateRef.current(),
    });
  }, [id, prompt, maxDistance]);

  useFrame(({ clock }) => {
    const focused = getState().focus?.id === id;
    if (!focused && glow.current === 0) return;
    glow.current += ((focused ? 1 : 0) - glow.current) * 0.14;
    if (!focused && glow.current < 0.001) glow.current = 0;
    const g = glow.current;
    if (halo.current) halo.current.opacity = 0.3 + g * 0.55 + Math.sin(clock.elapsedTime * 4) * 0.07 * g;
    if (haloMesh.current) haloMesh.current.scale.setScalar(1 + g * 0.08);
    if (photoMat.current) photoMat.current.color.setScalar(0.93 + g * 0.07);
  });

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, 1]}>
      {/* soft halo behind the frame */}
      <mesh ref={haloMesh} position={[0, 0, 0.006]}>
        <planeGeometry args={[w + bw * 2 + 0.95, h + bw * 2 + 0.95]} />
        <meshBasicMaterial ref={halo} map={haloTexture()} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* photograph */}
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[w + 0.03, h + 0.03]} />
        <meshBasicMaterial ref={photoMat} map={texture} toneMapped={false} />
      </mesh>
      {/* frame border */}
      <mesh geometry={geom} material={frameMaterial(style)} position={[0, 0, 0.012]} />
      {/* brass picture light */}
      <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, h / 2 + bw + 0.15, 0.17]} rotation={[0, 0, Math.PI / 2]} scale={[0.025, Math.min(0.9, w * 0.5), 0.025]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, h / 2 + bw + 0.1, 0.09]} scale={[0.02, 0.1, 0.16]} />
      <mesh geometry={shared.geo.box} material={mats.glowWarm} position={[0, h / 2 + bw + 0.125, 0.19]} scale={[Math.min(0.8, w * 0.45), 0.012, 0.03]} />
      {/* invisible interaction target */}
      <mesh ref={hit} visible={false} position={[0, 0, 0.05]}>
        <boxGeometry args={[w + bw * 2 + 0.1, h + bw * 2 + 0.1, 0.1]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function PhotoFrame({ photo, index }: { photo: PhotoConfig; index: number }) {
  const tex = useMemo(() => getPhotoTexture(photo), [photo]);
  return (
    <WallPhotoFrame
      id={photo.id}
      texture={tex}
      position={photo.position}
      rotation={photo.rotation}
      size={photo.size}
      scale={photo.scale ?? 1}
      style={photo.style}
      prompt={messageConfig.prompts.photo}
      maxDistance={3.8}
      onActivate={() => openPhoto(index)}
    />
  );
}
