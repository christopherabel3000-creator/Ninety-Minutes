// The club behind the team: money in and out, the stadium and supporters, backroom staff,
// facilities, the youth academy, and the league's cost rules.
import { rand, normal, chance, pick, randInt } from './rng.js';
import { COUNTRY } from './world.js';
import { NAMES } from './data/names.js';
import { makePlayer, squadTemplate, playerName, POSITIONS } from './players.js';
import { money, marketWage, totalWages } from './money.js';
import { blendStaff, abOf } from './ability.js';
import { levelAdj } from './levels.js';
import { hooks } from './hooks.js';

const LV = t => Math.min(t, 5);

// ---------- Real-world scale, by level (index 5 = feeder) ----------
const TV = [90e6, 8e6, 1.6e6, 1.1e6, 0.25e6, 0.05e6];        // central and broadcast money a season
const MERIT = 2.8e6;                                          // Premier Division prize money per place
const CROWD = [38000, 19000, 9000, 5000, 2600, 900];          // typical average attendance
const TICKET = [45, 24, 21, 19, 16, 12];                      // average ticket income per fan
const COMMERCIAL = [[18e6, 190e6], [3e6, 15e6], [0.8e6, 3e6], [0.4e6, 1.5e6], [0.15e6, 0.8e6], [0.05e6, 0.2e6]];
// Wages against income allowed by each league's rules. Premier Division and Second Division: Squad Cost
// Rules (85%); Third and Fourth Division: the Salary Cost Management Protocol; no rule in the National Conference.
export const COST_LIMIT = [0.85, 0.85, 0.6, 0.55, null];
// Other running costs (non-playing staff, matchday operations, travel, the academy, insurance) as a share of income.
const RUNNING = [0.29, 0.24, 0.3, 0.33, 0.24, 0.2];
const HOME_GAMES = [19, 23, 23, 23, 23, 19];

const sizeF = c => Math.max(0, Math.min(1, (c.size - 20) / 80));

// What a club of this size earns in a season at one of England's levels.
function nominalIncome(t, size) {
  const s = sizeF({ size }), k = COMMERCIAL[t];
  return TV[t] + k[0] + (k[1] - k[0]) * s * s + CROWD[t] * (0.55 + s * 1.1) * TICKET[t] * HOME_GAMES[t] + (t === 0 ? MERIT * 10 : 0);
}
// Every league has an income level of its own, from its real standard: England's levels are points on one smooth
// curve, so a league between two of them earns something between, with no sudden jumps.
export function leagueIncome(q, size) {
  const pts = [...COUNTRY.tiers.map(t => t.quality), COUNTRY.feederQuality], L = i => Math.log(nominalIncome(i, size));
  let i = 0;
  while (i < pts.length - 2 && q < pts[i + 1]) i++;
  // Above England's top level the curve goes on more gently.
  if (q >= pts[0]) return Math.exp(L(0) + (q - pts[0]) * 0.05);
  if (q < pts[pts.length - 1]) return Math.exp(L(pts.length - 1) - (pts[pts.length - 1] - q) * 0.01);
  const f = (q - pts[i + 1]) / (pts[i] - pts[i + 1]);
  return Math.exp(L(i + 1) + (L(i) - L(i + 1)) * f);
}
// A club abroad uses the English level nearest its own for crowds and staff; its money is scaled to its league.
function econF(c) {
  if (!c.abroad || !hooks.levelQuality) return 1;
  return leagueIncome(hooks.levelQuality(c), c.size) / nominalIncome(LV(c.tier), c.size);
}
const ownerMoney = c => (c.own && c.own.left > 0 ? c.own.amt : 0);

// ---------- Staff ----------
export const ROLES = {
  assistant: 'Assistant manager', attack: 'Attacking coach', defence: 'Defending coach', fitness: 'Fitness coach',
  gk: 'Goalkeeping coach', physio: 'Head physio', scout: 'Chief scout', youth: 'Head of youth development',
};
export const ROLE_NOTES = {
  assistant: 'Advises on match day and runs the side when you send him to press conferences or take an instant result.',
  attack: 'Improves training for finishing, dribbling, crossing and composure.',
  defence: 'Improves training for tackling, marking, positioning and heading.',
  fitness: 'Improves pace, stamina and strength training and helps players recover between games.',
  gk: 'Improves goalkeepers in training.',
  physio: 'Shortens injuries and reduces how often players get hurt.',
  scout: 'Scouting reports come quicker, and estimates of unscouted players are more accurate.',
  youth: 'Brings better youngsters into the academy and judges their potential more accurately.',
};
const STAFF_BASE = [74, 60, 50, 45, 38, 30];
const STAFF_PART = [1, 1, 0.85, 0.7, 0.5, 0.3]; // part-time staff lower down

export function staffWage(rating, tier) {
  return Math.round(Math.pow(10, 2.0 + rating / 45) * STAFF_PART[LV(tier)] / 50) * 50;
}

function staffName() {
  const pool = chance(0.85) ? NAMES.ENG : pick([NAMES.SCO, NAMES.WAL, NAMES.IRL]);
  return `${pick(pool.first)} ${pick(pool.last)}`;
}

export function makeStaff(world, role, rating, tier) {
  rating = Math.max(5, Math.min(98, Math.round(rating)));
  return { id: world.nextStaffId++, role, name: staffName(), age: randInt(32, 64), rating, wage: staffWage(rating, tier), end: world.season + randInt(1, 3) };
}

// A member of staff's rating, blended half and half with the manager's own ability where they share an area.
export function staffRating(world, club, role) {
  const s = club.staff && club.staff[role];
  return blendStaff(world, club, role, s ? s.rating : 20);
}

export function staffWages(club) {
  // Scouts in the scouting network count as staff.
  return Object.values(club.staff || {}).reduce((a, s) => a + (s ? s.wage : 0), 0) + (club.scouts || []).reduce((a, s) => a + s.wage, 0);
}

// ---------- Setup ----------

export function setupClubs(world) {
  world.nextStaffId = 1;
  world.staffPool = [];
  for (const c of Object.values(world.clubs)) setupClub(world, c);
  topUpStaffPool(world);
}

export function setupClub(world, c) {
  const t = LV(c.tier), s = sizeF(c);
  const demand = CROWD[t] * (0.55 + s * 1.1);
  c.stadium = { cap: Math.round(Math.max(1500, demand * (1.1 + rand() * 0.35)) / 100) * 100 };
  // Facilities are rated out of 20, leaving even the biggest clubs room to build.
  const base = facBase(c);
  c.facilities = { train: clampLvl(base + normal() * 1.5), youth: clampLvl(base + normal() * 1.5) };
  c.fans = 60;
  c.academy = [];
  c.projects = [];
  c.staff = {};
  for (const role of Object.keys(ROLES)) c.staff[role] = makeStaff(world, role, STAFF_BASE[t] + s * 8 + normal() * 7, c.tier);
}

export const FAC_MAX = 20;
const facBase = c => [13, 10, 7.5, 5.5, 4, 2.5][LV(c.tier)] + sizeF(c) * 4;
const clampLvl = v => Math.max(1, Math.min(FAC_MAX, Math.round(v)));

export function topUpStaffPool(world) {
  world.staffPool = (world.staffPool || []).filter(s => s.age < 70);
  while (world.staffPool.length < 60) {
    const role = pick(Object.keys(ROLES));
    world.staffPool.push(makeStaff(world, role, 25 + rand() * 60, randInt(0, 4)));
  }
}

// ---------- Income ----------

export function commercial(c) { const r = COMMERCIAL[LV(c.tier)]; return (r[0] + (r[1] - r[0]) * Math.pow(sizeF(c), 2)) * econF(c) + ownerMoney(c); }
export function tvMoney(c) { return TV[LV(c.tier)] * econF(c) + (c.parachute && c.parachute.seasons > 0 ? c.parachute.amount : 0); }

export function attendance(world, c, oppId) {
  const t = LV(c.tier);
  let demand = CROWD[t] * (0.55 + sizeF(c) * 1.1) * (0.8 + 0.4 * (c.fans ?? 60) / 100);
  const opp = world.clubs[oppId];
  if (opp) demand *= 0.92 + 0.16 * sizeF(opp); // bigger visitors bring bigger crowds
  demand *= 0.95 + rand() * 0.1;
  return Math.round(Math.min(c.stadium ? c.stadium.cap : demand, demand));
}

export function projectedIncome(world, c) {
  const t = LV(c.tier);
  const att = Math.min(c.stadium ? c.stadium.cap : 1e9, CROWD[t] * (0.55 + sizeF(c) * 1.1));
  const merit = c.tier === 0 ? MERIT * 10 : 0;
  return Math.round(tvMoney(c) + commercial(c) + (att * TICKET[t] * HOME_GAMES[t] + merit) * econF(c));
}

function ledger(c) {
  if (!c.fin.led) c.fin.led = newLedger();
  return c.fin.led;
}
export function newLedger() { return { gate: 0, tv: 0, comm: 0, prize: 0, sales: 0, wages: 0, staff: 0, mgr: 0, running: 0, fees: 0, interest: 0, works: 0, owners: 0 }; }

// A home match: gate receipts.
export function homeGate(world, homeId, awayId) {
  const c = world.clubs[homeId];
  if (!c || !c.fin) return 0;
  const att = attendance(world, c, awayId);
  // Seasons abroad are shorter or longer than England's: a year's gate money is spread over the home games there are.
  const take = att * TICKET[LV(c.tier)] * (c.abroad ? HOME_GAMES[LV(c.tier)] / (c.hgLast || 17) * econF(c) : 1);
  c.fin.bal += take; ledger(c).gate += take;
  c.hg = (c.hg || 0) + 1;
  c.lastCrowd = att;
  if (hooks.recCrowd) hooks.recCrowd(world, c, att, (world.clubs[awayId] || {}).name || 'the visitors');
  return att;
}

// A club abroad that has dropped below the levels its country plays out: it gets by, like England's feeder clubs.
const offMap = c => !!(c.abroad && hooks.levelCount && (c.lt ?? 0) >= hooks.levelCount(c));

// Weekly money for every club.
export function clubFinanceWeek(world) {
  for (const c of Object.values(world.clubs)) {
    if (!c.fin) continue;
    if (!c.stadium) setupClub(world, c);
    // Feeder-league clubs are not run in detail: they get by.
    if (!COUNTRY.tiers[c.tier]) { c.fin.bal = Math.max(c.fin.bal, 150000); continue; }
    const L = ledger(c);
    c.wks = (c.wks || 0) + 1;
    // Clubs only partly in detail play their league at results level: their gate and prize money comes in weekly.
    if (c.partial || offMap(c)) {
      const g = Math.max(0, projectedIncome(world, c) - tvMoney(c) - commercial(c)) / 52;
      c.fin.bal += g; L.gate += g;
    }
    const tv = tvMoney(c) / 52, comm = commercial(c) / 52;
    const wages = totalWages(world, c), staff = staffWages(c), mgr = c.mgrSalary || 0;
    const running = (c.fin.income || projectedIncome(world, c)) * RUNNING[LV(c.tier)] / 52;
    const interest = c.fin.bal < 0 ? -c.fin.bal * 0.06 / 52 : 0;
    c.fin.bal += tv + comm - wages - staff - mgr - running - interest;
    L.tv += tv; L.comm += comm; L.wages += wages; L.staff += staff; L.mgr += mgr; L.running += running; L.interest += interest;
    // Fans drift back toward contentment; facility projects progress.
    c.fans += (60 - (c.fans ?? 60)) * 0.02;
    for (const p of c.projects.slice()) if (world.date >= p.done) finishProject(world, c, p);
  }
}

// League prize money by finishing place, in any country (by the English level closest to the club's).
export function leaguePrize(c, pos, n) {
  const t = LV(c.tier);
  return (t === 0 ? MERIT * (n + 1 - pos) * (c.abroad ? 20 / n : 1) : t === 1 ? 1e6 * (n + 1 - pos) / n : 0) * econF(c);
}
export function payPrize(c, amount) { c.fin.bal += amount; ledger(c).prize += amount; }

// The board's year end, at every club in every country. The club keeps a reserve of 40% of a year's income. Of
// anything above it, half goes to next season's transfer budget and a seventh to wages, some is set aside for
// building work, and the owners take the rest: money is there to be used, not stockpiled.
export const RESERVE = 0.4;
export function yearEnd(world, c) {
  const inc = c.fin.income || projectedIncome(world, c), over = c.fin.bal - RESERVE * inc;
  c.fin.plan = null;
  if (over <= inc * 0.01) return;
  const plan = {
    transfers: Math.round(Math.min(over * 0.5, inc * 0.5)), wages: Math.round(Math.min(over * 0.15, inc * 0.1)),
    build: Math.round(Math.min(over * 0.15, inc * 0.2)),
  };
  const owners = Math.max(0, Math.round(over - plan.transfers - plan.wages - plan.build));
  c.fin.bal -= owners; ledger(c).owners = (ledger(c).owners || 0) + owners;
  c.fin.plan = plan;
  if (c.id === world.followed) world.news.unshift({ d: world.date, text: `The board's year-end accounts: we keep a reserve of ${money(RESERVE * inc)}. Of the ${money(over)} above it, ${money(plan.transfers)} is added to next season's transfer budget, ${money(plan.wages)} to player wages, ${money(plan.build)} is set aside for building work, and ${money(owners)} goes to the owners.` });
}

// End of season: prize money, the cost-rule check, staff contracts.
export function clubSeasonEnd(world, review) {
  for (const d of review.divisions) {
    const tier = COUNTRY.tiers[d.t];
    for (const c of Object.values(world.clubs).filter(x => x.fin && x.hist.length && x.hist[x.hist.length - 1][0] === review.season && x.hist[x.hist.length - 1][1] === d.t && x.hist[x.hist.length - 1][2] === d.s)) {
      const pos = c.hist[c.hist.length - 1][3], n = c.hist[c.hist.length - 1][4];
      payPrize(c, leaguePrize(c, pos, n));
      // Fans after the season.
      if (d.promoted.includes(c.id)) c.fans = Math.min(100, c.fans + 15);
      if (d.relegated.includes(c.id)) c.fans = Math.max(5, c.fans - 15);
      // Wages against income under the league's cost rules: break them and there is a transfer embargo.
      const lim = COST_LIMIT[d.t];
      const inc = L(c, 'gate') + L(c, 'tv') + L(c, 'comm') + L(c, 'prize') + L(c, 'sales');
      const ratio = inc > 0 ? L(c, 'wages') / inc : 0;
      c.costRatio = ratio;
      if (lim && ratio > lim) {
        c.embargo = world.season + 1;
        if (c.id === world.followed) world.news.unshift({ d: world.date, text: `${tier.name} cost rules: player wages were ${Math.round(ratio * 100)}% of income, over the ${Math.round(lim * 100)}% limit. ${c.name} are under a transfer embargo next season: no fees can be paid.` });
      } else c.embargo = null;
      void tier;
    }
  }
  for (const c of Object.values(world.clubs)) {
    if (!c.fin) continue;
    if (!c.nt) yearEnd(world, c);
    // Home games in a full year abroad (cups included).
    if (c.abroad) c.hgLast = (c.wks || 0) >= 45 && c.hg ? Math.max(8, c.hg) : c.hgLast || null;
    c.wks = 0; c.hg = 0;
    c.fin.lastLed = c.fin.led; c.fin.led = newLedger();
    // Staff whose contracts end: computer clubs renew or replace them.
    for (const role of Object.keys(ROLES)) {
      const s = c.staff[role];
      if (!s) continue;
      s.age++;
      if (s.end <= world.season + 1) {
        if (c.id === world.followed) { if (s.end <= world.season) { c.staff[role] = null; world.staffPool.push(s); world.news.unshift({ d: world.date, text: `${s.name}, our ${ROLES[role].toLowerCase()}, has left at the end of his contract.` }); } }
        else if (chance(0.7)) s.end = world.season + randInt(1, 3);
        else { world.staffPool.push(s); c.staff[role] = makeStaff(world, role, STAFF_BASE[LV(c.tier)] + sizeF(c) * 8 + normal() * 7, c.tier); }
      }
    }
    // Computer clubs with money invest in facilities, up to what a club of their standing would have.
    if (c.id !== world.followed && c.fin.bal > 0 && chance(0.2)) {
      const kind = pick(['train', 'youth', 'stadium']);
      const cost = projectCost(c, kind);
      if (c.fin.bal > cost * 3 && (kind === 'stadium' ? (c.lastCrowd || 0) > c.stadium.cap * 0.9 : c.facilities[kind] < Math.min(FAC_MAX, facBase(c) + 4))) startProject(world, c, kind);
    }
  }
  topUpStaffPool(world);
}

const L = (c, k) => (c.fin.led ? c.fin.led[k] : 0) || 0;

// ---------- Facilities ----------

export const FACILITY = { train: 'Training ground', youth: 'Youth academy facilities', stadium: 'Stadium' };
export function facilityWord(v) { return v >= 19 ? 'world-class' : v >= 16 ? 'excellent' : v >= 13 ? 'very good' : v >= 10 ? 'good' : v >= 7 ? 'adequate' : v >= 4 ? 'basic' : 'poor'; }

export function projectCost(c, kind) {
  const base = [6e6, 1.5e6, 500e3, 250e3, 120e3, 60e3][LV(c.tier)];
  if (kind === 'stadium') return Math.round(base * 6 * (1 + c.stadium.cap / 20000) / 1000) * 1000;
  return Math.round(base * 0.5 * (1 + c.facilities[kind] * 0.2) / 1000) * 1000;
}
export function projectDays(kind) { return kind === 'stadium' ? 420 : 120; }

export function boardVerdict(world, c, kind) {
  if (c.projects.some(p => p.kind === kind)) return { ok: false, text: 'That work is already under way.' };
  if (kind !== 'stadium' && c.facilities[kind] >= FAC_MAX) return { ok: false, text: 'They are already as good as they can be.' };
  const cost = projectCost(c, kind);
  if (c.fin.bal < cost * 1.5) return { ok: false, text: `The board say the club cannot afford ${money(cost)} right now.` };
  if (c.board && c.board.conf < 45) return { ok: false, text: 'The board will not commit money while results are disappointing.' };
  if (kind === 'stadium' && (c.lastCrowd || 0) < c.stadium.cap * 0.85) return { ok: false, text: 'The board point out the ground is rarely full.' };
  return { ok: true, cost };
}

export function startProject(world, c, kind) {
  const cost = projectCost(c, kind);
  c.fin.bal -= cost; ledger(c).works += cost;
  c.projects.push({ kind, done: world.date + projectDays(kind), cost });
}

function finishProject(world, c, p) {
  c.projects = c.projects.filter(x => x !== p);
  if (p.kind === 'stadium') {
    const add = Math.round(Math.max(1000, c.stadium.cap * 0.2) / 100) * 100;
    c.stadium.cap += add;
    if (c.id === world.followed) world.news.unshift({ d: world.date, text: `The stadium expansion is finished: capacity is now ${c.stadium.cap.toLocaleString('en-GB')}.` });
  } else {
    c.facilities[p.kind] = Math.min(FAC_MAX, c.facilities[p.kind] + (p.step || 1));
    if (c.id === world.followed) world.news.unshift({ d: world.date, text: `Work on the ${FACILITY[p.kind].toLowerCase()} is finished. They are now ${facilityWord(c.facilities[p.kind])} (${c.facilities[p.kind]} out of 20).` });
  }
}

// ---------- Effects used elsewhere ----------

// Training gains, by skill, from the coaches and the training ground.
const COACH_FOR = { fin: 'attack', dri: 'attack', cro: 'attack', cmp: 'attack', vis: 'attack', tac: 'defence', mar: 'defence', pos: 'defence', hea: 'defence', pac: 'fitness', sta: 'fitness', str: 'fitness', wor: 'fitness', pas: 'assistant', ref: 'gk', han: 'gk', aer: 'gk', kic: 'gk' };
export function trainingFactor(c, k) {
  const role = COACH_FOR[k] || 'assistant';
  const coach = c.staff ? c.staff[role] : null;
  const cr = blendStaff(null, c, role, coach ? coach.rating : 20);
  const fac = c.facilities ? c.facilities.train : 8;
  return (0.8 + 0.4 * cr / 100) * (0.88 + 0.0135 * fac);
}
// What a club's training ground (half) and coaches (half, each blended with the manager's own ability) do to the level
// its players can reach: from about 3 points below a player's natural potential to about 4 above it.
const COACHES = ['assistant', 'attack', 'defence', 'fitness', 'gk'];
const edges = new WeakMap();
export function trainEdge(world, c) {
  const had = edges.get(c);
  if (had && had.d === world.date) return had.v;
  const co = COACHES.reduce((s, r) => s + staffRating(world, c, r), 0) / COACHES.length;
  const v = 8 * (0.5 * ((c.facilities && c.facilities.train) || 8) / FAC_MAX + 0.5 * co / 100 - 0.5);
  edges.set(c, { d: world.date, v });
  return v;
}
export function recoveryFactor(c) { return 0.9 + 0.2 * staffRating(null, c, 'fitness') / 100; }
export function physioFactor(c) { return 0.85 + 0.3 * staffRating(null, c, 'physio') / 100; } // speed of healing
export function injuryRiskFactor(c) { return 1.15 - 0.3 * staffRating(null, c, 'physio') / 100; }
export function scoutDays(c) { return Math.round(11 - staffRating(null, c, 'scout') / 15); }
export function scoutWidth(c) { return Math.max(2, Math.round(7 * (1.25 - staffRating(null, c, 'scout') / 100))); }

// ---------- Fans ----------

export function fansAfterMatch(world, cid, won, lost) {
  const c = world.clubs[cid];
  if (!c) return;
  c.fans = Math.max(5, Math.min(100, (c.fans ?? 60) + (won ? 2 : lost ? -2.5 : -0.3)));
}
export function fansWord(v) { return v >= 80 ? 'delighted' : v >= 65 ? 'happy' : v >= 45 ? 'content' : v >= 30 ? 'restless' : 'angry'; }

// ---------- Youth academy ----------

// An academy's quality, 0 to 20: its facilities, and the head of youth development (blended with the manager).
export function academyQuality(world, c) {
  return 0.6 * (c.facilities ? c.facilities.youth : 6) + 0.4 * staffRating(world, c, 'youth') / 5;
}
// What an academy usually is at each level: better than this and the ordinary intake is better too.
const ACADEMY_USUAL = [14.5, 12, 9.7, 8, 6.6, 5];
// The chance that a youngster is a potential superstar: about 1 in 45 at the finest academies in the world, 1 in 150
// at a typical top-division one, 1 in 1,000 at a semi-professional club.
export const starChance = q => Math.min(0.05, 0.00045 * Math.pow(1.21, q));

export function academyIntake(world) {
  for (const c of Object.values(world.clubs)) {
    if (!c.academy) c.academy = [];
    const fac = c.facilities ? c.facilities.youth : 6;
    const q = academyQuality(world, c), shift = Math.max(-3, Math.min(5, (q - ACADEMY_USUAL[LV(c.tier)]) * 0.5));
    const n = randInt(2, 4) + (fac >= 14 ? 1 : 0) + (fac >= 19 ? 1 : 0);
    const adj = levelAdj(world, c).a;
    let stars = 0;
    for (let i = 0; i < n; i++) {
      const age = randInt(15, 16);
      // Most youngsters are a little short of their club's standard at their best; a few are better.
      let pot = c.rep - 3.5 + adj + shift + normal() * 5;
      const star = chance(starChance(q));
      if (star) pot = Math.max(pot, Math.min(84 - 2.7 * Math.log(1 - rand()), c.rep + 30));
      const now = pot - 13 - rand() * 11 - (17 - age) * 2;
      const p = makePlayer(world, c.id, now + (21 - age) * 1.5, pick(squadTemplate(20)), age);
      // The national academy of the youngster's country helps too.
      const fed = world.intl && world.intl.fed && world.intl.fed[p.nat];
      if (fed) pot += (fed.youth - 10) * 0.2;
      p.pot = Math.max(p.ovr + 3, Math.min(97, Math.round(pot)));
      if (star) stars++;
      p.acad = true;
      p.tk = { [c.id]: 0 }; p.ty = { [c.abroad || 'ENG']: 0 };
      p.con = null;
      c.academy.push(p.id);
    }
    if (c.id === world.followed) world.news.unshift({ d: world.date, text: `Youth intake: ${n} new players have joined the academy. ${stars ? 'The coaches are excited: they think one of them could be very special. ' : ''}See the Academy page.` });
  }
}

// What the head of youth thinks a youngster could become.
export function potentialGuess(world, c, p) {
  // The head of youth's eye and the manager's judging potential, half and half.
  const s = c.staff && c.staff.youth;
  const hoy = 0.5 * (s ? s.rating : 20) + 0.5 * abOf(world, c, 'jpot');
  const err = Math.round((100 - hoy) / 8);
  const off = ((p.id * 31) % (2 * err + 1)) - err;
  return Math.round(Math.max(p.ovr, p.pot + off) / 5) * 5;
}

export function promote(world, c, p, years = 2) {
  c.academy = c.academy.filter(x => x !== p.id);
  p.acad = false;
  c.squad.push(p.id);
  p.con = { wage: Math.max(150, Math.round(marketWage(p) * 0.6 / 50) * 50), end: world.season + years, status: 'youth' };
  if (c.id === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} has signed his first professional contract.` });
}

export function releaseYouth(world, c, p) {
  c.academy = c.academy.filter(x => x !== p.id);
  delete world.players[p.id];
}

// 1 July: older academy players must be given a contract or let go (computer clubs decide for themselves).
export function academySummer(world) {
  for (const c of Object.values(world.clubs)) {
    if (!c.academy) continue;
    for (const id of c.academy.slice()) {
      const p = world.players[id];
      if (!p) { c.academy = c.academy.filter(x => x !== id); continue; }
      p.age >= 18 ? null : null;
      if (c.id === world.followed) {
        if (p.age >= 18) { releaseYouth(world, c, p); world.news.unshift({ d: world.date, text: `${playerName(p)} has left the academy without a professional contract.` }); }
        continue;
      }
      const good = p.ovr >= c.rep - 13 || p.pot >= c.rep + 3;
      const short = c.squad.length < (COUNTRY.tiers[Math.min(c.tier, COUNTRY.tiers.length - 1)].squad);
      if (p.age >= 17 && (good || short) && c.squad.length < 30) promote(world, c, p);
      else if (p.age >= 18) releaseYouth(world, c, p);
    }
  }
}

export function academyWeek(world, train) {
  for (const c of Object.values(world.clubs)) {
    const slow = c.partial && c.id !== world.followed;
    if (slow && (Math.floor((world.nextWeek || world.date) / 7) + (+c.id || 0)) % 2) continue;
    for (const id of c.academy || []) { const p = world.players[id]; if (p) train(world, p, c, slow ? 2 : 1); }
  }
}

export { POSITIONS };
