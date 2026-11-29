// Parts of transfer deals beyond the fee: release clauses (Spain), add-ons, options and obligations to buy
// after a loan, FIFA solidarity payments and training compensation.
import { countryOf } from './foreign.js';
import { playerValue, roundFee, money } from './money.js';
import { playerName } from './players.js';

function pay(from, to, amount) {
  if (from && from.fin) { from.fin.bal -= amount; if (from.fin.led) from.fin.led.fees = (from.fin.led.fees || 0) + amount; }
  if (to && to.fin) { to.fin.bal += amount; if (to.fin.led) to.fin.led.sales = (to.fin.led.sales || 0) + amount; }
}
const say = (world, club, text) => { if (club && club.id === world.followed) world.news.unshift({ d: world.date, text }); };

// ---------- Release clauses ----------
// Every contract in Spain carries a release clause: pay it and the club cannot refuse; the player still has to
// agree terms. Clauses are set high, more for key players and young ones with room to grow.
export const CLAUSE_COUNTRIES = new Set(['ESP']);
export function hasClause(world, p) {
  const c = p && p.club && world.clubs[p.club];
  return !!(c && p.con && !p.loan && CLAUSE_COUNTRIES.has(countryOf(c)));
}
export function releaseClause(world, p) {
  if (!hasClause(world, p)) return 0;
  if (!p.con.rc) {
    const st = p.con.status;
    let m = st === 'key' ? 5 : st === 'first' ? 4 : st === 'rot' ? 3 : 2.5;
    if (p.age <= 22 && p.pot - p.ovr >= 8) m *= 1.5;
    p.con.rc = roundFee(Math.max(playerValue(world, p) * m, 250000));
  }
  return p.con.rc;
}

// ---------- Add-ons ----------
// A further sum paid when the player reaches a number of appearances for the buying club.
export const ADDON_APPS = [10, 25, 50];
export function addAddon(world, p, seller, buyer, fee, apps) {
  if (!fee || !seller || !buyer) return;
  p.ao = (p.ao || []).concat([{ s: seller.id, b: buyer.id, fee, apps, n0: (p.car && p.car.apps) || 0 }]);
}
// What a club makes of an add-on when weighing an offer: about half of it, less for a high target.
export function addonWorth(fee, apps) { return fee * (apps <= 10 ? 0.7 : apps <= 25 ? 0.5 : 0.35); }
export function addonText(a) { return `${money(a.fee)} after ${a.apps} appearances`; }

// Weekly: add-ons that have been earned are paid; those for a club the player has left lapse.
export function addonsWeek(world) {
  for (const p of Object.values(world.players)) {
    if (!p.ao || !p.ao.length) continue;
    p.ao = p.ao.filter(a => {
      const buyer = world.clubs[a.b], seller = world.clubs[a.s];
      if (p.club !== a.b && !(p.loan && p.loan.from === a.b)) return false;
      if (((p.car && p.car.apps) || 0) - a.n0 < a.apps) return true;
      pay(buyer, seller, a.fee);
      say(world, seller, `${buyer ? buyer.name : 'A club'} have paid us an add-on of ${money(a.fee)}: ${playerName(p)} has made ${a.apps} appearances for them.`);
      say(world, buyer, `We have paid ${seller ? seller.name : 'his old club'} an add-on of ${money(a.fee)}: ${playerName(p)} has made ${a.apps} appearances for us.`);
      return false;
    });
    if (!p.ao.length) delete p.ao;
  }
}

// ---------- Options and obligations to buy ----------
export function optionText(o) { return o ? `${o.must ? 'an obligation' : 'an option'} to buy him for ${money(o.fee)} when the loan ends` : ''; }

// ---------- Solidarity and training compensation ----------
// FIFA solidarity: when a player moves between countries for a fee, up to 5% of it goes to the clubs that trained
// him: here 0.5% for each season he spent at a club between 15 and 21 (p.tk), paid out of the selling club's fee.
// Training compensation: a player under 23 who moves abroad with no fee (his contract has run out) earns his
// training clubs a sum for each of those seasons, at the rate for the buying club's category.
const CATEGORY = [77000, 51000, 26000, 9000];
const BIG = new Set(['ENG', 'ESP', 'GER', 'ITA', 'FRA']);
export function category(club) {
  const lvl = club.abroad ? (club.lt ?? 2) : club.tier;
  const big = BIG.has(countryOf(club));
  if (lvl === 0) return big ? 0 : 1;
  if (lvl === 1) return big ? 1 : 2;
  return lvl === 2 ? 2 : 3;
}

function trainers(world, p, except) {
  return Object.entries(p.tk || {}).map(([id, n]) => [world.clubs[id], n]).filter(([c]) => c && c.fin && c !== except);
}

// Called when a deal goes through, before the player changes club. Returns what the selling club gives up.
export function solidarity(world, p, seller, buyer, fee) {
  if (!fee || !seller || !buyer) return 0;
  const intl = countryOf(seller) !== countryOf(buyer);
  let total = 0;
  for (const [c, n] of trainers(world, p, seller)) {
    if (!intl && countryOf(c) === countryOf(buyer)) continue;
    const cut = Math.round(fee * Math.min(0.05 - total / fee, 0.005 * Math.min(n, 7)));
    if (cut <= 0) continue;
    total += cut;
    pay(seller, c, cut);
    say(world, c, `We received ${money(cut)} in solidarity payments: we helped train ${playerName(p)}, who has moved from ${seller.name} to ${buyer.name}.`);
  }
  if (total) say(world, seller, `${money(total)} of the fee for ${playerName(p)} went to the clubs that trained him (solidarity payments).`);
  return total;
}

// Every club that trained him abroad is paid, not only the last one.
export function trainingComp(world, p, buyer) {
  if (!buyer || p.age >= 23) return 0;
  const rate = CATEGORY[category(buyer)];
  let total = 0;
  for (const [c, n] of trainers(world, p, buyer)) {
    if (countryOf(c) === countryOf(buyer)) continue;
    const amount = roundFee(rate * Math.min(n, 7));
    if (!amount) continue;
    total += amount;
    pay(buyer, c, amount);
    say(world, c, `We received ${money(amount)} in training compensation for ${playerName(p)}, who has joined ${buyer.name}.`);
  }
  if (total) say(world, buyer, `Signing ${playerName(p)} cost ${money(total)} in training compensation to the clubs that trained him.`);
  return total;
}
