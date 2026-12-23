// Other countries, simulated at results level: every league, play-off and cup tie is played with real
import { singleRR, doubleRR, returnRounds, rrRounds, smooth, asRounds, unevenness } from './fixtures.js';
import { rescaleTier } from './scale.js';
import { applyStrength } from './data/strength.js';
// rules, but clubs are a single playing strength rather than full squads. Your own country is in full detail.
import { rand, normal, shuffle, poisson } from './rng.js';
import { COUNTRIES } from './data/countries.js';
import { allocate } from './geo.js';
import { dayNumber, seasonLabel } from './world.js';
import { tieLeg, applyLeg, tieText, roundNames } from './ko.js';
import { clubGoals } from './comp.js';
import { hooks } from './hooks.js';

export const CFG = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));
// The stretched rating scale (scale.js) applies to every level's target rating.
for (const C of COUNTRIES) { for (const t of C.tiers) rescaleTier(t); if (C.feeder) rescaleTier(C.feeder); }
// Then every level is set from how strong the league really is (data/strength.js).
for (const C of COUNTRIES) applyStrength(C.code, C.tiers, C.feeder ? C.feeder.quality : null, q => { C.feeder.quality = q; });
// Hooks for a country run in full detail (see abroad.js): held(L, h, a, day) keeps our club's match back until it
// is played on the match day screen; play(L, h, a, neutral, ko) plays a match from full squads; seasonStart and
// seasonEnd(world, L) keep the full clubs in step with the league.
export const liteHooks = { held: null, play: null, seasonStart: null, seasonEnd: null };
const D = 0, H = 1, A = 2, HG = 3, AG = 4;
const wd = day => new Date(day * 86400000).getUTCDay();
const onOrAfter = (day, w) => { while (wd(day) !== w) day++; return day; };
const dn = (y, md) => dayNumber(y, md[0], md[1]);
// Clubs in a tier: groups can have their own sizes (a conference of 13 beside one of 12).
const tierCount = tier => (tier.groups ? tier.groups.reduce((s, g) => s + (g.size || tier.size), 0) : tier.size);

// ---------- Creating the clubs ----------

export function createLite(world) {
  world.lite = world.lite || { nextId: 100000, c: {} };
  for (const C of COUNTRIES) {
    if (world.lite.c[C.code]) continue;
    const L = genCountry(world, C);
    world.lite.c[C.code] = L;
    // Every club in a level that is played out has a real squad (track.js).
    if (hooks.track) hooks.track.trackCountry(world, C.code);
    // A new world begins on 1 June, when a few seasons that end in June are still being finished: every country
    // is set up in the season it will be in on 1 July.
    const y = seasonFor(C, Math.max(world.date, dn(world.season, [7, 1])));
    newSeason(world, L, y);
    liteStep(world, L, world.date);
  }
}

function genCountry(world, C) {
  const needed = C.tiers.reduce((s, t) => s + tierCount(t), 0) + (C.feeder ? C.feeder.size : 0);
  // Places get clubs by size; big cities get more than one.
  const copies = [];
  C.towns.forEach(t => { for (let k = 0; k < t.w; k++) copies.push({ town: t, k }); });
  while (copies.length < needed) {
    const t = C.towns[Math.floor(Math.pow(rand(), 1.6) * C.towns.length)];
    copies.push({ town: t, k: copies.filter(c => c.town === t).length });
  }
  shuffle(copies);
  copies.sort((x, y) => x.k - y.k);
  copies.length = needed;
  const blocked = new Set(C.blocked.toLowerCase().split('|'));
  const used = new Set();
  const L = { code: C.code, clubs: {}, divs: [], ko: [], cups: [], history: [], review: null };
  for (const { town, k } of copies) {
    let name = null;
    for (const pat of shuffle(C.suffix.slice())) {
      const n = pat.replace('{T}', town.name);
      if (!used.has(n) && !blocked.has(n.toLowerCase())) { name = n; break; }
    }
    if (!name) name = `${town.name} ${used.size}`;
    used.add(name);
    const id = world.lite.nextId++;
    const size = Math.max(5, Math.min(100, Math.round(14 + town.w * (k === 0 ? 10 : 4) + rand() * 34 - k * 6)));
    L.clubs[id] = { id, name, town: town.name, lat: town.lat + normal() * 0.02, lon: town.lon + normal() * 0.03, size, str: 0, t: -1, g: 0, hist: [], hon: [0, 0] };
  }
  const list = Object.values(L.clubs).sort((a, b) => (b.size + normal() * 8) - (a.size + normal() * 8));
  let i = 0;
  // Fixed levels (separate closed leagues): each club goes to the level of its home town.
  const townsOf = tier => tier.towns || (tier.groups && tier.groups[0].towns ? tier.groups.flatMap(g => g.towns) : null);
  if (C.fixedTiers) {
    const byTier = C.tiers.map(tier => list.filter(c => townsOf(tier).includes(c.town)));
    const rest = list.filter(c => !byTier.some(b => b.includes(c)));
    list.length = 0; byTier.forEach(b => list.push(...b)); list.push(...rest);
  }
  C.tiers.forEach((tier, t) => {
    const n = tierCount(tier);
    list.slice(i, i + n).forEach((c, j) => {
      c.t = t;
      c.str = tier.quality + tier.spread * (1 - 2 * j / Math.max(1, n - 1)) + normal() * 1.2;
    });
    i += n;
  });
  list.slice(i).forEach(c => { c.t = C.tiers.length; c.str = C.feeder.quality + normal() * 2; });
  if (C.roster) for (const c of Object.values(L.clubs)) { rosterInit(C, c); c.str = rosterStrength(C, c) + normal() * 1.2; }
  ensureBTeams(world, L, C);
  return L;
}

// ---------- B teams ----------
// Some of the biggest clubs' reserve sides play in the lower divisions (Spain, Germany, Portugal, the
// Netherlands). Clubs at the lowest level become them (older saves get them at a season's end); a club already
// in full detail is never one of them.
export function ensureBTeams(world, L, C) {
  const bt = C.bteams;
  if (!bt || L.bt) return;
  // Parents in the same country, or (MLS Next Pro) in another league.
  const PL = bt.parent ? world.lite && world.lite.c[bt.parent] : L;
  if (!PL) return;
  const clubs = Object.values(L.clubs);
  const parents = Object.values(PL.clubs).filter(c => c.t === 0).sort((a, b) => b.size - a.size).slice(0, bt.n);
  const low = Math.max(bt.top, C.tiers.length - 1);
  const spare = clubs.filter(c => c.t === low && !c.pa && !(world.clubs && world.clubs[c.id])).sort((a, b) => a.size - b.size);
  for (const pa of parents) {
    const i = bt.sameTown ? spare.findIndex(c => c.town === pa.town) : 0;
    const c = spare.splice(i >= 0 ? i : 0, 1)[0];
    if (!c) break;
    c.name = bt.name.replace('{P}', pa.name);
    c.town = pa.town; c.lat = pa.lat; c.lon = pa.lon;
    c.size = Math.max(5, Math.round(pa.size * 0.35));
    c.pa = pa.id;
  }
  L.bt = true;
}
export const isBTeam = c => !!(c && c.pa);

// Before the new season's levels are set: a B team may not go up to its first team's level (or above the highest
// level open to B teams), and goes down if its first team comes down to meet it. A B team that finished in a
// promotion place stays put and the next club in the table goes up instead.
function bTeamRules(L, C, next, notes, tables) {
  const bt = C.bteams;
  if (!bt) return;
  const n = C.tiers.length, maxT = C.feeder ? n : n - 1;
  for (const c of Object.values(L.clubs)) {
    if (!c.pa || !L.clubs[c.pa]) continue;
    const pl = next[c.pa] ?? L.clubs[c.pa].t;
    const limit = Math.min(maxT, Math.max(bt.top, pl + 1));
    const nt = next[c.id] ?? c.t;
    if (nt >= limit) continue;
    const wasUp = nt < c.t;
    next[c.id] = limit;
    notes[c.id] = wasUp ? 'Promotion place, but B teams cannot go up' : 'Moved down: a B team must play below its first team';
    if (!wasUp || limit !== c.t) continue;
    const tb = tables.find(x => x.d.t === c.t && x.rows.some(r => r.id === c.id));
    if (!tb) continue;
    const at = tb.rows.findIndex(r => r.id === c.id);
    const alt = tb.rows.slice(at + 1).find(r => !L.clubs[r.id].pa && (next[r.id] ?? L.clubs[r.id].t) === c.t);
    if (alt) { next[alt.id] = nt; notes[alt.id] = 'Promoted in place of a B team'; }
  }
}

// ---------- Calendars ----------

function calendar(C, y) {
  // Calendar-year leagues (spring to autumn) carry the year they are played in.
  if (C.calYear) return { start: onOrAfter(dn(y, C.start), 6), end: dn(y, C.end), breaks: C.breaks || [], label: String(y), endYear: y };
  return { start: onOrAfter(dn(y, C.start), 6), end: dn(y + 1, C.end), breaks: C.breaks || [], label: seasonLabel(y), endYear: y + 1 };
}

// The season a country is playing (or about to play) on a given day: the one whose window,
// from shortly after the previous season ends to shortly after its own end, contains the day.
function seasonFor(C, day) {
  const year = new Date(day * 86400000).getUTCFullYear();
  for (let y = year + 1; y >= year - 2; y--) {
    const prevEnd = calendar(C, y - 1).end;
    if (day > prevEnd + 20 && day <= calendar(C, y).end + 20) return y;
  }
  return year;
}

// The last day of a country's season: its league, lower levels and cup finals.
export function seasonOver(code, y) {
  const C = CFG[code], cal = calendar(C, y);
  // (A cup final well after the league belongs to the middle of the next season.)
  const ends = [...C.tiers.filter(t => t.end).map(t => t.end), ...(C.cups || []).filter(c => c.final).map(c => c.final)];
  return Math.max(cal.end, ...ends.map(e => dn(cal.endYear, e)).filter(d => d <= cal.end + 45));
}

function inBreak(cal, day) {
  const d = new Date(day * 86400000), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return (cal.breaks || []).some(([m1, d1, m2, d2]) => {
    const v = m * 100 + dd, a = m1 * 100 + d1, b = m2 * 100 + d2;
    return a <= b ? v >= a && v <= b : v >= a || v <= b;
  });
}

function dates(cal, start, end, n) {
  const sats = [], mids = [];
  for (let d = start; d <= end; d++) {
    if (inBreak(cal, d)) continue;
    if (wd(d) === 6) sats.push(d);
    else if (wd(d) === 3 && d > start + 14 && d < end - 14) mids.push(d);
  }
  let out;
  if (sats.length >= n) {
    out = [];
    for (let i = 0; i < n; i++) out.push(sats[Math.round(i * (sats.length - 1) / Math.max(1, n - 1))]);
  } else {
    const extra = n - sats.length, mid = [];
    for (let i = 0; i < extra && mids.length; i++) mid.push(mids[Math.round((i + 0.5) * mids.length / extra) % mids.length]);
    out = [...new Set([...sats, ...mid])].sort((a, b) => a - b);
    while (out.length < n) out.push(out[out.length - 1] + 3);
  }
  return out.sort((a, b) => a - b);
}

// Spread a list of pairings into rounds where no club plays twice.
function scheduleRounds(pairs, ids) {
  const rounds = [], left = pairs.slice();
  while (left.length) {
    const used = new Set(), round = [];
    for (let i = 0; i < left.length;) {
      const [h, a] = left[i];
      if (!used.has(h) && !used.has(a)) { round.push(left[i]); used.add(h); used.add(a); left.splice(i, 1); } else i++;
    }
    rounds.push(round);
    if (rounds.length > ids.length * 2) break;
  }
  return rounds;
}

// ---------- A new season ----------

function newSeason(world, L, y) {
  const C = CFG[L.code], cal = calendar(C, y);
  L.season = y; L.label = cal.label;
  L.divs = []; L.ko = []; L.made = {}; L.phaseWin = {}; L.tdone = C.tiers.map(() => null); L.over = false;
  const clubs = Object.values(L.clubs);
  C.tiers.forEach((tier, t) => {
    const mine = clubs.filter(c => c.t === t);
    const groups = tier.groups || [{ name: tier.name }];
    if (tier.groups && tier.groups[0].towns) {
      // Fixed divisions (a closed league): clubs belong to the division of their home city.
      mine.forEach(c => { c.g = Math.max(0, tier.groups.findIndex(gr => gr.towns.includes(c.town))); c.gset = true; });
    } else if (tier.groups && !(tier.closed && mine.every(c => c.gset))) {
      const cap = groups.map(gr => gr.size || tier.size);
      const map = allocate(mine, groups, cap, cap, cap);
      mine.forEach(c => { c.g = map.get(c.id); c.gset = true; });
    } else if (!tier.groups) mine.forEach(c => { c.g = 0; });
    const end = tier.end ? dn(cal.endYear, tier.end) : cal.end;
    const start = tier.start ? onOrAfter(dn(y, tier.start), 6) : cal.start;
    if (tier.apcl) { apclSeason(L, tier, t, mine.map(c => c.id), cal, y); return; }
    groups.forEach((gr, g) => {
      const ids = mine.filter(c => c.g === g).map(c => c.id);
      const st = {};
      ids.forEach(id => { st[id] = [0, 0, 0, 0, 0, 0, 0]; });
      L.divs.push({ t, g, name: tier.groups ? `${tier.name}, ${gr.name}` : tier.name, clubs: ids, fx: [], st, ptr: 0, split: null });
    });
    const divs = L.divs.filter(d => d.t === t);
    if (C.mls) {
      mlsSchedule(divs, cal, y);
    } else {
      for (const d of divs) {
        const rounds = rrRounds(d.clubs, tier.rr || 2);
        const splitRounds = tier.split ? Math.max(...tier.split.groups.map(([a, b], i) => { const n = b - a + 1; return (n % 2 ? n : n - 1) * tier.split.rr[i]; })) : 0;
        const ds = dates(cal, start, end - splitRounds * 7, rounds.length);
        rounds.forEach((g, r) => g.forEach(([h, a]) => d.fx.push([ds[r], h, a, -1, -1])));
      }
    }
    divs.forEach(d => d.fx.sort((p, q) => p[D] - q[D]));
  });
  L.cups = (C.cups || []).map(cu => makeCup(L, C, cu, cal, y));
  if (hooks.track && world.wp) hooks.track.penalties(world, L);
  if (liteHooks.seasonStart) liteHooks.seasonStart(world, L);
}

// The North American league from 2027-28 (format announced 3 December 2026): 34 matchdays.
//   - Division Series: each club plays its five division rivals home and away (10 games), on ten matchdays kept for
//     division games only: one a month from July to November before the winter break, then the last five matchdays
//     of the regular season.
//   - Every other club once (24 games): each club hosts three clubs from each of the other four divisions and
//     visits the other three. Hosting swaps every season, so every club hosts every other at least every two years.
// The 24 cross-division matchdays: each division is split into two halves of three, and the ten halves are paired
// by the eight rounds of a round robin of ten in which the halves of one division never meet (the circle method,
// with the left-out round being the five division pairs). Each pairing of two halves is played as three rounds.
function mlsSchedule(divs, cal, y) {
  const fixed = divs.map(d => d.clubs.slice().sort((a, b) => a - b));
  // Hosting between divisions a < b: club i of a hosts club j of b when (j - i) mod 6 is 0, 1 or 2; swapped in odd years.
  const host = (x, y2) => {
    const a = fixed.findIndex(c => c.includes(x)), b = fixed.findIndex(c => c.includes(y2));
    const [lo, hi, i, j] = a < b ? [x, y2, fixed[a].indexOf(x), fixed[b].indexOf(y2)] : [y2, x, fixed[b].indexOf(y2), fixed[a].indexOf(x)];
    const n = fixed[a < b ? b : a].length, k = ((j - i) % n + n) % n;
    const loHosts = (k < n / 2) !== (y % 2 === 1);
    return loHosts ? [lo, hi] : [hi, lo];
  };
  // Halves: ten groups of three. Circle vertices: 9 is the fixed point, 0..8 turn.
  const halves = [];
  shuffle(fixed.map(c => shuffle(c.slice()))).forEach(c => { halves.push(c.slice(0, 3), c.slice(3)); });
  // Division pairs sit on round 0 of the circle: {9,0}, {1,8}, {2,7}, {3,6}, {4,5}.
  const at = [[9, 0], [1, 8], [2, 7], [3, 6], [4, 5]];
  const vert = []; at.forEach(([u, v], d) => { vert[u] = halves[2 * d]; vert[v] = halves[2 * d + 1]; });
  const cross = [];
  for (let r = 1; r <= 8; r++) {
    const pairs = [[9, r]];
    for (let k = 1; k <= 4; k++) pairs.push([(r + k) % 9, (r - k + 9) % 9]);
    for (let s2 = 0; s2 < 3; s2++) cross.push(pairs.flatMap(([u, v]) => vert[u].map((x, i) => host(x, vert[v][(i + s2) % 3]))));
  }
  const series = fixed.map(c => doubleRR(c)); // ten rounds: five, then the five return games
  const ds = dates(cal, cal.start, cal.end, 34);
  // One Division Series matchday in each month from July to November (the middle matchday of the month), and the last five.
  const divDays = new Set(ds.map((d, i) => i).slice(-5));
  const firstHalf = [];
  for (let m = 6; m <= 10; m++) {
    const idx = ds.map((d, i) => i).filter(i => new Date(ds[i] * 86400000).getUTCMonth() === m && !divDays.has(i));
    if (idx.length) firstHalf.push(idx[Math.floor((idx.length - 1) / 2)]);
  }
  // Should a month have no matchday at all, take the earliest free ones.
  for (let i = 0; firstHalf.length < 5 && i < ds.length; i++) if (!firstHalf.includes(i) && !divDays.has(i)) firstHalf.push(i);
  firstHalf.sort((a, b) => a - b).forEach(i => divDays.add(i));
  const order = shuffle(cross);
  let c = 0, sr = 0;
  // Then put the rounds in the order that shares home and away most evenly: cross-division rounds among
  // themselves, the first and the return Division Series games among themselves.
  const kind = [], list = ds.map((day, i) => {
    if (!divDays.has(i)) { kind.push('x'); return order[c++]; }
    kind.push(sr < 5 ? 'a' : 'b');
    return series.flatMap(rounds => rounds[sr]).concat((sr++, []));
  });
  const even = smooth(list, i => kind[i]);
  ds.forEach((day, i) => {
    const games = even[i];
    games.forEach(([h, a]) => divs[0].fx.push([day, h, a, -1, -1]));
  });
}

// Short tournaments (Apertura and Clausura): two separate league phases in one season, each with its own
// table and play-off, plus an overall table built from both regular phases.
function apclSeason(L, tier, t, ids, cal, y) {
  const ap = tier.apcl;
  let phaseRounds;
  if (ap.split === 'mirror2') {
    // Everyone home and away in each phase.
    phaseRounds = [doubleRR(ids), doubleRR(ids)];
  } else if (ap.split === 'mirror') {
    // Everyone once in each phase, venues swapped in the second.
    const first = singleRR(ids);
    phaseRounds = [first, returnRounds(first)];
  } else {
    // Everyone once over the year, split across the two phases, plus a rivals' round with venues swapped.
    const all = singleRR(ids);
    const half = Math.ceil(all.length / 2);
    const met = new Map();
    all.forEach(g => g.forEach(([h, a]) => met.set(`${Math.min(h, a)}-${Math.max(h, a)}`, [h, a])));
    const order = shuffle(ids.slice()), rivals = [];
    for (let i = 0; i + 1 < order.length; i += 2) { const k = `${Math.min(order[i], order[i + 1])}-${Math.max(order[i], order[i + 1])}`; const [h, a] = met.get(k); rivals.push([a, h]); }
    // The rivals' round goes wherever in the second phase it upsets home and away the least.
    const two = all.slice(half), at = two.map((_, i) => i).concat(two.length).map(i => [...two.slice(0, i), rivals, ...two.slice(i)]);
    const cost = at.map(l => unevenness(l, all.slice(0, half)));
    phaseRounds = [all.slice(0, half), at[cost.indexOf(Math.min(...cost))]];
  }
  ap.phases.forEach((ph, i) => {
    const st = {};
    ids.forEach(id => { st[id] = [0, 0, 0, 0, 0, 0, 0]; });
    const d = { t, g: 0, phase: i, name: `${tier.name}, ${ph.name}`, clubs: ids.slice(), fx: [], st, ptr: 0, split: null };
    const s0 = onOrAfter(dayNumber(y + (ph.from[2] || 0), ph.from[0], ph.from[1]), 6), e0 = dayNumber(y + (ph.to[2] || 0), ph.to[0], ph.to[1]);
    const ds = dates(cal, s0, e0, phaseRounds[i].length);
    phaseRounds[i].forEach((g, r) => g.forEach(([h, a]) => d.fx.push([ds[r], h, a, -1, -1])));
    d.fx.sort((p, q) => p[D] - q[D]);
    L.divs.push(d);
  });
}

// The overall table of a tier played in short tournaments: both regular phases added together.
export function annualDiv(L, t) {
  const C = CFG[L.code], tier = C.tiers[t];
  const phases = L.divs.filter(d => d.t === t && d.phase !== undefined);
  const st = {};
  phases[0].clubs.forEach(id => { st[id] = [0, 1, 2, 3, 4, 5, 6].map(k => phases.reduce((s, d) => s + d.st[id][k], 0)); });
  return { t, g: 0, annual: true, name: `${tier.name} overall`, clubs: phases[0].clubs.slice(), fx: phases.flatMap(d => d.fx), st, split: null };
}

// Points per game over this season and the previous ones (the average table used for relegation).
export function averages(L, t) {
  const C = CFG[L.code], years = C.tiers[t].apcl.rel.years;
  const ann = annualDiv(L, t);
  return ann.clubs.map(id => {
    const c = L.clubs[id], hist = (c.pp || []).slice(-(years - 1));
    const pts = hist.reduce((s, x) => s + x[0], 0) + ann.st[id][6], games = hist.reduce((s, x) => s + x[1], 0) + ann.st[id][0];
    return { id, pts, games, avg: games ? pts / games : 0 };
  }).sort((a, b) => b.avg - a.avg || b.pts - a.pts || a.id - b.id);
}

// ---------- Matches ----------

const pois = l => poisson(Math.max(0.05, l));

function sim(world, L, host, away, neutral, ko) {
  if (liteHooks.play) { const r = liteHooks.play(L, host, away, neutral, ko); if (r) return r; }
  const res = simGoals(L, host, away, neutral, ko);
  if (hooks.track && world.wp) {
    const et = res.et || [0, 0];
    hooks.track.played(world, host, res.hg + et[0], res.ag + et[1]); hooks.track.played(world, away, res.ag + et[1], res.hg + et[0]);
  }
  return res;
}
function simGoals(L, host, away, neutral, ko) {
  const a = L.clubs[host], b = L.clubs[away];
  const [lh, la] = clubGoals(a.str, b.str, neutral);
  const hg = pois(lh), ag = pois(la);
  const res = { hg, ag, et: null, pens: null, winner: hg > ag ? 0 : ag > hg ? 1 : null };
  if (!ko) return res;
  const tot = () => [hg + ko.agg[0] + (res.et ? res.et[0] : 0), ag + ko.agg[1] + (res.et ? res.et[1] : 0)];
  let t = tot();
  if (t[0] === t[1] && !ko.noET) { res.et = [pois(lh / 3), pois(la / 3)]; t = tot(); }
  if (t[0] !== t[1]) res.winner = t[0] > t[1] ? 0 : 1;
  else if (!ko.noPens) {
    const p = [0, 0];
    for (let i = 0; i < 5; i++) { if (rand() < 0.76) p[0]++; if (rand() < 0.75) p[1]++; }
    while (p[0] === p[1]) { if (rand() < 0.76) p[0]++; if (rand() < 0.75) p[1]++; }
    res.pens = p; res.winner = p[0] > p[1] ? 0 : 1;
  } else res.winner = null;
  return res;
}

function divOfClub(L, id) { return L.divs.find(d => d.st[id]); }

function record(L, h, a, hg, ag) {
  for (const [id, f, ag2] of [[h, hg, ag], [a, ag, hg]]) {
    const s = divOfClub(L, id).st[id];
    s[0]++; s[4] += f; s[5] += ag2;
    if (f > ag2) { s[1]++; s[6] += 3; } else if (f < ag2) s[3]++; else { s[2]++; s[6]++; }
  }
}

// ---------- Tables ----------

// North American league: a division's standings count only its Division Series games (the ten against division
// rivals). All fixtures are kept in the first division's list.
function seriesRows(L, div) {
  const ids = new Set(div.clubs), st = {};
  div.clubs.forEach(id => { st[id] = [0, 0, 0, 0, 0, 0, 0]; });
  for (const f of L.divs.filter(d => d.t === div.t).flatMap(d => d.fx)) {
    if (f[HG] < 0 || !ids.has(f[H]) || !ids.has(f[A])) continue;
    for (const [id, g, ag] of [[f[H], f[HG], f[AG]], [f[A], f[AG], f[HG]]]) {
      const s = st[id]; s[0]++; s[4] += g; s[5] += ag;
      if (g > ag) { s[1]++; s[6] += 3; } else if (g < ag) s[3]++; else { s[2]++; s[6]++; }
    }
  }
  const rows = div.clubs.map(id => { const s = st[id]; return { id, p: s[0], w: s[1], d: s[2], l: s[3], f: s[4], a: s[5], gd: s[4] - s[5], pts: s[6] }; });
  rows.sort((x, y) => y.pts - x.pts || y.w - x.w || y.gd - x.gd || y.f - x.f || x.id - y.id);
  return rows;
}
export const isSeriesDiv = (L, div) => !!(CFG[L.code].mls && div && div.g >= 0 && !div.annual);
// series: for the North American league, a division's Division Series standings rather than all its clubs' games.
export function liteTable(L, div, series = false) {
  const C = CFG[L.code];
  if (series && isSeriesDiv(L, div)) {
    const rows = seriesRows(L, div);
    rows.forEach((r, i) => { r.pos = i + 1; r.zone = i === 0 ? 'Division leader, play-offs' : ''; });
    return rows;
  }
  const rows = div.clubs.map(id => { const s = div.st[id]; return { id, p: s[0], w: s[1], d: s[2], l: s[3], f: s[4], a: s[5], gd: s[4] - s[5], pts: s[6] }; });
  const tb = C.tiebreak;
  if (tb === 'h2h') {
    rows.sort((x, y) => y.pts - x.pts);
    for (let i = 0; i < rows.length;) {
      let j = i + 1;
      while (j < rows.length && rows[j].pts === rows[i].pts) j++;
      if (j - i > 1) {
        const ids = new Set(rows.slice(i, j).map(r => r.id)), hp = {}, hd = {};
        ids.forEach(id => { hp[id] = 0; hd[id] = 0; });
        for (const f of div.fx) {
          if (f[HG] < 0 || !ids.has(f[H]) || !ids.has(f[A])) continue;
          hd[f[H]] += f[HG] - f[AG]; hd[f[A]] += f[AG] - f[HG];
          if (f[HG] > f[AG]) hp[f[H]] += 3; else if (f[HG] < f[AG]) hp[f[A]] += 3; else { hp[f[H]]++; hp[f[A]]++; }
        }
        const grp = rows.slice(i, j).sort((x, y) => hp[y.id] - hp[x.id] || hd[y.id] - hd[x.id] || y.gd - x.gd || y.f - x.f || x.id - y.id);
        rows.splice(i, j - i, ...grp);
      }
      i = j;
    }
  } else if (tb === 'wins') rows.sort((x, y) => y.pts - x.pts || y.w - x.w || y.gd - x.gd || y.f - x.f || x.id - y.id);
  else rows.sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.f - x.f || y.w - x.w || x.id - y.id);
  if (div.split) {
    // After a split no club can move out of its group.
    const parts = div.split.map(g => { const set = new Set(g); return rows.filter(r => set.has(r.id)); });
    rows.length = 0; parts.forEach(p => rows.push(...p));
  }
  rows.forEach((r, i) => { r.pos = i + 1; r.zone = zoneFor(L, div, i + 1, rows.length, r.id); });
  return rows;
}

export function relPairs(tier) {
  const r = tier && tier.relWith;
  if (!r) return [];
  if (r.source === 'pos3') return [[r.upperPos, 3]];
  if (r.source === 'pos') return r.pairs;
  return [];
}
function upperRel(C, t) { const low = C.tiers[t + 1]; if (!low) return []; const out = low.relWith ? (low.relWith.pairs ? low.relWith.pairs.map(p => p[0]) : [low.relWith.upperPos]) : []; if (low.po && low.po.relFinal) out.push(low.po.relFinal.upperPos); return out; }

export function zoneFor(L, div, pos, n, id) {
  const C = CFG[L.code], tier = C.tiers[div.t];
  if (C.mls) {
    if (div.g === -1) { const q = mlsQualifiers(L); return q.leaders.includes(id) ? 'Division leader, play-offs' : q.ids.includes(id) ? 'Play-offs' : ''; }
    return seriesRows(L, div)[0].id === id ? 'Division leader' : '';
  }
  if (tier.apcl) {
    if (div.phase !== undefined) return tier.apcl.po.n === 0 ? (pos === 1 ? 'Leader' : '') : pos <= tier.apcl.po.n ? 'Play-offs' : '';
    const rel = tier.apcl.rel;
    if (rel && rel.mode === 'table') { if (pos > n - rel.n) return 'Relegation'; }
    else if (rel) {
      // By points average: those clubs are marked where they stand, wherever that is.
      const avg = averages(L, div.t);
      if (rel.mode !== 'average' && pos === n) return 'Relegation';
      if (avg.slice(rel.mode === 'average' ? -rel.n : -1).some(x => x.id === id)) return 'Relegation (points average)';
    }
    return div.t === 0 && pos === 1 && tier.apcl.annualTitle ? 'League champions' : '';
  }
  if (tier.po && tier.po.champion) return pos === 1 ? 'Premiers, finals' : tier.po.seeds.includes(pos) ? 'Finals' : '';
  if (div.t === 0 && pos === 1) return 'Champions';
  if (div.t > 0 && tier.up && pos <= tier.up) return 'Promotion';
  if (tier.po && tier.po.seeds && tier.po.seeds.includes(pos)) return 'Play-offs';
  if (tier.po && tier.po.template === 'cross8' && pos >= 2 && pos <= 5) return 'Play-offs';
  if (tier.po && tier.po.template === 'national8' && pos >= 2 && pos <= 4) return 'Play-offs';
  if (relPairs(tier).some(p => p[1] === pos)) return 'Promotion play-off';
  if (upperRel(C, div.t).includes(pos)) return 'Relegation play-off';
  if (tier.playout && tier.playout.pairs.some(p => p.includes(pos))) return 'Play-out';
  if (tier.pyramid && pos === n) return 'Pyramid play-off';
  if (tier.down && pos > n - tier.down) return 'Relegation';
  if (tier.split) { const i = tier.split.groups.findIndex(([a, b]) => pos >= a && pos <= b); if (i >= 0) return tier.split.names[i]; }
  return '';
}

// ---------- Advancing ----------

export function liteAdvance(world, day) {
  if (!world.lite) return;
  for (const L of Object.values(world.lite.c)) liteStep(world, L, day);
}

export function liteStep(world, L, day) {
  const C = CFG[L.code];
  for (let guard = 0, progress = true; progress && guard < 400; guard++) {
    progress = false;
    for (const div of L.divs) {
      while (div.ptr < div.fx.length && div.fx[div.ptr][D] <= day) {
        const f0 = div.fx[div.ptr];
        if (liteHooks.held && liteHooks.held(L, f0[H], f0[A], f0[D])) break;
        const f = div.fx[div.ptr++];
        const r = sim(world, L, f[H], f[A], false, null);
        f[HG] = r.hg; f[AG] = r.ag;
        record(L, f[H], f[A], r.hg, r.ag);
        progress = true;
      }
    }
    C.tiers.forEach((tier, t) => {
      if (L.tdone[t] !== null) return;
      const divs = L.divs.filter(d => d.t === t);
      if (!divs.every(d => d.ptr >= d.fx.length)) return;
      const last = Math.max(...divs.map(d => d.fx.length ? d.fx[d.fx.length - 1][D] : 0));
      if (tier.apcl && (!tier.apcl.phases.every((_, i) => L.made[`ap${t}-${i}`]) || (tier.apcl.final && !L.made[`fin${t}`]))) return;
      if (tier.split && !divs[0].split) { makeSplit(L, divs[0], tier, last); progress = true; return; }
      L.tdone[t] = last;
      progress = true;
    });
    if (makePost(L, C)) progress = true;
    for (const K of L.ko) if (stepKO(world, L, K, day)) progress = true;
    for (const cup of L.cups) if (stepCup(world, L, cup, day)) progress = true;
    if (!L.over && L.tdone.every(x => x !== null) && L.ko.every(K => K.done) && postComplete(L, C) && L.cups.every(c => c.done)) {
      finishSeason(world, L);
      progress = true;
    }
  }
}

function makeSplit(L, div, tier, last) {
  const rows = liteTable(L, div), sp = tier.split;
  div.split = sp.groups.map(([a, b]) => rows.slice(a - 1, b).map(r => r.id));
  // Some leagues halve the points carried into the split.
  if (sp.halve) for (const id of div.clubs) { const s = div.st[id]; s[6] = sp.halve === 'up' ? Math.ceil(s[6] / 2) : Math.floor(s[6] / 2); }
  const lead = asRounds(div.fx);
  div.split.forEach((ids, i) => {
    const rounds = rrRounds(ids, sp.rr[i], lead);
    rounds.forEach((g, r) => g.forEach(([h, a]) => div.fx.push([last + 7 * (r + 1), h, a, -1, -1])));
  });
  div.fx.sort((p, q) => p[D] - q[D]);
}

// ---------- Play-offs, play-outs and relegation play-offs ----------

const seedOf = (rows, pos) => ({ id: rows[pos - 1].id, pos });

function newKO(L, key, t, label, kind, rule, seeds, first, legsByRound, tpl) {
  const K = { key, t, label, kind, rule, seeds, rounds: [], r: 0, leg: 0, done: false, log: [], tpl, legsByRound: (legsByRound || []).slice(), winners: [], losers: [] };
  L.ko.push(K); L.made[key] = true;
  pushRound(K, first.name, first.ties, first.day);
  return K;
}

function pushRound(K, name, pairs, day) {
  const r = K.rounds.length;
  const legs = (K.legsByRound && (K.legsByRound[r] ?? K.legsByRound[K.legsByRound.length - 1])) || 1;
  const bo3 = pairs.bo3;
  const ties = pairs.map(([x, y, extra]) => ({ h: x.id, a: y.id, hp: x.pos, ap: y.pos, hc: x.conf, legs: bo3 ? 1 : legs, bo3: bo3 || undefined, neutral: extra && extra.neutral, winner: null }));
  const n = bo3 ? 3 : legs;
  if (K.neutralFrom !== undefined && r >= K.neutralFrom) ties.forEach(x => { x.neutral = true; });
  K.rounds.push({ name, ties, days: Array.from({ length: n }, (_, i) => day + i * 4) });
}

function better(x, y) { return x.pos <= y.pos ? [x, y] : [y, x]; }

function tableOf(L, t, g = 0) { return liteTable(L, L.divs.find(d => d.t === t && d.g === g)); }

function makePost(L, C) {
  let made = false;
  C.tiers.forEach((tier, t) => {
    if (tier.apcl) {
      tier.apcl.phases.forEach((ph, i) => {
        const d = L.divs.find(x => x.t === t && x.phase === i);
        if (L.made[`ap${t}-${i}`] || d.ptr < d.fx.length) return;
        if (tier.apcl.po.n === 0) {
          // No knockout: the club top of the tournament's table wins it.
          L.made[`ap${t}-${i}`] = true;
          (L.phaseWin = L.phaseWin || {})[`${t}-${i}`] = liteTable(L, d)[0].id;
        } else makePhasePlayoff(L, tier, t, i, d);
        made = true;
      });
      if (tier.apcl.final && !L.made[`fin${t}`] && tier.apcl.phases.every((_, i) => L.made[`ap${t}-${i}`]) && L.ko.every(K => K.kind !== 'apcl' || K.t !== t || K.done) && L.divs.filter(x => x.t === t).every(x => x.ptr >= x.fx.length)) {
        makeYearFinal(L, tier, t);
        made = true;
      }
    }
    const ready = L.tdone[t];
    if (ready === null) return;
    const day = ready + 4;
    // MLS play-offs.
    if (C.mls && !L.made.mls) { makeMLS(L, day); made = true; return; }
    if (tier.po && !L.made[`po${t}`]) {
      const po = tier.po;
      const rule = { seedWins: !!po.seedWins, etThenSeed: !!po.etThenSeed };
      if (po.template === 'cross8') {
        const g1 = tableOf(L, t, 0), g2 = tableOf(L, t, 1);
        const s = (rows, p, gi) => ({ id: rows[p - 1].id, pos: p, conf: gi });
        const pairs = [[s(g1, 2, 0), s(g2, 5, 1)], [s(g1, 3, 0), s(g2, 4, 1)], [s(g2, 2, 1), s(g1, 5, 0)], [s(g2, 3, 1), s(g1, 4, 0)]];
        const K = newKO(L, `po${t}`, t, `${tier.name} promotion play-offs`, 'po', rule, [], { name: po.one ? 'Quarter-finals' : 'Semi-finals', ties: pairs, day }, po.legs, 'cross8');
        if (po.one) K.one = true;
        if (po.neutral) { K.neutral = true; K.rounds[0].ties.forEach(x => { x.neutral = true; }); }
        made = true;
      } else if (po.template === 'conf8') {
        // The top eight of each conference: a fixed bracket within each (1 v 8, 4 v 5, 2 v 7, 3 v 6), one-off ties
        // at the higher seed, then a final between the two conference winners.
        const pairs = [];
        tier.groups.forEach((_, g) => {
          const rows = tableOf(L, t, g), S = p => ({ id: rows[p - 1].id, pos: p, conf: g });
          pairs.push([S(1), S(8)], [S(4), S(5)], [S(2), S(7)], [S(3), S(6)]);
        });
        const K = newKO(L, `po${t}`, t, `${tier.name} ${po.label || 'finals'}`, 'mls', rule, [], { name: po.names[0], ties: pairs, day }, po.legs, 'tree');
        K.title = po.champion; K.names = po.names;
        made = true;
      } else if (po.template === 'national8') {
        const ng = tier.groups.length, cand = [];
        for (let g = 0; g < ng; g++) tableOf(L, t, g).slice(1, 4).forEach(r => cand.push({ id: r.id, pos: r.pos, pts: r.pts, gd: r.gd }));
        cand.sort((a, b) => a.pos - b.pos || b.pts - a.pts || b.gd - a.gd);
        const eight = cand.slice(0, 8).map((c, i) => ({ id: c.id, pos: i + 1 }));
        const pairs = [[eight[0], eight[7]], [eight[3], eight[4]], [eight[1], eight[6]], [eight[2], eight[5]]];
        newKO(L, `po${t}`, t, `${tier.name} promotion play-offs, national phase`, 'po', rule, eight, { name: 'Quarter-finals', ties: pairs, day }, po.legs, 'tree');
        made = true;
      } else {
        if (tier.relWith && tier.relWith.source === 'joinPo' && L.tdone[t - 1] === null) return;
        const rows = tableOf(L, t);
        let seeds = po.seeds.map(p => seedOf(rows, p));
        if (tier.relWith && tier.relWith.source === 'joinPo') {
          const up = tableOf(L, t - 1);
          seeds = [{ id: up[tier.relWith.upperPos - 1].id, pos: 0, upper: true }, ...seeds];
        }
        if (po.directGap && rows[2].pts - rows[3].pts >= po.directGap) {
          // Third place is promoted outright when far enough clear of fourth.
          L.ko.push({ key: `po${t}`, t, label: `${tier.name} promotion play-offs`, kind: 'po', done: true, rounds: [], log: [`Not played: ${L.clubs[rows[2].id].name} finished ${po.directGap} or more points clear of fourth and are promoted.`], winners: [rows[2].id], losers: [] });
          L.made[`po${t}`] = true; made = true; return;
        }
        let first;
        if (po.template === 'sf4') first = { name: 'Semi-finals', ties: [[seeds[0], seeds[3]], [seeds[1], seeds[2]]] };
        else if (po.template === 'qf8') first = { name: 'Quarter-finals', ties: [[seeds[0], seeds[7]], [seeds[3], seeds[4]], [seeds[1], seeds[6]], [seeds[2], seeds[5]]] };
        else if (po.template === 'step3') first = { name: seeds.length === 3 ? 'Quarter-final' : 'First round', ties: [[seeds[1], seeds[2]]] };
        else if (po.template === 'qf6') first = { name: 'Preliminary round', ties: [[seeds[2], seeds[5]], [seeds[3], seeds[4]]] };
        else if (po.template === 'pairs') first = { name: 'Play-offs', ties: [[seeds[0], seeds[3]], [seeds[1], seeds[2]]] };
        else if (po.template === 'step4') first = { name: 'Quarter-finals', ties: [[seeds[1], seeds[4]], [seeds[2], seeds[3]]] };
        const K = newKO(L, `po${t}`, t, `${tier.name} promotion play-offs`, 'po', rule, seeds, { ...first, day }, po.legs, po.template === 'pairs' ? 'one' : po.template === 'qf8' ? 'tree' : po.template);
        if (po.neutralFinal) K.neutralFinal = true;
        if (po.ruleByRound) K.ruleByRound = po.ruleByRound;
        if (po.relFinal) K.relFinal = { ...po.relFinal };
        if (po.champion) { K.kind = 'mls'; K.title = po.champion; K.label = `${tier.name} ${po.label || 'finals'}`; if (po.names) { K.rounds[0].name = po.names[0]; K.names = po.names; } }
        if (tier.relWith && tier.relWith.source === 'po') K.relFinal = { upperPos: tier.relWith.upperPos, legs: tier.relWith.legs };
        made = true;
      }
    }
    if (relPairs(tier).length && !L.made[`rel${t}`] && L.tdone[t - 1] !== null) {
      const up = tableOf(L, t - 1), low = tableOf(L, t);
      const d = Math.max(L.tdone[t - 1], ready) + 4;
      const ties = relPairs(tier).map(([u, l]) => [{ id: up[u - 1].id, pos: 0, upper: true }, seedOf(low, l)]);
      newKO(L, `rel${t}`, t, `${C.tiers[t - 1].name} relegation play-off${ties.length > 1 ? 's' : ''}`, 'rel', {}, [], { name: 'Play-off', ties, day: d }, [tier.relWith.legs], 'one');
      made = true;
    }
    if (tier.playout && !L.made[`out${t}`]) {
      L.made[`out${t}`] = true; made = true;
      const groups = tier.groups ? tier.groups.length : 1;
      for (let g = 0; g < groups; g++) {
        const rows = tableOf(L, t, g);
        const pairs = [], direct = [];
        for (const [p, q] of tier.playout.pairs) {
          if (tier.playout.gap && rows[p - 1].pts - rows[q - 1].pts > tier.playout.gap) direct.push(rows[q - 1].id);
          else pairs.push([seedOf(rows, p), seedOf(rows, q)]);
        }
        const name = `${tier.groups ? `${tier.name}, ${tier.groups[g].name}` : tier.name} play-out`;
        if (pairs.length) { const K = newKO(L, `out${t}-${g}`, t, name, 'out', { seedWins: true }, [], { name: 'Play-out', ties: pairs, day }, [2], 'one'); K.losers.push(...direct); K.direct = direct; }
        else L.ko.push({ key: `out${t}-${g}`, t, label: name, kind: 'out', done: true, rounds: [], log: [`Not played: the gap was more than ${tier.playout.gap} points, so the lower club goes down.`], winners: [], losers: direct });
      }
    }
    if (tier.pyramid && !L.made[`pyr${t}`]) {
      const rows = tableOf(L, t);
      const f = feederClubs(L).sort((a, b) => (b.str + normal() * 2) - (a.str + normal() * 2)).slice(0, 2);
      const seeds = [{ id: rows[rows.length - 1].id, pos: 0, upper: true }, { id: f[0].id, pos: 1 }, { id: f[1].id, pos: 2 }];
      newKO(L, `pyr${t}`, t, `${tier.name} pyramid play-off`, 'pyr', {}, seeds, { name: 'Semi-final', ties: [[seeds[1], seeds[2]]], day }, [2], 'step3');
      made = true;
    }
  });
  return made;
}

// The play-off for the national title at the end of a year of two tournaments.
function makeYearFinal(L, tier, t) {
  L.made[`fin${t}`] = true;
  const ann = liteTable(L, annualDiv(L, t)), pos = id => ann.findIndex(r => r.id === id) + 1;
  const wins = tier.apcl.phases.map((_, i) => L.phaseWin[`${t}-${i}`]);
  const koEnd = L.ko.filter(K => K.kind === 'apcl' && K.t === t).flatMap(K => K.rounds.flatMap(r => r.days || []).concat((K.gfx || []).map(f => f[D])));
  const day = Math.max(...L.divs.filter(x => x.t === t).map(x => x.fx[x.fx.length - 1][D]), ...koEnd) + 4;
  const label = `${tier.name} ${tier.apcl.final === 'two' ? 'season final' : 'national title play-offs'}`, title = 'National champions';
  const direct = (id, why) => { L.ko.push({ key: `fin${t}`, t, label, kind: 'mls', title, done: true, rounds: [], log: [why], winners: [id], losers: [] }); };
  if (tier.apcl.final === 'four') {
    // Peru: the two tournament winners (if in the top seven overall) and the best of the rest overall, four in all.
    if (wins[0] === wins[1]) return direct(wins[0], `Not played: ${L.clubs[wins[0]].name} won both tournaments and are national champions.`);
    const ids = wins.filter(id => pos(id) <= 7);
    for (const r of ann) { if (ids.length >= 4) break; if (!ids.includes(r.id)) ids.push(r.id); }
    const seeds = ids.map(id => ({ id, pos: pos(id) })).sort((a, b) => a.pos - b.pos);
    const K = newKO(L, `fin${t}`, t, label, 'mls', {}, seeds, { name: 'Semi-finals', ties: [[seeds[0], seeds[3]], [seeds[1], seeds[2]]], day }, [2, 2], 'sf4');
    K.title = title;
  } else if (tier.apcl.final === 'two') {
    // Venezuela: the Apertura and Clausura champions meet over two legs for the season title.
    const champs = tier.apcl.phases.map((_, i) => { const K = L.ko.find(x => x.kind === 'apcl' && x.t === t && x.phase === i); return K ? K.winners[0] : wins[i]; });
    if (champs[0] === champs[1]) return direct(champs[0], `Not played: ${L.clubs[champs[0]].name} won both tournaments and are season champions.`);
    const S = id => ({ id, pos: pos(id) });
    const K = newKO(L, `fin${t}`, t, label, 'mls', {}, [], { name: 'Final', ties: [better(S(champs[0]), S(champs[1]))], day }, [2], 'one');
    K.title = 'Season champions';
  } else if (tier.apcl.final === 'three') {
    // Uruguay: the two tournament winners meet once; the winner plays the top club in the overall table over two legs.
    const top = ann[0].id, others = [...new Set(wins.filter(id => id !== top))];
    if (!others.length) return direct(top, `Not played: ${L.clubs[top].name} won both tournaments and the overall table.`);
    const S = id => ({ id, pos: pos(id) });
    let K;
    if (others.length === 1) K = newKO(L, `fin${t}`, t, label, 'mls', {}, [], { name: 'Final', ties: [[S(top), S(others[0])]], day }, [2], 'one');
    else {
      const seeds = [{ id: top, pos: 0 }, ...others.map(S).sort((a, b) => a.pos - b.pos)];
      K = newKO(L, `fin${t}`, t, label, 'mls', {}, seeds, { name: 'Semi-final', ties: [[seeds[1], seeds[2]]], day }, [1, 2], 'step3');
      K.names = ['Semi-final', 'Final'];
    }
    K.title = title;
  }
}

function makePhasePlayoff(L, tier, t, i, d) {
  const po = tier.apcl.po, rows = liteTable(L, d);
  const seeds = rows.slice(0, po.n).map((r, k) => ({ id: r.id, pos: k + 1 }));
  const S = k => seeds[k - 1];
  if (po.format === 'quads') {
    // Two groups of four (1st, 4th, 5th, 8th and 2nd, 3rd, 6th, 7th), home and away; the group winners meet in a two-legged final.
    const day = d.fx[d.fx.length - 1][D] + 4;
    const groups = [[1, 4, 5, 8], [2, 3, 6, 7]].map(g => g.map(S));
    const K = { key: `ap${t}-${i}`, t, label: `${tier.name}, ${tier.apcl.phases[i].name} play-offs`, kind: 'apcl', phase: i, tpl: 'quads', rule: {}, seeds, groups,
      gfx: [], rounds: [], r: 0, leg: 0, done: false, log: [], legsByRound: [2], winners: [], losers: [] };
    groups.forEach(g => doubleRR(g.map(x => x.id)).forEach((round, r) => round.forEach(([h, a]) => K.gfx.push([day + r * 4, h, a, -1, -1]))));
    K.gfx.sort((p, q) => p[D] - q[D]);
    L.ko.push(K); L.made[K.key] = true;
    return;
  }
  const day0 = d.fx[d.fx.length - 1][D] + 4, label0 = `${tier.name}, ${tier.apcl.phases[i].name} play-offs`;
  if (po.n === 6) {
    // 3rd v 6th and 4th v 5th; the winners meet the top two in the semi-finals.
    const K = newKO(L, `ap${t}-${i}`, t, label0, 'apcl', {}, seeds, { name: 'Quarter-finals', ties: [[S(3), S(6)], [S(4), S(5)]], day: day0 }, po.legs, 'qf6');
    K.phase = i; K.names = ['Quarter-finals', 'Semi-finals', 'Final'];
    if (po.ruleByRound) K.ruleByRound = po.ruleByRound;
    return;
  }
  if (po.n === 4) {
    const K = newKO(L, `ap${t}-${i}`, t, label0, 'apcl', {}, seeds, { name: 'Semi-finals', ties: [[S(1), S(4)], [S(2), S(3)]], day: day0 }, po.legs, 'tree');
    K.phase = i;
    if (po.leaderFinal) K.leaderFinal = true;
    if (po.ruleByRound) K.ruleByRound = po.ruleByRound;
    return;
  }
  const bracket = po.n === 16 ? [[1, 16], [8, 9], [4, 13], [5, 12], [2, 15], [7, 10], [3, 14], [6, 11]] : [[1, 8], [4, 5], [2, 7], [3, 6]];
  const day = d.fx[d.fx.length - 1][D] + 4;
  const K = newKO(L, `ap${t}-${i}`, t, `${tier.name}, ${tier.apcl.phases[i].name} play-offs`, 'apcl', {}, seeds,
    { name: po.n === 16 ? 'Round of 16' : 'Quarter-finals', ties: bracket.map(([a, b]) => [S(a), S(b)]), day }, po.legs, 'tree');
  K.phase = i;
  if (po.ruleByRound) K.ruleByRound = po.ruleByRound;
  if (po.neutralFrom !== undefined) K.neutralFrom = po.neutralFrom;
}

function postComplete(L, C) {
  if (C.mls) return !!L.made.mls;
  return C.tiers.every((tier, t) => (!tier.po || L.made[`po${t}`]) && (!tier.playout || L.made[`out${t}`]) && (!tier.pyramid || L.made[`pyr${t}`]) &&
    (!relPairs(tier).length || L.made[`rel${t}`]));
}

// The 16 play-off clubs: the five division winners and the next eleven in the overall table, seeded by points.
export function mlsQualifiers(L) {
  const all = overallRows(L), leaders = L.divs.filter(d => d.t === 0).map(d => seriesRows(L, d)[0].id);
  const ids = [...leaders];
  for (const r of all) { if (ids.length >= 16) break; if (!ids.includes(r.id)) ids.push(r.id); }
  const order = all.map(r => r.id).filter(id => ids.includes(id));
  return { ids: order, leaders };
}

export function overallDiv(L) {
  const st = Object.assign({}, ...L.divs.map(d => d.st));
  const div = { t: 0, g: -1, name: `${CFG[L.code].tiers[0].name}, all clubs`, clubs: L.divs.flatMap(d => d.clubs), st, fx: L.divs.flatMap(d => d.fx), split: null };
  return div;
}

function overallRows(L) {
  const div = overallDiv(L);
  const C = CFG[L.code];
  const rows = div.clubs.map(id => { const s = div.st[id]; return { id, p: s[0], w: s[1], d: s[2], l: s[3], f: s[4], a: s[5], gd: s[4] - s[5], pts: s[6] }; });
  rows.sort((x, y) => y.pts - x.pts || y.w - x.w || y.gd - x.gd || y.f - x.f || x.id - y.id);
  void C;
  return rows;
}

function makeMLS(L, day) {
  L.made.mls = true;
  const q = mlsQualifiers(L), all = overallRows(L);
  const seeds = q.ids.map((id, i) => ({ id, pos: i + 1, pts: (all.find(r => r.id === id) || {}).pts }));
  const S = i => seeds[i - 1];
  // Fixed bracket: 1 v 16, 8 v 9, 4 v 13, 5 v 12, 2 v 15, 7 v 10, 3 v 14, 6 v 11.
  const pairs = [[1, 16], [8, 9], [4, 13], [5, 12], [2, 15], [7, 10], [3, 14], [6, 11]].map(([a, b]) => [S(a), S(b)]);
  newKO(L, 'mls', 0, 'Cup play-offs', 'mls', {}, seeds, { name: 'Round of 16', ties: pairs, day }, [2, 2, 1, 1], 'tree');
}

function roundRule(K) { return (K.ruleByRound && K.ruleByRound[K.r]) || K.rule || {}; }

function stepKO(world, L, K, day) {
  if (K.done) return false;
  let prog = false;
  if (K.wait) { if (!tryRelFinal(L, K)) return false; prog = true; }
  if (K.tpl === 'quads' && !K.gdone) {
    for (const f of K.gfx) {
      if (f[HG] >= 0 || f[D] > day) continue;
      if (liteHooks.held && liteHooks.held(L, f[H], f[A], f[D])) continue;
      const r = sim(world, L, f[H], f[A], false, null);
      f[HG] = r.hg; f[AG] = r.ag; prog = true;
    }
    if (!K.gfx.every(f => f[HG] >= 0)) return prog;
    K.gdone = true;
    const tabs = K.groups.map((g, gi) => {
      const rows = g.map(x => ({ ...x, pts: 0, gd: 0, gf: 0 }));
      const row = id => rows.find(r => r.id === id);
      for (const f of K.gfx) {
        const h = row(f[H]), a = row(f[A]);
        if (!h || !a) continue;
        h.gf += f[HG]; a.gf += f[AG]; h.gd += f[HG] - f[AG]; a.gd += f[AG] - f[HG];
        if (f[HG] > f[AG]) h.pts += 3; else if (f[HG] < f[AG]) a.pts += 3; else { h.pts++; a.pts++; }
      }
      rows.sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || x.pos - y.pos);
      K.log.push(`Group ${'AB'[gi]}: ${rows.map(r => `${L.clubs[r.id].name} ${r.pts}`).join(', ')} points.`);
      return rows;
    });
    const last = K.gfx[K.gfx.length - 1][D];
    pushRound(K, 'Final', [better(tabs[0][0], tabs[1][0])], last + 4);
    prog = true;
  }
  let R = K.rounds[K.r];
  while (!K.done && !K.wait && R && R.days[K.leg] !== undefined && R.days[K.leg] <= day) {
    if (liteHooks.held && R.ties.some(t => liteHooks.held(L, t.h, t.a, R.days[K.leg]))) break;
    const rule = roundRule(K);
    for (const t of R.ties) {
      const lg = tieLeg(t, K.leg, rule);
      if (!lg) continue;
      applyLeg(t, K.leg, rule, lg, sim(world, L, lg.host, lg.away, lg.neutral, lg.ko));
    }
    K.leg++;
    prog = true;
    if (K.leg < R.days.length && !R.ties.every(t => t.winner)) continue;
    K.leg = 0;
    R.ties.forEach(t => K.log.push(`${R.name}: ${tieText(id => L.clubs[id].name, t)}`));
    nextKORound(L, K, R);
    R = K.rounds[K.r];
  }
  return prog;
}

function nextKORound(L, K, R) {
  const ws = R.ties.map(t => ({ id: t.winner, pos: t.winner === t.h ? t.hp : t.ap, conf: t.hc }));
  const day = R.days[R.days.length - 1] + 4;
  const done = (winners, losers = []) => { K.r++; K.done = true; K.winners = winners; K.losers.push(...losers); };
  const champ = () => {
    if (K.leaderFinal && !K.lfDone) {
      // Costa Rica: the table leader meets the play-off winner over two legs, unless the leader won the play-offs too.
      K.lfDone = true;
      if (ws[0].id !== K.seeds[0].id) return next('Grand final', [[ws[0], K.seeds[0]]]);
    }
    if (K.relFinal && !K.relDone) { K.pending = ws[0]; K.r++; K.wait = true; tryRelFinal(L, K); return; }
    done([ws[0].id], [R.ties[0].loser]);
  };
  const next = (name, pairs) => { K.r++; pushRound(K, name, pairs, day); };
  const final = R.ties.length === 1;
  switch (K.tpl) {
    case 'one': done(ws.map(w => w.id), R.ties.map(t => t.loser)); return;
    case 'sf4': case 'step3':
      if (K.tpl === 'step3' && K.rounds.length === 1) return next(K.names ? K.names[1] : K.kind === 'pyr' ? 'Final' : 'Semi-final', [better(K.seeds[0], ws[0])]);
      if (K.tpl === 'sf4' && K.rounds.length === 1) return next(K.names && K.names[1] ? K.names[1] : 'Final', [better(ws[0], ws[1])]);
      return champ();
    case 'step4':
      if (K.rounds.length === 1) return next('Semi-final', [better(ws[0], ws[1])]);
      if (K.rounds.length === 2) { next('Final', [better(K.seeds[0], ws[0])]); if (K.neutralFinal) K.rounds[K.rounds.length - 1].ties.forEach(x => { x.neutral = true; }); return; }
      return champ();
    case 'qf6':
      if (K.rounds.length === 1) {
        const [w1, w2] = ws.slice().sort((a, b) => a.pos - b.pos);
        return next(K.names ? K.names[1] : 'Semi-finals', [[K.seeds[0], w2], [K.seeds[1], w1]]);
      }
      if (K.rounds.length === 2) return next(K.names ? K.names[2] : 'Final', [better(ws[0], ws[1])]);
      return champ();
    case 'cross8': {
      const neut = () => { if (K.neutral) K.rounds[K.rounds.length - 1].ties.forEach(x => { x.neutral = true; }); };
      if (K.rounds.length === 1) { next(K.one ? 'Semi-finals' : 'Finals', [better(ws[0], ws[1]), better(ws[2], ws[3])]); return neut(); }
      if (K.one && K.rounds.length === 2) { next('Final', [better(ws[0], ws[1])]); return neut(); }
      return K.one ? champ() : done(ws.map(w => w.id));
    }
    case 'quads': return champ();
    case 'tree':
      if (!final) { const pairs = []; for (let i = 0; i < ws.length; i += 2) pairs.push(better(ws[i], ws[i + 1])); return next(K.names && K.names[K.rounds.length] ? K.names[K.rounds.length] : roundNames(Math.log2(ws.length))[0], pairs); }
      return champ();
  }
}

function tryRelFinal(L, K) {
  const up = K.t - 1;
  if (L.tdone[up] === null) { K.wait = true; return false; }
  const rows = tableOf(L, up);
  const u = { id: rows[K.relFinal.upperPos - 1].id, pos: 0, upper: true };
  K.wait = false; K.relDone = true;
  K.r = K.rounds.length;
  K.legsByRound[K.rounds.length] = K.relFinal.legs;
  const last = K.rounds[K.rounds.length - 1];
  const day = Math.max(last.days[last.days.length - 1], L.tdone[up]) + 4;
  pushRound(K, 'Play-off final', [[u, K.pending]], day);
  K.tpl = 'one';
  return true;
}

// ---------- Cups ----------

function feederClubs(L) { const n = CFG[L.code].tiers.length; return Object.values(L.clubs).filter(c => c.t === n); }

function makeCup(L, C, cu, cal, y) {
  // exclude: towns whose clubs do not enter (the US cup leaves out the Canadian clubs of the shared league).
  const entrants = Object.values(L.clubs).filter(c => !(cu.exclude || []).includes(c.town) && !c.pa).sort((a, b) => a.t - b.t || b.str - a.str).map(c => c.id);
  const N = entrants.length;
  let P = 1; while (P * 2 <= N) P *= 2;
  const main = Math.log2(P);
  const names = roundNames(main);
  const rounds = [];
  const final = onOrAfter(dn(cal.endYear, cu.final), 6);
  const first = cal.start + 28;
  const total = main + (N > P ? 1 : 0);
  const gap = (final - 21 - first) / Math.max(1, total - 1);
  const wed = d => onOrAfter(Math.round(d), 3);
  if (N > P) rounds.push({ name: 'Preliminary round', days: [wed(first)], ties: [], drawn: false, enter: entrants.slice(N - 2 * (N - P)) });
  names.forEach((name, i) => {
    const idx = rounds.length;
    const day = name === 'Final' ? final : wed(first + gap * idx);
    const two = name === 'Semi-finals' && cu.twoLegSemis;
    rounds.push({ name, days: two ? [day, day + 21] : [day], ties: [], drawn: false, enter: idx === 0 && N <= P ? entrants : (idx === 1 && N > P ? entrants.slice(0, N - 2 * (N - P)) : []) });
  });
  const cup = { name: cu.name, lowerHosts: !!cu.lowerHosts, rounds, r: 0, leg: 0, done: false, winner: null, runnerUp: null, log: [], prev: [] };
  drawCup(L, cup);
  return cup;
}

function drawCup(L, cup) {
  const R = cup.rounds[cup.r];
  const pool = shuffle([...cup.prev, ...R.enter]);
  const final = R.name === 'Final';
  const legs = R.days.length;
  for (let i = 0; i + 1 < pool.length; i += 2) {
    let h = pool[i], a = pool[i + 1];
    if (cup.lowerHosts && L.clubs[a].t > L.clubs[h].t) [h, a] = [a, h];
    R.ties.push({ h, a, hp: 1, ap: 2, legs, neutral: final, winner: null });
  }
  R.drawn = true;
}

function stepCup(world, L, cup, day) {
  if (cup.done) return false;
  let prog = false;
  let R = cup.rounds[cup.r];
  while (!cup.done && R.days[cup.leg] <= day) {
    if (liteHooks.held && R.ties.some(t => liteHooks.held(L, t.h, t.a, R.days[cup.leg]))) break;
    for (const t of R.ties) {
      const lg = tieLeg(t, cup.leg, {});
      if (lg) applyLeg(t, cup.leg, {}, lg, sim(world, L, lg.host, lg.away, lg.neutral, lg.ko));
    }
    cup.leg++;
    prog = true;
    if (cup.leg < R.days.length) continue;
    cup.leg = 0;
    cup.prev = R.ties.map(t => t.winner);
    if (R.name === 'Final') {
      const t = R.ties[0];
      cup.winner = t.winner; cup.runnerUp = t.loser; cup.done = true;
      cup.log.push(`Final: ${tieText(id => L.clubs[id].name, t)}`);
      L.clubs[t.winner].hon[1]++;
      break;
    }
    cup.r++;
    R = cup.rounds[cup.r];
    drawCup(L, cup);
  }
  return prog;
}

// ---------- End of season ----------

function finishSeason(world, L) {
  const C = CFG[L.code], n = C.tiers.length;
  ensureBTeams(world, L, C);
  L.over = true;
  const next = {};
  const notes = {};
  const review = { label: L.label, divisions: [], ko: L.ko.map(K => ({ label: K.label, log: K.log.slice() })), cup: null };
  const tables = [];
  C.tiers.forEach((tier, t) => {
    if (tier.apcl) { const d = annualDiv(L, t); tables.push({ d, rows: liteTable(L, d) }); }
    // North American league: one table of all its clubs (division standings only decide the division winners).
    else if (C.mls) { const d = { ...overallDiv(L), name: tier.name }; tables.push({ d, rows: liteTable(L, d) }); }
    else L.divs.filter(d => d.t === t).forEach(d => tables.push({ d, rows: liteTable(L, d) }));
  });
  // Short-tournament relegation: last in the overall table and last on average (the next-worst overall if the same club).
  const apclDown = {};
  C.tiers.forEach((tier, t) => {
    if (!tier.apcl || !tier.apcl.rel) return;
    const ann = tables.find(x => x.d.t === t).rows, avg = averages(L, t), rel = tier.apcl.rel;
    if (rel.mode === 'average') { avg.slice(-rel.n).forEach(x => { apclDown[x.id] = 'Relegated (lowest points average)'; }); return; }
    if (rel.mode === 'table') { ann.slice(-rel.n).forEach(x => { apclDown[x.id] = 'Relegated (bottom of the overall table)'; }); return; }
    const a = ann[ann.length - 1].id, b = avg[avg.length - 1].id;
    apclDown[a] = 'Relegated (bottom of the overall table)';
    apclDown[b === a ? ann[ann.length - 2].id : b] = b === a ? 'Relegated (next from bottom of the overall table)' : 'Relegated (lowest points average)';
  });
  for (const { d, rows } of tables) {
    const tier = C.tiers[d.t];
    rows.forEach(r => { next[r.id] = d.t; });
    if (!tier.closed) {
      if (d.t > 0 && tier.up) rows.slice(0, tier.up).forEach(r => { next[r.id] = d.t - 1; notes[r.id] = r.pos === 1 ? 'Champions, promoted' : 'Promoted'; });
      if (tier.down) rows.slice(rows.length - tier.down).forEach(r => { next[r.id] = d.t + 1; notes[r.id] = 'Relegated'; });
    }
    if (rows[0] && !notes[rows[0].id]) notes[rows[0].id] = L.ko.some(K => K.kind === 'mls' && K.t === d.t) && !C.mls ? 'Top of the table' : d.annual ? (tier.apcl.annualTitle ? 'League champions (overall table)' : 'Top of the overall table') : C.mls ? 'Best regular-season record' : 'Champions';
  }
  for (const [id, note] of Object.entries(apclDown)) { next[id] = L.clubs[id].t + 1; notes[id] = note; }
  for (const [key, id] of Object.entries(L.phaseWin || {})) {
    const [t, i] = key.split('-').map(Number), ap = C.tiers[t].apcl;
    notes[id] = (notes[id] ? notes[id] + '; ' : '') + `${ap.phases[i].name} winners`;
    if (ap.po.leaderTitle) L.clubs[id].hon[0]++;
  }
  if (C.mls) {
    const all = tables.flatMap(x => x.rows).sort((a, b) => b.pts - a.pts || b.w - a.w || b.gd - a.gd);
    tables.forEach(x => x.rows.forEach(r => { if (notes[r.id] === 'Best regular-season record') delete notes[r.id]; }));
    notes[all[0].id] = 'Best regular-season record';
    for (const d of L.divs.filter(x => x.t === 0)) {
      const id = seriesRows(L, d)[0].id, w = `${d.name.split(', ').pop()} winners`;
      notes[id] = notes[id] ? `${notes[id]}; ${w}` : w;
    }
  }
  for (const K of L.ko) {
    if (K.kind === 'po') K.winners.forEach(id => {
      if (L.clubs[id].t < K.t) return; // an upper club kept its place
      next[id] = K.t - 1; notes[id] = 'Play-off winners, promoted';
    });
    if (K.kind === 'po' && K.relDone) {
      const t = K.rounds[K.rounds.length - 1].ties[0];
      if (t.winner !== t.h) { next[t.h] = K.t; notes[t.h] = 'Relegated through the play-off'; }
      else { next[t.a] = K.t; delete notes[t.a]; }
    }
    if (K.kind === 'po' && K.seeds && K.seeds[0] && K.seeds[0].upper && K.done) {
      const up = K.seeds[0].id;
      if (K.winners[0] !== up) { next[up] = K.t; notes[up] = 'Relegated through the play-offs'; }
    }
    if (K.kind === 'rel') for (const t of K.rounds[0].ties) {
      if (t.winner === t.a) { next[t.a] = K.t - 1; notes[t.a] = 'Promoted through the play-off'; next[t.h] = K.t; notes[t.h] = 'Relegated through the play-off'; }
    }
    if (K.kind === 'out') K.losers.forEach(id => { next[id] = K.t + 1; notes[id] = 'Relegated'; });
    if (K.kind === 'pyr') {
      const t = K.rounds[K.rounds.length - 1].ties[0];
      if (t.winner !== t.h) { next[t.h] = n; notes[t.h] = 'Relegated through the pyramid play-off'; next[t.winner] = K.t; notes[t.winner] = 'Promoted through the pyramid play-off'; }
    }
    if (K.kind === 'apcl') { const w = K.winners[0]; notes[w] = (notes[w] ? notes[w] + '; ' : '') + `${C.tiers[K.t].apcl.phases[K.phase].name} champions`; L.clubs[w].hon[0]++; }
    if (K.kind === 'mls') { notes[K.winners[0]] = (notes[K.winners[0]] ? notes[K.winners[0]] + '; ' : '') + (K.title || 'Cup winners'); L.clubs[K.winners[0]].hon[0]++; }
  }
  bTeamRules(L, C, next, notes, tables);
  // History lines.
  for (const { d, rows } of tables) rows.forEach(r => L.clubs[r.id].hist.push({ s: L.label, t: d.t, div: d.name, pos: r.pos, n: rows.length, pts: r.pts, note: notes[r.id] || '' }));
  for (const { d, rows } of tables) {
    review.divisions.push({ name: d.name, t: d.t, champion: rows[0].id,
      promoted: rows.filter(r => next[r.id] < d.t).map(r => r.id), relegated: rows.filter(r => next[r.id] > d.t).map(r => r.id) });
    if (d.t === 0 && !C.mls && d.g === 0 && (!d.annual || C.tiers[0].apcl.annualTitle) && !L.ko.some(K => K.kind === 'mls' && K.t === 0)) L.clubs[rows[0].id].hon[0]++;
  }
  // Keep each club's points and games for the average table.
  for (const { d, rows } of tables) if (d.annual) rows.forEach(r => { const c = L.clubs[r.id]; c.pp = [...(c.pp || []), [r.pts, r.p]].slice(-3); });
  const cup = L.cups[0];
  if (cup) review.cup = { name: cup.name, winner: cup.winner, runnerUp: cup.runnerUp, final: cup.log[cup.log.length - 1] || '' };
  const lastPhase = L.ko.filter(K => K.kind === 'apcl' && K.t === 0).pop();
  const fin = L.ko.find(K => K.kind === 'mls' && K.t === 0);
  const champ = fin ? fin.winners[0] : C.tiers[0].apcl && !C.tiers[0].apcl.annualTitle ? (lastPhase ? lastPhase.winners[0] : L.phaseWin[`0-${C.tiers[0].apcl.phases.length - 1}`]) : tables[0].rows[0].id;
  // Each split-season tournament's final: [winner, runner-up] (for continental places).
  const finals = L.ko.filter(K => K.kind === 'apcl' && K.t === 0).map(K => {
    const last = K.rounds && K.rounds[K.rounds.length - 1], t = last && last.ties && last.ties[0];
    return [K.winners[0], t ? (t.winner === K.winners[0] ? (t.winner === t.h ? t.a : t.h) : t.winner) : null];
  });
  L.history.push({ s: L.label, champ, cup: cup ? cup.winner : null, ...(finals.length ? { finals } : {}) });
  L.review = review;

  // Feeder clubs fill the places left at the lowest level.
  const fill = () => {
    for (let t = 0; t < n; t++) {
      const cap = tierCount(C.tiers[t]);
      const ids = Object.keys(L.clubs).map(Number).filter(id => (next[id] ?? L.clubs[id].t) === t);
      if (ids.length > cap) ids.sort((a, b) => L.clubs[a].str - L.clubs[b].str).slice(0, ids.length - cap).forEach(id => { next[id] = t + 1; });
      if (ids.length < cap) {
        const below = Object.keys(L.clubs).map(Number).filter(id => (next[id] ?? L.clubs[id].t) === t + 1)
          .sort((a, b) => (L.clubs[b].str + normal() * 2) - (L.clubs[a].str + normal() * 2));
        below.slice(0, cap - ids.length).forEach(id => { next[id] = t; if (t === n - 1) notes[id] = 'Promoted from the feeder leagues'; });
      }
    }
  };
  fill();
  const before = {};
  for (const c of Object.values(L.clubs)) {
    const was = c.t;
    before[c.id] = was;
    c.t = next[c.id] ?? c.t;
    const tier = C.tiers[c.t];
    const target = tier ? tier.quality + tier.spread * (c.size - 50) / 50 : C.feeder.quality + (c.size - 50) / 25;
    // A club with a real squad is as strong as its players; only the regional leagues are still a formula.
    if (C.roster) rosterSummer(C, c);
    if (hooks.track && world.wp && hooks.track.isTracked(world, c.id)) { /* set by its squad */ }
    else if (C.roster) { c.str = c.str * 0.45 + rosterStrength(C, c) * 0.55 + normal() * 1.2; }
    else c.str = c.str * 0.74 + target * 0.26 + normal() * 1.3 + (c.t < was ? 0.6 : c.t > was ? -0.4 : 0);
    if (c.t === n && was < n) c.hist.push({ s: L.label, t: n, div: 'Feeder leagues', pos: 0, n: 0, pts: 0, note: 'Dropped to the feeder leagues' });
    if (was === n && c.t < n) c.hist.push({ s: L.label, t: n, div: 'Feeder leagues', pos: 0, n: 0, pts: 0, note: 'Promoted from the feeder leagues' });
    if (!C.tiers[c.t] || !C.tiers[c.t].closed) c.gset = false;
  }
  if (L.history.length > 60) L.history.shift();
  if (hooks.track && world.wp) hooks.track.trackSeason(world, L, before);
  if (liteHooks.seasonEnd) liteHooks.seasonEnd(world, L);
  newSeason(world, L, L.season + 1);
}

// ---------- Salary-capped leagues ----------
// Every club works to the same salary budget, so squads are close in strength. The differences come from
// the players allowed outside the budget: up to three Designated Players and up to three U22 Initiative players.
function rosterInit(C, c) {
  const big = (c.size - 50) / 50;
  c.dp = Array.from({ length: Math.max(0, Math.min(C.roster.dpMax, Math.round(1.6 + big * 1.6 + normal() * 0.7))) }, () => +(normal() * 0.5).toFixed(2));
  c.u22 = Math.max(0, Math.min(C.roster.u22Max, Math.round(1.5 + normal() * 1)));
}
function rosterSummer(C, c) {
  // Designated Player contracts end or are sold; ambitious owners replace them.
  c.dp = c.dp.filter(() => rand() > 0.28);
  const want = Math.max(0, Math.min(C.roster.dpMax, Math.round(1.6 + (c.size - 50) / 50 * 1.6 + normal() * 0.7)));
  while (c.dp.length < want) c.dp.push(+(normal() * 0.5).toFixed(2));
  c.u22 = Math.max(0, Math.min(C.roster.u22Max, c.u22 + Math.round(normal() * 0.8)));
}
function rosterStrength(C, c) {
  const tier = C.tiers[0];
  return tier.quality - 2.6 + c.dp.reduce((s, q) => s + 1 + q, 0) * 0.95 + c.u22 * 0.3;
}
export function salaryBudget(C, y) {
  const r = C.roster;
  if (r.budget[y]) return r.budget[y];
  const last = Math.max(...Object.keys(r.budget).map(Number));
  return Math.round(r.budget[last] * Math.pow(1 + r.growth, y - last) / 1000) * 1000;
}

// ---------- Lookups for the screens ----------

export function liteCountry(world, code) { return world.lite && world.lite.c[code]; }
export function liteName(L, id) { return L.clubs[id] ? L.clubs[id].name : 'Unknown'; }
export function liteDivisions(L) { return L.divs; }
export function liteKOText(L, t) { return tieText(id => liteName(L, id), t); }

// A short description of a division's rules.
export function liteRules(L, div) {
  const C = CFG[L.code], tier = C.tiers[div.t], parts = [];
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  if (C.mls) {
    parts.push('One table of all 30 clubs, played from July to May with a winter break from mid-December to early February and pauses for the international windows');
    parts.push('the clubs are in five divisions of six by region. 34 games: the Division Series, home and away against the five division rivals (one matchday a month from July to November, then the last five matchdays), and every other club once, hosting three clubs from each other division and visiting the other three, with hosting swapped each season');
    parts.push('division standings count only the ten Division Series games, and the five division winners reach the play-offs whatever their place in the overall table; the next eleven in the overall table join them');
    parts.push('the 16 are seeded by the overall table in a fixed bracket (1 against 16, 8 against 9, and so on): the first round and quarter-finals over two legs on aggregate, with no away goals (the higher seed at home in the second leg; the league has yet to decide between extra time and straight penalties, and the game uses extra time and penalties), then one-off semi-finals and final at the higher seed');
    parts.push('there is no promotion or relegation');
    return `<p>${parts.join('; ')}. Clubs level on points are split by wins, then goal difference, then goals scored.</p>`;
  }
  if (tier.apcl) {
    const ap = tier.apcl, po = ap.po;
    parts.push(`two separate tournaments each season, the ${ap.phases.map(p => p.name).join(' and the ')}, each with its own table and champion: ${ap.split === 'mirror2' ? 'every club plays every other home and away in each' : ap.split === 'mirror' ? 'every club plays every other once in each, venues swapped in the second' : 'every club plays every other once over the year, split between the two, plus a rivals\' round'}`);
    parts.push(po.n === 0 ? 'the club top of each tournament\'s table wins it' : `the top ${po.n} of each tournament reach a knockout: ${po.desc}`);
    if (ap.finalDesc) parts.push(ap.finalDesc);
    if (ap.annualTitle) parts.push('the club with most points over both regular phases (the overall table) is also crowned league champion');
    if (ap.rel && ap.rel.mode === 'average') parts.push(`the ${ap.rel.n} clubs with the lowest points average over ${ap.rel.years} seasons go down`);
    else if (ap.rel && ap.rel.mode === 'table') parts.push(`the bottom ${ap.rel.n} in the overall table go down`);
    else if (ap.rel) parts.push(`two clubs go down: the bottom club in the overall table and the club with the lowest points average over ${ap.rel.years} seasons (if they are the same club, the next-worst in the overall table)`);
    else if (tier.closed) parts.push('there is no promotion or relegation');
  }
  if (tier.split) {
    const sp = tier.split, games = (tier.size - 1) * (tier.rr || 2);
    parts.push(`after ${games} games the league splits into ${sp.groups.map(([a, b], i) => `${sp.names[i]} (${ord(a)} to ${ord(b)}, ${sp.rr[i] === 2 ? 'home and away' : 'playing each other once'})`).join(', ')}${sp.halve ? ', with points halved' : ', keeping their points'}; no club can move out of its group`);
  }
  if (div.t === 0 && !tier.apcl) parts.push(tier.po && tier.po.champion ? 'the club top after the regular season are the premiers' : 'the champions win the title');
  if (div.t > 0 && tier.up) parts.push(`${tier.up === 1 ? (tier.groups ? 'each group winner is' : 'the champions are') : `the top ${tier.up} are`} promoted`);
  if (tier.po) {
    const po = tier.po;
    if (po.template === 'cross8') parts.push(po.one ? '2nd to 5th in each group play off across the groups, one-off ties at neutral grounds, for one more place' : '2nd to 5th in each group play off across the groups for two more places, two legs a round, the better-placed club going through if level after extra time');
    else if (po.template === 'national8') parts.push('the runners-up and best third-placed clubs play a national play-off for one more place, two legs a round, the better-placed club going through if level');
    else {
      const join = tier.relWith && tier.relWith.source === 'joinPo';
      if (po.desc) parts.push(po.desc);
      else if (po.template === 'step4') parts.push(`${ord(po.seeds[1])} to ${ord(po.seeds[4])} play one-off quarter-finals and a two-legged semi-final; the winner meets ${ord(po.seeds[0])} in a one-off final at a neutral ground for one more place`);
      else parts.push(`${po.seeds.map(ord).join(', ')}${join ? ` and the ${ord(tier.relWith.upperPos)}-placed club from ${C.tiers[div.t - 1].name}` : ''} play off for ${join ? 'a place in ' + C.tiers[div.t - 1].name : 'one more place'}${po.seedWins ? ', the better-placed club going through if level' : ''}${po.directGap ? ` (not played if 3rd is ${po.directGap} or more points clear of 4th)` : ''}`);
      if (po.relFinal) parts.push(`the play-off winners then meet the ${ord(po.relFinal.upperPos)}-placed club from ${C.tiers[div.t - 1].name} over two legs`);
      if (tier.relWith && tier.relWith.source === 'po') parts.push(`the play-off winners then meet the ${ord(tier.relWith.upperPos)}-placed club from ${C.tiers[div.t - 1].name} over two legs`);
    }
  }
  if (relPairs(tier).length) parts.push(`${relPairs(tier).map(([u, l]) => `${ord(l)} plays ${ord(u)} in ${C.tiers[div.t - 1].name}`).join(' and ')}, over two legs, for a place in ${C.tiers[div.t - 1].name}`);
  const low = C.tiers[div.t + 1];
  if (low && low.po && low.po.relFinal) parts.push(`${ord(low.po.relFinal.upperPos)} faces the ${low.name} play-off winners`);
  if (low && low.relWith && low.relWith.source === 'po') parts.push(`${ord(low.relWith.upperPos)} faces the ${low.name} play-off winners`);
  if (relPairs(low).length) parts.push(`${relPairs(low).map(([u, l]) => `${ord(u)} plays ${ord(l)} in ${low.name}`).join(' and ')} over two legs to stay up`);
  if (low && low.relWith && low.relWith.source === 'joinPo') parts.push(`${ord(low.relWith.upperPos)} joins the ${low.name} play-offs`);
  if (tier.playout) parts.push(`${tier.playout.pairs.map(([p, q]) => `${ord(p)} plays ${ord(q)}`).join(' and ')} in two-legged play-outs, the loser relegated (the higher club survives a level tie${tier.playout.gap ? `; if the gap is more than ${tier.playout.gap} points the lower club goes straight down` : ''})`);
  if (tier.pyramid) parts.push('the bottom club plays the winner of the feeder leagues\' play-off');
  if (tier.down) parts.push(`the bottom ${tier.down}${tier.groups ? ' in each group' : ''} are relegated${div.t === C.tiers.length - 1 ? ' to the feeder leagues' : ''}`);
  const tb = C.tiebreak === 'h2h' ? 'Clubs level on points are split by their head-to-head record, then goal difference.' : 'Clubs level on points are split by goal difference, then goals scored.';
  const s = parts.join('; ');
  return `<p>${s.charAt(0).toUpperCase() + s.slice(1)}. ${tb}</p>`;
}
