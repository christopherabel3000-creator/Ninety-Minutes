// Money: player values and wages, club income, budgets and weekly finances. All amounts in pounds.
import { rand, normal } from './rng.js';
import { COUNTRY } from './world.js';
import { projectedIncome, staffWages } from './club.js';

export function money(v) {
  const a = Math.abs(v), sign = v < 0 ? 'minus ' : '';
  if (a >= 1e6) return `${sign}£${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)} million`;
  if (a >= 1e3) return `${sign}£${Math.round(a / 1e3)}k`;
  return `${sign}£${Math.round(a)}`;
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
  if (p.age <= 23) eff += (p.pot - p.ovr) * (0.55 - (p.age - 17) * 0.06);
  let v = Math.pow(10, 4.5 + 0.1 * (eff - 50));
  if (eff > 80) v *= 1 + (eff - 80) * 0.05;
  if (p.age >= 29) v *= Math.max(0.15, 1 - 0.13 * (p.age - 28));
  if (p.age <= 19) v *= 0.85;
  const left = yearsLeft(world, p);
  v *= left <= 0 ? 0.35 : left === 1 ? 0.65 : left === 2 ? 0.88 : 1;
  return roundFee(Math.max(1000, v));
}

// Going weekly wage for a player of this ability.
export function marketWage(p) {
  // Wages climb faster at the top of the game.
  let w = Math.min(500000, Math.pow(10, 3.25 + 0.08 * (Math.min(p.ovr, 66) - 57) + 0.115 * Math.max(0, p.ovr - 66)));
  if (p.age >= 30) w *= 0.92;
  if (p.age <= 20) w *= 0.6;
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
// Running costs other than player wages (staff, stadium, travel, academy).
const OPEX = 0.25;

export function setBudgets(world, club) {
  const f = club.fin;
  f.income = club.stadium ? projectedIncome(world, club) : seasonIncome(club);
  f.wBudget = Math.round(f.income * WAGE_SHARE[Math.min(club.tier, WAGE_SHARE.length - 1)] / 52);
  f.tBudget = Math.max(0, Math.round(Math.min(f.bal * 0.6, f.income * 0.5) / 1000) * 1000);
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
    s += p.loan ? p.con.wage * p.loan.share / 100 : p.con.wage;
  }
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
