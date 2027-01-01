import { useMemo } from "react";
import { messageConfig } from "../config/messageConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

type GiftId = keyof typeof messageConfig.giftMessages;

export function GiftMessageModal() {
  const overlay = useGame((s) => s.overlay);
  const activeGiftId = useGame((s) => s.activeGiftId);
  const openedCount = useGame((s) => s.openedGifts.length);
  const open = overlay === "gift";
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 240 });

  const totalGifts = Object.keys(messageConfig.giftMessages).length;
  const gift =
    activeGiftId && activeGiftId in messageConfig.giftMessages
      ? messageConfig.giftMessages[activeGiftId as GiftId]
      : messageConfig.giftMessages["gift-stage-left"];

  const sparkles = useMemo(
    () => [
      { top: "14%", left: "12%", delay: "0s" },
      { top: "18%", right: "14%", delay: "0.7s" },
      { bottom: "18%", left: "16%", delay: "1.2s" },
      { bottom: "15%", right: "12%", delay: "0.4s" },
    ],
    []
  );

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[52] flex items-center justify-center bg-[#3d1c33]/65 p-4 backdrop-blur-md ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      onClick={() => open && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-modal-title"
    >
      <div
        className={`glass relative w-full max-w-lg rounded-[2rem] border border-[#d9b36a]/55 px-6 py-8 text-center sm:px-9 ${panelTransitionClass(
          visible,
          { durationClass: "duration-250" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        {sparkles.map((sp, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="photo-sparkle pointer-events-none absolute text-sm text-[#e8bf6a]"
            style={{ top: sp.top, bottom: sp.bottom, left: sp.left, right: sp.right, animationDelay: sp.delay }}
          >
            ✦
          </span>
        ))}

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#d9b36a]/45 bg-[#fff8ee]/90 px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#9b6c2c] uppercase">
          <span>🎁</span>
          <span>{gift.tag}</span>
        </div>

        <h2 id="gift-modal-title" className="shimmer-text mt-1 font-script text-4xl leading-tight sm:text-5xl">
          {gift.title}
        </h2>

        <div className="mx-auto my-4 h-px w-36 bg-gradient-to-r from-transparent via-[#d9b36a] to-transparent" />

        <p className="font-serif-display text-lg leading-relaxed text-[#6a3a5c] italic sm:text-xl">{gift.body}</p>

        <p className="mt-4 text-xs font-medium tracking-wide text-[#9e748d]">
          {openedCount} of {totalGifts} birthday gifts discovered
        </p>

        <div className="mt-6 flex justify-center">
          <button type="button" className="btn-primary cursor-pointer px-7 py-2.5 text-xs" onClick={() => closeOverlay()}>
            KEEP EXPLORING
          </button>
        </div>
        <p className="mt-3 text-[11px] text-[#b090a8]">Press Esc or E to close</p>
      </div>
    </div>
  );
}
