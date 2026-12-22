// Player roles: how a player does the job in his position. A role changes which attributes count, how much he adds
// to defence, midfield, attack and finishing, and what kind of chances he makes or takes.
import { POSITIONS } from './players.js';

// add / mul: changes to the position's weights for [defence, midfield, attack, finishing].
// cross, through, long: changes to how often the team attacks that way.  cre: how likely he is to make a chance of a
// type; sho / head: to take a shot or a header.  press: extra pressing for the team.  drain: how fast he tires.
// cards: how often he is booked.  fit: the attributes that make a good one (none: the position's own).
export const ROLES = {
  gk: { name: 'Goalkeeper', pos: ['GK'], std: true,
    note: 'Stays on his line and concentrates on stopping shots and claiming crosses.' },
  sk: { name: 'Sweeper keeper', pos: ['GK'], fit: { ref: 2, han: 1, pos: 2, kic: 2, pac: 2, pas: 2, cmp: 2 }, sweeper: true,
    note: 'Comes off his line to sweep behind a high line, and starts attacks; now and then caught out by a long shot.' },
  cb: { name: 'Centre-back', pos: ['CB'], std: true,
    note: 'Holds his position in the back line, marks and heads the ball clear; the all-round choice.' },
  bpd: { name: 'Ball-playing defender', pos: ['CB'], fit: { tac: 2, mar: 2, pos: 2, pas: 3, vis: 2, cmp: 2 }, add: [-0.07, 0.08, 0, 0], buildUp: 1,
    note: 'Passes out from the back; adds to midfield, a little less solid.' },
  stp: { name: 'Stopper', pos: ['CB'], fit: { tac: 3, str: 3, hea: 3, mar: 1, pac: 1 }, stopper: true,
    note: 'Steps out to win the ball: strong against target men and crosses, weaker against quick runners in behind.' },
  fb: { name: 'Full-back', pos: ['RB', 'LB'], std: true,
    note: 'Defends his flank first and supports attacks now and then; a balanced choice.' },
  afb: { name: 'Attacking full-back', pos: ['RB', 'LB'], fit: { pac: 3, cro: 3, sta: 2, dri: 2, tac: 1 }, add: [-0.08, 0, 0.25, 0], cross: 0.15, cre: { cross: 1.3 },
    note: 'Overlaps and crosses; leaves space behind him.' },
  ifb: { name: 'Inverted full-back', pos: ['RB', 'LB'], fit: { pas: 3, tac: 2, pos: 2, vis: 2, cmp: 1 }, add: [0, 0.15, -0.25, 0], cross: -0.1, buildUp: 0.5,
    note: 'Steps into midfield with the ball; fewer crosses.' },
  wb: { name: 'Wing-back', pos: ['RWB', 'LWB'], std: true,
    note: 'Covers the whole flank, joining attacks and getting back to defend.' },
  dwb: { name: 'Defensive wing-back', pos: ['RWB', 'LWB'], fit: { tac: 3, mar: 2, pos: 2, pac: 2, sta: 2 }, add: [0.25, 0, -0.25, 0], cross: -0.1,
    note: 'Stays back to make a back five; less help going forward.' },
  hm: { name: 'Holding midfielder', pos: ['DM'], std: true,
    note: 'Sits in front of the defence, screens it and keeps passes simple.' },
  dlp: { name: 'Deep-lying playmaker', pos: ['DM'], fit: { pas: 3, vis: 3, cmp: 2, pos: 1 }, add: [-0.2, 0.15, 0.05, 0], through: 0.15, cre: { through: 1.5, long: 1.3 }, buildUp: 1,
    note: 'Dictates play from deep with long and through passes; protects the defence less.' },
  bw: { name: 'Ball-winner', pos: ['DM', 'CM'], fit: { tac: 3, wor: 3, sta: 2, str: 2, mar: 1 }, add: [0.1, 0, -0.1, 0], press: 0.12, cards: 1.3, drain: 1.1,
    note: 'Hunts the ball and breaks up play; tires and picks up cards.' },
  cm: { name: 'Central midfielder', pos: ['CM'], std: true,
    note: 'Does a bit of everything in the middle: passing, tackling and getting forward.' },
  b2b: { name: 'Box-to-box midfielder', pos: ['CM'], fit: { sta: 3, wor: 3, pas: 2, tac: 2, fin: 2 }, add: [0.05, -0.08, 0.05, 0.1], sho: 1.6, drain: 1.15,
    note: 'Gets into the box to score and back to defend; tires faster.' },
  pm: { name: 'Playmaker', pos: ['CM', 'AM'], fit: { pas: 3, vis: 3, cmp: 2, dri: 1 }, add: [-0.15, 0.02, 0.05, 0], through: 0.08, cre: { through: 1.4 },
    note: 'Looks for the killer pass; does little defending.' },
  am: { name: 'Attacking midfielder', pos: ['AM'], std: true,
    note: 'Plays between the lines behind the striker, creating chances and shooting from the edge of the box.' },
  ss: { name: 'Shadow striker', pos: ['AM'], fit: { fin: 3, cmp: 2, pos: 3, pac: 2, dri: 1 }, add: [0, -0.25, -0.1, 0.3], sho: 1.8, head: 1.3,
    note: 'Runs beyond the striker to score; creates less.' },
  wm: { name: 'Wide midfielder', pos: ['RM', 'LM'], std: true,
    note: 'Works up and down the flank, helping the full-back and supplying crosses.' },
  wf: { name: 'Wide forward', pos: ['RW', 'LW'], std: true,
    note: 'Attacks from the flank, mixing crosses with runs at goal.' },
  wg: { name: 'Winger', pos: ['RM', 'LM', 'RW', 'LW'], fit: { cro: 3, pac: 3, dri: 2, sta: 1 }, add: [-0.05, 0, 0.1, -0.05], cross: 0.2, cre: { cross: 1.4 },
    note: 'Stays wide to beat his man and cross.' },
  if: { name: 'Inside forward', pos: ['RM', 'LM', 'RW', 'LW'], fit: { fin: 3, dri: 3, pac: 2, cmp: 2 }, add: [-0.05, 0, -0.1, 0.15], cross: -0.15, sho: 1.6, inside: true,
    note: 'Cuts inside to shoot, best on his stronger foot from the opposite flank; fewer crosses.' },
  wp: { name: 'Wide playmaker', pos: ['RM', 'LM', 'RW', 'LW'], fit: { pas: 3, vis: 3, dri: 2, cmp: 1 }, add: [0, 0.2, -0.1, -0.1], through: 0.12, cre: { through: 1.4 },
    note: 'Drifts inside from the flank to create.' },
  st: { name: 'Striker', pos: ['ST'], std: true,
    note: 'The all-round centre-forward: mostly scores, but also heads, holds the ball up and helps a little in the build-up.' },
  poa: { name: 'Poacher', pos: ['ST'], fit: { fin: 4, pos: 3, cmp: 2, pac: 1 }, add: [0, -0.15, -0.15, 0.2], sho: 1.4,
    note: 'Lives in the box for chances; little part in the build-up.' },
  tm: { name: 'Target man', pos: ['ST'], fit: { hea: 4, str: 4, pos: 1, cmp: 1 }, add: [0, 0.1, -0.1, 0], head: 1.8, long: 0.35, target: true,
    note: 'Wins headers and holds the ball up; long balls and crosses aimed at him.' },
  dlf: { name: 'Deep-lying forward', pos: ['ST'], fit: { pas: 3, vis: 3, cmp: 2, fin: 2, dri: 1 }, add: [0, 0.25, 0, -0.2], cre: { through: 1.4, cutback: 1.2 },
    note: 'Drops in to link play and set others up.' },
  pf: { name: 'Pressing forward', pos: ['ST'], fit: { wor: 4, sta: 3, pac: 2, tac: 1, fin: 1 }, add: [0.08, 0, -0.05, -0.05], press: 0.05, drain: 1.15,
    note: 'Harries defenders and wins the ball high; tires faster.' },
};

// The skills that matter most in a role: its own list, or its position's for the standard roles.
export function keySkills(rk, n = 4) {
  const R = ROLES[rk], w = R.fit || POSITIONS[R.pos[0]].w;
  return Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

// Looked up many times in every match, so the answers are kept.
const FOR = {}, STD = {};
export function rolesFor(pos) { return FOR[pos] || (FOR[pos] = Object.entries(ROLES).filter(([, r]) => r.pos.includes(pos)).map(([k]) => k)); }
export function stdRole(pos) { return pos in STD ? STD[pos] : (STD[pos] = rolesFor(pos).find(k => ROLES[k].std)); }

// A player's score in a role, on the same scale as his rating in the position.
export function roleFitScore(p, pos, rk) {
  const R = ROLES[rk];
  const w = R && R.fit ? R.fit : POSITIONS[pos].w;
  let s = 0, t = 0;
  for (const k in w) { s += (p.a[k] ?? 40) * w[k]; t += w[k]; }
  let v = s / t;
  // An inside forward on the opposite flank to his stronger foot.
  if (R && R.inside && POSITIONS[pos].side && p.foot !== 'B' && p.foot !== POSITIONS[pos].side) v += 3;
  return v;
}
// How much better (or worse) he suits the role than the plain version of the position, in rating points.
export function roleEdge(p, pos, rk) {
  const std = stdRole(pos);
  return roleFitScore(p, pos, rk) - roleFitScore(p, pos, std);
}
export function fitWord(edge) { return edge >= 4 ? 'excellent' : edge >= 0 ? 'good' : edge >= -5 ? 'fair' : 'poor'; }
// On the pitch: a role he does not suit costs him (a role that suits him brings its own strengths, not a bonus).
export function roleFactor(p, pos, rk) { return 1 + Math.max(-12, Math.min(0, roleEdge(p, pos, rk))) / 300; }

// The staff's choice: the role that suits him best (the plain one unless another is clearly better).
export function bestRole(p, pos) {
  const std = stdRole(pos);
  let best = std, be = 3;
  for (const k of rolesFor(pos)) { if (k === std) continue; const e = roleEdge(p, pos, k); if (e > be) { be = e; best = k; } }
  return best;
}
// The role in use in a slot: the one chosen, if it fits the position, else the staff's choice.
export function slotRole(p, slot) {
  if (!p || !POSITIONS[slot.role]) return null;
  if (slot.pr && ROLES[slot.pr] && ROLES[slot.pr].pos.includes(slot.role)) return slot.pr;
  return bestRole(p, slot.role);
}
