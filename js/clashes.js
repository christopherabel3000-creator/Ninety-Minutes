// League matches abroad postponed for cups and continental football, as the English leagues do (cups.js): a
// league match on, or the day before or after, one of a club's cup or continental matches moves to a free midweek,
// the first Tuesday or Wednesday outside the league's breaks with no other match for either club the day before,
// on the day or the day after (inside the season if there is one, otherwise just after it). A play-off round whose
// next leg clashes is put back a day or more. Every results-level and full country is checked whenever a cup or
// continental round is drawn, a play-off round is made, or a league season (or its split) begins; the news says
// when it is our match.
import { CFG } from './lite.js';
import { compName, ckey, parseKey } from './continental.js';

const D = 0, H = 1, A = 2, HG = 3;
const near = (x, y) => Math.abs(x - y) <= 1;
const weekday = day => new Date(day * 864e5).getUTCDay();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateText = day => { const d = new Date(day * 864e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };

function inBreaks(C, day) {
  const d = new Date(day * 864e5), v = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return (C.breaks || []).some(([m1, d1, m2, d2]) => { const a = m1 * 100 + d1, b = m2 * 100 + d2; return a <= b ? v >= a && v <= b : v >= a || v <= b; });
}

// A club's coming days in a continental competition's current round or stage.
function contDaysOf(comp, key) {
  const st = comp.stages[comp.stages.length - 1];
  if (!st || st.done) return [];
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    return R && !R.done && R.ties.some(t => !t.winner && (t.h === key || t.a === key)) ? R.days.slice(R.leg) : [];
  }
  return st.fx.filter(f => f[3] < 0 && (f[1] === key || f[2] === key)).map(f => f[0]);
}

// A club's coming match days: its league matches, and its other matches (play-offs, cups, continental) with why.
function matchDays(world, L, id, { playoffs = true } = {}) {
  const key = ckey(L.code, id), today = world.date;
  const league = [], other = [];
  const us = t => !t.winner && (t.h === id || t.a === id);
  for (const div of L.divs) for (let i = div.ptr; i < div.fx.length; i++) { const f = div.fx[i]; if (f[HG] < 0 && (f[H] === id || f[A] === id)) league.push(f[D]); }
  if (playoffs) for (const K of L.ko) {
    if (K.done) continue;
    for (const f of K.gfx || []) if (f[HG] < 0 && (f[H] === id || f[A] === id)) other.push({ d: f[D], why: K.label });
    const R = K.rounds[K.r];
    if (R && R.ties.some(us)) R.days.slice(K.leg).forEach(d => other.push({ d, why: K.label }));
  }
  for (const cup of L.cups) {
    const R = !cup.done && cup.rounds[cup.r];
    if (R && R.drawn && R.ties.some(us)) R.days.slice(cup.leg).forEach(d => other.push({ d, why: cup.name }));
  }
  if (world.cont) for (const comp of world.cont.comps) if (!comp.done) contDaysOf(comp, key).forEach(d => other.push({ d, why: compName(comp.key) }));
  return { league: league.filter(d => d > today), other: other.filter(x => x.d > today) };
}

// The first free midweek for a league match from a day.
function freeMidweek(world, L, div, f, from) {
  const C = CFG[L.code];
  const a = matchDays(world, L, f[H]), b = matchDays(world, L, f[A]);
  const busy = [...a.league, ...b.league, ...a.other.map(x => x.d), ...b.other.map(x => x.d)];
  const ok = d => (weekday(d) === 2 || weekday(d) === 3) && !inBreaks(C, d) && !busy.some(x => near(x, d));
  const last = Math.max(...div.fx.map(x => x[D]));
  for (let d = from; d < last - 1; d++) if (ok(d)) return d;
  for (let d = Math.max(from, last + 2); d < last + 90; d++) if (ok(d)) return d;
  return Math.max(from, last + 3);
}

// Our club abroad, if it plays in this country.
function ours(world, L) {
  const id = world.followed, c = id && world.clubs[id];
  return c && c.abroad === L.code ? id : null;
}
const nameOf = (world, L, id) => (world.clubs[id] && world.clubs[id].abroad === L.code ? world.clubs[id] : L.clubs[id]).name;

// Postpone a club's league matches on or next to the given days; then put back any of its league's play-off rounds
// that clash with its clubs' other matches.
function postponeAround(world, key, days, why) {
  const [code, id] = parseKey(key);
  const L = world.lite.c[code];
  if (!L || !days.length) return;
  const me = ours(world, L);
  for (const div of L.divs) {
    let moved = false;
    for (let i = div.ptr; i < div.fx.length; i++) {
      const f = div.fx[i];
      if (f[HG] >= 0 || f[D] <= world.date || (f[H] !== id && f[A] !== id)) continue;
      const hit = days.filter(d => near(f[D], d));
      if (!hit.length) continue;
      const nd = freeMidweek(world, L, div, f, Math.max(Math.max(...hit) + 2, world.date + 1));
      if (me !== null && (f[H] === me || f[A] === me)) world.news.unshift({ d: world.date, text: `Our league match against ${nameOf(world, L, f[H] === me ? f[A] : f[H])} has moved to ${dateText(nd)} because of the ${why}.` });
      f[D] = nd;
      moved = true;
    }
    if (moved) { const rest = div.fx.slice(div.ptr).sort((p, q) => p[D] - q[D]); div.fx.splice(div.ptr, rest.length, ...rest); }
  }
  for (const K of L.ko) movePlayoff(world, L, K);
}

// A play-off round whose next legs fall on or next to a cup or continental match of one of its clubs is put back.
function movePlayoff(world, L, K) {
  if (K.done || K.wait) return;
  const R = K.rounds[K.r];
  if (!R || !R.days || K.leg >= R.days.length || R.days[K.leg] <= world.date) return;
  const ids = R.ties.filter(t => !t.winner).flatMap(t => [t.h, t.a]);
  const other = ids.flatMap(id => matchDays(world, L, id, { playoffs: false }).other);
  const legs = R.days.slice(K.leg);
  const clash = s => other.find(x => legs.some(d => near(x.d, d + s)));
  const first = clash(0);
  if (!first) return;
  let s = 1;
  while (s < 30 && clash(s)) s++;
  const me = ours(world, L);
  if (me !== null && ids.includes(me)) world.news.unshift({ d: world.date, text: `Our ${K.label} ${R.name.toLowerCase()} has moved to ${dateText(R.days[K.leg] + s)} because of the ${first.why}.` });
  for (let j = K.leg; j < R.days.length; j++) R.days[j] += s;
}

// Called as time passes: the rounds drawn or made since the last call, and the league seasons that began, are
// checked for clashes.
export function clearLiteClashes(world) {
  if (!world.lite || !world.cont) return;
  const sig = world.clashSig = world.clashSig || {};
  const live = new Set();
  const check = (k, v) => { live.add(k); if (sig[k] === v) return false; sig[k] = v; return true; };
  const contRound = comp => {
    const st = comp.stages[comp.stages.length - 1];
    if (!st || st.done) return;
    const days = new Map();
    const add = (key, d) => { if (!days.has(key)) days.set(key, []); days.get(key).push(d); };
    if (st.type === 'ko') { const R = st.rounds[st.rounds.length - 1]; if (R && !R.done) R.ties.filter(t => !t.winner).forEach(t => R.days.slice(R.leg).forEach(d => { add(t.h, d); add(t.a, d); })); }
    else st.fx.filter(f => f[3] < 0).forEach(f => { add(f[1], f[0]); add(f[2], f[0]); });
    for (const [key, ds] of days) postponeAround(world, key, ds, compName(comp.key));
  };
  const cupRound = (L, cup) => {
    const R = !cup.done && cup.rounds[cup.r];
    if (!R || !R.drawn) return;
    R.ties.filter(t => !t.winner).forEach(t => [t.h, t.a].forEach(id => postponeAround(world, ckey(L.code, id), R.days.slice(cup.leg), cup.name)));
  };
  // A league season that has just begun, or a league that has just made more fixtures (a split into top and bottom
  // groups), is checked against the rounds already drawn.
  for (const L of Object.values(world.lite.c)) {
    if (!check(`s:${L.code}`, `${L.season}.${L.divs.reduce((n, d) => n + d.fx.length, 0)}`)) continue;
    for (const comp of world.cont.comps) if (!comp.done) {
      const st = comp.stages[comp.stages.length - 1];
      if (!st || st.done) continue;
      const keys = st.type === 'ko' ? st.rounds[st.rounds.length - 1].ties.flatMap(t => [t.h, t.a]) : st.groups.flat();
      for (const key of new Set(keys)) if (key && parseKey(key)[0] === L.code) { const ds = contDaysOf(comp, key); if (ds.length) postponeAround(world, key, ds, compName(comp.key)); }
    }
    L.cups.forEach(cup => cupRound(L, cup));
  }
  // Continental rounds and stages just made.
  for (const comp of world.cont.comps) {
    const st = comp.stages[comp.stages.length - 1];
    if (check(`c:${comp.id}`, `${comp.stages.length}.${st && st.type === 'ko' ? st.rounds.length : 0}`)) contRound(comp);
  }
  // Domestic cup rounds just drawn, and play-off rounds just made.
  for (const L of Object.values(world.lite.c)) {
    L.cups.forEach((cup, i) => { const R = cup.rounds[cup.r]; if (check(`u:${L.code}:${i}`, `${L.season}.${cup.r}.${R && R.drawn ? 1 : 0}`)) cupRound(L, cup); });
    L.ko.forEach(K => { if (check(`k:${L.code}:${K.key}`, `${L.season}.${K.rounds.length}`)) movePlayoff(world, L, K); });
  }
  for (const k of Object.keys(sig)) if (!live.has(k)) delete sig[k];
}
