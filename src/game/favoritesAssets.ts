/**
 * Optional image loading & curated pastel card artwork for the Favorite Gallery Room.
 * Custom photos added to `public/assets/favorites/` are loaded automatically; when an
 * optional image is not yet present, clean pastel-and-gold artwork is displayed instead.
 */
import * as THREE from "three";
import { CURATED_FAVORITES, type FavoriteItemConfig } from "../config/favoritesConfig.ts";
import { getState } from "./store.ts";

const loaded = new Map<string, HTMLImageElement>();
const textures = new Map<string, THREE.Texture>();

export function preloadFavorites(): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  return Promise.all(
    CURATED_FAVORITES.filter((f) => f.kind === "frame" || Boolean(f.image)).map(
      (f) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (img.naturalWidth > 0) loaded.set(f.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = f.image;
        })
    )
  ).then(() => undefined);
}

export function getRealFavoriteSrc(item: FavoriteItemConfig): string | null {
  return loaded.has(item.id) ? item.image : null;
}

function drawFavoriteCard(item: FavoriteItemConfig, w = 800, h = 580): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;

  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#fffefb");
  grad.addColorStop(0.55, "#fff8f1");
  grad.addColorStop(1, "#fdf1f5");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Soft pastel bokeh bubbles
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${0.22 + (i % 3) * 0.1})`;
    g.beginPath();
    g.arc(((i * 193 + 67) % w), ((i * 127 + 49) % h), 34 + ((i * 29) % 58), 0, Math.PI * 2);
    g.fill();
  }

  // Ornate champagne-gold double border
  g.strokeStyle = "rgba(217, 179, 106, 0.78)";
  g.lineWidth = 6;
  g.strokeRect(24, 24, w - 48, h - 48);
  g.lineWidth = 2;
  g.strokeRect(38, 38, w - 76, h - 76);

  // Category pill badge
  g.textAlign = "center";
  g.fillStyle = "#9c547b";
  g.font = "700 22px 'Cormorant Garamond', Georgia, serif";
  g.fillText(item.category.toUpperCase(), w / 2, 118);

  // Decorative emblem circle
  g.fillStyle = "rgba(255, 255, 255, 0.72)";
  g.beginPath();
  g.arc(w / 2, 222, 54, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(217, 179, 106, 0.72)";
  g.lineWidth = 3;
  g.stroke();

  g.font = "52px 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif";
  g.fillText(item.icon, w / 2, 240);

  g.fillStyle = "#8a3d68";
  g.font = "italic 700 44px 'Cormorant Garamond', Georgia, serif";
  g.fillText(item.title, w / 2, 344, w - 120);

  g.fillStyle = "#7a536b";
  g.font = "500 24px Georgia, serif";
  g.fillText(item.subtitle, w / 2, 396, w - 140);

  g.fillStyle = "#9f7a8e";
  g.font = "18px system-ui, sans-serif";
  g.fillText(`Add ${item.image.replace("assets/", "public/assets/")}`, w / 2, h - 56);

  return c;
}

export function getFavoriteTexture(item: FavoriteItemConfig): THREE.Texture {
  const cached = textures.get(item.id);
  if (cached) return cached;
  const img = loaded.get(item.id);
  const [fw, fh] = item.size ?? [1.3, 0.95];
  let tex: THREE.Texture;
  if (img) {
    tex = new THREE.Texture(img);
    const frameAspect = fw / fh;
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
    tex = new THREE.CanvasTexture(drawFavoriteCard(item, 768, Math.round(768 * (fh / fw))));
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = getState().settings.quality === "low" ? 2 : 8;
  tex.needsUpdate = true;
  textures.set(item.id, tex);
  return tex;
}
