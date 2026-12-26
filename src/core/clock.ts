import { TIME } from '../config/time';

export const DAY = 1440;
const EPOCH = Date.parse(`${TIME.startDate}T00:00:00Z`);

/** Game time is one number: minutes since midnight of the first day. */
export function minuteOfDay(t: number): number {
  return ((t % DAY) + DAY) % DAY;
}

export function dayIndex(t: number): number {
  return Math.floor(t / DAY);
}

export function formatTime(t: number): string {
  const m = Math.floor(minuteOfDay(t));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function formatDate(t: number): string {
  return new Date(EPOCH + dayIndex(t) * 86_400_000).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  });
}

/** Minutes until the next occurrence of a time of day. */
export function minutesUntil(t: number, target: number): number {
  const d = (target - minuteOfDay(t) + DAY) % DAY;
  return d === 0 ? DAY : d;
}
