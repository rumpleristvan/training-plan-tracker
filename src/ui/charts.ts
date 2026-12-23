/** SVG charts: cumulative kilometres, and planned vs. actual long runs. */
import type { DayResult, Result } from '../plan/compare';
import { fmtDate, fmtKm } from './format';

const L = 40, R = 14, T = 14, B = 26;

function niceStep(max: number): number {
  for (const s of [5, 10, 20, 50, 100, 200, 500]) if (max / s <= 5) return s;
  return 1000;
}

function frame(W: number, H: number, max: number, y: (v: number) => number, xLabels: { x: number; text: string }[]): string {
  let s = '';
  const step = niceStep(max);
  for (let v = 0; v <= max; v += step)
    s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  return s + xLabels.map(l => `<text x="${l.x}" y="${H - 7}" text-anchor="middle">${l.text}</text>`).join('');
}

/** Which weeks get a label on a narrow axis. */
const labelled = (i: number, n: number, W: number) => W > 560 || i % 3 === 2 || i === 0 || (i === n - 1 && n % 3 === 0);

export interface CumPoint { date: string; plan: number; actual: number | null }

/** Daily cumulative sums; the actual line ends today. */
export function cumulative(r: Result, today: string): CumPoint[] {
  const days = r.weeks.flatMap(w => w.days), first = days[0].date, last = days[days.length - 1].date;
  const kmOn = new Map<string, number>();
  const runs = [...days.filter(d => d.planned.kind !== 'race').flatMap(d => d.workouts), ...r.weeks.flatMap(w => w.extras)].filter(w => w.sport === 'run');
  for (const w of runs) {
    const date = w.date < first ? first : w.date > last ? last : w.date; // assigned by hand from outside the plan
    kmOn.set(date, (kmOn.get(date) ?? 0) + w.distance / 1000);
  }
  let plan = 0, actual = 0;
  return days.map(d => {
    if (d.planned.kind === 'run' || d.planned.kind === 'long') plan += d.planned.km ?? 0;
    actual += kmOn.get(d.date) ?? 0;
    return { date: d.date, plan, actual: d.date <= today ? actual : null };
  });
}

export function cumulativeChart(points: CumPoint[], W: number, H: number): string {
  const n = points.length, max = Math.max(1, ...points.map(p => Math.max(p.plan, p.actual ?? 0))) * 1.04;
  const x = (day: number) => L + (day / n) * (W - L - R), y = (v: number) => H - B - (v / max) * (H - T - B);
  const path = (vals: number[]) => [0, ...vals].map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const act = points.filter(p => p.actual !== null).map(p => p.actual!);
  const last = act.length, weeks = Array.from({ length: n / 7 }, (_, i) => i), w = (W - L - R) / n;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Halmozott futókilométerek: terv és tény">`
    + frame(W, H, max, y, weeks.filter(i => labelled(i, weeks.length, W)).map(i => ({ x: x(i * 7 + 3.5), text: i + 1 + '.' })))
    + `<path d="${path(points.map(p => p.plan))}" class="plan-line"/>`
    + (last ? `<path d="${path(act)}" class="act-line"/><circle cx="${x(last)}" cy="${y(act[last - 1])}" r="5" class="act-dot"/>` : '')
    + points.map((p, i) => `<rect x="${x(i + 0.5)}" y="${T}" width="${w}" height="${H - T - B}" class="hit" data-tip="${Math.floor(i / 7) + 1}. hét, ${fmtDate(p.date)}|Terv: ${fmtKm(p.plan)} km${p.actual === null ? '' : `|Tény: ${fmtKm(p.actual)} km`}"/>`).join('') + '</svg>';
}

export function longRunChart(days: DayResult[], W: number, H: number): string {
  const n = days.length, max = Math.max(1, ...days.map(d => Math.max(d.planned.km ?? 0, d.km))) * 1.04;
  const slot = (W - L - R) / Math.max(1, n), bw = Math.min(26, slot * 0.72);
  const y = (v: number) => H - B - (v / max) * (H - T - B);
  const bar = (cx: number, w: number, v: number, cls: string) => {
    if (v <= 0) return '';
    const top = y(v), r = Math.min(4, w / 2, H - B - top), x0 = cx - w / 2;
    return `<path class="${cls}" d="M${x0},${H - B}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + w - r}Q${x0 + w},${top} ${x0 + w},${top + r}V${H - B}Z"/>`;
  };
  const cx = (i: number) => L + slot * (i + 0.5);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Hosszú futások: terv és tény hetente">`
    + frame(W, H, max, y, days.map((d, i) => ({ x: cx(i), text: d.week + 1 + '.', i })).filter(l => labelled(l.i, n, W)))
    + days.map((d, i) => bar(cx(i), bw, d.planned.km ?? 0, 'plan-bar') + bar(cx(i), bw * 0.56, d.km, 'act-bar')
      + `<rect x="${cx(i) - slot / 2}" y="${T}" width="${slot}" height="${H - T - B}" class="hit" data-tip="${d.week + 1}. hét, ${fmtDate(d.date)}|Terv: ${fmtKm(d.planned.km ?? 0)} km${d.workouts.length ? `|Tény: ${fmtKm(d.km)} km` : ''}"/>`).join('')
    + '</svg>';
}
