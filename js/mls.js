// North American league roster rules for clubs in full detail: the salary budget, designated players,
// allocation money (buying down a player's budget charge, and as currency in trades), and trades between clubs in
// the league, which do not sell to each other for fees.
//   - The 20 best-paid players count against the salary budget. Each counts his yearly pay, up to the maximum
//     budget charge; a designated player (up to three) counts the maximum whatever he earns. A player paid more
//     than the maximum who is not designated must be bought down to it with allocation money.
//   - Allocation money: a yearly grant to every club, unused money carries over. A club can also turn up to
//     $3 million of a sale abroad into allocation money. Buy-downs last for the season.
import { CFG } from './lite.js';
import { playerName } from './players.js';
import { playerValue, money } from './money.js';
import { dateOf } from './world.js';

const CODE = 'USA';
const USD = 1.32; // dollars to the pound (the game's base currency), as in money.js
const GRANT_USD = 2930000;
const CONVERT_USD = 3000000;
const SENIOR = 20;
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
  return { budget: base(yearly(r.budget, y, g)), maxCharge: base(yearly(r.maxCharge, y, g)), dpMax: r.dpMax, senior: SENIOR };
}
const annual = (p, wage = p.con ? p.con.wage : 0) => wage * 52;

function seniors(world, club, swap) {
  const ps = club.squad.map(id => world.players[id]).filter(p => p && p.con);
  if (swap) { const i = ps.findIndex(p => p.id === swap.p.id); if (i >= 0) ps.splice(i, 1); ps.push(swap.p); }
  const pay = p => (swap && p.id === swap.p.id ? annual(p, swap.wage) : annual(p));
  return ps.sort((a, b) => pay(b) - pay(a)).slice(0, SENIOR).map(p => ({ p, pay: pay(p) }));
}
function chargeOf(r, x) {
  if (x.p.dp) return r.maxCharge;
  return Math.max(0, x.pay - (x.p.bd || 0));
}
export function budgetState(world, club, swap = null) {
  const r = rules(world);
  const list = seniors(world, club, swap).map(x => ({ ...x, charge: chargeOf(r, x), over: !x.p.dp && x.pay - (x.p.bd || 0) > r.maxCharge }));
  const total = list.reduce((s, x) => s + x.charge, 0);
  const dps = club.squad.map(id => world.players[id]).filter(p => p && p.dp).length;
  return { r, list, total, dps, room: r.budget - total, alloc: club.alloc || 0 };
}

// What it would take to fit a player at a wage (a signing, a new contract, a trade). Returns the steps, or why not.
export function plan(world, club, p, wage) {
  const st = budgetState(world, club, { p, wage });
  const r = st.r, pay = annual(p, wage);
  const steps = [];
  let alloc = st.alloc, dps = st.dps - (p.dp ? 1 : 0), dp = false, bd = 0;
  const me = st.list.find(x => x.p.id === p.id);
  if (me && pay > r.maxCharge) {
    if (dps < r.dpMax) { dp = true; dps++; steps.push(`${playerName(p)} becomes a designated player`); }
    else { bd = pay - r.maxCharge; if (bd > alloc) return { ok: false, why: `he would earn more than the maximum budget charge, all ${r.dpMax} designated player places are taken, and we have only ${money(alloc)} of allocation money to bring his charge down (it would take ${money(bd)})` }; alloc -= bd; steps.push(`${money(bd)} of allocation money brings his budget charge down to the maximum`); }
  }
  // Total: recount with this player's treatment, then buy down if still over.
  let total = 0;
  for (const x of st.list) total += x.p.id === p.id ? (dp ? r.maxCharge : Math.max(0, x.pay - (p.bd || 0) - bd)) : x.charge;
  const over = total - r.budget;
  let extra = 0;
  if (over > 0) {
    if (over > alloc) return { ok: false, why: `it would put us ${money(over)} over the salary budget and we have only ${money(alloc)} of allocation money` };
    extra = over; alloc -= over;
    steps.push(`${money(over)} of allocation money keeps us within the salary budget`);
  }
  return { ok: true, steps, apply: () => {
    if (dp) p.dp = true;
    if (bd) p.bd = (p.bd || 0) + bd;
    club.alloc = alloc;
    if (extra) {
      // Spread over the best-paid non-designated players.
      let left = extra;
      for (const x of st.list.filter(x => !x.p.dp && x.p.id !== p.id).sort((a, b) => b.charge - a.charge)) {
        const take = Math.min(left, chargeOf(r, x));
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

// ---------- Trades ----------
// The other club weighs what it gives and gets: players at their value, allocation money at face value, and a
// small premium for being asked (they want to come out ahead).
export function tradeValue(world, p) { return p ? playerValue(world, p) : 0; }
export function proposeTrade(world, me, other, { give, get, allocOut = 0, allocIn = 0 }) {
  const pg = give && world.players[give], pr = get && world.players[get];
  if (!isMLS(other) || other.id === me.id) return { ok: false, text: 'Trades are only with other clubs in the league.' };
  if (!pg && !pr) return { ok: false, text: 'Choose a player to give or to get.' };
  if (pg && (pg.club !== me.id || pg.loan)) return { ok: false, text: 'That player is not ours to trade.' };
  if (pr && (pr.club !== other.id || pr.loan)) return { ok: false, text: 'That player is not theirs to trade.' };
  if (allocOut > (me.alloc || 0)) return { ok: false, text: `We have only ${money(me.alloc || 0)} of allocation money.` };
  if (allocIn > (other.alloc || 0)) return { ok: false, text: `${other.name} have only ${money(other.alloc || 0)} of allocation money.` };
  const theirGain = tradeValue(world, pg) + allocOut - tradeValue(world, pr) - allocIn;
  const need = Math.max(25000, tradeValue(world, pr) * 0.08);
  if (theirGain < need) return { ok: false, text: `${other.name} turn it down: they want more for it.` };
  // Our side must stay within the rules with the incoming player.
  let pl = null;
  if (pr) { pl = plan(world, me, pr, pr.con.wage); if (!pl.ok) return { ok: false, text: `We could not fit him in: ${pl.why}.` }; }
  // The trade.
  const swap = (p, from, to) => { from.squad = from.squad.filter(id => id !== p.id); to.squad.push(p.id); p.club = to.id; p.jd = world.date; p.jn = world.season; if (from.capt === p.id) from.capt = null; delete p.bd; };
  if (pg) { const wasDp = pg.dp; swap(pg, me, other); if (wasDp) delete pg.dp; }
  if (pr) { const wasDp = pr.dp; swap(pr, other, me); if (wasDp) delete pr.dp; pl.apply(); }
  me.alloc = (me.alloc || 0) - allocOut + allocIn;
  other.alloc = (other.alloc || 0) + allocOut - allocIn;
  if (other.id !== world.followed) autoComply(world, other);
  const parts = [pg && `${playerName(pg)} goes to ${other.name}`, pr && `${playerName(pr)} joins us`, allocOut && `we send ${money(allocOut)} of allocation money`, allocIn && `we receive ${money(allocIn)} of allocation money`].filter(Boolean);
  const text = `Trade with ${other.name}: ${parts.join(', ')}.${pl && pl.steps.length ? ` ${pl.steps.join('; ')}.` : ''}`;
  world.news.unshift({ d: world.date, text });
  return { ok: true, text };
}
