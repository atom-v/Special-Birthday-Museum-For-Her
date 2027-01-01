import { Component, Suspense, useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { EYE_HEIGHT, LAYOUT } from "../config/museumConfig.ts";
import { FirstPersonController } from "./FirstPersonController.tsx";
import { MuseumEnvironment } from "./MuseumEnvironment.tsx";
import { getState, setState, useGame } from "./store.ts";

/** Marks the scene as ready after a few frames have actually been rendered. */
function SceneReady() {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current < 4 && ++frames.current === 4) setState({ sceneReady: true });
  });
  return null;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  componentDidCatch(e: unknown) {
    console.error("[museum] 3D scene crashed", e);
    setState({ fatalError: e instanceof Error ? e.message : String(e) });
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

export function GameScene() {
  const quality = useGame((s) => s.settings.quality);
  const assetsReady = useGame((s) => s.assetsReady);
  const overlay = useGame((s) => s.overlay);
  const showSettings = useGame((s) => s.showSettings);
  const paused = useGame((s) => s.paused);
  const started = useGame((s) => s.started);
  const dpr: [number, number] =
    quality === "low" ? [1, 1] : quality === "medium" ? [1, 1.5] : [1, 2];
  const pauseRender = overlay === "video" || overlay === "photo" || showSettings || (started && paused);

  useEffect(() => () => setState({ sceneReady: false, assetsReady: false }), []);

  return (
    <div className="absolute inset-0" style={{ touchAction: "none" }}>
      <SceneErrorBoundary>
        <Canvas
          key={quality === "low" ? "aa-off" : "aa-on"}
          frameloop={pauseRender ? "demand" : "always"}
          dpr={dpr}
          gl={{ antialias: quality !== "low", powerPreference: "high-performance", stencil: false }}
          camera={{ fov: 70, near: 0.05, far: 140, position: [LAYOUT.spawn.x, EYE_HEIGHT, LAYOUT.spawn.z] }}
          onCreated={({ gl, scene }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            scene.background = new THREE.Color("#f6e9f2");
          }}
        >
          <FirstPersonController />
          <SceneReady />
          <Suspense fallback={null}>{assetsReady && !getState().fatalError ? <MuseumEnvironment /> : null}</Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
