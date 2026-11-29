// The North American league's Re-Entry Draft, run after contracts end (here in early July, after the season).
//   - Eligible: players aged 22 or over with at least a year at a club in the league whose contracts have run out.
//     They do not become free agents straight away.
//   - Stage 1, a week later: in reverse order of the table, each club may select a player or pass; a club that
//     passes is out of the stage, which goes on until everyone has passed. A Stage 1 pick must be offered at least
//     his last wage, and joins at it. A club cannot select its own former player.
//   - Stage 2, a week after that: the same with those left, except that the pick only gives the club seven days to
//     agree a contract with him. A club can take its own former player only once every other club has passed.
//   - Anyone left becomes a free agent.
import { playerName } from './players.js';
import { isMLS, plan, rosterOf, ROSTER } from './mls.js';
import { completeTransfer, playerDemand, makeFreeAgent } from './transfers.js';
import { draftOrder } from './draft.js';
import { money } from './money.js';

const GAP = 7;
const say = (world, text) => world.news.unshift({ d: world.date, text });

export function eligibleForReentry(world, club, p) {
  return isMLS(club) && p.age >= 22 && p.age < 35 && p.jd !== undefined && world.date - p.jd >= 365;
}
// Called on contract day in place of making him a free agent.
export function enterReentry(world, club, p, wage) {
  p.club = 0;
  p.reent = { from: club.id, wage, stage: 1, on: world.date + GAP };
  world.reentry = (world.reentry || []).concat([p.id]);
  world.reentryList = world.reentryList || [];
}
export function reentryPlayers(world) { return (world.reentry || []).map(id => world.players[id]).filter(p => p && p.reent); }

function wants(world, c, p, wage) {
  if (rosterOf(world, c).length >= ROSTER) return false;
  const better = c.squad.map(id => world.players[id]).filter(x => x && x.ovr > p.ovr && x.pos === p.pos).length;
  const rank = c.squad.map(id => world.players[id]).filter(x => x && x.ovr > p.ovr).length;
  return better <= 1 && rank < 16 && plan(world, c, p, wage).ok;
}

function sign(world, c, p, wage, years) {
  const pl = plan(world, c, p, wage);
  if (!pl.ok) return false;
  const st = p.con ? p.con.status : 'rot';
  delete p.reent;
  completeTransfer(world, p, c, 0, { wage, years, status: st === 'key' || st === 'first' ? st : 'rot' });
  pl.apply();
  return true;
}

function runStage(world, stage) {
  const order = draftOrder(world).map(id => world.clubs[id]).filter(isMLS);
  const me = world.followed && world.clubs[world.followed];
  const left = () => reentryPlayers(world).filter(p => p.reent.stage === stage);
  const passed = new Set();
  const picks = [];
  const choose = (c, ownOnly) => {
    const pool = left().filter(p => (ownOnly ? p.reent.from === c.id : p.reent.from !== c.id));
    if (c === me) return pool.find(p => (world.reentryList || []).includes(p.id)) || null;
    const wage = p => (stage === 1 ? p.reent.wage : playerDemand(world, p, c).wage);
    return pool.filter(p => wants(world, c, p, wage(p))).sort((a, b) => b.ovr - a.ovr)[0] || null;
  };
  const take = (c, p) => {
    if (stage === 1) {
      if (!sign(world, c, p, p.reent.wage, 1)) return false;
      picks.push(`${c.name} took ${playerName(p)}`);
      if (c === me) say(world, `Re-Entry Draft, Stage 1: we have selected ${playerName(p)}, who joins at his last wage of ${money(p.con.wage)} a week.`);
      return true;
    }
    if (c === me) {
      p.rights = { club: c.id, until: world.date + GAP };
      p.reent.stage = 3;
      picks.push(`${c.name} took the rights to ${playerName(p)}`);
      say(world, `Re-Entry Draft, Stage 2: we have selected ${playerName(p)}. We have seven days to agree a contract with him (from his page).`);
      return true;
    }
    const d = playerDemand(world, p, c);
    if (!d.willing || !sign(world, c, p, d.wage, d.years)) return false;
    picks.push(`${c.name} took ${playerName(p)}`);
    return true;
  };
  // Round after round in order until every club has passed.
  for (let guard = 0; guard < 40; guard++) {
    let any = false;
    for (const c of order) {
      if (passed.has(c.id)) continue;
      const p = choose(c, false);
      if (!p || !take(c, p)) { passed.add(c.id); continue; }
      any = true;
    }
    if (!any) break;
  }
  // Stage 2: clubs may then take their own former players.
  if (stage === 2) for (const c of order) { const p = choose(c, true); if (p) take(c, p); }
  // Those left go on to Stage 2, or become free agents.
  for (const p of left()) {
    if (stage === 1) { p.reent.stage = 2; p.reent.on = world.date + GAP; }
    else { delete p.reent; makeFreeAgent(world, p); }
  }
  if (me) say(world, `Re-Entry Draft, Stage ${stage}: ${picks.length ? picks.join('; ') : 'no club made a selection'}.`);
}

// Weekly: run a stage when it is due, and let rights from Stage 2 lapse.
export function reentryWeek(world) {
  const ps = reentryPlayers(world);
  if (ps.some(p => p.reent.stage === 1 && world.date >= p.reent.on)) runStage(world, 1);
  else if (ps.some(p => p.reent.stage === 2 && world.date >= p.reent.on)) runStage(world, 2);
  for (const p of reentryPlayers(world)) {
    if (p.reent.stage === 3 && p.rights && world.date > p.rights.until) {
      delete p.rights; delete p.reent; makeFreeAgent(world, p);
      if (world.followed) say(world, `We did not agree terms with ${playerName(p)} in time; he is now a free agent.`);
    }
  }
  world.reentry = (world.reentry || []).filter(id => world.players[id] && world.players[id].reent);
  if (!world.reentry.length) world.reentryList = [];
}

export function toggleReentry(world, pid) {
  const p = world.players[pid];
  world.reentryList = world.reentryList || [];
  if (world.reentryList.includes(pid)) { world.reentryList = world.reentryList.filter(x => x !== pid); return `${playerName(p)} is off our re-entry list.`; }
  world.reentryList.push(pid);
  return `${playerName(p)} is number ${world.reentryList.length} on our re-entry list.`;
}
