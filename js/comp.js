// A small engine for continental and international competitions, all played at results level unless the
// user's own team is involved. Competitors are keys: club keys ('ESP:12', 'ENG:40') or nation codes ('BRA').
//
// A competition holds a list of stages; the competition's plan (in continental.js or national.js) builds the
// next stage when one finishes. Stage types:
//   rr:    groups that each play a round robin (single or double) on fixed dates.
//   swiss: one league phase where every competitor plays a set number of different opponents.
//   ko:    knockout rounds of one- or two-legged ties.
import { rand, normal, shuffle, poisson } from './rng.js';
import { dayNumber } from './world.js';
import { tieLeg, applyLeg, tieText } from './ko.js';

const wd = day => new Date(day * 86400000).getUTCDay();
// The first given weekday on or after a date. md = [month, day, yearOffset].
export function onDay(y, md, w) { let d = dayNumber(y + (md[2] || 0), md[0], md[1]); if (w === undefined) return d; while (wd(d) !== w) d++; return d; }

// Expected goals for two clubs, from their strengths, for matches that are not played by the full engine. Fitted to
// the engine (match.js), so that a league behaves the same whether or not it is being followed: a point of rating
// counts for less below 70, where the rating scale is stretched, and a mismatch stops growing once it is hopeless.
const onPitch = x => (x >= 70 ? x : 70 - (70 - x) * 0.62);
const limit = l => (l <= 3.5 ? l : 3.5 + 3 * (1 - Math.exp(-(l - 3.5) / 3)));
export function clubGoals(sa, sb, neutral) {
  const g = 0.07 * (onPitch(sa) - onPitch(sb) + normal() * 1.4);
  return [limit((neutral ? 1.29 : 1.45) * Math.exp(g)), limit((neutral ? 1.29 : 1.12) * Math.exp(-g))];
}
// A match between two clubs at results level.
export const simClubs = (sa, sb, neutral, ko) => simStr(sa, sb, neutral, ko, clubGoals(sa, sb, neutral));

// Results from two strengths on the national team scale, or from given expected goals. ko: { agg, noET, noPens } for the deciding match of a tie.
export function simStr(sa, sb, neutral, ko, goals = null) {
  const d = sa - sb + normal() * 1.6;
  const k = 0.07;
  const [lh, la] = goals || [(neutral ? 1.31 : 1.48) * Math.exp(k * d), (neutral ? 1.31 : 1.14) * Math.exp(-k * d)];
  const hg = poisson(lh), ag = poisson(la);
  const res = { hg, ag, et: null, pens: null, winner: hg > ag ? 0 : ag > hg ? 1 : null };
  if (!ko) return res;
  const tot = () => [hg + ko.agg[0] + (res.et ? res.et[0] : 0), ag + ko.agg[1] + (res.et ? res.et[1] : 0)];
  let t = tot();
  if (t[0] === t[1] && !ko.noET) { res.et = [poisson(lh / 3), poisson(la / 3)]; t = tot(); }
  if (t[0] !== t[1]) res.winner = t[0] > t[1] ? 0 : 1;
  else {
    const p = [0, 0];
    for (let i = 0; i < 5; i++) { if (rand() < 0.76) p[0]++; if (rand() < 0.75) p[1]++; }
    while (p[0] === p[1]) { if (rand() < 0.75) p[0]++; if (rand() < 0.75) p[1]++; }
    res.pens = p; res.winner = p[0] > p[1] ? 0 : 1;
  }
  return res;
}

// ---------- Stage builders ----------

// Round robins for each group. Single (once each) or double (home and away), on the given dates in order.
export function rrStage(name, groups, dates, double = true, opts = {}) {
  const fx = [];
  groups.forEach((g, gi) => {
    const rounds = circle(g);
    const all = double ? rounds.concat(rounds.map(r => r.map(([h, a]) => [a, h]))) : rounds;
    all.forEach((r, ri) => r.forEach(([h, a]) => fx.push([dates[Math.min(ri, dates.length - 1)] + (opts.stagger ? gi % 2 : 0), h, a, -1, -1, gi])));
  });
  fx.sort((p, q) => p[0] - q[0]);
  return { type: 'rr', name, groups: groups.map(g => g.slice()), names: opts.names || null, fx, neutral: !!opts.neutral, done: false };
}

// A league phase: everyone plays `games` different opponents, half at home; no two clubs from the same
// country meet if a shuffle can avoid it.
export function swissStage(name, keys, dates, games, countryOf) {
  let best = null, bestBad = Infinity;
  for (let tries = 0; tries < 60 && bestBad > 0; tries++) {
    const order = shuffle(keys.slice());
    const rounds = circle(order).slice(0, games);
    const bad = countryOf ? rounds.reduce((s, r) => s + r.filter(([h, a]) => countryOf(h) === countryOf(a)).length, 0) : 0;
    if (bad < bestBad) { bestBad = bad; best = rounds; }
  }
  const fx = [];
  best.forEach((r, ri) => r.forEach(([h, a]) => fx.push([dates[ri], h, a, -1, -1, 0])));
  fx.sort((p, q) => p[0] - q[0]);
  return { type: 'swiss', name, groups: [keys.slice()], fx, done: false };
}

// Berger circle method: rounds of pairings, alternating home and away.
function circle(list) {
  const t = list.slice();
  if (t.length % 2) t.push(null);
  const n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const g = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a === null || b === null) continue;
      // Home and away alternate as clubs move round the circle.
      g.push((i === 0 ? r % 2 : i % 2) ? [b, a] : [a, b]);
    }
    rounds.push(g);
    t.splice(1, 0, t.pop());
  }
  return rounds;
}

// One knockout round. pairs: [[better seed, other], ...]; days: one date, or two for two legs.
export function koRound(name, pairs, days, opts = {}) {
  const legs = days.length === 2 ? 2 : 1;
  return { name, days: days.slice(), leg: 0, done: false, neutral: !!opts.neutral, rule: opts.rule || {},
    ties: pairs.map(([h, a]) => ({ h, a, hp: 1, ap: 2, legs, neutral: !!opts.neutral, winner: null })) };
}
export function koStage(name, round) { return { type: 'ko', name, rounds: [round], done: false }; }

// Pair a seeded list: first against last, second against second-last, and so on.
export function seededPairs(list) {
  const out = [];
  for (let i = 0; i < Math.floor(list.length / 2); i++) out.push([list[i], list[list.length - 1 - i]]);
  return out;
}
export function drawPairs(list) { const s = shuffle(list.slice()); const out = []; for (let i = 0; i + 1 < s.length; i += 2) out.push([s[i], s[i + 1]]); return out; }

// ---------- Tables ----------

export function stageTable(stage, gi = 0) {
  const st = {};
  for (const k of stage.groups[gi]) st[k] = { key: k, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 };
  // A cross stage (one league's clubs against another's) counts every match a group member plays;
  // with noDraw, a level match goes to penalties: 2 points for the shoot-out winner, 1 for the loser.
  const blank = { p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 };
  for (const f of stage.fx) {
    if ((!stage.cross && f[5] !== gi) || f[3] < 0) continue;
    const h = st[f[1]] || { ...blank }, a = st[f[2]] || { ...blank };
    h.p++; a.p++; h.f += f[3]; h.a += f[4]; a.f += f[4]; a.a += f[3];
    if (f[3] > f[4]) { h.w++; a.l++; h.pts += 3; } else if (f[3] < f[4]) { a.w++; h.l++; a.pts += 3; }
    else if (stage.noDraw && f[6]) { h.d++; a.d++; if (f[6] === 'h') { h.pts += 2; a.pts += 1; } else { a.pts += 2; h.pts += 1; } }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  const order = stage.groups[gi];
  return Object.values(st).sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f || y.w - x.w || order.indexOf(x.key) - order.indexOf(y.key))
    .map((r, i) => ({ ...r, pos: i + 1, gd: r.f - r.a }));
}

// Rank rows taken from several groups (best third-placed teams and so on).
export function rankRows(rows) { return rows.slice().sort((x, y) => y.pts / Math.max(1, y.p) - x.pts / Math.max(1, x.p) || y.gd - x.gd || y.f - x.f); }

// ---------- Playing ----------

// Every date still to play in a competition.
export function compDays(comp) {
  const out = [];
  const st = comp.stages[comp.stages.length - 1];
  if (!st || st.done) return out;
  if (st.type === 'ko') { const R = st.rounds[st.rounds.length - 1]; if (R && !R.done) out.push(R.days[R.leg]); }
  else for (const f of st.fx) if (f[3] < 0) { out.push(f[0]); break; }
  return out;
}

// Matches to play on a day: [{ h, a, neutral, ko, apply(res) }].
export function matchesOn(comp, day) {
  const st = comp.stages[comp.stages.length - 1];
  if (!st || st.done) return [];
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    if (!R || R.done || R.days[R.leg] !== day) return [];
    return R.ties.map(t => ({ t, lg: tieLeg(t, R.leg, R.rule) })).filter(x => x.lg).map(({ t, lg }) => ({
      h: lg.host, a: lg.away, neutral: lg.neutral, ko: lg.ko, tie: t, round: R,
      apply: res => applyLeg(t, R.leg, R.rule, lg, res),
    }));
  }
  return st.fx.filter(f => f[0] === day && f[3] < 0).map(f => ({ h: f[1], a: f[2], neutral: !!st.neutral, ko: st.noDraw ? { agg: [0, 0], noET: true } : null,
    apply: res => { f[3] = res.hg; f[4] = res.ag; if (st.noDraw && res.pens) f[6] = res.winner === 0 ? 'h' : 'a'; } }));
}

// After a day's matches: move legs on and mark stages done. Returns true if the last stage finished.
export function settle(comp, day) {
  const st = comp.stages[comp.stages.length - 1];
  if (!st || st.done) return false;
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    if (!R || R.done || R.days[R.leg] !== day) return false;
    R.leg++;
    if (R.leg < R.days.length && R.ties.some(t => !t.winner)) return false;
    R.done = true;
    for (const t of R.ties) if (!t.winner) { t.winner = t.h; t.loser = t.a; }
    return true;
  }
  if (st.fx.every(f => f[3] >= 0)) { st.done = true; return true; }
  return false;
}

export function tieSummary(name, t) { return tieText(name, t); }
