// Squad registration for our club: the league squad list and the deadlines for continental lists.
//   - League: players aged 21 and over must be on the squad list to play league matches (25 in the top two
//     divisions, fewer lower down). The list can be changed only while a transfer window is open; a free agent
//     signed outside a window can be added if there is a place. Under-21s play without being listed.
//   - Continental: the list closes when the summer window shuts. Players who join after that cannot play in
//     continental matches until the knockout stage, when up to three newcomers may be added (UEFA's rule).
import { dayNumber } from './world.js';
import { playerName } from './players.js';

const LIMITS = [25, 25, 22, 22, 26];
export function listLimit(club) { return LIMITS[Math.min(club.abroad ? (club.lt ?? 0) : club.tier, LIMITS.length - 1)]; }
const senior = p => p && p.age >= 21;

// The followed club's list, created the first time it is needed with the best seniors.
export function ensureList(world, club) {
  if (!club || club.id !== world.followed) return null;
  const seniors = club.squad.map(id => world.players[id]).filter(senior);
  if (!club.reg) club.reg = seniors.sort((a, b) => b.ovr - a.ovr).slice(0, listLimit(club)).map(p => p.id);
  const inSquad = new Set(club.squad);
  club.reg = club.reg.filter(id => inSquad.has(id) && senior(world.players[id]));
  return club.reg;
}

export function isListed(world, club, p) {
  if (!senior(p)) return true;
  const reg = ensureList(world, club);
  return !reg || reg.includes(p.id);
}

// Seniors who cannot play league matches for us.
export function notListed(world, club) {
  const reg = ensureList(world, club);
  if (!reg) return new Set();
  const on = new Set(reg);
  return new Set(club.squad.filter(id => senior(world.players[id]) && !on.has(id)));
}

export function placesLeft(world, club) { return listLimit(club) - (ensureList(world, club) || []).length; }

// A new player at our club goes on the list if there is room (in a window, or a free agent at any time).
export function onJoin(world, club, p) {
  if (!club || club.id !== world.followed || !senior(p)) return '';
  const reg = ensureList(world, club);
  if (reg.includes(p.id)) return '';
  if (reg.length < listLimit(club)) { reg.push(p.id); return ''; }
  return `${playerName(p)} is not on the league squad list: all ${listLimit(club)} places are taken. Change the list while a window is open.`;
}

export function setListed(world, club, p, on, inWindow) {
  const reg = ensureList(world, club);
  if (!reg || !senior(p)) return 'Players under 21 do not need registering.';
  if (!inWindow) return 'The squad list can only be changed while a transfer window is open.';
  if (on) {
    if (reg.includes(p.id)) return '';
    if (reg.length >= listLimit(club)) return `The list is full: all ${listLimit(club)} places are taken. Take someone off first.`;
    reg.push(p.id);
    return `${playerName(p)} is registered. ${listLimit(club) - reg.length} places left.`;
  }
  club.reg = reg.filter(id => id !== p.id);
  return `${playerName(p)} is off the list. ${listLimit(club) - club.reg.length} places left.`;
}

// ---------- Continental deadlines ----------
const deadline = world => dayNumber(world.season, 9, 2);
const knockoutDay = world => dayNumber(world.season + 1, 2, 2);
export const KO_NEWCOMERS = 3;

// Players who joined after the summer list closed and are not (yet) allowed in continental matches.
export function lateForContinent(world, club) {
  const out = new Set();
  if (!club) return out;
  const dl = deadline(world);
  if (world.date < dl) return out;
  const late = club.squad.map(id => world.players[id]).filter(p => p && p.jd !== undefined && p.jd >= dl).sort((a, b) => a.jd - b.jd);
  const allowed = world.date >= knockoutDay(world) ? new Set(late.slice(0, KO_NEWCOMERS).map(p => p.id)) : new Set();
  for (const p of late) if (!allowed.has(p.id)) out.add(p.id);
  return out;
}

export function listText(world, club, inWindow) {
  const reg = ensureList(world, club);
  if (!reg) return '';
  const out = [...notListed(world, club)].map(id => world.players[id]);
  return `League squad list: ${reg.length} of ${listLimit(club)} places used by players aged 21 and over (under-21s need not be listed). ${inWindow ? 'You can change it until the window closes.' : 'It is fixed until the next window, though a free agent can fill an empty place.'}${out.length ? ` Not listed, so not available for league matches: ${out.map(playerName).join(', ')}.` : ''}`;
}
