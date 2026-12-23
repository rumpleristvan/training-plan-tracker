/** Everything the app remembers. Stored as JSON in the browser; the backup file has the same content. */
import type { Sport, WorkoutData } from '../fit/workouts';
import { isIsoDate, mondayOf } from './dates';
import { PLANS, planById, type DayKind, type Plan, type PlanDay } from './plans';

export interface Workout extends WorkoutData {
  id: string;
  file: string;
  /** Chosen by hand: a plan day ("week-day", 0-based) or 'none' = left out. Missing: matched automatically. */
  assigned?: string;
}

export interface Limits { partial: number; done: number; over: number }
export const DEFAULT_LIMITS: Limits = { partial: 0.5, done: 0.9, over: 1.1 };

export interface State {
  planId: string;
  startDate: string;                 // Monday of week 1
  edits: Record<string, PlanDay>;    // changed plan days by key
  checks: Record<string, true>;      // cross-training ticked by hand
  workouts: Workout[];
  limits: Limits;
  changedAt: number;                 // ms, last change of the data
  backupAt: number;                  // ms, last backup (0 = never)
}

export const dayKey = (week: number, day: number) => `${week}-${day}`;

export const initialState = (plan: Plan = PLANS[0]): State => ({
  planId: plan.id, startDate: plan.defaultStart, edits: {}, checks: {}, workouts: [], limits: { ...DEFAULT_LIMITS }, changedAt: 0, backupAt: 0,
});

export const planOf = (s: State): Plan => planById(s.planId) ?? PLANS[0];
export const originalDay = (s: State, w: number, d: number): PlanDay => planOf(s).weeks[w][d];
export const plannedDay = (s: State, w: number, d: number): PlanDay => s.edits[dayKey(w, d)] ?? originalDay(s, w, d);

const sameDay = (a: PlanDay, b: PlanDay) => a.kind === b.kind && a.km === b.km;

/** Change a plan day; setting it back to the original removes the edit. */
export function editDay(s: State, w: number, d: number, day: PlanDay): void {
  const orig = originalDay(s, w, d);
  if (sameDay(orig, day)) delete s.edits[dayKey(w, d)];
  else s.edits[dayKey(w, d)] = orig.label && orig.kind === day.kind ? { ...day, label: orig.label } : day;
}

/** Scale every run of a week from the original plan (1 = back to the original); the race is never scaled. */
export function scaleWeek(s: State, w: number, factor: number): void {
  planOf(s).weeks[w].forEach((orig, d) => {
    if (factor === 1) { delete s.edits[dayKey(w, d)]; return; }
    if ((orig.kind === 'run' || orig.kind === 'long') && orig.km) editDay(s, w, d, { ...orig, km: Math.round(orig.km * factor * 10) / 10 });
  });
}

// ---- adding workouts ----

export type AddResult = 'added' | 'duplicate' | 'replaced';

/** The same workout from two sources (watch and chest strap) overlaps in time. */
function overlaps(a: WorkoutData, b: WorkoutData): boolean {
  const shared = Math.min(a.start + a.elapsed, b.start + b.elapsed) - Math.max(a.start, b.start);
  return shared > 0.5 * Math.min(a.elapsed, b.elapsed) || a.start === b.start;
}

/** Adds a workout once; of two recordings of the same workout the one with a distance is kept. */
export function addWorkout(s: State, data: WorkoutData, file: string): AddResult {
  const i = s.workouts.findIndex(w => w.sport === data.sport && overlaps(w, data));
  if (i >= 0) {
    const old = s.workouts[i];
    if (old.distance > 0 || data.distance <= 0) return 'duplicate';
    s.workouts[i] = { ...old, ...data, file, id: old.id };
    return 'replaced';
  }
  s.workouts.push({ ...data, file, id: `${data.start}-${data.sport}` });
  s.workouts.sort((a, b) => a.start - b.start);
  return 'added';
}

// ---- JSON ----

const FORMAT = 'training-plan-tracker';
export const serialize = (s: State) => JSON.stringify({ format: FORMAT, version: 1, ...s });

const KINDS: DayKind[] = ['run', 'long', 'race', 'cross', 'rest'];
const SPORTS: Sport[] = ['run', 'bike', 'swim', 'walk', 'other'];
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});

/** Reads a stored state or a backup file; throws on anything else, so a wrong file can't wipe the data. */
export function deserialize(text: string): State {
  let raw: Record<string, unknown>;
  try { raw = obj(JSON.parse(text)); } catch { throw new Error('Ez nem mentésfájl.'); }
  if (raw.format !== FORMAT) throw new Error('Ez nem a Training Plan Tracker mentése.');
  if (raw.version !== 1) throw new Error('A mentés újabb verzióból származik. Frissítsd az appot.');
  const plan = planById(String(raw.planId));
  if (!plan) throw new Error('A mentés ismeretlen edzéstervhez tartozik.');
  if (!isIsoDate(raw.startDate) || !Array.isArray(raw.workouts)) throw new Error('A mentés sérült.');

  const s = initialState(plan);
  s.startDate = mondayOf(raw.startDate);
  const validKey = (k: string) => { const m = /^(\d+)-([0-6])$/.exec(k); return !!m && +m[1] < plan.weeks.length; };
  for (const [k, v] of Object.entries(obj(raw.edits))) {
    const d = obj(v), kind = KINDS.find(x => x === d.kind);
    if (!validKey(k) || !kind) continue;
    const day: PlanDay = { kind };
    if (num(d.km)) day.km = d.km;
    if (typeof d.label === 'string') day.label = d.label;
    s.edits[k] = day;
  }
  for (const [k, v] of Object.entries(obj(raw.checks))) if (v === true && validKey(k)) s.checks[k] = true;
  for (const item of raw.workouts) {
    const w = obj(item), sport = SPORTS.find(x => x === w.sport);
    if (!sport || !num(w.start) || !isIsoDate(w.date) || !num(w.distance) || !num(w.duration) || !num(w.elapsed)) throw new Error('A mentés sérült.');
    const out: Workout = {
      id: `${w.start}-${sport}`, file: String(w.file ?? ''), start: w.start, date: w.date, sport,
      distance: w.distance, duration: w.duration, elapsed: w.elapsed, hrAvg: num(w.hrAvg) ? w.hrAvg : null,
    };
    if (typeof w.assigned === 'string' && (w.assigned === 'none' || validKey(w.assigned))) out.assigned = w.assigned;
    s.workouts.push(out);
  }
  s.workouts.sort((a, b) => a.start - b.start);
  const l = obj(raw.limits);
  if (num(l.partial) && num(l.done) && num(l.over) && l.partial < l.done && l.done <= l.over) s.limits = { partial: l.partial, done: l.done, over: l.over };
  if (num(raw.changedAt)) s.changedAt = raw.changedAt;
  if (num(raw.backupAt)) s.backupAt = raw.backupAt;
  return s;
}
