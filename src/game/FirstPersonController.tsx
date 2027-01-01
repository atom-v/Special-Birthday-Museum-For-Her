/**
 * First-person camera + movement controller.
 *
 * The camera IS the visitor's eyes: no avatar, no skeleton, no third-person view.
 * - Pointer lock mouse-look (yaw/pitch only, pitch clamped, roll always 0).
 * - Frame-rate independent, normalised, smoothly accelerated movement.
 * - Collision handled by CollisionWorld (circle vs. walls/furniture, sub-stepped).
 * - Gentle optional head-bob (vertical only).
 */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { audio } from "../audio/AudioManager.ts";
import { EYE_HEIGHT, PLAYER_RADIUS, getRoomAt } from "../config/museumConfig.ts";
import { noteLockError, noteLockSuccess, setCanvasElement, isSkipLockLossPause } from "./actions.ts";
import { resetCameraTransitions, startCakeCameraTransition, stepCameraTransitions } from "./cameraTransitions.ts";
import { collisionWorld } from "./CollisionWorld.ts";
import { clearInput, input } from "./input.ts";
import { lockPlayerPosition, player, unlockPlayerPosition } from "./player.ts";
import { isRoomTransitionBlocking, triggerDoorwayPulse } from "./roomTransition.ts";
import { getState, isActive, setState } from "./store.ts";

const WALK_SPEED = 3.0; // m/s
const RUN_SPEED = 5.2; // m/s
const MAX_PITCH = 1.35; // ~77°
const MOUSE_RAD_PER_PX = 0.0022;
const TOUCH_RAD_PER_PX = 0.0042;

/** Advance player positional movement (or pin exact standing coordinates while locked for "A_Gentle_Smile"). */
export function stepFirstPersonMovement(
  active: boolean,
  dt: number,
  celebrating: boolean,
  songPlaying: boolean
): { canMove: boolean; moved: number; bob: number } {
  const s = getState();

  if (songPlaying) {
    if (!player.lockedPos) lockPlayerPosition();
  } else if (player.lockedPos) {
    unlockPlayerPosition();
  }

  if (songPlaying || celebrating) {
    // Freeze positional inputs & horizontal drift while keeping mouse/touch look-around smooth.
    input.joyX = 0;
    input.joyY = 0;
    input.run = false;
    player.vx = 0;
    player.vz = 0;
    player.bobAmount = 0;
    if (player.lockedPos) {
      player.x = player.lockedPos.x;
      player.z = player.lockedPos.z;
    }
    return { canMove: false, moved: 0, bob: 0 };
  }

  let ix = 0; // right
  let iz = 0; // forward
  const canMove = active;
  if (canMove) {
    const k = input.keys;
    if (k.has("KeyW") || k.has("ArrowUp")) iz += 1;
    if (k.has("KeyS") || k.has("ArrowDown")) iz -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
    if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
    ix += input.joyX;
    iz += input.joyY;
    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }
  }
  const running = canMove && (input.keys.has("ShiftLeft") || input.keys.has("ShiftRight") || input.run);
  const speed = running ? RUN_SPEED : WALK_SPEED;

  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  // forward = (-sin, -cos), right = (cos, -sin)
  const tvx = (-sin * iz + cos * ix) * speed;
  const tvz = (-cos * iz - sin * ix) * speed;
  const accel = 1 - Math.exp(-dt * (ix !== 0 || iz !== 0 ? 11 : 14));
  player.vx += (tvx - player.vx) * accel;
  player.vz += (tvz - player.vz) * accel;
  if (Math.abs(player.vx) < 0.005) player.vx = 0;
  if (Math.abs(player.vz) < 0.005) player.vz = 0;

  const bx = player.x;
  const bz = player.z;
  if (player.vx !== 0 || player.vz !== 0) {
    collisionWorld.move(player, player.vx * dt, player.vz * dt, PLAYER_RADIUS);
  }
  const moved = Math.hypot(player.x - bx, player.z - bz) / Math.max(dt, 1e-4);

  const bobTarget = s.settings.headBob && canMove && moved > 0.4 ? 1 : 0;
  player.bobAmount += (bobTarget - player.bobAmount) * (1 - Math.exp(-dt * 8));
  player.bobPhase += moved * dt * 2.3;
  const bob = Math.sin(player.bobPhase * 2) * 0.018 * player.bobAmount * Math.min(1, moved / WALK_SPEED);
  return { canMove, moved, bob };
}

export function FirstPersonController() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const wasCelebrating = useRef(false);
  const strideRef = useRef(0);
  const lastStepRef = useRef(-1);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    const el = gl.domElement;
    setCanvasElement(el);

    const onLockChange = () => {
      const locked = document.pointerLockElement === el;
      const prev = getState().locked;
      setState({ locked });
      if (locked) {
        noteLockSuccess();
        (document.activeElement as HTMLElement | null)?.blur?.();
      } else if (prev) {
        clearInput();
        const s = getState();
        // Lock was lost unexpectedly (browser ESC, focus change, etc.).
        // Pause the game — but skip if we're in a managed resume/overlay-close.
        if (s.phase === "playing" && s.overlay === "none" && !s.showSettings && !isSkipLockLossPause()) {
          setState({ paused: true });
        }
      }
    };
    const onLockError = () => noteLockError();

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== el) return;
      // Ignore the occasional huge spurious delta some browsers emit.
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      input.lookDX += e.movementX;
      input.lookDY += e.movementY;
    };

    // Drag-to-look fallback (only active when dragMode is permanently set due to
    // pointer lock being unavailable in the environment, e.g. sandboxed iframe).
    let dragging = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && getState().dragMode) dragging = true;
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        input.lookDX += e.movementX;
        input.lookDY += e.movementY;
      }
    };
    const onUp = () => {
      dragging = false;
    };

    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("pointerlockerror", onLockError);
    document.addEventListener("mousemove", onMouseMove);
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("blur", clearInput);
    return () => {
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("pointerlockerror", onLockError);
      document.removeEventListener("mousemove", onMouseMove);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("blur", clearInput);
      setCanvasElement(null);
      resetCameraTransitions(camera);
      if (document.pointerLockElement === el) document.exitPointerLock();
    };
  }, [camera, gl]);

  // Runs before InteractionManager (priority < 0 does not disable auto-render).
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = getState();
    const blocking = isRoomTransitionBlocking();
    const active = isActive(s) && !blocking;
    const celebrating = s.celebration === "playing";

    if (celebrating && !wasCelebrating.current) {
      startCakeCameraTransition();
    }
    wasCelebrating.current = celebrating;

    // ---- look ----
    const lookDeltaMag = active ? Math.hypot(input.lookDX, input.lookDY) : 0;
    if (active) {
      const k = (s.isTouch ? TOUCH_RAD_PER_PX : MOUSE_RAD_PER_PX) * s.settings.sensitivity;
      player.yaw -= input.lookDX * k;
      player.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, player.pitch - input.lookDY * k));
      if (player.yaw > Math.PI * 4 || player.yaw < -Math.PI * 4) player.yaw %= Math.PI * 2;
    }
    input.lookDX = 0;
    input.lookDY = 0;

    // ---- positional movement (locked in place while "A_Gentle_Smile" or cake burst is active) ----
    const songPlaying = audio.isBirthdaySongActive();
    const { canMove, moved, bob } = stepFirstPersonMovement(active, dt, celebrating, songPlaying);

    const { yOffset } = stepCameraTransitions(camera, dt, celebrating, lookDeltaMag);

    camera.position.set(player.x, EYE_HEIGHT + bob + yOffset, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    camera.updateMatrixWorld();

    // ---- which room are we in (HUD + smooth doorway transition) ----
    const room = getRoomAt(player.x, player.z);
    if (canMove && moved > 0.55 && room && s.phase === "playing") {
      strideRef.current += moved * dt * 0.68;
      const stepIdx = Math.floor(strideRef.current);
      if (stepIdx !== lastStepRef.current) {
        lastStepRef.current = stepIdx;
        audio.playSfx("footstep", { floor: room.floor });
      }
    } else {
      strideRef.current = 0;
      lastStepRef.current = -1;
    }

    if (room && room.id !== s.roomId) {
      setState({ roomId: room.id });
      triggerDoorwayPulse();
      if (s.phase === "playing") audio.playSfx("roomEnter");
    }
  }, -2);

  return null;
}
