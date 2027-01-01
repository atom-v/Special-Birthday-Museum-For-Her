import { useEffect, useState } from "react";
import { audio } from "../audio/AudioManager.ts";
import { ROOMS } from "../config/museumConfig.ts";
import { canUseFullscreen, isAppFullscreen, openSettings, pauseGame, toggleAppFullscreen } from "../game/actions.ts";
import { updateSettings, useGame } from "../game/store.ts";
import { InteractionPrompt } from "./InteractionPrompt.tsx";

export function GameHUD() {
  const overlay = useGame((s) => s.overlay);
  const showSettings = useGame((s) => s.showSettings);
  const roomId = useGame((s) => s.roomId);
  const isTouch = useGame((s) => s.isTouch);
  const locked = useGame((s) => s.locked);
  const muted = useGame((s) => s.settings.muted);
  const volume = useGame((s) => s.settings.volume);
  const focusId = useGame((s) => s.focus?.id ?? null);
  const focused = focusId !== null;
  const [fullscreen, setFullscreen] = useState(isAppFullscreen);

  useEffect(() => {
    const sync = () => setFullscreen(isAppFullscreen());
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  const hudVisible = overlay === "none" && !showSettings;
  const room = ROOMS.find((r) => r.id === roomId);
  const showMobileFs = isTouch && canUseFullscreen();

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-40 select-none transition-opacity duration-250 ease-out ${
        hudVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* crosshair stays at true screen center (hidden when looking at the cake so it never obscures the name plaque) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className={`rounded-full transition-all duration-200 ease-out ${
            focusId === "cake"
              ? "h-3 w-3 opacity-0"
              : focused
                ? "h-3 w-3 bg-[#ff6fa5] shadow-[0_0_14px_#ff6fa5]"
                : "h-1.5 w-1.5 bg-white/90 shadow-[0_0_6px_rgba(120,40,90,0.7)]"
          }`}
        />
      </div>

      <div
        className="relative h-full w-full"
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingRight: "env(safe-area-inset-right)",
          paddingBottom: "env(safe-area-inset-bottom)",
          paddingLeft: "env(safe-area-inset-left)",
        }}
      >
        <InteractionPrompt />

        {/* room name */}
        <div
          className="glass absolute rounded-full px-4 py-1.5 text-xs font-semibold tracking-wider text-[#8a3d68] sm:text-sm"
          style={{ top: "max(0.75rem, env(safe-area-inset-top))", left: "max(0.75rem, env(safe-area-inset-left))" }}
        >
          <span key={roomId} className="anim-room-title inline-block">
            ✦ {room?.name}
          </span>
        </div>

        {/* audio + menu */}
        <div
          className={`${hudVisible ? "pointer-events-auto" : "pointer-events-none"} absolute flex items-center gap-2`}
          style={{ top: "max(0.75rem, env(safe-area-inset-top))", right: "max(0.75rem, env(safe-area-inset-right))" }}
        >
          <div className="glass flex items-center gap-2 rounded-full py-1.5 pr-3 pl-2">
            <button
              aria-label={muted ? "Unmute" : "Mute"}
              title="Mute / unmute (M)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-lg transition-all duration-150 hover:bg-white/70 active:scale-90"
              onClick={() => {
                if (muted) audio.setMuted(false);
                audio.playSfx("uiClick");
                updateSettings({ muted: !muted });
              }}
            >
              <span className={muted || volume === 0 ? "text-[#b8a0b0] line-through" : "text-[#d9588f]"}>♪</span>
            </button>
            <input
              aria-label="Volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => updateSettings({ volume: Number(e.target.value), muted: false })}
              className="hidden w-24 cursor-pointer sm:block"
            />
          </div>
          {showMobileFs && (
            <button
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="glass flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-base text-[#8a3d68] transition-transform duration-150 hover:scale-105 active:scale-95"
              onClick={toggleAppFullscreen}
            >
              {fullscreen ? "✕" : "⛶"}
            </button>
          )}
          <button
            aria-label="Settings"
            title="Settings"
            className="glass flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-lg text-[#8a3d68] transition-transform duration-150 hover:scale-105 active:scale-95"
            onClick={openSettings}
          >
            ⚙
          </button>
          {isTouch && (
            <button
              aria-label="Pause"
              className="glass flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-lg text-[#8a3d68] transition-transform duration-150 hover:scale-105 active:scale-95"
              onClick={pauseGame}
            >
              ❚❚
            </button>
          )}
        </div>

        {/* key hints */}
        {!isTouch && locked && (
          <div className="anim-fade absolute bottom-3 left-3 rounded-full bg-white/55 px-4 py-1.5 text-[11px] tracking-wide text-[#7a4a68] backdrop-blur sm:bottom-4 sm:left-4">
            WASD move · Mouse look · E interact · Shift run · Esc menu
          </div>
        )}
      </div>
    </div>
  );
}
