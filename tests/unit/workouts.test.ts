import { describe, expect, it } from 'vitest';
import { readWorkouts } from '../../src/fit/workouts';
import { makeFit } from '../helpers/synth';

describe('readWorkouts', () => {
  it('reads sport, distance, time and average heart rate', () => {
    const [w] = readWorkouts(makeFit([{ start: '2027-01-05T17:00:00Z', sport: 1, km: 4.8, minutes: 30, hr: 140 }], { offsetH: 1 }));
    expect(w).toMatchObject({ date: '2027-01-05', sport: 'run', duration: 1800, hrAvg: 140 });
    expect(w.distance).toBeCloseTo(4800, 1);
  });
  it('uses the local day stored in the file', () => {
    const [w] = readWorkouts(makeFit([{ start: '2027-01-05T23:30:00Z', sport: 1, km: 5, minutes: 30 }], { offsetH: 1 }));
    expect(w.date).toBe('2027-01-06');
    expect(w.hrAvg).toBeNull();
  });
  it('falls back to the records for the distance, and to 0 without any', () => {
    expect(readWorkouts(makeFit([{ start: '2027-01-05T17:00:00Z', sport: 1, km: 6, minutes: 30 }], { recordKm: true }))[0].distance).toBeCloseTo(6000, 0);
    expect(readWorkouts(makeFit([{ start: '2027-01-05T17:00:00Z', sport: 5, km: null, minutes: 30 }]))[0].distance).toBe(0);
  });
  it('splits a triathlon and leaves out the transitions', () => {
    const w = readWorkouts(makeFit([
      { start: '2027-01-05T08:00:00Z', sport: 5, km: 0.75, minutes: 15, hr: 130 }, { start: '2027-01-05T08:16:00Z', sport: 3, km: 0.1, minutes: 2 },
      { start: '2027-01-05T08:20:00Z', sport: 2, km: 20, minutes: 40 }, { start: '2027-01-05T09:05:00Z', sport: 1, km: 5, minutes: 28, hr: 160 },
    ]));
    expect(w.map(x => x.sport)).toEqual(['swim', 'bike', 'run']);
    expect(w.map(x => x.hrAvg)).toEqual([130, null, 160]);
  });
  it('rejects other files', () => expect(() => readWorkouts(new Uint8Array(20))).toThrow());
});
