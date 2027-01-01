/** Procedural canvas textures (no external files needed → the museum always renders). */
import * as THREE from "three";
import type { StyleName } from "../config/museumConfig.ts";
import { getState } from "./store.ts";

const baseCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function finish(c: HTMLCanvasElement, repeat = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = getState().settings.quality === "low" ? 2 : 8;
  t.needsUpdate = true;
  return t;
}

function rand(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cachedBase(key: string, build: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let t = baseCache.get(key);
  if (!t) {
    t = build();
    baseCache.set(key, t);
  }
  return t;
}

function withRepeat(base: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const t = base.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- floors
function checker(a: string, b: string, vein: string) {
  const [c, g] = makeCanvas(512, 512);
  const r = rand(11);
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? a : b;
      g.fillRect(x * 256, y * 256, 256, 256);
      g.strokeStyle = vein;
      g.globalAlpha = 0.18;
      g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        let px = x * 256 + r() * 256;
        let py = y * 256 + r() * 256;
        g.moveTo(px, py);
        for (let k = 0; k < 4; k++) {
          px += (r() - 0.5) * 120;
          py += (r() - 0.5) * 120;
          g.lineTo(px, py);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  g.strokeStyle = "rgba(214,170,98,0.75)";
  g.lineWidth = 3;
  g.strokeRect(0, 0, 512, 512);
  g.beginPath();
  g.moveTo(256, 0);
  g.lineTo(256, 512);
  g.moveTo(0, 256);
  g.lineTo(512, 256);
  g.strokeStyle = "rgba(214,170,98,0.45)";
  g.lineWidth = 2;
  g.stroke();
  return finish(c);
}

function wood() {
  const [c, g] = makeCanvas(512, 512);
  const r = rand(5);
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y = (i * 512) / rows;
    let x = -(r() * 256);
    while (x < 512) {
      const len = 200 + r() * 160;
      const l = 78 + r() * 7;
      g.fillStyle = `hsl(${26 + r() * 6} ${38 + r() * 10}% ${l}%)`;
      g.fillRect(x, y, len, 512 / rows);
      g.strokeStyle = "rgba(120,80,50,0.25)";
      g.lineWidth = 2;
      g.strokeRect(x, y, len, 512 / rows);
      g.strokeStyle = "rgba(150,100,60,0.12)";
      g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        const yy = y + 6 + r() * (512 / rows - 12);
        g.moveTo(x, yy);
        g.lineTo(x + len, yy + (r() - 0.5) * 4);
        g.stroke();
      }
      x += len;
    }
  }
  return finish(c);
}

function carpet() {
  const [c, g] = makeCanvas(256, 256);
  const r = rand(21);
  g.fillStyle = "#e7a6bd";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? "255,220,230" : "190,110,140"},${0.08 + r() * 0.1})`;
    g.fillRect(r() * 256, r() * 256, 2, 2);
  }
  g.strokeStyle = "rgba(255,240,220,0.28)";
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(256, 256 - i);
    g.moveTo(0, i);
    g.lineTo(256 - i, 256);
    g.stroke();
  }
  return finish(c);
}

function pearl() {
  const [c, g] = makeCanvas(512, 512);
  // Warm ivory polished marble base with soft pearl sheen
  const grad = g.createRadialGradient(256, 256, 24, 256, 256, 370);
  grad.addColorStop(0, "#fffdfb");
  grad.addColorStop(0.58, "#fff9f5");
  grad.addColorStop(1, "#faeff5");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Subtle organic marble hairline veins (blush, lavender, and champagne whisper)
  const rnd = rand(739);
  for (let v = 0; v < 14; v++) {
    g.save();
    g.strokeStyle = v % 3 === 0 ? "rgba(217,147,178,0.10)" : v % 3 === 1 ? "rgba(201,164,92,0.09)" : "rgba(195,180,224,0.11)";
    g.lineWidth = 0.8 + rnd() * 1.4;
    g.beginPath();
    let x = rnd() * 512;
    let y = rnd() * 512;
    g.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      const cx = x + (rnd() - 0.5) * 140;
      const cy = y + (rnd() - 0.5) * 140;
      x += (rnd() - 0.5) * 160;
      y += (rnd() - 0.5) * 160;
      g.quadraticCurveTo(cx, cy, x, y);
    }
    g.stroke();
    g.restore();
  }

  // Outer tile seam & double champagne-gold (#C9A45C) geometric inlay frame
  g.strokeStyle = "rgba(201,164,92,0.52)";
  g.lineWidth = 2.5;
  g.strokeRect(2, 2, 508, 508);
  g.strokeStyle = "rgba(201,164,92,0.42)";
  g.lineWidth = 1.6;
  g.strokeRect(22, 22, 468, 468);

  // Soft diamond inlay connecting midpoints
  g.strokeStyle = "rgba(201,164,92,0.22)";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(256, 22);
  g.lineTo(490, 256);
  g.lineTo(256, 490);
  g.lineTo(22, 256);
  g.closePath();
  g.stroke();

  // Delicate champagne-gold & dusty-rose 4-point star/floral motifs at center and corners
  const drawMotif = (mx: number, my: number, rOuter: number, rInner: number, alpha: number) => {
    g.save();
    g.translate(mx, my);
    g.fillStyle = `rgba(201,164,92,${alpha})`;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? rOuter : rInner;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(245,201,218,0.65)";
    g.beginPath();
    g.arc(0, 0, rInner * 0.42, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  drawMotif(256, 256, 36, 14, 0.56);
  drawMotif(22, 22, 16, 6, 0.48);
  drawMotif(490, 22, 16, 6, 0.48);
  drawMotif(22, 490, 16, 6, 0.48);
  drawMotif(490, 490, 16, 6, 0.48);
  return finish(c);
}

export type FloorKind = "checkerPink" | "wood" | "carpet" | "checkerLav" | "pearl";
export function floorTexture(kind: FloorKind, w: number, d: number): THREE.CanvasTexture {
  switch (kind) {
    case "checkerPink":
      return withRepeat(cachedBase("cp", () => checker("#fff6ee", "#f4c9d9", "#c8a0b0")), w / 2, d / 2);
    case "checkerLav":
      return withRepeat(cachedBase("cl", () => checker("#fff7f0", "#d8caf2", "#a898c8")), w / 2, d / 2);
    case "wood":
      return withRepeat(cachedBase("wd", wood), w / 3, d / 3);
    case "carpet":
      return withRepeat(cachedBase("cr", carpet), w / 2.5, d / 2.5);
    case "pearl":
      return withRepeat(cachedBase("pl", pearl), w / 2, d / 2);
  }
}

/** Long runner carpet with gold border (non-repeating). */
export function runnerTexture(repeatY = 1): THREE.CanvasTexture {
  return withRepeat(runnerBase(), 1, repeatY);
}

function runnerBase(): THREE.CanvasTexture {
  return cachedBase("runner", () => {
    const [c, g] = makeCanvas(256, 1024);
    g.fillStyle = "#f2b5cb";
    g.fillRect(0, 0, 256, 1024);
    g.fillStyle = "#fbd9e6";
    g.fillRect(20, 0, 216, 1024);
    g.strokeStyle = "#e0b872";
    g.lineWidth = 6;
    g.strokeRect(10, -4, 236, 1040);
    g.lineWidth = 2;
    g.strokeRect(24, -4, 208, 1040);
    g.fillStyle = "rgba(224,184,114,0.8)";
    for (let y = 40; y < 1024; y += 80) {
      g.save();
      g.translate(128, y);
      g.rotate(Math.PI / 4);
      g.fillRect(-14, -14, 28, 28);
      g.restore();
      g.fillStyle = "rgba(224,150,180,0.6)";
      g.beginPath();
      g.arc(128, y, 6, 0, 7);
      g.fill();
      g.fillStyle = "rgba(224,184,114,0.8)";
    }
    return finish(c, true);
  });
}

/** Round rug (concentric pastel rings). */
export function rugTexture(kind: "pink" | "lavender" | "rose"): THREE.CanvasTexture {
  return cachedBase(`rug-${kind}`, () => {
    const [c, g] = makeCanvas(512, 512);
    const palettes = {
      pink: ["#f6c3d6", "#fff1e6", "#e9a3be", "#e0bd7a"],
      lavender: ["#d9c9f4", "#fff1e6", "#bda4ea", "#e0bd7a"],
      rose: ["#d98aa5", "#ffe9dc", "#c5708f", "#e0bd7a"],
    }[kind];
    const rings = [256, 232, 200, 170, 120, 100, 60];
    rings.forEach((r, i) => {
      g.fillStyle = palettes[[3, 0, 1, 2, 0, 1, 2][i]];
      g.beginPath();
      g.arc(256, 256, r, 0, Math.PI * 2);
      g.fill();
    });
    g.strokeStyle = "#fff";
    g.globalAlpha = 0.55;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.arc(256 + Math.cos(a) * 185, 256 + Math.sin(a) * 185, 10, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    return finish(c, false);
  });
}

// ---------------------------------------------------------------- wallpaper
export const WALL_STYLES: Record<StyleName, { base: string; accent: string; trim: string }> = {
  cream: { base: "#fdf2e4", accent: "#e8c9a2", trim: "#fff8ee" },
  blush: { base: "#fbdbe6", accent: "#eeaccb", trim: "#fff4f0" },
  rose: { base: "#efbfd0", accent: "#d68aab", trim: "#fff0ea" },
  lavender: { base: "#e6dbf8", accent: "#bfa8ea", trim: "#fbf6ff" },
  ivory: { base: "#fff8ee", accent: "#ecd7c0", trim: "#fffaf3" },
};

function wallpaper(style: StyleName) {
  const { base, accent } = WALL_STYLES[style];
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = accent;
  g.globalAlpha = 0.35;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(256, 128);
  g.lineTo(128, 256);
  g.lineTo(0, 128);
  g.closePath();
  g.stroke();
  g.globalAlpha = 0.5;
  g.fillStyle = accent;
  const flower = (x: number, y: number, s: number) => {
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(x, y);
      g.rotate((i * Math.PI) / 2);
      g.beginPath();
      g.ellipse(0, -s, s * 0.45, s, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };
  flower(128, 128, 11);
  flower(0, 0, 9);
  flower(256, 0, 9);
  flower(0, 256, 9);
  flower(256, 256, 9);
  g.globalAlpha = 0.22;
  g.beginPath();
  g.arc(128, 0, 5, 0, 7);
  g.arc(128, 256, 5, 0, 7);
  g.arc(0, 128, 5, 0, 7);
  g.arc(256, 128, 5, 0, 7);
  g.fill();
  return finish(c);
}

export function wallpaperTexture(style: StyleName, lenM: number, heightM: number): THREE.CanvasTexture {
  return withRepeat(cachedBase(`wp-${style}`, () => wallpaper(style)), Math.max(0.5, lenM / 2), heightM / 2);
}

/** Subtle low-contrast pastel diamond & cross-star pattern matching the Memory Gallery's pink walls. */
export function galleryCeilingTexture(w: number, d: number): THREE.CanvasTexture {
  const base = cachedBase("gallery-ceil-pastel", () => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = "#fff1f6";
    g.fillRect(0, 0, 256, 256);

    // Subtle pastel rose-pink diagonal diamond lattice matching wall wallpaper
    g.strokeStyle = "#edb8cf";
    g.globalAlpha = 0.34;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(256, 128);
    g.lineTo(128, 256);
    g.lineTo(0, 128);
    g.closePath();
    g.stroke();

    // Cute 4-point cross-star motifs at centers and tile corners
    const drawCrossStar = (x: number, y: number, s: number, color: string, alpha: number) => {
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(x, y);
        g.rotate((i * Math.PI) / 2);
        g.beginPath();
        g.ellipse(0, -s, s * 0.42, s, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();
    };

    drawCrossStar(128, 128, 10, "#e9a8c5", 0.44);
    drawCrossStar(0, 0, 8, "#d7bff0", 0.4);
    drawCrossStar(256, 0, 8, "#d7bff0", 0.4);
    drawCrossStar(0, 256, 8, "#d7bff0", 0.4);
    drawCrossStar(256, 256, 8, "#d7bff0", 0.4);

    // Tiny delicate edge sparkle dots
    g.globalAlpha = 0.28;
    g.fillStyle = "#e6b4cc";
    for (const [dx, dy] of [
      [128, 0],
      [128, 256],
      [0, 128],
      [256, 128],
    ]) {
      g.beginPath();
      g.arc(dx, dy, 4.5, 0, Math.PI * 2);
      g.fill();
    }

    g.globalAlpha = 1;
    return finish(c);
  });
  return withRepeat(base, Math.max(1, w / 2.2), Math.max(1, d / 2.2));
}

/** Dreamy pastel lavender-and-pink skylight panel with delicate gold border flourishes & soft twinkling stars. */
export function skylightCenterTexture(): THREE.CanvasTexture {
  return cachedBase("gallery-skylight-pastel-sky", () => {
    const [c, g] = makeCanvas(512, 512);

    // Vertical & radial dreamy pastel sky wash: soft petal pink center fading into pastel lavender edge
    const bg = g.createLinearGradient(0, 0, 512, 512);
    bg.addColorStop(0, "#d8c4f4");
    bg.addColorStop(0.5, "#f3cde8");
    bg.addColorStop(1, "#d9c5f5");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 512);

    const glow = g.createRadialGradient(256, 256, 24, 256, 256, 280);
    glow.addColorStop(0, "rgba(255, 246, 251, 0.72)");
    glow.addColorStop(0.55, "rgba(252, 224, 241, 0.32)");
    glow.addColorStop(1, "rgba(205, 186, 242, 0.25)");
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 512);

    // Soft dreamy pastel clouds/mist
    const clouds: [number, number, number, number, string][] = [
      [130, 150, 95, 42, "rgba(255, 248, 253, 0.28)"],
      [375, 170, 88, 38, "rgba(255, 242, 250, 0.26)"],
      [165, 360, 105, 44, "rgba(255, 245, 252, 0.25)"],
      [355, 345, 92, 40, "rgba(255, 248, 253, 0.28)"],
      [256, 256, 130, 62, "rgba(255, 250, 254, 0.22)"],
    ];
    for (const [cx, cy, rx, ry, col] of clouds) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2);
      g.fill();
    }

    // Delicate painted gold inner reveal frame & corner flourishes
    g.strokeStyle = "rgba(222, 184, 108, 0.48)";
    g.lineWidth = 2.5;
    g.strokeRect(20, 20, 472, 472);
    g.strokeStyle = "rgba(222, 184, 108, 0.28)";
    g.lineWidth = 1.5;
    g.strokeRect(30, 30, 452, 452);

    // Subtle soft-glowing 4-point & 8-point stars and sparkles across the sky
    const drawSparkle = (x: number, y: number, r: number, alpha: number, halo = true) => {
      if (halo) {
        const h = g.createRadialGradient(x, y, 0, x, y, r * 1.45);
        h.addColorStop(0, `rgba(255, 245, 214, ${alpha * 0.65})`);
        h.addColorStop(1, "rgba(255, 245, 214, 0)");
        g.fillStyle = h;
        g.beginPath();
        g.arc(x, y, r * 1.45, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(255, 250, 232, ${alpha})`;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.26;
        if (i === 0) g.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
        else g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      g.closePath();
      g.fill();
    };

    const stars: [number, number, number, number][] = [
      [256, 256, 17, 0.85],
      [152, 138, 13, 0.78],
      [360, 142, 12, 0.75],
      [148, 372, 12, 0.75],
      [364, 368, 13, 0.78],
      [256, 108, 10, 0.68],
      [256, 404, 10, 0.68],
      [104, 256, 10, 0.68],
      [408, 256, 10, 0.68],
      [196, 198, 7, 0.62],
      [318, 206, 6.5, 0.58],
      [194, 314, 6.5, 0.58],
      [320, 310, 7, 0.62],
    ];
    for (const [sx, sy, sr, sa] of stars) drawSparkle(sx, sy, sr, sa);

    // Dainty twinkling pinpoint dots
    g.fillStyle = "rgba(255, 251, 240, 0.72)";
    for (const [px, py, pr] of [
      [88, 165, 2.2],
      [424, 185, 2.2],
      [94, 330, 2.0],
      [418, 326, 2.2],
      [212, 74, 2.0],
      [304, 82, 1.8],
      [204, 434, 1.8],
      [306, 438, 2.2],
    ]) {
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fill();
    }

    return finish(c, false);
  });
}

// ---------------------------------------------------------------- sprites
export function heartTexture(): THREE.CanvasTexture {
  return cachedBase("heart", () => {
    const [c, g] = makeCanvas(128, 128);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(64, 112);
    g.bezierCurveTo(8, 72, 6, 22, 40, 18);
    g.bezierCurveTo(54, 17, 62, 26, 64, 36);
    g.bezierCurveTo(66, 26, 74, 17, 88, 18);
    g.bezierCurveTo(122, 22, 120, 72, 64, 112);
    g.fill();
    return finish(c, false);
  });
}

export function glowTexture(): THREE.CanvasTexture {
  return cachedBase("glow", () => {
    const [c, g] = makeCanvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return finish(c, false);
  });
}

export function shadowTexture(): THREE.CanvasTexture {
  return cachedBase("blob", () => {
    const [c, g] = makeCanvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, "rgba(60,20,50,0.38)");
    grad.addColorStop(1, "rgba(60,20,50,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return finish(c, false);
  });
}

/** Rectangular halo glow used behind frames. */
export function haloTexture(): THREE.CanvasTexture {
  return cachedBase("halo", () => {
    const [c, g] = makeCanvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,200,225,0.95)");
    grad.addColorStop(0.5, "rgba(255,200,225,0.4)");
    grad.addColorStop(1, "rgba(255,200,225,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return finish(c, false);
  });
}

// ---------------------------------------------------------------- text
export interface TextLine {
  text: string;
  /** 0..1 vertical centre */
  y: number;
  /** font size as a fraction of canvas height */
  size: number;
  color?: string;
  family?: "script" | "serif" | "sans";
  weight?: string;
}

const FAMILIES = {
  script: "'Great Vibes','Brush Script MT','Segoe Script',cursive",
  serif: "'Cormorant Garamond',Georgia,'Times New Roman',serif",
  sans: "'Montserrat',system-ui,sans-serif",
};

export function drawTextCanvas(
  canvas: HTMLCanvasElement,
  lines: TextLine[],
  bg?: { fill: string; border?: string; radius?: number } | null
): void {
  const w = canvas.width;
  const h = canvas.height;
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, w, h);
  if (bg) {
    const r = (bg.radius ?? 0.12) * h;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, r);
    g.fillStyle = bg.fill;
    g.fill();
    if (bg.border) {
      g.lineWidth = Math.max(4, h * 0.025);
      g.strokeStyle = bg.border;
      g.stroke();
      g.lineWidth = Math.max(2, h * 0.008);
      g.beginPath();
      g.roundRect(6 + h * 0.05, 6 + h * 0.05, w - 12 - h * 0.1, h - 12 - h * 0.1, r * 0.7);
      g.stroke();
    }
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const l of lines) {
    g.font = `${l.weight ?? (l.family === "script" ? "400" : "600")} ${Math.round(l.size * h)}px ${FAMILIES[l.family ?? "serif"]}`;
    g.fillStyle = l.color ?? "#7a3d5f";
    g.fillText(l.text, w / 2, l.y * h, w * 0.92);
  }
}

export { rand as seededRandom };
