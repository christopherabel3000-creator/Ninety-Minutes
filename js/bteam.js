// Our B team (Spain, Germany, Portugal, the Netherlands): moving players between the first team and the reserve
// side in the league pyramid.
//   - Sending one of our players down keeps him ours: we still pay his wages, he plays the B team's matches, and he
//     can be brought back at any time if he is under 23 (otherwise only while a window is open).
//   - The B team's own young players can be promoted to the first team on the same terms.
//   - Everyone we sent down comes back at the end of June, before contracts run out.
import { playerName } from './players.js';
import { windowFor } from './transfers.js';
import { dayNumber, dateOf } from './world.js';

export const FREE_AGE = 23; // under this age, players move between the sides at any time
const B_MAX = 30;

import { CFG } from './lite.js';

// Our club's B team at results level: { lc, code }. It may play in another league (MLS Next Pro).
export function bTeamLite(world, club) {
  if (!club || !club.abroad || !world.lite) return null;
  for (const [code, L] of Object.entries(world.lite.c)) {
    const bt = CFG[code] && CFG[code].bteams;
    if (!bt || (bt.parent ? bt.parent !== club.abroad : code !== club.abroad)) continue;
    const lc = Object.values(L.clubs).find(c => c.pa === club.id);
    if (lc) return { lc, code };
  }
  return null;
}
export function bTeamOf(world, club) {
  const x = bTeamLite(world, club);
  return x ? (world.clubs[x.lc.id] || null) : null;
}

const ours = world => world.followed && world.clubs[world.followed];
const canMoveNow = (world, p) => p.age < FREE_AGE || !!windowFor(world);

function move(world, p, from, to) {
  from.squad = from.squad.filter(id => id !== p.id);
  if (from.capt === p.id) from.capt = null;
  if (from.vice === p.id) from.vice = null;
  to.squad.push(p.id);
  p.club = to.id;
}

export function sendDown(world, p) {
  const c = ours(world), b = bTeamOf(world, c);
  if (!b || p.club !== c.id) return 'We have no B team to send him to.';
  if (p.loan) return 'He is on loan here; he cannot be sent to the B team.';
  if (!canMoveNow(world, p)) return `Players aged ${FREE_AGE} or over can only move between the sides while a window is open.`;
  const max = b.abroad === 'MNP' ? 35 : B_MAX;
  if (b.squad.length >= max) return `${b.name} already have ${max} players.`;
  move(world, p, c, b);
  p.bt = c.id;
  c.bsent = (c.bsent || []).concat([p.id]);
  return `${playerName(p)} goes to ${b.name}. We still pay his wages.`;
}

export function bringUp(world, p) {
  const c = ours(world), b = bTeamOf(world, c);
  if (!b || p.club !== b.id) return '';
  if (!canMoveNow(world, p)) return `Players aged ${FREE_AGE} or over can only move between the sides while a window is open.`;
  const sent = p.bt === c.id;
  move(world, p, b, c);
  delete p.bt;
  c.bsent = (c.bsent || []).filter(id => id !== p.id);
  return sent ? `${playerName(p)} is back with the first team.` : `${playerName(p)} is promoted from ${b.name} to the first team, on his current contract.`;
}

// Everyone we sent down comes back (end of June, or when we leave the club or the B team leaves full detail).
export function recallAll(world, parent, quiet = false) {
  if (!parent || !parent.bsent || !parent.bsent.length) return 0;
  let n = 0;
  for (const id of parent.bsent) {
    const p = world.players[id];
    if (!p || p.bt !== parent.id) continue;
    const from = world.clubs[p.club];
    if (from) { from.squad = from.squad.filter(x => x !== id); }
    if (!parent.squad.includes(id)) parent.squad.push(id);
    p.club = parent.id; delete p.bt; n++;
  }
  parent.bsent = [];
  if (n && !quiet && parent.id === world.followed) world.news.unshift({ d: world.date, text: `${n} ${n === 1 ? 'player' : 'players'} we sent to the B team ${n === 1 ? 'is' : 'are'} back with the first team for the end of the season.` });
  return n;
}

export function bTeamWeek(world) {
  const c = ours(world);
  if (!c || !c.bsent || !c.bsent.length) return;
  const end = dayNumber(dateOf(world.date).getUTCFullYear(), 6, 30);
  if (world.date >= end - 10 && world.date <= end) recallAll(world, c);
}

// For a player page.
export function bTeamPlayerBlock(world, p, esc) {
  const c = ours(world), b = bTeamOf(world, c);
  if (!b) return '';
  const when = canMoveNow(world, p) ? '' : ` (he is ${p.age}: only while a window is open)`;
  if (p.club === c.id && !p.loan) return `<div class="actions"><button type="button" data-bdown="${p.id}">Send ${esc(p.l)} to ${esc(b.name)}${when}</button></div>`;
  if (p.club === b.id) {
    return `<p>${p.bt === c.id ? `Playing for ${esc(b.name)}; we sent him down and still pay his wages.` : `A ${esc(b.name)} player.`}</p>
    <div class="actions"><button type="button" data-bup="${p.id}">${p.bt === c.id ? `Bring ${esc(p.l)} back to the first team` : `Promote ${esc(p.l)} to the first team`}${when}</button></div>`;
  }
  return '';
}
