import * as THREE from "three";
import { EYE_HEIGHT, LAYOUT } from "../config/museumConfig.ts";
import { clamp01, damp, easeInOutCubic, easeOutCubic, normalizeAngleDelta, prefersReducedMotion } from "../utils/transitions.ts";
import { player } from "./player.ts";

export const BASE_FOV = 70;
const CAKE_TOTAL_S = 5.0;

const camState = {
  // Subtle doorway entry breath
  doorGlideActive: false,
  doorGlideT: 0,
  // Room arrival / spawn settle
  settleActive: false,
  settleT: 0,
  // Birthday cake inspection framing
  cakeActive: false,
  cakeT: 0,
  cakeTargetYaw: 0,
  cakeTargetPitch: -0.12,
  cakeUserOverrodeLook: false,
  cakeEnvelope: 0,
};

export function triggerDoorGlide(): void {
  if (prefersReducedMotion()) return;
  camState.doorGlideActive = true;
  camState.doorGlideT = 0;
}

export function triggerArrivalSettle(): void {
  if (prefersReducedMotion()) return;
  camState.settleActive = true;
  camState.settleT = 0;
}

export function startCakeCameraTransition(): void {
  const dx = LAYOUT.cake.x - player.x;
  const dz = LAYOUT.cake.z - player.z;
  const horiz = Math.hypot(dx, dz);
  camState.cakeTargetYaw = Math.atan2(-dx, -dz);
  // Frame the tiered cake & candle flames cleanly below the top CelebrationOverlay card.
  camState.cakeTargetPitch = Math.max(-0.36, Math.min(-0.05, Math.atan2(1.36 - EYE_HEIGHT, Math.max(1.0, horiz))));
  camState.cakeActive = true;
  camState.cakeT = 0;
  camState.cakeUserOverrodeLook = false;
}

export function resetCameraTransitions(camera?: THREE.Camera): void {
  camState.doorGlideActive = false;
  camState.doorGlideT = 0;
  camState.settleActive = false;
  camState.settleT = 0;
  camState.cakeActive = false;
  camState.cakeT = 0;
  camState.cakeEnvelope = 0;
  if (camera && "fov" in camera) {
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.fov !== BASE_FOV) {
      persp.fov = BASE_FOV;
      persp.updateProjectionMatrix();
    }
  }
}

export interface CameraTransitionSample {
  yOffset: number;
}

/**
 * Advances active camera transitions and applies subtle FOV / height easing.
 * Returns vertical camera offset in metres; never introduces sudden jumps or spin.
 */
export function stepCameraTransitions(
  camera: THREE.Camera,
  dt: number,
  celebrating: boolean,
  lookDeltaMag: number
): CameraTransitionSample {
  const reduced = prefersReducedMotion();
  let fovOffset = 0;
  let yOffset = 0;

  // ---- Cake inspection gentle framing & zoom ----
  if (celebrating) {
    camState.cakeT += dt;
    if (lookDeltaMag > 1.5) camState.cakeUserOverrodeLook = true;

    if (!camState.cakeUserOverrodeLook && camState.cakeT < 2.2) {
      const yawDelta = normalizeAngleDelta(camState.cakeTargetYaw - player.yaw);
      const pitchDelta = camState.cakeTargetPitch - player.pitch;
      const rate = reduced ? 6 : 3.2;
      player.yaw += yawDelta * (1 - Math.exp(-rate * dt));
      player.pitch += pitchDelta * (1 - Math.exp(-rate * dt));
    }

    if (!reduced) {
      const enterK = easeInOutCubic(camState.cakeT / 1.05);
      const exitK = camState.cakeT > 3.7 ? 1 - easeInOutCubic((camState.cakeT - 3.7) / (CAKE_TOTAL_S - 3.7)) : 1;
      const targetEnv = clamp01(enterK * exitK);
      camState.cakeEnvelope = damp(camState.cakeEnvelope, targetEnv, 10, dt);
    }
  } else {
    if (camState.cakeActive && !celebrating) {
      camState.cakeActive = false;
    }
    if (camState.cakeEnvelope > 0.001) {
      camState.cakeEnvelope = damp(camState.cakeEnvelope, 0, 8, dt);
    } else {
      camState.cakeEnvelope = 0;
    }
  }

  if (camState.cakeEnvelope > 0.001) {
    fovOffset += -7.2 * camState.cakeEnvelope;
    yOffset += -0.065 * camState.cakeEnvelope;
  }

  // ---- Gentle doorway threshold breath ----
  if (camState.doorGlideActive) {
    camState.doorGlideT += dt;
    const u = camState.doorGlideT / 0.58;
    if (u >= 1) {
      camState.doorGlideActive = false;
    } else {
      const w = Math.sin(Math.PI * u);
      fovOffset += -1.6 * w;
      yOffset += -0.022 * w;
    }
  }

  // ---- Subtle arrival settle after room teleport or museum entrance ----
  if (camState.settleActive) {
    camState.settleT += dt;
    const u = camState.settleT / 0.72;
    if (u >= 1) {
      camState.settleActive = false;
    } else {
      const w = 1 - easeOutCubic(u);
      fovOffset += 3.2 * w;
      yOffset += 0.02 * w;
    }
  }

  if ("fov" in camera) {
    const persp = camera as THREE.PerspectiveCamera;
    const targetFov = BASE_FOV + fovOffset;
    if (Math.abs(persp.fov - targetFov) > 0.002 || (fovOffset === 0 && persp.fov !== BASE_FOV)) {
      persp.fov = targetFov;
      persp.updateProjectionMatrix();
    }
  }

  return { yOffset };
}
