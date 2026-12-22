import { learnFactor, STYLE_AB, abOf } from './ability.js';
import { aiStyle, FORMATIONS, defaultTactics, autoPick } from './tactics.js';
import { ratingAt } from './players.js';
// How well each player knows a system: a formation and a team style, from 0 to 100 each. Every player learns for
// himself, from matches and the Tactics training focus, so new signings have to be taught and losing regulars hurts.
// Systems that resemble one another share knowledge. Computer-run clubs follow the same rules: a club keeps its
// system until a new manager changes it, and then has to learn the new one.
export const FLOOR = 20;
const TOP = 88; // where a computer-run club that has played one system for a long time settles

// ---------- How alike two systems are ----------
const FAM = { GK: 'GK', CB: 'CB', RB: 'FB', LB: 'FB', RWB: 'WB', LWB: 'WB', DM: 'DM', CM: 'CM', RM: 'WM', LM: 'WM', AM: 'AM', RW: 'W', LW: 'W', ST: 'ST' };
const NEAR = { 'FB-WB': 0.7, 'W-WM': 0.75, 'CM-DM': 0.6, 'AM-CM': 0.5, 'AM-ST': 0.45, 'WB-WM': 0.4, 'AM-W': 0.4, 'CB-DM': 0.2, 'CB-FB': 0.2, 'ST-W': 0.2 };
const near = (a, b) => (a === b ? 1 : NEAR[[a, b].sort().join('-')] || 0);
const FS = {};
export function formationLike(a, b) {
  if (a === b) return 1;
  const key = a < b ? a + '|' + b : b + '|' + a;
  if (FS[key] !== undefined) return FS[key];
  const A = (FORMATIONS[a] || []).slice(1).map(r => FAM[r]), B = (FORMATIONS[b] || []).slice(1).map(r => FAM[r]);
  let sum = 0;
  // Pair the most alike jobs first.
  const pairs = [];
  A.forEach((x, i) => B.forEach((y, j) => { const v = near(x, y); if (v) pairs.push([v, i, j]); }));
  pairs.sort((x, y) => y[0] - x[0]);
  const ua = new Set(), ub = new Set();
  for (const [v, i, j] of pairs) if (!ua.has(i) && !ub.has(j)) { ua.add(i); ub.add(j); sum += v; }
  return (FS[key] = Math.max(0.15, Math.min(0.95, (sum / 10 - 0.6) / 0.4)));
}
const SL = {
  'balanced-possession': 0.5, 'balanced-counter': 0.55, 'balanced-direct': 0.5, 'balanced-press': 0.5, 'balanced-bus': 0.45,
  'counter-possession': 0.2, 'direct-possession': 0.1, 'possession-press': 0.4, 'bus-possession': 0.1, 'counter-direct': 0.5,
  'counter-press': 0.3, 'bus-counter': 0.6, 'direct-press': 0.35, 'bus-direct': 0.4, 'bus-press': 0.1,
};
export function styleLike(a, b) { return a === b ? 1 : SL[[a, b].sort().join('-')] || 0.2; }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(x) { return String(x).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100003, 7); }

// ---------- A computer-run club's system ----------
// club.sys: { f, s, b, l, t, m (the manager who set it), d (the day it began, or -1 for long ago), kf, ks (what the
// players knew of it that day) }.
export function clubSystem(world, club) {
  if (club.nt) { const st = aiStyle(world, club); return { f: club.formation || '4-4-2', s: st.style, b: st.build, l: st.lose, t: 'off', d: -1, kf: 75, ks: 75 }; }
  const mid = club.mgr ? club.mgr.id : null;
  let S = club.sys;
  if (!S) {
    const st = aiStyle(world, club);
    S = club.sys = { f: club.formation || '4-4-2', s: st.style, b: st.build, l: st.lose, t: hash(club.id + 'trap') % 100 < (st.style === 'press' ? 45 : st.style === 'possession' ? 30 : 12) ? 'on' : 'off', m: mid, d: -1, kf: TOP, ks: TOP };
  } else if (mid !== null && S.m !== mid && club.id !== world.followed && club.mgr.ai !== false) {
    // A new manager: some carry on, others bring in what suits the squad (and themselves).
    const h = hash(mid + '-' + club.id) % 100;
    S.m = mid;
    if (h >= 45) {
      const st = aiStyle(world, club), best = bestFormation(world, club, h);
      const ns = st.style === S.s && h >= 75 ? 'balanced' : st.style;
      if (ns !== S.s || best !== S.f) {
        const old = systemKnow(world, S);
        club.sys = S = { f: best, s: ns, b: st.build, l: st.lose, t: h % 7 === 0 ? 'on' : 'off', m: mid, d: world.date,
          kf: Math.max(FLOOR, old.f * formationLike(best, S.f)), ks: Math.max(FLOOR, old.s * styleLike(ns, S.s)) };
        club.formation = best;
      }
    }
  }
  if (club.formation && S.f !== club.formation && club.id !== world.followed) S.f = club.formation;
  return S;
}
function bestFormation(world, club, h) {
  let best = club.formation || '4-4-2', bv = -1;
  Object.keys(FORMATIONS).forEach((f, i) => {
    const pk = autoPick(world, club, f, new Set(), 0);
    const v = pk.slots.reduce((s, x) => s + (x.pid ? ratingAt(world.players[x.pid], x.role) : 0), 0) / 11 + ((h * 7 + i * 13) % 10) / 6;
    if (v > bv) { bv = v; best = f; }
  });
  return best;
}
// What a club's players know of its system today (about nine weeks from a fresh start to knowing it well).
function systemKnow(world, S) {
  if (S.d < 0) return { f: S.kf, s: S.ks };
  const up = (k, wk) => Math.min(TOP, k + 7 * wk);
  const wk = Math.max(0, world.date - S.d) / 7;
  return { f: up(S.kf, wk), s: up(S.ks, wk) };
}
// The tactics a computer-run club starts a match with, before the opponent is taken into account.
export function systemTactics(world, club) {
  const S = clubSystem(world, club);
  return { ...defaultTactics(), style: S.s, build: S.b, lose: S.l, trap: S.t || 'off' };
}

// ---------- What a player knows ----------
// p.tk, for our own players: { c: club, d: last day, f: { formation: value }, s: { style: value }, t: offside trap }.
function clubTaught(world, club, p) {
  const S = clubSystem(world, club), k = systemKnow(world, S);
  // Someone who joined lately is still learning.
  const wks = p.jd !== undefined ? Math.max(0, world.date - p.jd) / 7 : 99;
  const cap = 40 + 6 * wks;
  return { f: { [S.f]: Math.min(k.f, cap) }, s: { [S.s]: Math.min(k.s, cap), ...(S.s === 'balanced' ? {} : { balanced: Math.min(55, cap) }) }, t: S.t === 'on' ? Math.min(75, cap) : 25 };
}
export function tkOf(world, club, p) {
  let k = p.tk;
  if (!k || k.c !== club.id || world.date - k.d > 40) {
    let src;
    if (club.tf) src = { f: { ...club.tf.f }, s: { ...club.tf.s }, t: 25 }; // an older save: the team's knowledge
    else if (p.jd !== undefined && world.date - p.jd < 60 && world.date > 0) {
      // A new signing brings what he learned at his last club, if we can tell.
      const from = (p.ex || [])[0], c0 = from !== undefined && from !== club.id ? world.clubs[from] : null;
      const S = c0 && c0.squad && c0.squad.length ? clubSystem(world, c0) : null;
      src = S ? { f: { [S.f]: 80 }, s: { [S.s]: 80, ...(S.s === 'balanced' ? {} : { balanced: 45 }) }, t: S.t === 'on' ? 65 : 25 } : { f: { '4-4-2': 40 }, s: { balanced: 45 }, t: 20 };
    } else if (club.acSys) src = { f: { ...club.acSys.f }, s: { ...club.acSys.s }, t: club.acSys.t };
    else src = clubTaught(world, club, p);
    k = p.tk = { c: club.id, d: world.date, ...src };
  }
  return k;
}
// The best a player can do in a system, from everything he knows.
function from(map, like, key, floor) {
  let v = floor;
  for (const k in map) { const x = map[k] * like(k, key); if (x > v) v = x; }
  return v;
}
export function playerKnows(world, club, p, formation, style) {
  if (club.nt) return { f: 75, s: 75 };
  if (club.id !== world.followed) {
    const t = clubTaught(world, club, p);
    return { f: from(t.f, formationLike, formation, FLOOR), s: from(t.s, styleLike, style, FLOOR) };
  }
  const k = tkOf(world, club, p);
  return { f: from(k.f, formationLike, formation, FLOOR), s: from(k.s, styleLike, style, style === 'balanced' ? 35 : FLOOR) };
}
export function playerTrap(world, club, p) {
  if (club.nt) return 60;
  if (club.id !== world.followed) return clubTaught(world, club, p).t;
  return tkOf(world, club, p).t || FLOOR;
}
// The effect on the pitch: nothing lost by a player who knows the system fully, about 12% by one who barely knows it.
export function knowFactor(k) { return 1 - 0.16 * (1 - (0.45 * k.f + 0.55 * k.s) / 100); }

// The team as a whole (the eleven named, or the squad's best sixteen).
export function famValue(world, club, formation, style, ids = null) {
  if (!club) return { f: 75, s: 75, t: 50 };
  let ps = (ids || []).map(id => world.players[id]).filter(Boolean);
  if (!ps.length) ps = (club.squad || []).map(id => world.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr).slice(0, 16);
  if (!ps.length) return { f: FLOOR, s: FLOOR, t: FLOOR };
  let f = 0, s = 0, t = 0;
  for (const p of ps) { const k = playerKnows(world, club, p, formation, style || 'balanced'); f += k.f; s += k.s; t += playerTrap(world, club, p); }
  return { f: f / ps.length, s: s / ps.length, t: t / ps.length };
}
export function famWord(v) { return v >= 82 ? 'very well' : v >= 65 ? 'well' : v >= 48 ? 'fairly well' : v >= 33 ? 'a little' : 'hardly at all'; }

// Everything our team has worked on, for the Training page.
export function tfOf(world, club) {
  const f = new Set([club.formation || '4-4-2']), s = new Set(['balanced']);
  for (const id of club.squad) { const p = world.players[id]; if (!p) continue; const k = tkOf(world, club, p); Object.keys(k.f).forEach(x => k.f[x] > 25 && f.add(x)); Object.keys(k.s).forEach(x => k.s[x] > 25 && s.add(x)); }
  const out = { f: {}, s: {}, t: 0 };
  for (const x of f) out.f[x] = famValue(world, club, x, 'balanced').f;
  for (const x of s) out.s[x] = famValue(world, club, club.formation || '4-4-2', x).s;
  out.t = famValue(world, club, '4-4-2', 'balanced').t;
  return out;
}
// What a club's players know when a new manager arrives.
export function arrivalFam(world, club) {
  const S = clubSystem(world, club), k = systemKnow(world, S);
  return { f: { [S.f]: k.f }, s: { [S.s]: k.s, ...(S.s === 'balanced' ? {} : { balanced: Math.max(45, k.s * styleLike('balanced', S.s)) }) } };
}

// ---------- Learning ----------
// Learning slows as a player gets near the top; players who read the game well pick things up faster.
function learn(p, map, key, n, like, start) {
  const v = map[key] ?? from(map, like, key, start);
  const brain = 0.8 + 0.4 * ((p.a.vis + p.a.pos) / 2) / 100;
  map[key] = Math.round(Math.min(100, v + n * brain * clamp(1.35 - v / 100, 0.35, 1.1)) * 10) / 10;
}
// After a match: what each player who played learned of the shape and style the team finished with. mins: { id: minutes }.
export function noteMatchFam(world, club, formation, style, mins = {}, trap = false) {
  if (!club || club.nt || club.id !== world.followed) return;
  const ft = learnFactor(world, club, 'teach'), st = learnFactor(world, club, STYLE_AB[style] || 's_balanced');
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p) continue;
    const share = Math.min(1, (mins[id] || 0) / 90), k = tkOf(world, club, p);
    // Those who did not play still take in a little from the sidelines.
    const n = 5 * share + 0.8 * (1 - share);
    learn(p, k.f, formation, n * ft, formationLike, FLOOR);
    learn(p, k.s, style, n * st, styleLike, FLOOR);
    if (trap) k.t = Math.min(100, Math.round(((k.t || FLOOR) + n * 0.9 * ft * clamp(1.35 - (k.t || 20) / 100, 0.35, 1.1)) * 10) / 10);
    k.d = world.date;
  }
  // The club's own system is now this one, so whoever follows us in the job inherits it.
  const v = famValue(world, club, formation, style);
  club.sys = { ...clubSystem(world, club), f: formation, s: style, t: trap ? 'on' : 'off', m: club.mgr ? club.mgr.id : null, d: -1, kf: Math.round(v.f), ks: Math.round(v.s) };
}

// Once a week: everything fades a little; ordinary training keeps the current system ticking over, and the Tactics
// focus teaches the chosen one properly (and a little of the other saved tactics).
export function famWeek(world, club, tactics, current = null) {
  if (!club || club.id !== world.followed) return;
  const ft = learnFactor(world, club, 'teach');
  const sf = s => learnFactor(world, club, STYLE_AB[s] || 's_balanced');
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p) continue;
    const k = tkOf(world, club, p);
    for (const o of [k.f, k.s]) for (const x of Object.keys(o)) { o[x] = Math.round((o[x] - 0.5) * 10) / 10; if (o[x] < FLOOR) delete o[x]; }
    if (k.t > 30) k.t = Math.round((k.t - 0.5) * 10) / 10;
    k.d = world.date;
    const fit = p.inj ? 0.3 : 1; // an injured player can still watch
    const add = (f, s, n) => { if (f) learn(p, k.f, f, n * ft * fit, formationLike, FLOOR); if (s) learn(p, k.s, s, n * sf(s) * fit, styleLike, FLOOR); };
    if (current) add(current.formation, current.style, 1.5);
    if (tactics) {
      add(tactics.main.formation, tactics.main.style, 7);
      for (const o of tactics.others) add(o.formation, o.style, 2);
    }
    if (current && current.trap) k.t = Math.min(100, Math.round(((k.t || FLOOR) + (tactics ? 5 : 1.2) * ft * fit * clamp(1.35 - (k.t || 20) / 100, 0.35, 1.1)) * 10) / 10);
  }
  // What an academy or untracked player would know, and the old team-wide figures of older saves.
  if (club.tf) delete club.tf;
  const top = tfOf(world, club);
  club.acSys = { f: Object.fromEntries(Object.entries(top.f).map(([a, v]) => [a, Math.round(v * 0.6)])), s: Object.fromEntries(Object.entries(top.s).map(([a, v]) => [a, Math.round(v * 0.6)])), t: Math.round(top.t * 0.6) };
}
void abOf;
