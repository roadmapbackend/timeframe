import type { CSSProperties } from 'react';
import { Habit } from '@/types';
import { STUDIO_PALETTE } from './constants';

/** Sets a habit's colour for both themes. Use with the `habit-hue` class, then `var(--habit)`. */
export function habitHue(color: string): CSSProperties {
  const match = STUDIO_PALETTE.find((c) => c.hex.toLowerCase() === color.toLowerCase());
  return {
    '--habit-light': color,
    '--habit-dark': match?.darkHex ?? `color-mix(in oklab, ${color} 65%, white)`,
  } as CSSProperties;
}

const SHADES = ['0%', '35%', '55%', '77%', '100%'];

/** Background for a shade level, mixed into the card so it reads in both themes */
export function shadeBackground(level: number): string {
  return level === 0
    ? 'color-mix(in oklab, var(--foreground) 9%, transparent)'
    : `color-mix(in oklab, var(--habit) ${SHADES[level]}, var(--card))`;
}

/** The project's colour if no habit uses it yet, otherwise the least used palette colour */
export function pickHabitColor(habits: Habit[], projectColor?: string | null): string {
  const active = habits.filter((h) => !h.is_archived);
  const uses = (hex: string) =>
    active.filter((h) => h.color.toLowerCase() === hex.toLowerCase()).length;
  if (projectColor && uses(projectColor) === 0) return projectColor;
  return STUDIO_PALETTE.reduce((best, c) => (uses(c.hex) < uses(best.hex) ? c : best)).hex;
}
