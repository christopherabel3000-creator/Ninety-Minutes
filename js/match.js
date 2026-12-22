// Match engine: plays a match minute by minute from the players' attributes, positions,
// fitness and tactics, and writes commentary for every event.
import { uefaLeftOut } from './homegrown.js';
import { notListed } from './registration.js';
import { matchLimits, limitCounts } from './foreign.js';
import { rand, normal, chance, pick } from './rng.js';
import { POSITIONS, familiarity, roleScore, ratingAt } from './players.js';
import { autoPick, FORMATIONS, defaultTactics, reshape, aiStyle } from './tactics.js';
import { commentary as C, buildup } from './commentary.js';
import { dist } from './geo.js';
import { attendance } from './club.js';
import { unavailableSet, TEAM_FOCUS, clubTraining } from './squad.js';
import { injuryRiskFactor } from './club.js';
import { ROLES, slotRole, roleFactor } from './roles.js';
import { famFactor, noteMatchFam } from './familiar.js';
import { styleFactor, readFactor, setPieceFactor, disciplineFactor } from './ability.js';
import { cardFactor, bigGameFactor, harmonyFactor, captainOf, captainFactor } from './dressing.js';

// How much each position contributes to defending, midfield control, chance creation and finishing.
const UNIT_W = {
  GK: [0, 0, 0, 0], CB: [1, 0.15, 0, 0.05], RB: [0.7, 0.3, 0.3, 0.05], LB: [0.7, 0.3, 0.3, 0.05],
  RWB: [0.5, 0.4, 0.5, 0.1], LWB: [0.5, 0.4, 0.5, 0.1], DM: [0.7, 0.8, 0.1, 0.1], CM: [0.3, 1, 0.4, 0.2],
  RM: [0.25, 0.7, 0.8, 0.3], LM: [0.25, 0.7, 0.8, 0.3], AM: [0.1, 0.8, 1, 0.5],
  RW: [0.1, 0.4, 1, 0.6], LW: [0.1, 0.4, 1, 0.6], ST: [0.05, 0.2, 0.6, 1],
};
const BASE = [0, 0, 0, 0];
for (const r of FORMATIONS['4-4-2']) UNIT_W[r].forEach((v, i) => { BASE[i] += v; });

const S = {
  def: a => a.tac * 0.25 + a.mar * 0.25 + a.pos * 0.2 + a.hea * 0.1 + a.str * 0.1 + a.pac * 0.1,
  mid: a => a.pas * 0.35 + a.vis * 0.2 + a.wor * 0.2 + a.dri * 0.1 + a.sta * 0.05 + a.cmp * 0.1,
  att: a => a.dri * 0.3 + a.pas * 0.2 + a.vis * 0.15 + a.cro * 0.15 + a.pac * 0.2,
  fin: a => a.fin * 0.55 + a.cmp * 0.25 + a.pos * 0.2,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Setup ----------

export function makeTeam(world, clubId, side, lineup, tactics, rules) {
  const club = world.clubs[clubId];
  const t = {
    side, club: clubId, name: club.name,
    formation: lineup.formation, on: lineup.slots.map(s => ({ ...s })), bench: lineup.bench.slice(),
    tactics: { ...defaultTactics(), ...(tactics || aiStyle(world, club)) },
    subsLeft: rules.subs, windowsLeft: rules.windows, used: [], off: [],
    energy: {}, rating: {}, injured: new Set(), yellow: new Set(), sentOff: new Set(),
    goals: {}, assists: {}, xg: {}, xa: {}, shout: null, minOn: {}, minOff: {}, secondYellow: new Set(), banLen: {},
    prep: (TEAM_FOCUS[clubTraining(club).focus] || {}).matchBonus || 1,
    injRisk: injuryRiskFactor(club),
    // The dressing room (our club only) and the captain.
    harm: club.id === world.followed && !club.nt ? harmonyFactor(world, club) : 1,
    capt: club.nt ? null : captainOf(world, club),
    sp: club.sp || aiSetPieces(club), opp: {},
    // The manager: set-piece coaching, discipline, and reading the game (from half-time).
    spF: setPieceFactor(world, club), discF: disciplineFactor(world, club), readF: readFactor(world, club),
    st: { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, yel: 0, red: 0, poss: 0, offside: 0, saves: 0 },
    units: null,
  };
  for (const id of [...t.on.map(s => s.pid), ...t.bench]) { if (id) { t.energy[id] = world.players[id].cond ?? 100; t.rating[id] = 6.5; } }
  for (const s of t.on) if (s.pid) t.minOn[s.pid] = 0;
  return t;
}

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
    return autoPick(world, club, club.formation || '4-4-2', out, rules.bench);
  };
  const m = {
    world, rules, neutral: !!opts.neutral, knockout: opts.knockout || null, user: opts.userSide ?? null,
    teams: [makeTeam(world, hId, 0, lineup(0), opts.tactics && opts.tactics[0], rules), makeTeam(world, aId, 1, lineup(1), opts.tactics && opts.tactics[1], rules)],
    period: 1, pmin: 0, added: [randStoppage(1), randStoppage(2), 1, 1], score: [0, 0], score90: null,
    events: [], phase: 'pre', over: false, pens: null, pensLog: [], lastAttack: -1, dirty: true, quiet: 0,
    detail: opts.detail !== false, lowest: [0, 0], pr: { side: -1, n: 0 },
  };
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

function cond(t, id, m) {
  const e = t.energy[id];
  const inj = t.injured.has(id) ? 0.6 : 1;
  const p = condWorld.players[id];
  const sharp = p && p.sharp !== undefined ? 0.94 + 0.06 * p.sharp / 100 : 1;
  const mor = p && p.mor !== undefined ? 0.97 + 0.06 * p.mor / 100 : 1;
  const big = condBig && p ? bigGameFactor(p) : 1;
  return (0.72 + 0.28 * e / 100) * inj * sharp * mor * big;
}
let condWorld = null;
let condBig = false; // a knockout match: some players rise to it, some freeze

function computeUnits(m, t) {
  const u = [0, 0, 0, 0], ws = [0, 0, 0, 0];
  let gk = 25;
  // Team-wide effects of the players' roles.
  const rx = t.rx = { cross: 0, through: 0, long: 0, press: 0, stopper: 0, sweeper: false, target: null };
  for (const s of t.on) {
    if (!s.pid) { s.rk = null; continue; }
    const p = P(m, s.pid);
    s.rk = slotRole(p, s);
    const R = ROLES[s.rk] || {};
    // A new signing takes about four weeks to settle into the team's way of playing.
    const settle = p.jd !== undefined && m.world.date - p.jd < 28 ? 0.985 + 0.015 * (m.world.date - p.jd) / 28 : 1;
    const f = familiarity(p, s.role) * cond(t, s.pid) * roleFactor(p, s.role, s.rk) * settle;
    if (R.cross) rx.cross += R.cross;
    if (R.through) rx.through += R.through;
    if (R.long) rx.long += R.long;
    if (R.press) rx.press += R.press;
    if (R.stopper) rx.stopper++;
    if (R.sweeper) rx.sweeper = true;
    if (R.target) rx.target = s.pid;
    if (s.role === 'GK') { gk = roleScore(p, 'GK') * f; continue; }
    const w = UNIT_W[s.role].map((v, i) => Math.max(0, v * (R.mul ? R.mul[i] : 1) + (R.add ? R.add[i] : 0)));
    u[0] += w[0] * S.def(p.a) * f; u[1] += w[1] * S.mid(p.a) * f; u[2] += w[2] * S.att(p.a) * f; u[3] += w[3] * S.fin(p.a) * f;
    for (let i = 0; i < 4; i++) ws[i] += w[i];
  }
  // Quality of the players in each unit, adjusted (gently) for how many the formation commits there.
  for (let i = 0; i < 4; i++) u[i] = ws[i] > 0 ? (u[i] / ws[i]) * Math.pow(ws[i] / BASE[i], 0.45) : 20;
  const tc = effTactics(m, t);
  const ment = tc.mentality - 2, press = tc.press - 1, line = tc.line - 1, width = tc.width - 1;
  u[2] *= 1 + 0.05 * ment + 0.02 * width; u[3] *= 1 + 0.04 * ment;
  u[0] *= 1 - 0.035 * ment + 0.01 * press - 0.008 * Object.values(t.opp || {}).filter(k => k === 'tight').length;
  u[1] *= 1 + 0.01 * ment + 0.03 * press + 0.02 * line - 0.02 * width + 0.1 * rx.press;
  // Team style, build-up and pressing against our passing.
  const outf = t.on.filter(s => s.pid && s.role !== 'GK').map(s => P(m, s.pid).a);
  const avgA = f => outf.length ? outf.reduce((x, a) => x + f(a), 0) / outf.length : 50;
  t.pq = Math.max(-1, Math.min(1, (avgA(a => (a.pas + a.vis + a.cmp) / 3) - 60) / 25));
  t.fpac = (() => { const fw = t.on.filter(s => s.pid && ['ST', 'RW', 'LW', 'AM'].includes(s.role)).map(s => P(m, s.pid).a.pac); return fw.length ? fw.reduce((a, b) => a + b, 0) / fw.length : 55; })();
  const backs = t.on.filter(s => s.pid && (s.role === 'CB' || s.role === 'GK')).map(s => { const a = P(m, s.pid).a; return s.role === 'GK' ? a.kic ?? 50 : a.pas; });
  const bq = Math.max(-1, Math.min(1, ((backs.length ? backs.reduce((a, b) => a + b, 0) / backs.length : 50) - 55) / 25 + 0.2 * t.on.filter(s => (ROLES[s.rk] || {}).buildUp).length));
  const style = tc.style || 'balanced';
  if (style === 'possession') u[1] *= 1 + 0.06 * t.pq;
  else if (style === 'counter') { u[0] *= 1.04; u[1] *= 0.95; }
  else if (style === 'direct') u[1] *= 0.985;
  else if (style === 'bus') { u[0] *= 1.18; u[1] *= 0.95; u[2] *= 0.85; u[3] *= 0.92; }
  if (tc.build === 'short') u[1] *= 1.01 + 0.03 * bq; else if (tc.build === 'long') u[1] *= 0.97;
  if (tc.lose === 'regroup') u[0] *= 1.015;
  const opp = m.teams[1 - t.side];
  if (opp && opp.tactics) {
    const ot = effTactics(m, opp);
    const oPress = (ot.press - 1) + (ot.style === 'press' ? 1 : 0) + (ot.lose === 'counterpress' ? 0.3 : 0);
    // A press hurts sides who try to pass through it without the passers to do it; going long skips it.
    if (oPress > 0 && tc.build !== 'long' && style !== 'direct') {
      const resist = 0.5 + 0.5 * t.pq + (tc.build === 'short' ? 0.25 * bq : 0);
      u[1] *= 1 - 0.035 * oPress * (1 - Math.max(-0.5, Math.min(1.2, resist)));
    }
  }
  const home = !m.neutral && t.side === 0 ? 1.035 : 1;
  const sh = t.shout && t.shout.until > clockMinute(m) ? t.shout.kind : null;
  const sm = sh === 'encourage' ? 1.02 : sh === 'demand' ? 1.035 : sh === 'calm' ? 0.99 : 1;
  const capt = t.capt && t.on.some(s => s.pid === t.capt) ? captainFactor(m.world, t.capt) : 1;
  // How well the team knows this formation and style.
  const fam = famFactor(m.world, m.world.clubs[t.club], t.formation, tc.style);
  // The manager's mastery of the style, and his adjustments once the first half has shown him the game.
  const mgrF = styleFactor(m.world, m.world.clubs[t.club], tc.style || 'balanced') * (clockMinute(m) >= 45 ? (t.readF || 1) : 1);
  const k = home * sm * t.prep * t.harm * capt * fam * mgrF * (t.talkF || 1);
  t.units = { def: eng(u[0]) * k, mid: eng(u[1]) * k, att: eng(u[2]) * k, fin: eng(u[3]) * k, gk: eng(gk) * home };
}

// How the engine weighs ratings. The rating scale is stretched below 70 (scale.js) so that the gaps between low
// levels read clearly; on the pitch those gaps are narrowed again, so that a part-time side is beaten heavily by a
// top one but not absurdly, and matches between weak sides are no more goal-filled than between strong ones.
const ENG_PIVOT = 70, ENG_C = globalThis.__engC ?? 0.5;
function eng(x) { return x >= ENG_PIVOT ? x : ENG_PIVOT - (ENG_PIVOT - x) * ENG_C; }

function effTactics(m, t) {
  const tc = { ...t.tactics };
  const sh = t.shout && t.shout.until > clockMinute(m) ? t.shout.kind : null;
  if (sh === 'push') tc.mentality = Math.min(4, tc.mentality + 1);
  if (sh === 'tight') tc.mentality = Math.max(0, tc.mentality - 1);
  return tc;
}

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

// ---------- The minute ----------

export function step(m) {
  condWorld = m.world; condBig = !!m.knockout;
  const before = m.events.length;
  if (m.over) return [];
  if (m.phase === 'pre') {
    m.phase = 'play';
    m.teams.forEach(t => computeUnits(m, t));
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
  drain(m, A); drain(m, B);
  if (m.dirty || m.pmin % 5 === 0) { computeUnits(m, A); computeUnits(m, B); m.dirty = false; }

  const ma = A.units.mid, mb = B.units.mid;
  const pA = Math.pow(ma, 2.2) / (Math.pow(ma, 2.2) + Math.pow(mb, 2.2));
  A.st.poss += pA; B.st.poss += 1 - pA;

  let happened = false;
  // Fouls
  const press = (effTactics(m, A).press + effTactics(m, B).press) / 2 - 1;
  if (chance(0.21 * (1 + 0.2 * press))) {
    const foulTeam = chance(pA) ? B : A; // the side without the ball commits most fouls
    foul(m, foulTeam, m.teams[1 - foulTeam.side]);
    happened = true;
  }
  // Attacks
  const tempo = (effTactics(m, A).tempo + effTactics(m, B).tempo) / 2 - 1;
  const mentA = effTactics(m, A).mentality - 2, mentB = effTactics(m, B).mentality - 2;
  if (!m.over && chance(0.43 * (1 + 0.1 * tempo) * (1 + 0.04 * (mentA + mentB)))) {
    const homeF = m.neutral ? 1 : 1.12;
    const wA = pA * (1 + 0.08 * mentA) * homeF * attF(m, A, B), wB = (1 - pA) * (1 + 0.08 * mentB) * attF(m, B, A);
    const att = rand() < wA / (wA + wB) ? A : B;
    attack(m, att, m.teams[1 - att.side]);
    happened = true;
    // A side that keeps coming forward: the commentary notices the pressure.
    if (m.pr.side === att.side) m.pr.n++; else m.pr = { side: att.side, n: 1 };
    if (m.pr.n === 5 && m.detail) ev(m, 'pressure', att.side, C.pressure(m, att), false);
  }
  // Injuries: more likely for tired and injury-prone players.
  for (const t of m.teams) for (const s of onPitch(t)) {
    const p = P(m, s.pid);
    if (t.injured.has(s.pid)) continue;
    if (chance(0.00021 * (p.prone ?? 1) * t.injRisk * (1 + Math.max(0, 75 - t.energy[s.pid]) / 25))) { injury(m, t, s); happened = true; }
  }
  // AI changes
  for (const t of m.teams) if (t.side !== m.user) aiManage(m, t);

  if (!happened && m.detail) {
    m.quiet++;
    if (m.quiet >= 3 && chance(0.4)) { flavour(m, pA); m.quiet = 0; }
  } else m.quiet = 0;
  return m.events.slice(before);
}

// How often a side gets forward, by style: patient and deep sides less, pressing and direct sides more.
const STYLE_ATT = { balanced: 1, possession: 0.88, counter: 0.94, direct: 1.07, press: 1.04, bus: 0.84 };
function attF(m, A, B) {
  const ta = effTactics(m, A), tb = effTactics(m, B);
  let f = STYLE_ATT[ta.style] || 1;
  if (tb.lose === 'counterpress') f *= 0.97;
  return f;
}

function drain(m, t) {
  const tc = effTactics(m, t);
  for (const s of t.on) {
    if (!s.pid) continue;
    const a = P(m, s.pid).a;
    const oth = m.teams[1 - t.side], otc = oth && oth.tactics ? effTactics(m, oth) : {};
    const pressF = (1 + 0.25 * (tc.press - 1) + 0.03 * Object.values(t.opp || {}).filter(k => k === 'close').length)
      * (tc.style === 'press' ? 1.15 : 1) * (tc.lose === 'counterpress' ? 1.05 : 1) * (otc.style === 'possession' ? 1.05 : 1);
    const roleF = (s.role === 'GK' ? 0.3 : 1) * ((ROLES[s.rk] || {}).drain || 1);
    const loss = (0.3 + 0.1 * a.wor / 100) * pressF * roleF * (1.3 - 0.65 * a.sta / 100);
    t.energy[s.pid] = Math.max(15, t.energy[s.pid] - loss);
  }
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
  for (const t of m.teams) for (const id in t.energy) t.energy[id] = Math.min(100, t.energy[id] + (m.period === 2 ? 6 : 2));
  ev(m, 'ko2', null, C.restart(m), true, { sound: 'whistle' });
}

function level(m) {
  const agg = m.knockout.agg;
  return m.score[0] + agg[0] === m.score[1] + agg[1];
}

function learnFromMatch(m) { for (const t of m.teams) noteMatchFam(m.world, m.world.clubs[t.club], t.formation, t.tactics.style || 'balanced'); }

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
  const fouler = weightedPick(onPitch(D), s => (s.role === 'GK' ? 0.05 : 1) * (0.5 + P(m, s.pid).a.tac / 100) * (UNIT_W[s.role][0] + 0.3));
  const victim = weightedPick(onPitch(A), s => (s.role === 'GK' ? 0.02 : 1) * (0.4 + P(m, s.pid).a.dri / 100) * ({ hard: 2.5, tight: 1.3 }[D.opp[s.pid]] || 1));
  if (!fouler || !victim) return;
  D.st.fouls++;
  rate(D, fouler.pid, -0.05);
  const sh = D.shout && D.shout.until > clockMinute(m) ? D.shout.kind : null;
  const cardF = (sh === 'calm' ? 0.6 : sh === 'demand' ? 1.25 : 1) * (D.discF || 1);
  const tc = effTactics(m, D);
  const temper = cardFactor(P(m, fouler.pid)) * (D.opp[victim.pid] === 'hard' ? 1.35 : 1) * ((ROLES[fouler.rk] || {}).cards || 1);
  const red = chance(0.002 * cardF * temper);
  const yellow = !red && chance(0.1 * cardF * temper * (1 + 0.15 * (tc.press - 1)));
  const dangerous = chance(0.08);
  const fid = fouler.pid, vid = victim.pid;
  if (red || (yellow && D.yellow.has(fid))) {
    const second = !red;
    D.st.red++; if (second) { D.st.yel++; D.secondYellow.add(fid); }
    D.banLen[fid] = second ? 1 : 3; // serious foul play: three matches
    rate(D, fid, -1.5);
    sendOff(m, D, fid);
    ev(m, 'red', D.side, second ? C.secondYellow(m, D, fid, A, vid) : C.red(m, D, fid, A, vid), true, { sound: second ? 'card' : 'boo' });
  } else if (yellow) {
    D.yellow.add(fouler.pid); D.st.yel++;
    rate(D, fouler.pid, -0.4);
    ev(m, 'yellow', D.side, C.yellow(m, D, fouler.pid, A, victim.pid), true, { sound: 'card' });
  } else if (m.detail && (dangerous || chance(0.25))) {
    ev(m, 'foul', D.side, C.foul(m, D, fouler.pid, A, victim.pid, dangerous), false);
  }
  if (dangerous && !m.over) setPiece(m, A, D, 'freekick');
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

// How each style likes to attack.
const STYLE_TYPES = {
  possession: { through: 1.15, dribble: 1.1, long: 0.6, cross: 0.9, cutback: 1.15, longball: 0.3 },
  counter: { through: 1.35, dribble: 1.1, cross: 0.8, longball: 1.5 },
  direct: { longball: 4, cross: 1.15, through: 0.85, dribble: 0.85, cutback: 0.8 },
  press: { through: 1.1, cutback: 1.1, longball: 0.8 },
  bus: { longball: 2, long: 1.2, through: 0.9 },
};
function chooseType(m, A, D) {
  const wide = onPitch(A).filter(s => ['RM', 'LM', 'RW', 'LW', 'RWB', 'LWB', 'RB', 'LB'].includes(s.role));
  const mids = onPitch(A).filter(s => ['CM', 'AM', 'DM'].includes(s.role));
  const avg = (arr, k) => arr.length ? arr.reduce((x, s) => x + P(m, s.pid).a[k], 0) / arr.length : 30;
  const tcA = effTactics(m, A), tcD = effTactics(m, D);
  const crossW = (0.5 + wide.length * 0.18) * (avg(wide, 'cro') / 60) * (1 + 0.35 * (tcA.width - 1));
  const throughW = 0.8 * (avg(mids, 'vis') / 60) * (1 + 0.3 * (tcD.line - 1));
  const dribbleW = 0.7 * (avg(wide.concat(mids), 'dri') / 60);
  const longW = 0.45 * (1 + 0.2 * (tcA.mentality - 2));
  const cutW = 0.35 * (wide.length ? 1 : 0.3);
  const rx = A.rx || {};
  const SM = STYLE_TYPES[tcA.style] || {};
  const bl = tcA.build === 'long' ? 1.4 : 1;
  const types = [['cross', crossW * (1 + (rx.cross || 0)) * (SM.cross || 1)], ['through', throughW * (1 + (rx.through || 0)) * (SM.through || 1)], ['dribble', dribbleW * (SM.dribble || 1)], ['long', longW * (SM.long || 1)], ['cutback', cutW * (SM.cutback || 1)], ['longball', 0.22 * (1 + 2 * (rx.long || 0)) * (SM.longball || 1) * bl]];
  return weightedPick(types, x => x[1])[0];
}

const SHOOT_W = { ST: 2.2, AM: 1.5, RW: 1.5, LW: 1.5, RM: 0.8, LM: 0.8, CM: 0.75, DM: 0.35, RB: 0.25, LB: 0.25, RWB: 0.4, LWB: 0.4, CB: 0.15, GK: 0 };
const HEAD_W = { ST: 3, AM: 0.8, RW: 0.7, LW: 0.7, RM: 0.5, LM: 0.5, CM: 0.6, DM: 0.4, RB: 0.2, LB: 0.2, RWB: 0.3, LWB: 0.3, CB: 0.6, GK: 0 };
const XG_SCALE = 1;
// How often an attack that breaks down, a blocked shot and a save end in a corner: about eleven a match in all.
const CORNER = { attack: 0.31, block: 0.5, save: 0.4 };
const BASE_XG = { cross: 0.072, through: 0.2, dribble: 0.11, long: 0.03, cutback: 0.16, corner: 0.05, freekick: 0.05, header: 0.072, pen: 0.78, shortc: 0.066, edge: 0.046, knock: 0.085 };

function attack(m, A, D) {
  if (!onPitch(A).length || !onPitch(D).length) return;
  const ratio = A.units.att / Math.max(10, D.units.def);
  const pShot = clamp(0.5 * Math.pow(ratio, 0.8), 0.15, 0.8);
  if (!chance(pShot)) {
    if (chance(CORNER.attack)) return setPiece(m, A, D, 'corner');
    const stopper = weightedPick(onPitch(D), s => UNIT_W[s.role][0] + 0.05);
    rate(D, stopper.pid, 0.05);
    if (m.detail && chance(0.4)) ev(m, 'move', A.side, C.breakdown(m, A, D, stopper.pid), false);
    if (chance(0.02 * (1 + effTactics(m, D).line - 1))) { A.st.offside++; if (m.detail) ev(m, 'offside', A.side, C.offside(m, A, pick(onPitch(A).filter(s => SHOOT_W[s.role] > 1) .concat(onPitch(A))).pid), false); }
    return;
  }
  let type = chooseType(m, A, D);
  const out = onPitch(A).filter(s => s.role !== 'GK');
  if (!out.length || !onPitch(D).length) return;
  // A long ball forward: the target man wins it and knocks it down for a runner; without one, it goes over the top
  // for the quickest forward to chase.
  let knock = null, overTop = false;
  if (type === 'longball') {
    knock = A.rx && A.rx.target ? out.find(s => s.pid === A.rx.target) : null;
    if (!knock) { type = 'through'; overTop = true; }
  }
  const creator = knock || weightedPick(out, s => {
    const a = P(m, s.pid).a;
    const k = type === 'cross' || type === 'cutback' ? a.cro : type === 'dribble' ? a.dri : a.pas * 0.6 + a.vis * 0.4;
    const wideRole = ['RM', 'LM', 'RW', 'LW', 'RWB', 'LWB', 'RB', 'LB'].includes(s.role);
    const roleW = type === 'cross' || type === 'cutback' ? (wideRole ? 1.5 : 0.25) : type === 'dribble' ? (UNIT_W[s.role][2] + 0.1) : (UNIT_W[s.role][1] + UNIT_W[s.role][2] * 0.5);
    const cre = (ROLES[s.rk] || {}).cre;
    return roleW * Math.pow(k / 50, 2) * markF(D, s.pid) * (cre && cre[type] ? cre[type] : 1);
  });
  const header = type === 'cross' && chance(0.6);
  let shooter = type === 'dribble' || type === 'long' ? creator : weightedPick(out.filter(s => s !== creator).concat(out.length === 1 ? [creator] : []), s => {
    const a = P(m, s.pid).a;
    const R = ROLES[s.rk] || {};
    const pace = overTop ? Math.pow(a.pac / 55, 1.5) : 1;
    return (header ? HEAD_W[s.role] * Math.pow(a.hea / 50, 1.3) * (R.head || 1) : SHOOT_W[s.role] * Math.pow(a.fin / 50, 1.3) * (R.sho || 1)) * markF(D, s.pid) * pace;
  });
  if (type === 'long') shooter = weightedPick(out, s => (UNIT_W[s.role][1] + 0.3) * Math.pow(P(m, s.pid).a.fin / 50, 2) * markF(D, s.pid));
  if (!shooter || !creator) return;
  const defn = weightedPick(onPitch(D).filter(s => s.role !== 'GK').concat(onPitch(D).length === 1 ? onPitch(D) : []), s => UNIT_W[s.role][0] + 0.05);
  // Penalties come from runs into the box.
  if ((type === 'dribble' || type === 'through') && chance(0.03)) {
    D.st.fouls++;
    const dogso = chance(0.06);
    const yellow = !dogso && chance(0.35);
    ev(m, 'penwon', A.side, C.penaltyAwarded(m, A, shooter.pid, D, defn.pid), true, { sound: 'whistle' });
    if (dogso && defn.pid) {
      const did = defn.pid;
      D.st.red++; D.banLen[did] = 1; sendOff(m, D, did);
      ev(m, 'red', D.side, C.dogso(m, D, did), true, { sound: 'card' });
    }
    if (yellow && defn.pid) {
      const did = defn.pid;
      if (D.yellow.has(did)) { D.st.red++; D.secondYellow.add(did); D.banLen[did] = 1; sendOff(m, D, did); ev(m, 'red', D.side, C.secondYellow(m, D, did, A, shooter.pid), true, { sound: 'card' }); }
      else { D.yellow.add(defn.pid); D.st.yel++; ev(m, 'yellow', D.side, C.yellowPen(m, D, defn.pid), true, { sound: 'card' }); }
    }
    const taker = spTaker(m, A, 'pen', a => a.fin + a.cmp);
    return shot(m, A, D, taker, null, 'pen', defn);
  }
  // A penalty appeal waved away.
  if ((type === 'dribble' || type === 'through') && m.detail && chance(0.02)) ev(m, 'appeal', A.side, C.appeal(m, A, shooter.pid, D), false);
  if (knock) return shot(m, A, D, shooter, knock, 'knock', defn);
  if (overTop) return shot(m, A, D, shooter, creator === shooter ? null : creator, 'through', defn, 0.8);
  shot(m, A, D, shooter, creator === shooter ? null : creator, header ? 'header' : type, defn);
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

function setPiece(m, A, D, kind) {
  if (kind === 'corner') A.st.corners++;
  const out = onPitch(A).filter(s => s.role !== 'GK');
  if (!out.length) return;
  // Free kicks in range: shoot, cross, or work it short (the routine, or a mix by default).
  const fr = kind === 'freekick' ? (A.sp.fr || 'mixed') : null;
  const FR = FK_ROUTINE[fr] || FK_ROUTINE.mixed;
  if (kind === 'freekick' && chance(FR.shoot)) {
    const taker = spTaker(m, A, 'fk', a => a.fin + a.cro);
    if (m.detail) ev(m, 'fk', A.side, C.freekickLineUp(m, A, taker.pid), false);
    return shot(m, A, D, taker, null, 'freekick', null, FR.xg * (A.spF || 1));
  }
  const taker = spTaker(m, A, 'cr', a => a.cro);
  const rt = kind === 'corner' ? (A.sp.rt || 'mixed') : chance(FR.short) ? 'short' : 'mixed';
  const mk = MARKING[D.sp.def] || MARKING.mixed;
  const vs = mk.vs[rt] || 1;
  const others = out.filter(s => s.pid !== taker.pid);
  if (rt === 'short' || rt === 'edge') {
    if (m.detail) ev(m, kind === 'corner' ? 'corner' : 'fk', A.side, kind !== 'corner' ? C.freekickShort(m, A, taker.pid) : rt === 'short' ? C.cornerShort(m, A, taker.pid) : C.cornerEdge(m, A, taker.pid), false);
    const tq = P(m, taker.pid).a[rt === 'short' ? 'pas' : 'cro'];
    if (!chance((rt === 'short' ? 0.3 : 0.37) * (0.75 + 0.5 * tq / 100) * (A.spF || 1) / vs) || !others.length) {
      if (m.detail && chance(0.45)) ev(m, 'clear', D.side, C.cleared(m, D, weightedPick(onPitch(D), s => P(m, s.pid).a.hea).pid), false);
      return;
    }
    const shooter = rt === 'short'
      ? weightedPick(others, s => (SHOOT_W[s.role] + 0.3) * Math.pow(P(m, s.pid).a.fin / 50, 1.5))
      : weightedPick(others, s => ({ CM: 1.6, AM: 1.8, DM: 1, RM: 1, LM: 1 }[s.role] || 0.4) * Math.pow((P(m, s.pid).a.fin * 0.6 + P(m, s.pid).a.cmp * 0.4) / 50, 2));
    const defn = weightedPick(onPitch(D).filter(s => s.role !== 'GK'), s => UNIT_W[s.role][0] + 0.05);
    return shot(m, A, D, shooter, taker, rt === 'short' ? 'shortc' : 'edge', defn);
  }
  const R = ROUTINE[rt] || ROUTINE.mixed;
  if (m.detail) ev(m, kind === 'corner' ? 'corner' : 'fk', A.side, kind === 'corner' ? C.corner(m, A, taker.pid, rt) : C.freekickCross(m, A, taker.pid), false);
  // Aerial battle: our best six in the air for this routine against their six for their marking.
  const best6 = (t, f) => { const v = onPitch(t).filter(x => x.role !== 'GK').map(x => f(P(m, x.pid).a)).sort((a, b) => b - a).slice(0, 6); return v.reduce((a, b) => a + b, 0) / Math.max(1, v.length) * 0.6 + 8; };
  const air = best6(A, R.air) * (0.9 + 0.2 * P(m, taker.pid).a.cro / 100), dair = best6(D, mk.air);
  if (!chance(R.win * (air / Math.max(10, dair)) * (A.spF || 1) / vs)) {
    if (m.detail && chance(0.45)) ev(m, 'clear', D.side, C.cleared(m, D, weightedPick(onPitch(D), s => P(m, s.pid).a.hea).pid), false);
    return;
  }
  const header = weightedPick(others, s => (R.w[s.role] || R.other) * Math.pow(R.air(P(m, s.pid).a) / 50, 2) * markF(D, s.pid));
  if (!header) return;
  const defn = weightedPick(onPitch(D).filter(s => s.role !== 'GK'), s => UNIT_W[s.role][0] + 0.05);
  shot(m, A, D, header, taker, 'corner', defn, R.xg);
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

function shot(m, A, D, shooterSlot, creatorSlot, type, defSlot, mul = 1) {
  const sid = shooterSlot.pid, sp = P(m, sid), cf = cond(A, sid);
  const isHeader = type === 'header' || type === 'corner';
  const skill = (isHeader ? sp.a.hea * 0.6 + sp.a.str * 0.2 + sp.a.pos * 0.2 : sp.a.fin * 0.6 + sp.a.cmp * 0.25 + (type === 'dribble' ? sp.a.dri : sp.a.pos) * 0.15) * cf;
  let defSkill = 50;
  if (defSlot && defSlot.pid) {
    const d = P(m, defSlot.pid).a, dc = cond(D, defSlot.pid);
    defSkill = (isHeader ? d.hea * 0.5 + d.str * 0.2 + d.mar * 0.3 : d.mar * 0.4 + d.tac * 0.3 + d.pos * 0.3) * dc;
  }
  let xg = BASE_XG[type] * mul;
  // Closed down quickly, or forced onto his weaker foot.
  const oi = D.opp && D.opp[sid];
  if (oi === 'close') xg *= 0.88; else if (oi === 'weak' && sp.foot !== 'B' && !isHeader) xg *= 0.88; else if (oi === 'tight') xg *= 0.95;
  // The shooter-against-defender matchup: part of the real chance, but not something an xG model sees.
  const skillF = type === 'pen' ? 1 : Math.exp((eng(skill) - eng(defSkill)) / 55);
  xg *= skillF;
  if (type !== 'pen') {
    if (type === 'through') {
      const lineD = effTactics(m, D).line - 1;
      xg *= 1 + 0.25 * lineD * (sp.a.pac - 55) / 25;
    }
    if (creatorSlot && creatorSlot.pid) xg *= 0.85 + 0.3 * P(m, creatorSlot.pid).a[type === 'cross' || type === 'corner' || type === 'header' ? 'cro' : 'pas'] / 100;
  } else xg *= 0.9 + 0.2 * (sp.a.fin + sp.a.cmp) / 200;
  const tempo = effTactics(m, A).tempo - 1;
  xg *= 1 - 0.04 * tempo;
  // The defending side's roles: a sweeper keeper cleans up through balls but is caught out by long shots; stoppers
  // win headers but can be turned by runners.
  // Styles: patient sides make better chances, counters cut through sides that push up, direct balls find the
  // big man, a high press wins it near goal but leaves gaps, and a parked bus crowds the box.
  {
    const ta = effTactics(m, A), td = effTactics(m, D);
    if (ta.style === 'possession') xg *= 1.04;
    else if (ta.style === 'counter' && (type === 'through' || type === 'dribble')) {
      xg *= (1 + 0.07 * ((td.mentality - 2) + (td.line - 1))) * (0.9 + 0.2 * (A.fpac || 55) / 100) * (td.style === 'bus' ? 0.9 : td.style === 'possession' ? 1.1 : 1) * (td.lose === 'counterpress' ? 0.93 : 1);
    } else if (ta.style === 'direct' && (type === 'knock' || mul === 0.8)) xg *= 1.15 * (td.style === 'possession' || td.style === 'press' ? 1.1 : 1);
    else if (ta.style === 'press') xg *= 1.02;
    if (td.style === 'press' && type === 'through') xg *= 1.12;
    if (td.style === 'bus') xg *= 0.9;
  }
  const drx = D.rx || {};
  if (drx.sweeper) { if (type === 'through') xg *= 0.88; else if (type === 'long') xg *= 1.12; }
  if (drx.stopper) { if (isHeader || type === 'knock') xg *= 1 - 0.05 * drx.stopper; else if (type === 'through') xg *= 1 + 0.04 * drx.stopper; }
  xg = clamp(xg, 0.01, 0.85);
  // Expected goals as a real xG model sees it: the quality of the chance, not the skill of the man shooting.
  // A good finisher beats this number over a season; a poor one falls short.
  // A penalty is always worth the same, whoever takes it and however the sides are playing.
  const xgShown = type === 'pen' ? BASE_XG.pen : clamp(xg / skillF * XG_SCALE, 0.01, 0.95);
  if (type === 'pen') A.st.pens = (A.st.pens || 0) + 1;
  A.st.shots++; A.st.xg += xgShown;
  A.xg[sid] = (A.xg[sid] || 0) + xgShown;
  if (creatorSlot && creatorSlot.pid && creatorSlot.pid !== sid) A.xa[creatorSlot.pid] = (A.xa[creatorSlot.pid] || 0) + xgShown;
  const gkSlot = onPitch(D).find(s => s.role === 'GK');
  const gk = D.units.gk;
  const gkName = gkSlot ? gkSlot.pid : null;
  const big = xg >= 0.22;
  const blocked = type !== 'pen' && type !== 'freekick' && chance((isHeader ? 0.08 : 0.2) * Math.sqrt(D.units.def / Math.max(10, A.units.att)));
  const ctx = { A, D, sid, cid: creatorSlot ? creatorSlot.pid : null, did: defSlot ? defSlot.pid : null, gid: gkName, type, big, crole: creatorSlot ? creatorSlot.role : null };
  // The big chances from open play are described from the start of the move.
  let pre = '';
  if (big && m.detail && ['cross', 'header', 'through', 'dribble', 'cutback', 'knock'].includes(type) && chance(0.75)) {
    const st = onPitch(A).filter(s => s.role !== 'GK' && s.pid !== sid && s.pid !== ctx.cid && UNIT_W[s.role][1] >= 0.4);
    ctx.starter = st.length ? pick(st).pid : null;
    pre = buildup(m, A, ctx) + ' ';
  }
  ctx.pre = pre;
  if (blocked) {
    rate(D, ctx.did, 0.1);
    if (big || !m.detail || chance(0.7)) ev(m, 'block', A.side, pre + C.blocked(m, ctx), big, { sound: big ? 'ooh' : null });
    if (chance(CORNER.block)) setPiece(m, A, D, 'corner');
    return;
  }
  const onT = clamp(0.3 + xg * 0.8 + (eng(skill) - 60) / 250, 0.18, 0.9);
  if (!chance(onT)) {
    rate(A, sid, big ? -0.25 : -0.03);
    ctx.wood = type !== 'pen' && chance(big ? 0.15 : 0.06);
    // Not every speculative shot is described (it still counts in the match stats).
    if (big || ctx.wood || !m.detail || chance(0.7)) ev(m, 'miss', A.side, pre + C.miss(m, ctx), big || ctx.wood, { sound: ctx.wood ? 'groan' : big ? 'ooh' : null });
    return;
  }
  A.st.on++;
  // From the spot it is the taker against the keeper, close to the usual 78% at every level.
  const gkMod = type === 'pen' ? 1 : 1.22 * Math.exp((58 - gk) / 70);
  // About one open-play goal in 20 is ruled out for offside (goal()); the chance of beating the keeper allows for it.
  const pGoal = type === 'pen' ? clamp(0.78 + (skill - gk) / 500, 0.66, 0.88) / onT : clamp(xg / onT * gkMod * (OFFSIDE_TYPES.has(type) ? 1.064 : 1), 0.02, 0.96);
  if (chance(pGoal)) return goal(m, ctx);
  D.st.saves++;
  rate(D, gkName, big ? 0.4 : 0.15);
  rate(A, sid, 0.05);
  ctx.line = big && type !== 'pen' && ctx.did && chance(0.07);
  ev(m, 'save', A.side, pre + C.save(m, ctx), big || type === 'pen', { sound: big || type === 'pen' ? 'ooh' : null });
  if (chance(CORNER.save)) setPiece(m, A, D, 'corner');
}

const OFFSIDE_TYPES = new Set(['cross', 'header', 'through', 'cutback', 'knock']);
function goal(m, ctx) {
  const { A, D, sid, cid } = ctx;
  if (OFFSIDE_TYPES.has(ctx.type) && chance(0.06)) {
    A.st.offside++;
    ev(m, 'offgoal', A.side, (ctx.pre || '') + C.disallowed(m, A, sid), true, { sound: 'groan' });
    return;
  }
  for (const s of [0, 1]) m.lowest[s] = Math.min(m.lowest[s], m.score[s] - m.score[1 - s]);
  m.score[A.side]++;
  A.goals[sid] = (A.goals[sid] || 0) + 1;
  if (['corner', 'shortc', 'edge', 'freekick'].includes(ctx.type)) A.st.spg = (A.st.spg || 0) + 1;
  const assist = cid && chance(0.95) ? cid : null;
  if (assist) A.assists[assist] = (A.assists[assist] || 0) + 1;
  rate(A, sid, 1.0); rate(A, assist, 0.6);
  for (const s of onPitch(D)) rate(D, s.pid, s.role === 'GK' ? -0.35 : UNIT_W[s.role][0] > 0.5 ? -0.15 : -0.05);
  const diff = Math.abs(m.score[0] - m.score[1]), big = (clockMinute(m) >= 85 && diff <= 1) || A.goals[sid] === 3 || (m.cx && (m.cx.final || m.cx.derby) && diff <= 1);
  ev(m, 'goal', A.side, (ctx.pre || '') + C.goal(m, { ...ctx, cid: assist }), true, { sound: big ? 'goalbig' : 'goal', pid: sid, assist });
  m.dirty = true;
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
  const pScore = clamp(0.76 + (a.fin + a.cmp - 120) / 400 - (gkScore - 60) / 300 - (ps.taken[side] >= 5 ? 0.02 : 0), 0.5, 0.92);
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
  const out = [];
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
    out.push(ev(m, 'sub', t.side, C.sub(m, t, off, on, slot.role), true, { sound: 'sub' }));
  }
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

function aiManage(m, t) {
  if (m.phase !== 'play' || m.period > 2 && m.pmin !== 1) return;
  const min = clockMinute(m);
  const diff = (m.score[t.side] + (m.knockout ? m.knockout.agg[t.side] : 0)) - (m.score[1 - t.side] + (m.knockout ? m.knockout.agg[1 - t.side] : 0));
  // Tactical changes late on.
  if (m.period === 2 && m.pmin === 25) {
    if (diff < 0 && t.tactics.mentality < 3) { t.tactics.mentality = 3; m.dirty = true; if (m.detail) ev(m, 'tactic', t.side, C.goingForward(m, t), false); }
    else if (diff > 0 && t.tactics.mentality > 1) { t.tactics.mentality = 1; m.dirty = true; }
  }
  if (m.period === 2 && m.pmin === 38 && diff < 0) { t.tactics.mentality = 4; m.dirty = true; }
  const windows = m.period === 2 ? [15, 25, 33] : m.period === 3 ? [1] : [];
  if (!windows.includes(m.pmin) || !canSub(m, t)) return;
  const n = m.pmin === 15 ? (chance(0.5) ? 2 : 1) : m.pmin === 25 ? (chance(0.6) ? 2 : 1) : t.subsLeft;
  const candidates = onPitch(t).filter(s => s.role !== 'GK')
    .map(s => ({ s, need: (100 - t.energy[s.pid]) / 10 + (6.5 - t.rating[s.pid]) * 2 + (t.injured.has(s.pid) ? 10 : 0) }))
    .sort((a, b) => b.need - a.need);
  const subs = [];
  for (const { s, need } of candidates) {
    if (subs.length >= Math.min(n, t.subsLeft)) break;
    if (need < 3.2) break;
    // When chasing the game, bring on attackers for defenders.
    let role = s.role;
    if (diff < 0 && min >= 70 && UNIT_W[role][0] >= 0.5 && role !== 'CB') role = role.startsWith('R') ? 'RW' : role.startsWith('L') ? 'LW' : 'AM';
    const on = bestSubFor({ ...m }, { ...t, bench: t.bench.filter(x => !subs.some(y => y.on === x)) }, role, s.pid);
    if (!on) continue;
    subs.push({ off: s.pid, on, role });
  }
  if (subs.length) applySubs(m, t, subs);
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
        inj: t.injured.has(id), rating: Math.round(t.rating[id] * 10) / 10, energy: Math.round(t.energy[id]),
      };
    })),
  };
}
