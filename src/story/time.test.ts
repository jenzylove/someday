import { describe, expect, it } from 'vitest';
import { agoLabel, bestTimes, change, hourLabel } from './time';

const pt = (t: string, views: number | null, likes = 0) => ({ t, views, likes });

describe('best times', () => {
  it('needs at least 8 posts', () => {
    expect(bestTimes([pt('2026-01-05T09:00:00Z', 10)], 'UTC')).toBeNull();
    expect(bestTimes(undefined)).toBeNull();
  });

  it('picks the weekday and hour with the best average views, in the given zone', () => {
    const tl = [
      // Tuesdays at 21:00 UTC do best
      pt('2026-03-03T21:00:00Z', 900),
      pt('2026-03-10T21:10:00Z', 1100),
      pt('2026-03-17T21:20:00Z', 1000),
      pt('2026-03-02T09:00:00Z', 100),
      pt('2026-03-09T09:00:00Z', 120),
      pt('2026-03-04T12:00:00Z', 200),
      pt('2026-03-11T12:00:00Z', 220),
      pt('2026-03-05T15:00:00Z', 50),
    ];
    const b = bestTimes(tl, 'UTC')!;
    expect(b.metric).toBe('views');
    expect(b.day.day).toBe(2);
    expect(b.hour.hour).toBe(21);
    // Lagos is an hour ahead
    expect(bestTimes(tl, 'Africa/Lagos')!.hour.hour).toBe(22);
  });

  it('falls back to likes when X gave too few views', () => {
    const tl = Array.from({ length: 9 }, (_, i) => pt(`2026-04-0${i + 1}T10:00:00Z`, null, i));
    expect(bestTimes(tl, 'UTC')!.metric).toBe('likes');
  });
});

describe('labels', () => {
  it('says hours and ages plainly', () => {
    expect(hourLabel(21)).toBe('9 pm');
    expect(hourLabel(0)).toBe('midnight');
    const now = new Date('2026-12-13T00:00:00Z').getTime();
    expect(agoLabel('2026-05-01T00:00:00Z', now)).toBe('7 months');
    expect(agoLabel('2025-06-01T00:00:00Z', now)).toBe('over a year');
    expect(agoLabel('2023-06-01T00:00:00Z', now)).toBe('3 years');
  });

  it('only compares against a real number', () => {
    expect(change(0, 10)).toBeNull();
    expect(change(100, 340)).toBe(240);
    expect(change(200, 100)).toBe(-50);
  });
});
