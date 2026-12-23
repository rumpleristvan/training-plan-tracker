/**
 * Plan vs. actual.
 *
 * Runs of a week are matched to that week's planned runs: runs of the same day count as one, then the
 * pairing with the smallest total cost wins (days moved + distance difference). So a run done a day later
 * still counts, and a long run done on Sunday is still the long run. The user can override any pairing.
 * Kilometres count every run of the week, also those without a planned pair. The race stands apart:
 * it is compared with its own distance but never added to the training totals (as in the printed plan).
 */
import { addDays, daysBetween } from './dates';
import type { PlanDay } from './plans';
import { dayKey, originalDay, planOf, plannedDay, type Limits, type State, type Workout } from './state';

/** 'open': today or later and nothing done yet; 'rest': nothing planned. */
export type Status = 'done' | 'over' | 'partial' | 'low' | 'missed' | 'open' | 'rest';

export interface DayResult {
  key: string; week: number; day: number; date: string;
  planned: PlanDay; original: PlanDay; edited: boolean;
  workouts: Workout[];     // matched to this day
  km: number;              // actual km of a planned run
  ratio: number | null;    // actual / planned km
  status: Status;
  checked: boolean;        // cross-training ticked by hand
}

export interface Totals {
  plannedKm: number;       // whole period
  originalKm: number;      // same, before edits
  dueKm: number;           // planned up to now (today's run only once it is done)
  actualKm: number;        // every run of the period, without the race
  sessions: number; dueSessions: number; doneSessions: number; partialSessions: number; // with cross-training
  dueLongKm: number; longKm: number; // a long run counts up to its planned distance
  dueLongs: number; doneLongs: number;
}

export interface WeekResult { index: number; start: string; end: string; days: DayResult[]; extras: Workout[]; totals: Totals }
export interface Result { weeks: WeekResult[]; totals: Totals; race: DayResult | null; outside: Workout[]; ignored: Workout[] }

const round1 = (v: number) => Math.round(v * 10) / 10;
const isTraining = (d: PlanDay) => d.kind === 'run' || d.kind === 'long';
const kmOf = (ws: Workout[]) => ws.reduce((s, w) => s + w.distance, 0) / 1000;

const SHIFT_COST = 0.15; // moving a run by one day costs as much as 15% distance difference

/** Cheapest pairing of runs (by day) with planned runs; as many pairs as possible. Returns slot index → unit index. */
export function matchRuns(units: { day: number; km: number }[], slots: { day: number; km: number }[]): Map<number, number> {
  const cost = (u: { day: number; km: number }, s: { day: number; km: number }) =>
    Math.abs(u.day - s.day) * SHIFT_COST + (Math.max(u.km, s.km) > 0 ? 1 - Math.min(u.km, s.km) / Math.max(u.km, s.km) : 0);
  const pairs = Math.min(units.length, slots.length);
  let best = Infinity, bestMap = new Map<number, number>();
  const cur = new Map<number, number>();
  const used = new Set<number>();
  const walk = (slot: number, sum: number) => {
    if (sum >= best) return;
    if (cur.size === pairs) { best = sum; bestMap = new Map(cur); return; }
    if (slot === slots.length) return;
    for (let u = 0; u < units.length; u++) {
      if (used.has(u)) continue;
      used.add(u); cur.set(slot, u);
      walk(slot + 1, sum + cost(units[u], slots[slot]));
      used.delete(u); cur.delete(slot);
    }
    if (slots.length - slot - 1 >= pairs - cur.size) walk(slot + 1, sum); // leave this slot empty
  };
  walk(0, 0);
  return bestMap;
}

export function runStatus(km: number, plannedKm: number, past: boolean, any: boolean, l: Limits): Status {
  if (!any) return past ? 'missed' : 'open';
  const r = plannedKm > 0 ? km / plannedKm : 1;
  // compared in whole percents, as shown on screen
  const pct = Math.round(r * 100) / 100;
  return pct > l.over ? 'over' : pct >= l.done ? 'done' : pct >= l.partial ? 'partial' : 'low';
}

const emptyTotals = (): Totals => ({
  plannedKm: 0, originalKm: 0, dueKm: 0, actualKm: 0, sessions: 0, dueSessions: 0, doneSessions: 0, partialSessions: 0,
  dueLongKm: 0, longKm: 0, dueLongs: 0, doneLongs: 0,
});

export function compare(state: State, today: string): Result {
  const plan = planOf(state);
  const nWeeks = plan.weeks.length;
  const outside: Workout[] = [], ignored: Workout[] = [];
  const auto: Workout[][] = plan.weeks.map(() => []);
  const manual = new Map<string, Workout[]>();
  for (const w of state.workouts) {
    if (w.assigned === 'none') { ignored.push(w); continue; }
    if (w.assigned) { manual.set(w.assigned, [...(manual.get(w.assigned) ?? []), w]); continue; }
    const i = Math.floor(daysBetween(state.startDate, w.date) / 7);
    if (i < 0 || i >= nWeeks) outside.push(w); else auto[i].push(w);
  }

  let race: DayResult | null = null;
  const weeks = plan.weeks.map((_, week): WeekResult => {
    const start = addDays(state.startDate, week * 7);
    const matched = new Map<number, Workout[]>(); // day → workouts
    for (let d = 0; d < 7; d++) { const m = manual.get(dayKey(week, d)); if (m) matched.set(d, m); }
    const planned = Array.from({ length: 7 }, (_, d) => plannedDay(state, week, d));
    const dayIn = (w: Workout) => daysBetween(start, w.date);

    let runs = auto[week].filter(w => w.sport === 'run');
    const extras: Workout[] = [];
    // the race can only be done on its own day
    planned.forEach((p, d) => {
      if (p.kind !== 'race' || matched.has(d)) return;
      const own = runs.filter(w => dayIn(w) === d);
      if (own.length) { matched.set(d, own); runs = runs.filter(w => !own.includes(w)); }
    });
    const byDay = [...new Set(runs.map(dayIn))].map(day => {
      const list = runs.filter(w => dayIn(w) === day);
      return { day, km: kmOf(list), list };
    });
    const slots = planned.map((p, day) => ({ day, km: p.km ?? 0, p })).filter(s => isTraining(s.p) && !matched.has(s.day));
    const pairs = matchRuns(byDay, slots);
    pairs.forEach((u, s) => matched.set(slots[s].day, byDay[u].list));
    const usedUnits = new Set(pairs.values());
    byDay.forEach((u, i) => { if (!usedUnits.has(i)) extras.push(...u.list); });

    // cross-training: any other sport of the week, the one closest to the planned day
    const others = auto[week].filter(w => w.sport !== 'run');
    planned.forEach((p, d) => {
      if (p.kind !== 'cross' || matched.has(d) || !others.length) return;
      others.sort((a, b) => Math.abs(dayIn(a) - d) - Math.abs(dayIn(b) - d));
      matched.set(d, [others.shift()!]);
    });
    extras.push(...others);
    extras.sort((a, b) => a.start - b.start);

    const t = emptyTotals();
    const days = planned.map((p, d): DayResult => {
      const key = dayKey(week, d), date = addDays(start, d), workouts = matched.get(d) ?? [];
      const past = date < today, checked = p.kind === 'cross' && !!state.checks[key];
      const original = originalDay(state, week, d);
      const r: DayResult = {
        key, week, day: d, date, planned: p, original, edited: !!state.edits[key], workouts,
        km: 0, ratio: null, status: 'rest', checked,
      };
      const runKm = kmOf(workouts.filter(w => w.sport === 'run'));
      if (isTraining(original)) t.originalKm += original.km ?? 0;
      if (p.kind === 'cross') {
        r.status = workouts.length || checked ? 'done' : past ? 'missed' : 'open';
      } else if (p.kind !== 'rest') {
        r.km = runKm;
        r.status = runStatus(runKm, p.km ?? 0, past, workouts.length > 0, state.limits);
        if (workouts.length && p.km) r.ratio = runKm / p.km;
      }
      if (p.kind === 'race') { race = r; return r; }
      t.actualKm += runKm;
      if (p.kind === 'rest') return r;
      const due = past || r.status !== 'open';
      const good = r.status === 'done' || r.status === 'over';
      t.sessions++;
      if (due) t.dueSessions++;
      if (good) t.doneSessions++;
      if (r.status === 'partial') t.partialSessions++;
      if (isTraining(p)) {
        t.plannedKm += p.km ?? 0;
        if (due) t.dueKm += p.km ?? 0;
        if (p.kind === 'long' && due) {
          t.dueLongs++; t.dueLongKm += p.km ?? 0; t.longKm += Math.min(runKm, p.km ?? 0);
          if (good) t.doneLongs++;
        }
      }
      return r;
    });
    t.actualKm += kmOf(extras.filter(w => w.sport === 'run'));
    return { index: week, start, end: addDays(start, 6), days, extras, totals: tidy(t) };
  });

  const totals = emptyTotals();
  for (const w of weeks) for (const k of Object.keys(totals) as (keyof Totals)[]) totals[k] += w.totals[k];
  return { weeks, totals: tidy(totals), race, outside, ignored };
}

/** Planned sums like 24.099999 → 24.1. */
function tidy(t: Totals): Totals {
  for (const k of ['plannedKm', 'originalKm', 'dueKm', 'dueLongKm'] as const) t[k] = round1(t[k]);
  return t;
}

/** Index of the week containing the day, limited to the plan. */
export const weekIndexOf = (state: State, date: string): number =>
  Math.max(0, Math.min(planOf(state).weeks.length - 1, Math.floor(daysBetween(state.startDate, date) / 7)));
