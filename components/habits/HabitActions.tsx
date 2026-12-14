'use client';

import React from 'react';
import { Check, Play, Square } from 'lucide-react';
import { Habit } from '@/types';
import { HabitDay } from '@/lib/habits';
import { habitHue } from '@/lib/habitColors';
import { formatReadableDuration } from '@/lib/utils';

interface TickButtonProps {
  habit: Habit;
  day: HabitDay;
  dayLabel: string;
  small?: boolean;
  onToggle: () => void;
}

/* Tick or untick a day by hand. Days already done through tracked time can't be unticked. */
export function TickButton({ habit, day, dayLabel, small, onToggle }: TickButtonProps) {
  const done = day.state === 'done';
  const byTimeOnly = done && !day.checked;
  const title = byTimeOnly
    ? `Done: ${formatReadableDuration(day.seconds)} tracked`
    : day.checked
    ? `Untick ${habit.name} (${dayLabel})`
    : `Tick ${habit.name} (${dayLabel})`;

  return (
    <button
      type="button"
      disabled={byTimeOnly}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={done}
      aria-label={title}
      title={title}
      className={`habit-hue group/tick shrink-0 inline-flex items-center justify-center rounded-full enabled:cursor-pointer enabled:hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
        small ? 'w-6 h-6' : 'w-8 h-8'
      } ${done ? 'text-card' : 'border-[1.5px] border-muted-foreground/50 text-foreground'}`}
      style={{ ...habitHue(habit.color), ...(done ? { background: 'var(--habit)' } : {}) }}
    >
      {/* Empty circle until done; the tick previews on hover */}
      <Check
        className={`${small ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${done ? '' : 'opacity-0 group-hover/tick:opacity-60'}`}
        strokeWidth={3}
        aria-hidden="true"
      />
    </button>
  );
}

interface HabitTimerButtonProps {
  habit: Habit;
  isRunning: boolean;
  small?: boolean;
  onStart: () => void;
  onStop: () => void;
}

export function HabitTimerButton({
  habit,
  isRunning,
  small,
  onStart,
  onStop,
}: HabitTimerButtonProps) {
  const title = isRunning ? `Stop ${habit.name}` : `Start ${habit.name}`;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (isRunning) onStop();
        else onStart();
      }}
      aria-label={title}
      title={title}
      className={`shrink-0 inline-flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
        small ? 'w-6 h-6' : 'w-8 h-8'
      } ${
        isRunning
          ? 'bg-foreground text-background'
          : 'bg-muted text-foreground hover:bg-saffron hover:text-saffron-foreground'
      }`}
    >
      {isRunning ? (
        <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
      ) : (
        <Play className="w-2.5 h-2.5 fill-current translate-x-[1px]" aria-hidden="true" />
      )}
    </button>
  );
}
