-- 003: Habits
-- Adds two tables. Changes no existing data, and is safe to run more than once.
-- Run in Supabase Dashboard -> SQL Editor BEFORE deploying the version that has /habits.

begin;

-- A habit follows one task across days (tasks.thread_id), with a goal per day, week or month.
create table if not exists public.habits (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
    name text not null,
    color text not null,
    thread_id uuid not null,
    goal_count integer not null default 1,
    goal_period text not null default 'day' check (goal_period in ('day', 'week', 'month')),
    min_seconds integer not null default 0 check (min_seconds >= 0),
    is_archived boolean not null default false,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint habits_goal_range check (
        (goal_period = 'day' and goal_count = 1)
        or (goal_period = 'week' and goal_count between 1 and 6)
        or (goal_period = 'month' and goal_count between 1 and 28)
    ),
    unique (user_id, thread_id),
    unique (id, user_id)
);

-- Days ticked by hand. Days done through tracked time are worked out, never stored.
create table if not exists public.habit_checks (
    habit_id uuid not null,
    day date not null,
    user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    primary key (habit_id, day),
    -- Both columns, so a tick can only belong to the habit's own owner
    foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade
);

create index if not exists idx_habit_checks_user_day on public.habit_checks (user_id, day desc);

alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits"
    on public.habits for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "Users manage own habit checks" on public.habit_checks;
create policy "Users manage own habit checks"
    on public.habit_checks for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

grant select, insert, update, delete on public.habits, public.habit_checks to authenticated;

-- Realtime, so a tick on one device shows on the others
do $$
begin
    alter publication supabase_realtime add table public.habits;
exception when duplicate_object then null;
end $$;

do $$
begin
    alter publication supabase_realtime add table public.habit_checks;
exception when duplicate_object then null;
end $$;

commit;
