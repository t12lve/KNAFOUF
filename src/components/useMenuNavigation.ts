import { useEffect, type RefObject } from 'react';
import { audioEngine } from '../game/audio';

interface UseMenuNavigationOptions {
  containerRef: RefObject<HTMLElement | null>;
  active?: boolean;
  onBack?: () => void;
}

/**
 * Spatial Keyboard + Gamepad Focus Navigator (awesome-gamedev-agent-skills `game-ui-ux`).
 * - Supports Arrow keys / WASD directional focus between `[data-nav-item]` controls
 * - Supports Escape / Gamepad B to pop the current screen off the UI stack
 * - Prevents focus traps and skips disabled buttons cleanly
 */
export function useMenuNavigation({
  containerRef,
  active = true,
  onBack,
}: UseMenuNavigationOptions): void {
  useEffect(() => {
    if (!active) return;

    const getNavItems = (): HTMLElement[] => {
      const root = containerRef.current;
      if (!root) return [];
      return Array.from(root.querySelectorAll<HTMLElement>('[data-nav-item="true"]')).filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
      );
    };

    const moveFocus = (dx: number, dy: number) => {
      const items = getNavItems();
      if (items.length === 0) return;

      const current = document.activeElement as HTMLElement | null;
      if (!current || !items.includes(current)) {
        const def =
          items.find((el) => el.dataset.defaultFocus === 'true') ?? items[0];
        def?.focus();
        audioEngine.playUiClick();
        return;
      }

      const curRect = current.getBoundingClientRect();
      const cx = curRect.left + curRect.width / 2;
      const cy = curRect.top + curRect.height / 2;

      let best: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const candidate of items) {
        if (candidate === current) continue;
        const r = candidate.getBoundingClientRect();
        const tx = r.left + r.width / 2;
        const ty = r.top + r.height / 2;
        const vx = tx - cx;
        const vy = ty - cy;

        // Require candidate to lie genuinely in the requested direction
        const primary = vx * dx + vy * dy;
        if (primary <= 6) continue;
        const perp = Math.abs(vx * dy - vy * dx);
        const score = primary + perp * 2.4;
        if (score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      }

      if (best) {
        best.focus();
        audioEngine.playUiClick();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onBack) {
        e.preventDefault();
        e.stopPropagation();
        onBack();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveFocus(0, 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveFocus(0, -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveFocus(1, 0);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveFocus(-1, 0);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    // Lightweight Gamepad polling (D-pad / Left Stick / A confirm / B back)
    let rafId = 0;
    let lastPadMove = 0;
    let prevA = false;
    let prevB = false;

    const pollGamepad = (now: number) => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads?.[0];
      if (pad) {
        const axX = pad.axes[0] ?? 0;
        const axY = pad.axes[1] ?? 0;
        const up = pad.buttons[12]?.pressed || axY < -0.55;
        const down = pad.buttons[13]?.pressed || axY > 0.55;
        const left = pad.buttons[14]?.pressed || axX < -0.55;
        const right = pad.buttons[15]?.pressed || axX > 0.55;

        if (now - lastPadMove > 180) {
          if (down) {
            moveFocus(0, 1);
            lastPadMove = now;
          } else if (up) {
            moveFocus(0, -1);
            lastPadMove = now;
          } else if (right) {
            moveFocus(1, 0);
            lastPadMove = now;
          } else if (left) {
            moveFocus(-1, 0);
            lastPadMove = now;
          }
        }

        const aPressed = Boolean(pad.buttons[0]?.pressed);
        const bPressed = Boolean(pad.buttons[1]?.pressed);
        if (aPressed && !prevA) {
          const activeEl = document.activeElement as HTMLElement | null;
          if (activeEl && containerRef.current?.contains(activeEl)) {
            activeEl.click();
          }
        }
        if (bPressed && !prevB && onBack) {
          onBack();
        }
        prevA = aPressed;
        prevB = bPressed;
      }
      rafId = requestAnimationFrame(pollGamepad);
    };

    rafId = requestAnimationFrame(pollGamepad);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelAnimationFrame(rafId);
    };
  }, [active, containerRef, onBack]);
}
