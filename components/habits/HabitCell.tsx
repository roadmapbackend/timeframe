import React from 'react';
import { Habit } from '@/types';
import { HabitDay, shadeLevel } from '@/lib/habits';
import { shadeBackground } from '@/lib/habitColors';
import { formatDayLabel, formatReadableDuration } from '@/lib/utils';

/* One day of one habit: darker for more time, a dot for a tick, an outline for too little time. */
export function HabitCell({ day, busySeconds }: { day: HabitDay; busySeconds: number }) {
  const level = shadeLevel(day, busySeconds);
  return (
    <span
      className="flex h-full w-full items-center justify-center rounded-[3px]"
      style={{
        background: shadeBackground(level),
        boxShadow:
          day.state === 'partial'
            ? 'inset 0 0 0 1.5px color-mix(in oklab, var(--habit) 60%, transparent)'
            : undefined,
      }}
    >
      {day.checked && day.seconds === 0 && (
        <span className="w-1 h-1 rounded-full bg-foreground" aria-hidden="true" />
      )}
    </span>
  );
}

export function describeHabitDay(habit: Habit, dayKey: string, day: HabitDay): string {
  const parts = [
    day.seconds > 0 ? formatReadableDuration(day.seconds) : null,
    day.checked ? 'ticked' : null,
    day.state === 'partial' ? `under the ${formatReadableDuration(habit.min_seconds)} minimum` : null,
  ].filter(Boolean);
  return `${formatDayLabel(dayKey)}: ${parts.length ? parts.join(', ') : 'not done'}`;
}
