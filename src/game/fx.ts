/** Lightweight mutable effects bus (no React renders). */
export const fx = {
  /** 0..1 intensity of the cake celebration (drives lights / sparkle speed). */
  celebrate: 0,
};

export interface BurstOptions {
  speed?: number;
  upBias?: number;
  spread?: number;
  /** World-space directional cone axis (e.g., confetti cannon barrel vector). */
  dir?: [number, number, number];
  /** Cone half-angle spread in radians around `dir`. */
  cone?: number;
}

export type BurstKind = "confetti" | "hearts" | "sparkles" | "smoke";
type BurstListener = (kind: BurstKind, x: number, y: number, z: number, count: number, opts?: BurstOptions) => void;
const listeners = new Set<BurstListener>();

export function onBurst(l: BurstListener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function burst(kind: BurstKind, x: number, y: number, z: number, count: number, opts?: BurstOptions): void {
  listeners.forEach((l) => l(kind, x, y, z, count, opts));
}

type SalvoListener = () => void;
const salvoListeners = new Set<SalvoListener>();

export function onCannonSalvo(l: SalvoListener): () => void {
  salvoListeners.add(l);
  return () => {
    salvoListeners.delete(l);
  };
}

export function fireAllCannons(): void {
  salvoListeners.forEach((l) => l());
}
