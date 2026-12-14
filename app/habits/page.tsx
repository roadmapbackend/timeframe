'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { HabitDayDetail } from '@/components/habits/HabitDayDetail';
import { HabitForm } from '@/components/habits/HabitForm';
import { HabitOverviewGrid } from '@/components/habits/HabitOverviewGrid';
import { HabitRow } from '@/components/habits/HabitRow';
import { useHabits } from '@/hooks/useHabits';
import { useHabitStats } from '@/hooks/useHabitStats';
import { useTracker } from '@/hooks/useTracker';
import { Habit } from '@/types';
import { gridWeeks, habitForTask } from '@/lib/habits';
import { habitHue, pickHabitColor } from '@/lib/habitColors';
import { normalizeTitle, todayKey } from '@/lib/utils';

const RANGES = [
  { label: '3 months', weeks: 13 },
  { label: '6 months', weeks: 26 },
  { label: 'Year', weeks: 53 },
];

export default function HabitsPage() {
  const tr = useTracker();
  const hb = useHabits();

  // Local date is only known in the browser
  const [today, setToday] = useState('');
  const [weekCount, setWeekCount] = useState(13);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<{ habit: Habit | null } | null>(null);

  useEffect(() => {
    setToday(todayKey());
    const id = setInterval(() => setToday(todayKey()), 60_000);
    return () => clearInterval(id);
  }, []);

  const runningTaskId = tr.runningEntry?.task_id ?? null;
  const stats = useHabitStats(
    hb.habits,
    hb.checks,
    tr.tasks,
    tr.entries,
    runningTaskId,
    tr.elapsedSeconds
  );
  const active = useMemo(() => hb.habits.filter((h) => !h.is_archived), [hb.habits]);
  const archived = useMemo(() => hb.habits.filter((h) => h.is_archived), [hb.habits]);
  const weeks = useMemo(() => (today ? gridWeeks(today, weekCount) : []), [today, weekCount]);

  const runningTask = runningTaskId ? tr.tasks.find((t) => t.id === runningTaskId) : undefined;
  const runningHabitId = runningTask ? habitForTask(hb.habits, runningTask)?.id ?? null : null;

  // Newest card per name, for suggestions and for linking a habit to its task
  const threadByName = useMemo(() => {
    const map = new Map<string, { title: string; threadId: string }>();
    [...tr.tasks]
      .sort((a, b) => b.day.localeCompare(a.day))
      .forEach((t) => {
        const key = normalizeTitle(t.title);
        if (!map.has(key)) map.set(key, { title: t.title, threadId: t.thread_id });
      });
    return map;
  }, [tr.tasks]);

  const selectedDay = pickedDay && pickedDay <= today ? pickedDay : today;
  const highlighted = active.some((h) => h.id === highlightId) ? highlightId : null;
  const isLoading = hb.isLoading || tr.isLoading || tr.tasksLoading || !today;
  const syncError = hb.syncError || tr.syncError;

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 sm:px-8 py-8 sm:py-12 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Habits</h1>
          <div className="flex items-center gap-2">
            {active.length > 0 && (
              <div
                className="inline-flex items-center p-1 rounded-full border border-border bg-card"
                role="group"
                aria-label="Range"
              >
                {RANGES.map((r) => (
                  <button
                    key={r.weeks}
                    type="button"
                    onClick={() => setWeekCount(r.weeks)}
                    aria-pressed={weekCount === r.weeks}
                    className={`px-2.5 sm:px-3 py-1 rounded-full text-xs whitespace-nowrap cursor-pointer ${
                      weekCount === r.weeks
                        ? 'bg-foreground text-background font-medium'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
            {!hb.needsMigration && (
              <button
                type="button"
                onClick={() => setForm({ habit: null })}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap bg-saffron text-saffron-foreground hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New habit
              </button>
            )}
          </div>
        </header>

        {hb.needsMigration ? (
          <div className="rounded-2xl border border-border bg-card px-6 py-8 text-sm space-y-1">
            <p className="font-medium">Habits need a database update.</p>
            <p className="text-muted-foreground">
              Run <code className="font-mono text-xs">migrations/003_habits.sql</code> in the Supabase SQL
              Editor, then reload this page.
            </p>
          </div>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>
        ) : active.length === 0 ? (
          <div className="rounded-2xl bg-muted/50 px-6 py-10 text-center space-y-1">
            <p className="text-sm">No habits yet.</p>
            <p className="text-xs text-muted-foreground">
              Add one with the name of a task you already track, and its past days fill in.
            </p>
          </div>
        ) : (
          <>
            <section
              className="rounded-2xl border border-border bg-card text-card-foreground p-4 sm:p-5 space-y-4"
              aria-label="Overview"
            >
              <div className="flex flex-wrap gap-1.5 -mx-1">
                {active.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setHighlightId(highlighted === h.id ? null : h.id)}
                    aria-pressed={highlighted === h.id}
                    title={highlighted === h.id ? 'Show all habits' : `Show only ${h.name}`}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-1 text-xs cursor-pointer hover:bg-muted ${
                      highlighted === h.id ? 'bg-muted font-medium' : ''
                    } ${highlighted && highlighted !== h.id ? 'text-muted-foreground' : ''}`}
                  >
                    <span
                      className="habit-hue w-2 h-2 rounded-full shrink-0"
                      style={{ ...habitHue(h.color), background: 'var(--habit)' }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{h.name}</span>
                  </button>
                ))}
              </div>

              <div className={`flex gap-x-10 gap-y-5 ${weekCount > 26 ? 'flex-col' : 'flex-col lg:flex-row'}`}>
                <HabitOverviewGrid
                  habits={active}
                  stats={stats}
                  weeks={weeks}
                  today={today}
                  selectedDay={selectedDay}
                  highlightId={highlighted}
                  onSelectDay={setPickedDay}
                />
                <HabitDayDetail
                  day={selectedDay}
                  habits={active}
                  stats={stats}
                  wide={weekCount > 26}
                  onToggle={(h, day) => hb.toggleCheck(h.id, day)}
                />
              </div>
            </section>

            <section className="space-y-3" aria-label="Each habit">
              {active.map((h) => (
                <HabitRow
                  key={h.id}
                  habit={h}
                  stats={stats}
                  weeks={weeks}
                  today={today}
                  isOpen={openId === h.id}
                  isRunning={runningHabitId === h.id}
                  onToggleOpen={() => setOpenId(openId === h.id ? null : h.id)}
                  onToggleToday={() => hb.toggleCheck(h.id, today)}
                  onStart={() => tr.startHabit(h)}
                  onStop={() => tr.stopTimer()}
                  onEdit={() => setForm({ habit: h })}
                  onArchive={() => hb.updateHabit(h.id, { is_archived: true })}
                />
              ))}
            </section>
          </>
        )}

        {!hb.needsMigration && archived.length > 0 && (
          <section className="space-y-2">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              aria-expanded={showArchived}
              className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showArchived ? 'Hide archived' : `Archived (${archived.length})`}
            </button>
            {showArchived &&
              archived.map((h) => (
                <div key={h.id} className="flex items-center gap-4 rounded-xl bg-muted/50 px-4 py-2.5 text-sm">
                  <span className="truncate">{h.name}</span>
                  <button
                    type="button"
                    onClick={() => hb.updateHabit(h.id, { is_archived: false })}
                    className="ml-auto shrink-0 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ habit: h })}
                    className="shrink-0 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              ))}
          </section>
        )}
      </main>

      {form && (
        <HabitForm
          habit={form.habit}
          defaultColor={pickHabitColor(hb.habits)}
          taskTitles={Array.from(threadByName.values()).slice(0, 50).map((t) => t.title)}
          onClose={() => setForm(null)}
          onSubmit={(input) =>
            form.habit
              ? hb.updateHabit(form.habit.id, input)
              : hb.createHabit(input, threadByName.get(normalizeTitle(input.name))?.threadId)
          }
          onDelete={
            form.habit
              ? () => {
                  hb.deleteHabit(form.habit!.id);
                  setForm(null);
                }
              : undefined
          }
        />
      )}

      {syncError && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-3 px-4 py-3 rounded-lg border border-saffron/50 bg-card text-card-foreground text-xs shadow-lg">
          <span className="flex-1 font-mono break-words">{syncError}</span>
          <button
            type="button"
            onClick={() => {
              hb.clearSyncError();
              tr.clearSyncError();
            }}
            className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
