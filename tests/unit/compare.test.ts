import { describe, expect, it } from 'vitest';
import { cumulative } from '../../src/ui/charts';
import type { Sport } from '../../src/fit/workouts';
import { HIGDON_NOVICE_1 } from '../../src/plan/plans';
import { addDays } from '../../src/plan/dates';
import { compare, matchRuns, runStatus } from '../../src/plan/compare';
import { DEFAULT_LIMITS, addWorkout, editDay, initialState, scaleWeek, type State } from '../../src/plan/state';

const add = (s: State, date: string, km: number, sport: Sport = 'run', hour = 17) => {
  const start = Date.parse(`${date}T${hour}:00:00Z`) / 1000;
  return addWorkout(s, { start, date, sport, distance: km * 1000, duration: 1800, elapsed: 1800, hrAvg: null }, 'x.fit');
};
const st = (s: State, today: string, week = 0) => compare(s, today).weeks[week].days.map(d => d.status);

describe('Higdon Novice 1', () => {
  it('has the printed weekly totals', () => {
    const r = compare(initialState(), '2027-01-04');
    expect(r.weeks.map(w => w.totals.plannedKm)).toEqual(
      [24.1, 25.7, 24.1, 30.5, 33.8, 29, 38.6, 40.4, 38.6, 46.6, 51.4, 46.7, 58, 53.2, 64.5, 46.7, 33.8, 14.4]);
    expect(r.totals.plannedKm).toBe(700.1);
    expect(r.race).toMatchObject({ date: '2027-05-09', status: 'open' });
    expect(HIGDON_NOVICE_1.weeks.every(w => w.length === 7)).toBe(true);
  });
});

describe('matching', () => {
  it('keeps runs on their own day', () => {
    const s = initialState();
    add(s, '2027-01-05', 4.9); add(s, '2027-01-06', 4.5); add(s, '2027-01-07', 3); add(s, '2027-01-09', 9.7);
    expect(st(s, '2027-01-11')).toEqual(['rest', 'done', 'done', 'partial', 'rest', 'done', 'missed']);
  });
  it('accepts a run on another day and finds the long run on any day', () => {
    const s = initialState();
    add(s, '2027-01-04', 4.8); add(s, '2027-01-10', 9.8);
    const d = compare(s, '2027-01-11').weeks[0].days;
    expect(d[1].workouts[0].date).toBe('2027-01-04');
    expect(d[5]).toMatchObject({ status: 'done' });
    expect(d[5].workouts[0].date).toBe('2027-01-10');
    expect(d.map(x => x.status)).toEqual(['rest', 'done', 'missed', 'missed', 'rest', 'done', 'missed']);
  });
  it('adds up two runs of one day and lists runs beyond the plan as extras', () => {
    const s = initialState();
    add(s, '2027-01-05', 2.4, 'run', 7); add(s, '2027-01-05', 2.4, 'run', 18);
    for (const d of ['06', '07', '09']) add(s, '2027-01-' + d, d === '09' ? 9.7 : 4.8);
    add(s, '2027-01-08', 1);
    const w = compare(s, '2027-01-11').weeks[0];
    expect(w.days[1].km).toBeCloseTo(4.8);
    expect(w.extras.map(x => x.distance)).toEqual([1000]);
    expect(w.totals.actualKm).toBeCloseTo(25.1);
    expect(w.totals.doneSessions).toBe(4);
  });
  it('leaves slots empty when there are fewer runs', () => {
    expect([...matchRuns([{ day: 5, km: 16 }], [{ day: 1, km: 5 }, { day: 5, km: 16 }])]).toEqual([[1, 0]]);
    expect(matchRuns([], [{ day: 1, km: 5 }]).size).toBe(0);
  });
  it('respects manual choices', () => {
    const s = initialState();
    add(s, '2027-01-05', 4.8); add(s, '2027-01-11', 9.7);
    s.workouts[0].assigned = 'none'; s.workouts[1].assigned = '0-5';
    const r = compare(s, '2027-01-12');
    expect(r.weeks[0].days[1].status).toBe('missed');
    expect(r.weeks[0].days[5].status).toBe('done');
    expect(r.weeks[1].totals.actualKm).toBe(0);
    expect(r.ignored).toHaveLength(1);
  });
  it('takes any other sport of the week, or a tick, as cross-training', () => {
    const s = initialState();
    add(s, '2027-01-08', 1.7, 'swim'); s.checks['1-6'] = true;
    const r = compare(s, '2027-01-18');
    expect(r.weeks.slice(0, 3).map(w => w.days[6].status)).toEqual(['done', 'done', 'open']);
    expect(r.totals.actualKm).toBe(0);
  });
  it('keeps workouts outside the plan apart', () => {
    const s = initialState();
    add(s, '2027-01-03', 10); add(s, addDays(s.startDate, 126), 5);
    const r = compare(s, '2027-01-05');
    expect(r.outside).toHaveLength(2);
    expect(r.totals.actualKm).toBe(0);
  });
});

describe('totals', () => {
  it('measures only what is due: today counts once it is done', () => {
    const s = initialState();
    add(s, '2027-01-05', 4.8);
    expect(compare(s, '2027-01-06').totals).toMatchObject({ dueKm: 4.8, dueSessions: 1, doneSessions: 1, sessions: 87 });
    add(s, '2027-01-06', 4.8);
    expect(compare(s, '2027-01-06').totals.dueKm).toBe(9.6);
    expect(compare(s, '2027-01-07').totals.dueKm).toBe(9.6);
  });
  it('short runs do not hide a missed long run', () => {
    const s = initialState();
    for (const d of ['05', '06', '07']) add(s, '2027-01-' + d, 8);
    const t = compare(s, '2027-01-11').weeks[0].totals;
    expect(t.actualKm / t.dueKm).toBeCloseTo(1, 1);
    expect(t).toMatchObject({ dueLongs: 1, doneLongs: 0 });
  });
  it('keeps the race out of the training km', () => {
    const s = initialState();
    add(s, '2027-05-09', 42.4);
    const r = compare(s, '2027-05-10');
    expect(r.race).toMatchObject({ status: 'done' });
    expect(r.totals.actualKm).toBe(0);
    expect(r.weeks[17].days.slice(1, 4).every(d => d.status === 'missed')).toBe(true);
  });
  it('compares with an edited plan and keeps the original', () => {
    const s = initialState();
    scaleWeek(s, 0, 0.5);
    let w = compare(s, '2027-01-04').weeks[0];
    expect(w.totals).toMatchObject({ plannedKm: 12.1, originalKm: 24.1 });
    editDay(s, 0, 5, { kind: 'rest' });
    w = compare(s, '2027-01-11').weeks[0];
    expect(w.totals.dueLongs).toBe(0);
    expect(w.totals.originalKm).toBe(24.1);
    scaleWeek(s, 0, 1);
    expect(s.edits).toEqual({});
  });
});

it('status limits', () => {
  const f = (km: number) => runStatus(km, 10, true, true, DEFAULT_LIMITS);
  expect([4.9, 5, 8.9, 9, 11, 11.1].map(f)).toEqual(['low', 'partial', 'partial', 'done', 'done', 'over']);
  expect(runStatus(0, 10, false, false, DEFAULT_LIMITS)).toBe('open');
});

it('cumulative line follows the days and ends today', () => {
  const s = initialState();
  add(s, '2027-01-05', 5); add(s, '2027-01-08', 2);
  const c = cumulative(compare(s, '2027-01-08'), '2027-01-08');
  expect(c.slice(0, 6).map(p => p.actual)).toEqual([0, 5, 5, 5, 7, null]);
  expect(c[125].plan).toBeCloseTo(700.1);
});
