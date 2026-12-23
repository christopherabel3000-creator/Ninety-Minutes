// The transfer market: windows, contracts, bids, personal terms, loans, free agents, youth intake,
// and computer-run clubs buying, selling and renewing.
import { hgNote } from './homegrown.js';
import { foreignNote, noteArrival, minWageFor } from './foreign.js';
import { CFG } from './lite.js';
import { rand, normal, chance, shuffle, randInt, pick } from './rng.js';
import { COUNTRY, dayNumber, formatDate } from './world.js';
import { makePlayer, squadKey, squadTemplate, playerName, POSITIONS, ratingAt } from './players.js';
import { academyIntake, academySummer, scoutDays, scoutWidth } from './club.js';
import { onDeparture, resetHappiness, personality, offerTurnedDown } from './dressing.js';
import { knowledge, playerRegion } from './scouting.js';
import { solidarity, trainingComp, trainingCost, addAddon, addonsWeek, releaseClause, hasClause, addonText, optionText, CLAUSE_COUNTRIES } from './deals.js';
import { onJoin } from './registration.js';
import { draftWeek } from './draft.js';
import { bTeamWeek } from './bteam.js';
import { mlsWeek, onSaleAbroad, noFeeInLeague, isMLS, rosterOf, ROSTER, waive, waiversWeek } from './mls.js';
import { draftOrder } from './draft.js';
import { abOf, grow } from './ability.js';
import { eligibleForReentry, enterReentry, reentryWeek } from './reentry.js';
import { countryOf } from './foreign.js';
import { buyTracked, suitor, bigMove } from './track.js';
import { hooks } from './hooks.js';
import { playerValue, marketWage, yearsLeft, roundFee, money, setBudgets, totalWages, initialContract, statusForRank, STATUS_ORDER, STATUS, initFinances } from './money.js';

// ---------- Windows (real 2026-27 pattern: 15 June – 1 September, 1 January – 1 February) ----------

export function windowFor(world, day = world.date) {
  const y = world.season; // in June, the new season's number is already set
  const sOpen = dayNumber(y, 6, 15), sClose = dayNumber(y, 9, 1);
  const wOpen = dayNumber(y + 1, 1, 1), wClose = dayNumber(y + 1, 2, 1);
  // Before the season number rolls over on 1 June, the coming summer belongs to next season.
  const nOpen = dayNumber(y + 1, 6, 15), nClose = dayNumber(y + 1, 9, 1);
  if (day >= sOpen && day <= sClose) return { kind: 'summer', open: sOpen, close: sClose };
  if (day >= wOpen && day <= wClose) return { kind: 'winter', open: wOpen, close: wClose };
  if (day >= nOpen && day <= nClose) return { kind: 'summer', open: nOpen, close: nClose };
  return null;
}

export function nextWindow(world, day = world.date) {
  const y = world.season;
  const cands = [[dayNumber(y, 6, 15), 'summer'], [dayNumber(y + 1, 1, 1), 'January'], [dayNumber(y + 1, 6, 15), 'summer']];
  for (const [d, k] of cands) if (d > day) return { day: d, kind: k };
  return null;
}

// ---------- Squad rules ----------

// Registered players aged 21 and over (under-21s need not be registered), by level.
const SQUAD_LIMIT = [25, 25, 22, 22, 26];
// Loans held at once (Premier League: 2 at a time, 4 a season; EFL and National League: 5 can be named).
const LOAN_LIMIT = [2, 5, 5, 5, 5];

export function squadLimit(club) { return SQUAD_LIMIT[Math.min(club.tier, SQUAD_LIMIT.length - 1)]; }
export function seniorCount(world, club) { return club.squad.filter(id => world.players[id].age >= 21).length; }
export function loansIn(world, club) { return club.squad.filter(id => world.players[id].loan).length; }

// Work permits and foreign-player limits. English clubs need a work permit for players from outside Britain and
// Ireland: here, the standard the Home Office points system asks for at each level (a simplification of the
// real points). Clubs abroad follow their country's foreign-player rules (foreign.js).
const HOME = new Set(['ENG', 'SCO', 'WAL', 'NIR', 'IRL']);
const PERMIT = [68, 64, 61, 58, 56];
export function permitNote(world, club, p) {
  if (!club.abroad && !HOME.has(p.nat) && !HOME.has(p.nat2) && p.ovr < PERMIT[Math.min(club.tier, PERMIT.length - 1)]) return `he would not get a work permit to play for an English club at this level (it needs a rating of about ${PERMIT[Math.min(club.tier, PERMIT.length - 1)]})`;
  if (club.abroad) { const f = foreignNote(world, club, p); if (f) return f; }
  return hgNote(world, club, p);
}
export function canRegister(world, club, p, isLoan) {
  if (club.abroad === 'MNP' && !club.squad.includes(p.id) && club.squad.length >= 35) return { ok: false, reason: 'the roster is full (35 players)' };
  if (isMLS(club) && !club.squad.includes(p.id) && rosterOf(world, club).length >= ROSTER) return { ok: false, reason: `the roster is full (${ROSTER} players, counting any sent to the Next Pro side)` };
  const permit = permitNote(world, club, p);
  if (permit) return { ok: false, reason: permit };
  // Our club may hold more seniors than the league list allows; the ones left off cannot play league matches.
  if (p.age >= 21 && seniorCount(world, club) >= squadLimit(club)) {
    if (club.id !== world.followed) return { ok: false, reason: `the squad already has ${squadLimit(club)} registered players aged 21 or over` };
    if (!isLoan) return { ok: true, warn: `all ${squadLimit(club)} places on the league squad list are taken, so he could not play league matches until a place is freed in a window` };
  }
  if (isLoan) {
    const lim = LOAN_LIMIT[Math.min(club.tier, LOAN_LIMIT.length - 1)];
    if (loansIn(world, club) >= lim) return { ok: false, reason: `the club already has ${lim} players on loan` };
    if (club.tier === 0 && (club.loansThisSeason || 0) >= 4) return { ok: false, reason: 'Premier Division clubs can register only 4 loans a season' };
    if (club.tier === 0 && club.squad.some(id => { const x = world.players[id]; return x.loan && x.loan.from === p.club; })) return { ok: false, reason: 'only one loan from the same club is allowed at a time' };
  }
  return { ok: true };
}

// ---------- Prices and demands ----------

function rankInSquad(world, club, p) {
  const ps = club.squad.map(id => world.players[id]).filter(x => x !== p).sort((a, b) => b.ovr - a.ovr);
  return ps.filter(x => x.ovr > p.ovr).length;
}

export function askingPrice(world, p) {
  const club = world.clubs[p.club];
  if (!club || !p.con) return 0;
  let v = playerValue(world, p);
  const st = p.con.status;
  v *= st === 'key' ? 1.6 : st === 'first' ? 1.3 : st === 'rot' ? 1.05 : 0.85;
  if (p.listed) v *= 0.8;
  if (p.req) v *= 0.85; // he has asked to leave
  // Clubs sell their stars reluctantly in January.
  if (windowFor(world)?.kind === 'winter' && (st === 'key' || st === 'first')) v *= 1.25;
  return roundFee(v);
}

// Our manager's negotiating: up to 8% either side of the usual price or wage.
function negF(world) { const c = world.clubs[world.followed]; return c ? 1.08 - 0.16 * abOf(world, c, 'neg') / 100 : 1; }

export function clubResponse(world, p, fee) {
  const ask = roundFee(askingPrice(world, p) * negF(world));
  if (fee >= ask) return { result: 'accept', ask };
  if (fee >= ask * 0.75) return { result: 'counter', ask };
  return { result: 'reject', ask };
}

function expectedStatus(world, buyer, p) {
  return statusForRank(rankInSquad(world, buyer, p), buyer.squad.length, p.age);
}

// How far a club's wage budget goes beyond the going rate for a squad at its level (leagues with a salary budget
// have their own rules).
function wealthF(c) {
  if (!c.fin || c.abroad === 'USA' || c.abroad === 'MNP') return 1;
  const usual = 23 * marketWage({ ovr: Math.round(c.rep || 50) - 1, age: 26 });
  return Math.max(1, Math.min(1.5, Math.sqrt(c.fin.wBudget / Math.max(1, usual))));
}

// What the player wants to join `buyer`.
export function playerDemand(world, p, buyer) {
  const fromTier = p.club && world.clubs[p.club] ? world.clubs[p.club].tier : 9;
  const status = expectedStatus(world, buyer, p);
  let wage = Math.max(marketWage(p) * (buyer.tier < fromTier ? 1.1 : 1), p.con ? p.con.wage * 1.1 : 0);
  // Out-of-work players lower their sights the longer they wait.
  if (!p.con && p.freeSince !== undefined) wage *= Math.max(0.55, 1 - (world.date - p.freeSince) / 7 * 0.04);
  // Clubs with money to spend on wages pay over the going rate, and players know it.
  wage *= wealthF(buyer);
  // Stepping down a level needs persuading.
  let willing = true, reason = '';
  if (buyer.tier > fromTier) {
    wage *= 1.35 + 0.2 * (buyer.tier - fromTier - 1);
    if (p.age < 29 && buyer.tier - fromTier >= 2) { willing = false; reason = `does not want to drop ${buyer.tier - fromTier} levels`; }
  }
  // Ambitious players want the bigger club; loyal ones need more to leave their own.
  const seller = p.club && world.clubs[p.club], t = personality(p);
  if (seller) {
    if ((buyer.rep || 0) > (seller.rep || 0) + 2) wage *= 1 - (t.amb - 10) * 0.012;
    if (!(p.unh && p.unh.c === seller.id)) wage *= 1 + (t.loy - 10) * 0.01;
    else wage *= 0.92;
  }
  if (p.loan) { willing = false; reason = 'is on loan at the moment'; }
  const years = p.age >= 31 ? 2 : p.age >= 28 ? 3 : 4;
  // A legal minimum wage for players from outside the country's exempt group (the Netherlands).
  wage = Math.max(wage, minWageFor(buyer, p));
  return { wage: Math.round(wage / 50) * 50, status, years, willing, reason };
}

// The player's answer to a contract offer: accept, ask for more, or refuse.
export function playerResponse(world, p, buyer, offer) {
  const d = playerDemand(world, p, buyer);
  if (!d.willing) return { result: 'reject', reason: d.reason, demand: d };
  let need = d.wage;
  const want = STATUS_ORDER.indexOf(d.status), got = STATUS_ORDER.indexOf(offer.status);
  if (got > want) need *= 1 + 0.2 * (got - want); // a lesser role needs more money
  if (got < want) need *= 1 - 0.06 * (want - got);
  if (p.age >= 30 && offer.years < 2) need *= 1.15;
  if (buyer.id === world.followed) need *= negF(world);
  need = Math.max(need, minWageFor(buyer, p));
  if (offer.wage >= need) return { result: 'accept', demand: d };
  if (offer.wage >= need * 0.8) return { result: 'counter', wage: Math.round(need / 50) * 50, demand: d };
  return { result: 'reject', reason: 'the wage is too low', wage: Math.round(need / 50) * 50, demand: d };
}

// ---------- Moving players ----------

function removeFrom(club, id, world) {
  // Leaving our club: his friends and the dressing room notice.
  if (world && world.players[id]) { onDeparture(world, club, world.players[id]); resetHappiness(world.players[id]); }
  club.squad = club.squad.filter(x => x !== id);
}
// A player arriving at a club starts afresh there.
function arrive(world, p) { resetHappiness(p); p.jn = world.season; p.jd = world.date; }

function news(world, clubId, text) {
  if (clubId && clubId === world.followed) world.news.unshift({ d: world.date, text });
}

function league(world, club) { if (club.abroad) return `${CFG[club.abroad].tiers[Math.min(club.lt, CFG[club.abroad].tiers.length - 1)].name} (${CFG[club.abroad].name})`; return COUNTRY.tiers[club.tier] ? COUNTRY.tiers[club.tier].name : 'the feeder leagues'; }

export function completeTransfer(world, p, buyer, fee, contract, opts = {}) {
  noteArrival(world, buyer, p);
  const seller = p.club ? world.clubs[p.club] : null;
  if (world.mgr && world.mgr.club && (buyer.id === world.mgr.club || (seller && seller.id === world.mgr.club))) grow(world, 'neg', 0.4);
  if (seller) {
    // Solidarity payments come out of the fee before the player leaves (they depend on where he trained).
    solidarity(world, p, seller, buyer, fee);
    removeFrom(seller, p.id, world);
    p.ex = [seller.id, ...(p.ex || []).filter(x => x !== seller.id)].slice(0, 5); // his former clubs
    // An academy player signed by another club leaves the academy too (otherwise he could be in two squads).
    if (seller.academy) seller.academy = seller.academy.filter(x => x !== p.id);
    p.acad = false;
    seller.fin.bal += fee; seller.fin.got += fee;
    if (countryOf(buyer) !== 'USA') onSaleAbroad(world, seller, fee);
    if (seller.fin.led) seller.fin.led.sales += fee;
    seller.fin.tBudget += Math.round(fee * 0.5);
    // A sell-on clause from an earlier deal.
    if (p.sellOn && fee > 0) {
      const old = world.clubs[p.sellOn.club];
      const cut = Math.round(fee * p.sellOn.pct / 100);
      if (old) { old.fin.bal += cut; seller.fin.bal -= cut; news(world, old.id, `We received ${money(cut)} from a sell-on clause when ${playerName(p)} moved to ${buyer.name}.`); }
    }
  } else world.free = world.free.filter(x => x !== p.id);
  p.sellOn = opts.sellOn ? { club: seller.id, pct: opts.sellOn } : null;
  // Out-of-contract under-24s: compensation to the club that offered him a new deal.
  let comp = 0;
  if (!seller && p.comp && p.comp.until >= world.date && p.age < 24 && world.clubs[p.comp.club]) {
    comp = roundFee(marketWage(p) * 52 * 1.2);
    world.clubs[p.comp.club].fin.bal += comp;
    buyer.fin.bal -= comp;
    news(world, p.comp.club, `A tribunal awarded us ${money(comp)} in compensation for ${playerName(p)}, who joined ${buyer.name}.`);
  }
  p.comp = null;
  delete p.reent; delete p.rights;
  // A young player moving abroad at the end of his contract: training compensation to the clubs that trained him.
  const last = !seller && p.lc && world.clubs[p.lc];
  if (last && countryOf(last) !== countryOf(buyer)) trainingComp(world, p, buyer);
  p.lc = null;
  if (opts.addon && seller) addAddon(world, p, seller, buyer, opts.addon);
  if (hooks.recFee) hooks.recFee(world, buyer, seller, fee, p, money);
  buyer.fin.bal -= fee; buyer.fin.spent += fee;
  if (buyer.fin.led) buyer.fin.led.fees += fee;
  buyer.fin.tBudget = Math.max(0, buyer.fin.tBudget - fee);
  buyer.squad.push(p.id);
  arrive(world, p);
  p.club = buyer.id;
  p.con = { wage: contract.wage, end: contractEnd(world, contract.years), status: contract.status };
  p.listed = false; p.loanListed = false; p.pre = null;
  p.mor = Math.min(100, p.mor + 10);
  const how = seller || opts.from ? `from ${seller ? seller.name : opts.from} for ${fee ? money(fee) : 'nothing'}` : 'on a free transfer';
  world.transfers.unshift({ d: world.date, pid: p.id, name: playerName(p), from: seller ? seller.name : opts.from || 'Free agent', to: buyer.name, fee, loan: false });
  if (seller && fee && world.wp) bigMove(world, playerName(p), p.id, seller.name, buyer.name, fee);
  if (world.transfers.length > 300) world.transfers.length = 300;
  news(world, buyer.id, `${playerName(p)} has signed for us ${how}${comp ? `, plus ${money(comp)} compensation` : ''}${opts.addon ? `, plus ${addonText(opts.addon)}` : ''}${opts.clause ? ', paying his release clause' : ''}.`);
  const regNote = onJoin(world, buyer, p);
  if (regNote) news(world, buyer.id, regNote);
  if (seller) news(world, seller.id, `${playerName(p)} has joined ${buyer.name} for ${money(fee)}.`);
}

// A contract of N years runs to 30 June of the right year.
export function contractEnd(world, years) {
  // Signing during the season (or in the summer after the season number has rolled over) counts this season as year one.
  return world.season + years;
}

export function completeLoan(world, p, buyer, share, untilDay, opt = null) {
  noteArrival(world, buyer, p);
  const owner = world.clubs[p.club];
  removeFrom(owner, p.id, world);
  owner.loanedOut = owner.loanedOut || [];
  owner.loanedOut.push(p.id);
  buyer.squad.push(p.id);
  buyer.loansThisSeason = (buyer.loansThisSeason || 0) + 1;
  arrive(world, p);
  p.loan = { from: owner.id, until: untilDay, share, ...(opt ? { opt } : {}) };
  p.club = buyer.id;
  p.loanListed = false;
  world.transfers.unshift({ d: world.date, pid: p.id, name: playerName(p), from: owner.name, to: buyer.name, fee: 0, loan: true });
  news(world, buyer.id, `${playerName(p)} has joined us on loan from ${owner.name} until ${formatDate(untilDay, false)}; we pay ${share}% of his wages${opt ? `, with ${optionText(opt)}` : ''}.`);
  const regNote = onJoin(world, buyer, p);
  if (regNote) news(world, buyer.id, regNote);
  news(world, owner.id, `${playerName(p)} has gone on loan to ${buyer.name} until ${formatDate(untilDay, false)}.`);
}

// The loan club's decision on an option to buy (ours is made on the player's page).
function takesOption(world, club, p) {
  if (!club || !club.fin) return false;
  if (club.id === world.followed) return !!p.loan.opt.take;
  if (p.loan.opt.fee > club.fin.bal + club.fin.tBudget) return false;
  const better = club.squad.map(id => world.players[id]).filter(x => x && x.id !== p.id && x.ovr > p.ovr).length;
  return better <= 13 && p.loan.opt.fee <= playerValue(world, p) * 1.3;
}

export function endLoan(world, p) {
  const owner = world.clubs[p.loan.from], cur = world.clubs[p.club];
  // An obligation to buy, or an option the loan club takes up: he stays, for the agreed fee.
  const opt = p.loan.opt;
  if (opt && cur && owner && (opt.must || takesOption(world, cur, p))) {
    const d = playerDemand(world, p, cur);
    owner.loanedOut = (owner.loanedOut || []).filter(x => x !== p.id);
    cur.squad = cur.squad.filter(x => x !== p.id);
    p.club = owner.id; p.loan = null; owner.squad.push(p.id);
    completeTransfer(world, p, cur, opt.fee, { wage: Math.max(d.wage, p.con ? p.con.wage : 0), years: d.years, status: d.status });
    news(world, owner.id, `${cur.name} have ${opt.must ? 'completed their obligation' : 'taken up their option'} to buy ${playerName(p)} for ${money(opt.fee)}.`);
    return;
  }
  if (cur) removeFrom(cur, p.id, world);
  owner.loanedOut = (owner.loanedOut || []).filter(x => x !== p.id);
  owner.squad.push(p.id);
  p.club = owner.id;
  p.loan = null;
  resetHappiness(p);
  news(world, owner.id, `${playerName(p)} is back from his loan at ${cur ? cur.name : 'another club'}.`);
  news(world, cur && cur.id, `${playerName(p)}'s loan has ended and he has returned to ${owner.name}.`);
}

// North American league: up to two guaranteed contracts a year can be bought out. The club pays everything left
// on the contract, he leaves at once as a free agent (no waivers), and he no longer counts against the budget.
export const BUYOUTS = 2;
export function buyoutsLeft(world, club) {
  const y = new Date(world.date * 86400000).getUTCFullYear();
  return club.buy && club.buy.y === y ? BUYOUTS - club.buy.n : BUYOUTS;
}
export function buyOut(world, p) {
  const club = world.clubs[p.club];
  if (!club || !isMLS(club) || !p.con || p.loan) return 'Only players under contract at a club in the league can be bought out.';
  if (buyoutsLeft(world, club) <= 0) return `We have used both of this year's buyouts.`;
  const weeks = Math.max(0, (dayNumber(p.con.end, 6, 30) - world.date) / 7);
  const cost = Math.round(p.con.wage * weeks);
  const y = new Date(world.date * 86400000).getUTCFullYear();
  club.buy = club.buy && club.buy.y === y ? { y, n: club.buy.n + 1 } : { y, n: 1 };
  club.fin.bal -= cost;
  delete p.dp; delete p.bd; delete p.u22;
  removeFrom(club, p.id, world);
  makeFree(world, p);
  news(world, club.id, `We have bought out ${playerName(p)}'s contract for ${money(cost)}; he is a free agent and no longer counts against the salary budget. ${buyoutsLeft(world, club)} buyout${buyoutsLeft(world, club) === 1 ? '' : 's'} left this year.`);
  return `${playerName(p)} is bought out for ${money(cost)}.`;
}

export function releasePlayer(world, p, payoff = true) {
  const club = world.clubs[p.club];
  if (!club) return 0;
  let cost = 0;
  if (payoff && p.con) {
    const weeks = Math.max(0, (dayNumber(p.con.end, 6, 30) - world.date) / 7);
    cost = Math.round(p.con.wage * weeks * 0.5);
    club.fin.bal -= cost;
  }
  removeFrom(club, p.id, world);
  // In the North American league a player released under contract goes on waivers first.
  if (isMLS(club) && p.con && !p.loan) {
    waive(world, club, p, cost);
    news(world, club.id, `${playerName(p)} has been placed on waivers${cost ? `; settling his contract cost ${money(cost)}, which we get back if another club claims him` : ''}.`);
    return cost;
  }
  makeFree(world, p);
  news(world, club.id, `${playerName(p)} has been released${cost ? `; settling his contract cost ${money(cost)}` : ''}.`);
  return cost;
}

export function makeFreeAgent(world, p) { makeFree(world, p); }

function makeFree(world, p, compClub = null) {
  if (p.club) p.lc = p.club;
  p.club = 0; p.con = null; p.loan = null; p.listed = false; p.loanListed = false;
  p.freeSince = world.date;
  p.comp = compClub ? { club: compClub, until: world.date + 365 } : null;
  if (!world.free.includes(p.id)) world.free.push(p.id);
}

// ---------- Contracts running out ----------

// 1 July: expired contracts end; agreed pre-contracts go through.
export function contractDay(world) {
  for (const club of Object.values(world.clubs)) {
    for (const id of club.squad.slice()) {
      const p = world.players[id];
      if (!p.con || p.con.end > world.season || p.loan || p.bt) continue;
      const lastWage = p.con.wage;
      removeFrom(club, id, world);
      // North American league: eligible players go into the Re-Entry Draft instead of free agency.
      if (eligibleForReentry(world, club, p)) {
        enterReentry(world, club, p, lastWage);
        news(world, club.id, `${playerName(p)}'s contract has ended; he goes into the Re-Entry Draft.`);
        continue;
      }
      // Under-24s whose club offered terms carry compensation.
      makeFree(world, p, p.age < 24 && p.offered ? club.id : null);
      p.offered = false;
      news(world, club.id, `${playerName(p)}'s contract has ended and he has left the club.`);
    }
    for (const id of (club.loanedOut || []).slice()) {
      const p = world.players[id];
      if (p && p.con && p.con.end <= world.season) { endLoan(world, p); }
    }
  }
  for (const id of world.free.slice()) {
    const p = world.players[id];
    if (p.pre) {
      const buyer = world.clubs[p.pre.club];
      const c = p.pre.contract;
      p.pre = null;
      if (buyer) completeTransfer(world, p, buyer, 0, c);
    }
  }
}

// Keep a realistic pool of free agents (released players, players back from abroad).
export function topUpFreeAgents(world) {
  const want = 140;
  world.free = world.free.filter(id => world.players[id]);
  while (world.free.length < want) {
    const lvl = pick([2, 3, 3, 4, 4, 4, 5, 5, 5, 5]);
    const q = (COUNTRY.tiers[lvl] ? COUNTRY.tiers[lvl].quality : COUNTRY.feederQuality) - 5 + normal() * 3;
    const p = makePlayer(world, 0, q, pick(squadTemplate(20)));
    makeFree(world, p);
  }
}

// Free agents who stay unsigned for a year retire or drift out of the game.
export function pruneFreeAgents(world) {
  for (const id of world.free.slice()) {
    const p = world.players[id];
    if (!p) continue;
    if (world.date - (p.freeSince || world.date) > 330 || (p.age >= 33 && chance(0.5))) {
      world.free = world.free.filter(x => x !== id);
      delete world.players[id];
    }
  }
}

// ---------- Computer-run clubs ----------

function groupsOf(world, club) {
  const want = {}, have = {}, best = {};
  squadTemplate(COUNTRY.tiers[Math.min(club.tier, COUNTRY.tiers.length - 1)].squad).forEach(c => { const k = squadKey(c); want[k] = (want[k] || 0) + 1; });
  for (const id of club.squad) {
    const p = world.players[id];
    if (p.inj && p.inj.days > 120) continue; // long-term injured don't count
    const k = squadKey(p.pos);
    have[k] = (have[k] || 0) + 1;
    best[k] = Math.max(best[k] || 0, p.ovr);
  }
  return { want, have, best };
}

function needFor(world, club) {
  const { want, have, best } = groupsOf(world, club);
  let short = null, worst = null, worstGap = 1.5;
  for (const k of Object.keys(want)) {
    if ((have[k] || 0) < want[k]) { short = k; break; }
    const gap = club.rep - (best[k] || 0);
    if (gap > worstGap) { worstGap = gap; worst = k; }
  }
  if (short) return { key: short, q: club.rep - 2, depth: true };
  if (worst) return { key: worst, q: club.rep + 1, depth: false };
  return null;
}

// The position group whose best player falls furthest behind the club's level.
function upgradeFor(world, club) {
  const { best } = groupsOf(world, club);
  const key = Object.keys(best).sort((a, b) => best[a] - best[b])[0];
  return key && best[key] < club.rep + 3 ? { key, q: club.rep + 1, depth: false } : null;
}

function roomForWages(world, club) {
  if (club.fin.bal < 0) return 0; // in debt: no new wages
  return club.fin.wBudget * 1.05 - totalWages(world, club);
}

// Compensation due on a free signing: computer clubs only take on what they can comfortably pay.
function compOk(world, p, club) {
  if (p.club) return true;
  let cost = trainingCost(world, p, club);
  if (p.comp && p.comp.until >= world.date && p.age < 24 && world.clubs[p.comp.club]) cost += marketWage(p) * 52 * 1.2;
  return cost <= 0 || cost <= Math.max(0, club.fin.bal) * 0.25;
}

function willMove(world, p, buyer) {
  if (!compOk(world, p, buyer)) return null;
  const d = playerDemand(world, p, buyer);
  return d.willing ? d : null;
}

function candidates(world, club, need, pool) {
  const out = [];
  for (const p of pool) {
    if (!p || world.players[p.id] !== p || p.club === club.id || p.loan || p.pre || p.acad || p.draft || p.bt || p.waiv || p.reent || p.rights) continue;
    if (squadKey(p.pos) !== need.key) continue;
    if (noFeeInLeague(club, world.clubs[p.club])) continue; // clubs in that league trade instead
    // Players far better than a small club rarely drop that far: at the lowest wages there is little money to tempt
    // them, so the gap shrinks lower down the game.
    if (p.ovr < need.q - 2 || p.ovr > need.q + (need.q >= 60 ? 9 : need.q >= 50 ? 6 : 4) || p.age > 32 || (p.age < 18)) continue;
    if (p.inj && p.inj.days > 21) continue;
    out.push(p);
  }
  return out;
}

// Players by the country of their club, built once a day for the market.
let midx = { world: null, date: -1, all: null, byC: null };
function marketIndex(world) {
  if (midx.world === world && midx.date === world.date) return midx;
  const all = Object.values(world.players), byC = {};
  for (const p of all) { const c = p.club && world.clubs[p.club]; if (!c) continue; const k = c.abroad || 'ENG'; (byC[k] = byC[k] || []).push(p); }
  midx = { world, date: world.date, all, byC };
  return midx;
}

function aiTry(world, club, kind) {
  // A club with plenty to spend buys to get better, not only to fill gaps, and will pay over the odds.
  const rich = kind === 'window' && club.fin.tBudget > (club.fin.income || 1) * 0.25;
  const need = needFor(world, club) || (rich && chance(0.5) ? upgradeFor(world, club) : null);
  if (!need) return;
  const room = roomForWages(world, club);
  const pool = [];
  // Clubs look mostly at home: clubs abroad mostly at their own country's players, English clubs mostly at England's.
  const { all, byC } = marketIndex(world);
  const home = byC[club.abroad || 'ENG'] || [];
  for (let i = 0; i < 160; i++) pool.push(chance(0.8) && home.length ? home[Math.floor(rand() * home.length)] : all[Math.floor(rand() * all.length)]);
  for (const id of world.free) if (chance(0.5)) pool.push(world.players[id]);
  const cands = candidates(world, club, need, pool);
  let best = null, bestScore = -1e9;
  for (const p of cands) {
    const seller = p.club ? world.clubs[p.club] : null;
    if (seller && kind !== 'window') continue;
    if (seller && club.embargo === world.season) continue; // under a transfer embargo
    if (seller && seller.id !== world.followed && rankInSquad(world, seller, p) < 2 && seller.tier <= club.tier) continue; // rivals keep their best
    const fee = seller ? roundFee(askingPrice(world, p) * (rich ? 1 + 0.25 * rand() : 1)) : 0;
    if (fee > club.fin.tBudget) continue;
    const d = willMove(world, p, club);
    if (!d || d.wage > room) continue;
    if (!canRegister(world, club, p, false).ok) continue;
    const score = p.ovr + (p.age <= 23 ? Math.max(0, p.pot - p.ovr) * 0.3 : 0) - (p.age >= 30 ? (p.age - 29) * 1.5 : 0) - fee / Math.max(1, club.fin.tBudget) * 3;
    if (score > bestScore) { bestScore = score; best = { p, fee, d }; }
  }
  // Some of their business is with the rest of the world's clubs.
  if (kind === 'window' && need.q >= 40 && chance(best ? 0.25 : 0.6) && !noFeeInLeague(club, club)) {
    const t = buyTracked(world, club, need.key, need.q, room, { demand: p => { const f = { ...p, club: 0, con: { wage: p.con.wage } }, d = playerDemand(world, f, club); return d.willing ? d : null; }, ok: p => canRegister(world, club, { ...p, club: 0 }, false).ok });
    if (t) {
      const { p, fee, d } = t;
      p.club = 0; p.con = null; world.players[p.id] = p;
      completeTransfer(world, p, club, fee, { wage: d.wage, years: d.years, status: d.status }, { from: t.f.lc.name });
      return;
    }
  }
  if (!best) return;
  const { p, fee, d } = best;
  if (p.club === world.followed) {
    // Our player: the offer comes to us.
    if (!world.offers.some(o => o.pid === p.id && o.from === club.id && o.status === 'open'))
      world.offers.push({ id: world.nextOfferId++, pid: p.id, from: club.id, fee: roundFee(fee * (0.85 + rand() * 0.25)), type: 'buy', status: 'open', expires: world.date + 7 });
    return;
  }
  completeTransfer(world, p, club, fee, { wage: d.wage, years: d.years, status: d.status });
}

// Clubs trim squads that have grown too big.
function aiTrim(world, club) {
  const max = COUNTRY.tiers[Math.min(club.tier, COUNTRY.tiers.length - 1)].squad + 4;
  if (club.id === world.followed) return;
  while (club.squad.length > max) {
    const ps = club.squad.map(id => world.players[id]).filter(p => !p.loan && !p.bt).sort((a, b) => (a.ovr - (a.age < 22 ? (a.pot - a.ovr) * 0.5 : 0)) - (b.ovr - (b.age < 22 ? (b.pot - b.ovr) * 0.5 : 0)));
    const p = ps[0];
    if (!p) break;
    releasePlayer(world, p, true);
  }
  // Over the registration limit for senior players: outside a window the weakest are simply left off the league
  // list (see registration.js); in a window the club releases them.
  while (windowFor(world) && seniorCount(world, club) > squadLimit(club)) {
    const p = club.squad.map(id => world.players[id]).filter(x => x.age >= 21 && !x.loan && !x.bt).sort((a, b) => a.ovr - b.ovr)[0];
    if (!p) break;
    releasePlayer(world, p, true);
  }
}

// Clubs fill gaps from free agents at any time of year.
function aiFreeAgent(world, club) {
  const need = needFor(world, club);
  if (!need || !need.depth) return;
  // A club that is short of bodies will find a modest wage for a squad player.
  const short = club.squad.length < COUNTRY.tiers[Math.min(club.tier, COUNTRY.tiers.length - 1)].squad;
  const room = Math.max(roomForWages(world, club), short ? marketWage({ ovr: Math.round(club.rep) - 3, age: 26 }) : 0);
  const cands = candidates(world, club, { key: need.key, q: need.q - 3 }, world.free.map(id => world.players[id]));
  // Clubs abroad mostly sign their own country's free agents; everyone needs the player registered (work permits).
  const ok = cands.filter(p => (!club.abroad || p.nat === club.abroad || chance(0.1)) && canRegister(world, club, p, false).ok).filter(p => { const d = willMove(world, p, club); return d && d.wage <= room + 200; }).sort((a, b) => b.ovr - a.ovr);
  const p = ok[0];
  if (!p) return;
  const d = playerDemand(world, p, club);
  completeTransfer(world, p, club, 0, { wage: d.wage, years: Math.min(2, d.years), status: d.status });
}

// Renew or let go of players entering the last months of their deals (January to May).
function aiRenewals(world, club) {
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p.con || p.loan || yearsLeft(world, p) !== 1 || p.renewChecked === world.season) continue;
    p.renewChecked = world.season;
    const keep = (p.ovr >= club.rep - 5 && p.age <= 31) || (p.ovr >= club.rep + 2 && p.age <= 34) || (p.age <= 22 && p.pot >= club.rep);
    if (keep) {
      const d = playerDemand(world, p, club);
      if (d.wage <= roomForWages(world, club) + p.con.wage) {
        p.con = { wage: Math.max(d.wage, p.con.wage), end: world.season + 1 + Math.min(3, d.years - 1), status: d.status };
        continue;
      }
    }
    if (p.age < 24) p.offered = true; // a token offer protects compensation rights
  }
}

// Young players who are not getting games go out on loan (AI clubs only).
function aiLoans(world, club) {
  if (club.id === world.followed) return;
  const ranked = club.squad.map(id => world.players[id]).filter(p => !p.loan).sort((a, b) => b.ovr - a.ovr);
  const spare = ranked.slice(16).filter(p => p.age <= 22 && !p.inj);
  for (const p of spare.slice(0, 1)) {
    // Find a club a level or two lower that would play him.
    const targets = Object.values(world.clubs).filter(c => c.id !== club.id && !c.abroad && c.tier >= club.tier + 1 && c.tier <= club.tier + 3 && c.tier < COUNTRY.tiers.length && c.id !== world.followed);
    const c = targets.find(t => p.ovr >= t.rep - 3 && canRegister(world, t, p, true).ok);
    if (c) completeLoan(world, p, c, 50 + Math.round(rand() * 2) * 25, loanEndDay(world));
  }
}

export function loanEndDay(world, half = false) {
  if (half) return dayNumber(world.season + 1, 1, 2);
  return dayNumber(world.season + 1, 5, 31);
}

// Called once a week.
export function marketWeek(world) {
  if (!world.free) world.free = [];
  const w = windowFor(world);
  const d = new Date(world.date * 86400000);
  const month = d.getUTCMonth() + 1;
  const clubs = shuffle(Object.values(world.clubs).filter(c => c.fin));
  const wk = Math.floor(world.date / 7);
  for (const club of clubs) {
    if (club.id === world.followed) continue;
    // Partly-detailed clubs abroad do their business every other week, twice as keenly.
    // A club in debt puts its most valuable player up for sale.
    if (w && club.fin.bal < 0) { const v = club.squad.map(id => world.players[id]).filter(p => p && p.con && !p.loan && !p.bt).sort((a, b) => playerValue(world, b) - playerValue(world, a))[0]; if (v) v.listed = true; }
    const slow = club.partial;
    if (slow && (wk + (+club.id || 0)) % 2) continue;
    const k = slow ? 2 : 1;
    if (w && chance(Math.min(0.95, k * (w.kind === 'summer' ? 0.55 : 0.3) * (club.fin.tBudget > (club.fin.income || 1) * 0.25 ? 1.5 : 1)))) aiTry(world, club, 'window');
    aiFreeAgent(world, club);
    const tmpl = COUNTRY.tiers[Math.min(club.tier, COUNTRY.tiers.length - 1)].squad;
    if (club.squad.length < tmpl - 1) ensureMinimum(world, club, tmpl - 1, true);
    if (month >= 1 && month <= 5) aiRenewals(world, club);
    if (w && chance(0.15 * k)) aiLoans(world, club);
    aiTrim(world, club);
  }
  // Early January: a reminder about our contracts running out this summer.
  if (month === 1 && d.getUTCDate() <= 7 && world.followed) {
    const exp = world.clubs[world.followed].squad.map(id => world.players[id]).filter(p => p.con && !p.loan && yearsLeft(world, p) === 1);
    if (exp.length) world.news.unshift({ d: world.date, text: `Contracts ending this summer: ${exp.map(p => p.l).join(', ')}. Offer new deals from their player pages, or they leave on 1 July.` });
  }
  // Interest in players we have listed.
  if (w) {
    const mine = world.clubs[world.followed];
    if (mine) for (const id of mine.squad) {
      const p = world.players[id];
      if ((p.listed || p.req) && chance(0.35)) offerFor(world, p, 'buy');
      // Bigger clubs come in for our best players now and then.
      else if (!p.listed && !p.loan && p.age <= 31 && p.ovr >= (mine.str || 50) + 4 && chance(0.04)) bigOffer(world, mine, p);
      if (p.loanListed && chance(0.4)) offerFor(world, p, 'loan');
    }
  }
  // A big club pays the release clause of one of our players (Spain): we cannot stop it if he wants to go.
  if (w && world.followed) clauseRaid(world, world.clubs[world.followed]);
  // Reminders about our options to buy before loans end.
  for (const p of Object.values(world.players)) {
    if (p.loan && p.loan.opt && p.club === world.followed && !p.loan.opt.must && !p.loan.opt.told && p.loan.until - world.date <= 28) {
      p.loan.opt.told = true;
      news(world, p.club, `Our option to buy ${playerName(p)} for ${money(p.loan.opt.fee)} runs out when his loan ends on ${formatDate(p.loan.until, false)}. Take it up from his page.`);
    }
  }
  addonsWeek(world);
  draftWeek(world);
  bTeamWeek(world);
  mlsWeek(world);
  if ((world.waivers || []).length) waiversWeek(world, draftOrder(world), makeFree);
  if ((world.reentry || []).length) reentryWeek(world);
  // Loans that have run their course.
  for (const p of Object.values(world.players)) if (p.loan && p.loan.until <= world.date) endLoan(world, p);
  // Offers expire.
  for (const o of world.offers) if (o.status === 'open' && o.expires < world.date) { o.status = 'expired'; turnedDown(world, o); }
  world.offers = world.offers.filter(o => o.status === 'open' || world.date - o.expires < 30);
}

function clauseRaid(world, mine) {
  if (!mine || !CLAUSE_COUNTRIES.has(countryOf(mine))) return;
  for (const id of mine.squad) {
    const p = world.players[id];
    if (!hasClause(world, p) || p.ovr < (mine.str || 50) + 6 || !chance(0.01)) continue;
    const rc = releaseClause(world, p);
    const buyers = Object.values(world.clubs).filter(c => c.id !== mine.id && c.fin && (c.rep || 0) >= (mine.rep || 0) + 5 && c.fin.tBudget >= rc && p.ovr >= (c.rep || 0) - 2 && canRegister(world, c, p, false).ok);
    const c = pick(buyers);
    if (!c) continue;
    const d = playerDemand(world, p, c);
    if (!d.willing) continue;
    completeTransfer(world, p, c, rc, { wage: d.wage, years: d.years, status: d.status }, { clause: true });
    news(world, mine.id, `${c.name} have paid the ${money(rc)} release clause of ${playerName(p)}, and he has agreed to join them. We could not stop it.`);
    return;
  }
}

// Add-ons and loan options in computer clubs' offers.
function aiAddon(fee) {
  if (fee < 200000 || !chance(0.4)) return null;
  const [kind, n] = pick(['apps:10', 'apps:25', 'apps:25', 'apps:50', 'promo:1', 'caps:5', 'caps:10']).split(':');
  return { fee: roundFee(fee * (0.15 + rand() * 0.25)), kind, n: +n };
}
function aiLoanOpt(world, p) {
  const r = rand();
  if (r > 0.45) return null;
  return { fee: roundFee(askingPrice(world, p) * (0.85 + rand() * 0.3)), must: r < 0.15 };
}

function offerFor(world, p, type) {
  // Clubs anywhere in the world may want him: one that does is brought into full detail to make its offer.
  if (type === 'buy' && chance(0.35)) {
    const ask = askingPrice(world, p), c = suitor(world, p, ask * 0.7, hooks.scoutClub);
    if (c && canRegister(world, c, p, false).ok) {
      const fee = roundFee(Math.min(c.fin.tBudget, ask * (0.65 + rand() * 0.45)));
      if (fee >= ask * 0.5) { world.offers.push({ id: world.nextOfferId++, pid: p.id, from: c.id, fee, type, share: 0, status: 'open', expires: world.date + 7, addon: aiAddon(fee) }); return; }
    }
  }
  const clubs = Object.values(world.clubs).filter(c => c.id !== world.followed && c.fin && !c.abroad && c.tier < COUNTRY.tiers.length);
  const fits = clubs.filter(c => (type === 'loan' ? p.ovr >= c.rep - 4 && c.tier >= world.clubs[world.followed].tier : p.ovr >= c.rep - 3) && canRegister(world, c, p, type === 'loan').ok);
  const c = pick(fits.length ? fits : clubs);
  if (!c) return;
  const fee = type === 'buy' ? roundFee(askingPrice(world, p) * (0.6 + rand() * 0.45)) : 0;
  if (type === 'buy' && fee > c.fin.tBudget) return;
  world.offers.push({ id: world.nextOfferId++, pid: p.id, from: c.id, fee, type, share: type === 'loan' ? pick([50, 75, 100]) : 0, status: 'open', expires: world.date + 7,
    ...(type === 'buy' ? { addon: aiAddon(fee) } : { opt: aiLoanOpt(world, p) }) });
}

// A bigger club's bid for one of our players.
function bigOffer(world, mine, p) {
  const clubs = Object.values(world.clubs).filter(c => c.id !== mine.id && c.fin && !c.abroad && c.tier < COUNTRY.tiers.length
    && (c.rep || 0) >= (mine.rep || 0) + 4 && p.ovr >= (c.rep || 0) - 3 && canRegister(world, c, p, false).ok);
  const c = pick(clubs);
  if (!c) return;
  const fee = roundFee(askingPrice(world, p) * (0.7 + rand() * 0.45));
  if (fee > c.fin.tBudget) return;
  world.offers.push({ id: world.nextOfferId++, pid: p.id, from: c.id, fee, type: 'buy', share: 0, status: 'open', expires: world.date + 7, big: true, addon: aiAddon(fee) });
  news(world, mine.id, `${c.name} have made an offer of ${money(fee)} for ${playerName(p)}.`);
}

// We said no (or let it run out): an ambitious player may take it badly, and a promise to sell may be broken.
export function turnedDown(world, o) {
  const p = world.players[o.pid];
  if (p && p.club === world.followed) offerTurnedDown(world, o, askingPrice(world, p));
}

// An AI club's answer when we accept their offer: the player agrees terms if it suits him.
export function acceptOffer(world, o) {
  const p = world.players[o.pid], buyer = world.clubs[o.from];
  if (!p || !buyer || p.club !== world.followed) { o.status = 'void'; return { ok: false, text: 'That offer is no longer possible.' }; }
  if (o.type === 'loan') {
    if (!canRegister(world, buyer, p, true).ok) { o.status = 'void'; return { ok: false, text: `${buyer.name} can no longer register him.` }; }
    completeLoan(world, p, buyer, o.share, loanEndDay(world, windowFor(world)?.kind === 'summer' && chance(0.3)), o.opt || null);
    o.status = 'done';
    return { ok: true, text: `${playerName(p)} has joined ${buyer.name} on loan.` };
  }
  const d = playerDemand(world, p, buyer);
  if (!d.willing) { o.status = 'void'; return { ok: false, text: `${playerName(p)} ${d.reason}, so the deal is off.` }; }
  if (!windowFor(world)) { o.status = 'void'; return { ok: false, text: 'The transfer window is closed.' }; }
  completeTransfer(world, p, buyer, o.fee, { wage: d.wage, years: d.years, status: d.status }, { addon: o.addon || null });
  o.status = 'done';
  return { ok: true, text: `${playerName(p)} has joined ${buyer.name} for ${money(o.fee)}.` };
}

// A counter-offer to an AI club: they pay up to what they think he is worth to them.
export function counterOffer(world, o, fee) {
  const p = world.players[o.pid];
  const limit = askingPrice(world, p) * (0.95 + rand() * 0.25) * (2 - negF(world));
  const buyer = world.clubs[o.from];
  if (fee <= limit && fee <= buyer.fin.tBudget * 1.1) { o.fee = fee; return acceptOffer(world, o); }
  o.status = 'rejected';
  return { ok: false, text: `${buyer.name} will not pay ${money(fee)} and have walked away.` };
}

// ---------- Setting up a new world ----------

export function setupMarket(world) {
  world.free = []; world.offers = []; world.transfers = []; world.known = {}; world.scouting = []; world.nextOfferId = 1;
  for (const club of Object.values(world.clubs)) {
    initFinances(world, club);
    const ranked = club.squad.map(id => world.players[id]).sort((a, b) => b.ovr - a.ovr);
    ranked.forEach((p, i) => initialContract(world, p, club, i, ranked.length));
    // Start every club with a wage bill a little inside its budget.
    const tot = ranked.reduce((a, p) => a + p.con.wage, 0);
    const k = Math.min(1.8, (club.fin.wBudget * (0.85 + rand() * 0.1)) / Math.max(1, tot));
    ranked.forEach(p => { p.con.wage = Math.max(100, Math.round(p.con.wage * k / 50) * 50); });
  }
  topUpFreeAgents(world);
}

// 1 July each year: contracts end, pre-contracts go through, youngsters arrive, budgets are set.
export function summerDay(world) {
  for (const c of Object.values(world.clubs)) if (c.parachute && c.parachute.seasons > 0) c.parachute.seasons--;
  contractDay(world);
  academySummer(world);
  academyIntake(world);
  if (world.mgr && world.mgr.club) grow(world, 'jpot', 0.6);
  pruneFreeAgents(world);
  topUpFreeAgents(world);
  for (const c of Object.values(world.clubs)) { if (!c.fin) initFinances(world, c); c.loansThisSeason = 0; c.fin.spent = 0; c.fin.got = 0; setBudgets(world, c); }
}

// If our squad has run very low, the assistant signs free agents so a team can be fielded.
export function ensureMinimum(world, club, min = 16, quiet = false) {
  let guard = 0;
  if (world.free.length < 40) topUpFreeAgents(world);
  while (club.squad.filter(id => { const p = world.players[id]; return !p.inj; }).length < min && guard++ < 20) {
    const need = needFor(world, club) || { key: 'CM', q: club.rep - 3 };
    // Squad fillers: players around the club's own level, on wages it can afford.
    const target = club.rep - 3;
    const pool = world.free.map(id => world.players[id]).filter(p => (squadKey(p.pos) === need.key || guard > 5) && (p.ovr <= club.rep + 2 || guard > 8))
      .sort((a, b) => Math.abs(a.ovr - target) - Math.abs(b.ovr - target));
    const p = pool.find(x => canRegister(world, club, x, false).ok && (compOk(world, x, club) || guard > 12));
    if (!p) { if (guard > 10) topUpFreeAgents(world); continue; }
    const levelWage = marketWage({ ovr: Math.round(club.rep), age: 26 });
    completeTransfer(world, p, club, 0, { wage: Math.min(marketWage(p), levelWage), years: 1, status: 'back' });
    if (!quiet) world.news.unshift({ d: world.date, text: `With the squad short of players, your assistant signed ${playerName(p)} on a one-year deal.` });
  }
}

// ---------- Scouting ----------

export function knowsExactly(world, p) {
  return p.club === world.followed || (p.loan && p.loan.from === world.followed) || !!world.known[p.id];
}

// An estimate of a player's rating for players we have not scouted.
export function estimate(world, p) {
  if (knowsExactly(world, p)) return { lo: p.ovr, hi: p.ovr, exact: true };
  const mine = world.clubs[world.followed];
  const near = p.club && mine && world.clubs[p.club] && world.clubs[p.club].tier === mine.tier;
  // How well our scouts know the player's part of the world.
  const q = mine ? knowledge(world, playerRegion(world, p)) : 30;
  const sw = mine ? Math.max(2, Math.round(7 * (1.25 - q / 100))) : 6;
  // Our manager's own eye narrows (or widens) the range.
  const ja = mine ? abOf(world, mine, 'jab') : 40;
  const w = Math.max(1, Math.round((near ? Math.max(2, Math.round(sw / 2)) : sw) * (1.3 - 0.6 * ja / 100)));
  const off = ((p.id * 7919) % (w + 1)) - Math.floor(w / 2);
  const mid = p.ovr + off;
  return { lo: mid - w, hi: mid + w, exact: false };
}

export function estimateText(world, p) {
  const e = estimate(world, p);
  return e.exact ? `${p.ovr}` : `about ${e.lo} to ${e.hi}`;
}

// A player's wage in words: exact once we know him, otherwise what our scouts would guess. short: for a table cell.
export function wageText(world, p, short = false) {
  const w = p.con ? p.con.wage : 0, tail = short ? '' : ' a week';
  if (knowsExactly(world, p)) return `${money(w)}${tail}`;
  const mid = w * (0.9 + ((p.id * 7919) % 21) / 100);
  return `about ${money(mid * 0.85)} to ${money(mid * 1.15)}${tail}`;
}

export function startScouting(world, p) {
  if (knowsExactly(world, p) || world.scouting.some(s => s.pid === p.id)) return false;
  const q = knowledge(world, playerRegion(world, p));
  world.scouting.push({ pid: p.id, done: world.date + Math.max(3, Math.round(11 - q / 15)) });
  return true;
}

export function scoutingWeek(world) {
  for (const s of world.scouting.slice()) {
    if (s.done <= world.date) {
      world.known[s.pid] = true;
      const p = world.players[s.pid];
      grow(world, 'jab', 0.15); grow(world, 'jpot', 0.05);
      world.scouting = world.scouting.filter(x => x !== s);
      if (p) world.news.unshift({ d: world.date, text: `Scouting report ready: ${playerName(p)} is rated ${p.ovr} and could reach about ${Math.round(Math.max(p.ovr, p.pot) / 5) * 5}.` });
    }
  }
}

export { STATUS, STATUS_ORDER, money, playerValue, marketWage, yearsLeft };
