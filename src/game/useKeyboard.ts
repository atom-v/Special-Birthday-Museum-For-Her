import { useEffect } from "react";
import { closeOverlay, closeSettings, pauseGame, resumeGame } from "./actions.ts";
import { tryInteract } from "./InteractionManager.tsx";
import { clearInput, input, MOVE_KEYS } from "./input.ts";
import { getState, isActive, setState, updateSettings } from "./store.ts";

/** Global keyboard bridge. Ignores text fields and never moves the player while a menu/overlay is open. */
export function useKeyboard(): void {
  useEffect(() => {
    const isTyping = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el || !el.tagName) return false;
      if (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return true;
      return el.tagName === "INPUT" && (el as HTMLInputElement).type !== "range";
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const s = getState();
      if (s.phase !== "playing") return;
      if (isTyping(e.target)) return;

      if (e.code === "Escape") {
        if (s.overlay !== "none") {
          // Close photo/video/final overlay and return to game immediately.
          closeOverlay(false /* keyboard-initiated: use silent re-lock */);
        } else if (s.showSettings) {
          closeSettings();
        } else {
          // ESC toggles pause:
          //   • Playing (locked) → pause and release pointer lock.
          //   • Paused / pointer released → resume and re-lock silently.
          if (s.paused || !s.locked) {
            resumeGame();
          } else {
            pauseGame();
          }
        }
        return;
      }

      if (e.code === "KeyM" && !e.repeat) {
        updateSettings({ muted: !s.settings.muted });
        return;
      }

      if (e.code === "KeyE" && !e.repeat && (s.overlay === "photo" || s.overlay === "gift" || s.overlay === "favorite")) {
        closeOverlay(false);
        return;
      }

      if (!isActive(s)) return;

      if (MOVE_KEYS.has(e.code)) {
        input.keys.add(e.code);
        if (e.code.startsWith("Arrow")) e.preventDefault();
      } else if (e.code === "KeyE" && !e.repeat) {
        tryInteract();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      input.keys.delete(e.code);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInput);
    const onVis = () => {
      if (document.hidden) {
        clearInput();
        const s = getState();
        if (s.phase === "playing" && s.overlay === "none" && !s.showSettings && (s.isTouch || s.dragMode)) setState({ paused: true });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
}
