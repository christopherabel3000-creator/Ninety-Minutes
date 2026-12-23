// Match engine. A match is a chain of possessions. Each one starts somewhere (with the goalkeeper, in midfield, or
// where the ball was won), and has to get past the players actually standing in its way: out from the back, through
// midfield, then down the left, the right or the middle, and into the box. Every step is a contest between the
// players in that part of the pitch, so a slow full-back, a tired midfield or a missing man is felt where it hurts.
import { uefaLeftOut } from './homegrown.js';
import { notListed } from './registration.js';
import { matchLimits, limitCounts } from './foreign.js';
import { rand, chance, pick } from './rng.js';
import { familiarity, roleScore, ratingAt } from './players.js';
import { autoPick, defaultTactics, reshape, FORMATIONS } from './tactics.js';
import { commentary as C, buildup } from './commentary.js';
import { dist } from './geo.js';
import { attendance, injuryRiskFactor } from './club.js';
import { unavailableSet, TEAM_FOCUS, clubTraining } from './squad.js';
import { ROLES, slotRole, roleFactor } from './roles.js';
import { playerKnows, playerTrap, knowFactor, noteMatchFam, clubSystem, systemTactics } from './familiar.js';
import { styleFactor, readFactor, setPieceFactor, disciplineFactor, abOf } from './ability.js';
import { edge } from './matchup.js';
import { cardFactor, bigGameFactor, harmonyFactor, captainOf, captainFactor } from './dressing.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sig = x => 1 / (1 + Math.exp(-x));

// ---------- The numbers everything is balanced on ----------
export const K = {
  spells: 1.95,          // possessions a minute, both sides together
  scale: 88,             // rating points that make a clear difference in one contest
  build: 1.42, mid: 0.02, final: -1.71,
  long: -0.66,
  number: 9,             // what an extra man in an area is worth, in rating points
  keep: 68,              // the shot against the goalkeeper
  goal: 0.96,            // chances turned into goals, against the quality shown
  counter: 0.095,
  offside: 0.05,
  foul: 0.222, yellow: 0.193, red: 0.0017,
  injury: 0.000105,
  corner: 0.115,
  home: 1.03,
};
if (globalThis.__K) Object.assign(K, globalThis.__K);

// How much each position contributes to defending, midfield control, chance creation and finishing.
const UNIT_W = {
  GK: [0, 0, 0, 0], CB: [1, 0.15, 0, 0.05], RB: [0.7, 0.3, 0.3, 0.05], LB: [0.7, 0.3, 0.3, 0.05],
  RWB: [0.5, 0.4, 0.5, 0.1], LWB: [0.5, 0.4, 0.5, 0.1], DM: [0.7, 0.8, 0.1, 0.1], CM: [0.3, 1, 0.4, 0.2],
  RM: [0.25, 0.7, 0.8, 0.3], LM: [0.25, 0.7, 0.8, 0.3], AM: [0.1, 0.8, 1, 0.5],
  RW: [0.1, 0.4, 1, 0.6], LW: [0.1, 0.4, 1, 0.6], ST: [0.05, 0.2, 0.6, 1],
};
// Playing out from the back, and pressing the side that is trying to.
const BUILD_W = { GK: 0.9, CB: 1, RB: 0.6, LB: 0.6, RWB: 0.5, LWB: 0.5, DM: 0.9, CM: 0.45, RM: 0.1, LM: 0.1, AM: 0.1, RW: 0, LW: 0, ST: 0 };
const PRESS_W = { GK: 0, CB: 0.05, RB: 0.2, LB: 0.2, RWB: 0.35, LWB: 0.35, DM: 0.35, CM: 0.6, RM: 0.65, LM: 0.65, AM: 0.85, RW: 0.85, LW: 0.85, ST: 1 };
// Winning the ball in midfield.
const MIDD_W = { GK: 0, CB: 0.15, RB: 0.3, LB: 0.3, RWB: 0.4, LWB: 0.4, DM: 1.1, CM: 0.95, RM: 0.6, LM: 0.6, AM: 0.45, RW: 0.3, LW: 0.3, ST: 0.15 };
const WIDE = new Set(['RM', 'LM', 'RW', 'LW', 'RWB', 'LWB', 'RB', 'LB']);

// Where on the pitch a man works: his share of the right, the middle and the left (facing the other goal).
function lanesOf(role, i, n) {
  if (role[0] === 'R') return role === 'RB' || role === 'RWB' ? [0.8, 0.2, 0] : [0.78, 0.22, 0];
  if (role[0] === 'L') return role === 'LB' || role === 'LWB' ? [0, 0.2, 0.8] : [0, 0.22, 0.78];
  if (role === 'CB') return n === 1 ? [0.1, 0.8, 0.1] : i === 0 ? (n > 2 ? [0.5, 0.5, 0] : [0.35, 0.65, 0]) : i === n - 1 ? (n > 2 ? [0, 0.5, 0.5] : [0, 0.65, 0.35]) : [0.05, 0.9, 0.05];
  if (n === 1) return [0.16, 0.68, 0.16];
  return i === 0 ? [0.33, 0.65, 0.02] : i === n - 1 ? [0.02, 0.65, 0.33] : [0.16, 0.68, 0.16];
}
const LANE = ['right', 'middle', 'left'];

// The skills behind each job.
const PHYS = new Set(['pac', 'sta', 'str', 'wor']);
const Q = {
  build: { pas: 0.4, cmp: 0.35, vis: 0.15, dri: 0.1 },
  gkbuild: { kic: 0.6, pas: 0.18, cmp: 0.22 },
  press: { wor: 0.42, sta: 0.24, tac: 0.16, pac: 0.18 },
  mid: { pas: 0.32, vis: 0.18, wor: 0.14, dri: 0.14, cmp: 0.14, str: 0.08 },
  midPoss: { pas: 0.42, vis: 0.2, cmp: 0.24, dri: 0.14 },
  midD: { tac: 0.34, pos: 0.18, wor: 0.28, str: 0.1, sta: 0.05, mar: 0.05 },
  attW: { dri: 0.33, pac: 0.21, cro: 0.31, pas: 0.15 },
  attC: { vis: 0.24, pas: 0.22, dri: 0.22, pac: 0.12, cmp: 0.1, str: 0.1 },
  defW: { tac: 0.36, mar: 0.18, pos: 0.18, pac: 0.19, wor: 0.09 },
  defC: { tac: 0.28, mar: 0.26, pos: 0.22, pac: 0.08, str: 0.12, wor: 0.04 },
  air: { hea: 0.6, str: 0.4 },
};
const QA = Object.fromEntries(Object.entries(Q).map(([k, q]) => [k, Object.entries(q)]));

// The rating scale is stretched below 70 (scale.js) so that the gaps between low levels read clearly; on the pitch
// those gaps are narrowed again, so that a part-time side is beaten heavily by a top one but not absurdly.
const ENG_PIVOT = 70, ENG_C = 0.55;
function eng(x) { return x >= ENG_PIVOT ? x : ENG_PIVOT - (ENG_PIVOT - x) * ENG_C; }

// What an ordinary 4-4-2 puts in each part of the pitch.
const BASE = (() => {
  const b = { mid: [0, 0, 0], midD: [0, 0, 0], att: [0, 0, 0], def: [0, 0, 0], build: 0, press: 0 };
  const rs = FORMATIONS['4-4-2'], count = {}, seen = {};
  rs.forEach(r => { count[r] = (count[r] || 0) + 1; });
  for (const r of rs) {
    const L = lanesOf(r, seen[r] = (seen[r] ?? -1) + 1, count[r]);
    b.build += BUILD_W[r]; b.press += PRESS_W[r];
    for (let l = 0; l < 3; l++) { b.mid[l] += UNIT_W[r][1] * L[l]; b.midD[l] += MIDD_W[r] * L[l]; b.att[l] += UNIT_W[r][2] * L[l]; b.def[l] += UNIT_W[r][0] * L[l]; }
  }
  return b;
})();

// ---------- Setup ----------

export function makeTeam(world, clubId, side, lineup, tactics, rules) {
  const club = world.clubs[clubId];
  const t = {
    side, club: clubId, name: club.name,
    formation: lineup.formation, on: lineup.slots.map(s => ({ ...s })), bench: lineup.bench.slice(),
    tactics: { ...defaultTactics(), ...(tactics || systemTactics(world, club)) }, given: !!tactics,
    subsLeft: rules.subs, windowsLeft: rules.windows, used: [], off: [],
    energy: {}, start: {}, rating: {}, injured: new Set(), yellow: new Set(), sentOff: new Set(),
    goals: {}, assists: {}, xg: {}, xa: {}, pas: {}, tk: {}, shout: null, minOn: {}, minOff: {}, secondYellow: new Set(), banLen: {},
    prep: (TEAM_FOCUS[clubTraining(club).focus] || {}).matchBonus || 1,
    injRisk: injuryRiskFactor(club),
    // The dressing room (our club only) and the captain.
    harm: club.id === world.followed && !club.nt ? harmonyFactor(world, club) : 1,
    capt: club.nt ? null : captainOf(world, club),
    sp: club.sp || aiSetPieces(club), opp: {},
    // The manager: set-piece coaching, discipline, and reading the game (from half-time).
    spF: setPieceFactor(world, club), discF: disciplineFactor(world, club), readF: readFactor(world, club),
    mq: abOf(world, club, 'read') / 100,
    st: { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, yel: 0, red: 0, poss: 0, offside: 0, saves: 0, passes: 0, passOk: 0, tackles: 0, counters: 0, high: 0 },
    u: null, kn: {}, lane: [[0, 0], [0, 0], [0, 0]], cover: null, plan: 0,
  };
  for (const id of [...t.on.map(s => s.pid), ...t.bench]) { if (id) { t.energy[id] = t.start[id] = world.players[id].cond ?? 100; t.rating[id] = 6.45; } }
  for (const s of t.on) if (s.pid) t.minOn[s.pid] = 0;
  return t;
}

const teamAvg = (world, t) => { const r = t.on.filter(s => s.pid).map(s => ratingAt(world.players[s.pid], s.role)); return r.reduce((a, b) => a + b, 0) / Math.max(1, r.length); };

export function createMatch(world, hId, aId, opts = {}) {
  condWorld = world; condBig = !!opts.knockout;
  const tier = opts.tier;
  const rules = { subs: tier?.subs ?? 5, windows: 3, bench: tier?.bench ?? 7 };
  const lineup = side => {
    const id = side === 0 ? hId : aId;
    const given = opts.lineups && opts.lineups[side];
    if (given) return given;
    const club = world.clubs[id];
    const out = unavailableSet(world, club);
    if (opts.uefa) for (const x of uefaLeftOut(world, club)) out.add(x);
    if (opts.league) for (const x of notListed(world, club)) out.add(x);
    return autoPick(world, club, clubSystem(world, club).f, out, rules.bench);
  };
  const m = {
    world, rules, neutral: !!opts.neutral, knockout: opts.knockout || null, user: opts.userSide ?? null,
    teams: [makeTeam(world, hId, 0, lineup(0), opts.tactics && opts.tactics[0], rules), makeTeam(world, aId, 1, lineup(1), opts.tactics && opts.tactics[1], rules)],
    period: 1, pmin: 0, added: [randStoppage(1), randStoppage(2), 1, 1], score: [0, 0], score90: null,
    events: [], phase: 'pre', over: false, pens: null, pensLog: [], dirty: true, quiet: 0,
    detail: opts.detail !== false, lowest: [0, 0], pr: { side: -1, n: 0 }, ball: null, mom: null, advise: null,
  };
  const [A, B] = m.teams;
  A.avg = teamAvg(world, A); B.avg = teamAvg(world, B);
  // How strong each side is against the other, home advantage included.
  A.gap = A.avg - B.avg + (m.neutral ? 0 : 2); B.gap = -A.gap;
  for (const t of m.teams) if (!t.given) gamePlan(m, t);
  // What is at stake, for the commentary: passed in for our matches (finals, title races...), plus derbies and the crowd.
  m.cx = { ...(opts.cx || {}) };
  if (m.detail) {
    const h = world.clubs[hId], a = world.clubs[aId];
    if (h && a && !h.nt && h.lat != null && a.lat != null && (h.town === a.town || dist(h.lat, h.lon, a.lat, a.lon) < 25)) m.cx.derby = true;
    if (h && h.stadium && !m.neutral && !h.nt) { const n = attendance(world, h, aId); m.cx.crowd = n; m.cx.full = n >= h.stadium.cap * 0.97; }
  }
  if (m.knockout && !m.knockout.agg) m.knockout.agg = [0, 0];
  if (opts.sp) for (const k in opts.sp) if (m.teams[k]) m.teams[k].sp = { ...opts.sp[k] };
  // Our instructions for individual opponents.
  if (opts.opp) for (const k in opts.opp) if (m.teams[k]) m.teams[k].opp = { ...opts.opp[k] };
  return m;
}

// A computer manager's plan before kick-off: his club's system, set up for this opponent.
function gamePlan(m, t) {
  const tc = t.tactics, g = t.gap;
  tc.press = tc.style === 'press' ? 2 : tc.style === 'bus' || tc.style === 'counter' ? (g < -4 ? 0 : 1) : g < -9 ? 0 : 1;
  tc.line = tc.style === 'press' ? (g > -6 ? 2 : 1) : tc.style === 'possession' && g > -3 ? 2 : tc.style === 'counter' && g < 0 || g < -9 ? 0 : 1;
  tc.tempo = tc.style === 'possession' ? 0 : tc.style === 'direct' || tc.style === 'press' ? 2 : 1;
  tc.mentality = g > 8 ? 3 : g < -8 ? 1 : 2;
  // The better managers sit in against a much stronger side instead of trading blows with it.
  if (g < -14 && t.mq > 0.4 && (tc.style === 'possession' || tc.style === 'balanced')) { tc.style = 'counter'; tc.line = 0; }
}

function randStoppage(p) { return p === 1 ? 1 + Math.floor(rand() * 4) : 3 + Math.floor(rand() * 5); }

export function clock(m) {
  const lens = [45, 45, 15, 15], starts = [0, 45, 90, 105];
  const p = m.period - 1;
  if (m.pmin <= lens[p]) return `${starts[p] + m.pmin}`;
  return `${starts[p] + lens[p]}+${m.pmin - lens[p]}`;
}
export function clockMinute(m) {
  const lens = [45, 45, 15, 15], starts = [0, 45, 90, 105];
  return starts[m.period - 1] + Math.min(m.pmin, lens[m.period - 1]);
}

function ev(m, type, team, text, key = false, extra = {}) {
  const e = { min: clock(m), type, team, text, key, ...extra };
  m.events.push(e);
  return e;
}

const P = (m, id) => m.world.players[id];
const nm = (m, id) => P(m, id).l;

// ---------- Team strength ----------

let condWorld = null;
let condBig = false; // a knockout match: some players rise to it, some freeze

// How much a player has left. Legs go first (pace, strength, work rate); the touch goes later and less.
function form(t, id) {
  const p = condWorld.players[id];
  const inj = t.injured.has(id) ? 0.65 : 1;
  const sharp = p.sharp !== undefined ? 0.94 + 0.06 * p.sharp / 100 : 1;
  const mor = p.mor !== undefined ? 0.97 + 0.06 * p.mor / 100 : 1;
  const big = condBig ? bigGameFactor(p) : 1;
  return inj * sharp * mor * big;
}
const spent = e => Math.pow(Math.max(0, 100 - e) / 100, 1.35);
const touchF = e => 1 - 0.45 * spent(e);
const legsF = e => 1 - 0.8 * spent(e);

// The tactics in force this minute: shouts, and how players behave with a lead or a deficit late on.
export function effTactics(m, t) {
  const tc = { ...t.tactics };
  const sh = t.shout && t.shout.until > clockMinute(m) ? t.shout.kind : null;
  if (sh === 'push') tc.mentality = Math.min(4, tc.mentality + 1);
  if (sh === 'tight') tc.mentality = Math.max(0, tc.mentality - 1);
  const mi = clockMinute(m), d = lead(m, t.side);
  tc.urge = mi >= 75 ? (d < 0 ? 0.35 : d > 0 ? -0.3 : 0) : 0;
  const st = { press: 0.35, possession: 0.15, counter: -0.45, bus: -1.1 }[tc.style] || 0;
  // How many men are committed forward, from about -3 to +3: this is what leaves a side open when it loses the ball.
  tc.com = (tc.mentality - 2) + st + tc.urge;
  // How hard and how high they hunt the ball.
  tc.pr = (tc.press - 1) + (tc.style === 'press' ? 0.7 : tc.style === 'bus' ? -0.6 : tc.style === 'counter' ? -0.25 : 0) + (tc.lose === 'counterpress' ? 0.2 : 0);
  return tc;
}
// The score as this side sees it (with the first leg, in a tie).
function lead(m, side) {
  const agg = m.knockout ? m.knockout.agg : [0, 0];
  return m.score[side] + agg[side] - m.score[1 - side] - agg[1 - side];
}

function computeUnits(m, t) {
  const W = m.world, club = W.clubs[t.club];
  const tc = t.tc = effTactics(m, t);
  const nl = () => [0, 0, 0];
  const u = { mid: nl(), midD: nl(), att: nl(), def: nl(), build: 0, press: 0, airA: 0, airD: 0, fpac: 0, bpac: 0, trap: 0, lineQ: 0, run: 0, mark: 0, backQ: 0 };
  const w = { mid: nl(), midD: nl(), att: nl(), def: nl(), build: 0, press: 0, fpac: 0, bpac: 0, lineQ: 0, run: 0, mark: 0, backQ: 0 };
  // Team-wide effects of the players' roles.
  const rx = t.rx = { cross: 0, through: 0, long: 0, press: 0, stopper: 0, sweeper: false, target: null, build: 0 };
  const count = {}, seen = {};
  for (const s of t.on) if (s.pid) count[s.role] = (count[s.role] || 0) + 1;
  const style = tc.style || 'balanced', kk = t.formation + '|' + style, know = t.kn[kk] || (t.kn[kk] = {});
  const headA = [], headD = [];
  let kn = 0, n = 0;
  for (const s of t.on) {
    if (!s.pid) { s.rk = null; continue; }
    const p = W.players[s.pid], a = p.a;
    s.rk = slotRole(p, s);
    const R = ROLES[s.rk] || {};
    if (know[s.pid] === undefined) know[s.pid] = club ? knowFactor(playerKnows(W, club, p, t.formation, style)) : 0.96;
    const base = familiarity(p, s.role) * roleFactor(p, s.role, s.rk) * form(t, s.pid) * know[s.pid];
    kn += know[s.pid]; n++;
    const e = t.energy[s.pid];
    s.tf = base * touchF(e); s.lf = base * legsF(e);
    const q = qa => { let v = 0; for (const [k, x] of qa) v += (a[k] ?? 40) * x * (PHYS.has(k) ? s.lf : s.tf); return v; };
    s.L = lanesOf(s.role, seen[s.role] = (seen[s.role] ?? -1) + 1, count[s.role]);
    if (R.cross) rx.cross += R.cross;
    if (R.through) rx.through += R.through;
    if (R.long) rx.long += R.long;
    if (R.press) rx.press += R.press;
    if (R.stopper) rx.stopper++;
    if (R.sweeper) rx.sweeper = true;
    if (R.target) rx.target = s.pid;
    if (R.buildUp) rx.build += R.buildUp;
    const bw = BUILD_W[s.role] + (R.buildUp ? 0.3 * R.buildUp : 0);
    if (bw) { u.build += bw * q(s.role === 'GK' ? QA.gkbuild : QA.build); w.build += bw; }
    if (s.role === 'GK') { u.gk = eng((roleScore(p, 'GK') * 0.65 + a.ref * 0.25 + a.han * 0.1) * s.tf); u.kic = a.kic * s.tf; u.aer = a.aer * s.tf; u.han = a.han * s.tf; continue; }
    const uw = UNIT_W[s.role].map((v, i) => Math.max(0, v * (R.mul ? R.mul[i] : 1) + (R.add ? R.add[i] : 0)));
    s.w = uw;
    const pw = PRESS_W[s.role] * (1 + (R.press || 0) * 2);
    u.press += pw * q(QA.press); w.press += pw;
    const vm = q(style === 'possession' ? QA.midPoss : QA.mid), vd = q(QA.midD);
    const aw = q(QA.attW), ac = q(QA.attC), dw = q(QA.defW), dc = q(QA.defC);
    const md = Math.max(0, MIDD_W[s.role] + (R.add ? (R.add[0] + R.add[1]) * 0.5 : 0) + (R.press || 0));
    for (let l = 0; l < 3; l++) {
      const x = s.L[l];
      if (!x) continue;
      u.mid[l] += uw[1] * x * vm; w.mid[l] += uw[1] * x;
      u.midD[l] += md * x * vd; w.midD[l] += md * x;
      u.att[l] += uw[2] * x * (l === 1 ? ac : aw); w.att[l] += uw[2] * x;
      u.def[l] += uw[0] * x * (l === 1 ? dc : dw); w.def[l] += uw[0] * x;
    }
    const h = q(QA.air);
    if (uw[3] >= 0.25) headA.push(h * (R.target ? 1.12 : 1));
    if (uw[0] >= 0.45) headD.push(h);
    if (uw[3] >= 0.45) { u.fpac += a.pac * s.lf; w.fpac++; u.run += 0.55 * a.pos * s.tf + 0.45 * a.pac * s.lf; w.run++; }
    u.backQ += md * (0.5 * a.wor * s.lf + 0.5 * a.pos * s.tf); w.backQ += md;
    if (uw[0] >= 0.45) {
      u.bpac += a.pac * s.lf; w.bpac++;
      u.lineQ += (0.55 * a.pos + 0.25 * a.cmp) * s.tf + 0.2 * a.pac * s.lf; w.lineQ++;
      u.mark += (0.5 * a.mar + 0.5 * a.pos) * s.tf; w.mark++;
      // The offside trap: drilled, alert, cool defenders with the legs to recover.
      u.trap += (0.45 * a.pos + 0.3 * a.cmp + 0.25 * a.pac) * s.tf * (club && tc.trap === 'on' ? 0.55 + 0.45 * playerTrap(W, club, p) / 100 : 0.8);
    }
  }
  // Home comforts, the dressing room, the captain, the manager's mastery of the style and his half-time reading.
  const home = m.neutral ? 1 : t.side === 0 ? K.home : 2 - K.home;
  const sh = t.shout && t.shout.until > clockMinute(m) ? t.shout.kind : null;
  const sm = sh === 'encourage' ? 1.015 : sh === 'demand' ? 1.025 : sh === 'calm' ? 0.995 : 1;
  const capt = t.capt && t.on.some(s => s.pid === t.capt) ? captainFactor(W, t.capt) : 1;
  const mgrF = club ? styleFactor(W, club, style) * (clockMinute(m) >= 45 ? (t.readF || 1) : 1) : 1;
  const mom = m.mom && m.mom.until > clockMinute(m) ? (m.mom.side === t.side ? 1.012 : 0.992) : 1;
  const k = home * sm * t.prep * t.harm * capt * mgrF * (t.talkF || 1) * mom;
  t.know = n ? kn / n : 1;
  // Men short: everyone covers more ground and gaps open everywhere.
  const missing = 11 - n, sho = missing * 11;
  const val = (sum, wt, b, extra = 0) => (wt > 0.02 ? eng(sum / wt) * k + clamp(K.number * Math.log((wt + 0.3) / (b + 0.3)), -16, 9) : 40) - sho + extra;
  const com = tc.com, line = tc.line - 1, width = tc.width - 1, pr = tc.pr;
  const tight = Object.values(t.opp || {}).filter(x => x === 'tight').length;
  const U = t.units = { gk: (u.gk ?? 40) * k, kic: u.kic ?? 40, aer: u.aer ?? 40, han: u.han ?? 40, n };
  const mean = (key, none) => (w[key] ? u[key] / w[key] : none);
  // Pressing, holding a line, timing runs, marking and getting back, as plain skill levels for the duels.
  U.pressQ = mean('press', 40); U.lineQ = mean('lineQ', 40); U.run = mean('run', 45); U.mark = mean('mark', 40); U.backQ = mean('backQ', 40);
  U.build = val(u.build, w.build, BASE.build, tc.build === 'short' ? 0.8 * rx.build : 0);
  U.press = val(u.press, w.press, BASE.press);
  for (const key of ['mid', 'midD', 'att', 'def']) U[key] = [0, 1, 2].map(l => val(u[key][l], w[key][l], BASE[key][l]));
  // Sending everyone forward while the back line sits deep leaves a hole in midfield.
  const gap = line < 0 ? Math.max(0, tc.mentality - 2) : 0;
  for (let l = 0; l < 3; l++) {
    const wide = l !== 1;
    U.midD[l] -= 4.5 * gap; U.mid[l] -= 2 * gap;
    U.mid[l] += 0.9 * com + (style === 'possession' ? 1.1 : style === 'direct' ? -1.2 : style === 'balanced' ? 1.2 : 0) + (wide ? 0.8 : -0.8) * width;
    U.midD[l] += 3.3 * line + (style === 'bus' ? -4.5 : style === 'counter' ? -1.5 : 0) + 0.4 * com;
    U.att[l] += 7.6 * com + (wide ? 1.5 : -1.5) * width + (t.rx.cross && wide ? 2 * t.rx.cross : 0);
    // Getting men back: attacking sides leave fewer; a deep line crowds the box; a wide side leaves its middle thinner.
    U.def[l] += -13 * missing - 0.75 * com - 1.1 * line + (wide ? 0.7 : -2.2) * width + (style === 'bus' ? 3.2 : style === 'counter' ? 0.5 : style === 'balanced' ? 1.1 : 0) + (tc.lose === 'regroup' ? 0.6 : 0) - 0.5 * tight;
    if (t.cover !== null && t.cover !== undefined) U.def[l] += t.cover === l ? 5 : -2;
  }
  const top = (arr, c) => { arr.sort((a, b) => b - a); const x = arr.slice(0, c); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : 35; };
  U.airRaw = top(headA, 2);
  U.airA = eng(U.airRaw) * k; U.airD = eng(top(headD, 3)) * k - sho;
  U.fpac = w.fpac ? u.fpac / w.fpac : 45; U.bpac = w.bpac ? u.bpac / w.bpac : 45;
  U.trap = w.bpac ? u.trap / w.bpac : 40;
}

// ---------- Duels ----------
// Nothing in a match is judged against a fixed standard. Whatever a player tries, somebody on the other side is trying
// to stop him, and the outcome depends on both. Each duel names the skills of the man trying it, then the skills of
// the man (or men) against him.
const DUEL = {
  cross: [{ cro: 0.85, cmp: 0.15 }, { tac: 0.45, pac: 0.2, wor: 0.35 }],                 // a cross, with a defender closing it down
  pass: [{ pas: 0.52, vis: 0.33, cmp: 0.15 }, { pos: 0.5, tac: 0.3, wor: 0.2 }],      // the final pass, against a man reading it
  dribble: [{ dri: 0.67, pac: 0.33 }, { tac: 0.64, pac: 0.36 }],                     // going past a man
  run: [{ pac: 0.5, pos: 0.5 }, { pac: 0.45, pos: 0.55 }],                           // getting in behind him
  move: [{ pos: 0.45, dri: 0.3, pac: 0.25 }, { mar: 0.45, pos: 0.35, pac: 0.2 }],    // finding a yard in a crowded box
  aerial: [{ hea: 0.6, str: 0.25, pos: 0.15 }, { hea: 0.5, mar: 0.3, str: 0.2 }],    // rising above him
  corner: [{ cro: 1 }, { mar: 0.5, pos: 0.5 }],                                      // a corner, against the men marking it
  loose: [{ pos: 0.6, pac: 0.4 }, { pos: 0.4, mar: 0.3, pac: 0.3 }],                 // first to a loose ball
  challenge: [{ dri: 0.6, pac: 0.4 }, { tac: 0.65, pos: 0.35 }],                     // is a challenge mistimed? (fouls, penalties, cards)
  panic: [{ cro: 0.6, pas: 0.4 }, { cmp: 0.5, pos: 0.5 }],                           // a ball fired at a defender facing his own goal
  deflect: [{ fin: 0.6, str: 0.4 }, { cmp: 0.5, pos: 0.5 }],
};
const DQ = Object.fromEntries(Object.entries(DUEL).map(([k, d]) => [k, d.map(x => Object.entries(x))]));
// What a player brings to a duel now: his skills, his fit in the role, and how much he has left in his legs.
function brings(m, s, list) {
  const a = P(m, s.pid).a, tf = s.tf || 1, lf = s.lf || 1;
  let v = 0;
  for (const [k, x] of list) v += (a[k] ?? 40) * x * (PHYS.has(k) ? lf : tf);
  return v;
}
// Different skills run at different levels for players of the same rating (a full-back tackles better than he crosses).
// These are those differences, so that a duel between equally rated players is an even one.
const EVEN = { aerial: 1.2, challenge: -3, claim: 5, corner: 1.5, cross: 0.8, deflect: -2.9, dribble: 0.2, empty: 4, grip: -9.3, kickout: 11, longkick: 6.8, loose: -0.4, move: -0.7, panic: 3, pass: 0, release: 7.5, run: -0.4, shot: -5.6, timing: -1, trap: -7.4 };
if (globalThis.__E) Object.assign(EVEN, globalThis.__E);
// How far one side has the better of it, in rating points.
function versus(key, x, y) {
  const d = eng(x) - eng(y + (EVEN[key] || 0));
  if (globalThis.__D) { const q = (globalThis.__D[key] = globalThis.__D[key] || [0, 0]); q[0]++; q[1] += d; }
  return d;
}
function duel(m, key, a, d) { return a && d && a.pid && d.pid ? versus(key, brings(m, a, DQ[key][0]), brings(m, d, DQ[key][1])) : 0; }

function onPitch(t) { return t.on.filter(s => s.pid); }

function weightedPick(items, weight) {
  if (!items.length) return undefined;
  let tot = 0;
  const ws = items.map(x => { const w = Math.max(0, weight(x)); tot += w; return w; });
  if (tot <= 0) return items[0];
  let r = rand() * tot;
  for (let i = 0; i < items.length; i++) { if ((r -= ws[i]) <= 0) return items[i]; }
  return items[items.length - 1];
}
// The man involved in a contest: by the job, and by where it happens. Two random numbers and no arrays, for speed.
function man(t, key, l) {
  let tot = 0;
  for (const s of t.on) if (s.pid && s.L) tot += (s.pk = jobW(s, key) * (l < 0 ? 1 : s.L[l] + 0.04));
  let r = rand() * tot;
  for (const s of t.on) if (s.pid && s.L && (r -= s.pk) <= 0 && s.pk > 0) return s;
  return t.on.find(s => s.pid);
}
function jobW(s, key) {
  if (key === 'build') return BUILD_W[s.role];
  if (key === 'press') return PRESS_W[s.role];
  if (key === 'midD') return MIDD_W[s.role];
  if (!s.w) return 0;
  return key === 'mid' ? s.w[1] : key === 'att' ? s.w[2] : s.w[0];
}

// ---------- The minute ----------

export function step(m) {
  condWorld = m.world; condBig = !!m.knockout;
  const before = m.events.length;
  if (m.over) return [];
  if (m.phase === 'pre') {
    m.phase = 'play';
    m.teams.forEach(t => computeUnits(m, t));
    m.ball = { side: chance(0.5) ? 0 : 1, kind: 'mid' };
    ev(m, 'ko', null, C.kickoff(m), true, { sound: 'whistle' });
    return m.events.slice(before);
  }
  if (m.phase === 'halftime' || m.phase === 'et-break') { startNextPeriod(m); return m.events.slice(before); }
  if (m.phase === 'pens') { penaltyKick(m); return m.events.slice(before); }

  m.pmin++;
  const lens = [45, 45, 15, 15];
  const len = lens[m.period - 1];
  if (m.pmin === len + 1 && m.period <= 2) ev(m, 'added', null, C.added(m.added[m.period - 1]), false);
  if (m.pmin > len + m.added[m.period - 1]) { endPeriod(m); return m.events.slice(before); }

  const [A, B] = m.teams;
  const n0 = m.events.length;
  A.tc = effTactics(m, A); B.tc = effTactics(m, B);
  drain(m, A, B); drain(m, B, A);
  if (m.dirty || m.pmin % (m.detail ? 4 : 9) === 0) { computeUnits(m, A); computeUnits(m, B); m.dirty = false; }

  // What the two plans do to each other.
  A.edge = edge(planOf(A), planOf(B), versus('trap', A.units.trap, B.units.run), versus('trap', B.units.trap, A.units.run)); B.edge = -A.edge;

  // The possessions of this minute.
  const tempo = ((A.tc.tempo + B.tc.tempo) / 2 - 1), slow = (A.tc.style === 'possession') + (B.tc.style === 'possession');
  let n = K.spells * (1 + 0.09 * tempo - 0.035 * slow);
  n = Math.floor(n) + (chance(n % 1) ? 1 : 0);
  for (let i = 0; i < n && !m.over; i++) {
    if (m.dirty) { computeUnits(m, A); computeUnits(m, B); m.dirty = false; }
    possession(m);
  }
  // Fouls: the side without the ball commits most of them, and hard pressing brings more.
  const share = A.st.poss / Math.max(1, A.st.poss + B.st.poss);
  if (!m.over && chance(1.33 * K.foul * (1 + 0.1 * (A.tc.pr + B.tc.pr)))) {
    const D = chance(0.25 + 0.5 * share) ? B : A;
    foul(m, D, m.teams[1 - D.side]);
  }
  // Injuries: more likely for tired and injury-prone players.
  for (const t of m.teams) for (const s of t.on) {
    if (!s.pid || t.injured.has(s.pid)) continue;
    const p = P(m, s.pid);
    if (chance(K.injury * (p.prone ?? 1) * t.injRisk * (1 + Math.max(0, 70 - t.energy[s.pid]) / 30))) injury(m, t, s);
  }
  for (const t of m.teams) if (t.side !== m.user) aiManage(m, t);
  if (m.advise && m.detail) advice(m);

  if (m.events.length === n0 && m.detail) {
    m.quiet++;
    if (m.quiet >= 3 && chance(0.4)) { flavour(m, share); m.quiet = 0; }
  } else m.quiet = 0;
  return m.events.slice(before);
}

function drain(m, t, o) {
  const tc = t.tc;
  const close = Object.values(t.opp || {}).filter(k => k === 'close').length;
  const men = t.on.reduce((x, s) => x + (s.pid ? 1 : 0), 0);
  const team = (1 + 0.13 * tc.pr + 0.02 * close) * (tc.lose === 'counterpress' ? 1.05 : 1) * (o.tc.style === 'possession' ? 1.05 : 1)
    * (1 + 0.035 * (tc.tempo - 1)) * (1 + 0.02 * tc.com) * (1 + 0.13 * (11 - men));
  for (const s of t.on) {
    if (!s.pid) continue;
    const a = P(m, s.pid).a;
    const roleF = (s.role === 'GK' ? 0.25 : s.role === 'CB' ? 0.86 : 1.03) * ((ROLES[s.rk] || {}).drain || 1);
    t.energy[s.pid] = Math.max(12, t.energy[s.pid] - 0.55 * team * roleF * (1.42 - 0.72 * a.sta / 100));
  }
}

const planOf = t => { t.tc.formation = t.formation; return t.tc; };

// ---------- One possession ----------

const START = { deep: 7, mid: 5, high: 3, counter: 3 };
function give(m, side, kind, by = null) { m.ball = { side, kind, by }; }
function touch(t, s, n, ok) { t.st.passes += n; const g = n * ok; t.st.passOk += g; if (s) t.pas[s.pid] = (t.pas[s.pid] || 0) + g; }
function tackle(D, s, hard = 0.03) { if (!s) return; if (chance(0.3)) { D.st.tackles++; D.tk[s.pid] = (D.tk[s.pid] || 0) + 1; } rate(D, s.pid, hard); }

function possession(m) {
  const b = m.ball || { side: 0, kind: 'mid' };
  const A = m.teams[b.side], D = m.teams[1 - b.side], a = A.units, d = D.units, ta = A.tc, td = D.tc, S = K.scale;
  if (!onPitch(A).length || !onPitch(D).length) return;
  const mv = { lane: 1, from: b.kind, by: b.by, via: null, bonus: 0 };
  // The better side in midfield keeps the ball longer.
  const hold = clamp(Math.exp((a.mid[1] - d.midD[1] + a.build - d.press) / 80), 0.6, 1.7);
  const pace = (1 - 0.12 * (ta.tempo - 1) + (ta.style === 'possession' ? 0.25 : ta.style === 'direct' ? -0.17 : ta.style === 'bus' ? -0.15 : 0)) * hold;
  const secs = n => { A.st.poss += n * pace; };
  const loseTo = (kind, by) => give(m, D.side, kind, by);
  secs(START[b.kind] || 5);
  let kind = b.kind;

  // 1. Out from the back: short passes past the press, or a long ball over it.
  if (kind === 'deep') {
    if (gkLaunch(m, A, D)) return;
    const pr = Math.max(-1, td.pr);
    // A goalkeeper who kicks and throws better than they press finds men already facing forward.
    mv.bonus += clamp(versus('kickout', a.kic, d.pressQ) / 60, -0.4, 0.4);
    let pl = ta.build === 'long' ? 0.62 : ta.build === 'short' ? 0.07 : 0.24;
    if (ta.style === 'direct') pl += 0.25; else if (ta.style === 'possession') pl *= 0.6; else if (ta.style === 'bus') pl += 0.15;
    if (ta.build !== 'short') pl += 0.07 * Math.max(0, pr);
    if (chance(clamp(pl, 0.03, 0.85))) {
      const kicker = man(A, 'build', -1);
      touch(A, kicker, 2, 0.5);
      // In the air against the centre-backs, or over the top for the quick men.
      const fit = (A.rx.target ? 5 : 0) + (ta.style === 'direct' ? 12 : 0) + 18 * A.rx.long;
      const over = !A.rx.target && a.fpac - d.bpac > -4 && chance(0.45);
      const edge = over ? (a.fpac - d.bpac) * 0.6 + 6 * (td.line - 1) + 1.3 * versus('longkick', a.kic, d.lineQ) : a.airA - d.airD + 1.3 * versus('longkick', a.kic, d.lineQ);
      if (chance(sig(K.long + (edge + fit) / S))) {
        const t = A.rx.target && A.on.find(s => s.pid === A.rx.target);
        mv.via = t || null; mv.start = kicker; mv.longball = true; mv.over = over;
        if (t) rate(A, t.pid, 0.03);
        return final(m, A, D, mv, over ? 'over' : 'knock');
      }
      const w = man(D, 'def', 1);
      tackle(D, w, 0.02);
      return loseTo(chance(0.4) ? 'mid' : 'deep', w);
    }
    const s = man(A, 'build', -1);
    const p = sig(K.build - 0.42 * pr + (a.build - d.press) / S * (1 + 2.6 * Math.max(-0.3, pr)) + (ta.build === 'short' ? 0.1 : 0) - 0.05 * (ta.tempo - 1));
    touch(A, s, 3.4 * pace, 0.8 + 0.18 * p);
    secs(5);
    if (!chance(p)) {
      const w = man(D, 'press', -1);
      rate(A, s.pid, -0.05); tackle(D, w, 0.05);
      // Won near their goal, or pushed back into midfield.
      if (chance(clamp(0.32 + 0.24 * pr + (d.press - a.build) / 150 + (ta.build === 'short' ? 0.08 : 0), 0.04, 0.7))) { D.st.high++; return loseTo('high', w); }
      return loseTo('mid', w);
    }
    // Playing through a press leaves its players behind the ball.
    if (pr > 0) mv.bonus += 0.06 * pr;
    else mv.bonus -= 0.13 * pr;
  }

  // 2. Through midfield.
  if (kind === 'deep' || kind === 'mid') {
    const wd = 0.95 + 0.28 * (ta.width - 1);
    const l = mv.lane = lanePick(A, D, a.mid, d.midD, wd, 14);
    const s = man(A, 'mid', l);
    mv.start = mv.start || s;
    const p = sig(K.mid + (a.mid[l] - d.midD[2 - l]) / S + mv.bonus * 0.5 + (ta.style === 'direct' ? 0.06 : 0) - 0.07 * Math.max(0, td.pr));
    touch(A, s, 3.6 * pace, 0.74 + 0.2 * p);
    secs(7);
    if (!chance(p)) {
      // Patient sides turn back and start again rather than force it.
      if (chance(clamp(ta.style === 'possession' ? 0.24 + (a.build - d.press) / 160 : (ta.tempo === 0 ? 0.08 : 0.05) + (a.mid[l] - d.midD[2 - l]) / 200, 0, 0.45))) { touch(A, s, 4, 0.93); secs(9); return give(m, A.side, 'mid', null); }
      const w = man(D, 'midD', 2 - l);
      rate(A, s.pid, -0.03); tackle(D, w, 0.035);
      return turnover(m, A, D, w, 1);
    }
    rate(A, s.pid, 0.025);
    mv.mid = s;
  }
  if (kind === 'counter') { A.st.counters++; mv.lane = lanePick(A, D, a.att, d.def, 0.8, 9); }
  if (kind === 'high') mv.lane = chance(0.5) ? 1 : chance(0.5) ? 0 : 2;
  final(m, A, D, mv, kind);
}

// Attacks go where the going is good: the lanes where they are stronger than the men facing them.
function lanePick(A, D, x, y, wide, k) {
  const e = [0, 1, 2].map(l => (l === 1 ? 1.15 : wide) * Math.exp((x[l] - y[2 - l]) / k));
  let r = rand() * (e[0] + e[1] + e[2]);
  return (r -= e[0]) <= 0 ? 0 : (r -= e[1]) <= 0 ? 1 : 2;
}

// Losing the ball: the more men a side has forward, and the quicker the other side is, the worse it can get.
function turnover(m, A, D, by, k) {
  const ta = A.tc, td = D.tc;
  let p = K.counter * (1 + 0.55 * ta.com + 0.22 * (ta.line - 1)) + (td.style === 'counter' ? 0.036 : td.style === 'possession' ? -0.02 : 0)
    + (D.units.fpac - A.units.bpac) / (td.style === 'counter' ? 330 : 750);
  if (ta.lose === 'counterpress') p *= 1 - clamp(0.1 + (A.units.press - D.units.mid[1]) / 90 + 0.12, 0, 0.45);
  if (td.style === 'bus') p *= 0.7;
  // A better side snuffs most breaks out; a weaker one is torn open.
  p *= clamp(Math.exp((D.units.att[1] + D.units.mid[1] - A.units.def[1] - A.units.midD[1]) / (td.style === 'counter' ? 75 : 42)), 0.45, 1.9);
  if (chance(clamp(p * k, 0.012, 0.5))) return give(m, D.side, 'counter', by);
  give(m, D.side, chance(0.5) ? 'mid' : 'deep', by);
}

// 3. The final third.
function final(m, A, D, mv, kind) {
  const a = A.units, d = D.units, ta = A.tc, td = D.tc, S = K.scale;
  const gone = kind === 'counter', knock = kind === 'knock', over = kind === 'over';
  A.st.poss += 5 * clamp(Math.exp((a.mid[1] - d.midD[1]) / 50), 0.7, 1.5);
  const l = mv.lane = (kind === 'deep' || kind === 'mid') ? lanePick(A, D, a.att, d.def, (0.9 + 0.3 * (ta.width - 1)) * (mv.lane === 1 ? 0.85 : 1), 8.5) : knock || over ? 1 : mv.lane;
  const type = attackType(m, A, D, l, kind);
  const ahead = type === 'through' || over;
  // Offside: runs in behind against a line that steps up.
  if (ahead || type === 'cross') {
    // The line's timing against the runners'.
    const timing = versus('timing', d.lineQ, a.run);
    let po = K.offside * (ahead ? 2.1 : 0.55) * (1 + 0.28 * (td.line - 1)) * clamp(Math.exp(timing / 40), 0.5, 2);
    if (td.trap === 'on') po *= clamp(1.85 + versus('trap', d.trap, a.run) / 26, 1.1, 2.9);
    if (chance(po)) {
      const r = pickShooter(m, A, D, type, null, l, over);
      A.st.offside++;
      if (m.detail) ev(m, 'offside', A.side, C.offside(m, A, r.pid, td.trap === 'on'), false);
      return give(m, D.side, 'deep');
    }
    // The trap beaten: clean through on goal.
    if (ahead && td.trap === 'on' && chance(clamp(0.045 - versus('trap', d.trap, a.run) / 190 + (a.fpac - d.bpac) / 400, 0.008, 0.3))) {
      const r = pickShooter(m, A, D, type, null, l, true), c = pickCreator(m, A, D, 'through', l, r);
      mv.sprung = true;
      return attackShot(m, A, D, r, c, 'through', man(D, 'def', 1), 1.6, mv);
    }
  }
  const edge = a.att[l] - d.def[2 - l];
  let x = K.final + edge / S * 1.25 + mv.bonus * 0.7 + 0.06 * (ta.line - 1) + (A.edge || 0);
  // Space: a side caught upfield, a high line, a ball won near goal.
  if (gone) x += 0.62 + 0.24 * td.com + 0.1 * (td.line - 1) + (a.fpac - d.bpac) / 150;
  else if (kind === 'high') x += 0.86 + 0.1 * td.com;
  else { x += 0.05 * td.com + 0.045 * (ta.tempo - 1); if (ahead) x += 0.13 * (td.line - 1) + (a.fpac - d.bpac) / 340 + 0.1 * (td.line - 1) * (a.fpac - d.bpac) / 25; }
  if (knock) x += 0.18 + (td.style === 'press' || td.style === 'possession' ? 0.14 : 0);
  if (td.style === 'bus' && !gone) x -= 0.1;
  // Against ten men there is always someone free.
  x += 0.16 * (d.n < 11 ? 11 - d.n : 0);
  const def = man(D, 'def', 2 - l);
  const cre = knock && mv.via ? mv.via : pickCreator(m, A, D, type, l, null);
  touch(A, cre, 2.6, 0.62 + 0.2 * sig(x + 1));
  if (!cre || !def) return give(m, D.side, 'deep');
  // The goalkeeper comes for a cross: his command of the area against the delivery and the men attacking it.
  if (type === 'cross' && claims(m, A, D, 0.13, l, cre)) return;
  // One against one: can he go past this defender?
  if (type === 'dribble') x += clamp(duel(m, 'dribble', cre, def) / 34, -0.7, 0.7);
  A.lane[l][0]++;
  if (!chance(sig(x))) {
    rate(A, cre.pid, -0.025); tackle(D, def, 0.045);
    // A low cross turned into his own net.
    if ((type === 'cross' || type === 'cutback') && chance(0.0014 * ownRisk(m, 'panic', cre, def, D))) return ownGoal(m, A, D, def, cre, 'cross', mv);
    if (chance(K.corner * (type === 'cross' || type === 'dribble' ? 1.25 : 0.85) * clamp(Math.exp(edge / 60), 0.6, 1.6))) return setPiece(m, A, D, 'corner');
    if (m.detail && type === 'cross' && chance(0.1)) ev(m, 'move', A.side, C.poorCross(m, cre.pid, def.pid), false);
    else if (m.detail && chance(0.1)) ev(m, 'move', A.side, C.breakdown(m, A, D, def.pid, LANE[l]), false);
    return turnover(m, A, D, def, 1.15);
  }
  A.lane[l][1]++;
  rate(A, cre.pid, 0.06); rate(D, def.pid, -0.05);
  // A side that keeps coming forward: the commentary notices the pressure.
  if (m.pr.side === A.side) m.pr.n++; else m.pr = { side: A.side, n: 1 };
  if (m.pr.n === 5 && m.detail) ev(m, 'pressure', A.side, C.pressure(m, A), false);
  if (gone) mv.counter = true;
  if (kind === 'high') mv.high = true;
  const solo = type === 'dribble' || type === 'long';
  const shooter = solo ? (type === 'long' ? pickShooter(m, A, D, 'long', null, l, false) : cre) : pickShooter(m, A, D, type, cre, l, over);
  // Penalties come from runs into the box.
  if ((type === 'dribble' || type === 'through') && chance(clamp(0.037 * Math.exp(duel(m, 'challenge', shooter, def) / 35), 0.012, 0.11))) return penalty(m, A, D, shooter, def);
  if ((type === 'dribble' || type === 'through') && m.detail && chance(0.02)) ev(m, 'appeal', A.side, C.appeal(m, A, shooter.pid, D), false);
  let mul = (d.n < 11 ? 1 + 0.07 * (11 - d.n) : 1) * (gone ? 1.18 : kind === 'high' ? 1.2 : over ? 0.82 : 1);
  if (type === 'through') mul *= 1 + 0.16 * (td.line - 1) * clamp((a.fpac - d.bpac + 12) / 25, -0.6, 1.4);
  // A long shot or a dribble was often set up by the man who had it before.
  const c = solo ? (mv.mid && mv.mid !== shooter && chance(0.62) ? mv.mid : null) : cre;
  attackShot(m, A, D, shooter, c, knock ? 'knock' : type, def, mul, mv);
}

function attackShot(m, A, D, shooter, creator, type, def, mul, mv) {
  if (!shooter) return give(m, D.side, 'deep');
  if (type === 'cross' && chance(0.62)) type = 'header';
  shot(m, A, D, shooter, creator && creator !== shooter ? creator : null, type, def, mul, mv);
}

// The ball in the goalkeeper's hands: with a good kick he can start a break before the other side is back.
function release(m, t, g) {
  const o = m.teams[1 - t.side], st = t.tc.style;
  const p = 0.12 * Math.exp(versus('release', t.units.kic, o.units.backQ) / 11) * (st === 'counter' || st === 'direct' ? 1.15 : st === 'possession' || st === 'bus' ? 0.6 : 1) * (1 + 0.25 * o.tc.com);
  give(m, t.side, g && chance(clamp(p, 0.01, 0.45)) ? 'counter' : 'deep', g);
}

// Does the goalkeeper come and claim it?
function claims(m, A, D, p, l, by) {
  const g = D.on.find(s => s.pid && s.role === 'GK');
  if (!g || !chance(clamp(p * Math.exp(versus('claim', D.units.aer, 0.5 * brings(m, by, DQ.corner[0]) + 0.5 * A.units.airRaw) / 13), 0.02, 0.45))) return false;
  rate(D, g.pid, 0.05);
  if (m.detail && chance(l === null ? 0.75 : 0.4)) ev(m, 'claim', D.side, C.claimed(m, D, g.pid, l === null ? 'corner' : 'cross'), false);
  release(m, D, g);
  return true;
}

// How each style likes to attack.
const STYLE_TYPES = {
  possession: { through: 1.15, dribble: 1.05, long: 0.65, cross: 0.85, cutback: 1.3 },
  counter: { through: 1.3, dribble: 1.1, cross: 0.85 },
  direct: { cross: 1.25, through: 0.85, dribble: 0.85, cutback: 0.8 },
  press: { through: 1.1, cutback: 1.1 },
  bus: { long: 1.3, through: 0.9 },
};
function attackType(m, A, D, l, kind) {
  if (kind === 'knock') return 'knock';
  if (kind === 'over') return 'through';
  const SM = STYLE_TYPES[A.tc.style] || {}, rx = A.rx, td = D.tc, open = kind === 'counter' || kind === 'high';
  const deep = td.style === 'bus' ? 1.5 : td.line === 0 ? 1.2 : 1;
  const list = l === 1
    ? [['through', 1.05 * (1 + rx.through) * (1 + 0.2 * (td.line - 1)) * (open ? 1.7 : 1) * (SM.through || 1)], ['dribble', 0.45 * (SM.dribble || 1)], ['long', 0.95 * deep * (open ? 0.5 : 1) * (SM.long || 1)], ['cross', 0.12]]
    : [['cross', 1.25 * (1 + rx.cross) * deep * (open ? 0.7 : 1) * (SM.cross || 1)], ['cutback', 0.5 * (SM.cutback || 1)], ['dribble', 0.5 * (SM.dribble || 1)], ['through', 0.22 * (open ? 2 : 1) * (SM.through || 1)], ['long', 0.22 * deep * (SM.long || 1)]];
  return weightedPick(list, x => x[1])[0];
}
function pickCreator(m, A, D, type, l, not) {
  return weightedPick(onPitch(A).filter(s => s.role !== 'GK' && s !== not && s.w), s => {
    const a = P(m, s.pid).a;
    const k = type === 'cross' || type === 'cutback' ? a.cro : type === 'dribble' ? a.dri * 0.7 + a.pac * 0.3 : a.pas * 0.6 + a.vis * 0.4;
    const roleW = type === 'cross' || type === 'cutback' ? (WIDE.has(s.role) ? 1.5 : 0.25) : type === 'dribble' ? s.w[2] + 0.05 : s.w[1] * 0.7 + s.w[2] * 0.6;
    const cre = (ROLES[s.rk] || {}).cre;
    return roleW * (s.L[l] + 0.06) * Math.pow(k * s.tf / 50, 2) * markF(D, s.pid) * (cre && cre[type] ? cre[type] : 1);
  });
}
const SHOOT_W = { ST: 2.2, AM: 1.5, RW: 1.5, LW: 1.5, RM: 0.8, LM: 0.8, CM: 0.7, DM: 0.35, RB: 0.25, LB: 0.25, RWB: 0.4, LWB: 0.4, CB: 0.12, GK: 0 };
const HEAD_W = { ST: 3, AM: 0.8, RW: 0.7, LW: 0.7, RM: 0.5, LM: 0.5, CM: 0.6, DM: 0.4, RB: 0.2, LB: 0.2, RWB: 0.3, LWB: 0.3, CB: 0.5, GK: 0 };
function pickShooter(m, A, D, type, not, l, quick) {
  const out = onPitch(A).filter(s => s.role !== 'GK' && s !== not);
  if (!out.length) return not;
  return weightedPick(out, s => {
    const a = P(m, s.pid).a, R = ROLES[s.rk] || {};
    if (type === 'long') return ((s.w ? s.w[1] : 0) + 0.3) * Math.pow(a.fin / 50, 2) * markF(D, s.pid);
    const pace = quick || type === 'through' ? Math.pow(a.pac * s.lf / 55, quick ? 1.5 : 0.6) : 1;
    const v = type === 'cross' ? HEAD_W[s.role] * Math.pow((a.hea * 0.6 + a.pos * 0.2 + a.fin * 0.2) / 50, 1.3) * (R.head || 1) : SHOOT_W[s.role] * Math.pow((a.fin * 0.7 + a.pos * 0.3) / 50, 1.3) * (R.sho || 1);
    return v * markF(D, s.pid) * pace;
  });
}

function endPeriod(m) {
  const [A, B] = m.teams;
  if (m.period === 1) {
    m.phase = 'halftime';
    ev(m, 'ht', null, C.halftime(m), true, { sound: 'whistle2' });
    return;
  }
  if (m.period === 2) {
    m.score90 = m.score.slice();
    if (m.knockout && level(m) && m.knockout.noET) {
      // Some cups go straight to penalties after ninety minutes.
      m.phase = 'pens';
      m.pens = { score: [0, 0], taken: [0, 0], order: [shootoutOrder(m, A), shootoutOrder(m, B)], next: 0, done: false };
      ev(m, 'ft90', null, C.straightToPens(m), true, { sound: 'whistle3' });
      return;
    }
    if (m.knockout && level(m)) {
      m.phase = 'et-break';
      ev(m, 'ft90', null, C.endNinety(m), true, { sound: 'whistle2' });
      // One extra substitution and window in extra time.
      m.teams.forEach(t => { t.subsLeft++; t.windowsLeft++; });
      return;
    }
    return finish(m);
  }
  if (m.period === 3) { m.phase = 'et-break'; ev(m, 'etht', null, C.etHalf(m), true, { sound: 'whistle2' }); return; }
  if (m.period === 4) {
    if (level(m)) {
      m.phase = 'pens';
      m.pens = { score: [0, 0], taken: [0, 0], order: [shootoutOrder(m, A), shootoutOrder(m, B)], next: 0, done: false };
      ev(m, 'aet', null, C.toPens(m), true, { sound: 'whistle2' });
      return;
    }
    return finish(m);
  }
}

function startNextPeriod(m) {
  m.period++;
  m.pmin = 0;
  m.phase = 'play';
  m.dirty = true;
  // Half-time rest.
  for (const t of m.teams) for (const id in t.energy) t.energy[id] = Math.min(100, t.energy[id] + (m.period === 2 ? 5 : 2));
  ev(m, 'ko2', null, C.restart(m), true, { sound: 'whistle' });
}

function level(m) {
  const agg = m.knockout.agg;
  return m.score[0] + agg[0] === m.score[1] + agg[1];
}

function learnFromMatch(m) {
  for (const t of m.teams) {
    const end = m.period >= 3 ? 120 : 90, mins = {};
    for (const id in t.minOn) mins[id] = Math.max(1, (t.minOff[id] ?? end) - t.minOn[id]);
    noteMatchFam(m.world, m.world.clubs[t.club], t.formation, t.tactics.style || 'balanced', mins, t.tactics.trap === 'on');
  }
}

function finish(m) {
  m.over = true;
  learnFromMatch(m);
  m.phase = 'full';
  if (!m.score90) m.score90 = m.score.slice();
  const [A, B] = m.teams;
  const res = m.score[0] - m.score[1];
  for (const t of m.teams) {
    const r = t.side === 0 ? res : -res;
    for (const id in t.rating) if (played(t, +id)) t.rating[id] = clamp(t.rating[id] + (r > 0 ? 0.3 : r < 0 ? -0.3 : 0), 3, 10);
  }
  const tot = A.st.poss + B.st.poss;
  A.st.possPct = Math.round(100 * A.st.poss / tot); B.st.possPct = 100 - A.st.possPct;
  ev(m, 'ft', null, C.fulltime(m), true, { sound: 'whistle3' });
}

export function played(t, id) {
  return t.on.some(s => s.pid === id) || t.off.includes(id);
}

// ---------- Events ----------

function rate(t, id, d) { if (id && t.rating[id] !== undefined) t.rating[id] = clamp(t.rating[id] + d, 3, 10); }

function foul(m, D, A) {
  // A booked man thinks twice: he goes in less, and more carefully.
  const care = id => (D.yellow.has(id) ? 0.55 : 1);
  const fouler = weightedPick(onPitch(D), s => (s.role === 'GK' ? 0.04 : 1) * (1.45 - P(m, s.pid).a.tac / 110) * (UNIT_W[s.role][0] + 0.35) * (1 + spent(D.energy[s.pid])) * care(s.pid));
  const victim = weightedPick(onPitch(A), s => (s.role === 'GK' ? 0.02 : 1) * (0.4 + P(m, s.pid).a.dri / 100) * ({ hard: 2.5, tight: 1.3 }[D.opp[s.pid]] || 1));
  if (!fouler || !victim) return;
  // Is the challenge mistimed? The man on the ball against the man going in.
  const late = duel(m, 'challenge', victim, fouler);
  if (!chance(clamp(0.75 * Math.exp(late / 45), 0.3, 1))) return;
  D.st.fouls++;
  rate(D, fouler.pid, -0.04);
  const sh = D.shout && D.shout.until > clockMinute(m) ? D.shout.kind : null;
  const cardF = (sh === 'calm' ? 0.6 : sh === 'demand' ? 1.2 : 1) * (D.discF || 1);
  const temper = cardFactor(P(m, fouler.pid)) * (D.opp[victim.pid] === 'hard' ? 1.35 : 1) * ((ROLES[fouler.rk] || {}).cards || 1);
  const booked = D.yellow.has(fouler.pid);
  const red = chance(K.red * cardF * temper);
  const yellow = !red && chance(K.yellow * cardF * temper * (1 + 0.1 * D.tc.pr) * (booked ? 0.27 : 1) * (clockMinute(m) < 20 ? 0.7 : 1.08) * clamp(Math.exp(late / 60), 0.6, 1.6));
  const dangerous = chance(0.1);
  const fid = fouler.pid, vid = victim.pid;
  if (red || (yellow && booked)) {
    const second = !red;
    D.st.red++; if (second) { D.st.yel++; D.secondYellow.add(fid); }
    D.banLen[fid] = second ? 1 : 3; // serious foul play: three matches
    rate(D, fid, -1.5);
    sendOff(m, D, fid);
    ev(m, 'red', D.side, second ? C.secondYellow(m, D, fid, A, vid) : C.red(m, D, fid, A, vid), true, { sound: second ? 'card' : 'boo' });
    afterRed(m, D);
  } else if (yellow) {
    D.yellow.add(fid); D.st.yel++;
    rate(D, fid, -0.25);
    ev(m, 'yellow', D.side, C.yellow(m, D, fid, A, vid), true, { sound: 'card' });
  } else if (m.detail && (dangerous || chance(0.15))) {
    ev(m, 'foul', D.side, C.foul(m, D, fid, A, vid, dangerous), false);
  }
  give(m, A.side, 'mid', victim);
  if (dangerous && !m.over) setPiece(m, A, D, 'freekick');
}

// A sending-off: our manager is asked for changes, a computer one reshuffles.
function afterRed(m, t) {
  if (t.side === m.user) { m.attention = { reason: 'red' }; return; }
  t.redPlan = true;
}

function sendOff(m, t, id) {
  t.sentOff.add(id);
  const s = t.on.find(x => x.pid === id);
  if (s) { s.pid = null; t.off.push(id); t.minOff[id] = clockMinute(m); }
  // A sent-off goalkeeper is replaced in goal by an outfield player.
  if (s && s.role === 'GK') {
    const out = onPitch(t).filter(x => x.role !== 'GK');
    const keeper = out.sort((a, b) => P(m, b.pid).a.han - P(m, a.pid).a.han)[0];
    if (keeper) { const r = keeper.role; keeper.role = 'GK'; s.role = r; }
  }
  m.dirty = true;
}

function injury(m, t, s) {
  t.injured.add(s.pid);
  t.energy[s.pid] = Math.min(t.energy[s.pid], 40);
  m.dirty = true;
  ev(m, 'injury', t.side, C.injury(m, t, s.pid), true, { sound: 'whistle', pid: s.pid });
  if (t.side === m.user) m.attention = { reason: 'injury', pid: s.pid };
  else aiInjury(m, t, s);
}


function penalty(m, A, D, shooter, def) {
  D.st.fouls++;
  const dogso = chance(0.03);
  const yellow = !dogso && chance(D.yellow.has(def.pid) ? 0.1 : 0.35);
  ev(m, 'penwon', A.side, C.penaltyAwarded(m, A, shooter.pid, D, def.pid), true, { sound: 'whistle' });
  const did = def.pid;
  if (dogso) {
    D.st.red++; D.banLen[did] = 1; sendOff(m, D, did);
    ev(m, 'red', D.side, C.dogso(m, D, did), true, { sound: 'card' });
    afterRed(m, D);
  }
  if (yellow) {
    if (D.yellow.has(did)) { D.st.red++; D.st.yel++; D.secondYellow.add(did); D.banLen[did] = 1; sendOff(m, D, did); ev(m, 'red', D.side, C.secondYellow(m, D, did, A, shooter.pid), true, { sound: 'card' }); afterRed(m, D); }
    else { D.yellow.add(did); D.st.yel++; ev(m, 'yellow', D.side, C.yellowPen(m, D, did), true, { sound: 'card' }); }
  }
  rate(D, did, -0.4);
  shot(m, A, D, spTaker(m, A, 'pen', a => a.fin + a.cmp), null, 'pen', def, 1, {});
}

// A chosen set-piece taker if he is on the pitch, otherwise the best man for it.
function spTaker(m, t, key, score) {
  const set = t.sp && t.sp[key];
  const out = onPitch(t).filter(s => s.role !== 'GK');
  const s = set && out.find(x => x.pid === set);
  if (s) return s;
  return out.slice().sort((a, b) => score(P(m, b.pid).a) - score(P(m, a.pid).a))[0];
}

// Corner routines: where the ball is aimed, who it is aimed at, and how the other side defends it.
const ROUTINE = {
  mixed: { win: 0.33, air: a => a.hea * 0.6 + a.str * 0.4, w: { CB: 1.6, ST: 2 }, other: 0.5, xg: 1 },
  near: { win: 0.345, air: a => a.hea * 0.35 + a.pac * 0.35 + a.pos * 0.3, w: { ST: 2, AM: 1.2, RW: 1.2, LW: 1.2, CB: 0.9 }, other: 0.6, xg: 1.04 },
  far: { win: 0.3, air: a => a.hea * 0.7 + a.str * 0.3, w: { CB: 2.4, ST: 1.6 }, other: 0.4, xg: 0.98 },
};
// Free-kick routines. shoot: the share of free kicks in range that are struck at goal; short: the share of the
// rest that are worked short (like a short corner); xg: shots from a free kick picked only when it suits the taker
// are a little better, forcing them a little worse.
const FK_ROUTINE = {
  mixed: { shoot: 0.3, short: 0, xg: 1 },
  shoot: { shoot: 0.55, short: 0, xg: 0.9 },
  cross: { shoot: 0.1, short: 0, xg: 1.1 },
  short: { shoot: 0.2, short: 0.6, xg: 1 },
};
export const FK_ROUTINES = { mixed: 'Mixed', shoot: 'Shoot when in range', cross: 'Cross into the box', short: 'Work it short' };
const MARKING = {
  mixed: { air: a => a.hea * 0.6 + a.str * 0.4, vs: {} },
  // vs: how well each marking system copes with each routine (above 1 is better).
  zonal: { air: a => a.hea * 0.65 + a.str * 0.25 + a.pos * 0.1, vs: { near: 0.9, far: 1.12, short: 0.95, edge: 0.94 } },
  man: { air: a => a.hea * 0.45 + a.mar * 0.35 + a.str * 0.2, vs: { near: 1.06, far: 0.94, short: 1.15, edge: 1.15 } },
};


// The trailing side's goalkeeper goes up at the very end, one or two goals down, for a corner or a dangerous free kick.
function keeperUp(m, A) {
  const d = lead(m, A.side);
  if (d > -1 || d < -2 || A.tactics.gkup === 'stay') return null;
  if (!((m.period === 2 && m.pmin > 45) || (m.period === 4 && m.pmin >= 15))) return null;
  // In a two-legged tie it only makes sense when the tie, and the match, is ending.
  const g = A.on.find(s => s.pid && s.role === 'GK');
  return g || null;
}

function setPiece(m, A, D, kind) {
  if (kind === 'corner') A.st.corners++;
  const out = onPitch(A).filter(s => s.role !== 'GK');
  if (!out.length) return give(m, D.side, 'deep');
  const gkUp = keeperUp(m, A);
  // Free kicks in range: shoot, cross, or work it short (the routine, or a mix by default).
  const fr = kind === 'freekick' ? (A.sp.fr || 'mixed') : null;
  const FR = FK_ROUTINE[fr] || FK_ROUTINE.mixed;
  if (kind === 'freekick' && !gkUp && chance(FR.shoot)) {
    const taker = spTaker(m, A, 'fk', a => a.fin + a.cro);
    if (m.detail) ev(m, 'fk', A.side, C.freekickLineUp(m, A, taker.pid), false);
    return shot(m, A, D, taker, null, 'freekick', null, FR.xg * (A.spF || 1), {});
  }
  const taker = spTaker(m, A, 'cr', a => a.cro);
  let rt = kind === 'corner' ? (A.sp.rt || 'mixed') : chance(FR.short) ? 'short' : 'mixed';
  if (gkUp && (rt === 'short' || rt === 'edge')) rt = 'mixed';
  const mk = MARKING[D.sp.def] || MARKING.mixed;
  const vs = mk.vs[rt] || 1;
  const others = out.filter(s => s.pid !== taker.pid);
  const mv = { set: true, start: taker };
  // Cleared: usually that is that, but with men upfield it can turn into a break, and with the keeper up, worse.
  const cleared = () => {
    const c = weightedPick(onPitch(D), s => P(m, s.pid).a.hea * (UNIT_W[s.role][0] + 0.15));
    tackle(D, c, 0.04);
    if (gkUp && chance(0.13)) return openNet(m, A, D, c, gkUp);
    if (m.detail && (gkUp || chance(0.28))) ev(m, 'clear', D.side, C.cleared(m, D, c.pid), false);
    if (chance(clamp(0.045 * (1 + 0.35 * A.tc.com) + (D.tc.style === 'counter' ? 0.035 : 0) + (D.units.fpac - A.units.bpac) / 700, 0.01, 0.15))) return give(m, D.side, 'counter', c);
    // The second ball: sometimes it comes straight back.
    give(m, chance(sig(-0.85 + (A.units.mid[1] - D.units.midD[1]) / 30)) ? A.side : D.side, 'mid', c);
  };
  if (rt === 'short' || rt === 'edge') {
    if (m.detail) ev(m, kind === 'corner' ? 'corner' : 'fk', A.side, kind !== 'corner' ? C.freekickShort(m, A, taker.pid) : rt === 'short' ? C.cornerShort(m, A, taker.pid) : C.cornerEdge(m, A, taker.pid), false);
    const near = man(D, 'def', 1), beat = duel(m, rt === 'short' ? 'pass' : 'corner', taker, near);
    if (!chance((rt === 'short' ? 0.37 : 0.47) * 1.08 * clamp(Math.exp(beat / 45), 0.55, 1.6) * (A.spF || 1) / vs) || !others.length) return cleared();
    const shooter = rt === 'short'
      ? weightedPick(others, s => (SHOOT_W[s.role] + 0.3) * Math.pow(P(m, s.pid).a.fin / 50, 1.5))
      : weightedPick(others, s => ({ CM: 1.6, AM: 1.8, DM: 1, RM: 1, LM: 1 }[s.role] || 0.4) * Math.pow((P(m, s.pid).a.fin * 0.6 + P(m, s.pid).a.cmp * 0.4) / 50, 2));
    return shot(m, A, D, shooter, taker, rt === 'short' ? 'shortc' : 'edge', man(D, 'def', 1), 1, mv);
  }
  const R = ROUTINE[rt] || ROUTINE.mixed;
  if (m.detail) {
    if (gkUp) ev(m, 'gkup', A.side, C.keeperUp(m, A, gkUp.pid, kind, taker.pid), true, { sound: 'ooh' });
    else ev(m, kind === 'corner' ? 'corner' : 'fk', A.side, kind === 'corner' ? C.corner(m, A, taker.pid, rt) : C.freekickCross(m, A, taker.pid), false);
  }
  if (claims(m, A, D, 0.13, null, taker)) return;
  // Aerial battle: our best six in the air for this routine against their six for their marking, their keeper coming
  // for it, and the quality of the delivery.
  const best6 = (t, f) => { const v = onPitch(t).filter(x => x.role !== 'GK').map(x => f(P(m, x.pid).a) * (x.tf || 1)).sort((a, b) => b - a).slice(0, 6); return v.reduce((a, b) => a + b, 0) / Math.max(1, v.length); };
  const air = eng(best6(A, R.air)) + versus('corner', brings(m, taker, DQ.corner[0]), D.units.mark) * 0.55 + (gkUp ? 2.5 : 0);
  const dair = eng(best6(D, mk.air)) - 2.6 * (11 - D.units.n);
  if (!chance(clamp(R.win * 1.06 * Math.exp((air - dair) / 34) * (A.spF || 1) / vs, 0.08, 0.7))) {
    // A scramble can end with a defender putting it in his own net.
    const od = man(D, 'def', 1);
    if (chance(0.0011 * ownRisk(m, 'panic', taker, od, D))) return ownGoal(m, A, D, od, taker, 'corner', mv);
    return cleared();
  }
  const fw = s => (R.w[s.role] || R.other) * Math.pow(R.air(P(m, s.pid).a) / 50, 2) * markF(D, s.pid);
  let header = weightedPick(others, fw), gk = false;
  if (gkUp) {
    // He is one more target, judged on his heading, strength and command of the box.
    const a = P(m, gkUp.pid).a, v = 4.2 * Math.pow((0.35 * (a.hea ?? 30) + 0.35 * (a.str ?? 50) + 0.3 * a.aer) / 50, 2);
    if (chance(v / (v + others.reduce((x, s) => x + fw(s), 0)))) { header = gkUp; gk = true; }
  }
  if (!header) return cleared();
  mv.gk = gk; mv.gkUp = !!gkUp;
  shot(m, A, D, header, taker, 'corner', man(D, 'def', 1), R.xg, mv);
}

// The keeper is upfield and the ball is cleared: a run at an empty net.
function openNet(m, A, D, by, gk) {
  const r = pickShooter(m, D, A, 'through', null, 1, true);
  if (!r) return give(m, D.side, 'mid');
  shot(m, D, A, r, by !== r ? by : null, 'empty', null, 1, { gkUp: gk.pid, start: by });
}

// A long clearance from the goalkeeper that puts a forward through (rare).
function gkLaunch(m, A, D) {
  const g = A.on.find(s => s.pid && s.role === 'GK');
  if (!g) return false;
  const a = A.units, d = D.units;
  let p = 0.00017 * 1.7 * Math.exp(versus('longkick', a.kic, d.lineQ) / 14) * (A.tc.style === 'direct' || A.tc.style === 'counter' ? 1.7 : A.tc.build === 'short' ? 0.5 : 1) * (1 + 0.5 * (D.tc.line - 1)) * Math.exp(Math.max(a.fpac - d.bpac, a.airA - d.airD) / 25);
  if (!chance(clamp(p, 0, 0.002))) return false;
  const r = A.rx.target && a.airA > d.airD ? A.on.find(s => s.pid === A.rx.target) : pickShooter(m, A, D, 'through', null, 1, true);
  if (!r) return false;
  shot(m, A, D, r, g, 'punt', man(D, 'def', 1), 1, { start: g });
  return true;
}

// Computer-run clubs keep a set-piece style of their own (worked out from the club, so nothing is saved).
export const ROUTINES = { mixed: 'Mixed', near: 'Near post', far: 'Far post', short: 'Short', edge: 'Edge of the box' };
export const MARKINGS = { mixed: 'Mixed', zonal: 'Zonal', man: 'Man-marking' };
export function aiSetPieces(club) {
  const n = Math.abs(+club.id || String(club.id).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  return { rt: ['mixed', 'mixed', 'near', 'far', 'mixed', 'short', 'far', 'edge'][n % 8], def: ['mixed', 'zonal', 'man', 'zonal', 'mixed'][Math.floor(n / 8) % 5], fr: ['mixed', 'mixed', 'shoot', 'cross', 'mixed', 'short', 'cross'][Math.floor(n / 40) % 7] };
}

// Opposition instructions: how much a marked player is kept out of the game.
const OPP_F = { tight: 0.72, close: 0.9, weak: 0.95, hard: 0.85 };
function markF(D, pid) { const k = D.opp && D.opp[pid]; return k ? OPP_F[k] : 1; }


// ---------- Shots ----------

// What each kind of chance is worth to an ordinary finisher against an ordinary defence and goalkeeper.
const BASE_XG = { cross: 0.088, through: 0.19, dribble: 0.1, long: 0.032, cutback: 0.16, corner: 0.09, freekick: 0.058, header: 0.088, pen: 0.78, shortc: 0.085, edge: 0.056, knock: 0.108, rebound: 0.23, punt: 0.24, empty: 0.62 };
const OFFSIDE_TYPES = new Set(['cross', 'header', 'through', 'cutback', 'knock', 'punt']);
const ownRisk = (m, key, a, d, D) => clamp(Math.exp(duel(m, key, a, d) / 30), 0.3, 3.5) * (1 + spent(D.energy[d.pid]));

// How a man gets free for each kind of chance: his own duel, the duel over the ball he is given, and how much that counts.
const SPACE = {
  cross: ['move', 'cross', 0.55], header: ['aerial', 'cross', 0.5], corner: ['aerial', 'corner', 0.35], through: ['run', 'pass', 0.45],
  cutback: ['move', 'cross', 0.5], dribble: ['dribble', null, 0], long: ['move', 'pass', 0.4], knock: ['move', null, 0], punt: ['run', null, 0],
  shortc: ['move', 'pass', 0.4], edge: ['move', 'corner', 0.4], rebound: ['loose', null, 0],
};
// What being closely marked, half free or clear is worth, and how often the defender gets a block in.
const SEP_XG = [0.52, 0.95, 1.5], SEP_BLOCK = [0.45, 0.25, 0.07], SEP_ON = [-0.06, 0, 0.09];

function shot(m, A, D, shooterSlot, creatorSlot, type, defSlot, mul = 1, mv = {}) {
  if (!shooterSlot) return give(m, D.side, 'deep');
  const sid = shooterSlot.pid, sp = P(m, sid), tf = shooterSlot.tf || 1, lf = shooterSlot.lf || 1;
  const isHeader = type === 'header' || type === 'corner';
  const a = sp.a;
  // First, does he get free? His pace, his dribbling, his movement or his leap against the man marking him, and the
  // ball he is given against whoever is trying to stop it.
  let sep = 1, how = null;
  if (defSlot && defSlot.pid && SPACE[type]) {
    const [own, given, share] = SPACE[type];
    const e1 = duel(m, own, shooterSlot, defSlot);
    const has = given && creatorSlot && creatorSlot.pid && creatorSlot.pid !== sid;
    const e2 = has ? (given === 'corner' ? versus('corner', brings(m, creatorSlot, DQ.corner[0]), D.units.mark) : duel(m, given, creatorSlot, mv.def2 || defSlot)) : 0;
    const e = has ? (1 - share) * e1 + share * e2 : e1;
    const free = sig(-1 + e / 26), tight = sig(-0.7 - e / 26), z = rand();
    sep = z < free ? 2 : z < free + (1 - free) * tight ? 0 : 1;
    if (sep === 2) how = has && share * e2 > (1 - share) * e1 ? 'ball' : own;
  }
  // Then the shot itself, to be set against the goalkeeper.
  const skill = isHeader ? a.hea * 0.6 * tf + a.fin * 0.2 * tf + a.str * 0.2 * lf
    : type === 'long' || type === 'freekick' ? a.fin * 0.55 * tf + a.cmp * 0.2 * tf + a.str * 0.25 * lf : (a.fin * 0.7 + a.cmp * 0.3) * tf;
  const gkSlot = D.on.find(s => s.pid && s.role === 'GK');
  // The chance as an expected-goals model sees it: what kind it is, how it came about, and how closely he is marked.
  const ta = A.tc, td = D.tc;
  let xg = BASE_XG[type] * mul * (SPACE[type] ? SEP_XG[sep] : 1);
  const oi = D.opp && D.opp[sid];
  if (type !== 'pen' && type !== 'empty') {
    xg *= 1 - 0.025 * (ta.tempo - 1);
    if (td.style === 'bus' && !mv.counter) xg *= 0.87;
    if (oi === 'close') xg *= 0.88; else if (oi === 'weak' && sp.foot !== 'B' && !isHeader) xg *= 0.88; else if (oi === 'tight') xg *= 0.95;
    const drx = D.rx || {};
    if (drx.sweeper) { if (type === 'through') xg *= 0.88; else if (type === 'long') xg *= 1.12; }
    if (drx.stopper) { if (isHeader || type === 'knock') xg *= 1 - 0.05 * drx.stopper; else if (type === 'through') xg *= 1 + 0.04 * drx.stopper; }
  }
  xg = clamp(xg, 0.01, 0.9);
  const shown = type === 'pen' ? 0.78 : xg;
  // One attack can bring two or three shots, but never more than one goal's worth of chances.
  const left = mv.left ?? 1, add = shown * left;
  mv.left = left * (1 - shown);
  if (type === 'pen') A.st.pens = (A.st.pens || 0) + 1;
  A.st.shots++; A.st.xg += add;
  A.xg[sid] = (A.xg[sid] || 0) + add;
  if (creatorSlot && creatorSlot.pid && creatorSlot.pid !== sid) A.xa[creatorSlot.pid] = (A.xa[creatorSlot.pid] || 0) + add;
  // Now the shot against the goalkeeper.
  const gk = gkSlot ? D.units.gk : 35, beatGk = eng(skill - EVEN.shot) - gk;
  if (globalThis.__D && type !== 'pen' && type !== 'empty') { const q = (globalThis.__D.shot = globalThis.__D.shot || [0, 0]); q[0]++; q[1] += beatGk; }
  let p;
  if (type === 'pen') p = clamp(0.78 + beatGk / 260, 0.62, 0.9);
  else if (type === 'empty') p = clamp(xg + versus('empty', skill, D.units.bpac) / 220, 0.4, 0.85);
  else p = clamp(xg * K.goal * Math.exp(beatGk / K.keep), 0.004, 0.88);
  const ctx = { A, D, sid, cid: creatorSlot ? creatorSlot.pid : null, did: defSlot ? defSlot.pid : null, gid: gkSlot ? gkSlot.pid : null, type, big: xg >= 0.2, crole: creatorSlot ? creatorSlot.role : null, sep, how, lane: mv.lane !== undefined && !mv.set ? LANE[mv.lane] : null, mv, again: mv.shots || 0 };
  mv.shots = (mv.shots || 0) + 1;
  const big = ctx.big;
  // The big chances from open play are described from the start of the move, as it happened.
  let pre = '';
  if (m.detail && !ctx.again && ((big || mv.counter || mv.high || mv.sprung) && ['cross', 'header', 'through', 'dribble', 'cutback', 'knock'].includes(type)) && chance(0.85)) {
    const st = mv.by || mv.start;
    ctx.starter = st && st.pid && st.pid !== sid && st.pid !== ctx.cid ? st.pid : null;
    pre = buildup(m, A, ctx) + ' ' + (ctx.did && how && chance(0.6) ? C.getsFree(m, ctx) + ' ' : '');
  }
  ctx.pre = pre;
  if (chance(p)) return goal(m, ctx);
  // About one open-play goal in 20 is ruled out for offside.
  if (OFFSIDE_TYPES.has(type) && chance(p * 0.055 * clamp(Math.exp(versus('timing', D.units.lineQ, A.units.run) / 40), 0.5, 2) / (1 - p))) {
    A.st.offside++;
    ev(m, 'offgoal', A.side, pre + C.disallowed(m, A, sid), true, { sound: 'groan' });
    return give(m, D.side, 'deep');
  }
  if (type === 'empty') { ev(m, 'miss', A.side, C.emptyMiss(m, ctx), true, { sound: 'ooh' }); rate(A, sid, -0.2); return give(m, D.side, 'deep'); }
  const r = rand();
  const bl = type === 'pen' ? 0 : type === 'freekick' ? 0.2 : SPACE[type] ? SEP_BLOCK[sep] * (isHeader ? 0.45 : type === 'long' ? 1.2 : 1) : 0.25;
  const sv = type === 'pen' ? 0.72 : clamp(0.285 + SEP_ON[sep] + beatGk / 300, 0.15, 0.5);
  if (r < bl) {
    rate(D, ctx.did, 0.1);
    // A deflection can wrong-foot everyone.
    if (ctx.did && !isHeader && chance(0.003 * ownRisk(m, 'deflect', shooterSlot, defSlot, D))) return ownGoal(m, A, D, defSlot, null, 'deflect', mv, pre);
    if (big || ctx.again || pre || !m.detail || chance(0.4)) ev(m, 'block', A.side, pre + C.blocked(m, ctx), big, { sound: big ? 'ooh' : null });
    return loose(m, A, D, ctx, 0.3, 0.17);
  }
  if (r >= bl + sv) {
    rate(A, sid, big ? -0.2 : -0.03);
    ctx.wood = chance(big ? 0.09 : type === 'long' || type === 'freekick' ? 0.06 : 0.04);
    // Not every speculative shot is described (it still counts in the match stats).
    if (big || ctx.wood || ctx.again || pre || !m.detail || chance(0.4)) ev(m, 'miss', A.side, pre + C.miss(m, ctx), big || ctx.wood, { sound: ctx.wood ? 'groan' : big ? 'ooh' : null });
    if (ctx.wood) return loose(m, A, D, ctx, 0.62, 0.05);
    return give(m, D.side, 'deep', gkSlot);
  }
  // Saved: held, pushed out for a corner, or only parried, by the power of the shot and the keeper's hands.
  A.st.on++;
  D.st.saves++;
  rate(D, ctx.gid, big ? 0.35 : 0.12);
  rate(A, sid, 0.05);
  const power = (a.str * 0.5 + a.fin * 0.5) * lf;
  const grip = versus('grip', power, D.units.han);
  const spill = clamp((type === 'pen' ? 0.45 : big ? 0.36 : isHeader ? 0.2 : 0.27) * Math.exp(grip / 16), 0.05, 0.75);
  const rr = rand();
  ctx.out = rr < spill ? 'loose' : rr < spill + 0.27 * (1 - spill) * clamp(1 + grip / 40, 0.5, 1.4) ? 'corner' : 'held';
  ctx.line = big && type !== 'pen' && ctx.did && chance(0.05);
  if (big || ctx.again || pre || type === 'pen' || ctx.out !== 'held' || !m.detail || chance(0.6)) ev(m, 'save', A.side, pre + C.save(m, ctx), big || type === 'pen', { sound: big || type === 'pen' ? 'ooh' : null });
  if (ctx.out === 'corner') return setPiece(m, A, D, 'corner');
  if (ctx.out === 'loose') return loose(m, A, D, ctx, 1, 0.12);
  release(m, D, gkSlot);
}

// A loose ball in the box: a race between the men around it. It can lead to a second shot, and now and then a third.
function loose(m, A, D, ctx, live, corner) {
  if (chance(corner)) return setPiece(m, A, D, 'corner');
  const mv = ctx.mv;
  if (!chance(live) || mv.shots >= 3 || !onPitch(A).length) return give(m, D.side, chance(0.5) ? 'mid' : 'deep');
  const hunt = weightedPick(onPitch(A).filter(s => s.role !== 'GK' || mv.gk), s => {
    const a = P(m, s.pid).a; return (SHOOT_W[s.role] + 0.08) * Math.pow((0.6 * a.pos * s.tf + 0.4 * a.pac * s.lf) / 55, 2) * (s.pid === ctx.sid ? 0.7 : 1);
  });
  const def = man(D, 'def', 1);
  if (!hunt || !def) return give(m, D.side, 'deep');
  const e = duel(m, 'loose', hunt, def);
  if (chance(sig(-0.78 + e / 24 + (mv.gkUp ? 0.2 : 0)))) return shot(m, A, D, hunt, null, 'rebound', def, mv.shots >= 2 ? 0.85 : 1, mv);
  tackle(D, def, 0.06);
  if (m.detail && chance(0.6)) ev(m, 'clear', D.side, C.scramble(m, D, def.pid), false);
  give(m, D.side, chance(0.5) ? 'mid' : 'deep', def);
}

function goalMade(m, A, D) {
  for (const s of [0, 1]) m.lowest[s] = Math.min(m.lowest[s], m.score[s] - m.score[1 - s]);
  m.score[A.side]++;
  // A goal lifts one side and knocks the other for a few minutes.
  m.mom = { side: A.side, until: clockMinute(m) + 5 };
  give(m, D.side, 'mid');
  m.dirty = true;
}

function goal(m, ctx) {
  const { A, D, sid, cid, mv } = ctx;
  goalMade(m, A, D);
  A.st.on++;
  A.goals[sid] = (A.goals[sid] || 0) + 1;
  if (['corner', 'shortc', 'edge', 'freekick'].includes(ctx.type)) A.st.spg = (A.st.spg || 0) + 1;
  if (ctx.type === 'rebound') A.st.reb = (A.st.reb || 0) + 1;
  const assist = cid && chance(0.93) ? cid : null;
  if (assist) A.assists[assist] = (A.assists[assist] || 0) + 1;
  rate(A, sid, 1.0); rate(A, assist, 0.6);
  for (const s of onPitch(D)) rate(D, s.pid, s.role === 'GK' ? -0.3 : UNIT_W[s.role][0] > 0.5 ? -0.13 : -0.05);
  const gkGoal = mv && mv.gk && ctx.type !== 'rebound' || P(m, sid).pos === 'GK';
  const diff = Math.abs(m.score[0] - m.score[1]), big = gkGoal || (clockMinute(m) >= 85 && diff <= 1) || A.goals[sid] === 3 || (m.cx && (m.cx.final || m.cx.derby) && diff <= 1);
  ev(m, 'goal', A.side, (ctx.pre || '') + C.goal(m, { ...ctx, cid: assist, gkGoal }), true, { sound: big ? 'goalbig' : 'goal', pid: sid, assist });
}

function ownGoal(m, A, D, s, by, how, mv, pre = '') {
  goalMade(m, A, D);
  D.og = D.og || {}; D.og[s.pid] = (D.og[s.pid] || 0) + 1;
  A.st.og = (A.st.og || 0) + 1;
  rate(D, s.pid, -0.7);
  for (const x of onPitch(D)) if (x !== s) rate(D, x.pid, x.role === 'GK' ? -0.1 : -0.05);
  ev(m, 'goal', A.side, pre + C.ownGoal(m, { A, D, did: s.pid, cid: by ? by.pid : null, how }), true, { sound: 'goal', pid: s.pid, og: true });
}

function flavour(m, pA) {
  const t = chance(pA) ? m.teams[0] : m.teams[1];
  const ps = onPitch(t).filter(s => s.role !== 'GK');
  if (ps.length < 2) return;
  const a = weightedPick(ps, s => UNIT_W[s.role][1] + 0.1), b = weightedPick(ps.filter(s => s !== a), s => UNIT_W[s.role][2] + 0.1);
  if (chance(0.35)) ev(m, 'flavour', null, C.atmos(m), false);
  else ev(m, 'flavour', t.side, C.flavour(m, t, a.pid, b && b.pid), false);
}

// ---------- Penalty shootout ----------

function shootoutOrder(m, t) {
  const order = onPitch(t).slice().sort((a, b) => {
    const pa = P(m, a.pid).a, pb = P(m, b.pid).a;
    return (pb.fin + pb.cmp) - (pa.fin + pa.cmp);
  }).map(s => s.pid);
  // Our penalty taker goes first.
  const pen = t.sp && t.sp.pen;
  if (pen && order.includes(pen)) return [pen, ...order.filter(x => x !== pen)];
  return order;
}

function penaltyKick(m) {
  const ps = m.pens;
  const side = ps.next;
  const t = m.teams[side], o = m.teams[1 - side];
  const order = ps.order[side];
  const taker = order[ps.taken[side] % order.length];
  const gk = onPitch(o).find(s => s.role === 'GK');
  const a = P(m, taker).a;
  const gkScore = gk ? roleScore(P(m, gk.pid), 'GK') : 30;
  const pScore = clamp(0.76 + (eng(0.7 * a.fin + 0.3 * a.cmp - EVEN.shot) - eng(gkScore)) / 230 - (ps.taken[side] >= 5 ? 0.02 : 0), 0.5, 0.92);
  const scored = chance(pScore);
  ps.taken[side]++;
  if (scored) ps.score[side]++;
  ev(m, 'pen', side, C.shootoutKick(m, t, taker, gk && gk.pid, scored, ps.score.slice()), true, { sound: scored ? 'goal' : 'ooh' });
  ps.next = 1 - side;
  // Is it decided?
  const [s0, s1] = ps.score, [t0, t1] = ps.taken;
  let done = false;
  if (t0 <= 5 && t1 <= 5) {
    const left0 = 5 - t0, left1 = 5 - t1;
    if (s0 > s1 + left1 || s1 > s0 + left0) done = true;
  }
  if (!done && t0 >= 5 && t0 === t1 && s0 !== s1) done = true;
  if (done) {
    ps.done = true;
    ps.winner = s0 > s1 ? 0 : 1;
    m.over = true; m.phase = 'full';
    learnFromMatch(m);
    const tot = m.teams[0].st.poss + m.teams[1].st.poss;
    m.teams[0].st.possPct = Math.round(100 * m.teams[0].st.poss / tot); m.teams[1].st.possPct = 100 - m.teams[0].st.possPct;
    ev(m, 'ft', null, C.shootoutWon(m, m.teams[ps.winner], ps.score), true, { sound: 'whistle3' });
  }
}

// ---------- Substitutions and changes ----------

export function canSub(m, t) { return t.subsLeft > 0 && (m.phase === 'halftime' || m.phase === 'et-break' || t.windowsLeft > 0); }

// Apply a set of changes made at one stoppage (one window, or free at a break).
export function applySubs(m, t, subs) {
  if (!subs.length) return [];
  const atBreak = m.phase === 'halftime' || m.phase === 'et-break';
  if (subs.length > t.subsLeft) throw new Error('Not enough substitutions left.');
  if (!atBreak) { if (t.windowsLeft <= 0) throw new Error('No substitution windows left.'); t.windowsLeft--; }
  const out = [], done = [];
  // Foreign-player limit on the pitch.
  const club = m.world.clubs[t.club], lim = club ? matchLimits(m.world, club) : null;
  const isF = id => lim && id && P(m, id) && limitCounts(m.world, club, P(m, id));
  if (lim && m.user === t.side) {
    let n = t.on.filter(s => isF(s.pid)).length;
    for (const { off, on } of subs) n += (isF(on) ? 1 : 0) - (isF(off) ? 1 : 0);
    if (n > lim.pitch) throw new Error(`Only ${lim.pitch} foreign players can be on the pitch at once here.`);
  }
  for (const { off, on, role } of subs) {
    const slot = t.on.find(s => s.pid === off);
    if (!slot || !t.bench.includes(on)) continue;
    if (lim && isF(on) && !isF(off) && t.on.filter(s => isF(s.pid)).length >= lim.pitch) continue;
    slot.pid = on;
    slot.pr = null;
    if (role) slot.role = role;
    t.minOff[off] = clockMinute(m); t.minOn[on] = clockMinute(m);
    t.bench = t.bench.filter(x => x !== on);
    t.off.push(off); t.used.push(on);
    t.subsLeft--;
    done.push([off, on, slot.role]);
  }
  // Everyone who comes on at the same stoppage is announced together.
  if (done.length) out.push(ev(m, 'sub', t.side, done.length === 1 ? C.sub(m, t, ...done[0]) : C.subs(m, t, done), true, { sound: 'sub' }));
  m.dirty = true;
  return out;
}

export function setFormation(m, t, formation) {
  const players = t.on.map(s => s.pid);
  const sentOffCount = players.filter(x => !x).length;
  const newSlots = reshape(m.world, players, formation);
  // With players sent off, leave the most attacking places empty.
  for (let i = newSlots.length - 1, n = sentOffCount; n > 0 && i > 0; i--) { if (newSlots[i].pid) continue; n--; }
  t.on = newSlots;
  t.formation = formation;
  m.dirty = true;
  ev(m, 'tactic', t.side, C.formation(m, t, formation), false);
}

export function setTactic(m, t, key, value) {
  t.tactics[key] = value;
  m.dirty = true;
}

export function shout(m, t, kind) {
  t.shout = { kind, until: clockMinute(m) + 10 };
  m.dirty = true;
  ev(m, 'shout', t.side, C.shout(m, t, kind), false);
}

// ---------- Computer-managed teams ----------

function bestSubFor(m, t, role, off) {
  let best = null, bs = -1;
  const club = m.world.clubs[t.club], lim = club ? matchLimits(m.world, club) : null;
  const isF = id => lim && id && P(m, id) && limitCounts(m.world, club, P(m, id));
  const full = lim && t.on.filter(s => isF(s.pid)).length >= lim.pitch && !isF(off);
  for (const id of t.bench) {
    const p = P(m, id);
    if (role !== 'GK' && p.pos === 'GK') continue;
    if (full && isF(id)) continue;
    const r = ratingAt(p, role);
    if (r > bs) { bs = r; best = id; }
  }
  return best;
}

function aiInjury(m, t, slot) {
  if (!canSub(m, t)) return;
  const on = bestSubFor(m, t, slot.role, slot.pid);
  if (on) applySubs(m, t, [{ off: slot.pid, on, role: slot.role }]);
}


const DEFN = new Set(['CB', 'RB', 'LB', 'RWB', 'LWB', 'DM']);
const FWD = new Set(['ST', 'AM', 'RW', 'LW']);

// What a computer manager does during a match. The better he reads the game, the sooner and the better he acts.
function aiManage(m, t) {
  if (m.phase !== 'play') return;
  if (t.redPlan) { t.redPlan = false; aiTenMen(m, t); }
  const min = clockMinute(m), late2 = m.period >= 2;
  if (m.period >= 3 ? m.pmin % 5 !== 1 : min < 25 || m.pmin % 5 !== t.side) return;
  const d = lead(m, t.side), tc = t.tactics, o = m.teams[1 - t.side];
  const sharp = chance(0.35 + 0.6 * t.mq); // does he see it this time round?
  // A weak spot: chances keep coming down one side, so he doubles up there.
  if (sharp && min >= 25 && chance(0.5)) {
    let worst = null, most = 0;
    o.lane.forEach(([, c], l) => { const tot = o.lane.reduce((x, y) => x + y[1], 0); if (c >= 3 && c > most && c / tot > 0.46) { most = c; worst = 2 - l; } });
    if (worst !== t.cover) { t.cover = worst; m.dirty = true; if (worst !== null && worst !== 1 && m.detail) ev(m, 'tactic', t.side, C.doubleUp(m, t, worst === 0 ? 'right' : 'left'), false); }
  }
  if (late2) stance(m, t, min, d, sharp);
  aiSubs(m, t, min, d);
}

// Mentality, pressing and the line, by the score, the clock and who is stronger.
function stance(m, t, min, d, sharp) {
  const tc = t.tactics;
  if (!sharp && min < 88) return;
  if (t.base === undefined) t.base = { ...tc };
  const b = t.base, weak = t.gap < -5, strong = t.gap > 5;
  let plan = 0; // from -3 (shut the door) to 3 (everyone forward)
  if (d === 0) plan = min >= 70 && weak ? -1 : min >= 65 && strong ? 1 : min >= 80 && strong ? 2 : 0;
  else if (d === 1) plan = min >= 86 ? -3 : min >= 76 ? -2 : min >= 65 && !strong ? -1 : 0;
  else if (d >= 2) plan = min >= 82 ? -2 : min >= 62 ? -1 : 0;
  else if (d === -1) plan = min >= 84 ? 3 : min >= 70 ? 2 : min >= 58 ? 1 : 0;
  else plan = d === -2 ? (min >= 78 ? 3 : min >= 60 ? 2 : 1) : min >= 60 ? 1 : 0; // three down: respectability matters too
  if (t.men !== undefined && t.men < 11 && plan < 3 && d >= 0) plan = Math.min(plan, -1);
  if (plan === t.plan) return;
  const was = t.plan;
  t.plan = plan;
  tc.mentality = clamp(b.mentality + (plan < 0 ? Math.max(-2, plan) : plan), 0, 4);
  tc.press = plan <= -1 ? Math.max(0, b.press - 1) : plan >= 2 ? 2 : b.press;
  tc.line = plan <= -1 ? Math.max(0, b.line - 1) : plan >= 2 ? Math.min(2, b.line + 1) : b.line;
  tc.tempo = plan <= -1 ? 0 : plan >= 2 ? 2 : b.tempo;
  tc.style = plan === -3 && t.mq > 0.35 && (b.style === 'counter' || t.gap < 4) ? 'bus' : b.style;
  tc.trap = plan <= -2 ? 'off' : b.trap;
  m.dirty = true;
  if (m.detail && Math.abs(plan) >= 2 && Math.abs(plan) > Math.abs(was)) ev(m, 'tactic', t.side, plan > 0 ? C.goingForward(m, t) : C.shutShop(m, t), false);
}

// A man down: a defender comes on for a forward if the back line has lost one, and the side pulls in.
function aiTenMen(m, t) {
  t.men = onPitch(t).length;
  const d = lead(m, t.side);
  const tc = t.tactics;
  if (t.base === undefined) t.base = { ...tc };
  t.base = { ...t.base, press: Math.max(0, t.base.press - 1), line: Math.max(0, t.base.line - 1), mentality: Math.max(1, t.base.mentality - (d >= 0 ? 1 : 0)), trap: 'off' };
  Object.assign(tc, { press: t.base.press, line: t.base.line, mentality: t.base.mentality, trap: 'off' });
  t.plan = 0;
  const on = onPitch(t), backs = on.filter(s => ['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(s.role)).length, fw = on.filter(s => FWD.has(s.role));
  const gk = on.find(s => s.role === 'GK');
  if (gk && P(m, gk.pid).pos !== 'GK' && canSub(m, t)) {
    const k = t.bench.find(id => P(m, id).pos === 'GK');
    if (k) { applySubs(m, t, [{ off: gk.pid, on: k, role: 'GK' }]); m.dirty = true; return; }
  }
  if (backs < 4 && fw.length && canSub(m, t) && t.mq > 0.15) {
    const off = fw.sort((a, b) => ratingAt(P(m, a.pid), a.role) - ratingAt(P(m, b.pid), b.role))[0];
    const hasR = on.some(s => s.role === 'RB' || s.role === 'RWB'), hasL = on.some(s => s.role === 'LB' || s.role === 'LWB');
    const role = !hasR ? 'RB' : !hasL ? 'LB' : 'CB';
    const sub = bestSubFor(m, t, role, off.pid);
    if (sub && ratingAt(P(m, sub), role) > ratingAt(P(m, off.pid), off.role) - 22) applySubs(m, t, [{ off: off.pid, on: sub, role }]);
  }
  m.dirty = true;
}

function aiSubs(m, t, min, d) {
  if (!canSub(m, t) || (m.period === 2 && m.pmin < 8) || m.period < 2) return;
  // Windows: around the hour, about 70 to 75, and the last ten minutes.
  const w = 3 - t.windowsLeft, gate = [57, 67, 78][Math.min(2, Math.max(0, w))] - (d < 0 ? 4 : 0) - Math.round(3 * t.mq);
  if (m.period === 2 && (min < gate || !chance(0.62))) return;
  const last = t.windowsLeft === 1;
  const n = Math.min(t.subsLeft, last ? 3 : chance(0.65) ? 2 : 1);
  const subs = [], onNow = onPitch(t);
  const free = () => t.bench.filter(x => !subs.some(y => y.on === x));
  const sub = (s, role, margin) => {
    const on = bestSubFor(m, { ...t, bench: free() }, role, s.pid);
    if (!on) return false;
    const e = t.energy[s.pid], tired = 1 - 0.3 * spent(e) * 1.5 - 0.004 * Math.max(0, 55 - e);
    if (ratingAt(P(m, on), role) * (0.9 + 0.1 * t.energy[on] / 100) < ratingAt(P(m, s.pid), s.role) * tired - margin) return false;
    subs.push({ off: s.pid, on, role });
    return true;
  };
  const notUsed = s => !subs.some(x => x.off === s.pid);
  // The score first: a forward for a defender when chasing, a defender for a forward when holding on.
  if (t.plan >= 2 && t.chase !== min && onNow.filter(s => DEFN.has(s.role)).length > 3) {
    const s = onNow.filter(x => DEFN.has(x.role) && x.role !== 'CB' || x.role === 'CB' && onNow.filter(y => y.role === 'CB').length > 2).sort((a, b) => t.energy[a.pid] - t.energy[b.pid])[0]
      || onNow.filter(x => x.role === 'CM').sort((a, b) => t.energy[a.pid] - t.energy[b.pid])[0];
    const wideMen = onNow.filter(x => WIDE.has(x.role)).length;
    if (s && !t.swapped) { if (sub(s, s.role === 'RB' || s.role === 'RWB' ? 'RM' : s.role === 'LB' || s.role === 'LWB' ? 'LM' : wideMen < 3 ? 'RW' : onNow.filter(x => x.role === 'ST').length < 3 ? 'ST' : 'AM', 22)) t.swapped = true; }
  } else if (t.plan <= -2 && !t.swapped) {
    const s = onNow.filter(x => FWD.has(x.role) || x.role === 'AM').sort((a, b) => t.energy[a.pid] - t.energy[b.pid])[0];
    if (s && onNow.filter(x => FWD.has(x.role)).length > 1 && sub(s, onNow.filter(x => x.role === 'CB').length < 3 && chance(0.55) ? 'CB' : 'DM', 22)) t.swapped = true;
  }
  const need = s => (100 - t.energy[s.pid]) / 8 + (6.4 - t.rating[s.pid]) * 1.6 + (t.injured.has(s.pid) ? 12 : 0) + (t.yellow.has(s.pid) && DEFN.has(s.role) ? 0.9 : 0) + (d >= 3 ? 1 : 0);
  for (const s of onNow.filter(x => x.role !== 'GK' && notUsed(x)).sort((a, b) => need(b) - need(a))) {
    if (subs.length >= n) break;
    if (need(s) < 2.6) break;
    sub(s, s.role, d >= 3 || last ? 9 : 5);
  }
  if (subs.length) applySubs(m, t, subs.slice(0, t.subsLeft));
}

// ---------- The assistant's advice ----------
// Short lines at the right moments: what is going wrong, or where there is something to gain. A better assistant
// sees more and is right more often. m.advise: { side, q (0 to 1), name }.
function advice(m) {
  const v = m.advise, min = clockMinute(m);
  if (m.pmin % 5 !== 3 || m.period > 2 || min < 18 || (v.last !== undefined && min - v.last < 12) || (v.n || 0) >= 6) return;
  const t = m.teams[v.side], o = m.teams[1 - v.side], d = lead(m, v.side), tips = [];
  if (!t.units || !o.units) return;
  const l3 = [0, 1, 2], side = l => (l === 0 ? 'right' : 'left');
  const wrong = !chance(0.55 + 0.45 * v.q); // a poor assistant sometimes picks the wrong man
  const edge = l3.map(l => t.units.att[l] - o.units.def[2 - l]), risk = l3.map(l => o.units.att[l] - t.units.def[2 - l]);
  const at = (tm, l, key) => onPitch(tm).filter(s => s.L && s.w && s.L[l] >= 0.6 && (key === 'def' ? s.w[0] >= 0.45 : s.w[2] >= 0.45)).map(s => s.pid)[0];
  for (const l of [0, 2]) {
    if (edge[l] > 5 && edge[l] > edge[1] + 2) tips.push(['w' + l, edge[l], C.adviceWeak(m, wrong ? 2 - l : l, at(o, 2 - (wrong ? 2 - l : l), 'def'))]);
    if (o.lane[l][1] >= 3 && risk[l] > 3) tips.push(['r' + l, 4 + risk[l], C.adviceRisk(m, side(wrong ? l : 2 - l), at(o, l, 'att'))]);
  }
  const tired = onPitch(t).filter(s => s.role !== 'GK' && t.energy[s.pid] < 58).sort((a, b) => t.energy[a.pid] - t.energy[b.pid])[0];
  if (tired && min >= 50 && t.subsLeft) tips.push(['t' + tired.pid, 9, C.adviceTired(m, tired.pid)]);
  if (t.tc.pr >= 0.9 && min >= 50 && onPitch(t).reduce((x, s) => x + t.energy[s.pid], 0) / onPitch(t).length < 62) tips.push(['press', 8, C.advicePress(m)]);
  const bk = onPitch(t).find(s => t.yellow.has(s.pid) && DEFN.has(s.role));
  if (bk && min >= 40 && t.subsLeft) tips.push(['b' + bk.pid, 5, C.adviceBooked(m, bk.pid)]);
  if (t.know < 0.925) tips.push(['know', 6, C.adviceKnow(m)]);
  if (o.st.counters >= 5 && t.tc.com >= 0.8) tips.push(['open', 9, C.adviceOpen(m)]);
  if (o.tc.line === 2 && t.units.fpac > o.units.bpac + 3) tips.push(['behind', 7, C.adviceBehind(m)]);
  if (t.tc.build === 'short' && o.st.high >= 4) tips.push(['pressed', 9, C.advicePressed(m)]);
  if (t.tc.trap === 'on' && t.units.trap < 50) tips.push(['trap', 7, C.adviceTrap(m)]);
  if (d > 0 && min >= 75 && t.tc.com > 0) tips.push(['hold', 8, C.adviceHold(m)]);
  if (d < 0 && min >= 70 && t.tactics.mentality <= 2) tips.push(['chase', 9, C.adviceChase(m)]);
  const seen = v.seen = v.seen || new Set();
  const list = tips.filter(x => !seen.has(x[0])).sort((a, b) => b[1] - a[1]);
  if (!list.length || !chance(0.45 + 0.55 * v.q)) return;
  seen.add(list[0][0]); v.last = min; v.n = (v.n || 0) + 1;
  ev(m, 'advice', null, `${v.name ? `${v.name}, your assistant` : 'Your assistant'}: ${list[0][2]}`, true);
}

// ---------- Running a whole match quickly ----------

export function playFast(world, hId, aId, opts = {}) {
  const m = createMatch(world, hId, aId, { ...opts, detail: false });
  let guard = 0;
  while (!m.over && guard++ < 400) {
    step(m);
    if (m.attention) m.attention = null;
  }
  return summary(m);
}

export function summary(m) {
  const et = m.score90 && (m.score[0] !== m.score90[0] || m.score[1] !== m.score90[1] || m.period >= 3) && m.period >= 3
    ? [m.score[0] - m.score90[0], m.score[1] - m.score90[1]] : null;
  return {
    hg: m.score90 ? m.score90[0] : m.score[0], ag: m.score90 ? m.score90[1] : m.score[1],
    et, pens: m.pens && m.pens.done ? m.pens.score.slice() : null,
    winner: m.pens && m.pens.done ? m.pens.winner : (m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : null),
    scorers: m.teams.map(t => Object.entries(t.goals).map(([id, n]) => [+id, n])),
    players: m.teams.flatMap(t => Object.keys(t.minOn).map(Number).map(id => {
      const end = t.minOff[id] ?? (m.period >= 3 ? 120 : 90);
      return {
        id, side: t.side, min: Math.max(1, end - t.minOn[id]), sub: t.minOn[id] > 0, g: t.goals[id] || 0, a: t.assists[id] || 0,
        xg: t.xg[id] || 0, xa: t.xa[id] || 0,
        y: t.yellow.has(id) && !t.secondYellow.has(id), r: t.sentOff.has(id) ? (t.banLen[id] || 1) : 0,
        og: (t.og && t.og[id]) || 0,
        inj: t.injured.has(id), rating: Math.round(t.rating[id] * 10) / 10, energy: Math.round(t.start[id] - (t.start[id] - t.energy[id]) * 0.62),
      };
    })),
  };
}
