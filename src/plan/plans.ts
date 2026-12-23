/**
 * Training plans. The app shows one plan at a time; to add another, append it to PLANS
 * (weeks of any number, always Monday to Sunday). Nothing else depends on a specific plan.
 */
export type DayKind = 'run' | 'long' | 'race' | 'cross' | 'rest';

export interface PlanDay {
  kind: DayKind;
  /** Planned distance in km; only for run, long and race. */
  km?: number;
  /** Shown instead of the generic name, e.g. "Félmaraton". */
  label?: string;
}

export interface Plan {
  id: string;
  author: string;
  name: string;
  /** What the plan prepares for, e.g. "maraton". */
  goal: string;
  source: string;
  about: string;
  /** Start date offered at first use (a Monday). */
  defaultStart: string;
  weeks: PlanDay[][];
}

const REST: PlanDay = { kind: 'rest' };
const CROSS: PlanDay = { kind: 'cross' };
const run = (km: number): PlanDay => ({ kind: 'run', km });
const long = (km: number, label?: string): PlanDay => (label ? { kind: 'long', km, label } : { kind: 'long', km });

/** Novice 1 week: Tue, Wed, Thu runs, Saturday long run, Sunday cross-training. */
const week = (tue: number, wed: number, thu: number, sat: number): PlanDay[] =>
  [REST, run(tue), run(wed), run(thu), REST, long(sat), CROSS];

export const HIGDON_NOVICE_1: Plan = {
  id: 'higdon-novice-1',
  author: 'Hal Higdon',
  name: 'Novice 1',
  goal: 'maraton',
  source: 'https://www.halhigdon.com/training-programs/marathon-training/novice-1-marathon/',
  about: 'Első maratonra készült terv: heti négy futás, egy könnyű keresztedzés és két pihenőnap. '
    + 'A szerdai és a szombati futás fokozatosan nő, a 15. hét után csökken a terhelés.',
  defaultStart: '2027-01-04',
  weeks: [
    week(4.8, 4.8, 4.8, 9.7),
    week(4.8, 4.8, 4.8, 11.3),
    week(4.8, 6.4, 4.8, 8.1),
    week(4.8, 6.4, 4.8, 14.5),
    week(4.8, 8.1, 4.8, 16.1),
    week(4.8, 8.1, 4.8, 11.3),
    week(4.8, 9.7, 4.8, 19.3),
    [REST, run(4.8), run(9.7), run(4.8), REST, REST, long(21.1, 'Félmaraton')],
    week(4.8, 11.3, 6.4, 16.1),
    week(4.8, 11.3, 6.4, 24.1),
    week(6.4, 12.9, 6.4, 25.7),
    week(6.4, 12.9, 8.1, 19.3),
    week(6.4, 14.5, 8.1, 29.0),
    week(8.1, 14.5, 8.1, 22.5),
    week(8.1, 16.1, 8.1, 32.2),
    week(8.1, 12.9, 6.4, 19.3),
    week(6.4, 9.7, 4.8, 12.9),
    [REST, run(4.8), run(6.4), run(3.2), REST, REST, { kind: 'race', km: 42.195, label: 'Maraton' }],
  ],
};

export const PLANS: Plan[] = [HIGDON_NOVICE_1];
export const planById = (id: string): Plan | undefined => PLANS.find(p => p.id === id);
