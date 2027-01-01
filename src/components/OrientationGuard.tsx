import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { enterAppFullscreen } from "../game/actions.ts";
import { clearInput } from "../game/input.ts";
import {
  computeOrientationState,
  detectMobileTouchDevice,
  isPortraitViewport,
  tryLockLandscapeOrientation,
} from "../game/orientation.ts";
import { getState, setState, useGame } from "../game/store.ts";

export { detectMobileTouchDevice, isPortraitViewport };

const stopEvent = (e: SyntheticEvent): void => {
  e.stopPropagation();
};

export function OrientationGuard() {
  const isTouch = useGame((s) => s.isTouch);
  const orientationBlocked = useGame((s) => s.orientationBlocked);
  const [lockFallbackNote, setLockFallbackNote] = useState(false);

  const syncOrientation = useCallback(() => {
    const next = computeOrientationState();
    const prev = getState();
    if (next.orientationBlocked) {
      clearInput();
      setLockFallbackNote(false);
    }
    if (prev.isTouch !== next.isTouch || prev.orientationBlocked !== next.orientationBlocked) {
      setState(next);
    }
  }, []);

  useEffect(() => {
    syncOrientation();

    const timers: number[] = [];
    const scheduleResync = () => {
      syncOrientation();
      // iOS Safari and Android Chrome can report stale innerWidth/innerHeight immediately on orientationchange.
      timers.push(window.setTimeout(syncOrientation, 120));
      timers.push(window.setTimeout(syncOrientation, 350));
    };

    const portraitMq =
      typeof window.matchMedia === "function" ? window.matchMedia("(orientation: portrait)") : null;
    const coarseMq =
      typeof window.matchMedia === "function" ? window.matchMedia("(pointer: coarse)") : null;

    window.addEventListener("resize", syncOrientation, { passive: true });
    window.addEventListener("orientationchange", scheduleResync, { passive: true });
    window.screen?.orientation?.addEventListener?.("change", scheduleResync);
    portraitMq?.addEventListener?.("change", scheduleResync);
    coarseMq?.addEventListener?.("change", scheduleResync);

    return () => {
      window.removeEventListener("resize", syncOrientation);
      window.removeEventListener("orientationchange", scheduleResync);
      window.screen?.orientation?.removeEventListener?.("change", scheduleResync);
      portraitMq?.removeEventListener?.("change", scheduleResync);
      coarseMq?.removeEventListener?.("change", scheduleResync);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [syncOrientation]);

  const handleRequestLandscape = useCallback(async () => {
    enterAppFullscreen();
    const locked = await tryLockLandscapeOrientation();
    syncOrientation();
    if (!locked && isPortraitViewport()) {
      setLockFallbackNote(true);
    }
  }, [syncOrientation]);

  if (!isTouch || !orientationBlocked) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="orientation-guard-title"
      aria-describedby="orientation-guard-desc"
      onClick={stopEvent}
      onPointerDown={stopEvent}
      onTouchStart={stopEvent}
      onTouchMove={stopEvent}
      className="fixed inset-0 z-[70] flex items-center justify-center p-5 select-none touch-none"
      style={{
        background:
          "radial-gradient(circle at 20% 18%, rgba(247, 212, 224, 0.92), transparent 56%), radial-gradient(circle at 82% 82%, rgba(232, 214, 245, 0.92), transparent 55%), linear-gradient(155deg, #fff5f8 0%, #f6eeff 52%, #fff8ec 100%)",
        backdropFilter: "blur(14px)",
        paddingTop: "max(1.25rem, env(safe-area-inset-top))",
        paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="glass anim-zoom relative flex w-full max-w-sm flex-col items-center rounded-[28px] px-7 py-8 text-center"
        style={{
          border: "1.5px solid rgba(212, 175, 55, 0.45)",
          boxShadow:
            "0 22px 54px rgba(154, 102, 128, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        }}
      >
        <div
          className="mb-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-[0.16em] uppercase"
          style={{
            background: "rgba(255, 248, 232, 0.9)",
            border: "1px solid rgba(212, 175, 55, 0.45)",
            color: "#9a7322",
          }}
        >
          <span>✦</span>
          <span>Landscape Mode</span>
          <span>✦</span>
        </div>

        <div
          className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(252, 231, 240, 0.85) 70%, rgba(244, 224, 175, 0.35) 100%)",
            border: "1.5px solid rgba(212, 175, 55, 0.45)",
            boxShadow: "0 10px 26px rgba(212, 175, 55, 0.18)",
          }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 overflow-visible"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Circular rotation cue */}
            <path
              d="M22 18C28 11 40 9 50 13"
              stroke="#d4af37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="3 3"
            />
            <path
              d="M20 12L20.5 19.5L28 18"
              stroke="#d4af37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated phone rotating from portrait to landscape */}
            <g className="rotate-phone-icon" style={{ transformOrigin: "40px 44px" }}>
              <rect
                x="28"
                y="22"
                width="24"
                height="44"
                rx="5"
                fill="#fff9fb"
                stroke="#c77d99"
                strokeWidth="2.4"
              />
              <rect x="31" y="27" width="18" height="32" rx="2.5" fill="#fce8f0" />
              <circle cx="40" cy="62.5" r="1.4" fill="#d4af37" />
              <line x1="36.5" y1="24.5" x2="43.5" y2="24.5" stroke="#d4af37" strokeWidth="1.4" strokeLinecap="round" />
              {/* Tiny heart inside screen */}
              <path
                d="M40 46.8C40 46.8 35.4 43.8 35.4 40.9C35.4 39.4 36.6 38.3 38 38.3C39 38.3 39.7 38.9 40 39.6C40.3 38.9 41 38.3 42 38.3C43.4 38.3 44.6 39.4 44.6 40.9C44.6 43.8 40 46.8 40 46.8Z"
                fill="#d8829f"
              />
            </g>
          </svg>
        </div>

        <h2
          id="orientation-guard-title"
          className="mb-2 text-2xl font-semibold tracking-wide"
          style={{ color: "#5d3b4d" }}
        >
          Rotate Your Screen
        </h2>

        <p
          id="orientation-guard-desc"
          className="mb-5 text-sm leading-relaxed"
          style={{ color: "#755868" }}
        >
          Please rotate your screen to landscape mode to play the 3D Birthday Museum.
        </p>

        <button
          type="button"
          onClick={() => void handleRequestLandscape()}
          className="btn-primary mb-2 w-full rounded-full px-5 py-2.5 text-sm font-semibold shadow-sm"
        >
          Switch to Landscape
        </button>

        <p className="text-xs leading-snug" style={{ color: "#987989" }}>
          {lockFallbackNote
            ? "Please turn your phone sideways manually — your browser restricts automatic rotation."
            : "The museum starts and resumes automatically once your screen is horizontal."}
        </p>
      </div>
    </div>
  );
}
