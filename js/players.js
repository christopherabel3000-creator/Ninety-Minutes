import { initTraining } from './homegrown.js';
import { assignDual } from './dual.js';
import { homeNat } from './foreign.js';
import { rand, randInt, pick, normal, chance } from './rng.js';
export { normal };
import { NAMES, NAT_MIX } from './data/names.js';
import { namesFor } from './data/names2.js';

// ---------- Attributes (1-100) ----------

export const ATTRS = {
  pac: 'Pace', sta: 'Stamina', str: 'Strength',
  pas: 'Passing', vis: 'Vision', cro: 'Crossing', dri: 'Dribbling', fin: 'Finishing', hea: 'Heading',
  tac: 'Tackling', mar: 'Marking', pos: 'Positioning', cmp: 'Composure', wor: 'Work rate',
  ref: 'Reflexes', han: 'Handling', aer: 'Command of area', kic: 'Kicking',
};
export const OUTFIELD = ['pac', 'sta', 'str', 'pas', 'vis', 'cro', 'dri', 'fin', 'hea', 'tac', 'mar', 'pos', 'cmp', 'wor'];
export const GK_ATTRS = ['ref', 'han', 'aer', 'kic'];
export const ATTR_ORDER = [...OUTFIELD, ...GK_ATTRS];

// ---------- Positions ----------
// Each position has a family (for familiarity) and the attributes that matter there.

export const POSITIONS = {
  GK: { name: 'Goalkeeper', short: 'GK', fam: 'GK', group: 'GK', w: { ref: 35, han: 25, aer: 15, pos: 15, cmp: 5, kic: 5 } },
  CB: { name: 'Centre-back', short: 'CB', fam: 'CB', group: 'DF', w: { tac: 20, mar: 20, hea: 17, pos: 15, str: 12, pac: 8, cmp: 5, pas: 3 } },
  RB: { name: 'Right-back', short: 'RB', fam: 'FB', side: 'R', group: 'DF', w: { tac: 16, mar: 12, pac: 17, pos: 12, cro: 12, sta: 12, wor: 9, pas: 10 } },
  LB: { name: 'Left-back', short: 'LB', fam: 'FB', side: 'L', group: 'DF', w: { tac: 16, mar: 12, pac: 17, pos: 12, cro: 12, sta: 12, wor: 9, pas: 10 } },
  RWB: { name: 'Right wing-back', short: 'RWB', fam: 'WB', side: 'R', group: 'DF', w: { pac: 17, cro: 17, sta: 15, wor: 10, tac: 12, dri: 10, mar: 7, pas: 12 } },
  LWB: { name: 'Left wing-back', short: 'LWB', fam: 'WB', side: 'L', group: 'DF', w: { pac: 17, cro: 17, sta: 15, wor: 10, tac: 12, dri: 10, mar: 7, pas: 12 } },
  DM: { name: 'Defensive midfielder', short: 'DM', fam: 'DM', group: 'MF', w: { tac: 20, pos: 17, mar: 12, pas: 15, wor: 12, sta: 9, str: 8, vis: 7 } },
  CM: { name: 'Central midfielder', short: 'CM', fam: 'CM', group: 'MF', w: { pas: 22, vis: 15, wor: 13, sta: 12, tac: 10, dri: 8, cmp: 10, pos: 5, fin: 5 } },
  RM: { name: 'Right midfielder', short: 'RM', fam: 'WM', side: 'R', group: 'MF', w: { cro: 18, pac: 16, sta: 14, dri: 14, pas: 14, wor: 12, tac: 6, vis: 6 } },
  LM: { name: 'Left midfielder', short: 'LM', fam: 'WM', side: 'L', group: 'MF', w: { cro: 18, pac: 16, sta: 14, dri: 14, pas: 14, wor: 12, tac: 6, vis: 6 } },
  AM: { name: 'Attacking midfielder', short: 'AM', fam: 'AM', group: 'MF', w: { vis: 20, pas: 20, dri: 17, fin: 14, cmp: 14, pac: 7, pos: 8 } },
  RW: { name: 'Right winger', short: 'RW', fam: 'W', side: 'R', group: 'FW', w: { pac: 20, dri: 22, cro: 16, fin: 14, cmp: 10, vis: 8, pas: 10 } },
  LW: { name: 'Left winger', short: 'LW', fam: 'W', side: 'L', group: 'FW', w: { pac: 20, dri: 22, cro: 16, fin: 14, cmp: 10, vis: 8, pas: 10 } },
  ST: { name: 'Striker', short: 'ST', fam: 'ST', group: 'FW', w: { fin: 28, cmp: 15, pos: 15, hea: 12, pac: 12, str: 10, dri: 8 } },
};
export const POS_ORDER = ['GK', 'CB', 'RB', 'LB', 'RWB', 'LWB', 'DM', 'CM', 'RM', 'LM', 'AM', 'RW', 'LW', 'ST'];

// How well a player knows a position, by family.
const RELATED = {
  CB: ['DM', 'FB'], FB: ['WB', 'CB'], WB: ['FB', 'WM'], DM: ['CM', 'CB'], CM: ['DM', 'AM'],
  WM: ['W', 'WB', 'CM'], AM: ['CM', 'ST', 'W'], W: ['WM', 'AM', 'ST'], ST: ['AM', 'W'], GK: [],
};

export function familiarity(p, role) {
  if (role === p.pos || role === p.pos2 || (p.extra && p.extra.includes(role))) return 1;
  const R = POSITIONS[role], N = POSITIONS[p.pos];
  if (R.fam === 'GK' || N.fam === 'GK') return 0.35;
  if (R.fam === N.fam) return p.foot === 'B' ? 0.97 : 0.92; // other side
  const second = p.pos2 ? POSITIONS[p.pos2] : null;
  if (second && second.fam === R.fam) return 0.93;
  if (RELATED[N.fam].includes(R.fam)) {
    // Sided positions on the player's natural side are easier.
    if (R.side && N.side && R.side !== N.side && p.foot !== 'B') return 0.85;
    return 0.9;
  }
  return 0.75;
}

export function roleScore(p, role) {
  const w = POSITIONS[role].w;
  let s = 0, t = 0;
  for (const k in w) { s += p.a[k] * w[k]; t += w[k]; }
  return s / t;
}

// A player's rating in a position: attributes for that job times how well he knows it.
export function ratingAt(p, role) {
  return Math.round(roleScore(p, role) * familiarity(p, role));
}

// ---------- Squads ----------

const TEMPLATE_20 = ['GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'RB', 'LB', 'FB', 'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'RW', 'LW', 'ST', 'ST', 'ST'];
const EXTRA = ['GK', 'WIDE', 'CM', 'ST', 'CB', 'WIDE'];

export function squadTemplate(size) {
  const t = TEMPLATE_20.slice();
  for (let i = 0; t.length < size; i++) t.push(EXTRA[i % EXTRA.length]);
  return t.slice(0, size);
}

// Resolve template codes into a real position.
function resolvePos(code) {
  if (code === 'FB') return pick(['RB', 'LB', 'RWB', 'LWB', 'RB', 'LB']);
  if (code === 'WIDE') return pick(['RW', 'LW', 'RM', 'LM']);
  if (code === 'RW') return chance(0.25) ? 'RM' : 'RW';
  if (code === 'LW') return chance(0.25) ? 'LM' : 'LW';
  return code;
}

// Squad-planning group for a template code or a real position (wide players and full-backs pooled).
export function squadKey(code) {
  if (code === 'FB' || code === 'WIDE') return code === 'FB' ? 'FB' : 'W';
  const fam = POSITIONS[code].fam;
  return fam === 'WM' ? 'W' : fam === 'WB' ? 'FB' : fam;
}

function pickNat() {
  let r = rand();
  for (const [n, p] of NAT_MIX) { if ((r -= p) < 0) return n; }
  return 'ENG';
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function randomAge() {
  const r = rand();
  if (r < 0.12) return randInt(17, 19);
  if (r < 0.88) return randInt(20, 30);
  return randInt(31, 35);
}

const SECOND = {
  CB: ['DM', 'RB', 'LB'], RB: ['RWB', 'RM', 'CB'], LB: ['LWB', 'LM', 'CB'], RWB: ['RB', 'RM'], LWB: ['LB', 'LM'],
  DM: ['CM', 'CB'], CM: ['DM', 'AM', 'RM', 'LM'], RM: ['RW', 'RWB', 'CM'], LM: ['LW', 'LWB', 'CM'],
  AM: ['CM', 'ST', 'RW', 'LW'], RW: ['LW', 'RM', 'ST', 'AM'], LW: ['RW', 'LM', 'ST', 'AM'], ST: ['AM', 'RW', 'LW'],
};

// Build attributes so the player's rating in his natural position comes out at `target`.
function makeAttributes(pos, target, age) {
  const a = {};
  const w = POSITIONS[pos].w;
  const isGK = pos === 'GK';
  for (const k of ATTR_ORDER) {
    let base;
    if (isGK) base = GK_ATTRS.includes(k) || k === 'pos' || k === 'cmp' ? target : target - 30;
    else if (GK_ATTRS.includes(k)) base = randInt(5, 20);
    else base = w[k] ? target + 2 : target - 12;
    a[k] = base + normal() * (w[k] ? 7 : 10);
  }
  // Age shapes the profile: young players are quicker, veterans read the game better.
  if (age <= 22) { a.pac += 3; a.sta += 2; a.pos -= 3; a.cmp -= 3; }
  if (age >= 30) { a.pac -= (age - 29) * 1.5; a.sta -= (age - 29); a.pos += 3; a.cmp += 3; a.vis += 2; }
  const p = { a, pos };
  const diff = target - roleScore(p, pos);
  for (const k of ATTR_ORDER) {
    if (isGK || !GK_ATTRS.includes(k)) a[k] += diff;
    a[k] = clamp(Math.round(a[k]), 1, 99);
  }
  return a;
}

export function makePlayer(world, clubId, quality, code, age) {
  const nat = pickNat();
  const pool = NAMES[nat];
  age = age ?? randomAge();
  const pos = resolvePos(code);
  const ageAdj = age < 21 ? -(21 - age) * 1.5 : age > 31 ? -(age - 31) * 1.2 : 0;
  const ovr = clamp(Math.round(quality + ageAdj + normal() * 4), 5, 95);
  // A youngster's natural potential: what he lacks for his age, a little more, and a spread of talent.
  const growth = age <= 23 ? Math.max(0, Math.round((age < 21 ? (21 - age) * 1.5 : 0) + (24 - age) * 0.5 + normal() * 4)) : 0;
  const side = POSITIONS[pos].side;
  const foot = chance(0.1) ? 'B' : side ? (chance(0.85) ? side : (side === 'R' ? 'L' : 'R')) : (chance(0.75) ? 'R' : 'L');
  const pos2 = pos !== 'GK' && chance(0.45) ? pick(SECOND[pos]) : null;
  const id = world.nextPlayerId++;
  const p = {
    id, f: pick(pool.first), l: pick(pool.last), nat, pos, pos2, foot, age, a: makeAttributes(pos, ovr, age), ovr: 0, pot: 0, club: clubId,
    // Fitness, sharpness and morale out of 100; injury proneness is hidden.
    cond: 100, sharp: 60, mor: 60, inj: null, ban: 0, yel: 0, prone: Math.round((0.7 + rand() * 0.6) * 100) / 100, extra: [],
    st: newStats(), car: { apps: 0, g: 0 }, train: '', learn: null,
  };
  p.ovr = Math.round(roleScore(p, pos));
  p.pot = clamp(p.ovr + growth, p.ovr, 99);
  // A player made for a club abroad (a youngster, a squad filler) is from that country.
  const home = clubId && world.clubs[clubId] && world.clubs[clubId].abroad;
  if (home) { const pl = namesFor(home); p.nat = homeNat(home); p.f = pick(pl.first); p.l = pick(pl.last); }
  assignDual(p);
  initTraining(world, p, clubId && world.clubs[clubId]);
  world.players[id] = p;
  return p;
}

export function buildSquad(world, club, quality, size) {
  club.squad = [];
  for (const code of squadTemplate(size)) club.squad.push(makePlayer(world, club.id, quality, code).id);
}

// Club strength: average rating of the best XI in a 4-4-2 shape.
export function clubStrength(world, club) {
  const ps = club.squad.map(id => world.players[id]).sort((a, b) => b.ovr - a.ovr);
  const used = new Set();
  const take = (filter, n) => {
    const out = [];
    for (const p of ps) { if (out.length >= n) break; if (!used.has(p.id) && filter(p)) { out.push(p); used.add(p.id); } }
    return out;
  };
  const g = p => POSITIONS[p.pos].group;
  const xi = [
    ...take(p => p.pos === 'GK', 1),
    ...take(p => p.pos === 'CB', 2),
    ...take(p => g(p) === 'DF', 2),
    ...take(p => g(p) === 'MF', 4),
    ...take(p => g(p) === 'FW', 2),
  ];
  while (xi.length < 11) { const extra = take(p => p.pos !== 'GK', 1); if (!extra.length) break; xi.push(...extra); }
  if (!xi.length) return 20;
  let sum = xi.reduce((s, p) => s + p.ovr, 0);
  if (!xi.some(p => p.pos === 'GK')) sum -= 15;
  return sum / 11;
}

export function newStats() { return { apps: 0, sub: 0, min: 0, g: 0, a: 0, xg: 0, xa: 0, rs: 0, y: 0, r: 0 }; }

// ---------- Development ----------

const PHYS = ['pac', 'sta', 'str'];
const MENTAL = ['vis', 'pos', 'cmp', 'wor'];

// The yearly part of development: birthdays. Growth and decline happen week by week in training (squad.js).
export function ageOneYear(p) { p.age++; }

// How much a player's overall level should move in a year at his age (before training effects). `edge` is what his
// club's training adds to, or takes from, the level he can reach (see trainEdge in club.js): with the best coaches
// and training ground a player goes past his natural potential; with poor ones he never quite gets there.
export function yearlyTrend(p, edge = 0) {
  const gap = Math.min(98, p.pot + edge) - p.ovr;
  if (p.age <= 21) return Math.max(0, gap) * 0.28;
  if (p.age <= 25) return Math.max(0, gap) * 0.22;
  if (p.age <= 29) return gap > 0 ? gap * 0.15 : Math.max(-0.4, gap * 0.12);
  if (p.age <= 31) return -0.8;
  if (p.age <= 33) return -2;
  return -3.5;
}

export function recomputeOvr(p) {
  p.ovr = Math.round(roleScore(p, p.pos));
}

export function retires(p) {
  if (p.age >= 38) return true;
  if (p.age >= 33) return chance(0.12 + (p.age - 33) * 0.18);
  return false;
}

export function playerName(p) { return `${p.f} ${p.l}`; }
export function shortName(p) { return p.l; }
