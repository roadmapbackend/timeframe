'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Habit, HabitPeriod } from '@/types';
import { HabitInput } from '@/hooks/useHabits';
import { STUDIO_PALETTE } from '@/lib/constants';
import { habitHue } from '@/lib/habitColors';
import { formatReadableDuration, parseDurationInput } from '@/lib/utils';

interface HabitFormProps {
  /** Editing this habit; leave out to create one */
  habit?: Habit | null;
  defaultName?: string;
  defaultColor: string;
  /** Existing task names, suggested while typing */
  taskTitles?: string[];
  onClose: () => void;
  onSubmit: (input: HabitInput) => Promise<boolean>;
  onDelete?: () => void;
}

const MAX_COUNT: Record<HabitPeriod, number> = { day: 1, week: 6, month: 28 };
const DEFAULT_COUNT: Record<HabitPeriod, number> = { day: 1, week: 3, month: 2 };

const fieldClass =
  'rounded-lg bg-muted px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-saffron/40';

/* Create or edit a habit. Mount it only while open, so it always starts fresh. */
export function HabitForm({
  habit,
  defaultName = '',
  defaultColor,
  taskTitles = [],
  onClose,
  onSubmit,
  onDelete,
}: HabitFormProps) {
  const [name, setName] = useState(habit?.name ?? defaultName);
  const [color, setColor] = useState(habit?.color ?? defaultColor);
  const [period, setPeriod] = useState<HabitPeriod>(habit?.goal_period ?? 'day');
  const [count, setCount] = useState(String(habit?.goal_count ?? 1));
  const [minimum, setMinimum] = useState(
    habit?.min_seconds ? formatReadableDuration(habit.min_seconds) : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // A project colour outside the palette stays available
  const swatches = STUDIO_PALETTE.some((c) => c.hex === color)
    ? STUDIO_PALETTE
    : [{ name: 'Current colour', hex: color }, ...STUDIO_PALETTE];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give the habit a name.');
      return;
    }
    const goal = period === 'day' ? 1 : Number(count);
    if (!Number.isInteger(goal) || goal < 1 || goal > MAX_COUNT[period]) {
      setError(`Choose 1 to ${MAX_COUNT[period]} times a ${period}.`);
      return;
    }
    const minSeconds = minimum.trim() ? parseDurationInput(minimum) : 0;
    if (minSeconds === null) {
      setError('For the minimum, try 30m or 1h15.');
      return;
    }
    setIsSaving(true);
    const ok = await onSubmit({
      name: name.trim(),
      color,
      goal_period: period,
      goal_count: goal,
      min_seconds: minSeconds,
    });
    setIsSaving(false);
    if (ok) onClose();
    else setError('Could not save. Check your connection and try again.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={habit ? 'Edit habit' : 'New habit'}
      onClick={onClose}
      onKeyDown={(e) => {
        // Keep page shortcuts (T, M, Esc) from acting behind the dialog
        e.nativeEvent.stopImmediatePropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-full overflow-y-auto bg-card text-card-foreground rounded-2xl shadow-xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{habit ? 'Edit habit' : 'New habit'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs text-muted-foreground">Name</span>
            <input
              type="text"
              autoFocus
              list="habit-name-options"
              placeholder="A task you already track, or something new"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${fieldClass} w-full`}
            />
            {!habit && (
              <datalist id="habit-name-options">
                {taskTitles.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            )}
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">Goal</span>
            <div className="flex items-center gap-2">
              {period !== 'day' && (
                <input
                  type="number"
                  min={1}
                  max={MAX_COUNT[period]}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  aria-label={`Times a ${period}`}
                  className={`${fieldClass} w-16 font-mono`}
                />
              )}
              <select
                value={period}
                onChange={(e) => {
                  const next = e.target.value as HabitPeriod;
                  setPeriod(next);
                  setCount(String(DEFAULT_COUNT[next]));
                }}
                aria-label="How often"
                className={`${fieldClass} flex-1 cursor-pointer`}
              >
                <option value="day">Every day</option>
                <option value="week">times a week</option>
                <option value="month">times a month</option>
              </select>
            </div>
            {habit && (
              <p className="text-xs text-muted-foreground">
                A new goal applies to past {period === 'day' ? 'days' : `${period}s`} too, so your streak may
                change.
              </p>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs text-muted-foreground">
              Minimum tracked time for a day to count (optional)
            </span>
            <input
              type="text"
              placeholder="Any time"
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
              className={`${fieldClass} w-full font-mono`}
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">Colour</span>
            <div className="flex flex-wrap gap-2">
              {swatches.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  aria-label={c.name}
                  aria-pressed={color === c.hex}
                  title={c.name}
                  className={`habit-hue w-7 h-7 rounded-full cursor-pointer ring-offset-2 ring-offset-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron ${
                    color === c.hex ? 'ring-2 ring-foreground' : ''
                  }`}
                  style={{ ...habitHue(c.hex), background: 'var(--habit)' }}
                />
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-saffron" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {habit && onDelete && (
              <button
                type="button"
                onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
                className={`mr-auto text-xs cursor-pointer ${
                  confirmDelete
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {confirmDelete ? 'Delete habit and its ticks?' : 'Delete'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-full text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 rounded-full text-xs font-medium bg-saffron text-saffron-foreground hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
