import { rescale } from './scale.js';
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
import { onDay, simStr, rrStage, koRound, koStage, seededPairs, drawPairs, stageTable, rankRows, compDays, matchesOn, settle, tieSummary } from './comp.js';
import { makeInjury } from './squad.js';
import { makeStaff } from './club.js';
import { homeNats } from './foreign.js';
import { hooks } from './hooks.js';
import { bumpStand, addXp, afterOurMatch, abOf } from './ability.js';
import { eligibleFor, prefers, canSwitch, noteCap } from './dual.js';

export const NAT_COMP_DEFAULTS = {
  wc: 'World Championship', wcq: 'World Championship qualifying', euro: 'European Championship', euroq: 'European Championship qualifying',
  nl: 'European Nations League', cnl: 'North American Nations League', copa: 'South American Championship', gold: 'North American Nations Cup',
  afcon: 'African Nations Cup', afconq: 'African Nations Cup qualifying', asian: 'Asian Nations Cup', friendly: 'Friendly',
  u21: 'European Under-21 Championship', u20: 'Under-20 World Championship', u17: 'Under-17 World Championship',
  eu19: 'European Under-19 Championship', eu17: 'European Under-17 Championship',
  as23: 'Asian Under-23 Cup', as20: 'Asian Under-20 Cup', as17: 'Asian Under-17 Cup',
  af23: 'African Under-23 Nations Cup', af20: 'African Under-20 Nations Cup', af17: 'African Under-17 Nations Cup',
  sa23: 'South American Olympic qualifying', sa20: 'South American Under-20 Championship', sa17: 'South American Under-17 Championship',
  na20: 'North American Under-20 Championship', na17: 'North American Under-17 qualifiers', oly: 'Olympic football tournament',
  oc16: 'Oceania Under-16 Championship', oc19: 'Oceania Under-19 Championship',
  u21q: 'European Under-21 Championship qualifying', eu19q: 'European Under-19 Championship qualifying', eu17q: 'European Under-17 Championship qualifying',
  as23q: 'Asian Under-23 Cup qualifying', as20q: 'Asian Under-20 Cup qualifying', as17q: 'Asian Under-17 Cup qualifying',
  af23q: 'African Under-23 Nations Cup qualifying', af20q: 'African Under-20 Nations Cup zonal qualifying', af17q: 'African Under-17 Nations Cup zonal qualifying',
  na20q: 'North American Under-20 qualifiers', oc16q: 'Oceania Under-16 Championship qualifying', oc19q: 'Oceania Under-19 Championship qualifying',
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
// A nation's Elo rating as the player rating its best squad would have, on the stretched scale (scale.js).
// Above 1800 it climbs more slowly, matching the best squads the leagues produce now that they are set to their
// real strength (data/strength.js).
export const eloOvr = e => rescale(e <= 1800 ? 40 + (e - 1000) / 25 : 72 + (e - 1800) / 40);
function natStr(world, code) {
  let s = eloStr(natElo(world, code));
  // The national training centre.
  const fed = world.intl.fed && world.intl.fed[code];
  if (fed) s += (fed.train - 10) * 0.175;
  if (fed && fed.staff) s += (NT_ROLES.reduce((t, r) => t + (fed.staff[r] ? fed.staff[r].rating : 40), 0) / NT_ROLES.length - 50) / 25;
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

// ---------- The world ranking ----------

// The world ranking works as FIFA's does: it starts from FIFA's points of 25 November 2026 and moves after every
// full international between FIFA members by importance x (result - expected result), the expected result coming
// from the points difference (no home advantage). A win on penalties counts 0.75 and a defeat on penalties 0.5,
// and in the knockout rounds of a finals tournament nobody loses points. Its order is the world ranking; the
// hidden rating (natElo) is what decides matches.
export function natRanking(world) {
  ensureRanking(world);
  const F = world.intl.fifa;
  return NATIONS.filter(n => !n.nonFifa).map(n => ({ code: n.code, pts: F[n.code] ?? n.fifa ?? 0, elo: Math.round(natElo(world, n.code)), conf: n.conf })).sort((a, b) => b.pts - a.pts);
}
// A world from before the ranking followed FIFA's: every nation's rating goes back to its new starting rating (in
// the order of FIFA's ranking) and its ranking points to FIFA's.
function ensureRanking(world) {
  const I = world.intl;
  if (!I || I.fifa) return;
  for (const n of NATIONS) I.elo[n.code] = n.elo;
  I.fifa = Object.fromEntries(NATIONS.filter(n => n.fifa).map(n => [n.code, n.fifa]));
}
// A World Championship drawn before the draw kept to FIFA's rules: if its groups break the confederation rule and
// no match has been played, it is drawn again (on the same days).
function ensureDraws(world) {
  const I = world.intl;
  if (I.drawRules) return;
  I.drawRules = 1;
  for (const comp of I.comps) {
    if (comp.key !== 'wc' || comp.kind !== 'finals' || comp.done || comp.stages.length !== 1) continue;
    const st = comp.stages[0];
    if (st.type !== 'rr' || st.fx.some(f => f[3] >= 0) || drawOk(st.groups)) continue;
    const days = [...new Set(st.fx.map(f => f[0]))].sort((a, b) => a - b);
    const groups = drawWithin(world, st.groups.flat(), st.groups.map(g => g.length), { hosts: HOSTS[comp.y] || [], order: list => byRanking(world, list) });
    comp.stages[0] = rrStage(st.name, groups, days, false, { names: st.names, neutral: st.neutral });
    comp.data.drawNo = (comp.data.drawNo || 0) + 1;
    const and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '');
    if (world.news) for (const code of followedNations(world)) {
      const gi = groups.findIndex(g => g.includes(code));
      if (gi >= 0) world.news.unshift({ d: world.date, text: `The ${natCompName('wc')} ${comp.label} has been drawn again under FIFA's rules. ${nationName(code)} are in ${st.names ? st.names[gi] : `group ${gi + 1}`}, with ${and(groups[gi].filter(c => c !== code).map(nationName))}.` });
    }
  }
}
// How much a match counts, as in FIFA's ranking: friendlies 10, Nations League league and group matches 15, Nations
// League knockouts, qualifiers and play-offs 25, continental finals 35 (40 from the quarter-finals), World Cup
// finals 50 (60 from the quarter-finals).
function fifaImportance(comp, m) {
  if (!comp) return 10;
  const late = !!(m.round && /quarter|semi|final|third/i.test(m.round.name));
  if (comp.kind === 'finals') return comp.key === 'wc' ? (late ? 60 : 50) : (late ? 40 : 35);
  if (comp.kind === 'nl' || comp.kind === 'cnlA' || comp.kind === 'cnlBC') return m.round ? 25 : 15;
  return 25;
}
function fifaUpdate(world, h, a, res, imp, finalsKo) {
  ensureRanking(world);
  const F = world.intl.fifa;
  if (F[h] === undefined || F[a] === undefined) return;
  const gh = res.hg + (res.et ? res.et[0] : 0), ga = res.ag + (res.et ? res.et[1] : 0);
  const wh = res.pens ? (res.winner === 0 ? 0.75 : 0.5) : gh > ga ? 1 : gh < ga ? 0 : 0.5;
  const wa = res.pens ? (res.winner === 1 ? 0.75 : 0.5) : 1 - wh;
  const eh = 1 / (Math.pow(10, -(F[h] - F[a]) / 600) + 1);
  let dh = imp * (wh - eh), da = imp * (wa - (1 - eh));
  if (finalsKo) { dh = Math.max(0, dh); da = Math.max(0, da); }
  F[h] = Math.round((F[h] + dh) * 100) / 100;
  F[a] = Math.round((F[a] + da) * 100) / 100;
}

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
// Nations in the order of the world ranking (FIFA's points), best first.
function byRanking(world, list) {
  ensureRanking(world);
  const F = world.intl.fifa;
  const pts = c => F[c] ?? (NATION[c] && NATION[c].fifa) ?? 0;
  return list.slice().sort((a, b) => pts(b) - pts(a) || natElo(world, b) - natElo(world, a));
}
const confOf = c => (NATION[c] ? NATION[c].conf : '');
// How many teams of each confederation a group may have: one at most, unless a confederation has more teams than
// there are groups (Europe at the World Championship), when every group has at least one and at most two (as even
// a spread as the numbers allow).
function confLimits(teams, G) {
  const total = {};
  for (const c of teams) total[confOf(c)] = (total[confOf(c)] || 0) + 1;
  return { total, lo: k => Math.floor((total[k] || 0) / G), hi: k => Math.ceil((total[k] || 0) / G) };
}
// Do these groups keep to the confederation rule?
function drawOk(groups) {
  const { total, lo, hi } = confLimits(groups.flat(), groups.length);
  return groups.every(g => Object.keys(total).every(k => { const n = g.filter(c => confOf(c) === k).length; return n >= lo(k) && n <= hi(k); }));
}
// The draw of a world tournament, as FIFA makes it: the hosts head the first groups (A1, B1 and so on), the pots
// follow the world ranking with the hosts in the first, and the pots are drawn in turn into groups A onwards, each
// team going to the first group where it keeps to the confederation rule (above) and the rest of the draw can
// still be completed. Returns the groups, or null if no draw can keep to the rules.
function worldDraw(world, teams, sizes, { hosts = [], order = list => byElo(world, list) } = {}) {
  const G = sizes.length;
  const hs = hosts.filter(c => teams.includes(c)).slice(0, G);
  const ranked = [...hs, ...order(teams.filter(c => !hs.includes(c)))];
  const pots = [];
  for (let k = 0, i = 0; i < ranked.length && sizes.some(z => z > k); k++) {
    const n = sizes.filter(z => z > k).length;
    pots.push(ranked.slice(i, i + n));
    i += n;
  }
  const { total, lo, hi } = confLimits(ranked, G);
  const mins = Object.keys(total).filter(k => lo(k) > 0);
  // Each group's places, one for each pot.
  const groups = sizes.map(z => Array(z).fill(null)), cnt = sizes.map(() => ({}));
  const put = (c, g, k) => { groups[g][k] = c; cnt[g][confOf(c)] = (cnt[g][confOf(c)] || 0) + 1; };
  const take = (c, g, k) => { groups[g][k] = null; cnt[g][confOf(c)]--; };
  const fits = (c, g, k) => sizes[g] > k && groups[g][k] === null && (cnt[g][confOf(c)] || 0) < hi(confOf(c));
  // Can every group still get each confederation's minimum, from the teams left in the pots it still has a place
  // for?
  const viable = rest => {
    for (const K of mins) {
      const left = pots.map(() => 0);
      let all = 0;
      for (const [c, k] of rest) if (confOf(c) === K) { left[k]++; all++; }
      let need = 0;
      for (let g = 0; g < G; g++) {
        const d = lo(K) - (cnt[g][K] || 0);
        if (d <= 0) continue;
        need += d;
        let can = 0;
        for (let k = 0; k < sizes[g]; k++) if (groups[g][k] === null) can += left[k];
        if (can < d) return false;
      }
      if (need > all) return false;
    }
    return true;
  };
  // Finish the draw with the teams left (each with its pot), if it can be done: the team with the fewest groups
  // open to it is placed first (its groups tried in a random order when mix is set). A finished draw is kept in
  // found.
  let budget = 0, mix = false, found = null;
  const finish = rest => {
    if (--budget < 0) return false;
    if (!rest.length) { found = groups.map(g => g.slice()); return true; }
    let best = -1, opts = null;
    for (let i = 0; i < rest.length; i++) {
      const [c, k] = rest[i], o = [];
      for (let g = 0; g < G; g++) if (fits(c, g, k)) o.push(g);
      if (!o.length) return false;
      if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length === 1) break; }
    }
    const [c, k] = rest[best];
    const next = rest.slice(0, best).concat(rest.slice(best + 1));
    for (const g of mix ? shuffle(opts) : opts) {
      put(c, g, k);
      const ok = viable(next) && finish(next);
      take(c, g, k);
      if (ok) return true;
    }
    return false;
  };
  hs.forEach((c, g) => put(c, g, 0));
  // First, one complete draw within the rules (the witness), if there is one; every team is then placed in the first
  // group that leaves a complete draw, the witness's group at the latest, so the draw can never get stuck.
  const all = pots.flatMap((p, k) => p.filter(c => !hs.includes(c)).map(c => [c, k]));
  if (!viable(all)) return null;
  let wit = null;
  for (let i = 0; i < 40 && !wit; i++) { mix = i > 0; budget = 20000; if (finish(all)) wit = found; }
  mix = false;
  if (!wit) return null;
  for (let k = 0; k < pots.length; k++) {
    const draw = shuffle(pots[k].filter(c => !hs.includes(c)));
    for (let t = 0; t < draw.length; t++) {
      const c = draw[t];
      const rest = [...draw.slice(t + 1).map(x => [x, k]), ...pots.slice(k + 1).flatMap((p, j) => p.map(x => [x, k + 1 + j]))];
      const wg = wit.findIndex(gr => gr[k] === c);
      for (let g = 0; g < G; g++) {
        if (!fits(c, g, k)) continue;
        put(c, g, k);
        if (g === wg) break;
        budget = 3000;
        if (viable(rest) && finish(rest)) { wit = found; break; }
        take(c, g, k);
      }
    }
  }
  return groups;
}
// A world tournament's groups by FIFA's draw (or, should no draw keep to the rules, by pots alone).
function drawWithin(world, teams, sizes, draw) {
  for (let i = 0; i < 5; i++) { const g = worldDraw(world, teams, sizes, draw); if (g) return g; }
  return potGroups(world, teams, sizes);
}
// The first knockout round never brings two teams from the same group together again: a pairing that would is
// changed with the nearest one that puts both right (the better-placed teams keep their places in the draw).
function apart(pairs, groupOf) {
  const same = ([a, b]) => groupOf[a] !== undefined && groupOf[a] === groupOf[b];
  for (let i = 0; i < pairs.length; i++) {
    if (!same(pairs[i])) continue;
    for (let d = 1; d < pairs.length && same(pairs[i]); d++) for (const j of [i + d, i - d]) {
      if (j < 0 || j >= pairs.length || !same(pairs[i])) continue;
      const A = [pairs[i][0], pairs[j][1]], B = [pairs[j][0], pairs[i][1]];
      if (!same(A) && !same(B)) { pairs[i] = A; pairs[j] = B; }
    }
  }
  return pairs;
}
const gnames = n => Array.from({ length: n }, (_, i) => `Group ${String.fromCharCode(65 + i)}`);
function sizesFor(n, groups) { const base = Math.floor(n / groups), extra = n % groups; return Array.from({ length: groups }, (_, i) => base + (i < extra ? 1 : 0)); }

function tieOrder(T) { if (T <= 1) return [0]; const prev = tieOrder(T / 2); return prev.flatMap(i => [i, T - 1 - i]); }

// A finals tournament: single round-robin groups of four at neutral venues, then knockouts.
// A world tournament gives its draw's rules (draw: hosts, and the order of the pots); the others are drawn by pots.
function finalsComp(world, key, label, y, teams, groups, gDates, ko, thirds, extra = {}, draw = null) {
  const comp = newComp(world, key, label, y, extra);
  comp.data.ko = ko; comp.data.thirds = thirds; comp.kind = 'finals';
  const sizes = extra.sizes || Array(groups).fill(4);
  comp.stages.push(rrStage('Group stage', draw ? drawWithin(world, teams, sizes, draw) : potGroups(world, teams, sizes), gDates, false, { names: gnames(groups), neutral: true }));
  delete comp.sizes;
  return comp;
}
function finalsNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1];
  const nm = c => nationName(c);
  if (st.type === 'rr') {
    const tables = st.groups.map((_, gi) => stageTable(st, gi));
    tables.forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nm(r.key)} ${r.pts}`).join(', ')}`));
    if (!comp.data.ko.length) return groupsOnlyDone(world, comp, st, tables);
    const w = rankRows(tables.map(t => t[0])).map(r => r.key), r2 = rankRows(tables.map(t => t[1])).map(r => r.key);
    const t3 = rankRows(tables.map(t => t[2]).filter(Boolean)).slice(0, comp.data.thirds).map(r => r.key);
    const seeds = [...w, ...r2, ...t3];
    const groupOf = {};
    st.groups.forEach((g, gi) => g.forEach(c => { groupOf[c] = gi; }));
    const pairs = apart(seededPairs(seeds), groupOf);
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
// A tournament that is only a group stage (the North American Under-17 qualifiers).
function groupsOnlyDone(world, comp, st, tables) {
  st.done = true; comp.done = true;
  comp.winner = tables[0][0].key; comp.runnerUp = null;
  ntVerdict(world, comp);
  if (comp.youth) youthDone(world, comp);
  world.intl.hist.push({ d: world.date, id: comp.id, key: comp.key, label: comp.label, qualified: tables.flatMap(t => t.slice(0, 2).map(r => r.key)), teams: st.groups.flat() });
  releaseSquads(world, comp);
}
function finishComp(world, comp, t) {
  comp.done = true; comp.winner = t.winner; comp.runnerUp = t.loser;
  ntVerdict(world, comp);
  comp.stages[comp.stages.length - 1].done = true;
  world.intl.hist.push({ d: world.date, id: comp.id, key: comp.key, label: comp.label, winner: t.winner, runnerUp: t.loser, final: tieSummary(nationName, t) });
  if (comp.youth) youthDone(world, comp);
  const big = comp.youth ? (YOUTH[comp.key] && YOUTH[comp.key].world ? 5e5 : 2.5e5) : { wc: 30e6, euro: 20e6 }[comp.key] || 8e6;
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
  // Youth tournaments and their qualifying rounds.
  // Each is set up ten days before it starts; the world championships take their teams from the continental ones.
  for (const [key, Y] of Object.entries(YOUTH)) if (Y.when(y)) out.push({ day: D(y, Y.start) - 10, id: `${key}-${y}`, fn: w => youthFinals(w, key, y) });
  for (const q of youthQualSchedule(y)) out.push(q);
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
  const s = byRanking(world, pool);
  comp.data.seeds = s.slice(0, 2);
  const rest = s.slice(2);
  if (rest.length < 4) { comp.data.qualified = s.slice(0, 2); return done(world, comp); }
  // Two pathways, as FIFA draws them: each seed meets the winner of a semi-final in its pathway's final (the first
  // seed the second semi-final's), with no two teams from the same confederation in a pathway.
  let semis = [[rest[0], rest[3]], [rest[1], rest[2]]];
  for (let i = 0; i < 60; i++) {
    const r = shuffle(rest.slice(0, 4)), ps = [[r[0], r[1]], [r[2], r[3]]];
    if ([[s[0], ...ps[1]], [s[1], ...ps[0]]].every(p => new Set(p.map(confOf)).size === p.length)) { semis = ps; break; }
  }
  comp.stages.push(koStage('Play-off', koRound('Play-off semi-finals', semis, [D(W, [3, 26])], { neutral: true })));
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
    [['Round of 32', D(W, [6, 28])], ['Round of 16', D(W, [7, 3])], ['Quarter-finals', D(W, [7, 8])], ['Semi-finals', D(W, [7, 13])], ['Final', D(W, [7, 19])]], 8,
    {}, { hosts: HOSTS[W] || [], order: list => byRanking(world, list) });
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
  const finName = natCompName(comp.youth ? comp.data.fin : fin || 'afcon');
  if (fin) for (const c of q) fedPrize(world, c, { wc: 8e6, euro: 7e6, afcon: 3e6 }[fin], `qualifying for the ${natCompName(fin)}`);
  for (const c of followedNations(world)) {
    if (!comp.stages.some(s => s.groups ? s.groups.some(g => g.includes(c)) : s.rounds.some(R => R.ties.some(t => t.h === c || t.a === c)))) continue;
    world.news.unshift({ d: world.date, text: q.includes(c) ? `${nationName(c)} qualify for the ${finName}.` : `${nationName(c)} miss out on the ${finName}.` });
  }
}

function nextFor(world, comp) {
  if (comp.kind === 'yq') return yqNext(world, comp);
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
  if (comp.youth) return playYouth(world, comp, m, day);
  const res = natResult(world, m.h, m.a, m.neutral, m.ko);
  ntResult(world, m.h, m.a, res, comp.key, day);
  m.apply(res);
  eloUpdate(world, m.h, m.a, res, m.neutral, K_FACTOR[comp.kind] || 40);
  fifaUpdate(world, m.h, m.a, res, fifaImportance(comp, m), comp.kind === 'finals' && !!m.round);
  record(world, comp.key, m.h, m.a, res, day);
  capsFor(world, m.h, m.a, res, true, comp.kind === 'finals');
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
    fifaUpdate(world, ar.h, ar.a, res, 10, false);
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
    fifaUpdate(world, h, a, res, 10, false);
    record(world, 'friendly', h, a, res, day);
    capsFor(world, h, a, res);
  }
}

// ---------- Call-ups ----------

// Players of a nationality in the full-detail world, best first (an index built once per day).
let elig = { world: null, date: -1, n: 0, map: null };
export function eligible(world, code) {
  const n = Object.keys(world.players).length;
  if (elig.world !== world || elig.date !== world.date || elig.n !== n) {
    const map = {};
    for (const p of Object.values(world.players)) {
      if (p.guest || !p.club || !world.clubs[p.club] || world.clubs[p.club].ntTemp) continue;
      (map[p.nat] = map[p.nat] || []).push(p);
      if (p.nat2 && p.nat2 !== p.nat) (map[p.nat2] = map[p.nat2] || []).push(p);
    }
    for (const k of Object.keys(map)) map[k].sort((a, b) => b.ovr - a.ovr);
    elig = { world, date: world.date, n, map };
  }
  return (elig.map[code] || []).filter(p => eligibleFor(world, p, code));
}
// A dual national who is not yet tied picks the nation he would rather play for.
export function wouldPlayFor(world, p, code) {
  if (prefers(world, p, c => natElo(world, c), c => eloOvr(natElo(world, c))) === code || (p.tied === code && !canSwitch(world, p))) return true;
  // Our national team: a manager who recruits well wins over some dual nationals who would have gone the other way
  // (the same players every time, more of them the better his negotiation).
  const job = world.mgr && world.mgr.nt;
  if (job && job.code === code && p.nat2 && (p.nat === code || p.nat2 === code) && (!p.tied || canSwitch(world, p))) {
    const roll = ((p.id * 2654435761) >>> 0) % 1000 / 1000;
    return roll < 0.45 * abOf(world, { nt: code }, 'neg') / 100;
  }
  return false;
}
function callUp(world, code, why, until) {
  const threshold = eloOvr(natElo(world, code)) - (code === 'ENG' ? 7 : 6);
  const pool = eligible(world, code).filter(p => !p.inj && (!p.intl || p.intl === code) && wouldPlayFor(world, p, code));
  // The best players up to the nation's standard; a nation with few players in the full-detail world fills the
  // squad with the next best, down to a point.
  let auto = pool.filter(p => p.ovr >= threshold).slice(0, 23);
  if (auto.length < 23) auto = [...auto, ...pool.filter(p => p.ovr < threshold && p.ovr >= threshold - 10)].slice(0, 23);
  let ps = auto;
  const job = world.mgr && world.mgr.nt;
  const picks = world.intl.picks && world.intl.picks[code];
  if (job && job.code === code && picks && picks.length) {
    const all = picks.map(id => world.players[id]).filter(p => p && !p.inj && eligibleFor(world, p, code) && world.clubs[p.club]);
    const chosen = all.filter(p => wouldPlayFor(world, p, code) && (!p.intl || p.intl === code));
    const no = all.filter(p => !chosen.includes(p));
    if (no.length) world.news.unshift({ d: world.date, text: `${no.map(p => `${p.f} ${p.l}`).join(', ')} turned down the call-up: ${no.length === 1 ? 'he would' : 'they would'} rather play for ${no.map(p => nationName(p.tied && p.tied !== code ? p.tied : p.nat === code ? p.nat2 : p.nat)).filter((x, i, a) => a.indexOf(x) === i).join(' or ')}.` });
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
function capsFor(world, h, a, res, competitive = false, finals = false) {
  const tie = (p, code) => { const msg = noteCap(world, p, code, competitive, finals); if (msg) world.news.unshift({ d: world.date, text: msg }); };
  for (const [code, side] of [[h, 0], [a, 1]]) {
    const s = world.intl.squads[code];
    if (!s) continue;
    if (res.players) {
      // The user's live match: the players who actually played, and their goals.
      for (const x of res.players.filter(x => x.side === side)) {
        const p = world.players[x.id];
        if (!p || p.guest) continue;
        p.caps = (p.caps || 0) + 1; p.igoals = (p.igoals || 0) + (x.g || 0); tie(p, code);
        p.cond = Math.max(50, (p.cond ?? 100) - 14 * Math.min(1, x.min / 90));
        if (x.inj) { p.inj = makeInjury(p); p.intl = null; }
      }
      continue;
    }
    const ps = s.pids.map(id => world.players[id]).filter(p => p && !p.inj);
    const xi = ps.slice(0, 11).concat(shuffle(ps.slice(11)).slice(0, 3));
    const goals = side === 0 ? res.hg : res.ag;
    for (const p of xi) { p.caps = (p.caps || 0) + 1; tie(p, code); p.cond = Math.max(55, (p.cond ?? 100) - 12); if (chance(0.0125)) { p.inj = makeInjury(p); p.intl = null; } }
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
    if (comp.kind !== 'finals' || comp.done || comp.youth) continue;
    const first = comp.stages[0].fx[0][0];
    if (day < first - 7) continue;
    const ko = comp.stages[1];
    const alive = c => !ko || ko.rounds[ko.rounds.length - 1].ties.some(t => t.h === c || t.a === c) && !ko.rounds.slice(0, -1).some(R => R.ties.some(t => t.loser === c));
    const mod = modelled(world);
    for (const c of new Set([...mod, ...Object.keys(world.intl.squads)])) {
      const inIt = comp.stages[0].groups.some(g => g.includes(c));
      if (!inIt) continue;
      const s = world.intl.squads[c];
      if (alive(c) && mod.includes(c) && (!s || s.why !== natCompName(comp.key))) { if (s) release(world, c); callUp(world, c, natCompName(comp.key), null); camp(world, c); }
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
    const busy = world.intl.comps.some(c => !c.done && !c.youth && matchesOn(c, d).some(m => m.h === code || m.a === code));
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

// ---------- Youth tournaments ----------
// Continental youth championships (checked against the confederations' calendars, late 2026) and the world
// championships and Olympic tournament they qualify for. Qualifying rounds are not played: places at a continental
// championship go by youth strength within the confederation. The world tournaments take the best-placed teams
// of the continental ones (filled by strength if one has not been played yet). Each team's strength comes from
// its senior rating, its national academy, and, for nations whose players are in the game, how good its young
// players actually are. Those players get youth caps and goals (they stay with their clubs).
//   key: age limit, groups (sizes), the best thirds that go through, start [month, day], knockout rounds, years.
const ko3 = (qf, sf, f) => [['Quarter-finals', qf], ['Semi-finals', sf], ['Final', f]];
const ko2 = (sf, f) => [['Semi-finals', sf], ['Final', f]];
const odd = y => y % 2 === 1, even = y => y % 2 === 0, every = () => true, olympic = y => y % 4 === 0;
const YOUTH = {
  // Europe: Under-21 (June of odd years, 16 teams), Under-19 (every July, 8), Under-17 (every May, 8).
  u21: { age: 21, gap: 8, conf: { UEFA: 16 }, groups: 4, thirds: 0, start: [6, 12], ko: ko3([6, 24], [6, 27], [6, 30]), when: odd },
  eu19: { age: 19, gap: 12, conf: { UEFA: 8 }, groups: 2, thirds: 0, start: [7, 1], ko: ko2([7, 10], [7, 13]), when: every },
  eu17: { age: 17, gap: 16, conf: { UEFA: 8 }, groups: 2, thirds: 0, start: [5, 19], ko: ko2([5, 28], [5, 31]), when: every },
  // Asia: Under-23 (every four years from 2028, the Olympic qualifier), Under-20 (March-April of odd years),
  // Under-17 (every year); 16 teams each.
  // (The Under-23 Cup is every two years; the game starts with the 2028 edition, the Olympic qualifier.)
  as23: { age: 23, gap: 6, conf: { AFC: 16 }, groups: 4, thirds: 0, start: [1, 7], ko: ko3([1, 17], [1, 20], [1, 24]), when: y => even(y) && y >= 2028 },
  as20: { age: 20, gap: 10, conf: { AFC: 16 }, groups: 4, thirds: 0, start: [3, 24], ko: ko3([4, 3], [4, 7], [4, 10]), when: odd },
  as17: { age: 17, gap: 16, conf: { AFC: 16 }, groups: 4, thirds: 0, start: [5, 4], ko: ko3([5, 14], [5, 17], [5, 20]), when: every },
  // Africa: Under-23 (8 teams, November of the year before the Olympics), Under-20 (12, February-March of odd
  // years), Under-17 (16, every May).
  af23: { age: 23, gap: 6, conf: { CAF: 8 }, groups: 2, thirds: 0, start: [11, 6], ko: ko2([11, 16], [11, 20]), when: y => (y + 1) % 4 === 0 },
  af20: { age: 20, gap: 10, conf: { CAF: 12 }, groups: 3, thirds: 2, start: [2, 14], ko: ko3([2, 25], [3, 1], [3, 5]), when: odd },
  af17: { age: 17, gap: 16, conf: { CAF: 16 }, groups: 4, thirds: 0, start: [5, 13], ko: ko3([5, 24], [5, 28], [6, 1]), when: every },
  // South America (all ten nations, two groups of five): Olympic qualifying (January of Olympic years),
  // Under-20 (January-February of odd years), Under-17 (every April).
  sa23: { age: 23, gap: 6, conf: { CONMEBOL: 10 }, groups: 2, sizes: [5, 5], thirds: 0, start: [1, 20], ko: ko2([2, 5], [2, 8]), when: olympic },
  sa20: { age: 20, gap: 10, conf: { CONMEBOL: 10 }, groups: 2, sizes: [5, 5], thirds: 0, start: [1, 22], ko: ko2([2, 5], [2, 7]), when: odd },
  sa17: { age: 17, gap: 16, conf: { CONMEBOL: 10 }, groups: 2, sizes: [5, 5], thirds: 0, start: [4, 3], ko: ko2([4, 17], [4, 19]), when: every },
  // North and Central America: Under-20 (12 teams, July-August of even years), Under-17 (16, every February).
  na20: { age: 20, gap: 10, conf: { CONCACAF: 12 }, groups: 3, thirds: 2, start: [7, 24], ko: ko3([8, 4], [8, 7], [8, 9]), when: even },
  // From 2027 the Under-17 qualifiers are 16 teams in four groups (February), the top two of each going to the World
  // Championship, with no knockout rounds.
  na17: { age: 17, gap: 16, conf: { CONCACAF: 16 }, groups: 4, thirds: 0, start: [2, 8], ko: [], when: every },
  // Oceania: Under-16 (every July, eight teams after a qualifying round, the top three to the Under-17 World
  // Championship) and Under-19 (even years, late August to September, the two finalists to the Under-20 World
  // Championship). There is no third-place match here: the better semi-final loser in the group stage is third.
  oc16: { age: 16, gap: 18, conf: { OFC: 8 }, groups: 2, thirds: 0, start: [7, 12], ko: ko2([7, 22], [7, 25]), when: every },
  oc19: { age: 19, gap: 12, conf: { OFC: 8 }, groups: 2, thirds: 0, start: [8, 30], ko: ko2([9, 9], [9, 12]), when: even },
  // World championships: Under-20 (24 teams, September-October of odd years; 2027 in Uzbekistan and Azerbaijan,
  // Uzbekistan given the host's place), Under-17 (48, every November), and
  // the Olympic tournament (12 teams from 2028, July; the host plays). It is an Under-23 tournament with up to three
  // over-age players in a squad of 18. Great Britain does not enter, so England, Scotland, Wales and Northern Ireland
  // never take Europe's places: those go to the next-placed nations.
  u20: { age: 20, gap: 10, world: true, host: { 2027: 'UZB' }, conf: { UEFA: 5, CONMEBOL: 4, CONCACAF: 4, AFC: 4, CAF: 4, OFC: 2 }, groups: 6, thirds: 4, start: [9, 20], ko: [['Round of 16', [10, 2]], ['Quarter-finals', [10, 6]], ['Semi-finals', [10, 9]], ['Final', [10, 12]]], when: odd,
    from: { UEFA: ['eu19', -1], CONMEBOL: ['sa20', 0], CONCACAF: ['na20', -1], AFC: ['as20', 0], CAF: ['af20', 0], OFC: ['oc19', -1] } },
  // Under-17: every year in Qatar from 2025 to 2029, 19 November to 13 December.
  u17: { age: 17, gap: 16, world: true, host: { 2026: 'QAT', 2027: 'QAT', 2028: 'QAT', 2029: 'QAT' }, conf: { UEFA: 11, CAF: 10, AFC: 9, CONCACAF: 8, CONMEBOL: 7, OFC: 3 }, groups: 12, thirds: 8, start: [11, 19], ko: [['Round of 32', [12, 1]], ['Round of 16', [12, 4]], ['Quarter-finals', [12, 7]], ['Semi-finals', [12, 10]], ['Final', [12, 13]]], when: every,
    from: { UEFA: ['eu17q', 0], CAF: ['af17', 0], AFC: ['as17', 0], CONCACAF: ['na17', 0], CONMEBOL: ['sa17', 0], OFC: ['oc16', 0] } },
  oly: { age: 23, gap: 6, world: true, host: { 2028: 'USA' }, conf: { UEFA: 3, CONMEBOL: 2, AFC: 2, CAF: 2, CONCACAF: 1, OFC: 1 }, groups: 3, thirds: 2, start: [7, 10], ko: ko3([7, 20], [7, 24], [7, 29]), when: y => olympic(y) && y >= 2028,
    from: { UEFA: ['u21', -1], CONMEBOL: ['sa23', 0], AFC: ['as23', 0], CAF: ['af23', -1], CONCACAF: ['na20', -2] } },
};
export const YOUTH_KEYS = new Set([...Object.keys(YOUTH), 'u21q', 'eu19q', 'eu17q', 'as23q', 'as20q', 'as17q', 'af23q', 'af20q', 'af17q', 'na20q', 'oc16q', 'oc19q']);
// The final order of a finished youth tournament: winner, runner-up, then the losers of each earlier round, then
// the group stage by position. Kept (world.intl.yq) so a later world tournament can take its qualifiers.
function youthDone(world, comp, t) {
  const order = [];
  const add = c => { if (c && !order.includes(c)) order.push(c); };
  const ko = comp.stages.find(st => st.rounds);
  const gs = comp.stages.find(st => st.type === 'rr');
  // Losers of the same round are ranked by their group-stage record (there is no third-place match).
  const grp = {};
  if (gs) gs.groups.forEach((_, gi) => stageTable(gs, gi).forEach(r => { grp[r.key] = r; }));
  const byGroup = list => list.slice().sort((x, y) => { const a = grp[x], b = grp[y]; return !a || !b ? 0 : b.pts - a.pts || b.gd - a.gd || b.f - a.f; });
  if (ko) for (const R of ko.rounds.slice().reverse()) {
    for (const x of R.ties) add(x.winner);
    for (const c of byGroup(R.ties.map(x => (x.winner === x.h ? x.a : x.h)))) add(c);
  }
  if (gs) {
    const tables = gs.groups.map((_, gi) => stageTable(gs, gi));
    const most = Math.max(...tables.map(tb => tb.length));
    for (let pos = 0; pos < most; pos++) for (const r of rankRows(tables.map(tb => tb[pos]).filter(Boolean))) add(r.key);
  }
  world.intl.yq = world.intl.yq || {};
  world.intl.yq[`${comp.key}-${comp.y}`] = order;
  for (const k of Object.keys(world.intl.yq)) if (+k.split('-')[1] < comp.y - 3) delete world.intl.yq[k];
}
function youthStrength(world, code, key) {
  const Y = YOUTH[key];
  let s = eloStr(natElo(world, code)) - 1.5 + normal() * 1.2;
  const fed = world.intl.fed && world.intl.fed[code];
  if (fed) s += (fed.youth - 10) * 0.15;
  if (modelled(world).includes(code)) {
    let young = eligible(world, code).filter(p => p.age <= Y.age).slice(0, 11);
    // At the Olympics up to three over-age players strengthen the side.
    if (key === 'oly') young = [...young, ...eligible(world, code).filter(p => p.age > Y.age).slice(0, 3)].sort((a, b) => b.ovr - a.ovr).slice(0, 11);
    if (young.length >= 11) {
      const avg = young.reduce((t, p) => t + p.ovr, 0) / 11;
      s += Math.max(-2.5, Math.min(2.5, (avg - (eloOvr(natElo(world, code)) - Y.gap)) * 0.25));
    }
  } else if (key === 'oly') s += 0.8;
  return s;
}
function youthFinals(world, key, y) {
  const Y = YOUTH[key];
  if (D(y, Y.start) < world.date) return; // an old save that reaches a tournament's date late: skip that edition
  const str = {};
  const teams = [];
  const host = (Y.host && Y.host[y]) || youthHost(world, key, y);
  if (host) { str[host] = youthStrength(world, host, key); teams.push(host); }
  const spare = [];
  const yq = world.intl.yq || {};
  // Teams that came through the real qualifying rounds, where they were played.
  const direct = world.intl.yqual && world.intl.yqual[`${key}-${y}`];
  for (const [conf, n] of Object.entries(Y.conf)) {
    const cands = confNations(conf).filter(c => c !== host && !(key === 'oly' && NO_OLYMPICS.includes(c))).map(c => { str[c] = youthStrength(world, c, key); return c; }).sort((a, b) => str[b] - str[a]);
    const src = Y.from && Y.from[conf];
    const qual = direct ? direct.filter(c => cands.includes(c)) : src ? (yq[`${src[0]}-${y + src[1]}`] || []).filter(c => cands.includes(c)) : [];
    const pick = qual.slice(0, n);
    for (const c of cands) { if (pick.length >= n) break; if (!pick.includes(c)) pick.push(c); }
    teams.push(...pick);
    spare.push(...cands.filter(c => !pick.includes(c)));
  }
  const sizes = Y.sizes || Array(Y.groups).fill(4);
  // A place left over (the host's, when no host is modelled) goes to the strongest team not yet in.
  spare.sort((a, b) => str[b] - str[a]);
  while (teams.length < sizes.reduce((a, b) => a + b, 0) && spare.length) teams.push(spare.shift());
  const rounds = Math.max(...sizes.map(z => (z % 2 ? z : z - 1)));
  const g = Array.from({ length: rounds }, (_, i) => D(y, Y.start) + 3 * i);
  const comp = finalsComp(world, key, String(y), y, teams.slice(0, sizes.reduce((a, b) => a + b, 0)), Y.groups, g, Y.ko.map(([n, md]) => [n, D(y, md)]), Y.thirds, { sizes }, Y.world ? { hosts: host ? [host] : [] } : null);
  comp.youth = true; comp.data.str = str;
  // Squads for the nations whose players are in the game.
  comp.data.ysq = {};
  for (const c of teams) if (modelled(world).includes(c)) {
    const ps = world.mgr && world.mgr.nt && world.mgr.nt.code === c && ourYouthComp(world, { youth: true, key }) ? ourYouthSquad(world, c, key) : youthSquadFor(world, c, key);
    if (ps.length >= 11) comp.data.ysq[c] = ps.map(p => p.id);
  }
  const ours = world.mgr && world.mgr.nt && comp.data.ysq[world.mgr.nt.code];
  if (ours) world.news.unshift({ d: world.date, text: `${nationName(world.mgr.nt.code)} are in the ${natCompName(key)}. The squad: ${ours.slice(0, 6).map(id => world.players[id]).filter(Boolean).map(p => `${p.f} ${p.l}`).join(', ')} and others.` });
  const mine = world.followed ? Object.values(comp.data.ysq).flat().map(id => world.players[id]).filter(p => p && p.club === world.followed) : [];
  if (mine.length) world.news.unshift({ d: world.date, text: `${mine.map(p => `${p.f} ${p.l}`).join(', ')} ${mine.length === 1 ? 'is' : 'are'} in the squad for the ${natCompName(key)}.` });
}
function playYouth(world, comp, m, day) {
  const job = world.mgr && world.mgr.nt;
  const mine = job && (m.h === job.code || m.a === job.code) ? ourYouthComp(world, comp) : null;
  const st = c => { comp.data.str = comp.data.str || {}; if (comp.data.str[c] === undefined) comp.data.str[c] = comp.kind === 'yq' ? youthStrength(world, c, comp.data.fin) : eloStr(natElo(world, c)) - 2; return comp.data.str[c]; };
  // Our youth side's match, when it was played on the match day screen.
  const o = world.intl.ntOverride;
  let res;
  if (mine && o && o.h === m.h && o.a === m.a) { res = o.res; world.intl.ntOverride = null; }
  else res = simStr(st(m.h), st(m.a), true, m.ko);
  m.apply(res);
  record(world, comp.key, m.h, m.a, res, day);
  if (mine) {
    const us = m.h === job.code ? 0 : 1, gf = us ? res.ag : res.hg, ga = us ? res.hg : res.ag;
    const won = res.winner === us || (res.winner === undefined || res.winner === null ? gf > ga : false), lost = res.winner === 1 - us || (res.winner == null && gf < ga);
    const sid = mine.id, rec = sid === 'main' ? (job.y = job.y || { w: 0, d: 0, l: 0 }) : ((job.ys = job.ys || {})[sid] = job.ys[sid] || { w: 0, d: 0, l: 0 });
    if (won) rec.w++; else if (lost) rec.l++; else rec.d++;
    world.news.unshift({ d: day, text: `${youthSideName(job.code, comp.key)}, ${natCompName(comp.key)}: ${nationName(m.h)} ${res.hg + (res.et ? res.et[0] : 0)}, ${nationName(m.a)} ${res.ag + (res.et ? res.et[1] : 0)}${res.pens ? ` (${nationName(res.winner === 0 ? m.h : m.a)} win on penalties)` : ''}.` });
  }
  for (const [code, side] of [[m.h, 0], [m.a, 1]]) {
    comp.data.ysq = comp.data.ysq || {};
    if (comp.kind === 'yq' && !comp.data.ysq[code] && modelled(world).includes(code)) {
      const ps = mine && code === job.code ? ourYouthSquad(world, code, comp.key) : youthSquadFor(world, code, comp.data.fin);
      comp.data.ysq[code] = ps.length >= 11 ? ps.map(p => p.id) : [];
    }
    const ids = comp.data.ysq[code];
    if (!ids || !ids.length) continue;
    // Caps for those who played (from the live match), or the likely fourteen.
    const played = res.players ? new Set(res.players.filter(l => l.side === side).map(l => l.id)) : null;
    const ps = played ? [...played].map(id => world.players[id]).filter(Boolean) : ids.map(id => world.players[id]).filter(p => p && !p.inj).slice(0, 14);
    for (const p of ps) p.ycaps = (p.ycaps || 0) + 1;
    const goals = side === 0 ? res.hg + (res.et ? res.et[0] : 0) : res.ag + (res.et ? res.et[1] : 0);
    const att = ps.filter(p => ['ST', 'RW', 'LW', 'AM'].includes(p.pos));
    if (played) { for (const l of res.players) if (l.side === side && l.g && world.players[l.id]) world.players[l.id].ygoals = (world.players[l.id].ygoals || 0) + l.g; continue; }
    for (let g = 0; g < goals; g++) { const p = (att.length && chance(0.7) ? att : ps)[Math.floor(rand() * (att.length && chance(0.7) ? att.length : ps.length))]; if (p) p.ygoals = (p.ygoals || 0) + 1; }
  }
}

// ---------- Youth qualifying ----------
// The real qualifying formats (checked against the confederations' own pages, late 2026), played from strength like
// the finals. Each decides the teams for its finals (world.intl.yqual); a finals tournament whose qualifying started
// before the game began takes its teams by strength instead.
export const NO_OLYMPICS = ['ENG', 'SCO', 'WAL', 'NIR']; // Great Britain does not enter the men's Olympic tournament
// The African confederation's six zones, for its Under-20 and Under-17 qualifiers.
const CAF_ZONES = {
  UNAF: ['ALG', 'EGY', 'LBY', 'MAR', 'TUN'],
  WAFUA: ['SEN', 'MLI', 'GUI', 'GNB', 'GAM', 'MTN', 'SLE', 'LBR', 'CPV'],
  WAFUB: ['NGA', 'GHA', 'CIV', 'BFA', 'TOG', 'BEN', 'NIG'],
  UNIFFAC: ['CMR', 'CGO', 'COD', 'GAB', 'EQG', 'CTA', 'CHA', 'STP'],
  CECAFA: ['ETH', 'KEN', 'UGA', 'TAN', 'RWA', 'BDI', 'SDN', 'SSD', 'SOM', 'DJI', 'ERI'],
  COSAFA: ['RSA', 'ZAM', 'ZIM', 'ANG', 'MOZ', 'MWI', 'BOT', 'NAM', 'LES', 'SWZ', 'MAD', 'MRI', 'COM', 'SEY'],
};
const ZONE_NAMES = { UNAF: 'North zone', WAFUA: 'West A zone', WAFUB: 'West B zone', UNIFFAC: 'Central zone', CECAFA: 'Central-East zone', COSAFA: 'South zone' };
const ZONE_SPOTS = { af17: { UNAF: 3, WAFUA: 2, WAFUB: 2, UNIFFAC: 2, CECAFA: 3, COSAFA: 3 }, af20: { UNAF: 2, WAFUA: 2, WAFUB: 2, UNIFFAC: 2, CECAFA: 2, COSAFA: 2 } };
// Hosts already chosen; later editions are drawn when first needed (kept in world.intl.yhost).
const KNOWN_HOSTS = { 'u21-2027': ['ALB', 'SRB'], 'eu19-2027': ['CZE'], 'eu17-2027': ['LVA'], 'as20-2027': ['CHN'], 'as17-2027': ['UZB'], 'af23-2027': ['EGY'], 'oc16-2026': ['PNG'], 'oc19-2026': ['SAM'] };
const HOSTED = { u21: 2, eu19: 1, eu17: 1, as23: 1, as20: 1, as17: 1, af23: 1, af20: 1, af17: 1, oc16: 1, oc19: 1 };
const HOST_CONF = { u21: 'UEFA', eu19: 'UEFA', eu17: 'UEFA', as23: 'AFC', as20: 'AFC', as17: 'AFC', af23: 'CAF', af20: 'CAF', af17: 'CAF', oc16: 'OFC', oc19: 'OFC' };
export function youthHosts(world, key, y) {
  const id = `${key}-${y}`;
  if (KNOWN_HOSTS[id]) return KNOWN_HOSTS[id];
  if (!HOSTED[key]) return [];
  world.intl.yhost = world.intl.yhost || {};
  if (!world.intl.yhost[id]) {
    // A nation from the top half of the confederation, not the same as the last edition's hosts.
    const prev = Object.entries(world.intl.yhost).filter(([k]) => k.startsWith(`${key}-`)).flatMap(([, v]) => v);
    const list = byElo(world, confNations(HOST_CONF[key])).filter(c => !prev.includes(c));
    const top = list.slice(0, Math.max(4, Math.floor(list.length / 2)));
    world.intl.yhost[id] = shuffle(top.slice()).slice(0, HOSTED[key]);
  }
  return world.intl.yhost[id];
}
function youthHost(world, key, y) { return youthHosts(world, key, y)[0] || null; }

// ---------- The youth sides we manage ----------
// A national manager always runs his nation's Olympic age group: the Under-21s in Europe, the Under-23s in Asia,
// Africa and South America, and the Under-20s in North and Central America and Oceania (whose Under-20 championships
// are their Olympic qualifiers), together with the Olympic team itself. He can also take charge of the younger sides
// (job.yrun); otherwise the staff run them. Each side has its own squad picks (world.intl.ypicks, by nation and side).
export const YOUTH_SIDES = {
  UEFA: [{ id: 'main', age: 21, name: 'Under-21s', keys: ['u21q', 'u21', 'oly'] }, { id: 'u19', age: 19, name: 'Under-19s', keys: ['eu19q', 'eu19', 'u20'] }, { id: 'u17', age: 17, name: 'Under-17s', keys: ['eu17q', 'eu17', 'u17'] }],
  AFC: [{ id: 'main', age: 23, name: 'Under-23s', keys: ['as23q', 'as23', 'oly'] }, { id: 'u20', age: 20, name: 'Under-20s', keys: ['as20q', 'as20', 'u20'] }, { id: 'u17', age: 17, name: 'Under-17s', keys: ['as17q', 'as17', 'u17'] }],
  CAF: [{ id: 'main', age: 23, name: 'Under-23s', keys: ['af23q', 'af23', 'oly'] }, { id: 'u20', age: 20, name: 'Under-20s', keys: ['af20q', 'af20', 'u20'] }, { id: 'u17', age: 17, name: 'Under-17s', keys: ['af17q', 'af17', 'u17'] }],
  CONMEBOL: [{ id: 'main', age: 23, name: 'Under-23s', keys: ['sa23', 'oly'] }, { id: 'u20', age: 20, name: 'Under-20s', keys: ['sa20', 'u20'] }, { id: 'u17', age: 17, name: 'Under-17s', keys: ['sa17', 'u17'] }],
  CONCACAF: [{ id: 'main', age: 20, name: 'Under-20s', keys: ['na20q', 'na20', 'u20', 'oly'] }, { id: 'u17', age: 17, name: 'Under-17s', keys: ['na17', 'u17'] }],
  OFC: [{ id: 'main', age: 19, name: 'Under-19s', keys: ['oc19q', 'oc19', 'u20', 'oly'] }, { id: 'u17', age: 17, name: 'Under-16s and Under-17s', keys: ['oc16q', 'oc16', 'u17'] }],
};
export const YOUTH_SIDE = Object.fromEntries(Object.entries(YOUTH_SIDES).map(([k, v]) => [k, v[0]]));
export function youthSidesOf(code) { return NATION[code] ? YOUTH_SIDES[NATION[code].conf] : []; }
export function youthSideOf(code) { return youthSidesOf(code)[0] || null; }
// The side of our nation that plays a youth competition.
export function sideForKey(code, key) { return youthSidesOf(code).find(s => s.keys.includes(key)) || null; }
const finOf = key => (YOUTH[key] ? key : key.endsWith('q') ? key.slice(0, -1) : key);
export function youthSideName(code, key) {
  if (key === 'oly') return 'Olympic team';
  if (key === 'oc16' || key === 'oc16q') return 'Under-16s';
  if (key === 'u17' || key === 'u20') return key === 'u17' ? 'Under-17s' : 'Under-20s';
  const s = sideForKey(code, key);
  return s ? s.name : 'youth side';
}
// Do we run this side ourselves?
export function runsSide(world, side) {
  const j = world.mgr && world.mgr.nt;
  return !!(j && side && (side.id === 'main' || (j.yrun && j.yrun[side.id])));
}
export function ntToggleYouthRun(world, sid) {
  const j = world.mgr && world.mgr.nt;
  if (!j || sid === 'main') return;
  j.yrun = j.yrun || {};
  if (j.yrun[sid]) delete j.yrun[sid]; else j.yrun[sid] = true;
}
// Is this youth competition one that a side we run plays in? Returns that side.
export function ourYouthComp(world, comp) {
  const j = world.mgr && world.mgr.nt;
  if (!j || !comp.youth) return null;
  const side = sideForKey(j.code, comp.key);
  return runsSide(world, side) ? side : null;
}
// Which of two of our sides comes first on a day when both play (the older side; the senior team before both).
export function sidePriority(code, key) { const i = youthSidesOf(code).findIndex(s => s.keys.includes(key)); return i < 0 ? 99 : i; }
// The age limit and over-age allowance for a youth competition.
export function youthLimit(key) { const Y = YOUTH[finOf(key)]; return { age: Y ? Y.age : 21, over: finOf(key) === 'oly' ? 3 : 0, size: finOf(key) === 'oly' ? 18 : finOf(key) === 'u17' || finOf(key) === 'u20' ? 21 : 23 }; }
const pickKey = (code, sid) => (sid === 'main' ? code : `${code}:${sid}`);
export function youthPicks(world, code, sid) { return (world.intl.ypicks && world.intl.ypicks[pickKey(code, sid)]) || null; }
// Our youth squad for a competition: the manager's picks for that side that fit its age rules, filled with the
// best of the rest.
export function ourYouthSquad(world, code, key) {
  const L = youthLimit(key), side = sideForKey(code, key);
  const fits = (p, over) => p && !p.inj && world.clubs[p.club] && eligibleFor(world, p, code) && (p.age <= L.age || over);
  const picks = ((side && youthPicks(world, code, side.id)) || []).map(id => world.players[id]);
  const young = picks.filter(p => fits(p, false));
  const overs = L.over ? picks.filter(p => p && p.age > L.age && fits(p, true)).slice(0, L.over) : [];
  let ps = [...young, ...overs].slice(0, L.size);
  // Fill to a full squad, keeping at least two goalkeepers.
  const rest = youthSquadFor(world, code, finOf(key)).filter(p => !ps.includes(p));
  const gk = ps.filter(p => p.pos === 'GK').length;
  if (gk < 2) ps = [...ps, ...rest.filter(p => p.pos === 'GK').slice(0, 2 - gk)];
  if (ps.length < L.size) ps = [...ps, ...rest.filter(p => !ps.includes(p))].slice(0, L.size);
  return ps;
}
export function ntToggleYouthPick(world, pid, sid = 'main') {
  const job = world.mgr && world.mgr.nt;
  if (!job) return;
  const I = world.intl;
  I.ypicks = I.ypicks || {};
  const side = youthSidesOf(job.code).find(s => s.id === sid);
  if (!side) return;
  let list = youthPicks(world, job.code, sid);
  if (!list) list = ourYouthSquad(world, job.code, side.keys.find(k => k !== 'oly') || side.keys[0]).map(p => p.id);
  list = list.includes(pid) ? list.filter(x => x !== pid) : [...list, pid].slice(0, 26);
  I.ypicks[pickKey(job.code, sid)] = list;
}

// A squad for a youth side: the best eligible players of the age; at the Olympics 18 with up to three over-age players.
export function youthSquadFor(world, code, key) {
  const Y = YOUTH[key], lim = Y ? Y.age : 21;
  const young = eligible(world, code).filter(p => p.age <= lim && !p.inj);
  // Two or three goalkeepers, then the best of the rest.
  const pickFrom = (list, n) => { const g = list.filter(p => p.pos === 'GK').slice(0, n >= 20 ? 3 : 2); return [...g, ...list.filter(p => p.pos !== 'GK').slice(0, n - g.length)]; };
  if (key === 'oly') return [...pickFrom(young, 15), ...eligible(world, code).filter(p => p.age > lim && !p.inj && p.pos !== 'GK').slice(0, 3)].slice(0, 18);
  return pickFrom(young, 21);
}

function yqComp(world, key, fin, F, extra = {}) {
  const comp = newComp(world, key, String(F), F, { youth: true, ...extra });
  comp.kind = 'yq'; comp.data.fin = fin; comp.data.F = F; comp.data.round = 1;
  return comp;
}
// A centralised mini-tournament: one round every three days (every two for groups of five or more).
const mini = (d0, rounds) => Array.from({ length: rounds }, (_, i) => d0 + (rounds >= 5 ? 2 : 3) * i);
const roundsFor = sizes => Math.max(...sizes.map(z => (z % 2 ? z : z - 1)));
function groupsStage(world, comp, name, lists, d0, opts = {}) {
  const groups = [], names = [];
  for (const [label, teams, n] of lists) {
    const gs = potGroups(world, teams, sizesFor(teams.length, n));
    gs.forEach((g, i) => { groups.push(g); names.push(n > 1 || lists.length > 1 ? `${label}${label ? ', ' : ''}Group ${i + 1}` : label || 'Group'); });
  }
  const dates = opts.dates || mini(d0, roundsFor(groups.map(g => g.length)));
  comp.stages.push(rrStage(name, groups, dates, !!opts.double, { names, neutral: !opts.double }));
  return comp.stages[comp.stages.length - 1];
}
function logTables(comp, st) { tablesOf(st).forEach((rows, gi) => comp.log.push(`${st.names[gi]}: ${rows.map(r => `${nationName(r.key)} ${r.pts}`).join(', ')}`)); }
// The groups of a stage whose names start with a prefix (for the leagues of the European rounds).
function tablesWith(st, prefix) { return st.groups.map((_, gi) => gi).filter(gi => st.names[gi].startsWith(prefix)).map(gi => stageTable(st, gi)); }
function setQual(world, comp, fin, list, order) {
  world.intl.yqual = world.intl.yqual || {};
  world.intl.yqual[`${fin}-${comp.data.F}`] = list;
  world.intl.yq = world.intl.yq || {};
  world.intl.yq[`${comp.key}-${comp.data.F}`] = order || list;
  for (const k of Object.keys(world.intl.yqual)) if (+k.split('-')[1] < comp.data.F - 3) delete world.intl.yqual[k];
  comp.data.qualified = list;
  done(world, comp);
}
const winnersOf = tables => tables.map(t => t[0].key);
const bestOf = (tables, pos, n) => rankRows(tables.map(t => t[pos]).filter(Boolean)).slice(0, n).map(r => r.key);

export function youthQualSchedule(y) {
  const out = [];
  const at = (md, id, fn) => out.push({ day: D(y, md), id, fn });
  if (odd(y)) at([2, 6], `u21q-${y + 2}`, w => u21Qual(w, y + 2));
  at([9, 1], `eu17q-${y + 1}`, w => eu17Qual(w, y + 1));
  at([3, 1], `eu19q-${y + 1}`, w => eu19Qual(w, y + 1));
  if (even(y + 1) && y + 1 >= 2028) at([5, 29], `as23q-${y + 1}`, w => as23Qual(w, y + 1));
  if (odd(y + 1)) at([5, 28], `as20q-${y + 1}`, w => as20Qual(w, y + 1));
  at([8, 27], `as17q-${y + 1}`, w => as17Qual(w, y + 1));
  if ((y + 2) % 4 === 0) at([8, 25], `af23q-${y + 1}`, w => af23Qual(w, y + 1));
  if (odd(y + 1)) at([8, 20], `af20q-${y + 1}`, w => zonalQual(w, 'af20', y + 1));
  at([8, 20], `af17q-${y + 1}`, w => zonalQual(w, 'af17', y + 1));
  if (even(y)) at([1, 15], `na20q-${y}`, w => na20Qual(w, y));
  at([2, 20], `oc16q-${y}`, w => ocQual(w, 'oc16', y));
  if (even(y)) at([5, 1], `oc19q-${y}`, w => ocQual(w, 'oc19', y));
  return out;
}

// Europe, Under-21: groups of five and six over two seasons; the winners and the best runner-up qualify, the
// other eight runners-up play two-legged play-offs in November; the two hosts go straight in.
function u21Qual(world, F) {
  const hosts = youthHosts(world, 'u21', F);
  const comp = yqComp(world, 'u21q', 'u21', F);
  const teams = confNations('UEFA').filter(c => !hosts.includes(c));
  const days = [...wdays(F - 2, 'jun'), ...wdays(F - 2, 'sep').slice(0, 2), ...wdays(F - 2, 'nov'), ...wdays(F - 1, 'mar'), ...wdays(F - 1, 'sep').slice(0, 2)];
  groupsStage(world, comp, 'Group stage', [['', teams, 9]], 0, { dates: days, double: true });
}
// Europe, Under-17: round 1 in the autumn sorts everyone into two leagues; in round 2 the next spring the League A
// group winners go to the finals with the hosts (seven winners and four best runners-up to the World Championship),
// and the results set the leagues for the same players' Under-19 qualifying two years later.
function eu17Qual(world, F) {
  const comp = yqComp(world, 'eu17q', 'eu17', F);
  groupsStage(world, comp, 'Round 1', [['', confNations('UEFA'), 14]], D(F - 1, [11, 11]));
}
// Europe, Under-19: three rounds; leagues A and B with promotion and relegation in rounds 1 and 2, then League A
// alone in round 3, whose group winners join the hosts in the finals. The hosts play rounds 1 and 2 only.
function eu19Qual(world, F) {
  const comp = yqComp(world, 'eu19q', 'eu19', F);
  const lg = world.intl.ylg && world.intl.ylg[`u19-${F}`];
  const all = byElo(world, confNations('UEFA'));
  const A = lg ? lg.A.filter(c => all.includes(c)) : all.slice(0, 28), B = all.filter(c => !A.includes(c));
  comp.data.A = A; comp.data.B = B;
  groupsStage(world, comp, 'Round 1', [['League A', A, 7], ['League B', B, 7]], D(F - 1, [3, 24]));
}
// Promotion and relegation between the European youth leagues after a round.
function uefaLeagues(st) {
  const tA = tablesWith(st, 'League A'), tB = tablesWith(st, 'League B');
  const down = tA.map(t => t[3]).filter(Boolean).map(r => r.key), up = winnersOf(tB);
  const A = [...tA.flatMap(t => t.filter(r => !down.includes(r.key)).map(r => r.key)), ...up];
  const B = [...tB.flatMap(t => t.map(r => r.key)).filter(c => !up.includes(c)), ...down];
  return { A, B };
}
// Asia, Under-23: groups of four at one venue each in September; winners and the four best runners-up join the hosts.
function as23Qual(world, F) {
  const host = youthHost(world, 'as23', F);
  const comp = yqComp(world, 'as23q', 'as23', F);
  groupsStage(world, comp, 'Group stage', [['', byElo(world, confNations('AFC').filter(c => c !== host)).slice(0, 44), 11]], D(F - 1, [9, 1]));
}
// Asia, Under-20: a qualification phase (eight groups: winners and the seven best runners-up go through) and a
// development phase for the lowest-ranked nations, with promotion and relegation between them for the next edition.
function as20Qual(world, F) {
  const host = youthHost(world, 'as20', F);
  const comp = yqComp(world, 'as20q', 'as20', F);
  world.intl.ylg = world.intl.ylg || {};
  const all = byElo(world, confNations('AFC'));
  let L = world.intl.ylg.as20;
  if (!L) L = { Q: all.slice(0, 32), D: all.slice(32) };
  const Q = L.Q.filter(c => c !== host && all.includes(c)), Dv = all.filter(c => !Q.includes(c) && c !== host);
  comp.data.Q = Q; comp.data.Dv = Dv;
  groupsStage(world, comp, 'Qualifiers', [['Qualification phase', Q, 8], ['Development phase', Dv, 3]], D(F - 1, [8, 31]));
}
// Asia, Under-17: the nine Asian teams at the last Under-17 World Championship go straight in; everyone else plays
// seven groups of five in November, and the winners join them.
function as17Qual(world, F) {
  const host = youthHost(world, 'as17', F);
  const prev = (world.intl.yq && world.intl.yq[`as17-${F - 1}`]) || [];
  let auto = prev.slice(0, 9);
  if (auto.length < 9) auto = [...auto, ...byElo(world, confNations('AFC')).filter(c => !auto.includes(c))].slice(0, 9);
  if (host && !auto.includes(host)) auto = [host, ...auto.slice(0, 8)];
  const comp = yqComp(world, 'as17q', 'as17', F);
  comp.data.auto = auto;
  groupsStage(world, comp, 'Group stage', [['', byElo(world, confNations('AFC').filter(c => !auto.includes(c))).slice(0, 35), 7]], D(F - 1, [11, 1]));
}
// Africa, Under-23: up to three two-legged rounds (the 14 best-ranked nations start in the second).
function af23Qual(world, F) {
  const host = youthHost(world, 'af23', F);
  const comp = yqComp(world, 'af23q', 'af23', F);
  const teams = byElo(world, confNations('CAF').filter(c => c !== host)).slice(0, 42);
  comp.data.byes = teams.slice(0, 14);
  comp.stages.push(koStage('First round', koRound('First round', seededPairs(teams.slice(14)), [D(F - 1, [9, 20]), D(F - 1, [10, 6])])));
}
// Africa, Under-20 and Under-17: each zone's own qualifying tournament (played here at the same time, in the
// autumn), with places by zone; the hosts go straight in.
function zonalQual(world, fin, F) {
  const host = youthHost(world, fin, F);
  const comp = yqComp(world, `${fin}q`, fin, F);
  comp.data.host = host;
  const lists = Object.entries(CAF_ZONES).map(([z, list]) => [ZONE_NAMES[z], list.filter(c => c !== host && NATION[c]), list.length > 7 ? 2 : 1]);
  groupsStage(world, comp, 'Zonal tournaments', lists, D(F - 1, [10, 10]));
}
// North and Central America, Under-20: the six best-ranked nations go straight to the Championship; the rest
// play six groups in February and March, and the group winners join them.
function na20Qual(world, F) {
  const comp = yqComp(world, 'na20q', 'na20', F);
  const all = confNations('CONCACAF').map(c => [c, youthStrength(world, c, 'na20')]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  comp.data.seeded = all.slice(0, 6);
  groupsStage(world, comp, 'Qualifiers', [['', all.slice(6), 6]], D(F, [2, 23]));
}
// Oceania: the four lowest-ranked nations play a qualifying round; the winner joins the other seven in the finals.
function ocQual(world, fin, F) {
  const host = youthHost(world, fin, F);
  const all = byElo(world, confNations('OFC'));
  const low = all.filter(c => c !== host).slice(-4);
  const comp = yqComp(world, `${fin}q`, fin, F);
  comp.data.rest = all.filter(c => !low.includes(c));
  groupsStage(world, comp, 'Qualifying round', [['', low, 1]], fin === 'oc16' ? D(F, [3, 25]) : D(F, [6, 6]));
}

// After each stage of a youth qualifying competition.
function yqNext(world, comp) {
  const st = comp.stages[comp.stages.length - 1], F = comp.data.F, key = comp.key;
  if (st.type === 'rr') logTables(comp, st);
  else { const R = st.rounds[st.rounds.length - 1]; R.ties.forEach(t => comp.log.push(`${R.name}: ${tieSummary(nationName, t)}`)); }
  const tables = st.type === 'rr' ? tablesOf(st) : null;
  if (key === 'u21q') {
    if (comp.data.round === 1) {
      const w = winnersOf(tables), best = bestOf(tables, 1, 1);
      comp.data.direct = [...w, ...best];
      const rest = tables.map(t => t[1].key).filter(c => !best.includes(c));
      comp.data.round = 2;
      comp.stages.push(koStage('Play-offs', koRound('Play-offs', seededPairs(byElo(world, rest)), wdays(F - 1, 'nov'))));
      return;
    }
    const list = [...youthHosts(world, 'u21', F), ...comp.data.direct, ...st.rounds[0].ties.map(t => t.winner)];
    return setQual(world, comp, 'u21', list);
  }
  if (key === 'eu17q') {
    if (comp.data.round === 1) {
      const A = tables.flatMap(t => t.slice(0, 2).map(r => r.key)), B = tables.flatMap(t => t.slice(2).map(r => r.key));
      comp.data.round = 2;
      groupsStage(world, comp, 'Round 2', [['League A', A, 7], ['League B', B, 7]], D(F, [3, 22]));
      return;
    }
    const host = youthHost(world, 'eu17', F);
    const tA = tablesWith(st, 'League A');
    const w = winnersOf(tA), r2 = bestOf(tA, 1, 7);
    const euro = [host, ...w.filter(c => c !== host)];
    if (euro.length < 8) euro.push(...r2.filter(c => !euro.includes(c)).slice(0, 8 - euro.length));
    world.intl.ylg = world.intl.ylg || {};
    world.intl.ylg[`u19-${F + 2}`] = uefaLeagues(st);
    return setQual(world, comp, 'eu17', euro, [...w, ...r2]);
  }
  if (key === 'eu19q') {
    const host = youthHost(world, 'eu19', F);
    if (comp.data.round < 3) {
      const L = uefaLeagues(st);
      comp.data.round++;
      if (comp.data.round === 2) groupsStage(world, comp, 'Round 2', [['League A', L.A, 7], ['League B', L.B, 7]], D(F - 1, [11, 11]));
      else groupsStage(world, comp, 'Round 3', [['League A', L.A.filter(c => c !== host), 7]], D(F, [3, 24]));
      return;
    }
    return setQual(world, comp, 'eu19', [host, ...winnersOf(tables)]);
  }
  if (key === 'as23q') return setQual(world, comp, 'as23', [youthHost(world, 'as23', F), ...winnersOf(tables), ...bestOf(tables, 1, 4)]);
  if (key === 'as20q') {
    const tQ = tablesWith(st, 'Qualification phase'), tD = tablesWith(st, 'Development phase');
    const list = [youthHost(world, 'as20', F), ...winnersOf(tQ), ...bestOf(tQ, 1, 7)];
    const down = rankRows(tQ.map(t => t[3]).filter(Boolean)).slice(-6).map(r => r.key), up = tD.flatMap(t => t.slice(0, 2).map(r => r.key));
    world.intl.ylg = world.intl.ylg || {};
    world.intl.ylg.as20 = { Q: [...comp.data.Q.filter(c => !down.includes(c)), ...up], D: [...comp.data.Dv.filter(c => !up.includes(c)), ...down] };
    return setQual(world, comp, 'as20', list);
  }
  if (key === 'as17q') return setQual(world, comp, 'as17', [...comp.data.auto, ...winnersOf(tables)]);
  if (key === 'af23q') {
    const R = st.rounds[st.rounds.length - 1], w = R.ties.map(t => t.winner);
    if (comp.data.round === 1) {
      comp.data.round = 2;
      const byes = comp.data.byes, opp = shuffle(w.slice());
      comp.stages.push(koStage('Second round', koRound('Second round', byes.map((b, i) => [b, opp[i]]).filter(p => p[1]), [D(F - 1, [11, 9]), D(F - 1, [11, 17])])));
      return;
    }
    if (comp.data.round === 2) {
      comp.data.round = 3;
      comp.stages.push(koStage('Third round', koRound('Third round', drawPairs(w), [D(F, [3, 22]), D(F, [3, 30])])));
      return;
    }
    return setQual(world, comp, 'af23', [youthHost(world, 'af23', F), ...w]);
  }
  if (key === 'af20q' || key === 'af17q') {
    const fin = comp.data.fin, host = comp.data.host, size = Object.values(YOUTH[fin].conf)[0];
    const spots = { ...ZONE_SPOTS[fin] };
    const hz = Object.keys(CAF_ZONES).find(z => CAF_ZONES[z].includes(host));
    if (hz && Object.values(spots).reduce((a, b) => a + b, 0) + 1 > size) spots[hz]--;
    const list = [host];
    for (const [z] of Object.entries(CAF_ZONES)) {
      const tz = tablesWith(st, ZONE_NAMES[z]);
      const order = [...winnersOf(tz), ...bestOf(tz, 1, 9), ...bestOf(tz, 2, 9), ...bestOf(tz, 3, 9)];
      list.push(...order.slice(0, spots[z]));
    }
    return setQual(world, comp, fin, list.filter(Boolean));
  }
  if (key === 'na20q') return setQual(world, comp, 'na20', [...comp.data.seeded, ...winnersOf(tables)]);
  if (key === 'oc16q' || key === 'oc19q') return setQual(world, comp, comp.data.fin, [...comp.data.rest, tables[0][0].key]);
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
    const base = Math.round(Math.max(1, Math.min(18, 4 + (natElo(world, code) - 1200) / 65)));
    f = { bal: fedGrant(world, code), train: best('train') ?? base, youth: best('youth') ?? Math.max(1, base - 1), projects: [], log: [] };
    world.intl.fed[code] = f;
  }
  return f;
}
// National team staff, as at a club: they work with the squad when it is together.
export const NT_ROLES = ['assistant', 'attack', 'defence', 'fitness', 'gk', 'physio'];
export function fedStaff(world, code) {
  const f = fedOf(world, code);
  if (!f.staff) {
    f.staff = {};
    const base = 35 + (natElo(world, code) - 1300) / 15;
    for (const r of NT_ROLES) f.staff[r] = makeStaff(world, r, base + normal() * 8, 0);
  }
  return f.staff;
}
// Replace a member of staff with the best better one in the staff pool the federation can pay for.
export function fedHire(world, code, role) {
  const f = fedOf(world, code), st = fedStaff(world, code), cur = st[role];
  const pool = (world.staffPool || []).filter(x => x.role === role && x.rating > cur.rating && x.wage * 52 * 2 <= f.bal).sort((a, b) => b.rating - a.rating);
  if (!pool.length) return 'No better candidate the federation can afford is available.';
  const x = pool[0];
  world.staffPool = world.staffPool.filter(y => y !== x);
  world.staffPool.push(cur);
  st[role] = x;
  return `${x.name} (rated ${x.rating}) is the new ${role === 'gk' ? 'goalkeeping coach' : role === 'physio' ? 'physio' : role === 'assistant' ? 'assistant manager' : role + ' coach'}, on ${Math.round(x.wage)} a week.`;
}
// Before a finals tournament: a training camp at the national training centre.
function camp(world, code) {
  const f = world.intl.fed && world.intl.fed[code], sq = world.intl.squads[code];
  if (!f || !sq) return;
  const fit = f.staff && f.staff.fitness ? f.staff.fitness.rating : 40;
  for (const id of sq.pids) { const p = world.players[id]; if (!p || p.inj) continue; p.cond = 100; p.sharp = Math.max(p.sharp ?? 60, Math.min(95, 60 + f.train + fit / 10)); p.mor = Math.min(100, (p.mor ?? 60) + 5); }
  if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) world.news.unshift({ d: world.date, text: `The squad has gathered for a pre-tournament camp at the national training centre: the players are fresh and sharp.` });
}

export function fedCost(f, kind) { return Math.round(1e6 * Math.pow(1.35, f[kind] / 2) / 1e5) * 1e5; }
export const FED_DAYS = 180;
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
  if (f[kind] >= 20) return `The ${FED_KINDS[kind].toLowerCase()} is already as good as it can be.`;
  if (f.projects.some(p => p.kind === kind)) return 'That work is already under way.';
  const cost = fedCost(f, kind);
  if (f.bal < cost) return 'The federation cannot afford it.';
  f.bal -= cost;
  f.projects.push({ kind, done: world.date + FED_DAYS, cost });
  return `Work on the ${FED_KINDS[kind].toLowerCase()} has started. It will take about six months.`;
}
// Daily: finished building work; yearly (from ntSummer): grants, and federations other than ours invest.
function fedTick(world) {
  for (const [code, f] of Object.entries(world.intl.fed || {})) {
    for (const p of f.projects.slice()) if (world.date >= p.done) {
      f.projects = f.projects.filter(x => x !== p);
      f[p.kind] = Math.min(20, f[p.kind] + (p.step || 1));
      if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) world.news.unshift({ d: world.date, text: `The ${FED_KINDS[p.kind].toLowerCase()} has been improved to ${f[p.kind]} out of 20.` });
    }
  }
}
function fedYear(world) {
  const job = world.mgr && world.mgr.nt;
  if (job && job.obj && job.obj.key === 'compete') {
    const net = (job.cw || 0) - (job.cl || 0);
    ntConf(world, net >= 0 ? 10 : net * 5, `The federation's review of the year: ${job.cw || 0} competitive wins and ${job.cl || 0} defeats.`);
    if (world.mgr.nt) { job.cw = 0; job.cl = 0; }
  }
  for (const c of modelled(world)) fedOf(world, c);
  for (const [code, f] of Object.entries(world.intl.fed)) {
    const g = fedGrant(world, code);
    f.bal += g;
    // A year of national staff wages.
    f.bal -= Object.values(fedStaff(world, code)).reduce((t, x) => t + x.wage * 52, 0);
    f.log.unshift({ d: world.date, amount: g, why: 'the yearly grant' }); if (f.log.length > 20) f.log.length = 20;
    if (world.mgr && world.mgr.nt && world.mgr.nt.code === code) continue;
    for (const kind of Object.keys(FED_KINDS).sort((a, b) => f[a] - f[b])) {
      if (f[kind] < 20 && !f.projects.some(p => p.kind === kind) && f.bal > fedCost(f, kind) * 2) { f.bal -= fedCost(f, kind); f.projects.push({ kind, done: world.date + FED_DAYS, cost: fedCost(f, kind) }); break; }
    }
  }
}

// ---------- Advancing ----------

export function createIntl(world) {
  world.intl = { v: 1, elo: Object.fromEntries(NATIONS.map(n => [n.code, n.elo])), fifa: Object.fromEntries(NATIONS.filter(n => n.fifa).map(n => [n.code, n.fifa])), comps: [], hist: [], made: {}, recent: [], squads: {}, opened: {}, nlLeagues: null, first: world.season };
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
  for (const comp of world.intl.comps) if (!comp.youth) for (const m of matchesOn(comp, day)) { busy.add(m.h); busy.add(m.a); }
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
  ensureRanking(world);
  ensureDraws(world);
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
  if (hooks.recOurMatch) hooks.recOurMatch(world, { gf: gf + (res.et ? res.et[side] : 0), ga: ga + (res.et ? res.et[1 - side] : 0), opp: nationName(side ? h : a), kind: 'nt' });
  bumpStand(world.mgr, won ? 0.3 : lost ? -0.3 : 0);
  afterOurMatch(world, won, lost, world.user && world.user.tactics && world.user.tactics.style);
  // The federation's confidence moves with results against what was expected.
  const us = natElo(world, job.code) + (side === 0 ? 60 : 0), them = natElo(world, side ? h : a) + (side === 1 ? 60 : 0);
  const E = 1 / (1 + Math.pow(10, (them - us) / 480)), got = won ? 1 : lost ? 0 : 0.5;
  job.conf = Math.max(0, Math.min(100, (job.conf ?? 60) + (got - E) * (key === 'friendly' ? 3 : 9)));
  if (key !== 'friendly') { job.cw = (job.cw || 0) + (won ? 1 : 0); job.cl = (job.cl || 0) + (lost ? 1 : 0); }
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
export const ntHooks = hooks;
export function ntSalary(world, code) { return Math.round((1500 + 2500 * Math.pow(1.5, (natElo(world, code) - 1400) / 100)) / 50) * 50; }
export function ntApply(world, code) {
  const I = world.intl, m = world.mgr;
  if (!m || !I.vacant || !I.vacant[code]) return 'That job is no longer open.';
  if (m.nt) return 'You already manage a national team.';
  if (m.rep < ntRep(world, code)) return `${nationName(code)} want a manager with a bigger reputation.`;
  delete I.vacant[code];
  const left = m.club && world.clubs[m.club] ? world.clubs[m.club].name : null;
  if (m.club && ntHooks.leaveClub) ntHooks.leaveClub(world);
  m.nt = { code, since: world.date, w: 0, d: 0, l: 0, salary: ntSalary(world, code), conf: 60 };
  ntSetObjective(world);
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
// ---------- The federation's view of its manager ----------
// An objective from the nation's world ranking, confidence that moves with results against expectation, a
// verdict after each qualifying campaign and tournament, and the sack when confidence runs out.
const OBJ = {
  final: 'reach the final of the next major tournament', semi: 'reach the semi-finals of the next major tournament',
  quarter: 'reach the quarter-finals of the next major tournament', qualify: 'qualify for the next major tournament',
  compete: 'win more competitive matches than you lose',
};
const OBJ_ORDER = ['group', 'r16', 'quarter', 'semi', 'final'];
export function ntObjectiveFor(world, code) {
  const rk = natRanking(world).findIndex(r => r.code === code) + 1 || 999;
  const confRank = natRanking(world).filter(r => r.conf === NATION[code].conf).findIndex(r => r.code === code) + 1 || 99;
  const key = rk <= 3 ? 'final' : rk <= 8 ? 'semi' : rk <= 16 ? 'quarter' : confRank <= 12 && rk <= 70 ? 'qualify' : 'compete';
  return { key, text: OBJ[key] };
}
export function ntSetObjective(world) {
  const job = world.mgr && world.mgr.nt;
  if (job) job.obj = ntObjectiveFor(world, job.code);
}
function ntConf(world, d, why) {
  const job = world.mgr && world.mgr.nt;
  if (!job) return;
  job.conf = Math.max(0, Math.min(100, (job.conf ?? 60) + d));
  if (why) world.news.unshift({ d: world.date, text: why });
  if (job.conf < 12) ntResign(world, 'You have been sacked');
}
// How far a nation went at a finals tournament.
function finalsStage(comp, c) {
  const ko = comp.stages.find(s => s.type === 'ko' || s.rounds);
  if (!ko || !ko.rounds) return 'group';
  const L = ko.rounds.length;
  let last = -1;
  ko.rounds.forEach((R, i) => { if (R.ties.some(t => t.h === c || t.a === c)) last = i; });
  if (last < 0) return 'group';
  const fromEnd = (comp.stagesTotal || L) - 1 - last;
  return fromEnd <= 0 ? 'final' : fromEnd === 1 ? 'semi' : fromEnd === 2 ? 'quarter' : 'r16';
}
export function ntVerdict(world, comp) {
  const job = world.mgr && world.mgr.nt;
  if (!job || comp.youth) return;
  const c = job.code;
  const obj = job.obj || ntObjectiveFor(world, c);
  const inIt = comp.stages.some(s => s.groups ? s.groups.some(g => g.includes(c)) : s.rounds && s.rounds.some(R => R.ties.some(t => t.h === c || t.a === c)));
  if (!inIt) return;
  if (comp.kind === 'finals') {
    if (comp.winner === c) { bumpStand(world.mgr, 8); addXp(world, 25); ntConf(world, 40, `The federation are delighted: ${nationName(c)} have won the ${natCompName(comp.key)}.`); ntSetObjective(world); return; }
    const big = ['wc', 'euro', 'copa', 'afcon', 'asian', 'gold'].includes(comp.key);
    if (!big) return;
    const got = finalsStage(comp, c), want = obj.key === 'qualify' || obj.key === 'compete' ? 'group' : obj.key;
    const diff = OBJ_ORDER.indexOf(got) - OBJ_ORDER.indexOf(want);
    bumpStand(world.mgr, diff * 2 + 1); addXp(world, Math.max(0, Math.round(diff * 4 + 5)));
    ntConf(world, diff >= 0 ? 15 + diff * 8 : diff * 22, diff >= 0 ? `The federation are pleased with the ${natCompName(comp.key)}: the objective was to ${obj.text}.` : `The federation are disappointed with the ${natCompName(comp.key)}: the objective was to ${obj.text}.`);
    ntSetObjective(world);
    return;
  }
  if (comp.data && comp.data.qualified) {
    if (comp.data.qualified.includes(c)) { bumpStand(world.mgr, 2); addXp(world, 10); ntConf(world, obj.key === 'qualify' || obj.key === 'compete' ? 18 : 8, `${nationName(c)} have qualified. The federation are pleased.`); }
    else { bumpStand(world.mgr, -3); ntConf(world, obj.key === 'compete' ? -5 : -35, `${nationName(c)} have failed to qualify. The objective was to ${obj.text}.`); }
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
