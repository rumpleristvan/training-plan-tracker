/** Synthetic FIT files for the tests. */
import { FIT_EPOCH, MSG, buildFile, concat, encodeDefinition, u16le, u32le } from '../../src/fit/fit';

const HEADER = Uint8Array.from([14, 0x20, ...u16le(2100), 0, 0, 0, 0, ...'.FIT'.split('').map(c => c.charCodeAt(0)), 0, 0]);

export interface SynthSession { start: string; sport: number; km: number | null; minutes: number; hr?: number }

/** start: UTC ISO time; offsetH: local time stored in the file; recordKm: distance in the records too. */
export function makeFit(sessions: SynthSession[], opts: { offsetH?: number; recordKm?: boolean } = {}): Uint8Array {
  const parts: Uint8Array[] = [];
  const secs = (iso: string) => Date.parse(iso) / 1000 - FIT_EPOCH;
  parts.push(encodeDefinition(1, MSG.RECORD, [[253, 4, 134], [3, 1, 2], [5, 4, 134]]));
  for (const s of sessions) {
    const n = s.minutes * 60;
    for (let i = 0; i <= n; i += 60)
      parts.push(Uint8Array.from([1, ...u32le(secs(s.start) + i), s.hr ?? 255, ...u32le(opts.recordKm && s.km ? Math.round(s.km * 1e5 * i / n) : 0xffffffff)]));
  }
  parts.push(encodeDefinition(0, MSG.SESSION, [[2, 4, 134], [5, 1, 0], [7, 4, 134], [8, 4, 134], [9, 4, 134]]));
  for (const s of sessions) {
    const ms = u32le(s.minutes * 60000);
    parts.push(Uint8Array.from([0, ...u32le(secs(s.start)), s.sport, ...ms, ...ms, ...u32le(s.km === null || opts.recordKm ? 0xffffffff : Math.round(s.km * 1e5))]));
  }
  if (opts.offsetH !== undefined) {
    const end = secs(sessions[sessions.length - 1].start) + 3600;
    parts.push(encodeDefinition(0, 34, [[253, 4, 134], [5, 4, 134]]));
    parts.push(Uint8Array.from([0, ...u32le(end), ...u32le(end + opts.offsetH * 3600)]));
  }
  return buildFile(HEADER, concat(parts));
}
