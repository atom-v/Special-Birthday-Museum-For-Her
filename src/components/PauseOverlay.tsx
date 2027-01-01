import { messageConfig } from "../config/messageConfig.ts";
import { openSettings, requestLock } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function ControlsGuide({ touch }: { touch: boolean }) {
  const rows = touch
    ? [
        ["Left stick", "Walk"],
        ["Drag the screen", "Look around"],
        ["Action button", "Interact"],
        ["Run button", "Move faster"],
      ]
    : [
        ["W A S D / Arrows", "Walk"],
        ["Mouse", "Look around"],
        ["E", "Interact"],
        ["Shift", "Run"],
        ["M", "Mute / unmute"],
        ["Esc", "Pause & release mouse"],
      ];
  return (
    <div className="mx-auto mt-5 grid max-w-sm grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-left text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <span className="rounded-md border border-[#d9b36a]/60 bg-white/80 px-2 py-0.5 text-center text-xs font-semibold text-[#8a3d68]">{k}</span>
          <span className="self-center text-[#7a5a72]">{v}</span>
        </div>
      ))}
    </div>
  );
}

/** Shown before the first click, when paused, or whenever the mouse is not captured. */
export function PauseOverlay() {
  const phase = useGame((s) => s.phase);
  const overlay = useGame((s) => s.overlay);
  const showSettings = useGame((s) => s.showSettings);
  const paused = useGame((s) => s.paused);
  const started = useGame((s) => s.started);
  const locked = useGame((s) => s.locked);
  const dragMode = useGame((s) => s.dragMode);
  const isTouch = useGame((s) => s.isTouch);
  const notice = useGame((s) => s.lockNotice);

  const needsLock = !isTouch && !locked && !dragMode;
  const show = phase === "playing" && overlay === "none" && !showSettings && (!started || paused || needsLock);
  const { mounted, visible } = useAnimatedPresence(show, { exitMs: 220 });
  if (!mounted) return null;

  const title = !started ? (isTouch ? "Tap anywhere to begin" : "Click anywhere in the museum to look around.") : paused ? "Paused" : "Click anywhere to continue exploring";

  return (
    <div
      className={`absolute inset-0 z-30 flex cursor-pointer items-center justify-center bg-[#5a2a4a]/25 px-4 backdrop-blur-[3px] ${backdropTransitionClass(
        visible,
        "duration-200"
      )}`}
      onClick={() => visible && requestLock()}
      role="dialog"
      aria-label="Pause"
    >
      <div className={`glass max-w-md rounded-3xl p-7 text-center ${panelTransitionClass(visible, { durationClass: "duration-250" })}`}>
        <div className="font-script text-4xl text-[#a34d7c] sm:text-5xl">{paused ? "Paused" : messageConfig.museumTitle}</div>
        <p className="mt-3 font-serif-display text-xl font-semibold text-[#6a3a5c] sm:text-2xl">{title}</p>
        {notice && <p className="mt-3 rounded-lg bg-[#fff0d6] px-3 py-2 text-sm text-[#8a5a2a]">{notice}</p>}
        <ControlsGuide touch={isTouch} />
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button className="btn-primary cursor-pointer px-7 py-3 text-xs" onClick={() => requestLock()}>
            {paused ? "RESUME" : started ? "CONTINUE" : isTouch ? "START" : "CLICK TO LOOK AROUND"}
          </button>
          <button
            className="btn-soft cursor-pointer px-5 py-3 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              openSettings();
            }}
          >
            Settings
          </button>
        </div>
      </div>
    </div>
  );
}
