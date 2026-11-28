import { rand, randInt, pick, normal, chance } from './rng.js';
import { NAMES, NAT_MIX } from './data/names.js';

export const POSITIONS = {
  GK: { name: 'Goalkeeper', group: 'GK' },
  CB: { name: 'Centre-back', group: 'DF' },
  FB: { name: 'Full-back', group: 'DF' },
  DM: { name: 'Defensive midfielder', group: 'MF' },
  CM: { name: 'Central midfielder', group: 'MF' },
  AM: { name: 'Attacking midfielder', group: 'MF' },
  W: { name: 'Winger', group: 'MF' },
  ST: { name: 'Striker', group: 'FW' },
};
export const POS_ORDER = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

const TEMPLATE_20 = ['GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'FB', 'FB', 'FB', 'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'W', 'W', 'ST', 'ST', 'ST'];
const EXTRA = ['GK', 'FB', 'W', 'CM', 'ST', 'CB'];

export function squadTemplate(size) {
  const t = TEMPLATE_20.slice();
  for (let i = 0; t.length < size; i++) t.push(EXTRA[i % EXTRA.length]);
  return t.slice(0, size);
}

function pickNat() {
  let r = rand();
  for (const [n, p] of NAT_MIX) { if ((r -= p) < 0) return n; }
  return 'ENG';
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function randomAge() {
  // Senior squads: mostly 19-33.
  const r = rand();
  if (r < 0.12) return randInt(17, 19);
  if (r < 0.88) return randInt(20, 30);
  return randInt(31, 35);
}

export function makePlayer(world, clubId, quality, pos, age) {
  const nat = pickNat();
  const pool = NAMES[nat];
  age = age ?? randomAge();
  // Younger players are a little below their eventual level; veterans have peaked.
  const ageAdj = age < 21 ? -(21 - age) * 1.5 : age > 31 ? -(age - 31) * 1.2 : 0;
  const ovr = clamp(Math.round(quality + ageAdj + normal() * 4), 5, 95);
  const growth = age <= 23 ? Math.max(0, Math.round((24 - age) * (1 + rand() * 2.2) + normal() * 3)) : 0;
  const pot = clamp(ovr + growth, ovr, 99);
  const id = world.nextPlayerId++;
  const p = { id, f: pick(pool.first), l: pick(pool.last), nat, pos, age, ovr, pot, club: clubId };
  world.players[id] = p;
  return p;
}

export function buildSquad(world, club, quality, size) {
  club.squad = [];
  for (const pos of squadTemplate(size)) club.squad.push(makePlayer(world, club.id, quality, pos).id);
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
  // An outfield player in goal is a big weakness.
  let sum = xi.reduce((s, p) => s + p.ovr, 0);
  if (!xi.some(p => p.pos === 'GK')) sum -= 15;
  return sum / 11;
}

// End-of-season ageing and development.
export function developPlayer(p) {
  p.age++;
  let d;
  if (p.age <= 21) d = (p.pot - p.ovr) * 0.28 + normal() * 2;
  else if (p.age <= 25) d = (p.pot - p.ovr) * 0.22 + normal() * 1.5;
  else if (p.age <= 29) d = normal() * 1.2;
  else if (p.age <= 31) d = -0.8 + normal() * 1.2;
  else if (p.age <= 33) d = -2 + normal() * 1.3;
  else d = -3.5 + normal() * 1.5;
  p.ovr = clamp(Math.round(p.ovr + d), 5, 99);
  if (p.ovr > p.pot) p.pot = p.ovr;
}

export function retires(p) {
  if (p.age >= 38) return true;
  if (p.age >= 33) return chance(0.12 + (p.age - 33) * 0.18);
  return false;
}

export function playerName(p) { return `${p.f} ${p.l}`; }
