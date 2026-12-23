import { describe, expect, it } from 'vitest';
import type { WorkoutData } from '../../src/fit/workouts';
import { addWorkout, deserialize, initialState, scaleWeek, serialize } from '../../src/plan/state';

const w = (over: Partial<WorkoutData> = {}): WorkoutData =>
  ({ start: 1799168400, date: '2027-01-05', sport: 'swim', distance: 1500, duration: 1800, elapsed: 1900, hrAvg: 130, ...over });

describe('addWorkout', () => {
  it('adds a file once and keeps the recording that has a distance', () => {
    const s = initialState();
    expect(addWorkout(s, w({ distance: 0 }), 'strap.fit')).toBe('added');
    expect(addWorkout(s, w({ start: 1799168431 }), 'watch.fit')).toBe('replaced');
    expect(addWorkout(s, w({ distance: 0 }), 'strap.fit')).toBe('duplicate');
    expect(s.workouts).toHaveLength(1);
    expect(s.workouts[0].distance).toBe(1500);
    expect(addWorkout(s, w({ start: 1799168400 + 3600 }), 'later.fit')).toBe('added');
  });
});

describe('backup', () => {
  it('restores everything', () => {
    const s = initialState();
    addWorkout(s, w(), 'a.fit'); s.workouts[0].assigned = '0-6'; s.checks['2-6'] = true; scaleWeek(s, 1, 0.75); s.backupAt = 5; s.changedAt = 4;
    expect(deserialize(serialize(s))).toEqual(s);
  });
  it('rejects anything else', () => {
    expect(() => deserialize('hello')).toThrow('nem mentésfájl');
    expect(() => deserialize('{"a":1}')).toThrow('nem a Training Plan Tracker');
    expect(() => deserialize(serialize(initialState()).replace('"version":1', '"version":2'))).toThrow('újabb');
    expect(() => deserialize(serialize(initialState()).replace('"workouts":[]', '"workouts":[{}]'))).toThrow('sérült');
  });
});
