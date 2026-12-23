/** Reads what the plan comparison needs from a FIT file: day, sport, distance, time, average heart rate. */
import { FIT_EPOCH, FitError, INVALID_U32, MSG, dataMessages, parseFit } from './fit';

export type Sport = 'run' | 'bike' | 'swim' | 'walk' | 'other';

export interface WorkoutData {
  start: number;       // Unix seconds
  date: string;        // local calendar day of the start, ISO
  sport: Sport;
  distance: number;    // m, 0 if the file has none
  duration: number;    // s, without pauses
  elapsed: number;     // s, with pauses
  hrAvg: number | null;
}

const ACTIVITY = 34;
/** FIT session sport numbers; 3 is the transition of a triathlon. */
const SPORTS: Record<number, Sport> = { 1: 'run', 2: 'bike', 5: 'swim', 11: 'walk', 17: 'walk' };
const TRANSITION = 3;

const valid = (v: number | undefined): v is number => v !== undefined && v !== INVALID_U32;

/** Seconds to add to UTC: from the file if it stores the watch's local time, else from the device's time zone. */
function utcOffset(activity: Record<number, number> | undefined, start: number): number {
  if (activity && valid(activity[5]) && valid(activity[253])) {
    const off = activity[5] - activity[253];
    if (Math.abs(off) <= 14 * 3600) return off;
  }
  return -new Date(start * 1000).getTimezoneOffset() * 60;
}

/** One entry per sport session (a triathlon file has several). */
export function readWorkouts(bytes: Uint8Array): WorkoutData[] {
  const { msgs } = parseFit(bytes);
  const activity = dataMessages(msgs, ACTIVITY)[0]?.vals;
  const records = dataMessages(msgs, MSG.RECORD).map(m => m.vals).filter(v => valid(v[253]));
  const out: WorkoutData[] = [];
  for (const { vals: s } of dataMessages(msgs, MSG.SESSION)) {
    if (s[5] === TRANSITION || !valid(s[2])) continue;
    const elapsed = (valid(s[7]) ? s[7] : valid(s[8]) ? s[8] : 0) / 1000;
    const duration = valid(s[8]) ? s[8] / 1000 : elapsed;
    const own = records.filter(r => r[253] >= s[2] && r[253] <= s[2] + elapsed);
    let distance = valid(s[9]) ? s[9] / 100 : 0;
    if (!distance) {
      const d = own.map(r => r[5]).filter(valid);
      if (d.length) distance = (d[d.length - 1] - d[0]) / 100;
    }
    const hr = own.map(r => r[3]).filter(h => h > 0 && h < 255);
    const start = s[2] + FIT_EPOCH;
    out.push({
      start,
      date: new Date((start + utcOffset(activity, start)) * 1000).toISOString().slice(0, 10),
      sport: SPORTS[s[5]] ?? 'other',
      distance: Math.max(0, distance), duration, elapsed,
      hrAvg: hr.length ? hr.reduce((a, b) => a + b, 0) / hr.length : s[16] > 0 && s[16] < 255 ? s[16] : null,
    });
  }
  if (!out.length) throw new FitError('A fájlban nincs edzés (hiányzik az összesítő).');
  return out;
}
