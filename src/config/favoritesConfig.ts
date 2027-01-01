/**
 * Vintage Music Lounge configuration note:
 * The Favorite Gallery Room has been transformed into the Vintage Music Lounge
 * featuring the interactive antique gramophone and playlist system (`src/config/musicConfig.ts`).
 * Keep `CURATED_FAVORITES` empty so no photo/picture frames appear in this room.
 */
import type { FrameStyle } from "./photoConfig.ts";

export interface FavoriteItemConfig {
  id: string;
  kind: "frame";
  category: string;
  title: string;
  subtitle: string;
  note: string;
  image: string;
  icon: string;
  style: FrameStyle;
  size: [number, number];
  scale: number;
  position: [number, number, number];
  rotation: [number, number, number];
}

export const CURATED_FAVORITES: FavoriteItemConfig[] = [];
