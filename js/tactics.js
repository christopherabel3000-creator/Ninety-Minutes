import { matchLimits, limitCounts } from './foreign.js';
import { POSITIONS, ratingAt } from './players.js';
import { pick, rand } from './rng.js';

// Formations list positions from the goalkeeper forward, right side before left.
export const FORMATIONS = {
  '4-4-2': ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'ST', 'ST'],
  '4-3-3': ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'DM', 'CM', 'RW', 'ST', 'LW'],
  '4-2-3-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'DM', 'RW', 'AM', 'LW', 'ST'],
  '4-1-4-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'RM', 'CM', 'CM', 'LM', 'ST'],
  '4-4-1-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'AM', 'ST'],
  '4-3-1-2': ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'DM', 'CM', 'AM', 'ST', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'RWB', 'CM', 'DM', 'CM', 'LWB', 'ST', 'ST'],
  '3-4-3': ['GK', 'CB', 'CB', 'CB', 'RWB', 'CM', 'CM', 'LWB', 'RW', 'ST', 'LW'],
  '5-3-2': ['GK', 'RWB', 'CB', 'CB', 'CB', 'LWB', 'CM', 'DM', 'CM', 'ST', 'ST'],
  '5-4-1': ['GK', 'RWB', 'CB', 'CB', 'CB', 'LWB', 'RM', 'CM', 'CM', 'LM', 'ST'],
  '4-5-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'CM', 'LM', 'ST'],
  '4-2-2-2': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'DM', 'AM', 'AM', 'ST', 'ST'],
  '4-3-2-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'DM', 'CM', 'AM', 'AM', 'ST'],
  '3-4-2-1': ['GK', 'CB', 'CB', 'CB', 'RWB', 'CM', 'CM', 'LWB', 'AM', 'AM', 'ST'],
  '3-4-1-2': ['GK', 'CB', 'CB', 'CB', 'RWB', 'CM', 'CM', 'LWB', 'AM', 'ST', 'ST'],
};
// Names as shown (the formation's key stays the same in saves).
export const FORMATION_LABEL = { '4-3-1-2': '4-3-1-2 (diamond)', '4-3-2-1': '4-3-2-1 (Christmas tree)', '4-2-2-2': '4-2-2-2 (box midfield)' };
export const formationLabel = f => FORMATION_LABEL[f] || f;
export const FORMATION_NAMES = Object.keys(FORMATIONS);

export const TACTIC_OPTIONS = {
  mentality: { label: 'Mentality', values: ['Very defensive', 'Defensive', 'Balanced', 'Attacking', 'Very attacking'], def: 2 },
  press: { label: 'Pressing', values: ['Stand off', 'Normal', 'Press high'], def: 1 },
  line: { label: 'Defensive line', values: ['Deep', 'Normal', 'High'], def: 1 },
  tempo: { label: 'Tempo', values: ['Patient', 'Normal', 'Fast'], def: 1 },
  width: { label: 'Width', values: ['Narrow', 'Normal', 'Wide'], def: 1 },
};

export function defaultTactics() {
  const t = {};
  for (const k in TACTIC_OPTIONS) t[k] = TACTIC_OPTIONS[k].def;
  return t;
}

export function randomFormation() {
  const w = [['4-4-2', 4], ['4-3-3', 3], ['4-2-3-1', 4], ['4-1-4-1', 2], ['4-4-1-1', 2], ['3-5-2', 2], ['5-3-2', 1], ['3-4-3', 1], ['4-3-1-2', 1], ['3-4-2-1', 1], ['4-2-2-2', 0.5], ['4-3-2-1', 0.5], ['4-5-1', 0.5], ['3-4-1-2', 0.5]];
  let r = rand() * w.reduce((s, x) => s + x[1], 0);
  for (const [f, n] of w) if ((r -= n) < 0) return f;
  return '4-4-2';
}

// Matchday bench size and substitutions by level (real 2026-27 rules).
export function benchRules(tier) {
  return { bench: tier.bench ?? 7, subs: tier.subs ?? 5, windows: 3 };
}

// Choose the best available player for each position. Scarce positions are filled first,
// and a player is only moved from his best position if the team gains overall.
export function autoPick(world, club, formation, unavailable = new Set(), benchSize = 7) {
  const roles = FORMATIONS[formation];
  const pool = club.squad.map(id => world.players[id]).filter(p => !unavailable.has(p.id));
  const slots = roles.map(role => ({ role, pid: null }));
  const order = roles.map((r, i) => i).sort((a, b) => scarcity(roles[a]) - scarcity(roles[b]));
  const used = new Set();
  // Foreign-player limits for the matchday squad and the pitch, where the club's country has them.
  const lim = club.id ? matchLimits(world, club) : null;
  const isF = p => lim && limitCounts(world, club, p);
  let fOn = 0;
  for (const i of order) {
    let best = null, bestScore = -1;
    for (const p of pool) {
      if (used.has(p.id)) continue;
      if (isF(p) && fOn >= lim.pitch) continue;
      const here = ratingAt(p, slots[i].role);
      // Prefer players whose best position this is, so others are kept for their own spots;
      // tired players are rested when there is a fresher option of similar quality.
      const fresh = 0.82 + 0.18 * (p.cond ?? 100) / 100;
      const score = here * fresh - Math.max(0, p.ovr - here) * 0.15;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (best) { slots[i].pid = best.id; used.add(best.id); if (isF(best)) fOn++; }
  }
  // Improve by swapping pairs if the total goes up.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = world.players[slots[i].pid], b = world.players[slots[j].pid];
      if (!a || !b) continue;
      const now = ratingAt(a, slots[i].role) + ratingAt(b, slots[j].role);
      const swap = ratingAt(b, slots[i].role) + ratingAt(a, slots[j].role);
      if (swap > now) { slots[i].pid = b.id; slots[j].pid = a.id; }
    }
  }
  let fRoom = lim ? lim.squad - fOn : Infinity;
  const rest = pool.filter(p => !used.has(p.id)).sort((a, b) => b.ovr - a.ovr).filter(p => !isF(p) || fRoom-- > 0);
  const bench = [];
  const gk = rest.find(p => p.pos === 'GK');
  if (gk && benchSize > 0) bench.push(gk.id);
  // Cover each part of the team on the bench, then the best of the rest.
  for (const grp of ['DF', 'MF', 'FW']) {
    const p = rest.find(x => POSITIONS[x.pos].group === grp && !bench.includes(x.id));
    if (p && bench.length < benchSize) bench.push(p.id);
  }
  for (const p of rest) { if (bench.length >= benchSize) break; if (!bench.includes(p.id) && p.pos !== 'GK') bench.push(p.id); }
  return { formation, slots, bench };
}

function scarcity(role) {
  return { GK: 0, ST: 1, CB: 2, DM: 3, AM: 4, RB: 5, LB: 5, RWB: 6, LWB: 6, RW: 7, LW: 7, RM: 8, LM: 8, CM: 9 }[role] ?? 10;
}

// Re-map the players already on the pitch to a new formation.
export function reshape(world, players, formation) {
  const roles = FORMATIONS[formation];
  const fake = { squad: players.filter(Boolean) };
  const pickd = autoPick(world, fake, formation, new Set(), 0);
  return pickd.slots.map((s, i) => ({ role: roles[i], pid: s.pid }));
}

export { pick };
