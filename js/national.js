// International football: every national team, ratings that move with results, the real cycle of
// tournaments and qualifiers, international windows, and call-ups for players in the full-detail world.
//
// Cycle (from 2026): the European Nations League every other autumn (2026, 2028, ...) with quarter-finals the
// next March and finals that June; the European Championship in 2028 (then every four years), qualifiers
// through the year before and one-off play-offs that March; the World Championship in 2030 (48 nations,
// then every four years) with each confederation's qualifiers and an intercontinental play-off; the South
// American Championship in 2028 (with six guests from North and Central America), the North American Nations
// Cup in odd years, the African Nations Cup in 2027 and 2028 and then every four years, and the Asian Nations
// Cup in 2027 and every four years.
//
// Simplifications: early qualifying rounds for the lowest-ranked Asian and North American nations are not
// played (those nations do not enter); Nations League promotion and relegation are by group position with no
// play-offs; qualifying for the Asian, North American and South American tournaments is by rating.
import { rand, normal, chance, shuffle } from './rng.js';
import { dayNumber } from './world.js';
import { NATIONS, NATION, BANNED_NATIONS } from './data/nations.js';
import { onDay, simStr, rrStage, koRound, koStage, seededPairs, stageTable, rankRows, compDays, matchesOn, settle, tieSummary } from './comp.js';
import { makeInjury } from './squad.js';
import { homeNats } from './foreign.js';

export const NAT_COMP_DEFAULTS = {
  wc: 'World Championship', wcq: 'World Championship qualifying', euro: 'European Championship', euroq: 'European Championship qualifying',
  nl: 'European Nations League', cnl: 'North American Nations League', copa: 'South American Championship', gold: 'North American Nations Cup',
  afcon: 'African Nations Cup', afconq: 'African Nations Cup qualifying', asian: 'Asian Nations Cup', friendly: 'Friendly',
};
export const NAT_COMP_NAMES = { ...NAT_COMP_DEFAULTS };
export function natCompName(key) { return NAT_COMP_NAMES[key] || NAT_COMP_DEFAULTS[key] || key; }
export const nationName = code => (NATION[code] ? NATION[code].name : code);

// Nations whose players exist in the full-detail world: the home nations (from the English game), every nation
// whose country is in full detail (a whole country, or its top division while we manage a top-division club),
// and the nation we manage.
export const MODELLED = ['ENG', 'SCO', 'WAL', 'IRL'];
export function modelled(world) {
  const set = new Set(MODELLED);
  const add = code => { for (const n of homeNats(code)) if (NATION[n] && !BANNED_NATIONS.has(n)) set.add(n); };
  for (const code of Object.keys(world.full || {})) add(code);
  for (const v of Object.values(world.partial || {})) if (v.reason === 'top') add(v.code);
  if (world.mgr && world.mgr.nt) set.add(world.mgr.nt.code);
  return [...set];
}
// The nations whose news we follow: the home nations, our club's country and the nation we manage.
export function followedNations(world) {
  const set = new Set(MODELLED);
  const club = world.followed && world.clubs[world.followed];
  if (club && club.abroad) for (const n of homeNats(club.abroad)) set.add(n);
  if (world.mgr && world.mgr.nt) set.add(world.mgr.nt.code);
  return set;
}
const confNations = (conf, all = false) => NATIONS.filter(n => n.conf === conf && !BANNED_NATIONS.has(n.code) && (all || !n.nonFifa)).map(n => n.code);
const FIFA_CODES = () => NATIONS.filter(n => !n.nonFifa && !BANNED_NATIONS.has(n.code)).map(n => n.code);

// ---------- Ratings ----------

export function natElo(world, code) { return world.intl.elo[code] ?? (NATION[code] ? NATION[code].elo : 1200); }
// Match strength from a rating: compressed, since nations range much more widely than clubs in a league.
export const eloStr = e => 60 + (e - 1600) / 40;
// The player rating a nation picks from.
export const eloOvr = e => 40 + (e - 1000) / 25;
function natStr(world, code) {
  let s = eloStr(natElo(world, code));
  // The national training centre.
  const fed = world.intl.fed && world.intl.fed[code];
  if (fed) s += (fed.train - 5) * 0.35;
  const job = world.mgr && world.mgr.nt;
  const sq = world.intl.squads && world.intl.squads[code];
  if (job && job.code === code && sq && sq.auto) {
    // The manager's choices count: a weaker eleven than the obvious one costs strength, a stronger one helps.
    const xi = ids => ids.map(id => world.players[id]).filter(p => p && !p.inj).sort((a, b) => b.ovr - a.ovr).slice(0, 11);
    const avg = ps => ps.length ? ps.reduce((t, p) => t + p.ovr, 0) / ps.length : 0;
    s += (avg(xi(sq.pids)) - avg(xi(sq.auto))) * 0.5;
  }
  return s;
}
const byElo = (world, list) => list.slice().sort((a, b) => natElo(world, b) - natElo(world, a));
export function natRanking(world) { return NATIONS.filter(n => !n.nonFifa).map(n => ({ code: n.code, elo: Math.round(natElo(world, n.code)), conf: n.conf })).sort((a, b) => b.elo - a.elo); }

function eloUpdate(world, h, a, res, neutral, k) {
  const Rh = natElo(world, h) + (neutral ? 0 : 80), Ra = natElo(world, a);
  // The expectation matches how often the match simulation's favourites actually win, so ratings hold steady.
  const E = 1 / (1 + Math.pow(10, (Ra - Rh) / 480));
  const gh = res.hg + (res.et ? res.et[0] : 0), ga = res.ag + (res.et ? res.et[1] : 0);
  const W = gh > ga ? 1 : gh < ga ? 0 : 0.5;
  const d = Math.abs(gh - ga), g = d <= 1 ? 1 : d === 2 ? 1.5 : (11 + d) / 8;
  const ch = k * g * (W - E);
  // A gentle pull back towards each nation's long-run level keeps the ratings from drifting apart.
  const base = c => (NATION[c] ? NATION[c].elo : 1200);
  world.intl.elo[h] = (natElo(world, h) + ch) * 0.97 + base(h) * 0.03;
  world.intl.elo[a] = (natElo(world, a) - ch) * 0.97 + base(a) * 0.03;
}

// England's rating also follows its best players in the full-detail world.
function blendEngland(world) {
  const ps = Object.values(world.players).filter(p => p.nat === 'ENG' && !p.guest && p.club).sort((a, b) => b.ovr - a.ovr).slice(0, 11);
  if (ps.length < 11) return;
  const avg = ps.reduce((s, p) => s + p.ovr, 0) / 11;
  const fromPlayers = 1000 + (avg - 40) * 25;
  world.intl.elo.ENG = natElo(world, 'ENG') * 0.75 + fromPlayers * 0.25;
}

// ---------- International windows ----------

const WIN = {
  mar: { from: [3, 22], to: [3, 31], days: [[3, 25], [3, 28]] },
  jun: { from: [6, 1], to: [6, 9], days: [[6, 4], [6, 8]] },
  sep: { from: [9, 21], to: [10, 6], days: [[9, 24], [9, 27], [10, 1], [10, 4]] },
  nov: { from: [11, 9], to: [11, 17], days: [[11, 12], [11, 15]] },
};
const D = (y, md) => dayNumber(y + (md[2] || 0), md[0], md[1]);
const wdays = (y, w) => WIN[w].days.map(md => D(y, md));
export function windowsOf(y) { return Object.entries(WIN).map(([k, w]) => ({ id: `${y}-${k}`, k, from: D(y, w.from), to: D(y, w.to), days: w.days.map(md => D(y, md)) })); }

// Saturdays in the windows of an English season (August y to May y+1): no football in the top two levels.
export function intlBlankDays(y) {
  const out = [];
  for (const w of [...windowsOf(y).filter(x => x.k === 'sep' || x.k === 'nov'), ...windowsOf(y + 1).filter(x => x.k === 'mar')]) {
    for (let d = w.from; d <= w.to; d++) if (new Date(d * 86400000).getUTCDay() === 6) out.push(d);
  }
  return out;
}

// ---------- Competition helpers ----------

function newComp(world, key, label, y, extra = {}) {
  const comp = { id: `${key}-${extra.sub || ''}${y}`, key, label, y, stages: [], done: false, winner: null, runnerUp: null, log: [], data: {}, ...extra };
  world.intl.comps.push(comp);
  return comp;
}
// Groups by rating pots, with the given sizes.
function potGroups(world, list, sizes) {
  const sorted = byElo(world, list);
  const groups = sizes.map(() => []);
  let i = 0;
  for (let pot = 0; i < sorted.length; pot++) {
    const open = groups.map((g, gi) => gi).filter(gi => groups[gi].length < sizes[gi]);
    const take = shuffle(sorted.slice(i, i + open.length));
    take.forEach((c, j) => groups[open[j]].push(c));
    i += take.length;
    if (!open.length) break;
  }
  return groups;
}
const gnames = n => Array.from({ length: n }, (_, i) => `Group ${String.fromCharCode(65 + i)}`);
function sizesFor(n, groups) { const base = Math.floor(n / groups), extra = n % groups; return Array.from({ length: groups }, (_, i) => base + (i < extra ? 1 : 0)); }

function tieOrder(T) { if (T <= 1) return [0]; const prev = tieOrder(T / 2); return prev.flatMap(i => [i, T - 1 - i]); }

// A finals tournament: single round-robin groups of four at neutral venues, then knockouts.
function finalsComp(world, key, label, y, teams, groups, gDates, ko, thirds, extra = {}) {
  const comp = newComp(world, key, label, y, extra);
  comp.data.ko = ko; comp.data.thirds = thirds; comp.kind = 'finals';
  comp.stages.push(rrStage('Group stage', potGroups(world, teams, Array(groups).fill(4)), gDates, false, { names: gnames(groups), neutral: true }));
  return comp;
}
function finalsNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const nm = c => nationName(c);
  if (st.type === 'rr') {
    const tables = st.groups.map((_, gi) => stageTable(st, gi));
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nm(r.key)} ${r.pts}`).join(', ')}`));
    const w = rankRows(tables.map(t => t[0])).map(r => r.key), r2 = rankRows(tables.map(t => t[1])).map(r => r.key);
    const t3 = rankRows(tables.map(t => t[2]).filter(Boolean)).slice(0, comp.data.thirds).map(r => r.key);
    const seeds = [...w, ...r2, ...t3];
    const pairs = seededPairs(seeds);
    const order = tieOrder(pairs.length);
    const [name, day] = comp.data.ko[0];
    comp.stages.push(koStage('Knockout stage', koRound(name, order.map(i => pairs[i]), [day], { neutral: true })));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nm, t)}`));
  const idx = comp.data.ko.findIndex(k => k[0] === R.name);
  const next = comp.data.ko[idx + 1];
  if (!next) return finishComp(world, comp, R.ties[0]);
  const winners = R.ties.map(t => t.winner);
  const pairs = [];
  for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
  st.rounds.push(koRound(next[0], pairs, [next[1]], { neutral: true }));
}
function finishComp(world, comp, t) {
  comp.done = true; comp.winner = t.winner; comp.runnerUp = t.loser;
  ntVerdict(world, comp);
  comp.stages[comp.stages.length - 1].done = true;
  world.intl.hist.push({ d: world.date, id: comp.id, key: comp.key, label: comp.label, winner: t.winner, runnerUp: t.loser, final: tieSummary(nationName, t) });
  const big = { wc: 30e6, euro: 20e6 }[comp.key] || 8e6;
  fedPrize(world, t.winner, big, `winning the ${natCompName(comp.key)}`);
  fedPrize(world, t.loser, big / 2, `reaching the final of the ${natCompName(comp.key)}`);
  const fw = followedNations(world);
  if (fw.has(t.winner) || fw.has(t.loser)) world.news.unshift({ d: world.date, text: `${nationName(t.winner)} win the ${natCompName(comp.key)}. ${tieSummary(nationName, t)}` });
  releaseSquads(world, comp);
}

// Qualifying groups (double round robin) with the given dates.
function qualComp(world, key, sub, label, y, teams, groups, dates, extra = {}) {
  const comp = newComp(world, key, label, y, { sub, ...extra });
  comp.kind = 'qual';
  comp.stages.push(rrStage(extra.stageName || 'Group stage', potGroups(world, teams, sizesFor(teams.length, groups)), dates, extra.double !== false, { names: gnames(groups) }));
  return comp;
}
const tablesOf = st => st.groups.map((_, gi) => stageTable(st, gi));

// ---------- The cycle ----------

const HOSTS = { 2030: ['ESP', 'POR', 'MAR', 'ARG', 'URU', 'PAR'], 2034: ['KSA'] };
const AFCON_HOSTS = { 2027: ['KEN', 'TAN', 'UGA'] };
const isEuro = y => y >= 2028 && (y - 2028) % 4 === 0;
const isWC = y => y >= 2030 && (y - 2030) % 4 === 0;
const isCopa = y => y >= 2028 && (y - 2028) % 4 === 0;
const isGold = y => y >= 2027 && y % 2 === 1;
const isAfcon = y => y === 2027 || y === 2028 || (y >= 2032 && (y - 2032) % 4 === 0);
const isAsian = y => y >= 2027 && (y - 2027) % 4 === 0;

// What is drawn in calendar year y, and when.
function schedule(y) {
  const out = [];
  const at = (md, id, fn) => out.push({ day: D(y, md), id, fn });
  if (y % 2 === 0) at([8, 15], `nl-${y}`, w => nationsLeague(w, y));
  if (isEuro(y + 1)) at([2, 15], `euroq-${y + 1}`, w => euroQual(w, y + 1));
  if (isEuro(y)) at([4, 1], `euro-${y}`, w => euroFinals(w, y));
  if (isWC(y + 3)) { at([8, 15], `wcq-sa-${y + 3}`, w => wcqConmebol(w, y + 3)); at([8, 15], `wcq-as-${y + 3}`, w => wcqAfc(w, y + 3)); }
  if (isWC(y + 3)) at([8, 20], `wcq-na-${y + 3}`, w => wcqConcacaf(w, y + 3));
  if (isWC(y + 2)) { at([8, 15], `wcq-af-${y + 2}`, w => wcqCaf(w, y + 2)); at([8, 15], `wcq-oc-${y + 2}`, w => wcqOfc(w, y + 2)); }
  if (isWC(y + 1)) at([2, 15], `wcq-eu-${y + 1}`, w => wcqUefa(w, y + 1));
  if (isWC(y)) { at([2, 15], `wcq-po-${y}`, w => wcqPlayoff(w, y)); at([4, 5], `wc-${y}`, w => wcFinals(w, y)); }
  if (isCopa(y)) at([4, 1], `copa-${y}`, w => copaFinals(w, y));
  if (y % 2 === 0) at([8, 15], `cnl-${y}`, w => concacafNL(w, y));
  if (isGold(y)) at([6, 8], `gold-${y}`, w => goldFinals(w, y));
  if (isAfcon(y + 1) && y + 1 !== 2028) at([8, 15], `afconq-${y + 1}`, w => afconQual(w, y + 1));
  if (y + 1 === 2028) at([8, 15], `afconq-2028`, w => afconQual(w, 2028));
  if (isAfcon(y)) at([4, 1], `afcon-${y}`, w => afconFinals(w, y));
  if (isAsian(y + 1)) at([12, 1], `asian-${y + 1}`, w => asianFinals(w, y + 1));
  return out;
}

// ---------- Europe ----------

function nationsLeague(world, y) {
  const prev = world.intl.nlLeagues;
  const all = confNations('UEFA');
  let L;
  if (prev) L = prev.map(l => l.filter(c => all.includes(c)));
  else { const s = byElo(world, all); L = [s.slice(0, 16), s.slice(16, 32), s.slice(32, 48), s.slice(48)]; }
  const days = [...wdays(y, 'sep'), ...wdays(y, 'nov')];
  const comp = newComp(world, 'nl', `${y}-${String((y + 1) % 100).padStart(2, '0')}`, y);
  comp.kind = 'nl';
  const groups = [], names = [];
  L.forEach((lg, li) => {
    const n = lg.length >= 12 ? 4 : Math.max(1, Math.round(lg.length / 3));
    potGroups(world, lg, sizesFor(lg.length, n)).forEach((g, gi) => { groups.push(g); names.push(`League ${'ABCD'[li]}, group ${gi + 1}`); });
  });
  const st = rrStage('League phase', groups, days, true, { names });
  st.leagueOf = names.map(n => 'ABCD'.indexOf(n[7]));
  comp.stages.push(st);
  comp.data.L = L;
}
function nlNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const nm = c => nationName(c);
  if (st.type === 'rr') {
    const tables = tablesOf(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nm(r.key)} ${r.pts}`).join(', ')}`));
    const L = comp.data.L.map(l => l.slice());
    const up = [[], [], [], []], down = [[], [], [], []];
    tables.forEach((rows, gi) => {
      const li = st.leagueOf[gi];
      if (li > 0) up[li].push(rows[0].key);
      if (li < 3 && rows.length >= 4) down[li].push(rows[rows.length - 1].key);
    });
    for (let li = 0; li < 4; li++) {
      L[li] = L[li].filter(c => !up[li].includes(c) && !down[li].includes(c));
      if (li > 0) L[li].push(...down[li - 1]);
      if (li < 3) L[li].push(...up[li + 1]);
    }
    world.intl.nlLeagues = L;
    // League A quarter-finals: group winners against runners-up, two legs in March.
    const A = tables.filter((_, gi) => st.leagueOf[gi] === 0);
    const w = A.map(t => t[0].key), r = A.map(t => t[1].key);
    const pairs = [[w[0], r[1]], [w[1], r[0]], [w[2], r[3]], [w[3], r[2]]].filter(p => p[0] && p[1]);
    comp.stages.push(koStage('Finals', koRound('Quarter-finals', pairs, [D(comp.y + 1, [3, 22]), D(comp.y + 1, [3, 31])])));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nm, t)}`));
  const winners = R.ties.map(t => t.winner);
  if (R.name === 'Quarter-finals') { st.rounds.push(koRound('Semi-finals', [[winners[0], winners[1]], [winners[2], winners[3]]].filter(p => p[0] && p[1]), [D(comp.y + 1, [6, 5])], { neutral: true })); return; }
  if (R.name === 'Semi-finals') { st.rounds.push(koRound('Final', [[winners[0], winners[1]]], [D(comp.y + 1, [6, 9])], { neutral: true })); return; }
  finishComp(world, comp, R.ties[0]);
}

function euroQual(world, E) {
  const teams = confNations('UEFA');
  const days = [...wdays(E - 1, 'mar'), ...wdays(E - 1, 'jun'), ...wdays(E - 1, 'sep'), ...wdays(E - 1, 'nov')];
  qualComp(world, 'euroq', '', String(E), E, teams, 9, days);
}
function euroQualNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  if (st.type === 'rr') {
    const tables = tablesOf(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nationName(r.key)} ${r.pts}`).join(', ')}`));
    comp.data.direct = tables.flatMap(t => [t[0].key, t[1].key]);
    const pool = [...tables.map(t => t[2]), ...rankRows(tables.map(t => t[3]).filter(Boolean)).slice(0, 3)].filter(Boolean).map(r => r.key);
    comp.stages.push(koStage('Play-offs', koRound('Play-offs', seededPairs(byElo(world, pool)), [D(comp.y, [3, 26])])));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nationName, t)}`));
  comp.data.qualified = [...comp.data.direct, ...R.ties.map(t => t.winner)];
  done(world, comp);
}
function euroFinals(world, E) {
  const q = world.intl.comps.find(c => c.id === `euroq-${E}`);
  const teams = q && q.data.qualified ? q.data.qualified : byElo(world, confNations('UEFA')).slice(0, 24);
  finalsComp(world, 'euro', String(E), E, teams, 6, [D(E, [6, 11]), D(E, [6, 16]), D(E, [6, 21])],
    [['Round of 16', D(E, [6, 27])], ['Quarter-finals', D(E, [7, 2])], ['Semi-finals', D(E, [7, 6])], ['Final', D(E, [7, 9])]], 4);
}

// ---------- World Championship qualifying ----------

function wcqUefa(world, W) {
  const teams = confNations('UEFA').filter(c => !(HOSTS[W] || []).includes(c));
  const days = [...wdays(W - 1, 'mar'), ...wdays(W - 1, 'jun'), ...wdays(W - 1, 'sep'), ...wdays(W - 1, 'nov')];
  qualComp(world, 'wcq', 'eu-', `${W}, Europe`, W, teams, 12, days, { conf: 'UEFA' });
}
function wcqConmebol(world, W) {
  const teams = confNations('CONMEBOL').filter(c => !(HOSTS[W] || []).includes(c));
  const days = [...wdays(W - 3, 'sep'), ...wdays(W - 3, 'nov'), ...wdays(W - 2, 'mar'), ...wdays(W - 2, 'sep'), ...wdays(W - 2, 'nov')];
  qualComp(world, 'wcq', 'sa-', `${W}, South America`, W, teams, 1, days, { conf: 'CONMEBOL', stageName: 'League' });
}
function wcqCaf(world, W) {
  const teams = confNations('CAF').filter(c => !(HOSTS[W] || []).includes(c));
  const days = [...wdays(W - 2, 'sep'), ...wdays(W - 2, 'nov'), ...wdays(W - 1, 'mar'), ...wdays(W - 1, 'jun')];
  qualComp(world, 'wcq', 'af-', `${W}, Africa`, W, teams, 9, days, { conf: 'CAF' });
}
function wcqAfc(world, W) {
  const teams = byElo(world, confNations('AFC').filter(c => !(HOSTS[W] || []).includes(c))).slice(0, 36);
  const days = [...wdays(W - 3, 'sep'), ...wdays(W - 3, 'nov')];
  const c = qualComp(world, 'wcq', 'as-', `${W}, Asia`, W, teams, 9, days, { conf: 'AFC', stageName: 'Second round' });
  c.data.round = 2;
}
function wcqConcacaf(world, W) {
  const teams = byElo(world, confNations('CONCACAF').filter(c => !(HOSTS[W] || []).includes(c))).slice(0, 30);
  const days = [...wdays(W - 3, 'nov'), ...wdays(W - 2, 'mar'), wdays(W - 2, 'jun')[0]];
  const c = qualComp(world, 'wcq', 'na-', `${W}, North and Central America`, W, teams, 6, days, { conf: 'CONCACAF', double: false, stageName: 'Second round' });
  c.data.round = 2;
}
function wcqOfc(world, W) {
  const teams = byElo(world, confNations('OFC')).slice(0, 8);
  const c = qualComp(world, 'wcq', 'oc-', `${W}, Oceania`, W, teams, 2, wdays(W - 2, 'sep').slice(0, 3), { conf: 'OFC', double: false });
  c.data.round = 1;
}
const SLOTS = { UEFA: 16, CONMEBOL: 6, CAF: 9, AFC: 8, CONCACAF: 6, OFC: 1 };
function hostsIn(W, conf) { return (HOSTS[W] || []).filter(c => NATION[c].conf === conf).length; }

function wcqNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const W = comp.y, conf = comp.conf;
  const log = () => { if (st.type === 'rr') tablesOf(st).forEach((rows, gi) => comp.log.push(`${st.names && st.names[gi] ? st.names[gi] : st.name}: ${rows.map(r => `${nationName(r.key)} ${r.pts}`).join(', ')}`)); else { const R = st.rounds[st.rounds.length - 1]; R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nationName, t)}`)); } };
  log();
  const slots = SLOTS[conf] - hostsIn(W, conf);
  if (conf === 'UEFA') {
    if (st.type === 'rr') {
      const tables = tablesOf(st);
      comp.data.direct = tables.map(t => t[0].key);
      const ru = rankRows(tables.map(t => t[1])).slice(0, 8).map(r => r.key);
      comp.stages.push(koStage('Play-offs', koRound('Play-off semi-finals', seededPairs(byElo(world, ru)), [D(W, [3, 26])])));
      return;
    }
    const R = st.rounds[st.rounds.length - 1];
    if (R.name === 'Play-off semi-finals') { const w = R.ties.map(t => t.winner); st.rounds.push(koRound('Play-off finals', [[w[0], w[3]], [w[1], w[2]]].filter(p => p[0] && p[1]), [D(W, [3, 31])])); return; }
    comp.data.qualified = [...comp.data.direct, ...R.ties.map(t => t.winner)].slice(0, slots);
    return done(world, comp);
  }
  if (conf === 'CONMEBOL') {
    const rows = stageTable(st, 0);
    comp.data.qualified = rows.slice(0, slots).map(r => r.key);
    comp.data.toPO = rows[slots] ? [rows[slots].key] : [];
    return done(world, comp);
  }
  if (conf === 'CAF') {
    const winners = rankRows(tablesOf(st).map(t => t[0]));
    comp.data.qualified = winners.slice(0, slots).map(r => r.key);
    comp.data.toPO = winners.slice(slots, slots + 1).map(r => r.key);
    return done(world, comp);
  }
  if (conf === 'AFC') {
    if (st.type === 'rr' && comp.data.round === 2) {
      const tables = tablesOf(st);
      comp.data.asian = [...tables.flatMap(t => [t[0].key, t[1].key]), ...rankRows(tables.map(t => t[2]).filter(Boolean)).slice(0, 6).map(r => r.key)];
      const next = tables.flatMap(t => [t[0].key, t[1].key]);
      const days = [...wdays(W - 2, 'mar'), ...wdays(W - 2, 'jun'), ...wdays(W - 2, 'sep'), ...wdays(W - 2, 'nov')];
      comp.data.round = 3;
      comp.stages.push(rrStage('Third round', potGroups(world, next, sizesFor(next.length, 3)), days, true, { names: gnames(3) }));
      return;
    }
    if (st.type === 'rr' && comp.data.round === 3) {
      const tables = tablesOf(st);
      const direct = Math.max(0, slots - 2);
      comp.data.direct = tables.flatMap(t => [t[0].key, t[1].key]).slice(0, direct);
      const next = tables.flatMap(t => [t[2] && t[2].key, t[3] && t[3].key]).filter(Boolean);
      comp.data.round = 4;
      comp.stages.push(rrStage('Fourth round', potGroups(world, next, sizesFor(next.length, 2)), wdays(W - 1, 'sep').slice(0, 3), false, { names: gnames(2), neutral: true }));
      return;
    }
    if (st.type === 'rr' && comp.data.round === 4) {
      const tables = tablesOf(st);
      comp.data.direct.push(...tables.map(t => t[0].key));
      comp.data.round = 5;
      comp.stages.push(koStage('Fifth round', koRound('Fifth round', [byElo(world, tables.map(t => t[1].key))], wdays(W - 1, 'nov'))));
      return;
    }
    const R = st.rounds[st.rounds.length - 1];
    comp.data.qualified = comp.data.direct.slice(0, slots);
    comp.data.toPO = [R.ties[0].winner];
    return done(world, comp);
  }
  if (conf === 'CONCACAF') {
    if (comp.data.round === 2) {
      const tables = tablesOf(st);
      const next = tables.flatMap(t => [t[0].key, t[1].key]);
      comp.data.round = 3;
      comp.stages.push(rrStage('Third round', potGroups(world, next, sizesFor(next.length, 3)), [...wdays(W - 1, 'sep'), ...wdays(W - 1, 'nov')], true, { names: gnames(3) }));
      return;
    }
    const tables = tablesOf(st);
    comp.data.qualified = tables.flatMap(t => [t[0].key, t[1].key]).slice(0, slots);
    comp.data.toPO = rankRows(tables.map(t => t[2]).filter(Boolean)).slice(0, 2).map(r => r.key);
    return done(world, comp);
  }
  if (conf === 'OFC') {
    if (st.type === 'rr') {
      const tables = tablesOf(st);
      comp.stages.push(koStage('Finals', koRound('Semi-finals', [[tables[0][0].key, tables[1][1].key], [tables[1][0].key, tables[0][1].key]], [wdays(W - 2, 'nov')[0]], { neutral: true })));
      return;
    }
    const R = st.rounds[st.rounds.length - 1];
    if (R.name === 'Semi-finals') { st.rounds.push(koRound('Final', [[R.ties[0].winner, R.ties[1].winner]], [wdays(W - 2, 'nov')[1]], { neutral: true })); return; }
    comp.data.qualified = [R.ties[0].winner];
    comp.data.toPO = [R.ties[0].loser];
    return done(world, comp);
  }
}
function wcqPlayoff(world, W) {
  const pool = world.intl.comps.filter(c => c.key === 'wcq' && c.y === W && c.data.toPO).flatMap(c => c.data.toPO);
  const comp = newComp(world, 'wcq', `${W}, intercontinental play-off`, W, { sub: 'po-' });
  comp.conf = 'FIFA'; comp.kind = 'qual';
  const s = byElo(world, pool);
  comp.data.seeds = s.slice(0, 2);
  const rest = s.slice(2);
  if (rest.length < 4) { comp.data.qualified = s.slice(0, 2); return done(world, comp); }
  comp.stages.push(koStage('Play-off', koRound('Play-off semi-finals', [[rest[0], rest[3]], [rest[1], rest[2]]], [D(W, [3, 26])], { neutral: true })));
}
function wcqPoNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nationName, t)}`));
  if (R.name === 'Play-off semi-finals') { st.rounds.push(koRound('Play-off finals', [[comp.data.seeds[0], R.ties[1].winner], [comp.data.seeds[1], R.ties[0].winner]], [D(comp.y, [3, 31])], { neutral: true })); return; }
  comp.data.qualified = R.ties.map(t => t.winner);
  done(world, comp);
}
function wcFinals(world, W) {
  const q = world.intl.comps.filter(c => c.key === 'wcq' && c.y === W && c.data.qualified).flatMap(c => c.data.qualified);
  let teams = [...new Set([...(HOSTS[W] || []), ...q])];
  if (teams.length < 48) teams.push(...byElo(world, FIFA_CODES().filter(c => !teams.includes(c))).slice(0, 48 - teams.length));
  teams = teams.slice(0, 48);
  finalsComp(world, 'wc', String(W), W, teams, 12, [D(W, [6, 13]), D(W, [6, 18]), D(W, [6, 23])],
    [['Round of 32', D(W, [6, 28])], ['Round of 16', D(W, [7, 3])], ['Quarter-finals', D(W, [7, 8])], ['Semi-finals', D(W, [7, 13])], ['Final', D(W, [7, 19])]], 8);
}

// ---------- Other confederations' tournaments ----------

function copaFinals(world, y) {
  const teams = [...confNations('CONMEBOL'), ...byElo(world, confNations('CONCACAF')).slice(0, 6)];
  finalsComp(world, 'copa', String(y), y, teams, 4, [D(y, [6, 14]), D(y, [6, 18]), D(y, [6, 22])],
    [['Quarter-finals', D(y, [6, 27])], ['Semi-finals', D(y, [7, 2])], ['Final', D(y, [7, 6])]], 0);
}
function goldFinals(world, y) {
  const q = world.intl.comps.find(c => c.id === `cnl-A${y - 1}`);
  let teams = q && q.data.qualified ? q.data.qualified.slice(0, 16) : byElo(world, confNations('CONCACAF', true)).slice(0, 16);
  if (teams.length < 16) teams.push(...byElo(world, confNations('CONCACAF', true).filter(c => !teams.includes(c))).slice(0, 16 - teams.length));
  finalsComp(world, 'gold', String(y), y, teams, 4, [D(y, [6, 17]), D(y, [6, 21]), D(y, [6, 25])],
    [['Quarter-finals', D(y, [6, 29])], ['Semi-finals', D(y, [7, 3])], ['Final', D(y, [7, 7])]], 0);
}
function afconQual(world, A) {
  const hosts = AFCON_HOSTS[A] || [];
  const teams = byElo(world, confNations('CAF').filter(c => !hosts.includes(c))).slice(0, 48);
  const c = qualComp(world, 'afconq', '', String(A), A, teams, 12, [...wdays(A - 1, 'sep'), ...wdays(A - 1, 'nov')]);
  c.data.hosts = hosts;
}
function afconQualNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const tables = tablesOf(st);
  tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nationName(r.key)} ${r.pts}`).join(', ')}`));
  const need = 24 - comp.data.hosts.length;
  const w = tables.map(t => t[0].key), r = rankRows(tables.map(t => t[1])).map(x => x.key);
  comp.data.qualified = [...comp.data.hosts, ...w, ...r].slice(0, 24 - 0).slice(0, comp.data.hosts.length + need);
  done(world, comp);
}
function afconFinals(world, y) {
  const q = world.intl.comps.find(c => c.id === `afconq-${y}`);
  const teams = q && q.data.qualified ? q.data.qualified : byElo(world, confNations('CAF')).slice(0, 24);
  finalsComp(world, 'afcon', String(y), y, teams, 6, [D(y, [6, 20]), D(y, [6, 24]), D(y, [6, 28])],
    [['Round of 16', D(y, [7, 3])], ['Quarter-finals', D(y, [7, 7])], ['Semi-finals', D(y, [7, 11])], ['Final', D(y, [7, 17])]], 4);
}
function asianFinals(world, y) {
  const hosts = y === 2027 ? ['KSA'] : [];
  const wq = world.intl.comps.find(c => c.key === 'wcq' && c.conf === 'AFC' && c.data.asian && c.y >= y - 3);
  let teams = wq ? wq.data.asian.slice() : byElo(world, confNations('AFC'));
  teams = [...new Set([...hosts, ...teams])].slice(0, 24);
  finalsComp(world, 'asian', String(y), y, teams, 6, [D(y, [1, 8]), D(y, [1, 13]), D(y, [1, 18])],
    [['Round of 16', D(y, [1, 24])], ['Quarter-finals', D(y, [1, 29])], ['Semi-finals', D(y, [2, 1])], ['Final', D(y, [2, 5])]], 4);
}

// ---------- North and Central America: the Nations League ----------
// League A: the four top-ranked teams go straight to the quarter-finals; the other twelve play two Swiss-style
// groups of six (four matches each) in the September-October window, the top two of each joining the
// quarter-finals (two legs, November). Finals in March: semi-finals, third-place match and final.
// League B: four groups of four, home and away; League C: groups of three; both end in March finals.
// It decides the next summer's North American Nations Cup: League A's quarter-finalists and the third and fourth
// of its groups qualify, and the groups' fifth and sixth meet League B's group winners in one-off June prelims.
// Promotion and relegation by group position (simplified: no play-ins).
function concacafNL(world, y) {
  const all = confNations('CONCACAF', true);
  let L = world.intl.cnlLeagues;
  if (L) L = L.map(l => l.filter(c => all.includes(c)));
  else { const s = byElo(world, all); L = [s.slice(0, 16), s.slice(16, 32), s.slice(32)]; }
  const label = `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
  const sep = wdays(y, 'sep'), nov = wdays(y, 'nov');
  // League A.
  const A = newComp(world, 'cnl', `${label}, League A`, y, { sub: 'A' });
  A.kind = 'cnlA';
  const a = byElo(world, L[0]);
  A.data.seeds = a.slice(0, 4);
  const rest = a.slice(4);
  const groups = potGroups(world, rest, sizesFor(rest.length, 2));
  const fx = [];
  groups.forEach((g, gi) => {
    const rounds = circleRounds(shuffle(g.slice())).slice(0, 4);
    rounds.forEach((r, ri) => r.forEach(([h, x]) => fx.push([sep[ri], h, x, -1, -1, gi])));
  });
  fx.sort((p, q) => p[0] - q[0]);
  A.stages.push({ type: 'rr', name: 'Group stage', groups, names: ['Group A', 'Group B'], fx, done: false });
  A.data.L = L;
  // Leagues B and C.
  const BC = newComp(world, 'cnl', `${label}, Leagues B and C`, y, { sub: 'BC' });
  BC.kind = 'cnlBC';
  const bg = potGroups(world, L[1], sizesFor(L[1].length, 4)), cg = potGroups(world, L[2], sizesFor(L[2].length, Math.max(1, Math.round(L[2].length / 3))));
  const st = rrStage('Group stage', [...bg, ...cg], [...sep, ...nov], true, { names: [...bg.map((_, i) => `League B, group ${i + 1}`), ...cg.map((_, i) => `League C, group ${i + 1}`)] });
  st.bGroups = bg.length;
  BC.stages.push(st);
}
function circleRounds(list) {
  const t = list.slice(); if (t.length % 2) t.push(null);
  const n = t.length, out = [];
  for (let r = 0; r < n - 1; r++) { const g = []; for (let i = 0; i < n / 2; i++) { const p = t[i], q = t[n - 1 - i]; if (p !== null && q !== null) g.push((i === 0 ? r % 2 : i % 2) ? [q, p] : [p, q]); } out.push(g); t.splice(1, 0, t.pop()); }
  return out;
}
function cnlNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const nm = c => nationName(c), y = comp.y;
  const pair = (A, BC) => {
    // Once both group stages are over: promotion and relegation, and League B's winners for the prelims.
    if (!A || !BC || !A.data.groupsDone || !BC.data.groupsDone || world.intl.cnlSet === y) return;
    world.intl.cnlSet = y;
    const L = A.data.L.map(l => l.slice());
    const down = A.data.bottoms, upB = BC.data.bWinners.slice(0, 2), downB = BC.data.bBottoms, upC = BC.data.cUp;
    L[0] = [...L[0].filter(c => !down.includes(c)), ...upB];
    L[1] = [...L[1].filter(c => !upB.includes(c) && !downB.includes(c)), ...down, ...upC];
    L[2] = [...L[2].filter(c => !upC.includes(c)), ...downB];
    world.intl.cnlLeagues = L;
    A.data.prelimPool = [...A.data.fifthSixth, ...BC.data.bWinners];
  };
  const other = id => world.intl.comps.find(c => c.id === id);
  if (comp.kind === 'cnlA') {
    if (st.type === 'rr') {
      const tables = tablesOf(st);
      tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nm(r.key)} ${r.pts}`).join(', ')}`));
      const top = tables.map(t => [t[0].key, t[1].key]);
      comp.data.direct = [...comp.data.seeds, ...top.flat(), ...tables.flatMap(t => [t[2], t[3]].filter(Boolean).map(r => r.key))];
      comp.data.fifthSixth = tables.flatMap(t => [t[4], t[5]].filter(Boolean).map(r => r.key));
      comp.data.bottoms = tables.map(t => t[t.length - 1].key);
      comp.data.groupsDone = true;
      const s = comp.data.seeds, nov = wdays(y, 'nov');
      comp.stages.push(koStage('Knockout rounds', koRound('Quarter-finals', [[s[0], top[1][1]], [s[1], top[0][1]], [s[2], top[1][0]], [s[3], top[0][0]]].filter(p => p[0] && p[1]), nov)));
      pair(comp, other(`cnl-BC${y}`));
      return;
    }
    const R = st.rounds[st.rounds.length - 1];
    R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nm, t)}`));
    const w = R.ties.map(t => t.winner);
    if (R.name === 'Quarter-finals') { st.rounds.push(koRound('Semi-finals', [[w[0], w[1]], [w[2], w[3]]], [D(y + 1, [3, 25])], { neutral: true })); return; }
    if (R.name === 'Semi-finals') { comp.data.sf = R.ties.map(t => [t.winner, t.loser]); st.rounds.push(koRound('Third-place match', [[R.ties[0].loser, R.ties[1].loser]], [D(y + 1, [3, 28])], { neutral: true })); return; }
    if (R.name === 'Third-place match') { st.rounds.push(koRound('Final', [[comp.data.sf[0][0], comp.data.sf[1][0]]], [D(y + 1, [3, 31])], { neutral: true })); return; }
    if (R.name === 'Final') {
      world.intl.hist.push({ d: world.date, id: comp.id, key: 'cnl', label: comp.label, winner: R.ties[0].winner, runnerUp: R.ties[0].loser, final: tieSummary(nm, R.ties[0]) });
      comp.winner = R.ties[0].winner; comp.runnerUp = R.ties[0].loser;
      const pool = byElo(world, comp.data.prelimPool || comp.data.fifthSixth);
      if (pool.length >= 2) { st.rounds.push(koRound('Nations Cup prelims', seededPairs(pool), [wdays(y + 1, 'jun')[0]])); return; }
    }
    const prelim = R.name === 'Nations Cup prelims' ? R.ties.map(t => t.winner) : [];
    comp.data.qualified = [...comp.data.direct, ...prelim].slice(0, 16);
    comp.done = true; st.done = true;
    releaseSquads(world, comp);
    return;
  }
  // Leagues B and C.
  if (st.type === 'rr') {
    const tables = tablesOf(st);
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nm(r.key)} ${r.pts}`).join(', ')}`));
    const B = tables.slice(0, st.bGroups), C = tables.slice(st.bGroups);
    comp.data.bWinners = rankRows(B.map(t => t[0])).map(r => r.key);
    comp.data.bBottoms = B.map(t => t[t.length - 1].key);
    const cw = rankRows(C.map(t => t[0])).map(r => r.key), cr = rankRows(C.map(t => t[1]).filter(Boolean)).map(r => r.key);
    comp.data.cUp = [...cw, ...cr].slice(0, comp.data.bBottoms.length);
    comp.data.groupsDone = true;
    pair(other(`cnl-A${y}`), comp);
    const bf = comp.data.bWinners, cf = [...cw, ...cr].slice(0, 4);
    const sfs = [[bf[0], bf[3]], [bf[1], bf[2]], [cf[0], cf[3]], [cf[1], cf[2]]].filter(p => p[0] && p[1]);
    comp.stages.push(koStage('Finals', koRound('Semi-finals', sfs, [D(y + 1, [3, 25])], { neutral: true })));
    return;
  }
  const R = st.rounds[st.rounds.length - 1];
  R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nm, t)}`));
  if (R.name === 'Semi-finals') { const w = R.ties.map(t => t.winner); st.rounds.push(koRound('Finals', [[w[0], w[1]], [w[2], w[3]]].filter(p => p[0] && p[1]), [D(y + 1, [3, 28])], { neutral: true })); return; }
  R.ties.forEach((t, i) => world.intl.hist.push({ d: world.date, id: `${comp.id}-${i}`, key: 'cnl', label: `${comp.label.split(',')[0]}, League ${i ? 'C' : 'B'}`, winner: t.winner, runnerUp: t.loser, final: tieSummary(nm, t) }));
  comp.winner = R.ties[0].winner; comp.runnerUp = R.ties[0].loser;
  comp.done = true; st.done = true;
}

function done(world, comp) {
  comp.done = true;
  ntVerdict(world, comp);
  const st = comp.stages[comp.stages.length - 1]; if (st) st.done = true;
  const q = comp.data.qualified || [];
  const teams = [...new Set(comp.stages.flatMap(s => s.groups ? s.groups.flat() : s.rounds.flatMap(R => R.ties.flatMap(t => [t.h, t.a]))))];
  world.intl.hist.push({ d: world.date, id: comp.id, key: comp.key, label: comp.label, qualified: q, teams });
  const fin = comp.key === 'wcq' ? 'wc' : comp.key === 'euroq' ? 'euro' : comp.key === 'afconq' ? 'afcon' : null;
  if (fin) for (const c of q) fedPrize(world, c, { wc: 8e6, euro: 7e6, afcon: 3e6 }[fin], `qualifying for the ${natCompName(fin)}`);
  for (const c of followedNations(world)) {
    if (!comp.stages.some(s => s.groups ? s.groups.some(g => g.includes(c)) : s.rounds.some(R => R.ties.some(t => t.h === c || t.a === c)))) continue;
    world.news.unshift({ d: world.date, text: q.includes(c) ? `${nationName(c)} qualify for the ${natCompName(comp.key === 'wcq' ? 'wc' : comp.key === 'euroq' ? 'euro' : 'afcon')}.` : `${nationName(c)} miss out on the ${natCompName(comp.key === 'wcq' ? 'wc' : comp.key === 'euroq' ? 'euro' : 'afcon')}.` });
  }
}

function nextFor(world, comp) {
  if (comp.kind === 'finals') return finalsNext(world, comp);
  if (comp.key === 'nl') return nlNext(world, comp);
  if (comp.key === 'cnl') return cnlNext(world, comp);
  if (comp.key === 'euroq') return euroQualNext(world, comp);
  if (comp.key === 'afconq') return afconQualNext(world, comp);
  if (comp.key === 'wcq') return comp.id.startsWith('wcq-po') ? wcqPoNext(world, comp) : wcqNext(world, comp);
}

// ---------- Playing ----------

const K_FACTOR = { finals: 45, qual: 28, nl: 30 };

// A national match: from the user's live match when one was played for it, otherwise simulated.
function natResult(world, h, a, neutral, ko) {
  const o = world.intl.ntOverride;
  if (o && o.h === h && o.a === a) { world.intl.ntOverride = null; return o.res; }
  return simStr(natStr(world, h), natStr(world, a), neutral, ko);
}
function playNat(world, comp, m, day) {
  const res = natResult(world, m.h, m.a, m.neutral, m.ko);
  ntResult(world, m.h, m.a, res, comp.key, day);
  m.apply(res);
  eloUpdate(world, m.h, m.a, res, m.neutral, K_FACTOR[comp.kind] || 40);
  record(world, comp.key, m.h, m.a, res, day);
  capsFor(world, m.h, m.a, res);
  // Prize money for wins at a finals tournament.
  if (comp.kind === 'finals' && res.winner !== null && res.winner !== undefined) fedPrize(world, res.winner === 0 ? m.h : m.a, comp.key === 'wc' ? 1.5e6 : 1e6, `a win at the ${natCompName(comp.key)}`);
}

// Recent results for the International screen.
function record(world, key, h, a, res, day) {
  const r = world.intl.recent;
  r.unshift([day ?? world.date, key, h, a, res.hg + (res.et ? res.et[0] : 0), res.ag + (res.et ? res.et[1] : 0), res.pens ? (res.winner === 0 ? h : a) : null]);
  if (r.length > 300) r.length = 300;
}

// Friendlies on window days for nations without a match.
function friendlies(world, day, busy) {
  // The friendly arranged for the nation we manage.
  const ar = world.intl.ntFriendly && world.intl.ntFriendly[day];
  if (ar && !busy.has(ar.h) && !busy.has(ar.a)) {
    const res = natResult(world, ar.h, ar.a, false, null);
    ntResult(world, ar.h, ar.a, res, 'friendly', day);
    eloUpdate(world, ar.h, ar.a, res, false, 14);
    record(world, 'friendly', ar.h, ar.a, res, day);
    capsFor(world, ar.h, ar.a, res);
    busy.add(ar.h); busy.add(ar.a);
  }
  if (world.mgr && world.mgr.nt) busy.add(world.mgr.nt.code);
  const free = byElo(world, FIFA_CODES().filter(c => !busy.has(c)));
  for (let i = 0; i + 1 < free.length; i += 2) {
    if (!chance(0.5)) continue;
    const [h, a] = chance(0.5) ? [free[i], free[i + 1]] : [free[i + 1], free[i]];
    const res = simStr(natStr(world, h), natStr(world, a), false, null);
    ntResult(world, h, a, res, 'friendly', day);
    eloUpdate(world, h, a, res, false, 14);
    record(world, 'friendly', h, a, res, day);
    capsFor(world, h, a, res);
  }
}

// ---------- Call-ups ----------

export function eligible(world, code) {
  return Object.values(world.players).filter(p => p.nat === code && !p.guest && p.club && world.clubs[p.club]).sort((a, b) => b.ovr - a.ovr);
}
function callUp(world, code, why, until) {
  const threshold = eloOvr(natElo(world, code)) - (code === 'ENG' ? 7 : 6);
  const pool = eligible(world, code).filter(p => !p.inj);
  // The best players up to the nation's standard; a nation with few players in the full-detail world fills the
  // squad with the next best, down to a point.
  let auto = pool.filter(p => p.ovr >= threshold).slice(0, 23);
  if (auto.length < 23) auto = [...auto, ...pool.filter(p => p.ovr < threshold && p.ovr >= threshold - 10)].slice(0, 23);
  let ps = auto;
  const job = world.mgr && world.mgr.nt;
  const picks = world.intl.picks && world.intl.picks[code];
  if (job && job.code === code && picks && picks.length) {
    const chosen = picks.map(id => world.players[id]).filter(p => p && !p.inj && p.nat === code && world.clubs[p.club]);
    ps = [...chosen, ...pool.filter(p => !chosen.includes(p))].slice(0, Math.max(chosen.length, Math.min(23, chosen.length)));
    if (ps.length < 11) ps = [...ps, ...pool.filter(p => !ps.includes(p))].slice(0, 11);
  }
  if (!ps.length) return;
  world.intl.squads[code] = { pids: ps.map(p => p.id), auto: auto.map(p => p.id), until, why };
  for (const p of ps) p.intl = code;
  const mine = world.followed ? ps.filter(p => p.club === world.followed) : [];
  if (mine.length) world.news.unshift({ d: world.date, text: `${mine.map(p => `${p.f} ${p.l}`).join(', ')} ${mine.length === 1 ? 'has' : 'have'} been called up by ${nationName(code)} (${why}).` });
}
function release(world, code) {
  const s = world.intl.squads[code];
  if (!s) return;
  for (const id of s.pids) { const p = world.players[id]; if (p && p.intl === code) delete p.intl; }
  delete world.intl.squads[code];
}
function releaseSquads(world, comp) {
  for (const c of Object.keys(world.intl.squads)) {
    const s = world.intl.squads[c];
    if (s && s.why === natCompName(comp.key)) release(world, c);
  }
}

// A modelled nation's match: caps, goals, tiredness and the odd injury for the players picked.
function capsFor(world, h, a, res) {
  for (const [code, side] of [[h, 0], [a, 1]]) {
    const s = world.intl.squads[code];
    if (!s) continue;
    if (res.players) {
      // The user's live match: the players who actually played, and their goals.
      for (const x of res.players.filter(x => x.side === side)) {
        const p = world.players[x.id];
        if (!p || p.guest) continue;
        p.caps = (p.caps || 0) + 1; p.igoals = (p.igoals || 0) + (x.g || 0);
        p.cond = Math.max(50, (p.cond ?? 100) - 14 * Math.min(1, x.min / 90));
        if (x.inj) { p.inj = makeInjury(p); p.intl = null; }
      }
      continue;
    }
    const ps = s.pids.map(id => world.players[id]).filter(p => p && !p.inj);
    const xi = ps.slice(0, 11).concat(shuffle(ps.slice(11)).slice(0, 3));
    const goals = side === 0 ? res.hg : res.ag;
    for (const p of xi) { p.caps = (p.caps || 0) + 1; p.cond = Math.max(55, (p.cond ?? 100) - 12); if (chance(0.025)) { p.inj = makeInjury(p); p.intl = null; } }
    // Goals from the players picked, weighted by position; some go to players outside the full-detail world.
    const weight = p => ({ ST: 5, RW: 2.5, LW: 2.5, AM: 2.5, CM: 1, RM: 1.5, LM: 1.5, DM: 0.5, CB: 0.4 }[p.pos] || 0.2);
    const tot = xi.reduce((t, p) => t + weight(p), 0) * 1.6;
    for (let g = 0; g < goals; g++) {
      let r = rand() * tot;
      for (const p of xi) { r -= weight(p); if (r <= 0) { p.igoals = (p.igoals || 0) + 1; break; } }
    }
  }
}

// Windows open and close; tournaments keep their nations' players until they go out.
function windowTicks(world, day) {
  const y = new Date(day * 86400000).getUTCFullYear();
  for (const w of [...windowsOf(y - 1), ...windowsOf(y)]) {
    if (day >= w.from && day <= w.to && !world.intl.opened[w.id]) {
      world.intl.opened[w.id] = true;
      blendEngland(world);
      for (const c of modelled(world)) if (!world.intl.squads[c]) callUp(world, c, 'international window', w.to);
      arrangeFriendlies(world, w);
    }
  }
  for (const c of Object.keys(world.intl.squads)) {
    const s = world.intl.squads[c];
    if (s && s.until !== null && day > s.until) release(world, c);
  }
  // Finals tournaments: squads from the first match until the nation is out.
  for (const comp of world.intl.comps) {
    if (comp.kind !== 'finals' || comp.done) continue;
    const first = comp.stages[0].fx[0][0];
    if (day < first - 7) continue;
    const ko = comp.stages[1];
    const alive = c => !ko || ko.rounds[ko.rounds.length - 1].ties.some(t => t.h === c || t.a === c) && !ko.rounds.slice(0, -1).some(R => R.ties.some(t => t.loser === c));
    const mod = modelled(world);
    for (const c of new Set([...mod, ...Object.keys(world.intl.squads)])) {
      const inIt = comp.stages[0].groups.some(g => g.includes(c));
      if (!inIt) continue;
      const s = world.intl.squads[c];
      if (alive(c) && mod.includes(c) && (!s || s.why !== natCompName(comp.key))) { if (s) release(world, c); callUp(world, c, natCompName(comp.key), null); }
      if (!alive(c) && s && s.why === natCompName(comp.key)) release(world, c);
    }
  }
}

// Window days on which the nation we manage has no competitive match get a friendly against a nation of
// similar strength (arranged when the window opens, so it can be played on the match day screen).
function arrangeFriendlies(world, w) {
  const job = world.mgr && world.mgr.nt;
  if (!job) return;
  const code = job.code;
  world.intl.ntFriendly = world.intl.ntFriendly || {};
  for (const d of w.days) {
    if (d < world.date || world.intl.ntFriendly[d]) continue;
    const busy = world.intl.comps.some(c => !c.done && matchesOn(c, d).some(m => m.h === code || m.a === code));
    if (busy || !chance(0.75)) continue;
    const e = natElo(world, code);
    const opts = FIFA_CODES().filter(c => c !== code && Math.abs(natElo(world, c) - e) < 180 && NATION[c].conf === NATION[code].conf || c !== code && Math.abs(natElo(world, c) - e) < 120);
    if (!opts.length) continue;
    const opp = opts[Math.floor(rand() * opts.length)];
    world.intl.ntFriendly[d] = chance(0.5) ? { h: code, a: opp } : { h: opp, a: code };
  }
}

// The nation we manage needs a squad for a match day even before the window's call-up.
export function ensureSquad(world, code) {
  if (!world.intl.squads[code]) callUp(world, code, 'international window', world.date + 10);
  return world.intl.squads[code];
}

// ---------- Federations ----------
// Each modelled nation's federation has money (a yearly grant set by the nation's standing, plus prize money) and
// two facilities: a national training centre (players called up train there, and the team plays a little
// better) and a national academy (better homegrown youngsters at the country's clubs in full detail). Both start
// at the level of the best club facilities in the country.

const FED_KINDS = { train: 'National training centre', youth: 'National academy' };
export { FED_KINDS };
export function fedGrant(world, code) { return Math.round(1e6 * Math.pow(1.6, (natElo(world, code) - 1300) / 100) / 1e4) * 1e4; }
export function fedOf(world, code) {
  world.intl.fed = world.intl.fed || {};
  let f = world.intl.fed[code];
  if (!f) {
    const clubs = Object.values(world.clubs).filter(c => !c.guest && !c.ntTemp && homeNats(c.abroad || 'ENG').includes(code) && c.facilities);
    const best = k => clubs.length ? Math.max(...clubs.map(c => c.facilities[k] || 1)) : null;
    const base = Math.round(Math.max(1, Math.min(9, 2 + (natElo(world, code) - 1200) / 130)));
    f = { bal: fedGrant(world, code), train: best('train') ?? base, youth: best('youth') ?? Math.max(1, base - 1), projects: [], log: [] };
    world.intl.fed[code] = f;
  }
  return f;
}
export function fedCost(f, kind) { return Math.round(2e6 * Math.pow(1.35, f[kind]) / 1e5) * 1e5; }
export const FED_DAYS = 300;
function fedPrize(world, code, amount, why) {
  const f = world.intl.fed && world.intl.fed[code];
  if (!f) return;
  f.bal += amount;
  f.log.unshift({ d: world.date, amount, why }); if (f.log.length > 20) f.log.length = 20;
  if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) world.news.unshift({ d: world.date, text: `The federation receives prize money for ${why}.` });
}
export function fedBuild(world, code, kind) {
  const f = fedOf(world, code);
  if (!FED_KINDS[kind]) return 'Unknown facility.';
  if (f[kind] >= 10) return `The ${FED_KINDS[kind].toLowerCase()} is already as good as it can be.`;
  if (f.projects.some(p => p.kind === kind)) return 'That work is already under way.';
  const cost = fedCost(f, kind);
  if (f.bal < cost) return 'The federation cannot afford it.';
  f.bal -= cost;
  f.projects.push({ kind, done: world.date + FED_DAYS, cost });
  return `Work on the ${FED_KINDS[kind].toLowerCase()} has started. It will take about ten months.`;
}
// Daily: finished building work; yearly (from ntSummer): grants, and federations other than ours invest.
function fedTick(world) {
  for (const [code, f] of Object.entries(world.intl.fed || {})) {
    for (const p of f.projects.slice()) if (world.date >= p.done) {
      f.projects = f.projects.filter(x => x !== p);
      f[p.kind] = Math.min(10, f[p.kind] + 1);
      if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) world.news.unshift({ d: world.date, text: `The ${FED_KINDS[p.kind].toLowerCase()} has been improved to ${f[p.kind]} out of 10.` });
    }
  }
}
function fedYear(world) {
  for (const c of modelled(world)) fedOf(world, c);
  for (const [code, f] of Object.entries(world.intl.fed)) {
    const g = fedGrant(world, code);
    f.bal += g;
    f.log.unshift({ d: world.date, amount: g, why: 'the yearly grant' }); if (f.log.length > 20) f.log.length = 20;
    if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) continue;
    for (const kind of Object.keys(FED_KINDS).sort((a, b) => f[a] - f[b])) {
      if (f[kind] < 10 && !f.projects.some(p => p.kind === kind) && f.bal > fedCost(f, kind) * 2) { f.bal -= fedCost(f, kind); f.projects.push({ kind, done: world.date + FED_DAYS, cost: fedCost(f, kind) }); break; }
    }
  }
}

// ---------- Advancing ----------

export function createIntl(world) {
  world.intl = { v: 1, elo: Object.fromEntries(NATIONS.map(n => [n.code, n.elo])), comps: [], hist: [], made: {}, recent: [], squads: {}, opened: {}, nlLeagues: null, first: world.season };
}

function startDue(world, day) {
  const y0 = new Date(day * 86400000).getUTCFullYear();
  for (let y = world.intl.first; y <= y0 + 1; y++) {
    for (const s of schedule(y)) {
      if (world.intl.made[s.id] || s.day > day) continue;
      world.intl.made[s.id] = true;
      // Nothing that would already have started before the world began.
      if (s.day < dayNumber(world.intl.first, 6, 1)) continue;
      s.fn(world);
    }
  }
}

function playDayIntl(world, day) {
  const busy = new Set();
  for (const comp of world.intl.comps) for (const m of matchesOn(comp, day)) { busy.add(m.h); busy.add(m.a); }
  for (const comp of world.intl.comps) {
    if (comp.done) continue;
    const ms = matchesOn(comp, day);
    if (!ms.length) continue;
    for (const m of ms) playNat(world, comp, m, day);
    if (settle(comp, day)) nextFor(world, comp);
  }
  // Friendlies on the window match days.
  const y = new Date(day * 86400000).getUTCFullYear();
  if (windowsOf(y).some(w => w.days.includes(day)) && !world.intl.friendly[day]) { world.intl.friendly[day] = true; friendlies(world, day, busy); }
}

// Everything international up to and including `day` (no international match involves a full-detail club).
export function intlAdvance(world, day) {
  if (!world.intl) return;
  const I = world.intl;
  I.friendly = I.friendly || {};
  if (I.cursor === undefined) I.cursor = world.date - 1;
  for (let guard = 0; guard < 3000; guard++) {
    // The next thing to happen: a draw, a match day, or a window match day.
    const sd = nextScheduleDay(world);
    let md = Infinity;
    for (const comp of I.comps) for (const d of compDays(comp)) if (d < md) md = d;
    const y1 = new Date(I.cursor * 86400000).getUTCFullYear(), y2 = new Date(day * 86400000).getUTCFullYear();
    for (let y = y1; y <= y2; y++) for (const w of windowsOf(y)) for (const d of w.days) if (d > I.cursor && d < md) md = d;
    const n = Math.min(sd, md);
    if (n > day) break;
    if (sd <= md) { startDue(world, sd); continue; }
    windowTicks(world, md);
    playDayIntl(world, md);
    I.cursor = md;
  }
  I.cursor = Math.max(I.cursor, day);
  windowTicks(world, day);
  fedTick(world);
  if (new Date(day * 86400000).getUTCMonth() >= 7) ntSummer(world);
  prune(world);
}

function nextScheduleDay(world) {
  const y0 = new Date(Math.max(world.date, world.intl.cursor) * 86400000).getUTCFullYear();
  let best = Infinity;
  for (let y = world.intl.first; y <= y0 + 1; y++) for (const s of schedule(y)) if (!world.intl.made[s.id] && s.day < best) best = s.day;
  return best;
}

function prune(world) {
  const comps = world.intl.comps;
  world.intl.comps = comps.filter(c => !c.done || world.date - lastDay(c) < 400);
  for (const k of Object.keys(world.intl.friendly)) if (+k < world.date - 30) delete world.intl.friendly[k];
  for (const k of Object.keys(world.intl.opened)) if (+k.slice(0, 4) < new Date(world.date * 86400000).getUTCFullYear() - 1) delete world.intl.opened[k];
  if (world.intl.hist.length > 300) world.intl.hist.splice(0, world.intl.hist.length - 300);
}
function lastDay(c) {
  let d = 0;
  for (const st of c.stages) { if (st.fx) for (const f of st.fx) d = Math.max(d, f[0]); if (st.rounds) for (const R of st.rounds) d = Math.max(d, ...R.days); }
  return d;
}

export function intlComps(world) { return world.intl ? world.intl.comps : []; }

// ---------- The user as a national team manager ----------
// Jobs come up with the nations whose players are in the full-detail world (see modelled()). It is a job of its
// own: no club at the same time.

export const NT_REP = { ENG: 75, SCO: 55, WAL: 52, IRL: 52 };
// The reputation a nation wants: set for the home nations, otherwise from its rating (about 77 for the very best,
// 40 for the weakest).
export function ntRep(world, code) { return NT_REP[code] ?? Math.round(Math.max(40, Math.min(78, 40 + (natElo(world, code) - 1400) / 20))); }

function ntResult(world, h, a, res, key, day) {
  const job = world.mgr && world.mgr.nt;
  if (!job || (job.code !== h && job.code !== a)) return;
  const side = job.code === h ? 0 : 1;
  const gf = side ? res.ag : res.hg, ga = side ? res.hg : res.ag;
  const won = res.winner !== null && res.winner !== undefined ? res.winner === side : gf > ga;
  const lost = res.winner !== null && res.winner !== undefined ? res.winner !== side : gf < ga;
  if (won) job.w++; else if (lost) job.l++; else job.d++;
  world.mgr.rep = Math.max(0, Math.min(100, world.mgr.rep + (won ? 0.3 : lost ? -0.3 : 0)));
  const opp = nationName(side ? h : a);
  world.news.unshift({ d: day ?? world.date, text: `${natCompName(key)}: ${nationName(job.code)} ${gf}, ${opp} ${ga}${res.pens ? ` (${won ? nationName(job.code) : opp} win on penalties)` : ''}.` });
}

// Each August a home nation may change manager, more likely after missing a tournament.
export function ntSummer(world) {
  const I = world.intl;
  I.vacant = I.vacant || {};
  const y = new Date(world.date * 86400000).getUTCFullYear();
  if (I.ntYear === y) return;
  I.ntYear = y;
  fedYear(world);
  for (const k of Object.keys(I.ntFriendly || {})) if (+k < world.date) delete I.ntFriendly[k];
  for (const c of modelled(world)) {
    if (world.mgr && world.mgr.nt && world.mgr.nt.code === c) continue;
    const missed = I.hist.some(h => h.qualified && h.teams && h.d && world.date - h.d < 400 && h.teams.includes(c) && !h.qualified.includes(c));
    if (chance(missed ? 0.7 : 0.15)) {
      I.vacant[c] = world.date + 60;
      world.news.unshift({ d: world.date, text: `${nationName(c)} are looking for a new manager.` });
    }
  }
  for (const [c, until] of Object.entries(I.vacant)) if (world.date > until) delete I.vacant[c];
}

// Managing a national team is a job of its own: taking one means leaving your club (manager.js sets the hook).
export const ntHooks = { leaveClub: null };
export function ntSalary(world, code) { return Math.round((1500 + 2500 * Math.pow(1.5, (natElo(world, code) - 1400) / 100)) / 50) * 50; }
export function ntApply(world, code) {
  const I = world.intl, m = world.mgr;
  if (!m || !I.vacant || !I.vacant[code]) return 'That job is no longer open.';
  if (m.nt) return 'You already manage a national team.';
  if (m.rep < ntRep(world, code)) return `${nationName(code)} want a manager with a bigger reputation.`;
  delete I.vacant[code];
  const left = m.club && world.clubs[m.club] ? world.clubs[m.club].name : null;
  if (m.club && ntHooks.leaveClub) ntHooks.leaveClub(world);
  m.nt = { code, since: world.date, w: 0, d: 0, l: 0, salary: ntSalary(world, code) };
  I.picks = I.picks || {};
  I.picks[code] = null;
  fedOf(world, code);
  world.user = null;
  world.news.unshift({ d: world.date, text: `You are the new manager of ${nationName(code)}${left ? `, leaving ${left}` : ''}.` });
  return `You are the new manager of ${nationName(code)}${left ? `. You have left ${left}` : ''}.`;
}

export function ntResign(world, why = 'You resigned') {
  const m = world.mgr;
  if (!m || !m.nt) return null;
  const code = m.nt.code;
  m.ntHist = [...(m.ntHist || []), { ...m.nt, to: world.date }];
  m.nt = null;
  world.news.unshift({ d: world.date, text: `${why} as manager of ${nationName(code)}.` });
  return `${why} as manager of ${nationName(code)}.`;
}

// After a qualifying campaign or a tournament: credit, or the sack.
export function ntVerdict(world, comp) {
  const job = world.mgr && world.mgr.nt;
  if (!job) return;
  const c = job.code;
  if (comp.winner === c) { world.mgr.rep = Math.min(100, world.mgr.rep + 6); return; }
  if (comp.data && comp.data.qualified && comp.stages.some(s => s.groups && s.groups.some(g => g.includes(c)))) {
    if (comp.data.qualified.includes(c)) world.mgr.rep = Math.min(100, world.mgr.rep + 2);
    else { world.mgr.rep = Math.max(0, world.mgr.rep - 3); if (chance(0.5)) ntResign(world, 'You have been sacked'); }
  }
}

export function ntTogglePick(world, pid) {
  const job = world.mgr && world.mgr.nt;
  if (!job) return;
  const I = world.intl;
  I.picks = I.picks || {};
  let list = I.picks[job.code];
  if (!list) list = eligible(world, job.code).filter(p => p.ovr >= eloOvr(natElo(world, job.code)) - 6).slice(0, 23).map(p => p.id);
  list = list.includes(pid) ? list.filter(x => x !== pid) : [...list, pid].slice(0, 26);
  I.picks[job.code] = list;
}
