// Dual nationality and the rules for switching national teams (FIFA-style, simplified).
// A player can hold a second nationality (heritage links between countries). He can play for either nation until
// he plays a competitive senior match for one, which ties him to it. A tied player may switch once if he had at
// most three competitive caps, all before he turned 21, none at a finals tournament, and three years have passed
// since the last. A second nationality from the European Union also counts for foreign-player quotas.
import { rand } from './rng.js';
import { NATION } from './data/nations.js';

// [second nationality, share of players of the first nationality who hold it]
const LINKS = {
  ENG: [['IRL', 0.02], ['JAM', 0.015], ['NGA', 0.015], ['GHA', 0.01], ['SCO', 0.01], ['WAL', 0.006]],
  SCO: [['ENG', 0.05], ['IRL', 0.02]], WAL: [['ENG', 0.08]], NIR: [['IRL', 0.06], ['ENG', 0.04]], IRL: [['ENG', 0.08]],
  FRA: [['ALG', 0.03], ['MAR', 0.025], ['SEN', 0.02], ['CIV', 0.02], ['CMR', 0.015], ['COD', 0.015], ['MLI', 0.01], ['POR', 0.01], ['TUN', 0.01]],
  ESP: [['MAR', 0.015], ['ARG', 0.01], ['DOM', 0.008], ['EQG', 0.005]],
  GER: [['TUR', 0.04], ['POL', 0.015], ['CRO', 0.01], ['GHA', 0.008], ['KOS', 0.008]],
  NED: [['SUR', 0.04], ['MAR', 0.04], ['CUW', 0.015]], BEL: [['MAR', 0.04], ['COD', 0.04]],
  POR: [['BRA', 0.03], ['ANG', 0.02], ['CPV', 0.02]], SUI: [['KOS', 0.04], ['ALB', 0.03], ['SRB', 0.015], ['CRO', 0.015]],
  ITA: [['ARG', 0.015], ['BRA', 0.015]], AUT: [['TUR', 0.03], ['BIH', 0.02], ['SRB', 0.02]], SWE: [['BIH', 0.02], ['KOS', 0.01]],
  DEN: [['TUR', 0.01]], NOR: [['GHA', 0.008]], USA: [['MEX', 0.05], ['JAM', 0.01]], CAN: [['JAM', 0.03], ['ENG', 0.01]],
  ARG: [['ITA', 0.12], ['ESP', 0.06]], BRA: [['ITA', 0.06], ['POR', 0.05]], URU: [['ITA', 0.1], ['ESP', 0.08]],
  CHI: [['ESP', 0.03], ['ITA', 0.02]], VEN: [['ESP', 0.04], ['ITA', 0.03]], COL: [['ESP', 0.02]],
  ALG: [['FRA', 0.3]], MAR: [['FRA', 0.15], ['NED', 0.1], ['BEL', 0.08], ['ESP', 0.05]], TUN: [['FRA', 0.2]],
  SEN: [['FRA', 0.15]], CIV: [['FRA', 0.12]], CMR: [['FRA', 0.1]], COD: [['BEL', 0.12], ['FRA', 0.1]], MLI: [['FRA', 0.15]],
  JAM: [['ENG', 0.25]], SUR: [['NED', 0.5]], CUW: [['NED', 0.6]], TUR: [['GER', 0.12]], KOS: [['SUI', 0.15], ['ALB', 0.15]],
  ALB: [['KOS', 0.1], ['SUI', 0.05]], BIH: [['CRO', 0.1], ['AUT', 0.05]], MEX: [['USA', 0.1]], GHA: [['ENG', 0.08], ['GER', 0.03]],
  NGA: [['ENG', 0.08]], CPV: [['POR', 0.3]], ANG: [['POR', 0.15]], EQG: [['ESP', 0.3]], DOM: [['ESP', 0.1]],
};

// Give a player a second nationality (or none). `r` is a random number, from the game's generator by default.
export function assignDual(p, r = rand()) {
  p.nat2 = null;
  for (const [n2, share] of LINKS[p.nat] || []) {
    if (!NATION[n2]) continue;
    if ((r -= share) < 0) { p.nat2 = n2; return p; }
  }
  return p;
}

// For old saves: second nationalities from a hash of each player's id (no effect on the game's random numbers).
export function backfillDual(world) {
  if (world.dualV) return;
  for (const p of Object.values(world.players)) if (p.nat2 === undefined && !p.guest) {
    const h = Math.abs(Math.sin(p.id * 12.9898 + 78.233) * 43758.5453) % 1;
    assignDual(p, h);
  }
  world.dualV = 1;
}

export const natsOf = p => (p.nat2 && p.nat2 !== p.nat ? [p.nat, p.nat2] : [p.nat]);

// Can the player still switch from the nation he is tied to?
export function canSwitch(world, p) {
  if (!p.tied || p.switched || !p.nat2) return false;
  return (p.ccaps || 0) <= 3 && (p.ccapAge ?? 99) < 21 && !p.finCap && world.date - (p.ccapLast || 0) >= 3 * 365;
}
// Can he play for this nation now?
export function eligibleFor(world, p, code) {
  if (p.nat !== code && p.nat2 !== code) return false;
  return !p.tied || p.tied === code || canSwitch(world, p);
}
// Which of his nations would an untied dual national rather play for: the stronger one if he is good enough for
// it, otherwise the one more likely to pick him. `elo` and `level` come from national.js.
export function prefers(world, p, elo, level) {
  if (!p.nat2 || p.nat2 === p.nat) return p.nat;
  if (p.tied && !canSwitch(world, p)) return p.tied;
  const [a, b] = elo(p.nat) >= elo(p.nat2) ? [p.nat, p.nat2] : [p.nat2, p.nat];
  return p.ovr >= level(a) - 4 ? a : b;
}

// A competitive senior cap ties him (or completes a one-off switch).
export function noteCap(world, p, code, competitive, finals) {
  if (!competitive) return null;
  let msg = null;
  if (p.tied && p.tied !== code) { p.switched = true; msg = `${p.f} ${p.l} has switched to play for ${NATION[code] ? NATION[code].name : code}.`; }
  if (p.tied !== code) { p.tied = code; p.ccaps = 0; p.ccapAge = p.age; }
  p.ccaps = (p.ccaps || 0) + 1;
  p.ccapAge = Math.max(p.ccapAge ?? p.age, p.age);
  p.ccapLast = world.date;
  if (finals) p.finCap = true;
  return msg;
}

// A line for the player page.
export function nationalityText(world, p, name) {
  if (!p.nat2) return name(p.nat);
  let s = `${name(p.nat)} and ${name(p.nat2)}`;
  if (p.tied) s += canSwitch(world, p) ? ` (has played for ${name(p.tied)}, but could still switch)` : ` (tied to ${name(p.tied)})`;
  else s += ' (can play for either)';
  return s;
}
