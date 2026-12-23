// Continental club competitions for every confederation, with country coefficients deciding the places.
// Formats follow the real 2026-27 competitions, with generic names (renamable from the Names screen).
//
// Europe: a champions' cup, a second and a third competition. Qualifying rounds in July and August, then a
//   36-club league phase (eight matches each in the first two, six in the third), 1st-8th straight to the round
//   of 16, 9th-24th in a two-legged knockout play-off, then two-legged rounds and a one-off final. A super cup
//   between the winners of the first two opens the season.
// South America: champions' cup with three qualifying rounds, eight groups of four, two-legged knockouts and a
//   one-off final; the second cup has a first stage of national ties, eight groups, a play-off against the
//   champions' cup third-placed clubs, then knockouts and a one-off final.
// North and Central America: a 27-club champions' cup (five byes to the round of 16), a Central American cup
//   and a Caribbean cup that send six and three clubs to it.
// Asia: an elite league with East and West league phases of twelve clubs, two-legged regional rounds of 16,
//   then one-off finals at a single venue; a second competition of eight groups of four.
// Africa: champions' and confederation cups, preliminary rounds, four groups of four, two-legged knockouts.
// The world: the intercontinental cup each December between the five continental champions.
//
// Simplifications: qualifying losers are not passed down to the competition below, except the clubs losing
// in the last European qualifying round, who drop into the next competition's league phase; league-phase
// opponents are drawn at random (avoiding clubs from the same country) rather than from pots.
import { hooks } from './hooks.js';
import { shuffle, rand } from './rng.js';
import { CFG } from './lite.js';
import { COUNTRY, seasonLabel } from './world.js';
import { onDay, simClubs, rrStage, swissStage, koRound, koStage, seededPairs, drawPairs, stageTable, rankRows, compDays, matchesOn, settle, tieSummary } from './comp.js';
import { playFast } from './match.js';
import { afterMatch } from './squad.js';
import { makePlayer, squadTemplate } from './players.js';
import { busyHook, clearContClashes } from './cups.js';

const TUE = 2, WED = 3, THU = 4, SAT = 6, SUN = 0;

// ---------- Names (renamable) ----------

export const COMP_DEFAULTS = {
  ucl: 'European Champions Cup', uel: 'European League', uecl: 'European Conference Cup', usc: 'European Super Cup',
  lib: 'South American Champions Cup', sud: 'South American Cup',
  ccc: 'North American Champions Cup', lgc: 'North American Leagues Cup', cch: 'Canadian Club Championship', cwc: 'World Club Championship', usoc: 'American Open Cup', cac: 'Central American Club Cup', cbc: 'Caribbean Club Cup',
  acle: 'Asian Elite League', acl2: 'Asian Club Cup',
  cafcl: 'African Champions Cup', cafcc: 'African Confederation Cup',
  ic: 'Intercontinental Club Cup',
};
export const COMP_NAMES = { ...COMP_DEFAULTS };
export function compName(key) { return COMP_NAMES[key] || COMP_DEFAULTS[key] || key; }

export const CONF_NAMES = { UEFA: 'Europe', CONMEBOL: 'South America', CONCACAF: 'North and Central America', AFC: 'Asia', CAF: 'Africa' };
export function confOf(code) {
  if (code === 'ENG') return 'UEFA';
  const c = CFG[code] && CFG[code].conf;
  if (c === 'Europe') return 'UEFA';
  if (c === 'South America') return 'CONMEBOL';
  if (c === 'Asia') return 'AFC';
  if (c === 'Africa') return 'CAF';
  if (c === 'Oceania') return 'OFC';
  return 'CONCACAF';
}
// Suspended from continental competition.
const BANNED = new Set(['RUS']);
// Countries whose clubs can reach continental competitions (noCont: a separate pyramid with no continental places).
export function confCountries(conf) { return ['ENG', ...Object.keys(CFG)].filter(c => confOf(c) === conf && !BANNED.has(c) && !(CFG[c] && CFG[c].noCont)); }

// Starting order for the coefficient tables (most recent real rankings, roughly).
const SEED_ORDER = {
  UEFA: 'ENG ITA ESP GER FRA NED POR BEL CZE TUR GRE NOR POL DEN SUI AUT SCO ISR CYP SWE CRO SRB HUN UKR SVN ROU AZE SVK BUL MDA IRL KAZ ARM LVA BIH FIN ISL FRO MLT LTU KOS ALB MKD GEO LUX NIR WAL EST BLR MNE AND GIB SMR',
  AFC: 'KSA JPN KOR IRN QAT UAE CHN UZB AUS THA IRQ JOR MAS KUW BHR OMA VIE IND IDN SGP HKG',
  CAF: 'EGY MAR ALG TUN RSA COD NGA CIV ANG TAN ZAM GHA SEN CMR UGA KEN ZIM ETH',
  CONMEBOL: 'BRA ARG COL URU ECU PAR CHI PER BOL VEN',
  CONCACAF: 'MEX USA CRC CAN PAN HON GUA SLV JAM TRI NCA',
};

// ---------- Clubs ----------

export const ckey = (code, id) => `${code}:${id}`;
export function parseKey(key) { const i = key.indexOf(':'); return [key.slice(0, i), +key.slice(i + 1)]; }
export function contClub(world, key) {
  const [code, id] = parseKey(key);
  if (code === 'ENG') { const c = world.clubs[id]; return c ? { name: c.name, str: c.str, code, id, town: c.town } : { name: 'Unknown club', str: 50, code, id }; }
  const L = world.lite && world.lite.c[code];
  const c = L && L.clubs[id];
  return c ? { name: c.name, str: c.str, code, id, town: c.dtown || c.town } : { name: 'Unknown club', str: 50, code, id };
}
export const clubName = (world, key) => contClub(world, key).name;
const strOf = (world, key) => contClub(world, key).str;
export const isEnglish = key => key.startsWith('ENG:');
// A club with a full squad in world.clubs: England's, or a club in a country run in full detail.
export function isFullKey(world, key) {
  if (isEnglish(key)) return true;
  const [code, id] = parseKey(key), c = world.clubs[id];
  return !!(c && c.abroad === code);
}
// A club's continental key from its id.
export function keyOfClub(world, id) { const c = world.clubs[id]; return ckey(c && c.abroad ? c.abroad : 'ENG', id); }

// A country's top-flight clubs, best first, from the last finished season (strength order before any
// season has finished), and its cup winner.
export function finishOrder(world, code) {
  if (code === 'ENG') {
    const clubs = Object.values(world.clubs).filter(c => !c.guest && !c.abroad);
    const last = Math.max(-1, ...clubs.flatMap(c => c.hist.filter(h => h[1] === 0).map(h => h[0])));
    let order;
    if (last < 0) order = clubs.filter(c => c.tier === 0).sort((a, b) => b.str - a.str).map(c => c.id);
    else order = clubs.filter(c => c.hist.some(h => h[0] === last && h[1] === 0)).sort((a, b) => a.hist.find(h => h[0] === last && h[1] === 0)[3] - b.hist.find(h => h[0] === last && h[1] === 0)[3]).map(c => c.id);
    const fa = (world.cups || []).find(c => c.key === 'cup' && c.done);
    return { order: order.map(id => ckey('ENG', id)), cup: fa && fa.winner ? ckey('ENG', fa.winner) : null, finals: [] };
  }
  const L = world.lite.c[code];
  const top = Object.values(L.clubs).filter(c => c.t === 0);
  const h = L.history[L.history.length - 1];
  if (!h) return { order: top.sort((a, b) => b.str - a.str).map(c => ckey(code, c.id)), cup: null, finals: [] };
  const entry = c => { const es = c.hist.filter(x => x.s === h.s && x.t === 0); return es.sort((a, b) => b.n - a.n || b.pts - a.pts)[0]; };
  const was = Object.values(L.clubs).filter(c => entry(c));
  const order = was.sort((a, b) => {
    if (a.id === h.champ) return -1; if (b.id === h.champ) return 1;
    const ea = entry(a), eb = entry(b);
    return eb.pts - ea.pts || ea.pos - eb.pos || b.str - a.str;
  }).map(c => ckey(code, c.id));
  return { order, cup: h.cup ? ckey(code, h.cup) : null, finals: (h.finals || []).map(f => f.map(id => (id ? ckey(code, id) : null))) };
}

// Clubs taken from a country's list in order, skipping any already placed.
function taker(world, code, used) {
  const { order, cup } = finishOrder(world, code);
  const next = () => { const k = order.find(x => !used.has(x)); if (k) used.add(k); return k; };
  return {
    league: n => { const out = []; for (let i = 0; i < n; i++) { const k = next(); if (k) out.push(k); } return out; },
    cup: () => { if (cup && !used.has(cup)) { used.add(cup); return [cup]; } const k = next(); return k ? [k] : []; },
  };
}

// ---------- Coefficients ----------

function seedCoef(world) {
  const coef = {};
  for (const [conf, list] of Object.entries(SEED_ORDER)) {
    coef[conf] = {};
    const codes = list.split(' ');
    const y0 = world.season;
    for (let k = 1; k <= 5; k++) {
      const y = y0 - k;
      coef[conf][y] = {};
      codes.forEach((c, i) => { const v = 22 * Math.pow(0.935, i) + 0.4 + (rand() - 0.5) * 2; coef[conf][y][c] = [Math.max(0.2, v) * 4, 4]; });
    }
  }
  return coef;
}

// Five-season country coefficient: each season, the points its clubs won divided by the number of clubs.
export function coefficient(world, conf, code, upTo) {
  const t = world.cont.coef[conf] || {};
  let sum = 0;
  for (let y = upTo - 4; y <= upTo; y++) { const e = t[y] && t[y][code]; if (e) sum += e[0] / Math.max(1, e[1]); }
  return Math.round(sum * 1000) / 1000;
}
export function seasonCoef(world, conf, code, y) { const e = world.cont.coef[conf] && world.cont.coef[conf][y] && world.cont.coef[conf][y][code]; return e ? e[0] / Math.max(1, e[1]) : 0; }
export function ranking(world, conf, upTo) {
  return confCountries(conf).map(c => ({ code: c, v: coefficient(world, conf, c, upTo) })).sort((a, b) => b.v - a.v);
}
function addPts(world, comp, key, pts) {
  if (comp.noCoef) return;
  // Club points too, for the club world cup's ranking pathway (four seasons).
  if (pts) { const cp = world.cont.clubPts = world.cont.clubPts || {}; const e = cp[key] = cp[key] || {}; const id = `${comp.key}:${comp.y}`; e[id] = (e[id] || 0) + pts; }
  const [code] = parseKey(key);
  const T = world.cont.coef[comp.conf] = world.cont.coef[comp.conf] || {};
  const e = (T[comp.y] = T[comp.y] || {})[code] = (T[comp.y] && T[comp.y][code]) || [0, 0];
  e[0] += pts;
}
function enter(world, comp, keys) {
  for (const k of keys) {
    if (comp.entered[k]) continue;
    comp.entered[k] = 1;
    if (comp.noCoef) continue;
    const [code] = parseKey(k);
    const T = world.cont.coef[comp.conf] = world.cont.coef[comp.conf] || {};
    const e = (T[comp.y] = T[comp.y] || {})[code] = (T[comp.y] && T[comp.y][code]) || [0, 0];
    e[1]++;
  }
}

// ---------- Prize money (for English clubs, in pounds) ----------

const PRIZE = {
  ucl: { q: 3e5, start: 16e6, win: 1.8e6, draw: 6e5, po: 8e5, r16: 9.4e6, qf: 10.6e6, sf: 12.5e6, f: 15.5e6, champ: 4e6 },
  uel: { q: 2e5, start: 3.7e6, win: 4e5, draw: 1.5e5, po: 3e5, r16: 1.5e6, qf: 2.1e6, sf: 3.4e6, f: 5.4e6, champ: 3.4e6 },
  uecl: { q: 1.5e5, start: 2.6e6, win: 3.5e5, draw: 1.2e5, po: 2e5, r16: 9e5, qf: 1.6e6, sf: 2.4e6, f: 3.3e6, champ: 2.1e6 },
  usc: { f: 3e6, champ: 1e6 }, ic: { f: 4e6, champ: 4e6 },
};
function pay(world, key, amount) {
  if (!amount) return;
  const [code, id] = parseKey(key), c = world.clubs[id];
  if (!c && code !== 'ENG') { const L = world.lite && world.lite.c[code], lc = L && L.clubs[id]; if (lc && lc.bal !== undefined) { lc.bal += amount; lc.tb = (lc.tb || 0) + Math.round(amount * 0.3); } }
  if (!c || !c.fin) return;
  c.fin.bal += amount;
  if (c.fin.led) c.fin.led.prize += amount;
}
function prize(world, comp, keys, what) { const p = PRIZE[comp.key]; if (p) for (const k of keys) pay(world, k, p[what]); }

// ---------- Competition objects ----------

function newComp(world, key, conf, y, label) {
  const comp = { id: `${key}-${y}`, key, conf, y, label, stages: [], done: false, winner: null, runnerUp: null, log: [], entered: {}, data: {} };
  world.cont.comps.push(comp);
  world.cont.made[comp.id] = true;
  return comp;
}

// Reduce a seeded pool to `target` clubs in two-legged rounds: the lowest seeds play first, the top seeds wait.
function qualPlan(n, target) {
  const rounds = [];
  while (n > target) {
    const m = n - target;
    if (m * 2 >= n) { const ties = Math.floor(n / 2); rounds.push({ ties, byes: n - ties * 2 }); n = n - ties; }
    else { rounds.push({ ties: m, byes: n - 2 * m }); n -= m; }
  }
  return rounds;
}
function qualRound(world, comp, pool, plan, days, name) {
  const p = plan;
  const sorted = pool.slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  const byes = sorted.slice(0, p.byes), playing = sorted.slice(p.byes);
  comp.data.byes = byes;
  return koRound(name, seededPairs(playing), days);
}

const QDATES = y => [[[7, 7], [7, 14]], [[7, 21], [7, 28]], [[8, 4], [8, 11]], [[8, 18], [8, 25]]].map(p => p.map(md => onDay(y, md, WED)));

// ---------- Europe ----------
// The real access list (2024-27 cycle), by association rank (1 = best; Russia is suspended and Liechtenstein has
// no league, so the game's 53 ranks are the real ones without them). Each association's places are filled in
// order (champions' cup, then second, then third competition), the next unqualified club taking each league
// place, so a cup winner who has already qualified passes its place down the league. Round keys: 1-4 are the
// first, second and third qualifying rounds and the play-off round; C is the Champions Path, L the League Path
// of the champions' cup, M the main path. Clubs knocked out in the champions' cup drop into the second
// competition, and from there into the third, as in the real competitions.
export function uefaSlots(r) {
  const out = [], A = (comp, rd, kind = 'L') => out.push([comp, rd, kind]);
  // Champions' cup.
  if (r <= 4) for (let i = 0; i < 4; i++) A('ucl', 'LP');
  else if (r === 5) { for (let i = 0; i < 3; i++) A('ucl', 'LP'); A('ucl', '3L'); }
  else if (r === 6) { A('ucl', 'LP'); A('ucl', 'LP'); A('ucl', '3L'); }
  else if (r <= 9) { A('ucl', 'LP'); A('ucl', '3L'); }
  else if (r === 10) { A('ucl', 'LP'); A('ucl', '2L'); }
  else if (r <= 14) { A('ucl', '4C'); A('ucl', '2L'); }
  else if (r === 15) { A('ucl', '2C'); A('ucl', '2L'); }
  else if (r <= 23) A('ucl', '2C');
  else A('ucl', '1C');
  out.push(['eps']);
  // Second competition: cup winners and league places.
  if (r <= 5) { A('uel', 'LP', 'C'); A('uel', 'LP'); }
  else if (r <= 7) { A('uel', 'LP', 'C'); A('uel', '2M'); }
  else if (r <= 12) { A('uel', '4M', 'C'); A('uel', '2M'); }
  else if (r <= 15) A('uel', '3M', 'C');
  else if (r <= 20) A('uel', '2M', 'C');
  else if (r <= 32) A('uel', '1M', 'C');
  // Third competition (main path; in England the League Cup winners take the place).
  if (r <= 5) A('uecl', '4M', 'LC');
  else if (r <= 12) A('uecl', '2M');
  else if (r <= 28) { A('uecl', '2M'); A('uecl', '2M'); }
  else if (r <= 32) { A('uecl', '2M'); A('uecl', '1M'); }
  else if (r <= 42) { A('uecl', '2M', 'C'); A('uecl', '1M'); A('uecl', '1M'); }
  else if (r <= 48) { A('uecl', '1M', 'C'); A('uecl', '1M'); A('uecl', '1M'); }
  else { A('uecl', '1M', 'C'); A('uecl', '1M'); }
  return out;
}
// How each round is fed: [source round, 'w' winners or 'l' losers, optional pick]. Pick 'last12' takes the
// weakest twelve, 'top' the rest (the champions' cup first-round losers split between two rounds).
const UEFA_FEEDS = {
  'ucl.2C': [['ucl.1C', 'w']], 'ucl.3C': [['ucl.2C', 'w']], 'ucl.4C': [['ucl.3C', 'w']],
  'ucl.3L': [['ucl.2L', 'w']], 'ucl.4L': [['ucl.3L', 'w']],
  'ucl.LP': [['ucl.4C', 'w'], ['ucl.4L', 'w']],
  'uel.2M': [['uel.1M', 'w']], 'uel.3C': [['ucl.2C', 'l']], 'uel.3M': [['uel.2M', 'w'], ['ucl.2L', 'l']],
  'uel.4M': [['uel.3C', 'w'], ['uel.3M', 'w'], ['ucl.3C', 'l']],
  'uel.LP': [['uel.4M', 'w'], ['ucl.4C', 'l'], ['ucl.3L', 'l'], ['ucl.4L', 'l']],
  'uecl.2C': [['ucl.1C', 'l', 'last12']], 'uecl.2M': [['uecl.1M', 'w'], ['uel.1M', 'l']],
  'uecl.3C': [['uecl.2C', 'w'], ['ucl.1C', 'l', 'top']], 'uecl.3M': [['uecl.2M', 'w'], ['uel.2M', 'l']],
  'uecl.4C': [['uecl.3C', 'w'], ['uel.3C', 'l']], 'uecl.4M': [['uecl.3M', 'w'], ['uel.3M', 'l']],
  'uecl.LP': [['uecl.4C', 'w'], ['uecl.4M', 'w'], ['uel.4M', 'l']],
};
const UEFA_ROUNDS = { ucl: ['1C', '2C', '2L', '3C', '3L', '4C', '4L'], uel: ['1M', '2M', '3C', '3M', '4M'], uecl: ['1M', '2C', '2M', '3C', '3M', '4C', '4M'] };
const PATH_NAME = { C: 'Champions Path', L: 'League Path', M: 'Main Path' };

function uefaAlloc(world, rank, perf, pre) {
  const E = {}, where = {};
  const put = (id, k) => { if (!k) return; (E[id] = E[id] || []).push(k); where[k] = id; };
  rank.forEach(({ code }, i) => {
    const r = i + 1, used = new Set(pre), t = taker(world, code, used);
    const lc = code === 'ENG' ? englishLeagueCupWinner(world) : null;
    for (const [comp, rd, kind] of uefaSlots(r)) {
      if (comp === 'eps') { if (perf.includes(code)) put('ucl.LP', t.league(1)[0]); continue; }
      const id = `${comp}.${rd}`;
      if (kind === 'C') put(id, t.cup()[0]);
      else if (kind === 'LC' && lc && !used.has(lc)) { used.add(lc); put(id, lc); }
      else put(id, t.league(1)[0]);
    }
  });
  return { E, where };
}
function englishLeagueCupWinner(world) {
  const lc = (world.cups || []).find(c => c.key === 'lc' && c.done);
  return lc && lc.winner ? ckey('ENG', lc.winner) : null;
}

function uefaSeason(world, y) {
  const label = seasonLabel(y);
  // As in reality, the order of the associations is settled a season ahead, so every league knows its places
  // before a ball is kicked (and its table can show them).
  const rank = ranking(world, 'UEFA', y - 2);
  const perf = confCountries('UEFA').map(c => ({ c, v: seasonCoef(world, 'UEFA', c, y - 1) })).sort((a, b) => b.v - a.v).slice(0, 2).map(x => x.c);
  const TH = lastWinner(world, 'ucl', y - 1), ELTH = lastWinner(world, 'uel', y - 1), CLTH = lastWinner(world, 'uecl', y - 1);
  // Title holders: each holder's place is kept for it; if it qualified anyway through its league, the place
  // goes to the next club in line (the rebalancing below). Otherwise its own league place passes down.
  const first = uefaAlloc(world, rank, perf, []);
  const pre = [];
  const thVia = TH && first.where[TH] === 'ucl.LP', elVia = ELTH && first.where[ELTH] === 'ucl.LP';
  if (TH && !thVia) pre.push(TH);
  if (ELTH && !elVia && ELTH !== TH) pre.push(ELTH);
  const clVia = CLTH && first.where[CLTH] && (first.where[CLTH].startsWith('ucl') || first.where[CLTH] === 'uel.LP');
  if (CLTH && !clVia && !pre.includes(CLTH)) pre.push(CLTH);
  const { E } = uefaAlloc(world, rank, perf, pre);
  const list = id => (E[id] = E[id] || []);
  if (TH && !thVia) list('ucl.LP').push(TH);
  else { const k = list('ucl.2C').shift(); if (k) list('ucl.LP').push(k); list('ucl.2C').unshift(...list('ucl.1C').splice(0, 2)); }
  if (ELTH && !elVia) list('ucl.LP').push(ELTH);
  else { const k = list('ucl.3L').shift(); if (k) list('ucl.LP').push(k); list('ucl.3L').unshift(...list('ucl.2L').splice(0, 2)); }
  if (CLTH && !clVia) list('uel.LP').push(CLTH);
  // The competitions and their rounds.
  const comps = {};
  for (const key of ['ucl', 'uel', 'uecl']) {
    const comp = newComp(world, key, 'UEFA', y, label);
    comps[key] = comp;
    comp.data.direct = list(`${key}.LP`).slice();
    comp.data.qEntry = {};
    const qual = UEFA_ROUNDS[key].flatMap(rd => list(`${key}.${rd}`).map(k => { comp.data.qEntry[k] = +rd[0]; return k; }));
    enter(world, comp, [...comp.data.direct, ...qual]);
    prize(world, comp, qual, 'q');
    comp.stages.push({ type: 'ko', name: 'Qualifying', rounds: [], done: false });
  }
  const R = {};
  for (const key of ['ucl', 'uel', 'uecl']) for (const rd of UEFA_ROUNDS[key]) R[`${key}.${rd}`] = { e: list(`${key}.${rd}`).slice(), drawn: false, done: false, w: [], l: [], byes: [] };
  world.cont.uq = world.cont.uq || {};
  world.cont.uq[y] = R;
  uefaQualStep(world, y);
  if (world.divisions && world.divisions.length && world.phase === 'season') clearContClashes(world, englishContDates(world), 'European football');
  // The super cup between last season's winners.
  if (TH && ELTH && TH !== ELTH) {
    const sc = newComp(world, 'usc', 'UEFA', y, label);
    sc.stages.push(koStage('Final', koRound('Final', [[TH, ELTH]], [onDay(y, [8, 12], WED)], { neutral: true })));
  }
}
const qualName = i => ['First qualifying round', 'Second qualifying round', 'Third qualifying round', 'Play-off round'][i - 1];
// Seeded draw for a qualifying round: the stronger half against the weaker half, no two clubs from the same
// country if a reshuffle can avoid it; an odd club out (the strongest) goes through without playing.
function uefaPairs(world, pool) {
  const sorted = pool.slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  const bye = sorted.length % 2 ? [sorted.shift()] : [];
  const half = sorted.length / 2, seeds = sorted.slice(0, half), un = sorted.slice(half);
  const cc = k => parseKey(k)[0];
  let best = null, bad = Infinity;
  for (let i = 0; i < 40 && bad > 0; i++) {
    const u = shuffle(un.slice());
    const b = seeds.filter((k, j) => cc(k) === cc(u[j])).length;
    if (b < bad) { bad = b; best = u; }
  }
  return { pairs: seeds.map((k, j) => [k, best[j]]), bye };
}
function feedPick(world, src, what, pick) {
  const list = (what === 'w' ? src.w : src.l).slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  if (pick === 'last12') return list.slice(Math.max(0, list.length - 12));
  if (pick === 'top') return list.slice(0, Math.max(0, list.length - 12));
  return list;
}
// Draw every qualifying round whose feeding rounds have finished; when all have, build the league phases.
function uefaQualStep(world, y) {
  const R = world.cont.uq && world.cont.uq[y];
  if (!R) return;
  const C = k => world.cont.comps.find(c => c.id === `${k}-${y}`);
  for (let guard = 0; guard < 20; guard++) {
    let changed = false;
    for (const key of ['ucl', 'uel', 'uecl']) {
      const comp = C(key);
      if (!comp) continue;
      const st = comp.stages[0];
      const last = st.rounds[st.rounds.length - 1];
      if (last && !last.done) continue;
      // The next round number for this competition, with all of its paths.
      const pending = UEFA_ROUNDS[key].filter(rd => !R[`${key}.${rd}`].drawn);
      if (!pending.length) continue;
      const n = Math.min(...pending.map(rd => +rd[0]));
      const ids = UEFA_ROUNDS[key].filter(rd => +rd[0] === n).map(rd => `${key}.${rd}`);
      const ready = ids.every(id => (UEFA_FEEDS[id] || []).every(([src]) => R[src] && R[src].done));
      if (!ready) continue;
      const ties = [];
      for (const id of ids) {
        const X = R[id];
        X.drawn = true;
        const pool = [...X.e, ...(UEFA_FEEDS[id] || []).flatMap(([src, what, pick]) => feedPick(world, R[src], what, pick))];
        const { pairs, bye } = uefaPairs(world, pool);
        X.byes = bye;
        if (!pairs.length) { X.done = true; X.w = bye.slice(); X.byes = []; }
        pairs.forEach(p => ties.push({ p, id }));
      }
      if (ties.length) {
        const qd = QDATES(y)[n - 1].map(d => (key === 'ucl' ? d : d + 1));
        const round = koRound(qualName(n), ties.map(t => t.p), qd);
        round.ties.forEach((t, i) => { t.path = ties[i].id; });
        round.paths = ids;
        st.rounds.push(round);
      }
      changed = true;
    }
    if (!changed) break;
  }
  // All qualifying over: the league phases.
  const all = Object.values(R).every(x => x.done);
  const ucl = C('ucl');
  if (all && ucl && !ucl.data.lpBuilt) { ucl.data.lpBuilt = true; uefaLeaguePhases(world, y); }
}
// A qualifying round has finished: record each path's winners and losers.
function uefaQualDone(world, comp) {
  const st = comp.stages[0], Rd = st.rounds[st.rounds.length - 1];
  const R = world.cont.uq && world.cont.uq[comp.y];
  if (!R) return legacyQualDone(world, comp);
  const name = k => clubName(world, k);
  for (const id of Rd.paths || []) {
    const X = R[id];
    const ts = Rd.ties.filter(t => t.path === id);
    ts.forEach(t => comp.log.push(`${Rd.name}${comp.key === 'uel' && id.endsWith('M') ? '' : `, ${PATH_NAME[id.slice(-1)]}`}: ${tieSummary(name, t)}`));
    X.w = [...ts.map(t => t.winner), ...X.byes]; X.l = ts.map(t => t.loser); X.byes = []; X.done = true;
  }
  uefaQualStep(world, comp.y);
}

function lastWinner(world, key, y) {
  const c = world.cont.comps.find(x => x.id === `${key}-${y}`);
  if (c && c.winner) return c.winner;
  const h = world.cont.hist.find(x => x.id === `${key}-${y}`);
  return h ? h.winner : null;
}

const UCL_LP = y => [[9, 15], [9, 29], [10, 20], [11, 3], [11, 24], [12, 8], [1, 19, 1], [1, 27, 1]].map(md => onDay(y, md, WED));
const UEL_LP = y => [[9, 17], [10, 1], [10, 22], [11, 5], [11, 26], [12, 10], [1, 21, 1], [1, 28, 1]].map(md => onDay(y, md, THU));
const UECL_LP = y => [[10, 1], [10, 22], [11, 5], [11, 26], [12, 10], [12, 17]].map(md => onDay(y, md, THU));
const UEFA_KO = {
  ucl: y => ({ po: [[2, 16, 1], [2, 23, 1]], r16: [[3, 9, 1], [3, 16, 1]], qf: [[4, 6, 1], [4, 13, 1]], sf: [[4, 27, 1], [5, 4, 1]], f: [[5, 29, 1]], wd: WED, fwd: SAT }),
  uel: y => ({ po: [[2, 18, 1], [2, 25, 1]], r16: [[3, 11, 1], [3, 18, 1]], qf: [[4, 8, 1], [4, 15, 1]], sf: [[4, 29, 1], [5, 6, 1]], f: [[5, 19, 1]], wd: THU, fwd: WED }),
  uecl: y => ({ po: [[2, 18, 1], [2, 25, 1]], r16: [[3, 11, 1], [3, 18, 1]], qf: [[4, 8, 1], [4, 15, 1]], sf: [[4, 29, 1], [5, 6, 1]], f: [[5, 26, 1]], wd: THU, fwd: WED }),
};
function koDates(comp, k) {
  const S = UEFA_KO[comp.key](comp.y);
  return S[k].map(md => onDay(comp.y, md, k === 'f' ? S.fwd : S.wd));
}
const BRACKET8 = [0, 7, 3, 4, 1, 6, 2, 5];

// Saves made before the access list: finish that season's qualifying the old way.
function legacyQualDone(world, comp) {
  const st = comp.stages[0], Rd = st.rounds[st.rounds.length - 1], name = k => clubName(world, k);
  Rd.ties.forEach(t => comp.log.push(`${Rd.name}: ${tieSummary(name, t)}`));
  const winners = [...(comp.data.byes || []), ...Rd.ties.map(t => t.winner)];
  comp.data.losers = [...Rd.ties.map(t => t.loser), ...(comp.data.losers || [])];
  comp.data.qr++;
  const plan = comp.data.qplan || [];
  if (comp.data.qr < plan.length) { st.rounds.push(qualRound(world, comp, winners, plan[comp.data.qr], comp.data.qdates[comp.data.qr], ['First qualifying round', 'Second qualifying round', 'Third qualifying round', 'Play-off round'][4 - plan.length + comp.data.qr])); return; }
  st.done = true; comp.data.qualified = winners;
  comp.data.dropped = comp.data.losers.slice(0, Math.min(comp.data.losers.length, comp.data.target || 0));
  legacyLeaguePhases(world, comp.y);
}
function legacyLeaguePhases(world, y) {
  const C = k => world.cont.comps.find(c => c.id === `${k}-${y}`);
  const all = ['ucl', 'uel', 'uecl'].map(C);
  if (!all.every(c => c && c.data.qualified) || all[0].data.lpBuilt) return;
  all[0].data.lpBuilt = true;
  const country = k => parseKey(k)[0];
  let carry = [];
  [['ucl', UCL_LP(y), 8], ['uel', UEL_LP(y), 8], ['uecl', UECL_LP(y), 6]].forEach(([key, dates, games], i) => {
    const comp = all[i];
    let keys = [...new Set([...comp.data.direct, ...carry, ...(i ? all[i - 1].data.dropped || [] : []), ...comp.data.qualified])];
    carry = keys.slice(36); keys = keys.slice(0, 36);
    comp.data.lp = keys;
    comp.stages.push(swissStage('League phase', keys, dates, games, country));
    comp.stages[comp.stages.length - 1].lp = true;
    prize(world, comp, keys, 'start');
    for (const k of keys) addPts(world, comp, k, key === 'ucl' ? 4 : 2);
  });
}

// Called when every European qualifying round of the season has finished: build the league phases (36 clubs
// each). Should a holder's place or an odd draw leave a phase one club over or short, the weakest qualifier
// drops to the next competition's phase, or the best play-off loser fills the gap.
function uefaLeaguePhases(world, y) {
  const C = k => world.cont.comps.find(c => c.id === `${k}-${y}`);
  const R = world.cont.uq[y];
  const country = k => parseKey(k)[0];
  const feed = id => (UEFA_FEEDS[id] || []).flatMap(([src, what, pick]) => feedPick(world, R[src], what, pick));
  const byStr = list => list.slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  let carry = [];
  for (const [key, dates, games, po] of [['ucl', UCL_LP(y), 8, ['ucl.4C', 'ucl.4L']], ['uel', UEL_LP(y), 8, ['uel.4M']], ['uecl', UECL_LP(y), 6, ['uecl.4C', 'uecl.4M']]]) {
    const comp = C(key);
    comp.stages[0].done = true;
    let keys = [...new Set([...comp.data.direct, ...carry, ...feed(`${key}.LP`)])];
    carry = [];
    if (keys.length > 36) {
      const extra = byStr(keys.filter(k => !comp.data.direct.includes(k))).slice(-(keys.length - 36));
      keys = keys.filter(k => !extra.includes(k)); carry = extra;
    }
    if (keys.length < 36) {
      const pool = byStr(po.flatMap(id => R[id].l).filter(k => !keys.includes(k)));
      keys.push(...pool.slice(0, 36 - keys.length));
    }
    comp.data.lp = keys; comp.data.qualified = keys;
    enter(world, comp, keys);
    comp.stages.push(swissStage('League phase', keys, dates, games, country));
    comp.stages[comp.stages.length - 1].lp = true;
    prize(world, comp, keys, 'start');
    for (const k of keys) addPts(world, comp, k, key === 'ucl' ? 4 : 2);
  }
  // Clubs now in a later competition's phase are no longer in the earlier one's lists (for entry counts).
}

function uefaNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  if (st.type === 'ko' && st.name === 'Qualifying') return uefaQualDone(world, comp);
  if (st.type === 'swiss') {
    const table = stageTable(st);
    comp.data.lpTable = table.map(r => r.key);
    table.forEach(r => comp.log.push(`League phase: ${r.pos}. ${name(r.key)}, ${r.pts} points`));
    const top8 = table.slice(0, 8).map(r => r.key), mid = table.slice(8, 24).map(r => r.key);
    comp.data.top8 = top8;
    for (const r of table.slice(8, 24)) addPts(world, comp, r.key, 0.5);
    for (const r of table.slice(0, 8)) addPts(world, comp, r.key, 1);
    prize(world, comp, mid, 'po');
    // 9th-16th seeded against 17th-24th.
    const pairs = mid.slice(0, 8).map((k, i) => [k, mid[15 - i]]);
    comp.stages.push(koStage('Knockout phase', koRound('Knockout play-off', pairs, koDates(comp, 'po'))));
    return;
  }
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
    if (comp.key === 'usc') return finish(world, comp, R.ties[0]);
    const winners = R.ties.map(t => t.winner);
    for (const k of winners) addPts(world, comp, k, 1);
    if (R.name === 'Knockout play-off') {
      // Seeds 1-8 against the play-off winners, the best seed against the weakest winner.
      const lpIdx = k => comp.data.lpTable.indexOf(k);
      const w = winners.slice().sort((a, b) => lpIdx(a) - lpIdx(b));
      const pairs = comp.data.top8.map((k, i) => [k, w[7 - i]]);
      const ordered = BRACKET8.map(i => pairs[i]);
      prize(world, comp, [...comp.data.top8, ...winners], 'r16');
      st.rounds.push(koRound('Round of 16', ordered, koDates(comp, 'r16')));
      return;
    }
    const nextName = { 'Round of 16': ['Quarter-finals', 'qf'], 'Quarter-finals': ['Semi-finals', 'sf'], 'Semi-finals': ['Final', 'f'] }[R.name];
    if (!nextName) return finish(world, comp, R.ties[0]);
    prize(world, comp, winners, nextName[1]);
    const pairs = [];
    for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
    st.rounds.push(koRound(nextName[0], pairs, koDates(comp, nextName[1]), { neutral: nextName[1] === 'f' }));
  }
}

// ---------- South America ----------

// The real allocation (2026): the champions' cup has 47 clubs. Brazil and Argentina send five to the group
// stage (league champions and cup winners among them) and two and one to the second stage; every other country
// two to the group stage, one to the second stage and one more to the first stage (the two best-ranked of
// them to the second stage instead), plus the two title holders. First stage: six clubs, three two-legged ties;
// second stage: sixteen; third stage: eight, whose four winners join the 28 in the groups and whose losers go
// to the second cup's groups. The second cup: six each from Brazil and Argentina straight to the groups, four
// from every other country in one-off ties between clubs of the same country.
function conmebolSeason(world, y) {
  const label = String(y);
  const lib = newComp(world, 'lib', 'CONMEBOL', y, label), sud = newComp(world, 'sud', 'CONMEBOL', y, label);
  const direct = [], s1 = [], s2 = [], sudDirect = [], sudFirst = [];
  const holders = [lastWinner(world, 'lib', y - 1), lastWinner(world, 'sud', y - 1)].filter(Boolean);
  const usedAll = new Set(holders);
  direct.push(...holders);
  const others = ranking(world, 'CONMEBOL', y - 2).map(r => r.code).filter(c => c !== 'BRA' && c !== 'ARG' && world.lite.c[c]);
  for (const code of confCountries('CONMEBOL')) {
    if (!world.lite.c[code]) continue;
    const t = taker(world, code, usedAll);
    if (code === 'BRA' || code === 'ARG') {
      // A missing title holder (the game's first season) leaves its place to Brazil, then Argentina.
      const spare = Math.max(0, 2 - holders.length - (code === 'ARG' ? 1 : 0));
      direct.push(...t.league(1), ...t.cup(), ...t.league(3 + Math.min(1, spare)));
      s2.push(...t.league(code === 'BRA' ? 2 : 1));
      sudDirect.push(...t.league(6));
    } else {
      direct.push(...t.league(2)); s2.push(...t.league(1));
      (others.indexOf(code) < 2 ? s2 : s1).push(...t.league(1));
      sudFirst.push(...t.league(4));
    }
  }
  enter(world, lib, [...direct, ...s1, ...s2]); enter(world, sud, [...sudDirect, ...sudFirst]);
  lib.data.direct = direct;
  lib.data.qs = [s1, s2, []];
  lib.data.qr = 0;
  lib.data.qdates = [[[2, 4], [2, 11]], [[2, 18], [2, 25]], [[3, 4], [3, 11]]].map(p => p.map(md => onDay(y, md, WED)));
  lib.stages.push({ type: 'ko', name: 'Qualifying', rounds: [], done: false });
  libQualRound(world, lib, []);
  // The second cup's first stage: one-off ties between clubs of the same country.
  sud.data.direct = sudDirect;
  const pairs = [];
  const byCountry = {};
  for (const k of sudFirst) (byCountry[parseKey(k)[0]] = byCountry[parseKey(k)[0]] || []).push(k);
  for (const list of Object.values(byCountry)) { const l = shuffle(list.slice()); for (let i = 0; i + 1 < l.length; i += 2) pairs.push([l[i], l[i + 1]]); }
  sud.stages.push(koStage('First stage', koRound('First stage', pairs, [onDay(y, [3, 4], WED)])));
}
// The next qualifying stage of the champions' cup: its own entrants plus the last stage's winners.
function libQualRound(world, lib, winners) {
  const names = ['First stage', 'Second stage', 'Third stage'];
  while (lib.data.qr < 3) {
    const pool = [...lib.data.qs[lib.data.qr], ...winners];
    if (pool.length >= 2) {
      const { pairs, bye } = uefaPairs(world, pool);
      lib.data.byes = bye;
      lib.stages[0].rounds.push(koRound(names[lib.data.qr], pairs, lib.data.qdates[lib.data.qr]));
      return true;
    }
    winners = pool; lib.data.qr++;
  }
  return false;
}
const SA_GROUP_DATES = (y, w) => [[4, 1], [4, 8], [4, 22], [5, 6], [5, 13], [5, 27]].map(md => onDay(y, md, w));
const groupNames = n => Array.from({ length: n }, (_, i) => `Group ${String.fromCharCode(65 + i)}`);
function potGroups(world, keys, n) {
  const sorted = keys.slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  const per = Math.ceil(sorted.length / n);
  const groups = Array.from({ length: n }, () => []);
  for (let pot = 0; pot < per; pot++) {
    const slice = shuffle(sorted.slice(pot * n, pot * n + n));
    slice.forEach((k, i) => groups[i].push(k));
  }
  return groups;
}
function libGroups(world, lib) {
  const keys = [...lib.data.direct, ...lib.data.qualified];
  lib.stages.push(rrStage('Group stage', potGroups(world, keys, 8), SA_GROUP_DATES(lib.y, WED), true, { names: groupNames(8) }));
  for (const k of keys) addPts(world, lib, k, 2);
}
function sudGroups(world, sud) {
  const lib = world.cont.comps.find(c => c.id === `lib-${sud.y}`);
  const extra = (lib && lib.data.dropped) || [];
  let keys = [...sud.data.direct, ...sud.data.qualified, ...extra];
  if (keys.length > 32) keys = keys.slice(0, 32);
  sud.stages.push(rrStage('Group stage', potGroups(world, keys, 8), SA_GROUP_DATES(sud.y, THU), true, { names: groupNames(8) }));
  for (const k of keys) addPts(world, sud, k, 1);
}
const SA_KO = { lib: { r16: [[8, 12], [8, 19]], qf: [[9, 16], [9, 23]], sf: [[10, 21], [10, 28]], f: [[11, 28]], wd: WED }, sud: { po: [[7, 15], [7, 22]], r16: [[8, 13], [8, 20]], qf: [[9, 17], [9, 24]], sf: [[10, 22], [10, 29]], f: [[11, 21]], wd: THU } };
const saDates = (comp, k) => SA_KO[comp.key][k].map(md => onDay(comp.y, md, k === 'f' ? SAT : SA_KO[comp.key].wd));

function groupOutcome(st) {
  return st.groups.map((_, gi) => stageTable(st, gi));
}
function conmebolNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  if (st.type === 'ko' && (st.name === 'Qualifying' || st.name === 'First stage')) {
    const R = st.rounds[st.rounds.length - 1];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
    if (st.name === 'First stage') { st.done = true; comp.data.qualified = R.ties.map(t => t.winner); return maybeSudGroups(world, comp.y); }
    const winners = [...(comp.data.byes || []), ...R.ties.map(t => t.winner)];
    comp.data.byes = [];
    if (R.name === 'Third stage') comp.data.dropped = R.ties.map(t => t.loser);
    comp.data.qr++;
    if (!comp.data.qs) {
      // A save from before the real stages: carry on with its own plan.
      if (comp.data.qr < comp.data.qplan.length) { st.rounds.push(qualRound(world, comp, winners, comp.data.qplan[comp.data.qr], comp.data.qdates[comp.data.qr], ['First stage', 'Second stage', 'Third stage'][3 - comp.data.qplan.length + comp.data.qr])); return; }
    } else if (comp.data.qr < 3 && libQualRound(world, comp, winners)) return;
    st.done = true; comp.data.qualified = winners;
    libGroups(world, comp);
    return maybeSudGroups(world, comp.y);
  }
  if (st.type === 'rr') {
    const tables = groupOutcome(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
    const firsts = rankRows(tables.map(t => t[0])).map(r => r.key), seconds = rankRows(tables.map(t => t[1])).map(r => r.key);
    for (const k of [...firsts, ...seconds]) addPts(world, comp, k, 1);
    if (comp.key === 'lib') {
      comp.data.thirds = tables.map(t => t[2] && t[2].key).filter(Boolean);
      comp.stages.push(koStage('Knockout stage', koRound('Round of 16', firsts.map((k, i) => [k, seconds[7 - i]]), saDates(comp, 'r16'))));
    } else {
      comp.data.firsts = firsts;
      comp.data.seconds = seconds;
      comp.data.wait = 'thirds';
      maybeSudPlayoff(world, comp.y);
    }
    return;
  }
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
    const winners = R.ties.map(t => t.winner);
    for (const k of winners) addPts(world, comp, k, 1);
    if (R.name === 'Knockout play-off') {
      st.rounds.push(koRound('Round of 16', comp.data.firsts.map((k, i) => [k, winners[7 - i] || winners[0]]), saDates(comp, 'r16')));
      return;
    }
    const nx = { 'Round of 16': ['Quarter-finals', 'qf'], 'Quarter-finals': ['Semi-finals', 'sf'], 'Semi-finals': ['Final', 'f'] }[R.name];
    if (!nx) return finish(world, comp, R.ties[0]);
    const pairs = [];
    for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
    st.rounds.push(koRound(nx[0], pairs, saDates(comp, nx[1]), { neutral: nx[1] === 'f' }));
  }
}
function maybeSudGroups(world, y) {
  const lib = world.cont.comps.find(c => c.id === `lib-${y}`), sud = world.cont.comps.find(c => c.id === `sud-${y}`);
  if (!lib || !sud || sud.stages.some(s => s.type === 'rr')) return;
  const libQ = lib.stages[0];
  const sudFirst = sud.stages[0];
  if ((libQ && libQ.type === 'ko' && !libQ.done) || !sudFirst.done) return;
  sudGroups(world, sud);
}
function maybeSudPlayoff(world, y) {
  const lib = world.cont.comps.find(c => c.id === `lib-${y}`), sud = world.cont.comps.find(c => c.id === `sud-${y}`);
  if (!lib || !sud || sud.data.wait !== 'thirds' || !lib.data.thirds) return;
  sud.data.wait = null;
  const thirds = lib.data.thirds;
  const pairs = sud.data.seconds.map((k, i) => [k, thirds[i % thirds.length]]);
  sud.stages.push(koStage('Knockout stage', koRound('Knockout play-off', pairs, saDates(sud, 'po'))));
}

// ---------- North and Central America ----------

// The Central American cup (real 2025 format): 20 clubs (Costa Rica 4; Honduras, Guatemala, El Salvador,
// Panama and Nicaragua 3 each; Belize 1). Four groups, each club playing the others once;
// the top two reach two-legged quarter-finals; the quarter-final losers meet in a two-legged play-in, whose
// winners join the finalists and semi-finalists in the champions' cup (six places).
// The Caribbean cup (real 2025 format): the Dominican Republic 3, Jamaica 2, Trinidad and Tobago 2, Haiti 1 and
// Suriname 1 (Barbados's place, which comes through the regional shield, is not modelled): two groups, home and
// away; the group winners and runners-up play two-legged semi-finals, then the final and a third-place
// play-off; the top three qualify.
export const CENTRAL_PLACES = { CRC: 4, HON: 3, GUA: 3, SLV: 3, PAN: 3, NCA: 3, BLZ: 1 };
export const CARIBBEAN_PLACES = { DOM: 3, JAM: 2, TRI: 2, HAI: 1, SUR: 1 };
function centralSeason(world, y) {
  const cac = newComp(world, 'cac', 'CONCACAF', y, String(y));
  const keys = [];
  for (const [code, n] of Object.entries(CENTRAL_PLACES)) if (world.lite.c[code]) keys.push(...taker(world, code, new Set()).league(n));
  enter(world, cac, keys);
  const groups = potGroups(world, keys, 4);
  cac.stages.push(rrStage('Group stage', groups, [[7, 29], [8, 5], [8, 12], [8, 19], [8, 26]].map(md => onDay(y, md, TUE)), false, { names: groupNames(4) }));
  const cbc = newComp(world, 'cbc', 'CONCACAF', y, String(y));
  const ck = [];
  for (const [code, n] of Object.entries(CARIBBEAN_PLACES)) if (world.lite.c[code]) ck.push(...taker(world, code, new Set()).league(n));
  enter(world, cbc, ck);
  const cg = potGroups(world, ck, 2);
  cbc.stages.push(rrStage('Group stage', cg, [[8, 19], [8, 23], [8, 26], [8, 30], [9, 2], [9, 6], [9, 9], [9, 13], [9, 16], [9, 20]].map(md => dayOf(y, md)), true, { names: groupNames(2) }));
}
const dayOf = (y, md) => onDay(y, md);
const CAC_KO = { qf: [[9, 22], [9, 29]], sf: [[10, 20], [10, 27]], f: [[12, 1], [12, 8]] };
const CBC_KO = { sf: [[10, 21], [10, 28]], f: [[11, 25], [12, 2]] };

function championsCupSeason(world, y) {
  const prev = id => world.cont.comps.find(c => c.id === id) || null;
  const ccc = newComp(world, 'ccc', 'CONCACAF', y, String(y));
  const keys = [], priority = [];
  // The real allocation: Leagues Cup 3, Mexico 6 (each split-season tournament's winner and runner-up, then the
  // best of the overall table), the North American league 5 (play-off champions, then the overall table), the US
  // open cup winners 1, the Canadian championship winners 1, the Canadian league 2 (play-off champions and the
  // regular-season winners), the Central American cup 6 and the Caribbean cup 3. A club that has already
  // qualified passes its place on (the Canadian championship's to its runner-up, the others down the tables).
  const lgc = prev(`lgc-${y - 1}`);
  const fromLgc = lgc && lgc.data.toCC ? lgc.data.toCC.slice(0, 3) : [];
  const used = new Set(fromLgc);
  const extra = 3 - fromLgc.length;
  const mx = taker(world, 'MEX', used), mxf = finishOrder(world, 'MEX').finals;
  const mexChamps = [];
  const mex = [];
  for (const f of mxf) for (const [i, k] of f.entries()) if (k && !used.has(k)) { used.add(k); mex.push(k); if (i === 0) mexChamps.push(k); }
  mex.push(...mx.league(6 + Math.ceil(extra / 2) - mex.length));
  const ut = taker(world, 'USA', used);
  const usa = ut.league(5 + Math.floor(extra / 2));
  const oc = prev(`usoc-${y - 1}`);
  const ocQ = oc && oc.winner ? [oc.winner, oc.runnerUp].filter(k => k && !used.has(k)).slice(0, 1) : [];
  ocQ.forEach(k => used.add(k));
  usa.push(...(ocQ.length ? ocQ : ut.league(1)));
  const cch = prev(`cch-${y - 1}`);
  const canChamp = cch && cch.winner ? [cch.winner, cch.runnerUp].filter(k => k && !used.has(k)).slice(0, 1) : [];
  canChamp.forEach(k => used.add(k));
  const can = world.lite.c.CAN ? taker(world, 'CAN', used).league(3 - canChamp.length) : [];
  const cac = prev(`cac-${y - 1}`), cbc = prev(`cbc-${y - 1}`);
  const cacQ = cac && cac.data.toCC ? cac.data.toCC : taker(world, 'CRC', new Set()).league(2).concat(taker(world, 'PAN', new Set()).league(2), taker(world, 'HON', new Set()).league(1), taker(world, 'GUA', new Set()).league(1));
  const cbcQ = cbc && cbc.data.toCC ? cbc.data.toCC : taker(world, 'JAM', new Set()).league(2).concat(taker(world, 'TRI', new Set()).league(1));
  keys.push(...fromLgc, ...mex, ...usa, ...canChamp, ...can, ...cacQ, ...cbcQ);
  // Byes to the round of 16: the Leagues Cup, North American league, Central American cup and Caribbean cup
  // champions, and the Mexican tournament champion higher in the overall table.
  const mxOrder = finishOrder(world, 'MEX').order;
  const bestMx = mexChamps.sort((a, b) => mxOrder.indexOf(a) - mxOrder.indexOf(b))[0] || mex[0];
  priority.push(...(fromLgc.length ? [fromLgc[0]] : []), usa[0], bestMx, cacQ[0], cbcQ[0], mex[1], usa[1]);
  enter(world, ccc, keys);
  // Five byes for 27 clubs; any other number of entrants gets as many byes as leave a round of 16.
  const nb = Math.max(0, Math.min(16, 32 - keys.length));
  const byes = [...new Set([...priority.filter(k => k && keys.includes(k)), ...keys.slice().sort((a, b) => strOf(world, b) - strOf(world, a))])].slice(0, nb);
  const rest = keys.filter(k => !byes.includes(k)).sort((a, b) => strOf(world, b) - strOf(world, a));
  ccc.data.byes = byes;
  ccc.stages.push(koStage('Knockout stage', koRound('Round one', seededPairs(rest), [[2, 3], [2, 10]].map(md => onDay(y, md, WED)))));
}
// The Leagues Cup (August-September): all 18 Mexican clubs and the top 18 North American league clubs. Phase One:
// each club plays the three clubs of the other league in its ranking pod; a level match goes straight to
// penalties (3 points for a win, 2 for a shoot-out win, 1 for a shoot-out loss), with a table for each league.
// The top four of each meet in one-off knockouts (no extra time); the top three go to the champions' cup.
function leaguesCupSeason(world, y) {
  if (!world.lite.c.MEX || !world.lite.c.USA) return;
  const mx = taker(world, 'MEX', new Set()).league(18), us = taker(world, 'USA', new Set()).league(18);
  const n = Math.min(mx.length, us.length) - (Math.min(mx.length, us.length) % 3);
  const comp = newComp(world, 'lgc', 'CONCACAF', y, String(y));
  enter(world, comp, [...us.slice(0, n), ...mx.slice(0, n)]);
  const days = [[8, 4], [8, 8], [8, 12]].map(md => onDay(y, md));
  const fx = [];
  for (let k = 0; k < n; k += 3) for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
    const a = us[k + i], b = mx[k + (i + r) % 3];
    fx.push((i + r) % 2 ? [days[r], b, a, -1, -1, -1] : [days[r], a, b, -1, -1, -1]);
  }
  fx.sort((p, q) => p[0] - q[0]);
  comp.stages.push({ type: 'rr', name: 'Phase One', groups: [us.slice(0, n), mx.slice(0, n)], names: ['North American league table', 'Mexican league table'], fx, cross: true, noDraw: true, done: false });
}
function leaguesCupNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  const rule = { noET: true };
  if (st.type === 'rr') {
    const U = stageTable(st, 0), M = stageTable(st, 1);
    [['North American league', U], ['Mexican league', M]].forEach(([nm, rows]) => comp.log.push(`Phase One, ${nm} table: ${rows.slice(0, 6).map(r => `${r.pos}. ${name(r.key)} ${r.pts}`).join(', ')}`));
    const u = U.slice(0, 4).map(r => r.key), m = M.slice(0, 4).map(r => r.key);
    comp.stages.push(koStage('Knockout rounds', koRound('Quarter-finals', [[u[0], m[3]], [m[0], u[3]], [u[1], m[2]], [m[1], u[2]]], [onDay(comp.y, [8, 25], TUE)], { rule })));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  if (R.name === 'Quarter-finals') { const w = R.ties.map(t => t.winner); st.rounds.push(koRound('Semi-finals', [[w[0], w[1]], [w[2], w[3]]], [onDay(comp.y, [9, 1], TUE)], { rule })); return; }
  if (R.name === 'Semi-finals') { comp.data.sf = R.ties.map(t => [t.winner, t.loser]); st.rounds.push(koRound('Third-place match', [[R.ties[0].loser, R.ties[1].loser]], [onDay(comp.y, [9, 5])], { rule })); return; }
  if (R.name === 'Third-place match') { comp.data.third = R.ties[0].winner; st.rounds.push(koRound('Final', [[comp.data.sf[0][0], comp.data.sf[1][0]]], [onDay(comp.y, [9, 6])], { rule })); return; }
  comp.data.toCC = [R.ties[0].winner, R.ties[0].loser, comp.data.third];
  return finish(world, comp, R.ties[0]);
}

// The Canadian championship (late April to September): the North American league's Canadian clubs and the Canadian
// league's clubs. A one-off preliminary round for the lowest six, two-legged quarter-finals and semi-finals, and a
// one-off final at the higher seed. Its winners (or, if already qualified, runners-up) go to the champions' cup.
const CANADIAN_TOWNS = ['Montreal', 'Toronto', 'Vancouver'];
function canChampSeason(world, y) {
  if (!world.lite.c.CAN) return;
  const U = world.lite.c.USA;
  const mls = U ? finishOrder(world, 'USA').order.filter(k => { const c = U.clubs[parseKey(k)[1]]; return c && CANADIAN_TOWNS.includes(c.town); }) : [];
  const seeds = [...mls, ...finishOrder(world, 'CAN').order];
  if (seeds.length < 4) return;
  const comp = newComp(world, 'cch', 'CONCACAF', y, String(y));
  comp.noCoef = true;
  enter(world, comp, seeds);
  comp.data.seeds = seeds;
  const P = seeds.length >= 8 ? 8 : 4, pre = Math.min(seeds.length - P, P) * 2;
  if (pre > 0) {
    comp.data.byes = seeds.slice(0, seeds.length - pre);
    comp.stages.push(koStage('Knockout rounds', koRound('Preliminary round', seededPairs(seeds.slice(seeds.length - pre)), [onDay(y, [4, 29], WED)])));
  } else comp.stages.push(koStage('Knockout rounds', koRound(P === 8 ? 'Quarter-finals' : 'Semi-finals', seededPairs(seeds.slice(0, P)), P === 8 ? [onDay(y, [5, 13], WED), onDay(y, [5, 20], WED)] : [onDay(y, [7, 8], WED), onDay(y, [8, 12], WED)])));
}
function canChampNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const R = st.rounds[st.rounds.length - 1], y = comp.y, name = k => clubName(world, k);
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const seed = k => comp.data.seeds.indexOf(k);
  const w = R.ties.map(t => t.winner);
  if (R.name === 'Preliminary round') { const pool = [...comp.data.byes, ...w].sort((a, b) => seed(a) - seed(b)); st.rounds.push(koRound('Quarter-finals', seededPairs(pool), [onDay(y, [5, 13], WED), onDay(y, [5, 20], WED)])); return; }
  if (R.name === 'Quarter-finals') { st.rounds.push(koRound('Semi-finals', [[w[0], w[3]], [w[1], w[2]]].map(p => p.sort((a, b) => seed(a) - seed(b))), [onDay(y, [7, 8], WED), onDay(y, [8, 12], WED)])); return; }
  if (R.name === 'Semi-finals') { st.rounds.push(koRound('Final', [w.slice().sort((a, b) => seed(a) - seed(b))], [onDay(y, [9, 16], WED)])); return; }
  return finish(world, comp, R.ties[0]);
}

// The US open cup (real 2027 format, April to December, one-off ties with extra time and penalties): the North
// American league's 27 US-based clubs, the USL's clubs and MLS Next Pro's independent clubs. The five USL seeds (its second level's play-off
// champions and the next four in its table) join the league clubs in the round of 64; the other USL clubs start
// in the first round (here only the ten weakest have to play in it, the amateur and reserve sides that fill
// the real first round not being modelled). Its winners (or runners-up, if the winners are already in) go to
// the champions' cup.
function openCupSeason(world, y) {
  const U = world.lite.c.USA, S = world.lite.c.USL;
  if (!U) return;
  const mls = finishOrder(world, 'USA').order.filter(k => { const c = U.clubs[parseKey(k)[1]]; return c && !CANADIAN_TOWNS.includes(c.town); });
  const uslTop = S ? finishOrder(world, 'USL').order : [];
  const uslLow = S ? Object.values(S.clubs).filter(c => c.t === 1).sort((a, b) => b.str - a.str).map(c => ckey('USL', c.id)) : [];
  // MLS Next Pro's independent clubs (not the second teams, which the real cup leaves out) start in the first round.
  const N = world.lite.c.MNP;
  const mnp = N ? Object.values(N.clubs).filter(c => !c.pa && !CANADIAN_TOWNS.includes(c.town)).sort((a, b) => b.str - a.str).map(c => ckey('MNP', c.id)) : [];
  const seeded = uslTop.slice(0, 5), rest = [...uslTop.slice(5), ...uslLow, ...mnp];
  const comp = newComp(world, 'usoc', 'CONCACAF', y, String(y));
  comp.noCoef = true;
  enter(world, comp, [...mls, ...uslTop, ...uslLow, ...mnp]);
  const need = Math.max(0, mls.length + seeded.length + rest.length - 64);
  const playing = rest.slice(rest.length - need * 2);
  comp.data.waiting = [...mls, ...seeded, ...rest.slice(0, rest.length - need * 2)];
  comp.data.tierOf = Object.fromEntries([...mls.map(k => [k, 0]), ...uslTop.map(k => [k, 1]), ...uslLow.map(k => [k, 2]), ...mnp.map(k => [k, 2])]);
  if (playing.length) comp.stages.push(koStage('Knockout rounds', koRound('First round', drawPairs(playing), [onDay(y, [4, 14], TUE)])));
  else { comp.stages.push(koStage('Knockout rounds', openCupRound(comp, 'Round of 64', comp.data.waiting, y))); comp.data.waiting = []; }
}
const USOC_DATES = { 'Round of 64': [7, 8], 'Round of 32': [9, 15], 'Round of 16': [10, 20], 'Quarter-finals': [11, 24], 'Semi-finals': [12, 1], Final: [12, 15] };
function openCupRound(comp, name, pool, y) {
  // Drawn at random; the lower-division club is at home.
  const pairs = drawPairs(pool).map(([a, b]) => ((comp.data.tierOf[a] || 0) < (comp.data.tierOf[b] || 0) ? [b, a] : [a, b]));
  return koRound(name, pairs, [onDay(y, USOC_DATES[name], WED)]);
}
function openCupNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1], R = st.rounds[st.rounds.length - 1], name = k => clubName(world, k);
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const w = R.ties.map(t => t.winner);
  const nx = { 'First round': 'Round of 64', 'Round of 64': 'Round of 32', 'Round of 32': 'Round of 16', 'Round of 16': 'Quarter-finals', 'Quarter-finals': 'Semi-finals', 'Semi-finals': 'Final' }[R.name];
  if (!nx) return finish(world, comp, R.ties[0]);
  const pool = R.name === 'First round' ? [...comp.data.waiting, ...w] : w;
  comp.data.waiting = [];
  st.rounds.push(openCupRound(comp, nx, pool, comp.y));
}

const CCC_KO = { r16: [[3, 3], [3, 10]], qf: [[4, 7], [4, 14]], sf: [[4, 28], [5, 5]], f: [[5, 30]] };

function concacafNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  const R = st.type === 'ko' ? st.rounds[st.rounds.length - 1] : { ties: [] };
  R.ties.forEach(t => comp.log.push(`${R.name}${t.playin ? ' (play-in)' : t.third ? ' (third place)' : ''}: ${tieSummary(name, t)}`));
  const winners = R.ties.map(t => t.winner);
  const dates = (tab, k, w = TUE) => tab[k].map(md => onDay(comp.y, md, k === 'f' && comp.key === 'ccc' ? SAT : w));
  const pairUp = list => { const out = []; for (let i = 0; i + 1 < list.length; i += 2) out.push([list[i], list[i + 1]]); return out; };
  if (comp.key === 'ccc') {
    if (R.name === 'Round one') {
      const all = [...comp.data.byes, ...winners];
      const s = all.slice().sort((a, b) => (comp.data.byes.includes(b) - comp.data.byes.includes(a)) || strOf(world, b) - strOf(world, a));
      st.rounds.push(koRound('Round of 16', BRACKET8.map(i => [s[i], s[15 - i]]).filter(p => p[0] && p[1]), dates(CCC_KO, 'r16', WED)));
      return;
    }
    const nx = { 'Round of 16': ['Quarter-finals', 'qf'], 'Quarter-finals': ['Semi-finals', 'sf'], 'Semi-finals': ['Final', 'f'] }[R.name];
    if (!nx) return finish(world, comp, R.ties[0]);
    st.rounds.push(koRound(nx[0], pairUp(winners), dates(CCC_KO, nx[1], WED)));
    return;
  }
  if (comp.key === 'cac') {
    // A save from before the group format: its round of 16 leads into the quarter-finals.
    if (R.name === 'Round of 16') { st.rounds.push(koRound('Quarter-finals', pairUp(winners), dates(CAC_KO, 'qf'))); return; }
    if (st.type === 'rr') {
      const tables = groupOutcome(st);
      tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
      const f = tables.map(t => t[0].key), s2 = tables.map(t => t[1].key);
      comp.stages.push(koStage('Knockout stage', koRound('Quarter-finals', [[f[0], s2[1]], [f[1], s2[0]], [f[2], s2[3]], [f[3], s2[2]]], dates(CAC_KO, 'qf'))));
      return;
    }
    if (R.name === 'Quarter-finals') {
      // Semi-finals for the winners; a play-in for the losers, on the same dates.
      const l = R.ties.map(t => t.loser);
      const round = koRound('Semi-finals and play-in', [...pairUp(winners), [l[0], l[1]], [l[2], l[3]]], dates(CAC_KO, 'sf'));
      round.ties.forEach((t, i) => { t.playin = i >= 2; });
      st.rounds.push(round);
      return;
    }
    if (R.name === 'Semi-finals and play-in') {
      const sf = R.ties.filter(t => !t.playin), pi = R.ties.filter(t => t.playin);
      comp.data.sfLosers = sf.map(t => t.loser); comp.data.playIn = pi.map(t => t.winner);
      st.rounds.push(koRound('Final', [sf.map(t => t.winner)], dates(CAC_KO, 'f')));
      return;
    }
    comp.data.toCC = [R.ties[0].winner, R.ties[0].loser, ...(comp.data.sfLosers || []), ...(comp.data.playIn || [])];
    return finish(world, comp, R.ties[0]);
  }
  if (comp.key === 'cbc') {
    if (st.type === 'rr') {
      const tables = groupOutcome(st);
      tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
      const f = tables.map(t => t[0].key), s2 = tables.map(t => t[1] && t[1].key);
      comp.stages.push(koStage('Knockout stage', koRound('Semi-finals', [[f[0], s2[1]], [f[1], s2[0]]].filter(p => p[0] && p[1]), dates(CBC_KO, 'sf'))));
      return;
    }
    if (R.name === 'Quarter-finals') { st.rounds.push(koRound('Semi-finals', pairUp(winners), dates(CBC_KO, 'sf'))); return; }
    if (R.name === 'Semi-finals') {
      const round = koRound('Final and third-place play-off', [winners, R.ties.map(t => t.loser)].filter(p => p.length === 2), dates(CBC_KO, 'f'));
      round.ties.forEach((t, i) => { t.third = i === 1; });
      st.rounds.push(round);
      return;
    }
    const fin = R.ties.find(t => !t.third), third = R.ties.find(t => t.third);
    comp.data.toCC = [fin.winner, fin.loser, ...(third ? [third.winner] : [])];
    return finish(world, comp, fin);
  }
}

// ---------- Asia ----------

const AFC_WEST = new Set(['KSA', 'IRN', 'QAT', 'UAE', 'UZB', 'IRQ', 'JOR', 'KUW', 'BHR', 'OMA', 'IND']);
// The real 2026-27 format: 16 clubs in each region's league stage. By rank within the region, associations get
// 4, 3, 3, 2, 1, 1 and 0 league-stage places (14) and 1, 1, 0, 0, 1, 0 and 1 preliminary places; the four
// preliminary clubs play one-off ties, the two winners joining the league stage and the losers going to the
// second competition. Last season's second-competition winners take one of their country's places. The second
// competition: 16 clubs a region in four groups (cup winners and the next league clubs, plus the losers).
const ACLE_DIRECT = [4, 3, 3, 2, 1, 1, 0], ACLE_PRELIM = [1, 1, 0, 0, 1, 0, 1];
// One country's places from the ranked list of associations: league stage, preliminary, and second competition.
export function afcPlaces(rank, code) {
  const reg = rank.filter(c => AFC_WEST.has(c) === AFC_WEST.has(code)), i = reg.indexOf(code);
  if (i < 0) return { direct: 0, prelim: 0, cup: 0, extra: 0 };
  let extra = 0;
  for (let k = 0, n = Math.min(14, reg.length); n < 14 && k < reg.length * 3; k++, n++) if (k % reg.length === i) extra++;
  return { direct: ACLE_DIRECT[i] || 0, prelim: ACLE_PRELIM[i] || 0, cup: i < 14 ? 1 : 0, extra };
}
function afcSeason(world, y) {
  const label = seasonLabel(y);
  const rank = ranking(world, 'AFC', y - 2).map(r => r.code).filter(c => world.lite.c[c]);
  const elite = newComp(world, 'acle', 'AFC', y, label), two = newComp(world, 'acl2', 'AFC', y, label);
  const regions = { West: rank.filter(c => AFC_WEST.has(c)), East: rank.filter(c => !AFC_WEST.has(c)) };
  const two2 = lastWinner(world, 'acl2', y - 1);
  const D = {}, P = {}, T = {};
  for (const [reg, codes] of Object.entries(regions)) {
    const used = new Set();
    const takers = Object.fromEntries(codes.map(c => [c, taker(world, c, used)]));
    const d = [], p = [];
    codes.forEach((c, i) => { d.push(...takers[c].league(ACLE_DIRECT[i] || 0)); p.push(...takers[c].league(ACLE_PRELIM[i] || 0)); });
    if (two2 && codes.includes(parseKey(two2)[0]) && !d.includes(two2) && !p.includes(two2)) {
      const same = d.filter(k => parseKey(k)[0] === parseKey(two2)[0]);
      const out = same.length ? same[same.length - 1] : d[d.length - 1];
      d.splice(d.indexOf(out), 1, two2); used.add(two2);
    }
    D[reg] = d; P[reg] = p;
    const t = [];
    codes.forEach(c => t.push(...takers[c].cup()));
    for (let i = 0; t.length < 14 && i < codes.length * 3; i++) t.push(...takers[codes[i % codes.length]].league(1));
    T[reg] = t.slice(0, 14);
  }
  enter(world, elite, [...D.West, ...D.East, ...P.West, ...P.East]); enter(world, two, [...T.West, ...T.East]);
  elite.data.D = D; two.data.T = T;
  const sortS = l => l.slice().sort((a, b) => strOf(world, b) - strOf(world, a));
  const pw = sortS(P.West), pe = sortS(P.East);
  const ties = [[pw[0], pw[3]], [pw[1], pw[2]], [pe[0], pe[3]], [pe[1], pe[2]]].filter(x => x[0] && x[1]);
  if (ties.length) elite.stages.push(koStage('Preliminary stage', koRound('Preliminary stage', ties, [onDay(y, [8, 11], TUE)])));
  else afcProper(world, elite, two, [], []);
}
// The league stage (two regions) and the second competition's groups, once the preliminary ties are over.
function afcProper(world, elite, two, winners, losers) {
  const y = elite.y, D = elite.data.D, T = two.data.T, reg = k => (AFC_WEST.has(parseKey(k)[0]) ? 'West' : 'East');
  const W = [...D.West, ...winners.filter(k => reg(k) === 'West')], E = [...D.East, ...winners.filter(k => reg(k) === 'East')];
  const tw = [...T.West, ...losers.filter(k => reg(k) === 'West')], te = [...T.East, ...losers.filter(k => reg(k) === 'East')];
  if (losers.length) enter(world, two, losers);
  const lp = [[9, 15], [9, 29], [10, 20], [11, 3], [11, 24], [12, 8], [2, 9, 1], [2, 16, 1]].map(md => onDay(y, md, TUE));
  const country = k => parseKey(k)[0];
  const w = swissStage('League phase West', W, lp, 8, country), e = swissStage('League phase East', E, lp.map(d => d + 1), 8, country);
  elite.stages.push({ type: 'swiss', name: 'League phase', groups: [W, E], names: ['West', 'East'], fx: [...w.fx, ...e.fx.map(f => { f[5] = 1; return f; })].sort((p, q) => p[0] - q[0]), done: false });
  const gd = [[9, 16], [9, 30], [10, 21], [11, 4], [11, 25], [12, 9]].map(md => onDay(y, md, WED));
  two.stages.push(rrStage('Group stage', [...potGroups(world, tw, 4), ...potGroups(world, te, 4)], gd, true, { names: ['Group A (West)', 'Group B (West)', 'Group C (West)', 'Group D (West)', 'Group E (East)', 'Group F (East)', 'Group G (East)', 'Group H (East)'] }));
}
const ACLE_KO = { r16: [[3, 2, 1], [3, 9, 1]], qf: [[4, 17, 1]], sf: [[4, 21, 1]], f: [[4, 24, 1]] };
const ACL2_KO = { r16: [[2, 10, 1], [2, 17, 1]], qf: [[3, 3, 1], [3, 10, 1]], sf: [[4, 7, 1], [4, 14, 1]], f: [[5, 15, 1]] };
function afcNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  const dates = (tab, k) => tab[k].map(md => onDay(comp.y, md, comp.key === 'acle' ? (k === 'r16' ? TUE : undefined) : (k === 'f' ? SAT : WED)));
  if (st.type === 'ko' && st.name === 'Preliminary stage') {
    const R = st.rounds[0];
    R.ties.forEach(t => comp.log.push(`Preliminary stage: ${tieSummary(name, t)}`));
    st.done = true;
    const two = world.cont.comps.find(c => c.id === `acl2-${comp.y}`);
    return afcProper(world, comp, two, R.ties.map(t => t.winner), R.ties.map(t => t.loser));
  }
  if (st.type === 'swiss') {
    const W = stageTable(st, 0), E = stageTable(st, 1);
    [['West', W], ['East', E]].forEach(([n, rows]) => comp.log.push(`League phase ${n}: ${rows.map(r => `${r.pos}. ${name(r.key)} ${r.pts}`).join(', ')}`));
    const pairs = [...W.slice(0, 8), ...E.slice(0, 8)].map(r => r.key);
    const reg = list => BRACKET8.map(i => [list[i], list[7 - i]]).filter((p, i, arr) => arr.findIndex(q => q[0] === p[1]) < 0).slice(0, 4);
    const west = W.slice(0, 8).map(r => r.key), east = E.slice(0, 8).map(r => r.key);
    void pairs; void reg;
    const r16 = [[west[0], west[7]], [west[3], west[4]], [west[1], west[6]], [west[2], west[5]], [east[0], east[7]], [east[3], east[4]], [east[1], east[6]], [east[2], east[5]]].filter(p => p[0] && p[1]);
    for (const k of [...west, ...east]) addPts(world, comp, k, 1);
    comp.stages.push(koStage('Knockout stage', koRound('Round of 16', r16, dates(ACLE_KO, 'r16'))));
    return;
  }
  if (st.type === 'rr') {
    const tables = groupOutcome(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
    const f = tables.map(t => t[0].key), s = tables.map(t => t[1].key);
    for (const k of [...f, ...s]) addPts(world, comp, k, 1);
    const r16 = [[f[0], s[1]], [f[1], s[0]], [f[2], s[3]], [f[3], s[2]], [f[4], s[5]], [f[5], s[4]], [f[6], s[7]], [f[7], s[6]]];
    comp.stages.push(koStage('Knockout stage', koRound('Round of 16', r16, dates(ACL2_KO, 'r16'))));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const winners = R.ties.map(t => t.winner);
  for (const k of winners) addPts(world, comp, k, 1);
  const nx = { 'Round of 16': ['Quarter-finals', 'qf'], 'Quarter-finals': ['Semi-finals', 'sf'], 'Semi-finals': ['Final', 'f'] }[R.name];
  if (!nx) return finish(world, comp, R.ties[0]);
  const pairs = [];
  for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
  // The elite league's finals are one-off matches at a single venue.
  const neutral = comp.key === 'acle' || nx[1] === 'f';
  st.rounds.push(koRound(nx[0], pairs, dates(comp.key === 'acle' ? ACLE_KO : ACL2_KO, nx[1]), { neutral }));
}

// ---------- Africa ----------

function cafSeason(world, y) {
  const label = seasonLabel(y);
  const rank = ranking(world, 'CAF', y - 2).map(r => r.code).filter(c => world.lite.c[c]);
  const cl = newComp(world, 'cafcl', 'CAF', y, label), cc = newComp(world, 'cafcc', 'CAF', y, label);
  const A = [], B = [];
  rank.forEach((c, i) => {
    const t = taker(world, c, new Set());
    A.push(...t.league(i < 12 ? 2 : 1));
    B.push(...t.cup()); if (i < 12) B.push(...t.league(1));
  });
  enter(world, cl, A); enter(world, cc, B);
  // As in the real competitions: two clubs from each of the twelve best-ranked countries, one from the rest
  // (champions' cup: league places; confederation cup: cup winners, plus the third club of the top twelve).
  // The confederation cup's survivors meet the champions' cup qualifying losers in a play-off round.
  for (const [comp, pool, w] of [[cl, A, SAT], [cc, B, SUN]]) {
    const plan = qualPlan(pool.length, comp === cc ? 18 : 16);
    comp.data.qplan = plan; comp.data.qr = 0;
    comp.data.qdates = [[[9, 12], [9, 19]], [[10, 17], [10, 24]], [[11, 7], [11, 14]]].map(p => p.map(md => onDay(y, md, w))).slice(0, Math.max(1, plan.length));
    if (plan.length) comp.stages.push(koStage('Qualifying', qualRound(world, comp, pool, plan[0], comp.data.qdates[0], plan.length > 1 ? 'First preliminary round' : 'Second preliminary round')));
    else { comp.data.qualified = pool; cafGroups(world, comp); }
  }
}
function maybeCafPlayoff(world, y) {
  const cl = world.cont.comps.find(c => c.id === `cafcl-${y}`), cc = world.cont.comps.find(c => c.id === `cafcc-${y}`);
  if (cl && !cl.data.qLosers && cl.stages[0] && cl.stages[0].type === 'ko' && cl.stages[0].done) cl.data.qLosers = cl.stages[0].rounds.flatMap(r => r.ties.map(t => t.loser));
  if (!cl || !cc || !cc.data.ccWinners || !cl.data.qLosers || cc.data.poDrawn) return;
  cc.data.poDrawn = true;
  const L = shuffle(cl.data.qLosers.slice()), W = shuffle(cc.data.ccWinners.slice());
  enter(world, cc, L);
  const pairs = [];
  while (L.length && W.length) pairs.push([W.pop(), L.pop()]);
  const rest = [...W, ...L];
  for (let i = 0; i + 1 < rest.length; i += 2) pairs.push([rest[i], rest[i + 1]]);
  cc.stages.push(koStage('Play-off round', koRound('Play-off round', pairs, [[11, 7], [11, 14]].map(md => onDay(y, md, SUN)))));
}
function cafGroups(world, comp) {
  const w = comp.key === 'cafcl' ? SAT : SUN;
  const gd = [[11, 21], [11, 28], [1, 23, 1], [1, 30, 1], [2, 13, 1], [2, 20, 1]].map(md => onDay(comp.y, md, w));
  comp.stages.push(rrStage('Group stage', potGroups(world, comp.data.qualified, 4), gd, true, { names: groupNames(4) }));
  for (const k of comp.data.qualified) addPts(world, comp, k, 2);
}
const CAF_KO = { qf: [[3, 13, 1], [3, 20, 1]], sf: [[4, 10, 1], [4, 17, 1]], f: [[5, 15, 1], [5, 22, 1]] };
function cafNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  const w = comp.key === 'cafcl' ? SAT : SUN;
  if (st.type === 'ko' && st.name === 'Qualifying') {
    const R = st.rounds[st.rounds.length - 1];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
    const winners = [...(comp.data.byes || []), ...R.ties.map(t => t.winner)];
    comp.data.qr++;
    if (comp.data.qr < comp.data.qplan.length) { st.rounds.push(qualRound(world, comp, winners, comp.data.qplan[comp.data.qr], comp.data.qdates[comp.data.qr], 'Second preliminary round')); return; }
    st.done = true;
    if (comp.key === 'cafcl') { comp.data.qualified = winners; comp.data.qLosers = R.ties.map(t => t.loser); cafGroups(world, comp); return maybeCafPlayoff(world, comp.y); }
    comp.data.ccWinners = winners;
    return maybeCafPlayoff(world, comp.y);
  }
  if (st.type === 'ko' && st.name === 'Play-off round') {
    const R = st.rounds[0];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
    st.done = true; comp.data.qualified = R.ties.map(t => t.winner);
    return cafGroups(world, comp);
  }
  if (st.type === 'rr') {
    const tables = groupOutcome(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
    const f = tables.map(t => t[0].key), s = tables.map(t => t[1].key);
    for (const k of [...f, ...s]) addPts(world, comp, k, 1);
    comp.stages.push(koStage('Knockout stage', koRound('Quarter-finals', [[f[0], s[1]], [f[1], s[0]], [f[2], s[3]], [f[3], s[2]]], CAF_KO.qf.map(md => onDay(comp.y, md, w)))));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const winners = R.ties.map(t => t.winner);
  for (const k of winners) addPts(world, comp, k, 1);
  const nx = { 'Quarter-finals': ['Semi-finals', 'sf'], 'Semi-finals': ['Final', 'f'] }[R.name];
  if (!nx) return finish(world, comp, R.ties[0]);
  const pairs = [];
  for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
  st.rounds.push(koRound(nx[0], pairs, CAF_KO[nx[1]].map(md => onDay(comp.y, md, w))));
}

// ---------- Intercontinental cup ----------

function icSeason(world, y) {
  const w = { UEFA: lastWinner(world, 'ucl', y - 1), CONMEBOL: null, CONCACAF: lastWinner(world, 'ccc', y), AFC: lastWinner(world, 'acle', y - 1), CAF: lastWinner(world, 'cafcl', y - 1) };
  if (!w.UEFA || !w.CONCACAF || !w.AFC || !w.CAF) return;
  w.OFC = oceaniaClub(world);
  const ic = newComp(world, 'ic', 'FIFA', y, String(y));
  ic.data.w = w;
  // As in the real cup: Oceania's champions play Asia's in the African–Asian–Pacific Cup play-off, the winners
  // meet Africa's, and so on.
  if (w.OFC) ic.stages.push(koStage('Knockout stage', koRound('African–Asian–Pacific Cup play-off', [[w.AFC, w.OFC]], [onDay(y, [9, 23], WED)])));
  else ic.stages.push(koStage('Knockout stage', koRound('African–Asian–Pacific Cup', [[w.CAF, w.AFC]], [onDay(y, [10, 28], WED)])));
}
// Oceania's club: the last professional league champions (the Australian club cannot represent Oceania).
export function oceaniaClub(world) {
  const L = world.lite && world.lite.c.OPL;
  if (!L) return null;
  const ok = k => { const c = L.clubs[parseKey(k)[1]]; return c && c.town !== 'Melbourne'; };
  return finishOrder(world, 'OPL').order.find(ok) || null;
}
function icNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const name = k => clubName(world, k);
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const y = comp.y;
  if (R.name === 'African–Asian–Pacific Cup play-off') { st.rounds.push(koRound('African–Asian–Pacific Cup', [[comp.data.w.CAF, R.ties[0].winner]], [onDay(y, [10, 28], WED)])); return; }
  if (R.name === 'African–Asian–Pacific Cup' || R.name === 'African–Asian cup') {
    comp.data.aa = R.ties[0].winner;
    comp.data.wait = 'lib';
    return maybeDerby(world, comp);
  }
  if (R.name === 'Derby of the Americas') { st.rounds.push(koRound('Challenger cup', [[R.ties[0].winner, comp.data.aa]], [onDay(y, [12, 13], SUN)], { neutral: true })); return; }
  if (R.name === 'Challenger cup') { st.rounds.push(koRound('Final', [[comp.data.w.UEFA, R.ties[0].winner]], [onDay(y, [12, 16], WED)], { neutral: true })); return; }
  return finish(world, comp, R.ties[0]);
}
function maybeDerby(world, comp) {
  if (comp.data.wait !== 'lib') return;
  const lib = lastWinner(world, 'lib', comp.y);
  if (!lib) return;
  comp.data.wait = null;
  const st = comp.stages[comp.stages.length - 1];
  st.rounds.push(koRound('Derby of the Americas', [[lib, comp.data.w.CONCACAF]], [Math.max(onDay(comp.y, [12, 9], WED), world.date + 3)], { neutral: true }));
}

// ---------- Club world cup ----------
// Every four years from 2029, in June and July: 32 clubs, as in the 2025 edition (FIFA has not yet set the 2029
// access list or host). Europe 12, South America 6, Asia 4, Africa 4, North and Central America 4, Oceania 1
// and one club from the host country. Each confederation's champions of the last four seasons qualify; the rest
// of its places go by a four-season club ranking, at most two clubs from a country (unless more than two of its
// clubs were champions). The host is drawn from the countries that have shown interest in 2029. Eight groups of
// four (no two clubs from the same confederation in a group, except two European clubs), the top two of each
// into one-off knockout rounds; every match at a neutral venue.
const CWC_HOSTS = ['BRA', 'ENG', 'GER', 'MEX', 'USA', 'ESP'];
const CWC_SLOTS = { UEFA: ['ucl', 12], CONMEBOL: ['lib', 6], AFC: ['acle', 4], CAF: ['cafcl', 4], CONCACAF: ['ccc', 4] };
function cwcSeason(world, W) {
  if (W < 2029 || (W - 2029) % 4) return;
  const comp = newComp(world, 'cwc', 'FIFA', W, String(W));
  comp.noCoef = true;
  const host = CWC_HOSTS[Math.floor(rand() * CWC_HOSTS.length)];
  comp.data.host = host;
  // The ranking counts each confederation's main club competitions (Europe: all three; South America: both).
  const RANKED = { UEFA: ['ucl', 'uel', 'uecl'], CONMEBOL: ['lib', 'sud'], CONCACAF: ['ccc'], AFC: ['acle'], CAF: ['cafcl'] };
  const pts = k => { const e = (world.cont.clubPts || {})[k] || {}, ok = RANKED[confOf(parseKey(k)[0])] || []; let sum = 0; for (const [id, v] of Object.entries(e)) { const [ck, y] = id.split(':'); if (ok.includes(ck) && +y >= W - 4) sum += v; } return sum; };
  const champsOf = key => world.cont.hist.filter(h => h.key === key && h.d <= world.date && h.d >= world.date - 4 * 366).map(h => h.winner);
  const all = [];
  for (const [conf, [key, n]] of Object.entries(CWC_SLOTS)) {
    const champs = [...new Set(champsOf(key))].slice(-4);
    const picked = champs.slice();
    const count = c => picked.filter(k => parseKey(k)[0] === c).length;
    const cap = c => Math.max(2, champs.filter(k => parseKey(k)[0] === c).length);
    const pool = Object.keys(world.cont.clubPts || {}).filter(k => confOf(parseKey(k)[0]) === conf && !picked.includes(k)).sort((a, b) => pts(b) - pts(a));
    for (const k of pool) { if (picked.length >= n) break; if (count(parseKey(k)[0]) < cap(parseKey(k)[0])) picked.push(k); }
    // Still short (early in a game): the strongest clubs of the confederation's best leagues.
    for (const c of confCountries(conf)) { if (picked.length >= n) break; for (const k of finishOrder(world, c).order.slice(0, 2)) if (picked.length < n && !picked.includes(k) && count(c) < cap(c)) picked.push(k); }
    all.push(...picked.slice(0, n).map(k => ({ k, conf })));
  }
  const ofc = oceaniaClub(world);
  if (ofc) all.push({ k: ofc, conf: 'OFC' });
  const hostClub = finishOrder(world, host).order.find(k => !all.some(x => x.k === k));
  if (hostClub) all.push({ k: hostClub, conf: confOf(host), host: true });
  // Fill to 32 if anything is missing (no Oceania club in an old save, say): the next European clubs.
  for (const k of Object.keys(world.cont.clubPts || {}).filter(k => confOf(parseKey(k)[0]) === 'UEFA').sort((a, b) => pts(b) - pts(a))) { if (all.length >= 32) break; if (!all.some(x => x.k === k)) all.push({ k, conf: 'UEFA' }); }
  const keys = all.slice(0, 32).map(x => x.k);
  enter(world, comp, keys);
  comp.data.conf = Object.fromEntries(all.map(x => [x.k, x.conf]));
  // Pots: the four best European and South American clubs; the other European clubs; then the rest by strength.
  const by = c => keys.filter(k => comp.data.conf[k] === c).sort((a, b) => pts(b) - pts(a) || strOf(world, b) - strOf(world, a));
  const eu = by('UEFA'), sa = by('CONMEBOL');
  const rest = keys.filter(k => !eu.slice(0, 12).includes(k) && !sa.slice(0, 4).includes(k)).sort((a, b) => strOf(world, b) - strOf(world, a));
  const pots = [[...eu.slice(0, 4), ...sa.slice(0, 4)], eu.slice(4, 12), rest.slice(0, 8), rest.slice(8, 16)];
  let groups = null;
  for (let tries = 0; tries < 300 && !groups; tries++) {
    const g = Array.from({ length: 8 }, () => []);
    let ok = true;
    for (const pot of pots) {
      const order = shuffle(pot.slice());
      for (const k of order) {
        const c = comp.data.conf[k];
        const slot = g.map((x, i) => i).filter(i => g[i].length < pots.indexOf(pot) + 1 && g[i].filter(o => comp.data.conf[o] === c).length < (c === 'UEFA' ? 2 : 1));
        if (!slot.length) { ok = false; break; }
        g[slot[Math.floor(rand() * slot.length)]].push(k);
      }
      if (!ok) break;
    }
    if (ok) groups = g;
  }
  if (!groups) groups = potGroups(world, keys, 8);
  comp.stages.push(rrStage('Group stage', groups, [[6, 15], [6, 20], [6, 25]].map(md => onDay(W, md)), false, { names: groupNames(8), neutral: true }));
}
function cwcNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1], name = k => clubName(world, k), W = comp.y;
  if (st.type === 'rr') {
    const t = groupOutcome(st);
    t.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${name(r.key)} ${r.pts}`).join(', ')}`));
    const f = t.map(x => x[0].key), s2 = t.map(x => x[1].key);
    // The 2025 bracket: A1-B2, C1-D2, B1-A2, D1-C2, E1-F2, G1-H2, F1-E2, H1-G2.
    const pairs = [[f[0], s2[1]], [f[2], s2[3]], [f[1], s2[0]], [f[3], s2[2]], [f[4], s2[5]], [f[6], s2[7]], [f[5], s2[4]], [f[7], s2[6]]];
    comp.stages.push(koStage('Knockout stage', koRound('Round of 16', pairs, [onDay(W, [6, 29])], { neutral: true })));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(name, t)}`));
  const w = R.ties.map(t => t.winner);
  const nx = { 'Round of 16': ['Quarter-finals', [7, 4]], 'Quarter-finals': ['Semi-finals', [7, 8]], 'Semi-finals': ['Final', [7, 13]] }[R.name];
  if (!nx) return finish(world, comp, R.ties[0]);
  const pairs = []; for (let i = 0; i + 1 < w.length; i += 2) pairs.push([w[i], w[i + 1]]);
  st.rounds.push(koRound(nx[0], pairs, [onDay(W, nx[1])], { neutral: true }));
}

// The next day the user's club has a continental match (for the off-season, when only those are events).
export function nextClubContDay(world, clubId) {
  if (!world.cont || !clubId) return null;
  const me = keyOfClub(world, clubId);
  let best = null;
  for (const comp of world.cont.comps) {
    if (comp.done) continue;
    for (const d of compDays(comp)) if ((best === null || d < best) && d >= world.date && matchesOn(comp, d).some(m => m.h === me || m.a === me)) best = d;
  }
  return best;
}

// ---------- Finishing ----------

function finish(world, comp, t) {
  comp.done = true;
  comp.winner = t.winner; comp.runnerUp = t.loser;
  const st = comp.stages[comp.stages.length - 1]; st.done = true;
  addPts(world, comp, t.winner, 2);
  prize(world, comp, [t.loser], 'f'); prize(world, comp, [t.winner], 'f'); prize(world, comp, [t.winner], 'champ');
  const name = k => clubName(world, k);
  const final = tieSummary(name, t);
  world.cont.hist.push({ d: world.date, id: comp.id, key: comp.key, label: comp.label, winner: t.winner, runnerUp: t.loser, wname: name(t.winner), rname: name(t.loser), final });
  if (world.cont.hist.length > 400) world.cont.hist.splice(0, world.cont.hist.length - 400);
  const [code, id] = parseKey(t.winner);
  if (code === 'ENG') {
    const c = world.clubs[id];
    if (c) { (c.honours = c.honours || []).push([comp.y, comp.key]); c.rep = Math.min(100, (c.rep || 50) + (comp.key === 'ucl' ? 4 : 2)); }
  } else {
    const c = world.lite.c[code] && world.lite.c[code].clubs[id];
    if (c) (c.chon = c.chon || []).push([comp.label, comp.key]);
  }
  const me = world.followed;
  if (me && (t.winner === ckey('ENG', me) || t.loser === ckey('ENG', me) || isEnglish(t.winner))) world.news.unshift({ d: world.date, text: `${name(t.winner)} win the ${compName(comp.key)}. ${final}` });
}

const PLANS = { cwc: cwcNext, usoc: openCupNext, cch: canChampNext, lgc: leaguesCupNext, ucl: uefaNext, uel: uefaNext, uecl: uefaNext, usc: uefaNext, lib: conmebolNext, sud: conmebolNext, ccc: concacafNext, cac: concacafNext, cbc: concacafNext, acle: afcNext, acl2: afcNext, cafcl: cafNext, cafcc: cafNext, ic: icNext };

// ---------- The season calendar ----------

// When each confederation's competitions are drawn.
const STARTS = [
  { k: 'uefa', md: [7, 1], fn: uefaSeason, from: 0 },
  { k: 'conmebol', md: [1, 15], fn: conmebolSeason, from: 1 },
  { k: 'ccc', md: [1, 15], fn: championsCupSeason, from: 1 },
  { k: 'central', md: [7, 1], fn: centralSeason, from: 0 },
  { k: 'lgc', md: [7, 15], fn: leaguesCupSeason, from: 0 },
  { k: 'cch', md: [4, 20], fn: canChampSeason, from: 1 },
  { k: 'usoc', md: [4, 1], fn: openCupSeason, from: 1 },
  { k: 'afc', md: [8, 1], fn: afcSeason, from: 0 },
  { k: 'caf', md: [8, 20], fn: cafSeason, from: 0 },
  { k: 'ic', md: [10, 1], fn: icSeason, from: 1 },
  { k: 'cwc', md: [6, 3], fn: cwcSeason, from: 1 },
];

export function createCont(world) {
  world.cont = { v: 1, coef: seedCoef(world), comps: [], hist: [], made: {}, first: world.season, guests: {} };
}

function startDue(world, day) {
  const cont = world.cont;
  const y0 = new Date(day * 86400000).getUTCFullYear();
  for (let y = cont.first; y <= y0; y++) {
    for (const s of STARTS) {
      if (y < cont.first + s.from) continue;
      const id = `${s.k}#${y}`;
      if (cont.made[id]) continue;
      if (onDay(y, s.md) > day) continue;
      cont.made[id] = true;
      s.fn(world, y);
    }
  }
}

function waitingChecks(world) {
  for (const comp of world.cont.comps) {
    if (comp.done) continue;
    if (comp.key === 'ucl' && !comp.data.lpBuilt) uefaQualStep(world, comp.y);
    if (comp.key === 'ic') maybeDerby(world, comp);
    if (comp.key === 'sud') maybeSudPlayoff(world, comp.y);
    if (comp.key === 'cafcc') maybeCafPlayoff(world, comp.y);
  }
}

// Strength used for a match: club strength, with home advantage handled by the simulation.
function playOne(world, comp, m, override) {
  const ov = override && override.h === m.hId && override.a === m.aId ? override.result : null;
  let res;
  if (ov) res = ov;
  else if (isFullKey(world, m.h) && isFullKey(world, m.a)) res = playFast(world, parseKey(m.h)[1], parseKey(m.a)[1], { tier: COUNTRY.tiers[0], neutral: m.neutral, knockout: m.ko, uefa: comp.conf === 'UEFA' });
  else res = simClubs(strOf(world, m.h), strOf(world, m.a), m.neutral, m.ko);
  // Appearances and goals for clubs at results level.
  if (hooks.track && world.wp && !ov) {
    const et = res.et || [0, 0], hg = res.hg + et[0], ag = res.ag + et[1];
    if (!isFullKey(world, m.h)) hooks.track.played(world, parseKey(m.h)[1], hg, ag);
    if (!isFullKey(world, m.a)) hooks.track.played(world, parseKey(m.a)[1], ag, hg);
  }
  if (ov || (isFullKey(world, m.h) && isFullKey(world, m.a))) {
    const hId = m.hId, aId = m.aId;
    if (world.clubs[hId] && world.clubs[aId]) afterMatch(world, res, hId, aId, 0, true);
  }
  m.apply(res);
  // Coefficient points and prize money for league-phase and group matches (qualifying counts half).
  const st = comp.stages[comp.stages.length - 1];
  const q = st.type === 'ko' && (st.name === 'Qualifying' || st.name === 'First stage') ? 0.5 : 1;
  const hw = res.hg > res.ag, aw = res.ag > res.hg;
  addPts(world, comp, m.h, (hw ? 2 : aw ? 0 : 1) * q); addPts(world, comp, m.a, (aw ? 2 : hw ? 0 : 1) * q);
  if (st.type !== 'ko') { prize(world, comp, [m.h], hw ? 'win' : aw ? null : 'draw'); prize(world, comp, [m.a], aw ? 'win' : hw ? null : 'draw'); }
  return res;
}

// The user's club's match id for a key (a guest id for a foreign club, while it is loaded).
function matchIds(world, m) {
  const id = k => isFullKey(world, k) ? parseKey(k)[1] : (world.cont.guests[k] ? world.cont.guests[k].id : -1);
  return { ...m, hId: id(m.h), aId: id(m.a) };
}

function playDay(world, day, override, report) {
  for (const comp of world.cont.comps) {
    if (comp.done) continue;
    const ms = matchesOn(comp, day);
    if (!ms.length) continue;
    const played = [];
    for (const m0 of ms) { const m = matchIds(world, m0); const res = playOne(world, comp, m, override); played.push({ h: m.h, a: m.a, res }); }
    if (report && played.some(p => isEnglish(p.h) || isEnglish(p.a))) report.cont.push({ comp: comp.id, key: comp.key, played: played.filter(p => isEnglish(p.h) || isEnglish(p.a)) });
    if (settle(comp, day)) { contNews(world, comp, comp.stages[comp.stages.length - 1]); PLANS[comp.key](world, comp); }
  }
}

// Play every continental match before `day` (time passing), then start anything that is due.
export function contAdvance(world, day) {
  if (!world.cont) return;
  if (!busyHook.fn) busyHook.fn = (w, id) => { const m = englishContDates(w)[id]; return m ? [...m] : []; };
  for (let guard = 0; guard < 3000; guard++) {
    startDue(world, Math.min(day, world.date));
    waitingChecks(world);
    let next = Infinity;
    for (const comp of world.cont.comps) for (const d of compDays(comp)) if (d < next) next = d;
    if (next >= day) break;
    playDay(world, next, null, null);
  }
  startDue(world, day);
  waitingChecks(world);
  prune(world);
}

// The matches on the day itself (the user's included), from advanceDay.
export function playContDay(world, day, override, report) {
  if (!world.cont) return;
  contAdvance(world, day);
  playDay(world, day, override, report);
  waitingChecks(world);
  dropGuests(world);
}

// The next day an English club plays (an event day for the full-detail world).
export function nextContDay(world) {
  if (!world.cont) return null;
  let best = null;
  for (const comp of world.cont.comps) {
    if (comp.done) continue;
    for (const d of compDays(comp)) {
      if (best !== null && d >= best) continue;
      if (matchesOn(comp, d).some(m => isEnglish(m.h) || isEnglish(m.a))) best = d;
    }
  }
  return best;
}

// Keep the current and the previous edition of each competition.
function prune(world) {
  const comps = world.cont.comps;
  const keep = comps.filter(c => !c.done || !comps.some(o => o.key === c.key && o.y > c.y && o.done));
  if (keep.length !== comps.length) world.cont.comps = keep;
  // Coefficient seasons older than six years go.
  for (const T of Object.values(world.cont.coef)) for (const y of Object.keys(T)) if (+y < world.season - 7) delete T[y];
}

// ---------- The user's club ----------

export function userContMatch(world, day, clubId) {
  if (!world.cont) return null;
  const me = keyOfClub(world, clubId);
  for (const comp of world.cont.comps) {
    if (comp.done) continue;
    const m = matchesOn(comp, day).find(x => x.h === me || x.a === me);
    if (!m) continue;
    const opp = m.h === me ? m.a : m.h;
    if (!isFullKey(world, opp)) loadGuest(world, opp);
    const id = k => isFullKey(world, k) ? parseKey(k)[1] : world.cont.guests[k].id;
    const st = comp.stages[comp.stages.length - 1];
    let label = `${compName(comp.key)}, ${st.type === 'ko' ? m.round.name.toLowerCase() : st.name.toLowerCase()}`;
    if (st.type === 'ko' && m.tie && m.tie.legs === 2) label += m.round.leg ? ', second leg' : ', first leg';
    return { day, h: id(m.h), a: id(m.a), neutral: m.neutral, knockout: m.ko ? { ...m.ko } : null, tier: COUNTRY.tiers[0], label, cont: comp.id, uefa: comp.conf === 'UEFA' };
  }
  return null;
}

// Every continental fixture of an English club this season, for its fixture list.
export function contFixtures(world, clubId) {
  if (!world.cont) return [];
  const me = keyOfClub(world, clubId), out = [];
  for (const comp of world.cont.comps) {
    for (const st of comp.stages) {
      if (st.type === 'ko') for (const R of st.rounds) for (const t of R.ties) {
        if (t.h !== me && t.a !== me) continue;
        const opp = t.h === me ? t.a : t.h;
        R.days.forEach((d, i) => {
          const home = R.days.length === 2 ? (i === 0 ? t.a === me : t.h === me) : t.h === me;
          out.push({ d, comp: comp.key, stage: R.name + (R.days.length === 2 ? (i ? ', second leg' : ', first leg') : ''), opp: clubName(world, opp), home: t.neutral ? null : home, done: i < R.leg || R.done });
        });
      } else for (const f of st.fx) {
        if (f[1] !== me && f[2] !== me) continue;
        out.push({ d: f[0], comp: comp.key, stage: st.name, opp: clubName(world, f[1] === me ? f[2] : f[1]), home: st.neutral ? null : f[1] === me, score: f[3] >= 0 ? (f[1] === me ? [f[3], f[4]] : [f[4], f[3]]) : null, done: f[3] >= 0 });
      }
    }
  }
  return out.sort((a, b) => a.d - b.d);
}

// English clubs' continental dates this season, to keep league fixtures clear of them.
export function englishContDates(world) {
  const out = {};
  if (!world.cont) return out;
  const add = (k, d) => { if (isEnglish(k)) (out[parseKey(k)[1]] = out[parseKey(k)[1]] || new Set()).add(d); };
  for (const comp of world.cont.comps) {
    if (comp.done || comp.conf !== 'UEFA') continue;
    const inIt = new Set(Object.keys(comp.entered));
    const allDates = comp.key === 'ucl' ? UCL_LP(comp.y) : comp.key === 'uel' ? UEL_LP(comp.y) : comp.key === 'uecl' ? UECL_LP(comp.y) : [];
    const ko = UEFA_KO[comp.key] ? ['po', 'r16', 'qf', 'sf', 'f'].flatMap(k => koDates(comp, k)) : [];
    const q = QDATES(comp.y).map(p => p.map(d => (comp.key === 'ucl' ? d : d + 1)));
    for (const k of inIt) {
      const from = comp.data.qEntry && comp.data.qEntry[k];
      const qd = from && !comp.data.lpBuilt && !(world.cont.comps.find(c => c.id === `ucl-${comp.y}`) || { data: {} }).data.lpBuilt ? q.slice(from - 1).flat() : [];
      for (const d of [...allDates, ...ko, ...qd]) add(k, d);
    }
  }
  return out;
}

// ---------- Guest clubs: a squad for a foreign opponent, only while we play them ----------

const GUEST_BASE = 900000;
export function loadGuest(world, key) {
  const g = world.cont.guests[key];
  if (g && world.clubs[g.id]) return g;
  const info = contClub(world, key);
  world.cont.nextGuest = (world.cont.nextGuest || 0) + 1;
  const id = g ? g.id : GUEST_BASE + world.cont.nextGuest;
  const club = { id, guest: true, key, name: info.name, town: info.town || '', tier: 99, slot: 0, squad: [], academy: [], formation: '4-4-2', hist: [], rep: Math.round(info.str), str: info.str, lat: 0, lon: 0 };
  world.clubs[id] = club;
  const own = hooks.track && world.wp ? hooks.track.guestSquad(world, parseKey(key)[1]) : null;
  if (own) {
    // The club's real squad, on loan from the worldwide store for the match.
    for (const p of own) { p.club = id; p.guest = true; world.players[p.id] = p; club.squad.push(p.id); }
  } else if (g && g.players) {
    for (const p of g.players) { world.players[p.id] = p; club.squad.push(p.id); }
  } else {
    for (const code of squadTemplate(22)) {
      const p = makePlayer(world, id, info.str - 1, code);
      p.nat = info.code; p.nat2 = null; p.guest = true;
      club.squad.push(p.id);
    }
  }
  world.cont.guests[key] = { id, players: null };
  return world.cont.guests[key];
}

// Take guest clubs and their players out of the world (they are kept, so the same squad returns).
export function dropGuests(world) {
  if (!world.cont) return;
  for (const [key, g] of Object.entries(world.cont.guests)) {
    const c = world.clubs[g.id];
    if (!c || !c.guest) continue;
    g.players = c.squad.map(pid => world.players[pid]).filter(Boolean);
    if (hooks.track && world.wp && hooks.track.guestBack(world, g.players)) { for (const p of g.players) delete world.players[p.id]; g.players = null; delete world.clubs[g.id]; continue; }
    for (const p of g.players) { p.cond = 100; p.inj = null; p.ban = 0; delete world.players[p.id]; }
    delete world.clubs[g.id];
    void key;
  }
  // Forget guests from finished competitions.
  const live = new Set();
  for (const comp of world.cont.comps) if (!comp.done) for (const k of Object.keys(comp.entered)) live.add(k);
  for (const k of Object.keys(world.cont.guests)) if (!live.has(k)) delete world.cont.guests[k];
}

// Competitions an English club is entered in this season (for the League Cup's entry round).
export function englishInEurope(world, season) {
  if (!world.cont) return null;
  const ids = new Set();
  for (const comp of world.cont.comps) if (comp.conf === 'UEFA' && comp.y === season && comp.key !== 'usc') for (const k of Object.keys(comp.entered)) if (isEnglish(k)) ids.add(parseKey(k)[1]);
  return ids.size ? [...ids] : null;
}

export function contView(world) { return world.cont; }

// Where each English club stands in this season's European competitions, one line each.
export function englishStatus(world, code = 'ENG') {
  if (!world.cont) return [];
  const conf = code === 'ENG' ? 'UEFA' : confOf(code);
  const mineKey = k => parseKey(k)[0] === code;
  const mainComps = { UEFA: ['ucl', 'uel', 'uecl'], CONMEBOL: ['lib', 'sud'], CONCACAF: ['ccc', 'lgc', 'cac', 'cbc'], AFC: ['acle', 'acl2'], CAF: ['cafcl', 'cafcc'] }[conf] || [];
  const y = Math.max(-1, ...world.cont.comps.filter(c => c.conf === conf && mainComps.includes(c.key)).map(c => c.y));
  const comps = mainComps.map(k => world.cont.comps.find(c => c.id === `${k}-${y}`)).filter(Boolean);
  const keys = [...new Set(comps.flatMap(c => Object.keys(c.entered)).filter(mineKey))];
  return keys.map(k => {
    const name = clubName(world, k);
    // The last competition the club is in (a club that dropped down is in two).
    const inC = comps.filter(c => c.entered[k]);
    const c = inC[inC.length - 1], cn = compName(c.key);
    const lostIn = (comp) => { for (const st of comp.stages) if (st.type === 'ko') for (const r of st.rounds) { const t = r.ties.find(x => x.winner && x.loser === k); if (t) return { r, t }; } return null; };
    const dropped = inC.length > 1 ? lostIn(inC[inC.length - 2]) : null;
    const via = dropped ? `, after losing to ${clubName(world, dropped.t.winner)} in the ${compName(inC[inC.length - 2].key)} ${dropped.r.name.toLowerCase()}` : '';
    const out = lostIn(c);
    if (c.done && c.winner === k) return { key: k, text: `${name} won the ${cn}.` };
    if (out) return { key: k, text: `${name} are out of the ${cn}${via}: beaten by ${clubName(world, out.t.winner)} in the ${out.r.name.toLowerCase()}.` };
    const st = c.stages[c.stages.length - 1];
    if (st && st.type === 'swiss') {
      const row = stageTable(st).find(r => r.key === k);
      if (!st.done && row) return { key: k, text: `${name}, ${cn} league phase${via}: ${ord(row.pos)} with ${row.pts} points from ${row.p} games.` };
      if (row && row.pos > 24) return { key: k, text: `${name} are out of the ${cn}${via}: ${ord(row.pos)} in the league phase.` };
    }
    if (st && st.type === 'ko') {
      const r = st.rounds[st.rounds.length - 1];
      if (r && r.ties.some(t => t.h === k || t.a === k)) return { key: k, text: `${name}, ${cn}${via}: in the ${r.name.toLowerCase()}.` };
    }
    return { key: k, text: `${name}, ${cn}${via}: waiting for the next round's draw.` };
  });
}
const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// News when an English club goes out of a European competition, or drops into another.
function contNews(world, comp, st) {
  if (comp.conf !== 'UEFA' || !world.news) return;
  const say = text => world.news.unshift({ d: world.date, text });
  if (st.type === 'ko') {
    const R = st.rounds[st.rounds.length - 1];
    for (const t of R.ties) {
      if (!t.loser || !isEnglish(t.loser) || comp.key === 'usc') continue;
      const ln = clubName(world, t.loser), wn = clubName(world, t.winner), cn = compName(comp.key);
      if (R.name === 'Final') continue;
      const drop = t.path && Object.entries(UEFA_FEEDS).find(([, fs]) => fs.some(([src, what]) => src === t.path && what === 'l'));
      if (drop) say(`${ln} lose to ${wn} in the ${cn} ${R.name.toLowerCase()} and drop into the ${compName(drop[0].split('.')[0])}.`);
      else if (st.name === 'Qualifying' && comp.key === 'ucl' && R.name === 'Play-off round') say(`${ln} lose to ${wn} in the ${cn} play-off round and go into the ${compName('uel')} league phase.`);
      else say(`${ln} are out of the ${cn}, beaten by ${wn} in the ${R.name.toLowerCase()}.`);
    }
  } else if (st.type === 'swiss') {
    for (const r of stageTable(st)) if (isEnglish(r.key) && r.pos > 24) say(`${clubName(world, r.key)} are out of the ${compName(comp.key)}: ${ord(r.pos)} in the league phase.`);
  }
}
export { rankRows };
