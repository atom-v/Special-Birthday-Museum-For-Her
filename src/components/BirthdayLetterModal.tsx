import { useMemo, useRef } from "react";
import { messageConfig } from "../config/messageConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function BirthdayLetterModal() {
  const overlay = useGame((s) => s.overlay);
  const open = overlay === "letter";
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 240 });
  const mountedAt = useRef(0);

  if (open && mountedAt.current === 0) {
    mountedAt.current = performance.now();
  } else if (!open) {
    mountedAt.current = 0;
  }

  const sparkles = useMemo(
    () => [
      { top: "5%", left: "4%", delay: "0s" },
      { top: "7%", right: "11%", delay: "0.7s" },
      { bottom: "6%", left: "6%", delay: "1.1s" },
      { bottom: "6%", right: "5%", delay: "0.4s" },
    ],
    []
  );

  if (!mounted) return null;

  const letter = messageConfig.birthdayLetter;

  return (
    <div
      className={`fixed inset-0 z-[52] flex items-center justify-center bg-[#321628]/62 p-3 backdrop-blur-md sm:p-5 ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      style={{
        paddingTop: "max(0.75rem, env(safe-area-inset-top))",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
      }}
      onClick={() => {
        if (!open) return;
        if (performance.now() - mountedAt.current < 320) return;
        closeOverlay();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-letter-title"
    >
      <div
        className={`relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[#cfa75d]/80 bg-gradient-to-b from-[#fffcf5] via-[#fdf4ea] to-[#faebf2] text-[#451d25] shadow-[0_24px_65px_rgba(32,12,20,0.45)] ${panelTransitionClass(
          visible,
          { durationClass: "duration-250" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle inset double metallic-gold stationery trim */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-2.5 rounded-[1.3rem] border border-[#cfa75d]/35" />

        {/* Delicate corner sparkle flourishes */}
        {sparkles.map((sp, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="photo-sparkle pointer-events-none absolute text-xs text-[#cfa75d]"
            style={{ top: sp.top, bottom: sp.bottom, left: sp.left, right: sp.right, animationDelay: sp.delay }}
          >
            ✦
          </span>
        ))}

        {/* Stationery Header Bar + Sticky Accessible Close Button */}
        <div className="relative flex shrink-0 items-center justify-between border-b border-[#cfa75d]/30 px-5 pt-4 pb-3 sm:px-8 sm:pt-5 sm:pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5 pr-8">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#cfa75d]/65 bg-gradient-to-br from-[#f8c6da] via-[#e8a7c0] to-[#d9b36a] text-xs text-[#6d2342] shadow-xs"
            >
              ♥
            </span>
            <p
              id="birthday-letter-title"
              className="truncate text-[11px] font-semibold tracking-[0.22em] text-[#8d5c2a] uppercase sm:text-xs"
            >
              {letter.eyebrow}
            </p>
          </div>

          <button
            type="button"
            onClick={() => open && closeOverlay()}
            aria-label="Close birthday letter"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/65 bg-[#fffaf4] text-sm font-semibold text-[#5a202c] shadow-xs transition hover:border-[#c9a45c] hover:bg-white active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Parchment Stationery Body */}
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 py-5 sm:px-10 sm:py-6">
          <div className="mx-auto max-w-xl space-y-4">
            <p className="font-script text-3xl leading-snug text-[#a34d7c] sm:text-4xl">
              {letter.salutation}
            </p>

            {letter.paragraphs.map((para, idx) => (
              <p
                key={idx}
                className="font-serif-display text-[1.06rem] leading-[1.72] text-[#4c2234] sm:text-[1.18rem]"
                style={{ fontVariantEmoji: "normal" }}
              >
                {para}
              </p>
            ))}

            <div className="pt-2">
              <div className="mb-3 h-px w-28 bg-gradient-to-r from-[#d9b36a]/75 to-transparent" />
              <p className="font-script text-3xl leading-snug text-[#8a3d68] sm:text-4xl">
                {letter.signature}
              </p>
            </div>
          </div>
        </div>

        {/* Subtle Footer Close Hint */}
        <div className="shrink-0 border-t border-[#cfa75d]/25 bg-[#fcf1ea]/75 px-4 py-2 text-center">
          <p className="text-[11px] font-medium tracking-wide text-[#8d677a]">
            Press <span className="font-semibold text-[#5d2633]">Esc</span> or click <span className="font-semibold text-[#5d2633]">X</span> to return to the gallery
          </p>
        </div>
      </div>
    </div>
  );
}
