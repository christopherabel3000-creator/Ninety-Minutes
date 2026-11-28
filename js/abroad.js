// Countries run in full detail abroad. A results-level country is brought up to full detail when the user takes
// a job there: every club in its modelled levels gets a generated squad, staff, a stadium, finances, a board
// and a manager, kept in world.clubs under the same id as in the country's results-level data. The country's own
// schedule stays in charge (its real formats: split seasons, conferences, play-offs, cups); its matches are
// played from the full squads, and ours on the match day screen.
//
// A full club abroad has abroad: country code; tier is the English level whose standard is closest (used for
// money, crowds, staff and squad sizes), and slot -1 keeps it out of every English division.
import { CFG, liteHooks, liteTable } from './lite.js';
import { COUNTRY } from './world.js';
import { makePlayer, squadTemplate, clubStrength } from './players.js';
import { namesFor } from './data/names2.js';
import { randomFormation } from './tactics.js';
import { setupClub } from './club.js';
import { initFinances, initialContract } from './money.js';
import { makeAIManager, salaryFor, levelRep, leaveJob, abroadHooks } from './manager.js';
import { playFast } from './match.js';
import { afterMatch } from './squad.js';
import { tieLeg } from './ko.js';
import { rand, normal, pick } from './rng.js';

const D = 0, H = 1, A = 2, HG = 3;
let W = null; // the world, for the lite hooks

export const isAbroad = c => !!(c && c.abroad);
// The English level whose quality is closest to a country's level.
export function econTier(code, t) {
  const q = CFG[code].tiers[Math.min(t, CFG[code].tiers.length - 1)].quality;
  let best = 0;
  COUNTRY.tiers.forEach((tr, i) => { if (Math.abs(tr.quality - q) < Math.abs(COUNTRY.tiers[best].quality - q)) best = i; });
  return best;
}
export function fullCountries(world) { return Object.keys(world.full || {}); }
export function isFull(world, code) { return code === 'ENG' || !!(world.full && world.full[code]); }

// Bring a country up to full detail (once).
export function promoteCountry(world, code) {
  world.full = world.full || {};
  if (world.full[code] || !world.lite.c[code]) return;
  world.full[code] = { since: world.date };
  const L = world.lite.c[code], n = CFG[code].tiers.length;
  for (const lc of Object.values(L.clubs)) if (lc.t < n) makeFullClub(world, code, lc);
  attach(world);
  syncStrength(world, code);
}

function makeFullClub(world, code, lc) {
  if (world.clubs[lc.id]) return world.clubs[lc.id];
  const tier = econTier(code, lc.t);
  const club = {
    id: lc.id, name: lc.name, town: lc.dtown || lc.town, lat: lc.lat, lon: lc.lon, size: lc.size, rep: lc.str,
    tier, slot: -1, abroad: code, lt: lc.t, squad: [], hist: [], str: lc.str, formation: randomFormation(),
  };
  world.clubs[club.id] = club;
  const pool = namesFor(code);
  const size = COUNTRY.tiers[tier].squad;
  for (const pos of squadTemplate(size)) {
    // Mostly home players, a few from abroad (named from the same pool: a simplification).
    const p = makePlayer(world, club.id, lc.str, pos);
    p.nat = rand() < 0.85 ? code : pick(['ESP', 'BRA', 'ARG', 'FRA', 'NGA', 'POR', 'COL', 'SEN', 'GHA', 'URU']);
    const pl = p.nat === code ? pool : namesFor(p.nat);
    p.f = pick(pl.first); p.l = pick(pl.last);
    club.squad.push(p.id);
  }
  setupClub(world, club);
  initFinances(world, club);
  const ranked = club.squad.map(id => world.players[id]).sort((a, b) => b.ovr - a.ovr);
  ranked.forEach((p, i) => initialContract(world, p, club, i, ranked.length));
  const tot = ranked.reduce((a, p) => a + p.con.wage, 0);
  const k = Math.min(1.3, (club.fin.wBudget * (0.85 + rand() * 0.1)) / Math.max(1, tot));
  ranked.forEach(p => { p.con.wage = Math.max(100, Math.round(p.con.wage * k / 50) * 50); });
  club.mgr = makeAIManager(world, 30 + (lc.str - 50) * 1.2 + normal() * 6);
  club.board = { conf: 55 + rand() * 20, obj: null, objPos: 0 };
  club.mgrSalary = salaryFor(world, club, club.mgr.rep);
  setAbroadObjective(world, club);
  return club;
}

// The results-level strength of a full club follows its squad.
export function syncStrength(world, code) {
  const L = world.lite.c[code];
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    if (c && c.abroad === code) { c.str = clubStrength(world, c); lc.str = c.str; lc.name = c.name; }
  }
}

// Take a country back to results level (used for the new career screen's preview of a country's jobs).
export function demoteCountry(world, code) {
  if (!world.full || !world.full[code]) return;
  for (const c of Object.values(world.clubs)) {
    if (c.abroad !== code) continue;
    for (const id of [...c.squad, ...(c.academy || [])]) delete world.players[id];
    if (c.mgr && c.mgr.ai) world.aiMgrs.push(c.mgr);
    delete world.clubs[c.id];
  }
  delete world.full[code];
}
// The jobs offered to a new manager in a country: the less glamorous clubs of its lowest modelled level.
export function abroadOffers(world, code) {
  promoteCountry(world, code);
  const n = CFG[code].tiers.length;
  const low = Object.values(world.clubs).filter(c => c.abroad === code && c.lt === n - 1).sort((a, b) => a.str - b.str);
  const pool = low.slice(0, Math.max(4, Math.ceil(low.length / 2)));
  const out = [];
  while (out.length < 4 && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
  return out;
}

// ---------- Our club's matches ----------

// Is this our club's match, still to be played on the match day screen?
function held(L, h, a, day) {
  const world = W;
  if (!world || !world.full || !world.full[L.code]) return false;
  const me = world.followed;
  if (h !== me && a !== me) return false;
  if (L.release === day) return false;
  return day >= world.date;
}
// Every match in a full country is played from the squads; ours with the result from the match day screen.
function play(L, h, a, neutral, ko) {
  const world = W;
  if (!world || !world.full || !world.full[L.code]) return null;
  const ch = world.clubs[h], ca = world.clubs[a];
  if (!ch || !ca || ch.abroad !== L.code || ca.abroad !== L.code) return null;
  let res;
  const o = L.ovr;
  if (o && o.h === h && o.a === a) { res = o.result; L.ovr = null; }
  else res = playFast(world, h, a, { tier: COUNTRY.tiers[ch.tier], neutral, knockout: ko || null });
  afterMatch(world, res, h, a, ch.tier, false);
  // Keep strengths current through the season.
  ch.str = clubStrength(world, ch); ca.str = clubStrength(world, ca);
  L.clubs[h].str = ch.str; L.clubs[a].str = ca.str;
  const out = { hg: res.hg, ag: res.ag, et: res.et, pens: res.pens, winner: res.winner };
  return out;
}

// Our club's match on a day, for the match day screen.
export function liteUserMatch(world, day) {
  const id = world.followed, c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  const tier = COUNTRY.tiers[c.tier];
  for (const d of L.divs) {
    const f = d.fx.find(x => x[D] === day && x[HG] < 0 && (x[H] === id || x[A] === id));
    if (f) return { day, h: f[H], a: f[A], neutral: false, knockout: null, label: d.name, tier, lite: c.abroad };
  }
  for (const K of L.ko) {
    if (K.done) continue;
    if (K.gfx) { const f = K.gfx.find(x => x[D] === day && x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) return { day, h: f[H], a: f[A], neutral: false, knockout: null, label: K.label, tier, lite: c.abroad }; }
    const R = K.rounds[K.r];
    if (!R || R.days[K.leg] !== day) continue;
    const t = R.ties.find(x => !x.winner && (x.h === id || x.a === id));
    if (!t) continue;
    const lg = tieLeg(t, K.leg, (K.ruleByRound && K.ruleByRound[K.r]) || K.rule || {});
    if (lg) return { day, h: lg.host, a: lg.away, neutral: lg.neutral, knockout: lg.ko, label: `${K.label}, ${R.name.toLowerCase()}${R.days.length > 1 ? (K.leg ? ', second leg' : ', first leg') : ''}`, tier, lite: c.abroad };
  }
  for (const cup of L.cups) {
    if (cup.done) continue;
    const R = cup.rounds[cup.r];
    if (!R || R.days[cup.leg] !== day) continue;
    const t = R.ties.find(x => !x.winner && (x.h === id || x.a === id));
    if (!t) continue;
    const lg = tieLeg(t, cup.leg, {});
    if (lg) return { day, h: lg.host, a: lg.away, neutral: lg.neutral, knockout: lg.ko, label: `${cup.name}, ${R.name.toLowerCase()}`, tier, lite: c.abroad, cup: true };
  }
  return null;
}
// The next day our club plays at home in a full country.
export function nextLiteUserDay(world) {
  const id = world.followed, c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  let best = null;
  const take = d => { if (d !== undefined && d !== null && d >= world.date && (best === null || d < best)) best = d; };
  for (const d of L.divs) { const f = d.fx.find(x => x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) take(f[D]); }
  for (const K of L.ko) {
    if (K.done) continue;
    if (K.gfx) { const f = K.gfx.find(x => x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) take(f[D]); }
    const R = K.rounds[K.r];
    if (R && R.ties.some(t => !t.winner && (t.h === id || t.a === id))) take(R.days[K.leg]);
  }
  for (const cup of L.cups) { const R = !cup.done && cup.rounds[cup.r]; if (R && R.ties.some(t => !t.winner && (t.h === id || t.a === id))) take(R.days[cup.leg]); }
  return best;
}
// Play our match (and the rest of the day) after the match day screen.
export function liteMatchDay(world, day, override, step) {
  const c = world.clubs[world.followed];
  if (!c || !c.abroad) return;
  const L = world.lite.c[c.abroad];
  L.release = day;
  L.ovr = override && override.result ? { h: override.h, a: override.a, result: override.result } : null;
  step(world, L, day);
  L.release = null; L.ovr = null;
}

// ---------- League position and the board ----------

export function liteDivOf(world, id) {
  const c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  return L.divs.find(d => d.st[id] && !d.annual) || null;
}
export function abroadPosition(world, id) {
  const c = world.clubs[id], L = world.lite.c[c.abroad], d = liteDivOf(world, id);
  if (!d) return null;
  const rows = liteTable(L, d), r = rows.find(x => x.id === id);
  return r ? { pos: r.pos, n: rows.length, played: r.p, pts: r.pts, div: d, row: r } : null;
}
// The board's aim: by the club's standing among its league rivals.
export function setAbroadObjective(world, club) {
  const L = world.lite.c[club.abroad], C = CFG[club.abroad], tier = C.tiers[club.lt];
  if (!tier) return;
  const rivals = Object.values(L.clubs).filter(x => x.t === club.lt).sort((a, b) => b.str - a.str);
  const n = rivals.length, rank = rivals.findIndex(x => x.id === club.id) + 1;
  let obj, pos;
  const down = tier.down || 0;
  if (club.lt === 0 && rank <= 2) { obj = 'Win the title'; pos = 1; }
  else if (club.lt > 0 && tier.up && rank <= (tier.up || 1)) { obj = 'Win promotion'; pos = tier.up; }
  else if (club.lt === 0 && rank <= 6) { obj = 'Finish in the top six'; pos = 6; }
  else if (down && rank > n - down - 3) { obj = 'Avoid relegation'; pos = n - down; }
  else if (rank <= n / 2) { obj = 'Finish in the top half'; pos = Math.floor(n / 2); }
  else { obj = 'Finish mid-table'; pos = Math.round(n * 0.65); }
  club.board.obj = obj; club.board.objPos = pos; club.board.games = 0;
}

// ---------- The hooks ----------

function seasonStart(world, L) {
  if (!world.full || !world.full[L.code]) return;
  const n = CFG[L.code].tiers.length;
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    if (lc.t < n && !c) makeFullClub(world, L.code, lc);
    else if (c) { c.lt = lc.t; c.tier = econTier(L.code, Math.min(lc.t, n - 1)); setAbroadObjective(world, c); }
  }
  syncStrength(world, L.code);
}
function seasonEnd(world, L) {
  if (!world.full || !world.full[L.code]) return;
  // Each full club's season goes into its history (the results-level record has the detail).
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    const h = lc.hist[lc.hist.length - 1];
    if (c && h && h.s === L.label) c.lastLite = { s: h.s, pos: h.pos, n: h.n, div: h.div, note: h.note || '' };
    if (c && h && h.s === L.label && c.board && c.board.obj) judge(world, c, h, L);
  }
}
// The board's verdict on the season, as in England: confidence, reputation, and the sack for a failing manager.
function judge(world, c, h, L) {
  const note = (h.note || '').toLowerCase();
  const promoted = note.includes('promot'), relegated = note.includes('relegat'), champ = h.pos === 1 && c.lt === 0;
  const pos = h.pos, n = h.n || 1, met = pos <= c.board.objPos || promoted;
  let delta = met ? 15 : -12 - Math.max(0, pos - c.board.objPos) / n * 30;
  if (promoted) delta += 20; if (champ) delta += 15; if (relegated) delta -= 25;
  c.board.conf = Math.max(0, Math.min(100, c.board.conf * 0.6 + 24 + delta));
  const mg = c.mgr, m = world.mgr;
  if (mg) {
    const rd = (c.board.objPos - pos) / n * 10 + (promoted ? 6 : 0) + (champ ? 8 : 0) - (relegated ? 6 : 0);
    mg.rep = Math.max(5, Math.min(99, mg.rep + rd + (levelRep(c.tier) - mg.rep) * 0.05));
    if (!mg.ai && m) {
      m.rep = mg.rep;
      const hh = m.hist[m.hist.length - 1];
      if (hh) { if (champ) hh.honours.push(`${h.div} champions ${L.label}`); else if (promoted) hh.honours.push(`Promoted from ${h.div} ${L.label}`); }
      world.news.unshift({ d: world.date, text: `${c.name} finish ${pos} of ${n} in ${h.div}. The board ${met ? 'are pleased: the target was met' : 'are disappointed: the target was missed'}.` });
      if (c.board.conf < 20) leaveJob(world, 'sacked');
    }
  }
}
export function attach(world) {
  W = world;
  abroadHooks.objective = (w, c) => { if (!c.board.obj) setAbroadObjective(w, c); };
  liteHooks.held = held; liteHooks.play = play; liteHooks.seasonStart = seasonStart; liteHooks.seasonEnd = seasonEnd;
}
