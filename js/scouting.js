// The scouting network: scouts with regional knowledge, assignments by region, position and age,
// and the reports they send back.
import { NATION } from './data/nations.js';
import { NAMES } from './data/names.js';
import { namesFor } from './data/names2.js';
import { rand, normal, chance, pick, randInt, shuffle } from './rng.js';
import { playerName, POSITIONS } from './players.js';
import { staffWage } from './club.js';
import { CFG } from './lite.js';
import { scoutClub } from './abroad.js';
import { dayNumber } from './world.js';

// ---------- Regions ----------

export const REGIONS = {
  BRI: 'Britain and Ireland', WEU: 'Western Europe', SEU: 'Southern Europe', NEU: 'Scandinavia and the Baltics', EEU: 'Central and Eastern Europe',
  SAM: 'South America', NAM: 'North and Central America', AFR: 'Africa', ASI: 'Asia', OCE: 'Oceania',
};
const SUB = {
  BRI: ['ENG', 'SCO', 'WAL', 'NIR', 'IRL'],
  WEU: ['FRA', 'BEL', 'NED', 'LUX', 'SUI', 'GER', 'AUT', 'LIE'],
  SEU: ['ESP', 'POR', 'ITA', 'GRE', 'CYP', 'MLT', 'AND', 'SMR', 'GIB', 'TUR', 'ISR'],
  NEU: ['DEN', 'SWE', 'NOR', 'FIN', 'ISL', 'FRO', 'EST', 'LVA', 'LTU'],
};
const CONF_REGION = { UEFA: 'EEU', CONMEBOL: 'SAM', CONCACAF: 'NAM', CAF: 'AFR', AFC: 'ASI', OFC: 'OCE' };
const SPECIAL = { USL: 'NAM', MNP: 'NAM', OPL: 'OCE' };
export function regionOf(code) {
  if (SPECIAL[code]) return SPECIAL[code];
  for (const [r, list] of Object.entries(SUB)) if (list.includes(code)) return r;
  const n = NATION[code];
  return n ? CONF_REGION[n.conf] || 'EEU' : 'BRI';
}
const countryOfClub = c => (c && c.abroad) || 'ENG';
export function playerRegion(world, p) {
  const c = p.club && world.clubs[p.club];
  return regionOf(c ? countryOfClub(c) : p.nat);
}

// ---------- Scouts ----------

export const MAX_SCOUTS = [5, 4, 3, 2, 1, 1];
export function maxScouts(club) { return MAX_SCOUTS[Math.min(club.tier, MAX_SCOUTS.length - 1)]; }

function scoutName(region) {
  const opts = { BRI: ['ENG', 'SCO', 'IRL'], WEU: ['FRA', 'GER', 'NED'], SEU: ['ESP', 'ITA', 'POR'], NEU: ['SWE', 'NOR', 'DEN'], EEU: ['POL', 'CRO', 'SRB'], SAM: ['BRA', 'ARG', 'COL'], NAM: ['MEX', 'USA'], AFR: ['NGA', 'GHA', 'SEN'], ASI: ['JPN', 'KOR', 'KSA'], OCE: ['AUS', 'NZL'] }[region];
  // Most scouts come from the region they know best.
  const n = chance(0.75) ? pick(opts) : 'ENG';
  const pool = NAMES[n] || namesFor(n);
  if (pool && pool.first && pool.first.length) return `${pick(pool.first)} ${pick(pool.last)}`;
  return `${pick(NAMES.ENG.first)} ${pick(NAMES.ENG.last)}`;
}
export function makeScout(world, tier, region) {
  region = region || pick(Object.keys(REGIONS));
  const rating = Math.round(Math.max(15, Math.min(92, 30 + rand() * 50 + normal() * 6)));
  const know = {};
  for (const r of Object.keys(REGIONS)) know[r] = Math.round(8 + rand() * 15);
  know[region] = Math.round(55 + rand() * 40);
  const second = pick(Object.keys(REGIONS).filter(r => r !== region));
  know[second] = Math.round(30 + rand() * 35);
  world.nextScoutId = (world.nextScoutId || 1);
  return { id: world.nextScoutId++, name: scoutName(region), age: randInt(28, 66), rating, home: region, know, wage: staffWage(rating * 0.85, tier), end: world.season + randInt(1, 3), task: null, found: 0 };
}

export function topUpScoutPool(world) {
  const tier = world.followed && world.clubs[world.followed] ? world.clubs[world.followed].tier : 4;
  world.scoutPool = (world.scoutPool || []).filter(s => s.age < 70);
  while (world.scoutPool.length < 16) world.scoutPool.push(makeScout(world, tier));
}

// The chief scout knows his own patch (the club's region) well and the rest a little.
function chiefKnow(club, region) {
  const s = club.staff && club.staff.scout;
  const r = s ? s.rating : 20;
  return region === regionOf(countryOfClub(club)) ? r : r * 0.35;
}
// How well our scouting staff can judge players in a region (0 to 100): the best of them, by skill and knowledge.
export function knowledge(world, region) {
  const club = world.followed && world.clubs[world.followed];
  if (!club) return 30;
  const chief = club.staff && club.staff.scout ? club.staff.scout.rating : 20;
  let best = chief * 0.5 + chiefKnow(club, region) * 0.5;
  for (const s of club.scouts || []) best = Math.max(best, s.rating * 0.5 + (s.know[region] || 0) * 0.5);
  return Math.round(best);
}
export function knowledgeWord(k) { return k >= 75 ? 'excellent' : k >= 60 ? 'good' : k >= 45 ? 'fair' : k >= 30 ? 'patchy' : 'poor'; }

// ---------- Assignments ----------

export const FOCUS = { now: 'Ready for the first team now', prospect: 'Young prospects with potential', any: 'Anyone worth a look' };
export const LENGTHS = [4, 8, 12, 26];

export function assign(world, scout, task) {
  scout.task = { region: task.region, pos: task.pos || '', age: task.age || 40, focus: task.focus || 'now', until: world.date + 7 * (task.weeks || 8), found: 0 };
}
export function recall(scout) { scout.task = null; }

// Clubs in full detail in a region.
function regionClubs(world, region, mine) {
  return Object.values(world.clubs).filter(c => c.id !== mine.id && !c.nt && !c.guest && c.squad && regionOf(countryOfClub(c)) === region);
}
// Countries in a region that are still at results level.
function liteCountries(world, region) {
  return Object.keys((world.lite && world.lite.c) || {}).filter(k => regionOf(k) === region && !(world.full && world.full[k]));
}

function news(world, text) { world.news.unshift({ d: world.date, text }); }

// The scout's judgement of a player, with an error that shrinks with skill and knowledge.
function judge(q, v) { return v + normal() * (1 + 11 * (1 - q / 100)); }

export function scoutNetworkWeek(world) {
  const club = world.followed && world.clubs[world.followed];
  if (!club || club.nt) return;
  if (!world.scoutPool || world.scoutPool.length < 10) topUpScoutPool(world);
  const level = club.str || 50;
  for (const s of club.scouts || []) {
    const t = s.task;
    if (!t) continue;
    const q = s.rating * 0.5 + (s.know[t.region] || 0) * 0.5;
    s.know[t.region] = Math.min(95, (s.know[t.region] || 0) + 1.5);
    // Where the region has no squads in full detail yet, he goes to watch a club there.
    const full = regionClubs(world, t.region, club);
    const lc = liteCountries(world, t.region);
    if (lc.length && (full.length < 30 || chance(0.25)) && Math.floor(world.date / 7) % 2 === 0) {
      // He picks a club whose players could interest us.
      const target = t.focus === 'now' ? level : level - 6;
      const opts = [];
      for (const code of lc) for (const x of Object.values(world.lite.c[code].clubs)) if (x.t <= 1 && x.t < CFG[code].tiers.length && !world.clubs[x.id]) opts.push([code, x]);
      let tot = 0;
      const ws = opts.map(([, x]) => { const w = Math.exp(-Math.abs((x.str || 50) - target) / 4); tot += w; return w; });
      let r = rand() * tot, got = null;
      for (let i = 0; i < opts.length; i++) if ((r -= ws[i]) <= 0) { got = opts[i]; break; }
      if (got) { const c = scoutClub(world, got[0], got[1].id); if (c) news(world, `Your scout ${s.name} has been watching ${c.name} in ${CFG[got[0]].name}.`); }
    }
    // Reports: the best one or two players he finds this week.
    const pool = [];
    for (const c of regionClubs(world, t.region, club)) for (const id of c.squad) {
      const p = world.players[id];
      if (!p || p.age > t.age || p.loan) continue;
      if (t.pos && p.pos !== t.pos && p.pos2 !== t.pos) continue;
      if (t.focus === 'now' && p.ovr < level - 4) continue;
      if (t.focus === 'prospect' && (p.age > 21 || p.pot < level)) continue;
      if (world.reports && world.reports.some(r => r.pid === id)) continue;
      pool.push(p);
    }
    const look = shuffle(pool).slice(0, 40).map(p => ({ p, v: judge(q, t.focus === 'prospect' ? p.pot : t.focus === 'now' ? p.ovr : p.ovr * 0.6 + p.pot * 0.4) })).sort((a, b) => b.v - a.v);
    const n = Math.min(look.length, 1 + (chance(q / 150) ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const p = look[i].p;
      world.known[p.id] = true;
      const pot = Math.min(99, Math.round(Math.max(p.ovr, judge(q, p.pot)) / 5) * 5);
      (world.reports = world.reports || []).unshift({ pid: p.id, s: s.id, d: world.date, pot, region: t.region });
      t.found++; s.found++;
    }
    if (world.reports && world.reports.length > 80) world.reports.length = 80;
    if (world.date >= t.until) {
      news(world, `${s.name} is back from scouting ${REGIONS[t.region]}: ${t.found} ${t.found === 1 ? 'player' : 'players'} recommended.`);
      s.task = null;
    }
  }
  // Scouts whose contracts have run out leave in the summer.
  if (club.scouts) for (const s of club.scouts.slice()) if (world.date > dayNumber(s.end, 6, 30)) {
    club.scouts = club.scouts.filter(x => x !== s);
    news(world, `Your scout ${s.name} has left at the end of his contract.`);
  }
}

// Hiring and releasing.
export function scoutWages(club) { return (club.scouts || []).reduce((a, s) => a + s.wage, 0); }
export function hireScout(world, club, sid) {
  const s = (world.scoutPool || []).find(x => x.id === sid);
  if (!s) return { ok: false, text: 'He is no longer available.' };
  if ((club.scouts || []).length >= maxScouts(club)) return { ok: false, text: `The board allow ${maxScouts(club)} ${maxScouts(club) === 1 ? 'scout' : 'scouts'} at this level besides the chief scout.` };
  return { ok: true, s };
}
export function releaseCost(world, s) { return Math.round(s.wage * Math.max(0, (s.end - world.season + 1) * 52 - 26) * 0.5); }

export { playerName, POSITIONS };
