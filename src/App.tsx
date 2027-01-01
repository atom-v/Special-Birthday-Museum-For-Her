import { useEffect, useMemo } from "react";
import { audio } from "./audio/AudioManager.ts";
import { BirthdayLetterModal } from "./components/BirthdayLetterModal.tsx";
import { CelebrationOverlay } from "./components/CelebrationOverlay.tsx";
import { ErrorScreen } from "./components/ErrorScreen.tsx";
import { FavoriteModal } from "./components/FavoriteModal.tsx";
import { FinalMessage } from "./components/FinalMessage.tsx";
import { GameHUD } from "./components/GameHUD.tsx";
import { GiftMessageModal } from "./components/GiftMessageModal.tsx";
import { LoadingScreen } from "./components/LoadingScreen.tsx";
import { MusicPlayerModal } from "./components/MusicPlayerModal.tsx";
import { OrientationGuard } from "./components/OrientationGuard.tsx";
import { PasswordScreen } from "./components/PasswordScreen.tsx";
import { PauseOverlay } from "./components/PauseOverlay.tsx";
import { PhotoViewer } from "./components/PhotoViewer.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { TouchControls } from "./components/TouchControls.tsx";
import { TransitionVeil } from "./components/TransitionVeil.tsx";
import { VideoViewer } from "./components/VideoViewer.tsx";
import { WelcomeScreen } from "./components/WelcomeScreen.tsx";
import { GameScene } from "./game/GameScene.tsx";
import { player, teleportPlayer } from "./game/player.ts";
import { getState, setState, useGame } from "./game/store.ts";
import { useKeyboard } from "./game/useKeyboard.ts";

function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

export default function App() {
  const phase = useGame((s) => s.phase);
  const fatal = useGame((s) => s.fatalError);
  const volume = useGame((s) => s.settings.volume);
  const muted = useGame((s) => s.settings.muted);
  const webgl = useMemo(detectWebGL, []);

  useKeyboard();

  // Test/debug hook — only active when the URL contains ?debug
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as Record<string, unknown>).__museum = { getState, setState, player, teleportPlayer };
    }
  }, []);

  useEffect(() => audio.setVolume(volume), [volume]);
  useEffect(() => audio.setMuted(muted), [muted]);

  // Subtle desktop hover click on enabled UI buttons (never interrupts music; mouse only)
  useEffect(() => {
    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.("button:not(:disabled)") as HTMLElement | null;
      if (!btn) return;
      const from = e.relatedTarget as Node | null;
      if (from && btn.contains(from)) return;
      audio.playSfx("uiHover");
    };
    document.addEventListener("pointerover", onPointerOver, { passive: true });
    return () => document.removeEventListener("pointerover", onPointerOver);
  }, []);

  // Prevent iOS Safari pinch-to-zoom gestures from scaling the game viewport.
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", prevent, { passive: false });
    document.addEventListener("gesturechange", prevent, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", prevent);
      document.removeEventListener("gesturechange", prevent);
    };
  }, []);

  if (!webgl) {
    return <ErrorScreen title="WebGL isn't available" detail="This museum needs WebGL to render in 3D. Please try a recent version of Chrome, Edge, Firefox or Safari, and make sure hardware acceleration is enabled." />;
  }

  return (
    <div className="fixed inset-0 h-[100dvh] w-full touch-none overflow-hidden bg-[#f6e9f2] select-none">
      {phase !== "welcome" && <GameScene />}

      {phase === "playing" && (
        <>
          <GameHUD />
          <CelebrationOverlay />
          <TouchControls />
          <PauseOverlay />
          <PhotoViewer />
          <VideoViewer />
          <FinalMessage />
          <FavoriteModal />
          <MusicPlayerModal />
          <BirthdayLetterModal />
          <GiftMessageModal />
          <SettingsPanel />
        </>
      )}

      {phase !== "welcome" && <TransitionVeil />}
      <PasswordScreen />
      <WelcomeScreen />
      <LoadingScreen />
      <OrientationGuard />
      {fatal && <ErrorScreen title="The museum couldn't open" detail={`A 3D error occurred: ${fatal}`} />}
    </div>
  );
}
