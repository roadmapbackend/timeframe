import type { Habit, HabitCheck, Task, TimeEntry } from '@/types';
import { dayAt, getLocalDayKey, normalizeTitle } from './utils';

/* Pure habit rules. Days are local calendar keys (YYYY-MM-DD) throughout. */

export type HabitDayState = 'none' | 'partial' | 'done';

export interface HabitDay {
  state: HabitDayState;
  seconds: number;
  checked: boolean;
}

/* ---------- calendar ---------- */

/** Steps by calendar day (from noon), so daylight-saving changes can't skip or repeat one */
export function addDays(dayKey: string, n: number): string {
  const d = dayAt(dayKey, 12);
  d.setDate(d.getDate() + n);
  return getLocalDayKey(d.toISOString());
}

/** Monday of the day's week, as in analytics */
export function weekStart(dayKey: string): string {
  return addDays(dayKey, -((dayAt(dayKey, 12).getDay() + 6) % 7));
}

/** Whole weeks (Mon–Sun), oldest first, the last one containing today */
export function gridWeeks(today: string, count: number): string[][] {
  const first = addDays(weekStart(today), -7 * (count - 1));
  return Array.from({ length: count }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d))
  );
}

export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

/* ---------- which habit a task belongs to ---------- */

/** By thread first. The name match covers a habit created before its first session. */
export function habitForTask(
  habits: Habit[],
  task: Pick<Task, 'thread_id' | 'title'>
): Habit | null {
  return (
    habits.find((h) => h.thread_id === task.thread_id) ||
    habits.find((h) => normalizeTitle(h.name) === normalizeTitle(task.title)) ||
    null
  );
}

/* ---------- stats ---------- */

export interface HabitStats {
  day: (habit: Habit, dayKey: string) => HabitDay;
  /** Days that count, per habit id */
  doneDays: Map<string, Set<string>>;
}

export function buildHabitStats(
  habits: Habit[],
  checks: HabitCheck[],
  tasks: Task[],
  entries: TimeEntry[],
  live: { taskId: string; seconds: number } | null = null
): HabitStats {
  const taskSlot = new Map<string, { habitId: string; day: string }>();
  tasks.forEach((t) => {
    const h = habitForTask(habits, t);
    if (h) taskSlot.set(t.id, { habitId: h.id, day: t.day });
  });

  const seconds = new Map<string, Map<string, number>>();
  const checked = new Map<string, Set<string>>();
  habits.forEach((h) => {
    seconds.set(h.id, new Map());
    checked.set(h.id, new Set());
  });

  const addTime = (taskId: string | null, secs: number) => {
    const slot = taskId ? taskSlot.get(taskId) : undefined;
    if (!slot || secs <= 0) return;
    const days = seconds.get(slot.habitId)!;
    days.set(slot.day, (days.get(slot.day) || 0) + secs);
  };
  entries.forEach((e) => addTime(e.task_id, e.duration_seconds || 0));
  if (live) addTime(live.taskId, live.seconds);
  checks.forEach((c) => checked.get(c.habit_id)?.add(c.day));

  const day = (habit: Habit, dayKey: string): HabitDay => {
    const secs = seconds.get(habit.id)?.get(dayKey) || 0;
    const isChecked = checked.get(habit.id)?.has(dayKey) || false;
    const enough = secs > 0 && secs >= habit.min_seconds;
    return {
      seconds: secs,
      checked: isChecked,
      state: isChecked || enough ? 'done' : secs > 0 ? 'partial' : 'none',
    };
  };

  const doneDays = new Map<string, Set<string>>();
  habits.forEach((h) => {
    const days = new Set([...seconds.get(h.id)!.keys(), ...checked.get(h.id)!]);
    doneDays.set(h.id, new Set([...days].filter((d) => day(h, d).state === 'done')));
  });

  return { day, doneDays };
}

/* ---------- goals and streaks ---------- */

function periodDays(habit: Habit, dayKey: string): { first: string; last: string } {
  if (habit.goal_period === 'day') return { first: dayKey, last: dayKey };
  if (habit.goal_period === 'week') {
    const first = weekStart(dayKey);
    return { first, last: addDays(first, 6) };
  }
  const [y, m] = dayKey.split('-').map(Number);
  const lastDate = new Date(y, m, 0).getDate();
  const prefix = dayKey.slice(0, 8);
  return { first: `${prefix}01`, last: `${prefix}${String(lastDate).padStart(2, '0')}` };
}

function countBetween(days: Set<string>, first: string, last: string): number {
  let n = 0;
  days.forEach((d) => {
    if (d >= first && d <= last) n += 1;
  });
  return n;
}

export interface HabitProgress {
  done: number;
  goal: number;
  met: boolean;
  /** "3 of 5 this week" */
  label: string;
}

export function habitProgress(habit: Habit, doneDays: Set<string>, today: string): HabitProgress {
  const { first, last } = periodDays(habit, today);
  const done = countBetween(doneDays, first, last);
  const goal = habit.goal_count;
  const label =
    habit.goal_period === 'day'
      ? done
        ? 'Done today'
        : 'Not yet today'
      : `${done} of ${goal} this ${habit.goal_period}`;
  return { done, goal, met: done >= goal, label };
}

/** Periods in a row that met the goal. A current period still in progress doesn't break it. */
export function habitStreak(habit: Habit, doneDays: Set<string>, today: string): number {
  let streak = 0;
  let period = periodDays(habit, today);
  if (countBetween(doneDays, period.first, period.last) >= habit.goal_count) streak += 1;
  for (;;) {
    period = periodDays(habit, addDays(period.first, -1));
    if (countBetween(doneDays, period.first, period.last) < habit.goal_count) return streak;
    streak += 1;
  }
}

export function goalLabel(habit: Pick<Habit, 'goal_count' | 'goal_period'>): string {
  if (habit.goal_period === 'day') return 'Every day';
  return `${habit.goal_count}× a ${habit.goal_period}`;
}

/* ---------- shades ---------- */

/** The time that earns the darkest shade: the habit's 90th-percentile day in view */
export function busyDaySeconds(habit: Habit, stats: HabitStats, days: string[]): number {
  const secs = days
    .map((d) => stats.day(habit, d).seconds)
    .filter((s) => s > 0)
    .sort((a, b) => a - b);
  return secs.length ? secs[Math.ceil(secs.length * 0.9) - 1] : 0;
}

/** 1–4, or 0 when the day isn't done. A tick without time gets a middle shade. */
export function shadeLevel(day: HabitDay, busySeconds: number): 0 | 1 | 2 | 3 | 4 {
  if (day.state !== 'done') return 0;
  if (day.seconds === 0 || busySeconds === 0) return 2;
  return Math.min(4, Math.max(1, Math.ceil((day.seconds / busySeconds) * 4))) as 1 | 2 | 3 | 4;
}
