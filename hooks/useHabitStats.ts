'use client';

import { useMemo } from 'react';
import { Habit, HabitCheck, Task, TimeEntry } from '@/types';
import { buildHabitStats } from '@/lib/habits';
import { DISCARD_UNDER_SECONDS } from './useTimeEntries';

/** Habit days, including the running timer (refreshed once a minute, not every second) */
export function useHabitStats(
  habits: Habit[],
  checks: HabitCheck[],
  tasks: Task[],
  entries: TimeEntry[],
  runningTaskId: string | null,
  elapsedSeconds: number
) {
  // A start this short may still be discarded as accidental, so it doesn't count yet
  const liveSeconds =
    elapsedSeconds < DISCARD_UNDER_SECONDS ? 0 : Math.max(1, Math.floor(elapsedSeconds / 60) * 60);

  return useMemo(
    () =>
      buildHabitStats(
        habits,
        checks,
        tasks,
        entries,
        runningTaskId ? { taskId: runningTaskId, seconds: liveSeconds } : null
      ),
    [habits, checks, tasks, entries, runningTaskId, liveSeconds]
  );
}
