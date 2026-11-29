// Foreign-player rules by country (data in data/rules.js): who counts as foreign, whether a club can register
// another one, and the matchday squad and on-pitch limits.
import { hgRule, homegrownIn } from './homegrown.js';
import { RULES, HOME_OF } from './data/rules.js';
import { NATION } from './data/nations.js';
import { rand } from './rng.js';

const UK = ['ENG', 'SCO', 'WAL', 'NIR'];
export const countryOf = club => (club && club.abroad) || 'ENG';
export const homeNats = code => HOME_OF[code] || [code];
// The nationality of a home player for a country's league (a league can cover more than one nation).
export function homeNat(code) { const h = HOME_OF[code]; return NATION[code] ? code : h ? h[Math.floor(rand() * h.length)] : code; }
// Room for one more foreign player in the squad as it stands (for generated squads).
export function roomFor(world, club, nat, age = 25, pos = 'CM') { return !counts(club, nat) || !foreignNote(world, club, { id: null, nat, age, pos, ovr: 99, club: club.id }); }
export const ruleFor = club => RULES[countryOf(club)] || null;
export const ruleText = club => { const r = ruleFor(club); return r ? r.text : null; };

// Does a player of this nationality count against the club's foreign quota?
// `who` is a player (whose residency can exempt him) or a nationality code.
export function counts(club, who) {
  const r = ruleFor(club), code = countryOf(club);
  if (!r) return false;
  const nats = typeof who === 'string' ? [who] : who ? (who.nat2 && who.nat2 !== who.nat ? [who.nat, who.nat2] : [who.nat]) : [];
  if (typeof who === 'object' && who && who.res === code) return false;
  // A player counts as foreign only if none of his nationalities is at home or exempt (an EU passport, say).
  return !nats.some(nat => homeNats(code).includes(nat) || (r.exempt && r.exempt.includes(nat)) || (r.exemptConf && NATION[nat] && r.exemptConf.includes(NATION[nat].conf)));
}

const year = world => new Date(world.date * 86400000).getUTCFullYear();
function arrivals(world, club) { return club.arr && club.arr.y === world.season ? club.arr : { y: world.season, n: 0, brit: 0 }; }
const fromAbroad = (world, club, p) => !p.club || !world.clubs[p.club] || countryOf(world.clubs[p.club]) !== countryOf(club);

// The club's players who count as foreign (cached while its squad is unchanged).
const fcache = new WeakMap();
function foreignIn(world, club) {
  const c = fcache.get(club);
  if (c && c.sq === club.squad && c.len === club.squad.length && c.date === world.date) return c.list;
  const list = club.squad.map(id => world.players[id]).filter(x => x && counts(club, x));
  fcache.set(club, { sq: club.squad, len: club.squad.length, date: world.date, list });
  return list;
}

// Why the club cannot register this player, or null.
export function foreignNote(world, club, p) {
  let r = ruleFor(club);
  if (!r) return null;
  const code = countryOf(club), name = (NATION[code] && NATION[code].name) || code;
  if (r.permit && !homeNats(code).includes(p.nat) && !homeNats(code).includes(p.nat2)) {
    const need = r.permit[Math.min(club.lt ?? club.tier ?? 0, r.permit.length - 1)];
    if (p.ovr < need) return `he would not get a work permit to play in Scotland at this level (it needs a rating of about ${need})`;
  }
  if (!counts(club, p)) return null;
  if (r.noGK && p.pos === 'GK') return `clubs in ${name} cannot register foreign goalkeepers`;
  const others = foreignIn(world, club).filter(x => x.id !== p.id);
  if (r.reg !== undefined) {
    r = r.tradeSlots && club.islots !== undefined ? { ...r, reg: club.islots } : r;
    const lim = r.young ? r.young.maxAge : -1;
    const senior = others.filter(x => x.age > lim).length + (p.age > lim ? 1 : 0);
    const total = others.length + 1;
    if (senior > r.reg || total > r.reg + (r.young ? r.young.n : 0)) return r.young ? `the club already has its ${r.reg} foreign players of any age${p.age <= lim ? ` and ${r.young.n} aged ${lim} or under` : ` (the other ${r.young.n} places are for players aged ${lim} or under)`}` : `clubs in ${name} can register only ${r.reg} foreign players`;
  }
  if (r.nonEU !== undefined) {
    const old = x => !r.overAge || x.age > r.overAge;
    if (old(p) && others.filter(old).length >= r.nonEU) return `clubs in ${name} can register only ${r.nonEU} players from outside the European Union${r.overAge ? ` aged over ${r.overAge}` : ''}`;
  }
  if (r.newNonEU !== undefined && fromAbroad(world, club, p)) {
    const a = arrivals(world, club);
    if (!(UK.includes(p.nat) && a.brit < r.britExtra) && a.n >= r.newNonEU) return `Italian clubs can sign only ${r.newNonEU} new non-EU players from abroad a season${r.britExtra ? ' (plus one British player)' : ''}, and this club has used them`;
  }
  return null;
}

// Called as a player joins (transfer or loan), before his club changes.
export function noteArrival(world, club, p) {
  const r = ruleFor(club);
  if (!r || r.newNonEU === undefined || !counts(club, p) || !fromAbroad(world, club, p)) return;
  const a = arrivals(world, club);
  if (UK.includes(p.nat) && a.brit < r.britExtra) a.brit++; else a.n++;
  club.arr = a;
}

// Matchday limits: { squad, pitch } (either may be Infinity), or null.
export function matchLimits(world, club) {
  const hr = hgRule(club);
  if (hr && hr.hgSquad) return { squad: hr.hgSquad, pitch: hr.hgSquad, hg: true };
  const r = ruleFor(club);
  if (!r || (r.squad === undefined && r.pitch === undefined)) return null;
  let squad = r.squad ?? Infinity;
  if (r.byYear) for (const [y, v] of Object.entries(r.byYear)) if (year(world) >= +y) squad = v;
  return { squad, pitch: Math.min(r.pitch ?? Infinity, squad) };
}

// Does the player count against the club's matchday limit (foreign players, or in Sweden non-homegrown ones)?
export function limitCounts(world, club, p) {
  const hr = hgRule(club);
  if (hr && hr.hgSquad) return !!p && !homegrownIn(p, countryOf(club));
  return counts(club, p);
}
// A problem with a chosen line-up, or null.
export function lineupProblem(world, club, slots, bench) {
  const L = matchLimits(world, club);
  if (!L) return null;
  const what = L.hg ? 'players who are not homegrown' : 'foreign players';
  const f = id => id && world.players[id] && limitCounts(world, club, world.players[id]);
  const on = slots.filter(s => f(s.pid)).length, all = on + bench.filter(f).length;
  if (on > L.pitch) return `You can start only ${L.pitch} ${what} here, and you have picked ${on}.`;
  if (all > L.squad) return `You can name only ${L.squad} ${what} in the matchday squad here, and you have ${all}.`;
  return null;
}

// The minimum weekly wage the club must pay this player, or 0.
export function minWageFor(club, p) {
  const r = ruleFor(club);
  if (!r || !r.minWage || !counts(club, p)) return 0;
  return p.age <= r.minWage.youngAge ? r.minWage.young : r.minWage.wage;
}

// Once a season: foreign players who have lived long enough in a country with a residency rule (a US green card,
// six years in Israel) stop counting as foreign there.
export function residencyYear(world) {
  for (const p of Object.values(world.players)) {
    const club = p.club && world.clubs[p.club];
    if (!club) continue;
    const code = countryOf(club), r = ruleFor(club);
    if (!p.inC || p.inC.c !== code) { p.inC = { c: code, since: world.date }; continue; }
    if (!r || !r.resident || p.res === code || homeNats(code).includes(p.nat)) continue;
    if ((world.date - p.inC.since) / 365 >= r.resident.years - 0.1 && rand() < r.resident.chance) {
      p.res = code;
      if (club.id === world.followed) world.news.unshift({ d: world.date, text: `${p.f} ${p.l} now has ${r.resident.what} and no longer counts as a foreign player.` });
    }
  }
}
