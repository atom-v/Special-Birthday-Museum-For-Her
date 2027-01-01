export interface OrientationMediaQuery {
  matches: boolean;
}

export interface OrientationTargetLike {
  lock?: (orientation: "landscape" | "landscape-primary" | "portrait") => Promise<void>;
}

export interface OrientationWindowLike {
  innerWidth?: number;
  innerHeight?: number;
  maxTouchPoints?: number;
  ontouchstart?: unknown;
  navigator?: { maxTouchPoints?: number };
  screen?: { orientation?: OrientationTargetLike };
  matchMedia?: (query: string) => OrientationMediaQuery;
}

function getDefaultWindow(): OrientationWindowLike | undefined {
  return typeof window !== "undefined" ? (window as unknown as OrientationWindowLike) : undefined;
}

/**
 * Returns true only for mobile/tablet touch devices whose primary pointer is coarse.
 * Desktop and laptop displays (including touchscreen laptops with a primary fine pointer)
 * return false so they are never blocked by portrait orientation checks.
 */
export function detectMobileTouchDevice(win: OrientationWindowLike | undefined = getDefaultWindow()): boolean {
  if (!win) return false;
  const maxTouchPoints = win.navigator?.maxTouchPoints ?? win.maxTouchPoints ?? 0;
  const hasTouch = "ontouchstart" in win || maxTouchPoints > 0;
  if (!hasTouch || typeof win.matchMedia !== "function") return false;
  return Boolean(win.matchMedia("(pointer: coarse)")?.matches);
}

/**
 * Returns true when the viewport height exceeds its width (or matches portrait media query
 * when dimensions are equal or unavailable).
 */
export function isPortraitViewport(win: OrientationWindowLike | undefined = getDefaultWindow()): boolean {
  if (!win) return false;
  const w = win.innerWidth ?? 0;
  const h = win.innerHeight ?? 0;
  if (w > 0 && h > 0 && w !== h) {
    return h > w;
  }
  if (typeof win.matchMedia === "function") {
    return Boolean(win.matchMedia("(orientation: portrait)")?.matches);
  }
  return false;
}

export function computeOrientationState(win: OrientationWindowLike | undefined = getDefaultWindow()): {
  isTouch: boolean;
  orientationBlocked: boolean;
} {
  const isTouch = detectMobileTouchDevice(win);
  return {
    isTouch,
    orientationBlocked: isTouch && isPortraitViewport(win),
  };
}

/**
 * Gracefully attempts Screen Orientation API locking to landscape during a user gesture.
 * Never throws or rejects cleanly on unsupported browsers (such as iOS Safari).
 */
export async function tryLockLandscapeOrientation(
  win: OrientationWindowLike | undefined = getDefaultWindow()
): Promise<boolean> {
  const orientation = win?.screen?.orientation;
  if (!orientation || typeof orientation.lock !== "function") return false;
  try {
    await orientation.lock("landscape");
    return true;
  } catch {
    return false;
  }
}
