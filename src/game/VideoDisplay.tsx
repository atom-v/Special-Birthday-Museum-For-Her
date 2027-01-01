/** Large free-standing video screen beside the cake. The video itself plays in an overlay (VideoViewer). */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { messageConfig } from "../config/messageConfig.ts";
import { LAYOUT } from "../config/museumConfig.ts";
import { openVideo } from "./actions.ts";
import { registerInteractable } from "./InteractionManager.tsx";
import { BlobShadow, mats, shared } from "./props.tsx";
import { getState } from "./store.ts";

function makeScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 576;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 1024, 576);
  grad.addColorStop(0, "#ffd0e2");
  grad.addColorStop(1, "#d9c6f7");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 576);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(255,255,255,${0.12 + (i % 3) * 0.06})`;
    g.beginPath();
    g.arc((i * 173) % 1024, (i * 97) % 576, 30 + ((i * 29) % 70), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.beginPath();
  g.arc(512, 250, 92, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#d9588f";
  g.beginPath();
  g.moveTo(488, 205);
  g.lineTo(488, 295);
  g.lineTo(568, 250);
  g.closePath();
  g.fill();
  g.textAlign = "center";
  g.fillStyle = "#8a3d68";
  g.font = "400 84px 'Great Vibes','Brush Script MT',cursive";
  g.fillText("Showcase Video", 512, 435);
  g.font = "600 34px 'Cormorant Garamond',Georgia,serif";
  g.fillText("press E to watch the highlight reel", 512, 490);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function VideoStandMeshes({
  hit,
  screen,
  tex,
}: {
  hit: RefObject<THREE.Mesh | null>;
  screen: RefObject<THREE.MeshBasicMaterial | null>;
  tex: THREE.CanvasTexture;
}) {
  return (
    <>
      {/* plinth */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.14, 0]} scale={[2.4, 0.28, 0.8]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.29, 0]} scale={[2.46, 0.04, 0.86]} />
      {/* posts */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={shared.geo.cylLow} material={mats.gold} position={[s * 1.0, 0.7, -0.05]} scale={[0.05, 0.85, 0.05]} />
      ))}
      {/* frame */}
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.78, 0]} scale={[2.95, 1.78, 0.14]} />
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 1.78, 0.04]} scale={[2.75, 1.58, 0.1]} />
      <mesh position={[0, 1.78, 0.095]}>
        <planeGeometry args={[2.6, 1.46]} />
        <meshBasicMaterial ref={screen} map={tex} toneMapped={false} />
      </mesh>
      {/* decorative bows */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={shared.geo.sphere} position={[s * 1.4, 2.7, 0.08]} scale={[0.12, 0.09, 0.07]} material={mats.blush} />
      ))}
      <BlobShadow position={[0, 0]} radius={1.7} />
      <mesh ref={hit} visible={false} position={[0, 1.6, 0.1]}>
        <boxGeometry args={[3.1, 2.4, 0.3]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function useVideoFocus(id: string, screen: RefObject<THREE.MeshBasicMaterial | null>) {
  const k = useRef(0);
  useFrame(() => {
    const f = getState().focus?.id === id;
    k.current += ((f ? 1 : 0) - k.current) * 0.14;
    if (screen.current) screen.current.color.setScalar(0.92 + k.current * 0.08);
  });
}

export function VideoDisplay() {
  const hit = useRef<THREE.Mesh>(null);
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(makeScreenTexture, []);
  useEffect(() => () => tex.dispose(), [tex]);

  useEffect(() => {
    if (!hit.current) return;
    return registerInteractable({
      id: "video",
      object: hit.current,
      prompt: messageConfig.prompts.video,
      maxDistance: 4.8,
      facing: true,
      onActivate: openVideo,
    });
  }, []);

  useVideoFocus("video", screen);

  return (
    <group position={[LAYOUT.video.x, 0, LAYOUT.video.z]} rotation={[0, LAYOUT.video.rotY, 0]}>
      <VideoStandMeshes hit={hit} screen={screen} tex={tex} />
    </group>
  );
}

export function SurpriseVideoDisplay() {
  const hit = useRef<THREE.Mesh>(null);
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(makeScreenTexture, []);
  useEffect(() => () => tex.dispose(), [tex]);

  useEffect(() => {
    if (!hit.current) return;
    return registerInteractable({
      id: "surprise-video",
      object: hit.current,
      prompt: messageConfig.prompts.video,
      maxDistance: 4.8,
      facing: true,
      onActivate: openVideo,
    });
  }, []);

  useVideoFocus("surprise-video", screen);

  return (
    <group position={[LAYOUT.surpriseVideo.x, 0, LAYOUT.surpriseVideo.z]} rotation={[0, LAYOUT.surpriseVideo.rotY, 0]}>
      <VideoStandMeshes hit={hit} screen={screen} tex={tex} />
    </group>
  );
}
