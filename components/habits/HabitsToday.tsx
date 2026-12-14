'use client';

import React from 'react';
import Link from 'next/link';
import { Habit } from '@/types';
import { habitProgress, HabitStats } from '@/lib/habits';
import { HabitTimerButton, TickButton } from './HabitActions';

interface HabitsTodayProps {
  habits: Habit[];
  stats: HabitStats;
  today: string;
  runningHabitId: string | null;
  onToggle: (habit: Habit) => void;
  onStart: (habit: Habit) => void;
  onStop: () => void;
}

/* Habits on the Today page: tick them off or start their timer without leaving. */
export function HabitsToday({
  habits,
  stats,
  today,
  runningHabitId,
  onToggle,
  onStart,
  onStop,
}: HabitsTodayProps) {
  if (!today || habits.length === 0) return null;

  return (
    <section className="space-y-2" aria-label="Habits">
      <Link href="/habits" className="text-xs text-muted-foreground hover:text-foreground">
        Habits ›
      </Link>
      <ul className="flex flex-wrap gap-2">
        {habits.map((h) => {
          const progress = habitProgress(h, stats.doneDays.get(h.id) || new Set(), today);
          return (
            <li
              key={h.id}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card text-card-foreground p-1 text-xs"
            >
              <TickButton
                habit={h}
                day={stats.day(h, today)}
                dayLabel="today"
                small
                onToggle={() => onToggle(h)}
              />
              <span className="truncate" title={progress.label}>
                {h.name}
              </span>
              {h.goal_period !== 'day' && (
                <span className="font-mono tabular-nums text-muted-foreground" title={progress.label}>
                  {progress.done}/{progress.goal}
                </span>
              )}
              <HabitTimerButton
                habit={h}
                isRunning={runningHabitId === h.id}
                small
                onStart={() => onStart(h)}
                onStop={onStop}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
