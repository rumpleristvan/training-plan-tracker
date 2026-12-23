import type { Status } from '../plan/compare';
import type { DayKind } from '../plan/plans';
import type { Sport } from '../fit/workouts';
import { weekday } from '../plan/dates';

const MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
export const DAYS = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'];
export const DAYS_SHORT = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];

export const fmtDate = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}.`;
export const fmtDateYear = (iso: string) => `${iso.slice(0, 4)}. ${fmtDate(iso)}`;
export const fmtDateDay = (iso: string) => `${fmtDate(iso)} ${DAYS[weekday(iso)].toLowerCase()}`;
export const fmtRange = (a: string, b: string) => `${fmtDate(a)} – ${a.slice(5, 7) === b.slice(5, 7) ? +b.slice(8) + '.' : fmtDate(b)}`;

/** 4.8 → "4,8", 42.195 → "42,2" */
export const fmtKm = (km: number) => (Math.round(km * 10) / 10).toFixed(1).replace('.', ',');
export const fmtPct = (r: number) => Math.round(r * 100) + '%';
export function fmtTime(sec: number): string {
  const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
}
export const fmtPace = (sec: number, m: number) => (m > 0 ? `${fmtTime(sec / (m / 1000))} /km` : '–');

export const SPORT: Record<Sport, string> = { run: 'Futás', bike: 'Kerékpár', swim: 'Úszás', walk: 'Séta, túra', other: 'Más edzés' };
export const KIND: Record<DayKind, string> = { run: 'Futás', long: 'Hosszú futás', race: 'Verseny', cross: 'Keresztedzés', rest: 'Pihenő' };
export const STATUS: Record<Status, { icon: string; text: string }> = {
  done: { icon: '✓', text: 'Teljesült' },
  over: { icon: '▲', text: 'Túlteljesítve' },
  partial: { icon: '½', text: 'Részben' },
  low: { icon: '↓', text: 'Kevés' },
  missed: { icon: '✕', text: 'Kimaradt' },
  open: { icon: '○', text: 'Hátravan' },
  rest: { icon: '', text: '' },
};

export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
