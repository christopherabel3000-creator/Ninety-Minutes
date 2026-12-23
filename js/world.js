import { rescale, rescaleTier } from './scale.js';
import { applyStrength, OLD_QUALITY } from './data/strength.js';
import { backfillTraining } from './homegrown.js';
import { backfillDual } from './dual.js';
import { seedRng, rngState, rand, normal, shuffle, pick } from './rng.js';
import { ENGLAND, TOWNS, BLOCKED_NAMES } from './data/england.js';
import { allocate, dist } from './geo.js';
import { buildSquad, GK_ATTRS, roleScore, clubStrength } from './players.js';
import { randomFormation } from './tactics.js';
import { setupMarket } from './transfers.js';
import { exactTargets } from './board.js';
import { setupManagers, setAllObjectives } from './manager.js';
import { setupClubs } from './club.js';
import { tierStrengths } from './season.js';
import { newSeasonState } from './squad.js';
import { createLite, CFG as CFG_REF } from './lite.js';
import { trackAll, startStore } from './track.js';
import { createCont } from './continental.js';
import { createIntl } from './national.js';
import { COUNTRIES } from './data/countries.js';
const COUNTRY_CODES = COUNTRIES.map(c => c.code);

export const SAVE_VERSION = 16;
export const COUNTRY = ENGLAND;
// The stretched rating scale (scale.js) for England's levels and feeder leagues.
for (const t of COUNTRY.tiers) rescaleTier(t);
if (!COUNTRY._scaled) { COUNTRY.feederQuality = Math.round(rescale(COUNTRY.feederQuality) * 10) / 10; Object.defineProperty(COUNTRY, '_scaled', { value: true }); }
applyStrength('ENG', COUNTRY.tiers, COUNTRY.feederQuality, q => { COUNTRY.feederQuality = q; });

const SUFFIXES = ['Town', 'United', 'Athletic', 'Rovers', 'Wanderers', 'Albion', 'Borough', 'Rangers', 'Celtic',
  'Sporting', 'Harriers', 'Corinthians', 'Olympic', 'Victoria', 'Swifts', 'Dynamo', 'Phoenix', 'Saints', 'Park',
  'Alliance', 'Amateurs', 'Unity', 'Vale', 'Argonauts', 'Comets', 'Wednesday', 'Trinity', 'Invicta', 'Spartans'];
const PREFIXES = ['North', 'South', 'East', 'West', 'Old', 'Real', 'AFC', 'FC', 'Sporting', 'New'];

function makeName(town, used) {
  const opts = shuffle(SUFFIXES.slice());
  if (town.city) opts.unshift('City');
  for (const suf of opts) {
    const n = `${town.name} ${suf}`;
    if (!used.has(n) && !BLOCKED_NAMES.has(n.toLowerCase())) return n;
  }
  for (const pre of shuffle(PREFIXES.slice())) {
    const n = pre === 'AFC' || pre === 'FC' ? `${pre} ${town.name}` : `${pre} ${town.name} ${pick(SUFFIXES)}`;
    if (!used.has(n) && !BLOCKED_NAMES.has(n.toLowerCase())) return n;
  }
  return `${town.name} ${used.size}`;
}

export function divKey(t, s) { return `${t}-${s}`; }

export function tierClubCount(tier) { return tier.size * tier.slots.length; }

export function seasonLabel(y) { return `${y}-${String((y + 1) % 100).padStart(2, '0')}`; }

export function createWorld(seed) {
  seedRng(seed);
  const C = COUNTRY;
  const lowTier = C.tiers[C.tiers.length - 1];
  const feederSize = C.feederSize ?? C.feederPerSlot * lowTier.slots.length;
  const needed = C.tiers.reduce((s, t) => s + tierClubCount(t), 0) + feederSize;

  // Every place gets its clubs; the biggest clubs make up the modelled pyramid.
  const counts = TOWNS.map(t => t.w);

  const world = {
    version: SAVE_VERSION, seed, country: C.code, season: 2026, date: 0, phase: 'offseason',
    clubs: {}, players: {}, nextPlayerId: 1, nextClubId: 1,
    divisions: [], feeder: [], followed: null, review: null, history: [], news: [],
  };

  const used = new Set();
  const list = [];
  TOWNS.forEach((town, ti) => {
    for (let k = 0; k < counts[ti]; k++) {
      const id = world.nextClubId++;
      const name = makeName(town, used);
      used.add(name);
      // First club in a place tends to be the biggest.
      const size = Math.max(5, Math.min(100, Math.round(18 + town.w * (k === 0 ? 11 : 5) + rand() * 28)));
      const club = {
        id, name, town: town.name,
        lat: town.lat + normal() * 0.02, lon: town.lon + normal() * 0.03,
        size, rep: 0, tier: -1, slot: -1, squad: [], hist: [], str: 0, formation: randomFormation(),
      };
      world.clubs[id] = club;
      list.push(club);
    }
  });

  // Rank clubs by size (with luck) to decide their starting level.
  list.forEach(c => { c._r = c.size + normal() * 7; });
  list.sort((a, b) => b._r - a._r);
  // Clubs too small for the modelled levels or the feeder pool are not part of the world.
  list.splice(needed).forEach(c => { delete world.clubs[c.id]; });
  let idx = 0;
  const lowest = C.tiers.length - 1;
  C.tiers.forEach((tier, t) => {
    const n = tierClubCount(tier);
    let group = list.slice(idx, idx + n);
    if (t === lowest && tier.slots.length > 1) {
      // The lowest level and the feeder leagues are split by region, so every region has both.
      const rest = list.slice(idx);
      const per = tier.size + C.feederPerSlot;
      const map = allocate(rest, tier.slots, tier.slots.map(() => per), tier.slots.map(() => tier.size), tier.slots.map(() => per * 2));
      group = [];
      tier.slots.forEach((_, si) => {
        const mine = rest.filter(c => map.get(c.id) === si).sort((a, b) => b._r - a._r);
        group.push(...mine.slice(0, tier.size));
      });
      const inGroup = new Set(group.map(c => c.id));
      const others = rest.filter(c => !inGroup.has(c.id));
      list.splice(idx, list.length - idx, ...group, ...others);
    }
    idx += group.length;
    group.forEach((c, i) => {
      c.tier = t;
      const offset = tier.spread * (1 - 2 * i / Math.max(1, n - 1));
      c.rep = tier.quality + offset + normal() * 1.2;
    });
    placeTier(world, t, group);
  });
  const rest = list.slice(idx);
  rest.forEach(c => { c.tier = C.tiers.length; c.rep = C.feederQuality + normal() * 2; world.feeder.push(c.id); });
  list.forEach(c => delete c._r);

  for (const c of list) {
    const tier = C.tiers[c.tier] || C.tiers[C.tiers.length - 1];
    buildSquad(world, c, c.rep, tier.squad);
  }

  setupClubs(world);
  setupMarket(world);
  setupManagers(world);
  world.target = tierStrengths(world);
  // The world begins on 1 June, the start of the summer; the season starts on 1 July.
  world.date = dayNumber(world.season, 6, 1);
  world.startDay = dayNumber(world.season, 7, 1);
  world.nextWeek = world.date + 7;
  newSeasonState(world);
  for (const c of Object.values(world.clubs)) c.str = clubStrength(world, c);
  startStore(world);
  createLite(world);
  createCont(world);
  setAllObjectives(world);
  createIntl(world);
  world.rng = rngState();
  return world;
}

// Older saves: add the other countries (and, from next season, the cups).
export function migrate(world) {
  exactTargets(world);
  backfillDual(world);
  backfillTraining(world);
  // Players made for clubs in multi-nation leagues once took the league's code as their nationality.
  if (world.players) for (const p of Object.values(world.players)) if (p.nat === 'USL' || p.nat === 'MNP') p.nat = 'USA'; else if (p.nat === 'OPL') p.nat = 'FIJ';
  // Temporary national sides are never kept.
  if (world.clubs) for (const c of Object.values(world.clubs)) if (c.ntTemp) { for (const id of c.squad) if (world.players[id] && world.players[id].ntGuest) delete world.players[id]; delete world.clubs[c.id]; }
  if (world.version === 7) {
    seedRng(world.rng);
    world.cups = world.cups || [];
    createLite(world);
    world.rng = rngState();
    world.version = 8;
  }
  if (world.version === 8) {
    // The North American league moves to its full-season format; new countries join.
    seedRng(world.rng);
    if (world.lite) delete world.lite.c.USA;
    createLite(world);
    world.rng = rngState();
    world.version = 9;
  }
  if (world.version === 9) {
    // League sizes brought in line with the real 2026-27 (2026) seasons: these countries start afresh.
    seedRng(world.rng);
    if (world.lite) for (const c of ['GRE', 'SRB', 'ROU', 'CRO', 'BUL', 'NIR', 'WAL', 'KOR', 'IRN']) delete world.lite.c[c];
    createLite(world);
    world.rng = rngState();
    world.version = 10;
  }
  if (world.version === 10) {
    // Continental and international football begins.
    seedRng(world.rng);
    createCont(world);
    createIntl(world);
    world.rng = rngState();
    world.version = 11;
  }
  if (world.version === 11) {
    // The stretched rating scale: everyone below 70 moves down (players' attributes with them), the top stays.
    for (const p of Object.values(world.players || {})) {
      const d = Math.round(rescale(p.ovr) - p.ovr);
      if (!d || !p.a) continue;
      const gk = p.pos === 'GK';
      for (const k of Object.keys(p.a)) if (gk || !GK_ATTRS.includes(k)) p.a[k] = Math.max(1, Math.min(99, p.a[k] + d));
      p.ovr = Math.round(roleScore(p, p.pos));
      p.pot = Math.max(p.ovr, Math.round(rescale(p.pot)));
    }
    for (const c of Object.values(world.clubs || {})) { if (c.rep !== undefined) c.rep = rescale(c.rep); if (c.str !== undefined) c.str = rescale(c.str); }
    for (const L of Object.values((world.lite && world.lite.c) || {})) for (const c of Object.values(L.clubs)) c.str = rescale(c.str);
    world.version = 12;
  }
  if (world.version === 12) {
    // Leagues set to their real strength (data/strength.js): every club moves by the change in its level's target,
    // and players at clubs in full detail move with their club.
    const delta = (code, t) => {
      const o = OLD_QUALITY[code];
      if (!o) return 0;
      const isF = t >= o.tiers.length;
      const now = code === 'ENG' ? (isF ? COUNTRY.feederQuality : COUNTRY.tiers[t].quality) : (isF ? CFG_REF[code].feeder?.quality : CFG_REF[code].tiers[t].quality);
      const was = isF ? o.feeder : o.tiers[t];
      return now != null && was != null ? now - was : 0;
    };
    for (const [code, L] of Object.entries((world.lite && world.lite.c) || {})) for (const c of Object.values(L.clubs)) c.str += delta(code, c.t);
    for (const c of Object.values(world.clubs || {})) {
      const d = c.abroad ? delta(c.abroad, c.lt ?? 0) : delta('ENG', c.tier ?? 0);
      if (!d) continue;
      if (c.rep !== undefined) c.rep += d;
      for (const id of c.squad || []) {
        const p = world.players[id];
        if (!p || !p.a) continue;
        const gk = p.pos === 'GK';
        for (const k of Object.keys(p.a)) if (gk || !GK_ATTRS.includes(k)) p.a[k] = Math.max(1, Math.min(99, Math.round(p.a[k] + d)));
        p.ovr = Math.round(roleScore(p, p.pos));
        p.pot = Math.max(p.ovr, Math.round(p.pot + d));
      }
    }
    world.version = 13;
  }
  if (world.version === 13) {
    // Facilities went from out of 10 to out of 20, rebalanced to leave room to build: 1 stays 1, 5 becomes 8,
    // 10 becomes 17. Work under way (already paid for) still finishes as a full old step, two new levels.
    const map = v => Math.max(1, Math.min(20, Math.round(1 + ((v || 1) - 1) * 1.8)));
    const fix = (fac, projects) => {
      if (fac) for (const k of ['train', 'youth']) if (fac[k] !== undefined) fac[k] = map(fac[k]);
      for (const p of projects || []) if (p.kind !== 'stadium') p.step = 2;
    };
    for (const c of Object.values(world.clubs || {})) fix(c.facilities, c.projects);
    for (const L of Object.values((world.lite && world.lite.c) || {})) for (const lc of Object.values(L.clubs || {})) if (lc.keep) fix(lc.keep.fac, lc.keep.projects);
    for (const f of Object.values((world.intl && world.intl.fed) || {})) fix(f, f.projects);
    world.version = 14;
  }
  if (world.version === 14) {
    // Star players and club money put right. The yearly correction that wore the best players down is gone, so
    // youngsters' potential comes down to match (our own club's are left as they were). Computer clubs' piled-up
    // cash is trimmed once; clubs abroad, which were never paid their gate money, have their debts cleared.
    delete world.devAdj; delete world.qAdj;
    world.lv = {};
    for (const p of Object.values(world.players || {})) {
      const c = world.clubs[p.club];
      if (p.age > 25 || !c || p.club === world.followed || (p.loan && p.loan.from === world.followed)) continue;
      const lim = (c.rep || 50) + 1;
      if (p.pot > lim) p.pot = Math.max(p.ovr, Math.round(lim + (p.pot - lim) * 0.45));
    }
    for (const c of Object.values(world.clubs || {})) {
      if (!c.fin || !c.fin.income) continue;
      const inc = c.fin.income;
      if (c.id !== world.followed) c.fin.bal = Math.min(c.fin.bal, inc * 0.8);
      if (c.abroad && c.fin.bal < inc * 0.2) {
        c.fin.bal = Math.round(inc * 0.25);
        if (c.id === world.followed) world.news.unshift({ d: world.date, text: `The owners have put money into the club to make up for missing gate receipts. The balance is now healthy.` });
      }
    }
    world.version = 15;
  }
  if (world.version === 15) {
    // Every club in the world gets a real squad, matching its present strength, with contracts and money.
    seedRng(world.rng);
    for (const L of Object.values(world.lite.c)) for (const lc of Object.values(L.clubs)) if (world.clubs[lc.id]) lc.rep = undefined;
    trackAll(world);
    world.rng = rngState();
    world.version = 16;
  }
  // A save made in the middle of a match against a foreign club: take the visiting squad back out.
  for (const c of Object.values(world.clubs || {})) if (c.guest) { for (const id of c.squad) delete world.players[id]; delete world.clubs[c.id]; }
  if (world.version === SAVE_VERSION && world.lite && COUNTRY_CODES.some(c => !world.lite.c[c])) {
    // Countries added since the save was made join the world.
    seedRng(world.rng);
    createLite(world);
    world.rng = rngState();
  }
  return world.version === SAVE_VERSION;
}

// Put a tier's clubs into its divisions (geographically for regional tiers).
export function placeTier(world, t, clubs) {
  const tier = COUNTRY.tiers[t];
  if (tier.slots.length === 1) {
    clubs.forEach(c => { c.tier = t; c.slot = 0; });
    return;
  }
  const cap = tier.slots.map(() => tier.size);
  const flex = tier.flex ?? 2;
  const map = allocate(clubs, tier.slots, cap, cap.map(c => c - flex), cap.map(c => c + flex));
  clubs.forEach(c => { c.tier = t; c.slot = map.get(c.id); });
}

export function dayNumber(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
export function dateOf(day) { return new Date(day * 86400000); }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function formatDate(day, withWeekday = true) {
  const d = dateOf(day);
  const s = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return withWeekday ? `${DAYS[d.getUTCDay()]} ${s}` : s;
}
export function shortDate(day) {
  const d = dateOf(day);
  return `${DAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}

export function divisionName(t, s) {
  const tier = COUNTRY.tiers[t];
  return tier ? tier.slots[s].name : 'Feeder leagues';
}

export function levelLabel(t) {
  const tier = COUNTRY.tiers[t];
  if (!tier) return `Below level ${COUNTRY.tiers.length}`;
  return `Level ${tier.level}`;
}

export { dist };
