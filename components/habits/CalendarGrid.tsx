'use client';

import React, { useEffect, useRef } from 'react';
import { addDays } from '@/lib/habits';
import { dayAt } from '@/lib/utils';

interface CalendarGridProps {
  weeks: string[][];
  today: string;
  selectedDay?: string | null;
  label: string;
  onSelectDay?: (day: string) => void;
  describeDay: (day: string) => string;
  renderDay: (day: string) => React.ReactNode;
}

const WEEKDAYS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

/* Cell sizes per range: big enough to read stripes at 3 months, small enough to fit a year. */
function cellSize(weekCount: number): string {
  if (weekCount <= 13) return '[--cell:18px] sm:[--cell:28px]';
  if (weekCount <= 26) return '[--cell:18px] sm:[--cell:20px]';
  return '[--cell:13px]';
}

/* GitHub-style grid: weeks left to right, Monday to Sunday. Scrolls in its own box if needed. */
export function CalendarGrid({
  weeks,
  today,
  selectedDay,
  label,
  onSelectDay,
  describeDay,
  renderDay,
}: CalendarGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Start at today, not a year ago
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [weeks.length]);

  const monthStarts = weeks.map((week, i) => {
    const first = week.find((d) => d.endsWith('-01'));
    if (first) return first;
    // Label the first column too, unless the next month starts right beside it
    const nextSoon = weeks.slice(1, 3).some((w) => w.some((d) => d.endsWith('-01')));
    return i === 0 && !nextSoon ? week[0] : null;
  });

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, day: string) => {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(day, step);
    scrollRef.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus();
  };

  const tabDay = selectedDay && weeks.some((w) => w.includes(selectedDay)) ? selectedDay : today;

  return (
    <div className={`flex gap-2 min-w-0 max-w-full ${cellSize(weeks.length)}`}>
      <div
        className="shrink-0 grid gap-[3px] pt-[21px] text-[10px] leading-none text-muted-foreground"
        style={{ gridTemplateRows: 'repeat(7, var(--cell))' }}
        aria-hidden="true"
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="flex items-center">
            {d}
          </span>
        ))}
      </div>

      <div ref={scrollRef} className="min-w-0 overflow-x-auto pb-1" role="group" aria-label={label}>
        <div className="flex gap-[3px] w-max px-px">
          {weeks.map((week, i) => (
            <div key={week[0]} className="space-y-[3px]" style={{ width: 'var(--cell)' }}>
              <div className="h-[18px] text-[10px] leading-[18px] text-muted-foreground whitespace-nowrap overflow-visible">
                {monthStarts[i] &&
                  dayAt(monthStarts[i]!, 12).toLocaleDateString(undefined, { month: 'short' })}
              </div>
              {week.map((day) => {
                if (day > today) {
                  return <div key={day} style={{ height: 'var(--cell)' }} aria-hidden="true" />;
                }
                const text = describeDay(day);
                const ring =
                  day === selectedDay
                    ? 'ring-2 ring-foreground'
                    : day === today
                    ? 'ring-1 ring-foreground/50'
                    : onSelectDay
                    ? 'hover:ring-1 hover:ring-foreground/40'
                    : '';
                const cellClass = `block w-full rounded-[3px] overflow-hidden ${ring}`;
                return onSelectDay ? (
                  <button
                    key={day}
                    type="button"
                    data-day={day}
                    tabIndex={day === tabDay ? 0 : -1}
                    onClick={() => onSelectDay(day)}
                    onKeyDown={(e) => onKeyDown(e, day)}
                    aria-label={text}
                    aria-pressed={day === selectedDay}
                    title={text}
                    className={`${cellClass} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-saffron`}
                    style={{ height: 'var(--cell)' }}
                  >
                    {renderDay(day)}
                  </button>
                ) : (
                  <div
                    key={day}
                    role="img"
                    aria-label={text}
                    title={text}
                    className={cellClass}
                    style={{ height: 'var(--cell)' }}
                  >
                    {renderDay(day)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
