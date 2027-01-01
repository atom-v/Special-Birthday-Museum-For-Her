/**
 * Photo loading + replaceable placeholders.
 *
 * Real photos are loaded from `public/assets/photos/`. When one is missing, a
 * clearly-labelled generated placeholder is used instead — the app never crashes
 * and a placeholder is never presented as a real photograph.
 */
import * as THREE from "three";
import { photos, type PhotoConfig } from "../config/photoConfig.ts";
import { getState } from "./store.ts";

const loaded = new Map<string, HTMLImageElement>();
const placeholderURLs = new Map<string, string>();
const textures = new Map<string, THREE.Texture>();

export function preloadPhotos(onEach?: () => void): Promise<void> {
  return Promise.all(
    photos.map(
      (p) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (img.naturalWidth > 0) loaded.set(p.id, img);
            onEach?.();
            resolve();
          };
          img.onerror = () => {
            onEach?.();
            resolve();
          };
          img.src = p.image;
        })
    )
  ).then(() => undefined);
}

export function hasRealPhoto(p: PhotoConfig): boolean {
  return loaded.has(p.id);
}

/** Return the preloaded HTMLImageElement for a configured photo ID if already loaded. */
export function getLoadedPhotoImage(photoId: string): HTMLImageElement | undefined {
  return loaded.get(photoId);
}

function drawPlaceholder(p: PhotoConfig, w = 960, h = 720): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const n = Number(p.id.slice(-2));
  const hue = (n * 37) % 360;
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, `hsl(${(hue + 320) % 360} 80% 90%)`);
  grad.addColorStop(1, `hsl(${(hue + 270) % 360} 70% 86%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // soft decorative circles
  for (let i = 0; i < 7; i++) {
    g.fillStyle = `hsla(${(hue + i * 40) % 360}, 80%, 96%, 0.45)`;
    g.beginPath();
    g.arc(((i * 211 + n * 53) % w), ((i * 137 + n * 29) % h), 60 + ((i * 37) % 90), 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "rgba(190,140,90,0.55)";
  g.lineWidth = 6;
  g.strokeRect(26, 26, w - 52, h - 52);
  g.textAlign = "center";
  g.fillStyle = "#7a4a68";
  g.font = "italic 600 54px Georgia, 'Times New Roman', serif";
  g.fillText("Photo placeholder", w / 2, h / 2 - 50);
  g.font = "700 120px Georgia, serif";
  g.fillStyle = "#b25a86";
  g.fillText(String(n).padStart(2, "0"), w / 2, h / 2 + 70);
  g.font = "28px system-ui, sans-serif";
  g.fillStyle = "#7a4a68";
  g.fillText(`Add ${p.image.replace("assets/", "public/assets/")}`, w / 2, h / 2 + 130);
  return c;
}

/** URL to show in the 2-D photo viewer. */
export function getPhotoSrc(p: PhotoConfig): string {
  if (loaded.has(p.id)) return p.image;
  let url = placeholderURLs.get(p.id);
  if (!url) {
    url = drawPlaceholder(p).toDataURL("image/jpeg", 0.85);
    placeholderURLs.set(p.id, url);
  }
  return url;
}

/** Texture for the 3-D frame (cover-fitted to the frame aspect). */
export function getPhotoTexture(p: PhotoConfig): THREE.Texture {
  const cached = textures.get(p.id);
  if (cached) return cached;
  const img = loaded.get(p.id);
  const lowQuality = getState().settings.quality === "low";
  let tex: THREE.Texture;
  if (img) {
    if (lowQuality && Math.max(img.naturalWidth, img.naturalHeight) > 1024) {
      const k = 1024 / Math.max(img.naturalWidth, img.naturalHeight);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      tex = new THREE.CanvasTexture(c);
    } else {
      tex = new THREE.Texture(img);
    }
    const frameAspect = p.size[0] / p.size[1];
    const imgAspect = img.naturalWidth / img.naturalHeight;
    if (imgAspect > frameAspect) {
      const k = frameAspect / imgAspect;
      tex.repeat.set(k, 1);
      tex.offset.set((1 - k) / 2, 0);
    } else {
      const k = imgAspect / frameAspect;
      tex.repeat.set(1, k);
      tex.offset.set(0, (1 - k) / 2);
    }
  } else {
    tex = new THREE.CanvasTexture(drawPlaceholder(p, 640, Math.round(640 * (p.size[1] / p.size[0]))));
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = lowQuality ? 2 : 4;
  tex.needsUpdate = true;
  textures.set(p.id, tex);
  return tex;
}
