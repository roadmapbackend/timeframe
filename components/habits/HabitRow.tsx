'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Habit } from '@/types';
import {
  busyDaySeconds,
  goalLabel,
  habitProgress,
  HabitStats,
  habitStreak,
  lastDays,
} from '@/lib/habits';
import { habitHue } from '@/lib/habitColors';
import { formatReadableDuration } from '@/lib/utils';
import { CalendarGrid } from './CalendarGrid';
import { describeHabitDay, HabitCell } from './HabitCell';
import { HabitTimerButton, TickButton } from './HabitActions';

interface HabitRowProps {
  habit: Habit;
  stats: HabitStats;
  weeks: string[][];
  today: string;
  isOpen: boolean;
  isRunning: boolean;
  onToggleOpen: () => void;
  onToggleToday: () => void;
  onStart: () => void;
  onStop: () => void;
  onEdit: () => void;
  onArchive: () => void;
}

const STRIP_DAYS = 28;
const STRIP_DAYS_MOBILE = 14;

/* One habit: recent days, progress and streak. Opens to its full grid in its own colour. */
export function HabitRow({
  habit,
  stats,
  weeks,
  today,
  isOpen,
  isRunning,
  onToggleOpen,
  onToggleToday,
  onStart,
  onStop,
  onEdit,
  onArchive,
}: HabitRowProps) {
  const doneDays = stats.doneDays.get(habit.id) || new Set<string>();
  const progress = habitProgress(habit, doneDays, today);
  const streak = habitStreak(habit, doneDays, today);
  const strip = lastDays(today, STRIP_DAYS);
  const busyStrip = busyDaySeconds(habit, stats, strip);
  const gridDays = weeks.flat().filter((d) => d <= today);
  const busyGrid = busyDaySeconds(habit, stats, gridDays);
  const gridSeconds = gridDays.reduce((sum, d) => sum + stats.day(habit, d).seconds, 0);
  const gridDone = gridDays.filter((d) => doneDays.has(d)).length;

  return (
    <div
      className="habit-hue rounded-xl border border-border bg-card text-card-foreground"
      style={habitHue(habit.color)}
    >
      <div className="flex items-center gap-3 p-4">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_150px] items-center gap-x-5 gap-y-2.5 text-left rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
        >
          <span className="min-w-0 flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: 'var(--habit)' }}
              aria-hidden="true"
            />
            <span className="text-sm font-medium truncate">{habit.name}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>

          <span className="flex gap-[3px]" aria-hidden="true">
            {strip.map((d, i) => (
              <span
                key={d}
                title={describeHabitDay(habit, d, stats.day(habit, d))}
                className={`w-3.5 h-3.5 ${i < STRIP_DAYS - STRIP_DAYS_MOBILE ? 'hidden sm:block' : ''}`}
              >
                <HabitCell day={stats.day(habit, d)} busySeconds={busyStrip} />
              </span>
            ))}
          </span>

          <span className="text-xs">
            <span className={progress.met ? 'font-medium' : ''}>{progress.label}</span>
            <span className="text-muted-foreground">
              <span className="md:hidden"> · </span>
              <span className="md:block">
                {streak > 0 ? `${streak}-${habit.goal_period} streak` : goalLabel(habit)}
              </span>
            </span>
          </span>
        </button>

        <TickButton
          habit={habit}
          day={stats.day(habit, today)}
          dayLabel="today"
          onToggle={onToggleToday}
        />
        <HabitTimerButton habit={habit} isRunning={isRunning} onStart={onStart} onStop={onStop} />
      </div>

      {isOpen && (
        <div className="px-4 pb-4 space-y-3">
          <CalendarGrid
            weeks={weeks}
            today={today}
            label={`${habit.name} by day`}
            describeDay={(d) => describeHabitDay(habit, d, stats.day(habit, d))}
            renderDay={(d) => <HabitCell day={stats.day(habit, d)} busySeconds={busyGrid} />}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span>
              {goalLabel(habit)}
              {habit.min_seconds > 0 && `, at least ${formatReadableDuration(habit.min_seconds)}`}
              {` · ${gridDone} ${gridDone === 1 ? 'day' : 'days'} done`}
              {gridSeconds > 0 && ` · ${formatReadableDuration(gridSeconds)} tracked`}
            </span>
            <span className="ml-auto flex gap-4">
              <button type="button" onClick={onEdit} className="hover:text-foreground cursor-pointer">
                Edit
              </button>
              <button type="button" onClick={onArchive} className="hover:text-foreground cursor-pointer">
                Archive
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
