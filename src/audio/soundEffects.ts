/**
 * Subtle, non-intrusive procedural Web Audio SFX synthesizer routed through AudioManager.
 *
 * Uses short envelopes, filtered transients, and a shared cached noise buffer so sounds stay
 * lightweight across desktop & mobile while never touching or interrupting background/Gramophone/celebration music.
 */

export type FloorMaterialKind = "checkerPink" | "wood" | "carpet" | "checkerLav" | "pearl";

export type SfxKind =
  | "photoOpen"
  | "giftOpen"
  | "exhibitOpen"
  | "gramophone"
  | "tvOn"
  | "tvOff"
  | "candleBlow"
  | "cakeRelight"
  | "doorOpen"
  | "doorClose"
  | "roomEnter"
  | "footstep"
  | "keypadDigit"
  | "keypadAction"
  | "keypadSuccess"
  | "keypadError"
  | "uiStart"
  | "modalOpen"
  | "modalClose"
  | "uiClick"
  | "uiHover";

export interface SfxOptions {
  /** Numeric seed / pitch index (e.g. keypad digit 0..9). */
  variant?: number;
  /** Room floor material for footstep acoustics. */
  floor?: FloorMaterialKind;
}

const SFX_COOLDOWNS: Record<SfxKind, number> = {
  photoOpen: 140,
  giftOpen: 140,
  exhibitOpen: 140,
  gramophone: 160,
  tvOn: 160,
  tvOff: 140,
  candleBlow: 200,
  cakeRelight: 180,
  doorOpen: 280,
  doorClose: 280,
  roomEnter: 900,
  footstep: 220,
  keypadDigit: 40,
  keypadAction: 40,
  keypadSuccess: 250,
  keypadError: 250,
  uiStart: 300,
  modalOpen: 120,
  modalClose: 120,
  uiClick: 40,
  uiHover: 85,
};

const DISCRETE_SFX = new Set<SfxKind>([
  "photoOpen",
  "giftOpen",
  "exhibitOpen",
  "gramophone",
  "tvOn",
  "tvOff",
  "candleBlow",
  "cakeRelight",
  "keypadDigit",
  "keypadAction",
  "keypadSuccess",
  "keypadError",
  "uiStart",
  "modalOpen",
  "modalClose",
  "uiClick",
]);

const noiseCache = new WeakMap<AudioContext, AudioBuffer>();

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  let cached = noiseCache.get(ctx);
  if (cached) return cached;
  if (typeof ctx.createBuffer !== "function") return null;
  const len = Math.max(1, Math.floor(ctx.sampleRate * 0.45));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = white * 0.55 + last * 0.85;
  }
  noiseCache.set(ctx, buf);
  return buf;
}

function safeDisconnect(nodes: (AudioNode | null | undefined)[]): void {
  for (const n of nodes) {
    if (!n) continue;
    try {
      n.disconnect();
    } catch {
      /* ignore */
    }
  }
}

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    dur: number;
    peak: number;
    attack?: number;
  }
): void {
  if (typeof ctx.createOscillator !== "function" || typeof ctx.createGain !== "function") return;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const attack = opts.attack ?? 0.008;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), t0);
  if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + opts.dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, opts.peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

  osc.connect(g);
  g.connect(dest);
  osc.onended = () => safeDisconnect([osc, g]);
  osc.start(t0);
  osc.stop(t0 + opts.dur + 0.02);
}

function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    delay?: number;
    dur: number;
    peak: number;
    attack?: number;
  }
): void {
  const buf = getNoiseBuffer(ctx);
  if (!buf || typeof ctx.createBufferSource !== "function" || typeof ctx.createBiquadFilter !== "function") return;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const attack = opts.attack ?? 0.01;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), t0);
  if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), t0 + opts.dur);
  }
  filter.Q.value = opts.q ?? 1;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, opts.peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  src.onended = () => safeDisconnect([src, filter, g]);
  src.start(t0, Math.random() * 0.08, opts.dur + 0.02);
}

export function getSfxCooldown(kind: SfxKind): number {
  return SFX_COOLDOWNS[kind];
}

export function isDiscreteSfx(kind: SfxKind): boolean {
  return DISCRETE_SFX.has(kind);
}

/** Synthesize one subtle, short interaction/UI/environment SFX directly onto `dest`. */
export function synthesizeSfx(ctx: AudioContext, dest: AudioNode, kind: SfxKind, opts: SfxOptions = {}): void {
  switch (kind) {
    case "photoOpen":
      // Warm museum frame wood tap + airy pastel shimmer
      tone(ctx, dest, { type: "triangle", freqStart: 220, freqEnd: 115, dur: 0.045, peak: 0.14, attack: 0.003 });
      tone(ctx, dest, { type: "sine", freqStart: 880, dur: 0.18, peak: 0.095, delay: 0.012 });
      tone(ctx, dest, { type: "sine", freqStart: 1318.5, dur: 0.24, peak: 0.075, delay: 0.045 });
      break;

    case "giftOpen":
      // Satin ribbon rustle + cardboard lid pop + music-box chord
      noiseBurst(ctx, dest, { filterType: "bandpass", freqStart: 2600, freqEnd: 1600, q: 1.2, dur: 0.1, peak: 0.11 });
      tone(ctx, dest, { type: "sine", freqStart: 240, freqEnd: 420, dur: 0.06, peak: 0.15, delay: 0.02, attack: 0.004 });
      [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => {
        tone(ctx, dest, { type: "sine", freqStart: f, dur: 0.34, peak: 0.085, delay: 0.03 + i * 0.045 });
      });
      break;

    case "exhibitOpen":
      // Crystal showcase touch & velvet pedestal accent
      tone(ctx, dest, { type: "triangle", freqStart: 280, freqEnd: 150, dur: 0.04, peak: 0.11, attack: 0.003 });
      [783.99, 987.77, 1174.66].forEach((f, i) => {
        tone(ctx, dest, { type: "sine", freqStart: f, dur: 0.28, peak: 0.08, delay: 0.01 + i * 0.04 });
      });
      break;

    case "gramophone":
      // Antique brass latch click + mahogany cabinet tap + needle settle
      tone(ctx, dest, { type: "triangle", freqStart: 1750, freqEnd: 620, dur: 0.025, peak: 0.14, attack: 0.002 });
      tone(ctx, dest, { type: "sine", freqStart: 240, freqEnd: 120, dur: 0.055, peak: 0.14, delay: 0.012, attack: 0.003 });
      noiseBurst(ctx, dest, { filterType: "bandpass", freqStart: 1800, q: 1.5, dur: 0.075, peak: 0.075, delay: 0.045 });
      tone(ctx, dest, { type: "sine", freqStart: 587.33, dur: 0.22, peak: 0.065, delay: 0.06 });
      break;

    case "tvOn":
      // Crisp monitor power button click + gentle relay warmth
      tone(ctx, dest, { type: "triangle", freqStart: 1450, freqEnd: 480, dur: 0.024, peak: 0.15, attack: 0.002 });
      tone(ctx, dest, { type: "sine", freqStart: 120, freqEnd: 75, dur: 0.065, peak: 0.12, delay: 0.01, attack: 0.004 });
      tone(ctx, dest, { type: "sine", freqStart: 440, freqEnd: 659.25, dur: 0.16, peak: 0.085, delay: 0.03 });
      break;

    case "tvOff":
      // Crisp power-off switch click + gentle downward settle
      tone(ctx, dest, { type: "triangle", freqStart: 1180, freqEnd: 380, dur: 0.022, peak: 0.12, attack: 0.002 });
      tone(ctx, dest, { type: "sine", freqStart: 480, freqEnd: 190, dur: 0.12, peak: 0.07, delay: 0.015 });
      break;

    case "candleBlow":
      // Gentle breath whoosh across the 7 candles (pairs cleanly with cannon burst)
      noiseBurst(ctx, dest, { filterType: "bandpass", freqStart: 950, freqEnd: 460, q: 0.9, dur: 0.22, peak: 0.16, attack: 0.02 });
      break;

    case "cakeRelight":
      // Delicate spark transient + warm rising flame gleam
      noiseBurst(ctx, dest, { filterType: "highpass", freqStart: 2400, dur: 0.06, peak: 0.09, attack: 0.004 });
      [523.25, 783.99, 1046.5].forEach((f, i) => {
        tone(ctx, dest, { type: "sine", freqStart: f, dur: 0.3, peak: 0.085, delay: 0.015 + i * 0.05 });
      });
      break;

    case "doorOpen":
      // Brass latch release click + hushed double-door air whoosh
      tone(ctx, dest, { type: "triangle", freqStart: 1580, freqEnd: 540, dur: 0.024, peak: 0.12, attack: 0.002 });
      tone(ctx, dest, { type: "sine", freqStart: 175, freqEnd: 110, dur: 0.055, peak: 0.11, delay: 0.01, attack: 0.004 });
      noiseBurst(ctx, dest, { filterType: "lowpass", freqStart: 620, freqEnd: 280, q: 0.8, dur: 0.18, peak: 0.09, delay: 0.025, attack: 0.03 });
      break;

    case "doorClose":
      // Gentle air cushion closing into soft museum woodwork thud
      noiseBurst(ctx, dest, { filterType: "lowpass", freqStart: 420, freqEnd: 200, q: 0.8, dur: 0.12, peak: 0.06, attack: 0.02 });
      tone(ctx, dest, { type: "sine", freqStart: 140, freqEnd: 74, dur: 0.065, peak: 0.11, delay: 0.085, attack: 0.004 });
      tone(ctx, dest, { type: "triangle", freqStart: 1120, freqEnd: 460, dur: 0.02, peak: 0.075, delay: 0.1, attack: 0.002 });
      break;

    case "roomEnter":
      // Ethereal, soft crystalline threshold transition aura
      tone(ctx, dest, { type: "sine", freqStart: 587.33, dur: 0.34, peak: 0.055, attack: 0.025 });
      tone(ctx, dest, { type: "sine", freqStart: 880, dur: 0.42, peak: 0.045, delay: 0.05, attack: 0.025 });
      break;

    case "footstep": {
      const pitchJitter = 0.94 + Math.random() * 0.12;
      if (opts.floor === "carpet") {
        tone(ctx, dest, { type: "sine", freqStart: 95 * pitchJitter, freqEnd: 52, dur: 0.045, peak: 0.06, attack: 0.003 });
        noiseBurst(ctx, dest, { filterType: "lowpass", freqStart: 380 * pitchJitter, dur: 0.045, peak: 0.045, attack: 0.005 });
      } else if (opts.floor === "wood") {
        tone(ctx, dest, { type: "triangle", freqStart: 165 * pitchJitter, freqEnd: 78, dur: 0.048, peak: 0.085, attack: 0.002 });
        noiseBurst(ctx, dest, { filterType: "bandpass", freqStart: 780 * pitchJitter, q: 1.4, dur: 0.032, peak: 0.045, attack: 0.003 });
      } else {
        // checkerPink, checkerLav, pearl stone/marble tiles
        tone(ctx, dest, { type: "triangle", freqStart: 290 * pitchJitter, freqEnd: 115, dur: 0.038, peak: 0.075, attack: 0.002 });
        noiseBurst(ctx, dest, { filterType: "bandpass", freqStart: 1450 * pitchJitter, q: 1.8, dur: 0.026, peak: 0.04, attack: 0.002 });
      }
      break;
    }

    case "keypadDigit": {
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.5, 698.46];
      const idx = Math.abs(Math.floor(opts.variant ?? 0)) % scale.length;
      tone(ctx, dest, { type: "sine", freqStart: scale[idx], dur: 0.1, peak: 0.12, attack: 0.004 });
      tone(ctx, dest, { type: "triangle", freqStart: scale[idx] * 2, dur: 0.035, peak: 0.035, attack: 0.002 });
      break;
    }

    case "keypadAction":
      tone(ctx, dest, { type: "triangle", freqStart: 520, freqEnd: 340, dur: 0.045, peak: 0.1, attack: 0.003 });
      break;

    case "keypadSuccess":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(ctx, dest, { type: "sine", freqStart: f, dur: 0.34, peak: 0.12, delay: i * 0.06, attack: 0.008 });
      });
      break;

    case "keypadError":
      tone(ctx, dest, { type: "triangle", freqStart: 220, freqEnd: 180, dur: 0.09, peak: 0.12, attack: 0.004 });
      tone(ctx, dest, { type: "triangle", freqStart: 185, freqEnd: 145, dur: 0.12, peak: 0.12, delay: 0.095, attack: 0.004 });
      break;

    case "uiStart":
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(ctx, dest, { type: "sine", freqStart: f, dur: 0.42, peak: 0.11, delay: i * 0.055, attack: 0.01 });
      });
      break;

    case "modalOpen":
      tone(ctx, dest, { type: "sine", freqStart: 440, freqEnd: 620, dur: 0.085, peak: 0.085, attack: 0.006 });
      break;

    case "modalClose":
      tone(ctx, dest, { type: "sine", freqStart: 540, freqEnd: 370, dur: 0.075, peak: 0.08, attack: 0.005 });
      break;

    case "uiClick":
      tone(ctx, dest, { type: "triangle", freqStart: 780, freqEnd: 460, dur: 0.032, peak: 0.095, attack: 0.002 });
      break;

    case "uiHover":
      tone(ctx, dest, { type: "sine", freqStart: 960, freqEnd: 1120, dur: 0.024, peak: 0.032, attack: 0.003 });
      break;
  }
}
