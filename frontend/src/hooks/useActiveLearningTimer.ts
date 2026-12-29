import { useEffect, useRef } from 'react';
import { api } from '../services/api';

interface HeartbeatOptions {
  enabled: boolean;
  lessonId?: string;
  onGoalCompleted?: (diamondsEarned: number) => void;
}

/**
 * Tracks actual active learning time (only ticks when tab is visible and user interacted recently).
 */
export function useActiveLearningTimer({ enabled, lessonId, onGoalCompleted }: HeartbeatOptions) {
  const lastActivityRef = useRef<number>(Date.now());
  const accumulatedSecRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true });

    const tickInterval = window.setInterval(() => {
      const isVisible = document.visibilityState === 'visible';
      const recentlyActive = Date.now() - lastActivityRef.current < 45_000;
      if (isVisible && recentlyActive) {
        accumulatedSecRef.current += 5;
      }
    }, 5000);

    const flushInterval = window.setInterval(async () => {
      const secondsToSend = accumulatedSecRef.current;
      if (secondsToSend <= 0) return;
      accumulatedSecRef.current = 0;
      try {
        const res = await api.post<{
          goalJustCompleted: boolean;
          diamondsEarned: number;
        }>('/learning-activity/heartbeat', {
          seconds: Math.min(60, secondsToSend),
          lessonId,
        });
        if (res.goalJustCompleted && onGoalCompleted) {
          onGoalCompleted(res.diamondsEarned);
        }
      } catch {
        // Silently ignore transient network hiccups
      }
    }, 15_000);

    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('scroll', markActive);
      clearInterval(tickInterval);
      clearInterval(flushInterval);

      if (accumulatedSecRef.current > 0) {
        const leftover = Math.min(60, accumulatedSecRef.current);
        accumulatedSecRef.current = 0;
        api.post('/learning-activity/heartbeat', { seconds: leftover, lessonId }).catch(() => {});
      }
    };
  }, [enabled, lessonId, onGoalCompleted]);
}
