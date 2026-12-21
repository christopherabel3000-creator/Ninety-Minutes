// Money: player values and wages, club income, budgets and weekly finances. All amounts in pounds.
import { rand, normal } from './rng.js';
import { COUNTRY } from './world.js';
import { projectedIncome, staffWages } from './club.js';

// Money is kept in pounds; it is shown (and typed) in the money of our club's country, at fixed approximate
// exchange rates (late 2026). Countries not listed use US dollars.
const EURO = 'AUT BEL CRO CYP EST FIN FRA GER GRE IRL ITA LVA LTU LUX MLT NED POR SVK SVN ESP AND SMR MNE KOS'.split(' ');
const CUR = {
  GBP: ['£', 1, 'pounds'], EUR: ['€', 1.17, 'euros'], USD: ['$', 1.32, 'US dollars'], CAD: ['C$', 1.85, 'Canadian dollars'], MXN: ['MX$', 24, 'Mexican pesos'],
  BRL: ['R$', 7.2, 'reais'], ARS: ['AR$', 1650, 'Argentine pesos'], JPY: ['¥', 200, 'yen'], KRW: ['₩', 1850, 'won'], CNY: ['CN¥', 9.5, 'yuan'],
  AUD: ['A$', 2.0, 'Australian dollars'], CHF: ['CHF ', 1.06, 'Swiss francs'], SEK: ['SEK ', 12.6, 'Swedish kronor'], NOK: ['NOK ', 13.4, 'Norwegian kroner'],
  DKK: ['DKK ', 8.7, 'Danish kroner'], PLN: ['zł', 4.9, 'złoty'], CZK: ['Kč', 28, 'Czech koruny'], HUF: ['Ft', 450, 'forints'], RON: ['lei ', 5.9, 'lei'],
  TRY: ['₺', 55, 'lira'], SAR: ['SAR ', 4.95, 'riyals'], AED: ['AED ', 4.85, 'dirhams'], QAR: ['QAR ', 4.8, 'riyals'], ZAR: ['R', 23.5, 'rand'],
  EGP: ['E£', 64, 'Egyptian pounds'], RUB: ['₽', 105, 'roubles'], UAH: ['₴', 55, 'hryvnias'], COP: ['COL$', 5300, 'Colombian pesos'], CLP: ['CLP$', 1250, 'Chilean pesos'],
  INR: ['₹', 115, 'rupees'], ISK: ['ISK ', 165, 'krónur'], SRD: ['SRD ', 48, 'Suriname dollars'],
};
const CUR_OF = { ENG: 'GBP', SCO: 'GBP', WAL: 'GBP', NIR: 'GBP', USA: 'USD', USL: 'USD', MNP: 'USD', ECU: 'USD', SLV: 'USD', PAN: 'USD', CAN: 'CAD', MEX: 'MXN', BRA: 'BRL', ARG: 'ARS',
  JPN: 'JPY', KOR: 'KRW', CHN: 'CNY', AUS: 'AUD', SUI: 'CHF', SWE: 'SEK', NOR: 'NOK', DEN: 'DKK', FRO: 'DKK', POL: 'PLN', CZE: 'CZK', HUN: 'HUF', ROU: 'RON',
  TUR: 'TRY', KSA: 'SAR', UAE: 'AED', QAT: 'QAR', RSA: 'ZAR', EGY: 'EGP', RUS: 'RUB', UKR: 'UAH', COL: 'COP', CHI: 'CLP', IND: 'INR', ISL: 'ISK', SUR: 'SRD' };
let cur = CUR.GBP;
export function setCurrency(code) { cur = CUR[EURO.includes(code) ? 'EUR' : CUR_OF[code] || (code ? 'USD' : 'GBP')] || CUR.GBP; }
export const currencyName = () => cur[2];
export const toLocal = v => Math.round(v * cur[1]);
export const fromLocal = v => v / cur[1];
export function money(v) {
  const x = v * cur[1], a = Math.abs(x), sign = x < 0 ? 'minus ' : '', s = cur[0];
  if (a >= 1e9) return `${sign}${s}${(a / 1e9).toFixed(1)} billion`;
  if (a >= 1e6) return `${sign}${s}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)} million`;
  if (a >= 1e3) return `${sign}${s}${Math.round(a / 1e3)}k`;
  return `${sign}${s}${Math.round(a)}`;
}
export function weekly(v) { return `${money(v)} a week`; }

// Round a fee the way clubs quote them.
export function roundFee(v) {
  if (v >= 1e7) return Math.round(v / 5e5) * 5e5;
  if (v >= 1e6) return Math.round(v / 1e5) * 1e5;
  if (v >= 1e5) return Math.round(v / 1e4) * 1e4;
  if (v >= 1e4) return Math.round(v / 1e3) * 1e3;
  return Math.max(0, Math.round(v / 500) * 500);
}

// Market value: ability (with potential for young players), age, and time left on the contract.
export function playerValue(world, p) {
  let eff = p.ovr;
  if (p.age <= 23) eff += Math.max(0, p.pot - p.ovr) * (0.55 - (p.age - 17) * 0.06);
  // Ten times the value for every ten points up to the level of a good top-division player (76, about £13
  // million); above that the market flattens, as real fees do: about £45 million at 85, £90 million at 90 and
  // £175 million at 95, before the club's own premium for its key players.
  let v = eff <= 76 ? Math.pow(10, 4.5 + 0.1 * (eff - 50)) : Math.pow(10, 7.1) * Math.pow(10, 0.06 * (eff - 76));
  if (p.age >= 29) v *= Math.max(0.15, 1 - 0.13 * (p.age - 28));
  if (p.age <= 19) v *= 0.85;
  const left = yearsLeft(world, p);
  v *= left <= 0 ? 0.35 : left === 1 ? 0.65 : left === 2 ? 0.88 : 1;
  // Award winners are worth a little more (up to 15%).
  v *= 1 + Math.min(0.15, (p.prest || 0) * 0.03);
  return roundFee(Math.max(1000, v));
}

// Going weekly wage for a player of this ability.
export function marketWage(p) {
  // Wages climb faster at the top of the game.
  // About £100k a week at 80, £250k at 85 and the top of the game (£500k) around 90.
  let w = Math.min(500000, Math.pow(10, 3.25 + 0.08 * (Math.min(p.ovr, 66) - 57) + 0.075 * Math.max(0, p.ovr - 66)));
  if (p.age >= 30) w *= 0.92;
  if (p.age <= 20) w *= 0.6;
  w *= 1 + Math.min(0.15, (p.prest || 0) * 0.03);
  return Math.max(150, Math.round(w / 50) * 50);
}

export function yearsLeft(world, p) {
  if (!p.con) return 0;
  return p.con.end - world.season; // contracts run to 30 June of `end`
}

// Season income by level, scaled by club size (gates, TV, commercial). Real-world magnitudes.
const INCOME = [[110e6, 520e6], [14e6, 60e6], [4e6, 16e6], [2.2e6, 7e6], [1.2e6, 4e6]];
export function seasonIncome(club) {
  const r = club.tier < INCOME.length ? INCOME[club.tier] : [0.5e6, 1.4e6];
  const s = Math.max(0, Math.min(1, (club.size - 20) / 80));
  let inc = r[0] + (r[1] - r[0]) * s * s;
  if (club.parachute && club.parachute.seasons > 0) inc += club.parachute.amount;
  return Math.round(inc);
}

// Share of income the board lets the manager spend on wages (close to each league's cost rules).
const WAGE_SHARE = [0.62, 0.78, 0.55, 0.5, 0.72, 0.65];
// Clubs abroad have no parachute payments or English transfer money coming down, so they keep a little more back.
const WAGE_SHARE_ABROAD = [0.62, 0.62, 0.52, 0.48, 0.46, 0.46];
// Running costs other than player wages (staff, stadium, travel, academy).
const OPEX = 0.25;

export function setBudgets(world, club) {
  const f = club.fin;
  f.income = club.stadium ? projectedIncome(world, club) : seasonIncome(club);
  // What the board released from last year's surplus (see yearEnd in club.js) comes on top of the usual budgets.
  const sp = f.plan || { transfers: 0, wages: 0 };
  const share = (club.abroad ? WAGE_SHARE_ABROAD : WAGE_SHARE)[Math.min(club.tier, WAGE_SHARE.length - 1)];
  // A board short of money tightens the wage budget until the club is back on its feet.
  const care = f.bal < 0 ? 0.8 : f.bal < f.income * 0.1 ? 0.92 : 1;
  f.wBudget = Math.round((f.income * share * care + sp.wages) / 52);
  f.tBudget = Math.max(0, Math.round(Math.min(f.bal * 0.9, Math.min(f.bal * 0.6, f.income * 0.5) + sp.transfers) / 1000) * 1000);
  // The board's budget for backroom staff tracks income too.
  if (club.staff) f.sBudget = Math.round(Math.max(staffWages(club) * 1.1, f.income * 0.004 * (club.tier <= 1 ? 1 : 2.5) / 52 * 52 / 52) / 50) * 50;
}

// Weekly wages a club pays: its own players in full, borrowed players at the agreed share,
// and the rest of the wages of players it has loaned out.
export function totalWages(world, club) {
  let s = 0;
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p || !p.con) continue;
    if (p.bt && p.bt !== club.id) continue; // sent down to the B team: the first team pays
    s += p.loan ? p.con.wage * p.loan.share / 100 : p.con.wage;
  }
  for (const id of club.bsent || []) { const p = world.players[id]; if (p && p.con && p.bt === club.id) s += p.con.wage; }
  for (const id of club.loanedOut || []) {
    const p = world.players[id];
    if (p && p.loan && p.con) s += p.con.wage * (100 - p.loan.share) / 100;
  }
  return Math.round(s);
}

export function initFinances(world, club) {
  club.fin = { bal: 0, income: 0, wBudget: 0, tBudget: 0, spent: 0, got: 0 };
  club.fin.income = club.stadium ? projectedIncome(world, club) : seasonIncome(club);
  club.fin.bal = Math.round(club.fin.income * (0.15 + rand() * 0.25));
  setBudgets(world, club);
}

// One week of money: a 52nd of the season's income in, wages out.
export function financeWeek(world) {
  for (const club of Object.values(world.clubs)) {
    if (!club.fin) initFinances(world, club);
    if (club.tier > COUNTRY.tiers.length - 1) { club.fin.bal += 0; continue; }
    club.fin.bal += Math.round(club.fin.income * (1 - OPEX) / 52 - totalWages(world, club));
  }
}

export function initialContract(world, p, club, rank, size) {
  const wage = marketWage(p) * (0.8 + rand() * 0.4);
  const status = statusForRank(rank, size, p.age);
  p.con = { wage: Math.round(wage / 50) * 50, end: world.season + 1 + Math.floor(rand() * 4), status };
}

export const STATUS = { key: 'Key player', first: 'First team', rot: 'Rotation', back: 'Backup', youth: 'Youth prospect' };
export const STATUS_ORDER = ['key', 'first', 'rot', 'back', 'youth'];

export function statusForRank(rank, size, age) {
  if (age <= 19 && rank > 11) return 'youth';
  if (rank < 4) return 'key';
  if (rank < 11) return 'first';
  if (rank < 16) return 'rot';
  return 'back';
}

export { normal };
