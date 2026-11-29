// North American league roster rules for clubs in full detail: the salary budget, designated players,
// allocation money (buying down a player's budget charge, and as currency in trades), and trades between clubs in
// the league, which do not sell to each other for fees.
//   - The 20 best-paid players count against the salary budget. Each counts his yearly pay, up to the maximum
//     budget charge; a designated player (up to three) counts the maximum whatever he earns. A player paid more
//     than the maximum who is not designated must be bought down to it with allocation money.
//   - Allocation money: a yearly grant to every club, unused money carries over. A club can also turn up to
//     $3 million of a sale abroad into allocation money. Buy-downs last for the season.
//   - The roster holds 30, counting players sent to the club's Next Pro side. Up to 10 supplemental places do not
//     count against the budget: homegrown players (two seasons or more in the club's academy years) paid no more
//     than the maximum charge, and Generation players (the best few draft picks, until their first contract ends).
//   - Up to three U22 Initiative players (aged 22 or under when they join) count a reduced charge: $200k if 20
//     or under, otherwise the maximum charge, until the year they turn 25.
//   - Waivers: a player released while under contract can be claimed by another club in the league (the worst
//     record claims first), which takes over his contract; otherwise he becomes a free agent.
//   - International roster slots (eight each to start) can be traded.
import { CFG } from './lite.js';
import { playerName } from './players.js';
import { playerValue, money } from './money.js';
import { dateOf } from './world.js';
import { counts } from './foreign.js';

const CODE = 'USA';
const USD = 1.32; // dollars to the pound (the game's base currency), as in money.js
const GRANT_USD = 2930000;
const CONVERT_USD = 3000000;
const SENIOR = 20;
export const ROSTER = 30;
const SUPP = 10;
const U22_MAX = 3;
const U22_LOW_USD = 200000;
const SLOT_VALUE = 150000; // what a club makes of an international slot in a trade
const base = usd => Math.round(usd / USD);

export const isMLS = c => !!(c && c.abroad === CODE && c.fin);

function yearly(tab, y, g) {
  const ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
  if (tab[y] !== undefined) return tab[y];
  const last = ks[ks.length - 1];
  return y < ks[0] ? tab[ks[0]] : Math.round(tab[last] * Math.pow(1 + g, y - last));
}
// The rules for the current year, in pounds.
export function rules(world) {
  const r = CFG[CODE].roster, y = dateOf(world.date).getUTCFullYear(), g = r.growth || 0.05;
  return { budget: base(yearly(r.budget, y, g)), maxCharge: base(yearly(r.maxCharge, y, g)), dpMax: r.dpMax, senior: SENIOR, u22Low: base(U22_LOW_USD), y };
}
const annual = (p, wage = p.con ? p.con.wage : 0) => wage * 52;

// Everyone on the roster: the squad and the players sent to our Next Pro side.
export function rosterOf(world, club) {
  const ids = club.squad.concat((club.bsent || []).filter(id => world.players[id] && world.players[id].bt === club.id));
  return ids.map(id => world.players[id]).filter(Boolean);
}
const isHomegrown = (club, p) => ((p.tk && p.tk[club.id]) || 0) >= 2;
const isGen = (world, p) => !!(p.ga && p.con && p.con.end <= p.ga);
// Supplemental (off-budget) players: homegrown players paid no more than the maximum, and Generation players.
function supplemental(world, club, ps, r, pay) {
  const out = new Set();
  for (const p of ps.slice().sort((a, b) => pay(b) - pay(a))) {
    if (out.size >= SUPP) break;
    if (p.dp || p.u22) continue;
    if (isGen(world, p) || (isHomegrown(club, p) && pay(p) <= r.maxCharge)) out.add(p.id);
  }
  return out;
}
function seniors(world, club, swap) {
  const r = rules(world);
  const ps = rosterOf(world, club).filter(p => p.con);
  if (swap) { const i = ps.findIndex(p => p.id === swap.p.id); if (i >= 0) ps.splice(i, 1); ps.push(swap.p); }
  const pay = p => (swap && p.id === swap.p.id ? annual(p, swap.wage) : annual(p));
  const supp = supplemental(world, club, ps, r, pay);
  return ps.filter(p => !supp.has(p.id)).sort((a, b) => pay(b) - pay(a)).slice(0, SENIOR).map(p => ({ p, pay: pay(p) }));
}
// U22 Initiative status ends in the year he turns 25.
const u22On = (world, p) => p.u22 && p.age < 25;
function u22Charge(r, p) { return (p.u22age ?? p.age) <= 20 ? r.u22Low : r.maxCharge; }
function chargeOf(r, x, world) {
  if (x.p.dp) return r.maxCharge;
  if (world && u22On(world, x.p)) return Math.min(x.pay, u22Charge(r, x.p));
  return Math.max(0, x.pay - (x.p.bd || 0));
}
export function budgetState(world, club, swap = null) {
  const r = rules(world);
  const list = seniors(world, club, swap).map(x => ({ ...x, charge: chargeOf(r, x, world), over: !x.p.dp && !u22On(world, x.p) && x.pay - (x.p.bd || 0) > r.maxCharge }));
  const cashHit = club.cashT && club.cashT.y === r.y ? club.cashT.hit : 0;
  const total = list.reduce((s, x) => s + x.charge, 0) + cashHit;
  const roster = rosterOf(world, club);
  const dps = roster.filter(p => p.dp).length, u22 = roster.filter(p => u22On(world, p)).length;
  const counted = new Set(list.map(x => x.p.id));
  const supp = roster.filter(p => !counted.has(p.id));
  return { r, list, total, cashHit, dps, u22, supp, size: roster.length, room: r.budget - total, alloc: club.alloc || 0, islots: islotsOf(club) };
}

// What it would take to fit a player at a wage (a signing, a new contract, a trade). Returns the steps, or why not.
export function plan(world, club, p, wage) {
  const st = budgetState(world, club, { p, wage });
  const r = st.r, pay = annual(p, wage);
  const steps = [];
  let alloc = st.alloc, dps = st.dps - (p.dp ? 1 : 0), dp = false, bd = 0;
  const me = st.list.find(x => x.p.id === p.id);
  const newcomer = p.club !== club.id;
  if (newcomer && rosterOf(world, club).length >= ROSTER) return { ok: false, why: `the roster is full (${ROSTER} players, counting the Next Pro side)` };
  let u22 = false;
  if (me && pay > r.maxCharge && newcomer && p.age <= 22 && st.u22 < U22_MAX && !p.dp) { u22 = true; steps.push(`${playerName(p)} joins as a U22 Initiative player and counts ${money(u22Charge(r, p))}`); }
  else if (me && pay > r.maxCharge && !u22On(world, p)) {
    if (dps < r.dpMax) { dp = true; dps++; steps.push(`${playerName(p)} becomes a designated player`); }
    else { bd = pay - r.maxCharge; if (bd > alloc) return { ok: false, why: `he would earn more than the maximum budget charge, all ${r.dpMax} designated player places are taken, and we have only ${money(alloc)} of allocation money to bring his charge down (it would take ${money(bd)})` }; alloc -= bd; steps.push(`${money(bd)} of allocation money brings his budget charge down to the maximum`); }
  }
  // Total: recount with this player's treatment, then buy down if still over.
  let total = st.cashHit || 0;
  for (const x of st.list) total += x.p.id === p.id ? (dp ? r.maxCharge : u22 || u22On(world, p) ? Math.min(x.pay, u22Charge(r, p)) : Math.max(0, x.pay - (p.bd || 0) - bd)) : x.charge;
  const over = total - r.budget;
  let extra = 0;
  if (over > 0) {
    if (over > alloc) return { ok: false, why: `it would put us ${money(over)} over the salary budget and we have only ${money(alloc)} of allocation money` };
    extra = over; alloc -= over;
    steps.push(`${money(over)} of allocation money keeps us within the salary budget`);
  }
  return { ok: true, steps, apply: () => {
    if (dp) p.dp = true;
    if (u22) { p.u22 = true; p.u22age = p.age; }
    if (bd) p.bd = (p.bd || 0) + bd;
    club.alloc = alloc;
    if (extra) {
      // Spread over the best-paid non-designated players.
      let left = extra;
      for (const x of st.list.filter(x => !x.p.dp && x.p.id !== p.id).sort((a, b) => b.charge - a.charge)) {
        const take = Math.min(left, chargeOf(r, x, world));
        x.p.bd = (x.p.bd || 0) + take; left -= take;
        if (left <= 0) break;
      }
    }
  } };
}

export function setDP(world, club, p, on) {
  const st = budgetState(world, club);
  if (on) {
    if (p.dp) return '';
    if (st.dps >= st.r.dpMax) return `All ${st.r.dpMax} designated player places are taken.`;
    p.dp = true; if (p.bd) { club.alloc = (club.alloc || 0) + p.bd; p.bd = 0; }
    return `${playerName(p)} is now a designated player: he counts ${money(st.r.maxCharge)} against the budget.`;
  }
  if (!p.dp) return '';
  delete p.dp;
  const after = budgetState(world, club);
  const x = after.list.find(x => x.p.id === p.id);
  if ((x && x.over) || after.room < 0) { p.dp = true; return 'He cannot lose designated status: we would break the budget rules. Buy him down or free up room first.'; }
  return `${playerName(p)} is no longer a designated player.`;
}

export function buyDown(world, club, p, amount) {
  amount = Math.round(amount);
  if (amount <= 0) return '';
  if (p.dp) return 'Designated players count the maximum charge; allocation money cannot lower it.';
  if (amount > (club.alloc || 0)) return `We have only ${money(club.alloc || 0)} of allocation money.`;
  const x = budgetState(world, club).list.find(x => x.p.id === p.id);
  if (!x) return 'Only the 20 best-paid players count against the budget; he does not.';
  const take = Math.min(amount, x.charge);
  p.bd = (p.bd || 0) + take; club.alloc -= take;
  return `${money(take)} of allocation money lowers ${playerName(p)}'s budget charge this season.`;
}

// ---------- The yearly grant and sales abroad ----------
export function mlsWeek(world) {
  const y = dateOf(world.date).getUTCFullYear();
  for (const c of Object.values(world.clubs)) {
    if (!isMLS(c) || c.allocY === y) continue;
    // A new year: buy-downs end (money already spent), the grant arrives.
    for (const id of c.squad) { const p = world.players[id]; if (p && p.bd) p.bd = 0; }
    c.alloc = (c.alloc || 0) + base(GRANT_USD);
    c.allocY = y;
    // Computer clubs keep within the rules by buying down where they must.
    if (c.id !== world.followed) autoComply(world, c);
    else world.news.unshift({ d: world.date, text: `This year's allocation money has arrived: we have ${money(c.alloc)}. Last year's buy-downs have ended; check the salary budget on the Transfers page.` });
  }
}
function autoComply(world, c) {
  const st = budgetState(world, c);
  for (const x of st.list) if (x.over) { if (st.dps < st.r.dpMax) { x.p.dp = true; st.dps++; } else { const need = x.pay - st.r.maxCharge; const t = Math.min(need, c.alloc); x.p.bd = t; c.alloc -= t; } }
  const after = budgetState(world, c);
  if (after.room < 0) for (const x of after.list.filter(x => !x.p.dp).sort((a, b) => b.charge - a.charge)) {
    const t = Math.min(-budgetState(world, c).room, x.charge, c.alloc);
    if (t <= 0) break;
    x.p.bd = (x.p.bd || 0) + t; c.alloc -= t;
  }
}
// Part of a fee from abroad becomes allocation money (half of it, up to $3 million).
export function onSaleAbroad(world, seller, fee) {
  if (!isMLS(seller) || !fee) return 0;
  const conv = Math.min(Math.round(fee / 2), base(CONVERT_USD));
  seller.fin.bal -= conv; seller.alloc = (seller.alloc || 0) + conv;
  if (seller.id === world.followed) world.news.unshift({ d: world.date, text: `${money(conv)} of the fee has been turned into allocation money (we now have ${money(seller.alloc)}).` });
  return conv;
}
export function noFeeInLeague(a, b) { return isMLS(a) && isMLS(b); }
export const islotsOf = club => club.islots ?? 8;

// ---------- Waivers ----------
const WAIVER_DAYS = 3;
export function onWaivers(world) { return (world.waivers || []).map(id => world.players[id]).filter(p => p && p.waiv); }
// Called instead of making a released player a free agent. cost: what his old club paid to settle the contract.
export function waive(world, club, p, cost) {
  p.club = 0;
  p.waiv = { from: club.id, until: world.date + WAIVER_DAYS, cost, claims: [] };
  world.waivers = (world.waivers || []).concat([p.id]);
}
export function claim(world, club, p) {
  if (!p.waiv) return 'He is no longer on waivers.';
  if (p.waiv.from === club.id) return 'We waived him ourselves.';
  if (p.waiv.claims.includes(club.id)) { p.waiv.claims = p.waiv.claims.filter(x => x !== club.id); return `Claim for ${playerName(p)} withdrawn.`; }
  const pl = plan(world, club, p, p.con.wage);
  if (!pl.ok) return `We could not fit him in: ${pl.why}.`;
  p.waiv.claims.push(club.id);
  return `Claim made for ${playerName(p)}. If no club with a worse record claims him, he joins us on his contract when waivers end on ${new Date(p.waiv.until * 86400000).toUTCString().slice(0, 11)}.`;
}
// order: the league's clubs, worst record first. free: makes him a free agent (transfers.js).
export function waiversWeek(world, order, free) {
  const left = [];
  for (const id of world.waivers || []) {
    const p = world.players[id];
    if (!p || !p.waiv) continue;
    if (world.date < p.waiv.until) { left.push(id); continue; }
    const w = p.waiv;
    // Computer clubs claim a player who would be in their best 18 and fits their budget.
    for (const c of Object.values(world.clubs)) {
      if (!isMLS(c) || c.id === world.followed || c.id === w.from || w.claims.includes(c.id)) continue;
      const better = c.squad.map(x => world.players[x]).filter(x => x && x.ovr > p.ovr).length;
      if (better < 18 && rosterOf(world, c).length < ROSTER && plan(world, c, p, p.con.wage).ok) w.claims.push(c.id);
    }
    const winner = order.map(cid => world.clubs[cid]).find(c => c && w.claims.includes(c.id));
    const from = world.clubs[w.from];
    delete p.waiv;
    if (winner) {
      const pl = plan(world, winner, p, p.con.wage);
      if (pl.ok) {
        p.club = winner.id; winner.squad.push(p.id); p.jd = world.date; p.jn = world.season; pl.apply();
        // The claiming club takes over his contract: his old club gets its settlement back.
        if (from && from.fin && w.cost) from.fin.bal += w.cost;
        const t = `${winner.name} have claimed ${playerName(p)} off waivers and take over his contract.`;
        if (winner.id === world.followed || (from && from.id === world.followed)) world.news.unshift({ d: world.date, text: t + (from && from.id === world.followed && w.cost ? ` We get back the ${money(w.cost)} we paid to release him.` : '') });
        continue;
      }
    }
    free(world, p);
    if (from && from.id === world.followed) world.news.unshift({ d: world.date, text: `Nobody claimed ${playerName(p)} off waivers; he is a free agent.` });
  }
  world.waivers = left;
}

// ---------- Trades ----------
// The other club weighs what it gives and gets: players at their value, allocation money at face value, and a
// small premium for being asked (they want to come out ahead).
export function tradeValue(world, p) { return p ? playerValue(world, p) : 0; }
// Cash in trades: each club can bring in two players and send out two players a year for cash. Cash paid counts
// against the payer's salary budget for the year; half of cash received can become allocation money.
const yearOf = world => dateOf(world.date).getUTCFullYear();
function cashRec(world, c) { const y = yearOf(world); if (!c.cashT || c.cashT.y !== y) c.cashT = { y, in: 0, out: 0, hit: 0 }; return c.cashT; }
export function cashLeft(world, c) { const r = cashRec(world, c); return { in: 2 - r.in, out: 2 - r.out, hit: r.hit }; }
export function proposeTrade(world, me, other, { give, get, allocOut = 0, allocIn = 0, slotsOut = 0, slotsIn = 0, cashOut = 0, cashIn = 0 }) {
  const pg = give && world.players[give], pr = get && world.players[get];
  if (!isMLS(other) || other.id === me.id) return { ok: false, text: 'Trades are only with other clubs in the league.' };
  if (!pg && !pr && !slotsOut && !slotsIn) return { ok: false, text: 'Choose a player, or international slots, to give or to get.' };
  if (slotsOut > islotsOf(me)) return { ok: false, text: `We have only ${islotsOf(me)} international slots.` };
  if (slotsIn > islotsOf(other)) return { ok: false, text: `${other.name} have only ${islotsOf(other)} international slots.` };
  if (pg && (pg.club !== me.id || pg.loan)) return { ok: false, text: 'That player is not ours to trade.' };
  if (pr && (pr.club !== other.id || pr.loan)) return { ok: false, text: 'That player is not theirs to trade.' };
  if (allocOut > (me.alloc || 0)) return { ok: false, text: `We have only ${money(me.alloc || 0)} of allocation money.` };
  if (allocIn > (other.alloc || 0)) return { ok: false, text: `${other.name} have only ${money(other.alloc || 0)} of allocation money.` };
  if (cashOut && cashIn) return { ok: false, text: 'Cash can go one way only.' };
  if (cashOut && !pr) return { ok: false, text: 'Cash can only be paid for a player.' };
  if (cashIn && !pg) return { ok: false, text: 'Cash can only be received for a player.' };
  if (cashOut && (cashLeft(world, me).in <= 0 || cashLeft(world, other).out <= 0)) return { ok: false, text: 'Each club can bring in two players and send out two players a year for cash; that limit is reached.' };
  if (cashIn && (cashLeft(world, me).out <= 0 || cashLeft(world, other).in <= 0)) return { ok: false, text: 'Each club can bring in two players and send out two players a year for cash; that limit is reached.' };
  if (cashOut > me.fin.bal + me.fin.tBudget) return { ok: false, text: `We cannot afford ${money(cashOut)}.` };
  if (cashOut && budgetState(world, me).room < cashOut) return { ok: false, text: `Cash paid for a player counts against our salary budget, and we have only ${money(Math.max(0, budgetState(world, me).room))} of room.` };
  const theirGain = tradeValue(world, pg) + allocOut - tradeValue(world, pr) - allocIn + (slotsOut - slotsIn) * SLOT_VALUE + cashOut - cashIn;
  const need = Math.max(25000, tradeValue(world, pr) * 0.08);
  if (theirGain < need) return { ok: false, text: `${other.name} turn it down: they want more for it.` };
  // International slots: neither side may end up with more international players than slots.
  const intlCount = c => c.squad.filter(id => world.players[id] && counts(c, world.players[id])).length;
  if (intlCount(me) - (pg && counts(me, pg) ? 1 : 0) + (pr && counts(me, pr) ? 1 : 0) > islotsOf(me) - slotsOut + slotsIn) return { ok: false, text: 'We would have more international players than international slots.' };
  if (intlCount(other) - (pr && counts(other, pr) ? 1 : 0) + (pg && counts(other, pg) ? 1 : 0) > islotsOf(other) + slotsOut - slotsIn) return { ok: false, text: `${other.name} would have more international players than international slots.` };
  // Our side must stay within the rules with the incoming player.
  let pl = null;
  if (pr) { pl = plan(world, me, pr, pr.con.wage); if (!pl.ok) return { ok: false, text: `We could not fit him in: ${pl.why}.` }; }
  // The trade.
  const swap = (p, from, to) => { from.squad = from.squad.filter(id => id !== p.id); to.squad.push(p.id); p.club = to.id; p.jd = world.date; p.jn = world.season; if (from.capt === p.id) from.capt = null; delete p.bd; };
  if (pg) { const wasDp = pg.dp; swap(pg, me, other); if (wasDp) delete pg.dp; }
  if (pr) { const wasDp = pr.dp; swap(pr, other, me); if (wasDp) delete pr.dp; pl.apply(); }
  me.alloc = (me.alloc || 0) - allocOut + allocIn;
  other.alloc = (other.alloc || 0) + allocOut - allocIn;
  me.islots = islotsOf(me) - slotsOut + slotsIn;
  const payCash = (from, to, amt) => {
    if (!amt) return;
    from.fin.bal -= amt; cashRec(world, from).in++; cashRec(world, from).hit += amt;
    cashRec(world, to).out++;
    const conv = Math.round(amt / 2);
    to.fin.bal += amt - conv; to.alloc = (to.alloc || 0) + conv;
  };
  payCash(me, other, cashOut); payCash(other, me, cashIn);
  other.islots = islotsOf(other) + slotsOut - slotsIn;
  if (other.id !== world.followed) autoComply(world, other);
  const parts = [pg && `${playerName(pg)} goes to ${other.name}`, pr && `${playerName(pr)} joins us`, allocOut && `we send ${money(allocOut)} of allocation money`, allocIn && `we receive ${money(allocIn)} of allocation money`, slotsOut && `we send ${slotsOut} international ${slotsOut === 1 ? 'slot' : 'slots'}`, slotsIn && `we receive ${slotsIn} international ${slotsIn === 1 ? 'slot' : 'slots'}`, cashOut && `we pay ${money(cashOut)} (it counts against our salary budget this year)`, cashIn && `we receive ${money(cashIn)}, half of it as allocation money`].filter(Boolean);
  const text = `Trade with ${other.name}: ${parts.join(', ')}.${pl && pl.steps.length ? ` ${pl.steps.join('; ')}.` : ''}`;
  world.news.unshift({ d: world.date, text });
  return { ok: true, text };
}
