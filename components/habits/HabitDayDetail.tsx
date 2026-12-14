'use client';

import React from 'react';
import { Habit } from '@/types';
import { HabitStats } from '@/lib/habits';
import { habitHue } from '@/lib/habitColors';
import { formatDayLabel, formatReadableDuration } from '@/lib/utils';
import { TickButton } from './HabitActions';

interface HabitDayDetailProps {
  day: string;
  habits: Habit[];
  stats: HabitStats;
  /** Sits under the grid at full width, so it can use two columns */
  wide?: boolean;
  onToggle: (habit: Habit, day: string) => void;
}

/* Every habit on the selected day, with its time, and a tick to correct the past. */
export function HabitDayDetail({ day, habits, stats, wide, onToggle }: HabitDayDetailProps) {
  const label = formatDayLabel(day);
  return (
    <div className="flex-1 min-w-0 sm:min-w-[220px] space-y-2" aria-live="polite">
      <h2 className="text-sm font-medium">{label}</h2>
      <ul className={`grid gap-y-0.5 gap-x-12 ${wide ? 'sm:grid-cols-2' : 'lg:max-h-60 lg:overflow-y-auto'}`}>
        {habits.map((h) => {
          const d = stats.day(h, day);
          return (
            <li key={h.id} className="flex items-center gap-2.5 py-1 min-w-0">
              <span
                className="habit-hue w-2 h-2 rounded-full shrink-0"
                style={{ ...habitHue(h.color), background: 'var(--habit)' }}
                aria-hidden="true"
              />
              <span className={`text-sm truncate ${d.state === 'done' ? '' : 'text-muted-foreground'}`}>
                {h.name}
              </span>
              <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                {d.seconds > 0 && formatReadableDuration(d.seconds)}
                {d.state === 'partial' && ` / ${formatReadableDuration(h.min_seconds)}`}
              </span>
              <TickButton habit={h} day={d} dayLabel={label} small onToggle={() => onToggle(h, day)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
