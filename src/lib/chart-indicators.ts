export type DailyClose = { t: number; c: number };
export const DAY_SECONDS = 86400;

// The current day's value uses its latest close and remains provisional.
export function tenDayMovingAverage(days: DailyClose[]): Map<number, number> {
  const sorted = [...days].sort((a, b) => a.t - b.t);
  const values = new Map<number, number>();
  for (let i = 9; i < sorted.length; i++) {
    const window = sorted.slice(i - 9, i + 1);
    const current = sorted[i];
    if (current && window.every((day, j) => j === 0 || day.t - (window[j - 1]?.t ?? NaN) === DAY_SECONDS)) {
      values.set(current.t, window.reduce((sum, day) => sum + day.c, 0) / 10);
    }
  }
  return values;
}

export function averageAt(time: number, values: Map<number, number>): number | undefined {
  return values.get(Math.floor(time / DAY_SECONDS) * DAY_SECONDS);
}