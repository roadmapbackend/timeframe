'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Habit, HabitCheck } from '@/types';
import { createClient } from '@/lib/supabase/client';
import { fetchAll } from '@/lib/supabase/fetchAll';
import { newId, normalizeTitle, todayKey } from '@/lib/utils';

const LOCAL_HABITS_KEY = 'timeframe_habits_v1';
const SYNC_EVENT = 'timeframe:habits-sync';

interface HabitState {
  habits: Habit[];
  checks: HabitCheck[];
}

type DbError = { message?: string; code?: string; hint?: string } | null;

export type HabitInput = Pick<
  Habit,
  'name' | 'color' | 'goal_count' | 'goal_period' | 'min_seconds'
>;

const isMissingTable = (error: DbError) => error?.code === 'PGRST205' || error?.code === '42P01';

const sameCheck = (a: HabitCheck, b: HabitCheck) => a.habit_id === b.habit_id && a.day === b.day;

/** Habits and hand-made ticks. Days done through tracked time are worked out in lib/habits. */
export function useHabits() {
  const [state, setState] = useState<HabitState>({ habits: [], checks: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const stateRef = useRef<HabitState>(state);
  // Local edits made or still saving; a load that overlaps one is stale and gets dropped
  const editsRef = useRef(0);
  const pendingRef = useRef(0);
  const channelId = useId();

  const commit = useCallback(
    (updater: (prev: HabitState) => HabitState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      localStorage.setItem(LOCAL_HABITS_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { sourceId: channelId, next } }));
    },
    [channelId]
  );

  const load = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      const editsAtStart = editsRef.current;
      try {
        const [habits, checks] = await Promise.all([
          fetchAll<Habit>(
            (from, to) =>
              supabase
                .from('habits')
                .select('*', { count: 'exact' })
                .order('created_at')
                .order('id')
                .range(from, to),
            (h) => h.id
          ),
          fetchAll<HabitCheck>(
            (from, to) =>
              supabase
                .from('habit_checks')
                .select('habit_id, day', { count: 'exact' })
                .order('day', { ascending: false })
                .order('habit_id')
                .range(from, to),
            (c) => `${c.habit_id}|${c.day}`
          ),
        ]);

        if (habits.data && checks.data) {
          setNeedsMigration(false);
          setIsLoading(false);
          if (pendingRef.current > 0 || editsRef.current !== editsAtStart) return;
          commit(() => ({ habits: habits.data!, checks: checks.data! }));
          return;
        }

        const error = habits.error || checks.error;
        if (isMissingTable(error)) {
          setNeedsMigration(true);
          setIsLoading(false);
          return;
        }
        setSyncError(`Habits load: ${error?.message || error?.code || 'Unknown database error'}`);
      } catch (err) {
        console.warn('Habits fetch failed, falling back to local cache', err);
      }
      // Never put an old cache over edits made while this request was failing
      if (pendingRef.current > 0 || editsRef.current > 0) {
        setIsLoading(false);
        return;
      }
    }

    const cached = localStorage.getItem(LOCAL_HABITS_KEY);
    if (cached) {
      try {
        commit(() => JSON.parse(cached));
      } catch {
        localStorage.removeItem(LOCAL_HABITS_KEY);
      }
    }
    setIsLoading(false);
  }, [commit]);

  useEffect(() => {
    load();

    const onFocus = () => load();
    const onLocalSync = (ev: Event) => {
      const { sourceId, next } = (ev as CustomEvent<{ sourceId: string; next: HabitState }>).detail;
      if (sourceId === channelId) return;
      stateRef.current = next;
      setState(next);
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener(SYNC_EVENT, onLocalSync);

    const supabase = createClient();
    const channel = supabase
      ?.channel(`habits_realtime_${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habits' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_checks' }, () => load())
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(SYNC_EVENT, onLocalSync);
      if (supabase && channel) supabase.removeChannel(channel);
    };
  }, [load, channelId]);

  /** Apply an edit at once, save it, and take back exactly that edit if saving fails */
  const save = useCallback(
    async (
      op: string,
      apply: (prev: HabitState) => HabitState,
      revert: (prev: HabitState) => HabitState,
      write: (supabase: NonNullable<ReturnType<typeof createClient>>) => PromiseLike<{ error: DbError }>
    ): Promise<boolean> => {
      editsRef.current += 1;
      commit(apply);
      const supabase = createClient();
      if (!supabase) return true;

      pendingRef.current += 1;
      let error: DbError;
      try {
        ({ error } = await write(supabase));
      } catch (err) {
        error = { message: err instanceof Error ? err.message : 'Network error' };
      }
      pendingRef.current -= 1;
      if (!error) {
        // Pick up anything that was skipped while this was saving
        if (pendingRef.current === 0) load();
        return true;
      }
      commit(revert);
      if (isMissingTable(error)) setNeedsMigration(true);
      setSyncError(`Habits ${op}: ${error.message || error.code || 'Unknown database error'}`);
      return false;
    },
    [commit, load]
  );

  const updateHabit = useCallback(
    async (id: string, updates: Partial<HabitInput & Pick<Habit, 'is_archived'>>) => {
      const before = stateRef.current.habits.find((h) => h.id === id);
      if (!before) return false;
      const swap = (change: (h: Habit) => Habit) => (prev: HabitState) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? change(h) : h)),
      });
      return save(
        'update',
        swap((h) => ({ ...h, ...updates })),
        swap(() => before),
        (supabase) => supabase.from('habits').update(updates).eq('id', id)
      );
    },
    [save]
  );

  /**
   * Start tracking a habit. `threadId` links it to a task you already have.
   * If that task or name was a habit before, the old one is brought back with its history.
   */
  const createHabit = useCallback(
    async (input: HabitInput, threadId?: string | null): Promise<boolean> => {
      const name = input.name.trim().replace(/\s+/g, ' ');
      if (!name) return false;
      const existing =
        stateRef.current.habits.find((h) => h.thread_id === threadId) ||
        stateRef.current.habits.find((h) => normalizeTitle(h.name) === normalizeTitle(name));
      if (existing) return updateHabit(existing.id, { ...input, name, is_archived: false });

      const habit: Habit = {
        ...input,
        id: newId(),
        name,
        thread_id: threadId || newId(),
        is_archived: false,
        created_at: new Date().toISOString(),
      };
      return save(
        'create',
        (prev) => ({ ...prev, habits: [...prev.habits, habit] }),
        (prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== habit.id) }),
        (supabase) => supabase.from('habits').insert([habit])
      );
    },
    [save, updateHabit]
  );

  /** Deletes the habit and its ticks. Tracked time is not touched. */
  const deleteHabit = useCallback(
    async (id: string) => {
      const habit = stateRef.current.habits.find((h) => h.id === id);
      if (!habit) return false;
      const ticks = stateRef.current.checks.filter((c) => c.habit_id === id);
      return save(
        'delete',
        (prev) => ({
          habits: prev.habits.filter((h) => h.id !== id),
          checks: prev.checks.filter((c) => c.habit_id !== id),
        }),
        (prev) => ({
          habits: [...prev.habits, habit].sort((a, b) => a.created_at.localeCompare(b.created_at)),
          checks: [...prev.checks, ...ticks],
        }),
        (supabase) => supabase.from('habits').delete().eq('id', id)
      );
    },
    [save]
  );

  /** Tick or untick a day by hand. Future days can't be ticked. */
  const toggleCheck = useCallback(
    async (habitId: string, day: string) => {
      if (day > todayKey()) return false;
      const check: HabitCheck = { habit_id: habitId, day };
      const add = (prev: HabitState) => ({
        ...prev,
        checks: [...prev.checks.filter((c) => !sameCheck(c, check)), check],
      });
      const remove = (prev: HabitState) => ({
        ...prev,
        checks: prev.checks.filter((c) => !sameCheck(c, check)),
      });
      return stateRef.current.checks.some((c) => sameCheck(c, check))
        ? save('untick', remove, add, (supabase) =>
            supabase.from('habit_checks').delete().eq('habit_id', habitId).eq('day', day)
          )
        : save('tick', add, remove, (supabase) =>
            supabase.from('habit_checks').upsert([check], {
              onConflict: 'habit_id,day',
              ignoreDuplicates: true,
            })
          );
    },
    [save]
  );

  return {
    habits: state.habits,
    checks: state.checks,
    isLoading,
    needsMigration,
    syncError,
    clearSyncError: () => setSyncError(null),
    createHabit,
    updateHabit,
    deleteHabit,
    toggleCheck,
  };
}
