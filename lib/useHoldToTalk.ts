'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface UseHoldToTalkOptions {
  /** Only listen for Spacebar PTT when live session is active & connected */
  enabled: boolean;
  /** Hold duration in ms before the mic opens (default 2000ms = 2 seconds) */
  holdMs?: number;
  onStart: () => void;
  onStop: () => void;
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ((el as HTMLElement).isContentEditable) return true;
  if (el.closest?.('.monaco-editor')) return true;
  return false;
}

/**
 * Push-to-Talk hook: hold Spacebar (or mouse button) for `holdMs` (2.0s) to arm and open the mic,
 * keep holding while speaking, and release to immediately end the turn and trigger the AI response.
 */
export function useHoldToTalk({ enabled, holdMs = 1000, onStart, onStop }: UseHoldToTalkOptions) {
  const [holdProgress, setHoldProgress] = useState(0); // 0..100 during 2s charge
  const [isHolding, setIsHolding] = useState(false);
  const [isArmed, setIsArmed] = useState(false);

  const holdStartRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const armedRef = useRef(false);
  const callbacksRef = useRef({ onStart, onStop });
  callbacksRef.current = { onStart, onStop };

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    holdStartRef.current = null;
  }, []);

  const beginHold = useCallback(() => {
    if (!enabled || holdStartRef.current !== null || armedRef.current) return;
    holdStartRef.current = Date.now();
    setIsHolding(true);
    setHoldProgress(4);

    timerRef.current = setInterval(() => {
      if (holdStartRef.current === null) return;
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / holdMs) * 100));
      setHoldProgress(pct);
      if (elapsed >= holdMs) {
        clearTimer();
        armedRef.current = true;
        setIsArmed(true);
        setHoldProgress(100);
        callbacksRef.current.onStart();
      }
    }, 40);
  }, [clearTimer, enabled, holdMs]);

  const endHold = useCallback(() => {
    clearTimer();
    setIsHolding(false);
    setHoldProgress(0);
    if (armedRef.current) {
      armedRef.current = false;
      setIsArmed(false);
      callbacksRef.current.onStop();
    }
  }, [clearTimer]);

  // Global Spacebar listener (ignored when typing in inputs, textareas, or Monaco Editor)
  useEffect(() => {
    if (!enabled) {
      endHold();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (isEditableElement(document.activeElement)) return;
      // Blur focused buttons so Spacebar opens Push-to-Talk instead of re-clicking a button
      if (document.activeElement?.tagName === 'BUTTON') {
        (document.activeElement as HTMLElement).blur();
      }
      e.preventDefault();
      beginHold();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (holdStartRef.current !== null || armedRef.current) {
        e.preventDefault();
        endHold();
      }
    };

    const onBlur = () => endHold();

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      endHold();
    };
  }, [enabled, beginHold, endHold]);

  return {
    isHolding,
    isArmed,
    holdProgress,
    beginHold,
    endHold,
  };
}
