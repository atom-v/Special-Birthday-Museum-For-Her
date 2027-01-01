import { useMemo } from "react";
import { messageConfig } from "../config/messageConfig.ts";
import { closeOverlay, returnToGallery } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function FinalMessage() {
  const overlay = useGame((s) => s.overlay);
  const open = overlay === "final";
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 260 });
  const hearts = useMemo(
    () => Array.from({ length: 16 }, (_, i) => ({ left: (i * 61) % 100, size: 16 + ((i * 11) % 24), delay: (i * 0.9) % 6, dur: 7 + ((i * 5) % 6), c: ["#ff8fb7", "#ffb3d1", "#c9aeff", "#ffd1a8"][i % 4] })),
    []
  );
  if (!mounted) return null;
  return (
    <div
      className={`absolute inset-0 z-[52] flex items-center justify-center overflow-hidden bg-[#3d1c33]/70 p-4 backdrop-blur-md ${backdropTransitionClass(
        visible,
        "duration-300"
      )}`}
      onClick={() => open && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label="Special message"
    >
      {hearts.map((h, i) => (
        <span key={i} aria-hidden className="pointer-events-none absolute bottom-0" style={{ left: `${h.left}%`, fontSize: h.size, color: h.c, opacity: 0, animation: `floatUp ${h.dur}s linear ${h.delay}s infinite` }}>
          ♥
        </span>
      ))}
      <div
        className={`glass relative w-full max-w-xl rounded-[2rem] px-6 py-9 text-center sm:px-10 ${panelTransitionClass(visible, {
          durationClass: "duration-300",
        })}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-4xl">💖</div>
        <h2 className="shimmer-text mt-2 font-script text-5xl leading-tight sm:text-6xl">{messageConfig.finalTitle}</h2>
        <div className="mx-auto my-5 h-px w-40 bg-gradient-to-r from-transparent via-[#d9b36a] to-transparent" />
        <p className="font-serif-display text-xl leading-relaxed text-[#6a3a5c] italic sm:text-2xl">{messageConfig.finalMessage}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button className="btn-primary cursor-pointer px-7 py-3 text-xs" onClick={() => closeOverlay()}>
            KEEP EXPLORING
          </button>
          <button className="btn-soft cursor-pointer px-6 py-3 text-xs" onClick={returnToGallery}>
            Return to the Gallery
          </button>
        </div>
        <p className="mt-4 text-[11px] text-[#b090a8]">Esc to close</p>
      </div>
    </div>
  );
}
