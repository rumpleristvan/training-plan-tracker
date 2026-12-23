import './style.css';
import { readWorkouts } from '../fit/workouts';
import { compare, weekIndexOf, type DayResult, type Result, type Status, type Totals } from '../plan/compare';
import { addDays, daysBetween, mondayOf, today as todayOf } from '../plan/dates';
import type { DayKind, PlanDay } from '../plan/plans';
import { addWorkout, dayKey, deserialize, editDay, initialState, planOf, scaleWeek, serialize, type State, type Workout } from '../plan/state';
import { cumulative, cumulativeChart, longRunChart } from './charts';
import { DAYS, DAYS_SHORT, KIND, SPORT, STATUS, esc, fmtDate, fmtDateDay, fmtDateYear, fmtKm, fmtPace, fmtPct, fmtRange, fmtTime } from './format';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const inp = (id: string) => $<HTMLInputElement>(id);
const STORE = 'training-plan-tracker:v1';
const TABS = ['week', 'plan', 'summary', 'workouts', 'settings'];

// ---- state ----

let loadError = '';
function load(): State {
  let text: string | null = null;
  try { text = localStorage.getItem(STORE); } catch { loadError = 'A böngésző nem engedi az adatok tárolását, ezért semmi nem marad meg.'; }
  if (!text) return initialState();
  try { return deserialize(text); } catch (e) {
    // keep the unreadable data aside instead of overwriting it with the next change
    try { localStorage.setItem(`${STORE}:hibas`, text); } catch { /* nothing more to do */ }
    loadError = 'A tárolt adatokat nem sikerült beolvasni. ' + (e as Error).message + ' Töltsd vissza a legutóbbi mentést.';
    return initialState();
  }
}

let state = load();
let today = todayOf();
let result: Result = compare(state, today);
let week = weekIndexOf(state, today);

function store(): void {
  try { localStorage.setItem(STORE, serialize(state)); }
  catch { message('Az adatokat nem sikerült eltárolni ezen az eszközön. Készíts mentést a Beállításokban.', true); }
}
/** Call after every change of the data. */
function changed(): void {
  state.changedAt = Date.now();
  store();
  render();
}

function message(text: string, error = false): void {
  const el = $('msg');
  el.textContent = text;
  el.className = 'msg' + (error ? ' bad' : '');
  el.hidden = !text;
}

// ---- pieces ----

const badge = (s: Status, text = STATUS[s].text) => (s === 'rest' ? '' : `<span class="st ${s}"><i aria-hidden="true">${STATUS[s].icon}</i>${text}</span>`);
const kpi = (value: string, label: string, note = '') => `<div class="kpi"><div class="v num">${value}</div><div class="l">${label}</div>${note ? `<div class="n">${note}</div>` : ''}</div>`;
const plannedText = (d: PlanDay) => d.kind === 'rest' ? 'Pihenő' : d.kind === 'cross' ? 'Keresztedzés' : `${d.label ?? KIND[d.kind]}, ${fmtKm(d.km ?? 0)} km`;
const workoutText = (w: Workout) => [SPORT[w.sport], w.distance ? (w.sport === 'swim' ? `${Math.round(w.distance)} m` : `${fmtKm(w.distance / 1000)} km`) : '', fmtTime(w.duration)].filter(Boolean).join(', ');

function diffText(t: Totals): string {
  const d = Math.round((t.actualKm - t.dueKm) * 10) / 10;
  return d === 0 ? 'pontosan a terv szerint' : d > 0 ? `${fmtKm(d)} km-rel a terv felett` : `${fmtKm(-d)} km-rel a terv alatt`;
}

/** The three numbers: km, sessions, long runs; `whole` is the period named in the note. */
function kpis(t: Totals, whole: string): string {
  const km = t.dueKm > 0
    ? kpi(fmtPct(t.actualKm / t.dueKm), `${fmtKm(t.actualKm)} km az eddig esedékes ${fmtKm(t.dueKm)} km-ből`, `${diffText(t)}; ${whole} ${fmtKm(t.plannedKm)} km`)
    : kpi(`${fmtKm(t.actualKm)} km`, `${whole} ${fmtKm(t.plannedKm)} km a terv`, t.originalKm !== t.plannedKm ? `eredetileg ${fmtKm(t.originalKm)} km` : '');
  const ses = kpi(`${t.doneSessions} / ${t.dueSessions || t.sessions}`, t.dueSessions ? 'esedékes edzés teljesült' : 'edzés, még egy sem esedékes',
    [t.partialSessions ? `${t.partialSessions} részben` : '', `${whole} ${t.sessions} edzés`].filter(Boolean).join('; '));
  const lng = t.dueLongs
    ? kpi(fmtPct(t.dueLongKm ? t.longKm / t.dueLongKm : 1), 'a hosszú futásokból', `${t.doneLongs} / ${t.dueLongs} teljesült`)
    : kpi('–', 'hosszú futás', 'még nem esedékes');
  return km + ses + lng;
}

// ---- week ----

function dayRow(d: DayResult): string {
  const actual = d.workouts.map(w => `<div>${workoutText(w)}${w.date !== d.date ? ` <span class="mute">(${fmtDateDay(w.date)})</span>` : ''}</div>`).join('')
    || (d.checked ? '<div>Kézzel jelölve</div>' : '');
  return `<li class="day${d.date === today ? ' today' : ''}"><button type="button" data-day="${d.key}">
    <span class="when"><b>${DAYS[d.day]}</b><span class="mute">${fmtDate(d.date)}${d.date === today ? ' · ma' : ''}</span></span>
    <span class="what"><b>${esc(plannedText(d.planned))}</b>${d.edited ? '<span class="mute"> (módosítva)</span>' : ''}<span class="act">${actual}</span></span>
    <span class="res">${badge(d.status)}${d.ratio !== null ? `<span class="mute num">${fmtPct(d.ratio)}</span>` : ''}</span></button></li>`;
}

function renderWeek(): void {
  const w = result.weeks[week], n = result.weeks.length;
  $('week-title').textContent = `${week + 1}. hét`;
  $('week-sub').textContent = `${fmtRange(w.start, w.end)}${week === weekIndexOf(state, today) && today >= w.start && today <= w.end ? ' · ez a hét' : ''}`;
  $<HTMLButtonElement>('prev').disabled = week === 0;
  $<HTMLButtonElement>('next').disabled = week === n - 1;
  $('week-kpis').innerHTML = kpis(w.totals, 'a teljes héten');
  $('days').innerHTML = w.days.map(dayRow).join('');
  const open = w.days.filter(d => d.status === 'open');
  const openKm = open.filter(d => d.planned.kind !== 'cross').reduce((s, d) => s + (d.planned.km ?? 0), 0);
  $('week-left').textContent = open.length ? `Hátravan: ${open.length} edzés${openKm ? `, ${fmtKm(openKm)} km futás` : ''}.` : '';
  $('extras').innerHTML = w.extras.length
    ? `<h3>Terven felül</h3><ul class="plain">${w.extras.map(x => `<li>${fmtDateDay(x.date)}: ${workoutText(x)}</li>`).join('')}</ul><p class="hint">A futások kilométere beleszámít a heti összegbe.</p>` : '';
}

// ---- plan table ----

function planCell(d: DayResult): string {
  const p = d.planned;
  const plan = p.kind === 'rest' ? '·' : p.kind === 'cross' ? 'Cross' : fmtKm(p.km ?? 0);
  const act = p.kind === 'cross' || p.kind === 'rest' ? '' : d.workouts.length ? fmtKm(d.km) : '';
  const title = `${fmtDateDay(d.date)}: ${plannedText(p)}${d.status !== 'rest' ? `, ${STATUS[d.status].text.toLowerCase()}` : ''}`;
  return `<td><button type="button" class="cell ${d.status}${d.date === today ? ' now' : ''}${d.edited ? ' edited' : ''}" data-day="${d.key}" aria-label="${esc(title)}" title="${esc(title)}">
    <span class="p">${plan}</span><span class="a">${d.status === 'open' || d.status === 'rest' ? '' : `<i>${STATUS[d.status].icon}</i>`}${act}</span></button></td>`;
}

function renderPlan(): void {
  $('plan-table').innerHTML = `<thead><tr><th>Hét</th>${DAYS_SHORT.map(d => `<th>${d}</th>`).join('')}<th>Össz.</th></tr></thead><tbody>`
    + result.weeks.map(w => `<tr${today >= w.start && today <= w.end ? ' class="cur"' : ''}><th scope="row"><button type="button" class="link" data-week="${w.index}">${w.index + 1}.</button><span class="mute">${fmtDate(w.start)}</span></th>`
      + w.days.map(planCell).join('')
      + `<td class="sum"><b>${fmtKm(w.totals.plannedKm)}</b><span class="mute">${w.totals.dueKm || w.totals.actualKm ? fmtKm(w.totals.actualKm) : ''}</span></td></tr>`).join('') + '</tbody>';
  $('legend').innerHTML = (['done', 'over', 'partial', 'low', 'missed'] as Status[]).map(s => badge(s)).join('');
}

// ---- summary ----

function renderSummary(): void {
  const t = result.totals;
  $('sum-kpis').innerHTML = kpis(t, 'a teljes tervben');
  $('sum-orig').textContent = t.originalKm !== t.plannedKm ? `A módosított terv ${fmtKm(t.plannedKm)} km, az eredeti ${fmtKm(t.originalKm)} km.` : '';
  const race = result.race;
  $('race').innerHTML = race ? `<b>${esc(race.planned.label ?? 'Verseny')}, ${fmtDateYear(race.date)}</b> ${race.workouts.length ? `${workoutText(race.workouts[0])} ${badge(race.status)}` : badge(race.status)}<span class="mute"> A verseny távja nincs benne az összesítésben.</span>` : '';
  drawCharts();
  $('week-table').innerHTML = '<thead><tr><th>Hét</th><th>Terv</th><th>Tény</th><th>Arány</th><th>Edzések</th><th>Hosszú</th></tr></thead><tbody>'
    + result.weeks.map(w => {
      const s = w.totals, long = w.days.find(d => d.planned.kind === 'long'), due = s.dueSessions > 0;
      return `<tr${today >= w.start && today <= w.end ? ' class="cur"' : ''}><td><button type="button" class="link" data-week="${w.index}">${w.index + 1}. hét</button></td><td>${fmtKm(s.plannedKm)}</td><td>${due || s.actualKm ? fmtKm(s.actualKm) : ''}</td>`
        + `<td>${s.dueKm ? fmtPct(s.actualKm / s.dueKm) : ''}</td><td>${due ? `${s.doneSessions} / ${s.dueSessions}` : ''}</td><td>${long && long.status !== 'open' ? badge(long.status) : ''}</td></tr>`;
    }).join('') + '</tbody>';
}

function drawCharts(): void {
  const cum = $('cum-chart'), lng = $('long-chart');
  const W = Math.floor(cum.clientWidth);
  if (W < 50) return; // hidden tab
  cum.innerHTML = cumulativeChart(cumulative(result, today), W, 260);
  lng.innerHTML = longRunChart(result.weeks.flatMap(w => w.days.filter(d => d.planned.kind === 'long')), Math.floor(lng.clientWidth), 220);
}

// ---- workouts ----

/** Where a workout ended up: plan day key, or the reason it has none. */
function placeOf(w: Workout): string {
  if (w.assigned === 'none') return 'Nem számít bele';
  for (const wk of result.weeks) {
    const d = wk.days.find(x => x.workouts.includes(w));
    if (d) return `${wk.index + 1}. hét, ${DAYS[d.day].toLowerCase()}: ${plannedText(d.planned)}`;
    if (wk.extras.includes(w)) return `${wk.index + 1}. hét, terven felül`;
  }
  return 'A terv időszakán kívül';
}

function assignOptions(w: Workout): string {
  const i = Math.floor(daysBetween(state.startDate, w.date) / 7);
  let opts = `<option value="">Automatikus</option><option value="none"${w.assigned === 'none' ? ' selected' : ''}>Ne számítson bele</option>`;
  const weeks = result.weeks.filter(x => Math.abs(x.index - i) <= 1 || w.assigned?.startsWith(x.index + '-'));
  for (const wk of weeks)
    opts += `<optgroup label="${wk.index + 1}. hét">` + wk.days.filter(d => d.planned.kind !== 'rest' || d.key === w.assigned)
      .map(d => `<option value="${d.key}"${w.assigned === d.key ? ' selected' : ''}>${DAYS[d.day]}: ${esc(plannedText(d.planned))}</option>`).join('') + '</optgroup>';
  return opts;
}

function renderWorkouts(): void {
  $('wk-empty').hidden = state.workouts.length > 0;
  $('wk-list').innerHTML = [...state.workouts].reverse().map(w => `<li class="wk">
    <div class="top"><b>${fmtDateYear(w.date)} · ${SPORT[w.sport]}</b><button type="button" class="link danger" data-del="${w.id}" aria-label="Törlés: ${fmtDateYear(w.date)}, ${SPORT[w.sport]}">Törlés</button></div>
    <div class="nums num">${w.distance ? `<span>${w.sport === 'swim' ? Math.round(w.distance) + ' m' : fmtKm(w.distance / 1000) + ' km'}</span>` : ''}<span>${fmtTime(w.duration)}</span>${w.sport === 'run' || w.sport === 'walk' ? `<span>${fmtPace(w.duration, w.distance)}</span>` : ''}${w.hrAvg ? `<span>${Math.round(w.hrAvg)} bpm</span>` : ''}</div>
    <div class="mute">${esc(placeOf(w))}</div>
    <label class="field">Melyik edzés volt ez?<select data-assign="${w.id}">${assignOptions(w)}</select></label></li>`).join('');
}

// ---- settings ----

function renderSettings(): void {
  const plan = planOf(state);
  inp('start').value = state.startDate;
  inp('finish').value = addDays(state.startDate, plan.weeks.length * 7 - 1);
  inp('l-partial').value = String(Math.round(state.limits.partial * 100));
  inp('l-done').value = String(Math.round(state.limits.done * 100));
  inp('l-over').value = String(Math.round(state.limits.over * 100));
  $('plan-about').textContent = plan.about;
  $<HTMLAnchorElement>('plan-source').href = plan.source;
  const at = state.backupAt ? new Date(state.backupAt) : null;
  $('backup-info').textContent = at ? `Utolsó mentés: ${fmtDateYear(todayOf(at))}${state.changedAt > state.backupAt ? ' Azóta változtak az adatok.' : ''}` : 'Még nem készült mentés.';
}

const WEEK_MS = 7 * 86400000;
/** Unsaved changes for a week (or since the first use, from the third workout on). */
function backupDue(): boolean {
  if (state.changedAt <= state.backupAt) return false;
  return state.backupAt ? Date.now() - state.backupAt > WEEK_MS && state.workouts.length > 0 : state.workouts.length >= 3;
}

// ---- render ----

function render(): void {
  today = todayOf();
  result = compare(state, today);
  const plan = planOf(state), n = plan.weeks.length;
  $('plan-name').textContent = `${plan.author} – ${plan.name}`;
  $('plan-intro').textContent = plan.about;
  const end = addDays(state.startDate, n * 7 - 1), before = daysBetween(today, state.startDate), left = daysBetween(today, end);
  $('where').textContent = `${n} hetes terv, ${fmtDateYear(state.startDate)} – ${fmtDateYear(end)} `
    + (before > 0 ? `· ${before} nap múlva kezdődik` : left > 0 ? `· ${weekIndexOf(state, today) + 1}. hét, ${left} nap a versenyig` : left === 0 ? '· ma van a verseny' : '· a terv véget ért');
  $('backup-note').hidden = !backupDue();
  renderWeek(); renderPlan(); renderSummary(); renderWorkouts(); renderSettings();
}

function showTab(name: string, focus = false): void {
  for (const t of TABS) {
    const on = t === name, b = $<HTMLButtonElement>('tab-' + t);
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
    $(t).hidden = !on;
    if (on && focus) b.focus();
  }
  if (name === 'summary') drawCharts();
}
TABS.forEach((t, i) => {
  $('tab-' + t).addEventListener('click', () => { message(''); showTab(t); });
  $('tab-' + t).addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) showTab(TABS[(i + step + TABS.length) % TABS.length], true);
  });
});
$('prev').addEventListener('click', () => { week--; renderWeek(); });
$('next').addEventListener('click', () => { week++; renderWeek(); });
$('this-week').addEventListener('click', () => { week = weekIndexOf(state, today); renderWeek(); });
document.addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-week],[data-day],[data-del]');
  if (el?.dataset.week) { week = +el.dataset.week; renderWeek(); showTab('week'); scrollTo({ top: 0 }); }
  if (el?.dataset.day) openDay(el.dataset.day);
  if (el?.dataset.del) {
    const w = state.workouts.find(x => x.id === el.dataset.del);
    if (w && confirm(`Törlöd ezt az edzést? ${fmtDateYear(w.date)}, ${workoutText(w)}`)) { state.workouts = state.workouts.filter(x => x !== w); changed(); }
  }
});
$('wk-list').addEventListener('change', e => {
  const sel = e.target as HTMLSelectElement, w = state.workouts.find(x => x.id === sel.dataset.assign);
  if (!w) return;
  if (sel.value) w.assigned = sel.value; else delete w.assigned;
  changed();
});

// ---- upload ----

async function upload(files: Iterable<File>): Promise<void> {
  const done: string[] = [], bad: string[] = [];
  message('Beolvasás…'); // a file still in iCloud can take a while
  let firstWeek = -1;
  for (const f of files) {
    try {
      for (const data of readWorkouts(new Uint8Array(await f.arrayBuffer()))) {
        const what = `${fmtDate(data.date)} ${SPORT[data.sport].toLowerCase()}`;
        const r = addWorkout(state, data, f.name);
        if (r === 'duplicate') { bad.push(`${what}: ez az edzés már fent van.`); continue; }
        done.push(what + (r === 'replaced' ? ' (a táv nélküli felvétel helyett)' : ''));
        const i = Math.floor(daysBetween(state.startDate, data.date) / 7);
        if (i >= 0 && i < planOf(state).weeks.length) firstWeek = i;
      }
    } catch (e) { bad.push(`${f.name}: ${(e as Error).message}`); }
  }
  message([done.length > 5 ? `Feltöltve: ${done.length} edzés.` : done.length ? `Feltöltve: ${done.join(', ')}.` : '', ...bad].filter(Boolean).join(' '), !done.length);
  if (done.length) {
    if (firstWeek >= 0) week = firstWeek;
    changed();
    showTab(firstWeek >= 0 ? 'week' : 'workouts');
    if (firstWeek < 0) message(`${$('msg').textContent} A terv időszakán kívül esik, ezért nem számít bele.`);
    navigator.storage?.persist?.().catch(() => { /* only a request */ });
  }
}
inp('fit-in').addEventListener('change', () => { const el = inp('fit-in'); void upload([...el.files ?? []]).finally(() => { el.value = ''; }); });
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); document.body.classList.add('drag'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drag'); if (e.dataTransfer?.files.length) void upload([...e.dataTransfer.files]); });

// ---- day dialog ----

const dialog = $<HTMLDialogElement>('day-dialog');
let open: DayResult | null = null;

function openDay(key: string): void {
  const [w, d] = key.split('-').map(Number);
  open = result.weeks[w].days[d];
  const { planned, original } = open;
  $('dd-title').textContent = `${w + 1}. hét, ${DAYS[d].toLowerCase()}, ${fmtDate(open.date)}`;
  $('dd-status').innerHTML = badge(open.status) + (open.ratio !== null ? ` <span class="num">${fmtKm(open.km)} / ${fmtKm(planned.km ?? 0)} km, ${fmtPct(open.ratio)}</span>` : '');
  $('dd-actual').innerHTML = open.workouts.map(x => `<li>${fmtDateDay(x.date)}: ${workoutText(x)}${x.distance && x.sport === 'run' ? `, ${fmtPace(x.duration, x.distance)}` : ''}${x.hrAvg ? `, ${Math.round(x.hrAvg)} bpm` : ''}</li>`).join('');
  $('dd-check-box').hidden = planned.kind !== 'cross';
  inp('dd-check').checked = open.checked;
  $('dd-orig').textContent = `Eredeti terv: ${plannedText(original)}`;
  $('dd-edit').hidden = original.kind === 'race';
  $<HTMLSelectElement>('dd-kind').value = planned.kind;
  inp('dd-km').value = planned.km ? String(planned.km).replace('.', ',') : '';
  inp('dd-km').classList.remove('bad');
  syncKm();
  dialog.showModal();
}
const syncKm = () => { $('dd-km-box').hidden = !['run', 'long'].includes($<HTMLSelectElement>('dd-kind').value); };
$('dd-kind').addEventListener('change', syncKm);
$('dd-check').addEventListener('change', () => {
  if (!open) return;
  if (inp('dd-check').checked) state.checks[open.key] = true; else delete state.checks[open.key];
  changed(); openAgain(open.key);
});
function openAgain(key: string): void { dialog.close(); openDay(key); }
$('dd-save').addEventListener('click', () => {
  if (!open) return;
  const kind = $<HTMLSelectElement>('dd-kind').value as DayKind;
  const day: PlanDay = { kind };
  if (kind === 'run' || kind === 'long') {
    const km = Number(inp('dd-km').value.trim().replace(',', '.'));
    const ok = km > 0 && km <= 100;
    inp('dd-km').classList.toggle('bad', !ok);
    if (!ok) return;
    day.km = Math.round(km * 10) / 10;
  }
  editDay(state, open.week, open.day, day);
  dialog.close(); changed();
});
$('dd-reset').addEventListener('click', () => { if (open) { delete state.edits[dayKey(open.week, open.day)]; dialog.close(); changed(); } });
$('dd-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach(b => b.addEventListener('click', () => { scaleWeek(state, week, +b.dataset.scale!); changed(); }));

// ---- settings actions ----

/** Either date moves the whole plan; the start is always a Monday. */
function moveStart(iso: string): void {
  if (!iso) return renderSettings();
  state.startDate = mondayOf(iso);
  changed();
  week = weekIndexOf(state, today); renderWeek();
}
inp('start').addEventListener('change', () => moveStart(inp('start').value));
inp('finish').addEventListener('change', () => { const v = inp('finish').value; moveStart(v && addDays(mondayOf(v), -7 * (planOf(state).weeks.length - 1))); });
for (const id of ['l-partial', 'l-done', 'l-over']) inp(id).addEventListener('change', () => {
  const [partial, done, over] = ['l-partial', 'l-done', 'l-over'].map(x => Number(inp(x).value) / 100);
  const ok = partial > 0 && partial < done && done <= 1 && over >= 1 && over <= 3;
  $('l-err').hidden = ok;
  if (ok) { state.limits = { partial, done, over }; changed(); }
});

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function backup(): Promise<void> {
  const at = Date.now();
  const file = new File([serialize({ ...state, backupAt: at })], `training-plan-tracker-${todayOf()}.json`, { type: 'application/json' });
  if (isIos && navigator.canShare?.({ files: [file] })) {
    // a plain download is unreliable in an installed iPhone app
    try { await navigator.share({ files: [file] }); } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) message('A mentés nem sikerült: ' + String(e), true);
      return;
    }
  } else {
    const a = document.createElement('a'), url = URL.createObjectURL(file);
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  state.backupAt = at; store(); render();
}
$('backup').addEventListener('click', () => void backup());
$('backup-now').addEventListener('click', () => void backup());
inp('restore').addEventListener('change', async () => {
  const el = inp('restore'), f = el.files?.[0];
  if (!f) return;
  try {
    const s = deserialize(await f.text());
    if (state.workouts.length && !confirm(`A mentés ${s.workouts.length} edzést tartalmaz, és lecseréli a mostani ${state.workouts.length} edzést és a beállításokat. Folytatod?`)) return;
    state = s; store(); week = weekIndexOf(state, today); render();
    message(`Visszatöltve: ${s.workouts.length} edzés.`);
  } catch (e) { message((e as Error).message, true); } finally { el.value = ''; }
});
$('wipe').addEventListener('click', () => {
  if (!confirm('Törlöd az összes feltöltött edzést és módosítást erről az eszközről? Ez nem vonható vissza.')) return;
  state = initialState(); store(); week = weekIndexOf(state, today); render(); message('Az adatok törölve.');
});

// ---- charts: tooltip and resize ----

const tip = $('tip');
document.addEventListener('pointermove', e => {
  const hit = (e.target as Element).closest?.('.hit');
  tip.hidden = !hit;
  if (!hit) return;
  tip.replaceChildren(...hit.getAttribute('data-tip')!.split('|').map(t => Object.assign(document.createElement('div'), { textContent: t })));
  tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px';
  tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
});
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
new ResizeObserver(() => drawCharts()).observe($('cum-chart'));

// another tab changed the data, or the app was left open over midnight
addEventListener('storage', e => { if (e.key === STORE) { state = load(); render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && todayOf() !== today) { week = weekIndexOf(state, todayOf()); render(); } });

// ---- PWA ----

const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
if (isIos && !standalone) $('install').classList.add('show');
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* offline support is optional */ });
}

render();
if (loadError) message(loadError, true);
