import { useEffect, useRef, useState, type CSSProperties } from "react";

// ---------------------------------------------------------------------------
// Math & Easing Curves (shared by CSS/rAF helpers and 3D useFrame animations)
// ---------------------------------------------------------------------------

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const easeInOutSine = (t: number): number => 0.5 * (1 - Math.cos(Math.PI * clamp01(t)));

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** Frame-rate independent exponential smoothing toward `target`. */
export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  lerp(current, target, 1 - Math.exp(-lambda * Math.max(0, dt)));

/** Shortest signed angular delta in [-PI, PI]. */
export function normalizeAngleDelta(delta: number): number {
  let d = delta % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// ---------------------------------------------------------------------------
// Reusable React Animated Presence & Transition Class Builders
// ---------------------------------------------------------------------------

export interface AnimatedPresenceOptions {
  /** Fade/animate on initial mount if already open (default: true). */
  appear?: boolean;
  /** Exit animation duration in ms (default: 240). */
  exitMs?: number;
}

/**
 * Keeps an overlay / UI element mounted long enough to play a smooth CSS
 * opacity/scale exit transition after `open` switches to false.
 */
export function useAnimatedPresence(open: boolean, { appear = true, exitMs = 240 }: AnimatedPresenceOptions = {}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(() => open && (!appear || prefersReducedMotion()));
  const mountedRef = useRef(mounted);
  mountedRef.current = mounted;

  useEffect(() => {
    let timerId: number | null = null;
    let raf1: number | null = null;
    let raf2: number | null = null;

    if (open) {
      if (!mountedRef.current) {
        mountedRef.current = true;
        setMounted(true);
      }
      if (prefersReducedMotion()) {
        setVisible(true);
      } else {
        // Double-rAF guarantees the browser commits opacity-0 before transitioning to opacity-100.
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            setVisible(true);
          });
        });
      }
    } else {
      setVisible(false);
      if (mountedRef.current) {
        const wait = prefersReducedMotion() ? 0 : exitMs;
        timerId = window.setTimeout(() => {
          mountedRef.current = false;
          setMounted(false);
        }, wait);
      }
    }

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (raf1 !== null) window.cancelAnimationFrame(raf1);
      if (raf2 !== null) window.cancelAnimationFrame(raf2);
    };
  }, [open, exitMs]);

  return { mounted, visible };
}

/**
 * Retains the latest non-null value while an overlay is animating out so
 * content remains visible during the fade-out instead of vanishing abruptly.
 */
export function useRetainedValue<T>(value: T | null | undefined, keep: boolean): T | undefined {
  const ref = useRef<T | undefined>(value ?? undefined);
  if (value !== null && value !== undefined) {
    ref.current = value;
  } else if (!keep) {
    ref.current = undefined;
  }
  return value ?? ref.current;
}

/** Smooth GPU-composited backdrop transition class. */
export function backdropTransitionClass(visible: boolean, durationClass = "duration-300"): string {
  return `transition-opacity ${durationClass} ease-out ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`;
}

/** Smooth GPU-composited card / panel transition class (opacity + gentle scale & lift). */
export function panelTransitionClass(
  visible: boolean,
  options: { withTransform?: boolean; durationClass?: string } = {}
): string {
  const { withTransform = true, durationClass = "duration-300" } = options;
  if (!withTransform) {
    return `transition-opacity ${durationClass} ease-out ${visible ? "opacity-100" : "opacity-0"}`;
  }
  return `transition-[opacity,transform] ${durationClass} ease-[cubic-bezier(0.22,1,0.36,1)] ${
    visible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-[0.96] translate-y-2.5"
  }`;
}

/** Floating prompt / pill enter+exit transition class. */
export function pillTransitionClass(visible: boolean): string {
  return `transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
    visible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-1.5"
  }`;
}

// ---------------------------------------------------------------------------
// Reusable Staged Media Reveal / Switch / Close Controller
// ---------------------------------------------------------------------------

export type StagedRevealMode = "open" | "switch" | "close";

export interface StagedTransitionOptions {
  /** Fade-out duration (ms) between items before swapping (default: 180). */
  switchOutMs?: number;
  /** Exit animation duration (ms) before unmounting (default: 380). */
  closeMs?: number;
}

/**
 * Coordinates smooth cinematic opening, gap-free item switching (fade-out ->
 * swap -> fade-in), and scale-down closing without overlapping timers or flashes.
 */
export function useStagedItemTransition<T>(
  open: boolean,
  item: T | null | undefined,
  itemKey: string | number | null | undefined,
  { switchOutMs = 180, closeMs = 380 }: StagedTransitionOptions = {}
) {
  const [mounted, setMounted] = useState(() => open && item != null);
  const [backdropVisible, setBackdropVisible] = useState(() => open && item != null && prefersReducedMotion());
  const [contentVisible, setContentVisible] = useState(() => open && item != null && prefersReducedMotion());
  const [mode, setMode] = useState<StagedRevealMode>("open");
  const [activeItem, setActiveItem] = useState<T | undefined>(() => (open && item != null ? item : undefined));

  const mountedRef = useRef(mounted);
  const modeRef = useRef<StagedRevealMode>(mode);
  const displayKeyRef = useRef<string | number | null>(open && item != null ? (itemKey ?? null) : null);
  const switchingRef = useRef(false);
  const latestRef = useRef<{ item: T | null | undefined; key: string | number | null | undefined }>({
    item,
    key: itemKey,
  });

  const exitTimerRef = useRef<number | null>(null);
  const switchTimerRef = useRef<number | null>(null);
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  const cancelRafs = () => {
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
  };

  const cancelExit = () => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  };

  const cancelSwitch = () => {
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
    switchingRef.current = false;
  };

  const scheduleReveal = (revealBackdrop: boolean) => {
    cancelRafs();
    if (prefersReducedMotion()) {
      if (revealBackdrop) setBackdropVisible(true);
      setContentVisible(true);
      return;
    }
    raf1Ref.current = window.requestAnimationFrame(() => {
      raf1Ref.current = null;
      raf2Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = null;
        if (revealBackdrop) setBackdropVisible(true);
        setContentVisible(true);
      });
    });
  };

  useEffect(() => {
    return () => {
      cancelRafs();
      cancelExit();
      cancelSwitch();
    };
  }, []);

  useEffect(() => {
    latestRef.current = { item, key: itemKey };

    if (!open || item == null) {
      cancelRafs();
      cancelSwitch();
      if (!mountedRef.current || exitTimerRef.current !== null) return;
      modeRef.current = "close";
      setMode("close");
      setBackdropVisible(false);
      setContentVisible(false);
      const wait = prefersReducedMotion() ? 0 : closeMs;
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        mountedRef.current = false;
        displayKeyRef.current = null;
        setMounted(false);
        setActiveItem(undefined);
      }, wait);
      return;
    }

    // Fresh open from unmounted state
    if (!mountedRef.current) {
      cancelExit();
      cancelSwitch();
      cancelRafs();
      mountedRef.current = true;
      displayKeyRef.current = itemKey ?? null;
      modeRef.current = "open";
      setActiveItem(item);
      setMounted(true);
      setMode("open");
      if (prefersReducedMotion()) {
        setBackdropVisible(true);
        setContentVisible(true);
      } else {
        setBackdropVisible(false);
        setContentVisible(false);
        scheduleReveal(true);
      }
      return;
    }

    // Re-opened mid-close before exit finished: reverse smoothly in place
    if (modeRef.current === "close") {
      cancelExit();
      cancelSwitch();
      displayKeyRef.current = itemKey ?? null;
      modeRef.current = "open";
      setActiveItem(item);
      setMode("open");
      scheduleReveal(true);
      return;
    }

    // Switching item while open: fade out cleanly, swap item, fade in smoothly
    if (displayKeyRef.current !== (itemKey ?? null) || switchingRef.current) {
      cancelExit();
      modeRef.current = "switch";
      setMode("switch");
      setBackdropVisible(true);

      if (prefersReducedMotion()) {
        cancelSwitch();
        cancelRafs();
        displayKeyRef.current = itemKey ?? null;
        setActiveItem(item);
        setContentVisible(true);
        return;
      }

      if (!switchingRef.current) {
        cancelRafs();
        switchingRef.current = true;
        setContentVisible(false);
        switchTimerRef.current = window.setTimeout(() => {
          switchTimerRef.current = null;
          switchingRef.current = false;
          const target = latestRef.current;
          displayKeyRef.current = target.key ?? null;
          setActiveItem(target.item ?? undefined);
          scheduleReveal(false);
        }, switchOutMs);
      }
    }
  }, [open, item, itemKey, switchOutMs, closeMs]);

  return { mounted, backdropVisible, contentVisible, mode, activeItem };
}

/**
 * Reusable blur-to-sharp zoom/fade style for cinematic photo reveal,
 * smooth photo swap, and gentle scale-down exit.
 */
export function mediaRevealStyle(visible: boolean, mode: StagedRevealMode): CSSProperties {
  const ease = mode === "close" ? "cubic-bezier(0.4, 0, 0.2, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)";
  const dur = mode === "open" ? 500 : mode === "switch" ? (visible ? 340 : 180) : 340;
  const hiddenScale = mode === "switch" ? 0.965 : 0.92;
  const hiddenBlur = mode === "open" ? 5 : 2;
  return {
    opacity: visible ? 1 : 0,
    transform: visible ? "scale(1) translateY(0px)" : `scale(${hiddenScale}) translateY(${mode === "open" ? 6 : 0}px)`,
    filter: visible ? "blur(0px)" : `blur(${hiddenBlur}px)`,
    transitionProperty: "opacity, transform, filter",
    transitionDuration: `${dur}ms`,
    transitionTimingFunction: ease,
  };
}

/**
 * Reusable staggered typography transition style for title, caption, and metadata
 * (staggers upward reveal on entry/switch; resolves cleanly together on exit).
 */
export function staggeredTextStyle(visible: boolean, mode: StagedRevealMode, enterDelayMs: number, offsetPx = 10): CSSProperties {
  const enter = visible && mode !== "close";
  const delay = mode === "switch" ? Math.round(enterDelayMs * 0.6) : enterDelayMs;
  const dur = mode === "open" ? 440 : mode === "switch" ? (visible ? 340 : 160) : 280;
  return {
    opacity: visible ? 1 : 0,
    transform: visible ? "translateY(0px)" : `translateY(${mode === "close" ? 4 : offsetPx}px)`,
    transitionProperty: "opacity, transform",
    transitionDuration: `${dur}ms`,
    transitionDelay: enter ? `${delay}ms` : "0ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  };
}
