// Each level of each country keeps its own standard over the decades. Every country is measured against its own
// league's real strength (never England's): a level that has drifted takes in slightly better or worse youngsters,
// and players still developing (25 or under) get a nudge of at most one point a year.
import { COUNTRY } from './world.js';
import { hooks } from './hooks.js';

const NONE = { a: 0, d: 0 };
const MIN_CLUBS = 6; // fewer clubs than this in detail say nothing about a whole league

// The target rating of the level a club plays at, in its own country.
export function levelQuality(c) {
  if (c.abroad) return hooks.levelQuality(c);
  const tier = COUNTRY.tiers[c.tier];
  return tier ? tier.quality : COUNTRY.feederQuality;
}
export function levelSpread(c) {
  return c.abroad ? hooks.levelSpread(c) : 2.5;
}
export function levelKey(c) { return c.abroad ? `${c.abroad}-${c.lt ?? 0}` : `ENG-${Math.min(c.tier, COUNTRY.tiers.length)}`; }
export function levelAdj(world, c) { return (world.lv && world.lv[levelKey(c)]) || NONE; }

const clamp = (v, m) => Math.max(-m, Math.min(m, v));

// Once a year: how far each level in detail stands from its target.
export function calibrate(world) {
  const g = {};
  for (const c of Object.values(world.clubs)) {
    if (!c.fin || c.nt || c.guest) continue;
    (g[levelKey(c)] = g[levelKey(c)] || []).push(c);
  }
  const was = world.lv || {};
  world.lv = {};
  for (const [k, cs] of Object.entries(g)) {
    if (cs.length < MIN_CLUBS) continue;
    const now = cs.reduce((s, c) => s + c.str, 0) / cs.length;
    // A best eleven stands about two points above its level's target rating.
    const want = !cs[0].abroad && world.target ? world.target[Math.min(cs[0].tier, world.target.length - 1)] : levelQuality(cs[0]) + 2;
    const err = want - now;
    world.lv[k] = { a: Math.round(clamp((was[k] ? was[k].a : 0) * 0.65 + err * 1.1, 6) * 100) / 100, d: Math.round(clamp(err * 0.5, 1) * 100) / 100 };
  }
}
