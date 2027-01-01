import { LAYOUT } from "../config/museumConfig.ts";

/**
 * The visitor. There is NO player model — this is only the position/orientation
 * of the first-person camera (the visitor's eyes) and the collision cylinder.
 */
export const player: {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  bobPhase: number;
  bobAmount: number;
  lockedPos: { x: number; z: number } | null;
} = {
  x: LAYOUT.spawn.x as number,
  z: LAYOUT.spawn.z as number,
  yaw: LAYOUT.spawn.yaw as number,
  pitch: 0,
  vx: 0,
  vz: 0,
  bobPhase: 0,
  bobAmount: 0,
  lockedPos: null,
};

/** Capture and lock the player's exact standing coordinates while zeroing momentum. */
export function lockPlayerPosition(): { x: number; z: number } {
  const anchor = { x: player.x, z: player.z };
  player.lockedPos = anchor;
  player.vx = 0;
  player.vz = 0;
  player.bobAmount = 0;
  return anchor;
}

/** Release the celebration standing lock and restore normal movement immediately. */
export function unlockPlayerPosition(): void {
  if (!player.lockedPos) return;
  player.lockedPos = null;
  player.vx = 0;
  player.vz = 0;
}

export function teleportPlayer(x: number, z: number, yaw: number): void {
  player.lockedPos = null;
  player.x = x;
  player.z = z;
  player.yaw = yaw;
  player.pitch = 0;
  player.vx = 0;
  player.vz = 0;
}

export function resetPlayer(): void {
  teleportPlayer(LAYOUT.spawn.x, LAYOUT.spawn.z, LAYOUT.spawn.yaw);
}
