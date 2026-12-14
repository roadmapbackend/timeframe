'use client';

import React from 'react';
import { Habit } from '@/types';
import { HabitStats } from '@/lib/habits';
import { habitHue, shadeBackground } from '@/lib/habitColors';
import { formatDayLabel } from '@/lib/utils';
import { CalendarGrid } from './CalendarGrid';

interface HabitOverviewGridProps {
  habits: Habit[];
  stats: HabitStats;
  weeks: string[][];
  today: string;
  selectedDay: string;
  /** Show only this habit's days */
  highlightId: string | null;
  onSelectDay: (day: string) => void;
}

const MAX_STRIPES = 4;

/* All habits in one grid. Colour says which habit; shades are left to the habit's own grid. */
export function HabitOverviewGrid({
  habits,
  stats,
  weeks,
  today,
  selectedDay,
  highlightId,
  onSelectDay,
}: HabitOverviewGridProps) {
  const doneOn = (day: string) => habits.filter((h) => stats.doneDays.get(h.id)?.has(day));

  return (
    <CalendarGrid
      weeks={weeks}
      today={today}
      selectedDay={selectedDay}
      label="All habits by day"
      onSelectDay={onSelectDay}
      describeDay={(day) => {
        const done = doneOn(day);
        return `${formatDayLabel(day)}: ${done.length ? done.map((h) => h.name).join(', ') : 'nothing done'}`;
      }}
      renderDay={(day) => {
        const done = doneOn(day).filter((h) => !highlightId || h.id === highlightId);
        const hasMore = done.length > MAX_STRIPES;
        const shown = hasMore ? done.slice(0, MAX_STRIPES - 1) : done;
        return (
          <span className="flex h-full w-full" style={{ background: shadeBackground(0) }}>
            {shown.map((h) => (
              <span
                key={h.id}
                className="habit-hue flex-1"
                style={{ ...habitHue(h.color), background: 'var(--habit)' }}
              />
            ))}
            {hasMore && <span className="flex-1 bg-foreground/45" />}
          </span>
        );
      }}
    />
  );
}
