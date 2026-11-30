// The North American league's SuperDraft: college players chosen in January, three rounds, in reverse order of
// the last season's overall table. Only clubs in full detail sign real players; the rest of the picks are
// reported. Our club picks from our own draft list, then the coaching staff's choice.
import { rescale } from './scale.js';
import { makePlayer, playerName, POSITIONS, squadTemplate } from './players.js';
import { rand, normal, pick, randInt } from './rng.js';
import { dayNumber } from './world.js';
import { namesFor } from './data/names2.js';
import { marketWage } from './money.js';

const CODE = 'USA';
export const ROUNDS = 3;
const ROSTER = 30;
const GEN_PICKS = 4;
export const draftDay = world => dayNumber(world.season + 1, 1, 9);
const publishDay = world => dayNumber(world.season, 12, 18);

function leagueClubs(world) {
  const L = world.lite && world.lite.c[CODE];
  if (!L) return [];
  return Object.values(L.clubs).filter(c => c.t === 0);
}
const detailed = world => Object.values(world.clubs).some(c => c.abroad === CODE && c.fin);
const ours = world => { const c = world.followed && world.clubs[world.followed]; return c && c.abroad === CODE ? c : null; };

// Worst record first; expansion clubs (no history) pick first of all.
export function draftOrder(world) {
  const pts = c => { const h = c.hist && c.hist[c.hist.length - 1]; return h ? h.pts / Math.max(1, h.n - 1) : -1; };
  return leagueClubs(world).sort((a, b) => pts(a) - pts(b) || a.str - b.str).map(c => c.id);
}

function prospect(world) {
  const pos = pick(squadTemplate(20));
  const p = makePlayer(world, 0, rescale(56) + normal() * 4, pos, randInt(20, 22));
  const nat = rand() < 0.8 ? 'USA' : rand() < 0.5 ? 'CAN' : null;
  if (nat) { const pl = namesFor(nat === 'CAN' ? 'USA' : nat); p.nat = nat; p.nat2 = null; p.f = pick(pl.first); p.l = pick(pl.last); }
  p.pot = Math.min(85, Math.max(p.pot, Math.round(p.ovr + 4 + rand() * 14)));
  p.draft = world.season + 1;
  return p;
}

// Mid-December: the list of eligible college players.
export function draftWeek(world) {
  if (!detailed(world)) return;
  const y = world.season + 1;
  const D = world.draft;
  if ((!D || D.y !== y) && world.date >= publishDay(world) && world.date < draftDay(world)) {
    if (D && !D.done) cleanup(world, D);
    const n = leagueClubs(world).length * ROUNDS + 12;
    const pool = [];
    for (let i = 0; i < n; i++) pool.push(prospect(world).id);
    world.draft = { y, pool, list: [], picks: [], done: false };
    if (ours(world)) world.news.unshift({ d: world.date, text: `The SuperDraft list is out: ${n} college players. Draw up our draft list on the Transfers page; the draft is in the middle of January.` });
    return;
  }
  if (D && D.y === y && !D.done && world.date >= draftDay(world)) runDraft(world, D);
}

function contractFor(world, p) {
  const wage = Math.max(1300, Math.round(marketWage(p) * 0.8 / 50) * 50);
  return { wage, end: world.season + 1 + (rand() < 0.5 ? 1 : 2), status: 'back' };
}

const score = p => p.pot * 0.6 + p.ovr * 0.4 + normal() * 2;

export function runDraft(world, D) {
  const order = draftOrder(world);
  const left = new Set(D.pool.filter(id => world.players[id] && !world.players[id].club));
  const me = ours(world);
  for (let r = 0; r < ROUNDS; r++) {
    order.forEach((cid, i) => {
      if (!left.size) return;
      const club = world.clubs[cid];
      if (club && club.squad.length >= ROSTER) { D.picks.push({ r, i, club: cid, pid: null }); return; }
      let pid = null;
      if (me && cid === me.id) pid = D.list.find(id => left.has(id)) ?? null;
      if (pid === null) pid = [...left].map(id => world.players[id]).filter(Boolean).sort((a, b) => score(b) - score(a))[0]?.id ?? null;
      if (pid === null) return;
      left.delete(pid);
      D.picks.push({ r, i, club: cid, pid, name: playerName(world.players[pid]) });
      if (club && club.fin) {
        const p = world.players[pid];
        p.club = cid; p.con = contractFor(world, p); p.jn = world.season; p.jd = world.date;
        // The best few picks are Generation players: off the salary budget until this first contract ends.
        if (D.picks.filter(x => x.pid !== null).length <= GEN_PICKS) p.ga = p.con.end;
        club.squad.push(pid);
      }
    });
  }
  // Players taken by clubs not in full detail, and those not drafted, leave the game.
  for (const pk of D.picks) if (pk.pid && !(world.clubs[pk.club] && world.clubs[pk.club].fin)) delete world.players[pk.pid];
  for (const pk of D.picks) if (pk.pid && world.players[pk.pid]) delete world.players[pk.pid].draft;
  for (const id of left) delete world.players[id];
  D.done = true;
  D.pool = [];
  const L = world.lite.c[CODE];
  const nm = id => (world.clubs[id] ? world.clubs[id].name : L.clubs[id] ? L.clubs[id].name : 'a club');
  const first = D.picks.find(x => x.pid !== null);
  if (me) {
    const mine = D.picks.filter(x => x.club === me.id && x.pid !== null);
    world.news.unshift({ d: world.date, text: `SuperDraft: ${first ? `${first.name} went first to ${nm(first.club)}. ` : ''}${mine.length ? `We took ${mine.map(x => `${x.name} (round ${x.r + 1}, pick ${x.i + 1})`).join(', ')}.` : 'We made no picks.'}` });
  } else if (first) world.news.unshift({ d: world.date, text: `SuperDraft: ${first.name} went first to ${nm(first.club)}.` });
}

function cleanup(world, D) { for (const id of D.pool || []) if (world.players[id] && !world.players[id].club) delete world.players[id]; }

// Our draft list: the order we want them in.
export function toggleDraft(world, pid) {
  const D = world.draft;
  if (!D || D.done) return '';
  const p = world.players[pid];
  if (D.list.includes(pid)) { D.list = D.list.filter(x => x !== pid); return `${playerName(p)} is off our draft list.`; }
  D.list.push(pid);
  return `${playerName(p)} is number ${D.list.length} on our draft list.`;
}
export function moveUp(world, pid) {
  const D = world.draft, i = D ? D.list.indexOf(pid) : -1;
  if (i <= 0) return '';
  [D.list[i - 1], D.list[i]] = [D.list[i], D.list[i - 1]];
  return `${playerName(world.players[pid])} is now number ${i} on our draft list.`;
}

// For the Transfers page of a club in this league.
export function draftSection(world, esc, estimateText) {
  const me = ours(world), D = world.draft;
  if (!me || !D || D.y !== world.season + 1) return '';
  if (D.done) {
    const mine = D.picks.filter(x => x.club === me.id && x.pid !== null);
    return `<h3>SuperDraft</h3><p>The draft is over. ${mine.length ? `We took ${mine.map(x => `${esc(x.name)} (round ${x.r + 1}, pick ${x.i + 1})`).join(', ')}.` : 'We made no picks.'}</p>`;
  }
  const order = draftOrder(world), at = order.indexOf(me.id);
  const pool = D.pool.map(id => world.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
  const row = p => `<li><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>, ${POSITIONS[p.pos].name.toLowerCase()}, ${p.age}, rating ${esc(estimateText(world, p))}
    <button type="button" data-draft="${p.id}">${D.list.includes(p.id) ? `Take ${esc(p.l)} off our list` : `Add ${esc(p.l)} to our list`}</button></li>`;
  const list = D.list.map(id => world.players[id]).filter(Boolean);
  return `<h3>SuperDraft</h3>
  <p>${ROUNDS} rounds in the middle of January. We pick ${at + 1} of ${order.length} in each round (the worst record picks first). We take the highest player still available on our list, then the staff's choice. Picks join on a one- or two-year deal.</p>
  <h4>Our draft list, ${list.length}</h4>
  ${list.length ? `<ol>${list.map((p, i) => `<li>${esc(playerName(p))}, ${POSITIONS[p.pos].name.toLowerCase()}${i ? ` <button type="button" data-draftup="${p.id}">Move ${esc(p.l)} up</button>` : ''}</li>`).join('')}</ol>` : '<p>Empty: the staff will choose.</p>'}
  <h4>Eligible college players, ${pool.length}</h4>
  <ul>${pool.map(row).join('')}</ul>`;
}
