import { addDays, fmtDuration, haversine, localDate } from './util';

describe('util', () => {
  it('formats local dates without UTC drift', () => {
    expect(localDate(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06');
  });
  it('adds days across month boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('formats durations', () => {
    expect(fmtDuration(65)).toBe('1:05');
    expect(fmtDuration(3900)).toBe('1h 05m');
  });
  it('computes haversine distance', () => {
    expect(haversine(0, 0, 1, 0)).toBeGreaterThan(111000);
    expect(haversine(10, 10, 10, 10)).toBe(0);
  });
});
