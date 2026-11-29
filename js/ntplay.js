// The national team we manage on the match day screen. For a match, both nations become temporary club-like
// sides in world.clubs (flag ntTemp): ours from the called-up squad, the opponent from its called-up squad if it
// is modelled, otherwise a generated squad of its strength (kept between matches, like continental guests).
// They are removed again before the world moves on (dropNtSides, from advanceDay) and are never saved.
import { COUNTRY } from './world.js';
import { randInt } from './rng.js';
import { NATION } from './data/nations.js';
import { compDays, matchesOn } from './comp.js';
import { makePlayer, squadTemplate } from './players.js';
import { natElo, eloOvr, nationName, natCompName, ensureSquad, fedStaff, ourYouthComp, ourYouthSquad, youthSquadFor, youthSideName, youthLimit, modelled, sidePriority } from './national.js';

export const ntClubId = code => `NT-${code}`;
export const isNtId = id => typeof id === 'string' && id.startsWith('NT-');
const job = world => (world.mgr && world.mgr.nt && !world.followed ? world.mgr.nt : null);

// Squad sizes and substitutions at international level.
export const NT_TIER = () => ({ ...COUNTRY.tiers[0], bench: 15, subs: 5, name: 'International' });

// Our national team's match on a day, or null.
export function ntUserMatch(world, day) {
  const j = job(world);
  if (!j || !world.intl) return null;
  const code = j.code;
  for (const comp of world.intl.comps) {
    if (comp.done || comp.youth) continue;
    const m = matchesOn(comp, day).find(x => x.h === code || x.a === code);
    if (m) return { day, nt: true, code, h: m.h, a: m.a, neutral: !!m.neutral, knockout: m.ko ? { ...m.ko, agg: (m.ko.agg || [0, 0]).slice() } : null, label: natCompName(comp.key), tier: NT_TIER() };
  }
  // A friendly already played (its day has been through the international engine) is not offered again.
  const f = world.intl.ntFriendly && world.intl.ntFriendly[day] && !(world.intl.friendly && world.intl.friendly[day]);
  if (f) { const fr = world.intl.ntFriendly[day]; return { day, nt: true, code, h: fr.h, a: fr.a, neutral: false, knockout: null, label: 'Friendly', tier: NT_TIER() }; }
  // Our youth sides (on a day without a senior match); if two play, the older side, and the staff take the other.
  let best = null;
  for (const comp of world.intl.comps) {
    if (comp.done || !ourYouthComp(world, comp)) continue;
    const m = matchesOn(comp, day).find(x => x.h === code || x.a === code);
    if (m && (!best || sidePriority(code, comp.key) < best.pr)) best = { pr: sidePriority(code, comp.key), comp, m };
  }
  if (best) {
    const { comp, m } = best;
    return { day, nt: true, youth: comp.key, code, h: m.h, a: m.a, neutral: !!m.neutral, knockout: m.ko ? { ...m.ko, agg: (m.ko.agg || [0, 0]).slice() } : null, label: `${natCompName(comp.key)}, ${youthSideName(code, comp.key)}`, tier: { ...NT_TIER(), bench: youthLimit(comp.key).size - 11 } };
  }
  return null;
}

// The next day (from today) with a match for our national team, or null.
export function nextNtDay(world) {
  const j = job(world);
  if (!j || !world.intl) return null;
  let best = Infinity;
  for (const comp of world.intl.comps) {
    if (comp.done || comp.youth) continue;
    for (const d of compDays(comp)) if (d >= world.date && d < best && matchesOn(comp, d).some(m => m.h === j.code || m.a === j.code)) best = d;
  }
  for (const k of Object.keys(world.intl.ntFriendly || {})) if (+k >= world.date && +k < best && !(world.intl.friendly && world.intl.friendly[k])) best = +k;
  for (const comp of world.intl.comps) {
    if (comp.done || !ourYouthComp(world, comp)) continue;
    for (const d of compDays(comp)) if (d >= world.date && d < best && matchesOn(comp, d).some(m => m.h === j.code || m.a === j.code)) best = d;
  }
  return best === Infinity ? null : best;
}

// Build the two sides for a match (idempotent).
export function ensureNtSides(world, mi) {
  if (mi.youth) return ensureYouthSides(world, mi);
  for (const code of [mi.h, mi.a]) {
    const id = ntClubId(code);
    if (world.clubs[id] && !world.clubs[id].ntYouth) continue;
    if (world.clubs[id]) dropOne(world, world.clubs[id]);
    const mine = code === mi.code;
    const sq = mine || (world.intl.squads[code] && world.intl.squads[code].pids.length >= 16) ? (mine ? ensureSquad(world, code) : world.intl.squads[code]) : null;
    const fed = world.intl.fed && world.intl.fed[code];
    const c = { id, ntTemp: true, nt: code, name: nationName(code), town: '', tier: 0, slot: -1, squad: [], academy: [], formation: '4-4-2', hist: [], staff: mine ? fedStaff(world, code) : (fed && fed.staff) || {}, rep: 0, lat: 0, lon: 0 };
    world.clubs[id] = c;
    if (sq) c.squad = sq.pids.filter(pid => world.players[pid]);
    else {
      // A generated squad for a nation whose players are not in the game.
      world.intl.ntGuests = world.intl.ntGuests || {};
      const keep = world.intl.ntGuests[code];
      if (keep) for (const p of keep) { world.players[p.id] = p; c.squad.push(p.id); }
      else {
        const q = eloOvr(natElo(world, code)) - 3;
        for (const pos of squadTemplate(23)) { const p = makePlayer(world, id, q, pos); p.nat = code; p.nat2 = null; p.guest = true; p.ntGuest = code; c.squad.push(p.id); }
      }
    }
  }
}

// Our youth side and its opponent: ours from the youth squad; the opponent from its young players if they are in
// the game, otherwise a generated squad a few points below its senior standard.
function ensureYouthSides(world, mi) {
  const L = youthLimit(mi.youth);
  for (const code of [mi.h, mi.a]) {
    const id = ntClubId(code), have = world.clubs[id];
    if (have && have.ntYouth === mi.youth) continue;
    if (have) dropOne(world, have);
    const mine = code === mi.code;
    const name = `${nationName(code)} ${youthSideName(code, mi.youth)}`;
    const c = { id, ntTemp: true, ntYouth: mi.youth, nt: code, gkey: `${code}-${mi.youth}`, name, town: '', tier: 0, slot: -1, squad: [], academy: [], formation: '4-4-2', hist: [], staff: mine ? fedStaff(world, code) : {}, rep: 0, lat: 0, lon: 0 };
    world.clubs[id] = c;
    const ps = mine ? ourYouthSquad(world, code, mi.youth) : modelled(world).includes(code) ? youthSquadFor(world, code, mi.youth.replace(/q$/, '')) : [];
    if (ps.length >= 16) { c.squad = ps.map(p => p.id); continue; }
    world.intl.ntGuests = world.intl.ntGuests || {};
    const keep = world.intl.ntGuests[c.gkey];
    if (keep) for (const p of keep) { world.players[p.id] = p; c.squad.push(p.id); }
    else {
      const q = eloOvr(natElo(world, code)) - (L.age >= 23 ? 6 : L.age >= 21 ? 8 : 10);
      for (const pos of squadTemplate(L.size)) { const p = makePlayer(world, id, q, pos, L.age - randInt(0, 2)); p.nat = code; p.nat2 = null; p.guest = true; p.ntGuest = code; c.squad.push(p.id); }
    }
  }
}

// Take the temporary sides out of the world (the generated opponents are kept for next time).
function dropOne(world, c) {
  const guests = c.squad.map(id => world.players[id]).filter(p => p && p.ntGuest);
  if (guests.length) {
    world.intl.ntGuests = world.intl.ntGuests || {};
    world.intl.ntGuests[c.gkey || c.nt] = guests;
    for (const p of guests) { p.cond = 100; p.inj = null; p.ban = 0; delete world.players[p.id]; }
    const keys = Object.keys(world.intl.ntGuests);
    if (keys.length > 16) delete world.intl.ntGuests[keys[0]];
  }
  delete world.clubs[c.id];
}
export function dropNtSides(world) {
  for (const c of Object.values(world.clubs)) if (c.ntTemp) dropOne(world, c);
}

// Hand the live match's result to the international engine, then let the day be played.
export function setNtResult(world, mi, r) {
  world.intl.ntOverride = { h: mi.h, a: mi.a, res: { hg: r.hg, ag: r.ag, et: r.et, pens: r.pens, winner: r.winner, players: r.players } };
}

export function nationOf(code) { return NATION[code]; }
