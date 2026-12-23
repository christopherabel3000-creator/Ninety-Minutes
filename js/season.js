import { boardGoals } from './board.js';
import { doubleRR } from './fixtures.js';
import { hooks } from './hooks.js';
import { calibrate, levelQuality, levelSpread } from './levels.js';
import { recordsWeek, seasonAwards, retired, closePlayerSeason, trophy } from './records.js';
hooks.recClose = closePlayerSeason;
hooks.seasonAwards = seasonAwards;
import { trainingYear } from './homegrown.js';
import { dropNtSides, nextNtDay, ntUserMatch } from './ntplay.js';
import { residencyYear } from './foreign.js';
import { rand, normal, shuffle, randInt, chance } from './rng.js';
import { COUNTRY, divKey, dayNumber, placeTier, divisionName, seasonLabel, tierClubCount } from './world.js';
import { clubStrength, ageOneYear, retires, makePlayer, squadTemplate, squadKey } from './players.js';
import { passDays, weekTick, afterMatch, newSeasonState } from './squad.js';
import { marketWeek, scoutingWeek, summerDay, ensureMinimum } from './transfers.js';
import { clubFinanceWeek, homeGate, fansAfterMatch, clubSeasonEnd, academyWeek } from './club.js';
import { trainWeek } from './squad.js';
import { managerWeek, boardAfterMatch, managerSeasonEnd, managerSummer } from './manager.js';
import { dressingWeek, aiDressingWeek } from './dressing.js';
import { scoutNetworkWeek } from './scouting.js';
import { dist } from './geo.js';
import { playFast } from './match.js';
import { setupCups, cupBlankDays, playCupsDay, nextCupDay } from './cups.js';
import { liteAdvance, liteStep, liteTable, overallDiv, CFG } from './lite.js';
import { attach as attachAbroad, nextLiteUserDay, liteMatchDay, abroadWeek, partialWeek } from './abroad.js';
import { contAdvance, playContDay, nextContDay, nextClubContDay, englishContDates, dropGuests } from './continental.js';
import { clearContClashes } from './cups.js';
import { trackWeek, trackYear, trackSummer, grow } from './track.js';
import { clearLiteClashes } from './clashes.js';
import { intlAdvance, intlBlankDays } from './national.js';

// Fixture row: [day, home, away, homeGoals, awayGoals]; goals are -1 until played.
const D = 0, H = 1, A = 2, HG = 3, AG = 4;

// ---------- Calendar ----------

function weekday(day) { return new Date(day * 86400000).getUTCDay(); }

function matchDates(startDay, endDay, rounds, skip = new Set()) {
  const sats = [], tues = [];
  for (let d = startDay; d <= endDay; d++) {
    const w = weekday(d);
    if (skip.has(d)) continue;
    if (w === 6) sats.push(d);
    else if (w === 2) tues.push(d);
  }
  let dates;
  if (sats.length >= rounds) {
    dates = [];
    for (let i = 0; i < rounds; i++) dates.push(sats[Math.round(i * (sats.length - 1) / Math.max(1, rounds - 1))]);
  } else {
    const extra = rounds - sats.length;
    const mid = [];
    // Spread midweek rounds through the season, avoiding the first and last fortnight.
    const usable = tues.filter(d => d > startDay + 14 && d < endDay - 14);
    for (let i = 0; i < extra; i++) mid.push(usable[Math.round((i + 0.5) * usable.length / extra) % usable.length]);
    dates = [...new Set([...sats, ...mid])].sort((a, b) => a - b);
    while (dates.length < rounds) dates.push(dates[dates.length - 1] + 3);
  }
  return dates.sort((a, b) => a - b);
}

function nearestSaturday(day) {
  while (weekday(day) !== 6) day++;
  return day;
}

// ---------- Season start ----------

export function startSeason(world) {
  const y = world.season;
  world.divisions = [];
  for (const c of Object.values(world.clubs)) c.str = clubStrength(world, c);
  const blank = cupBlankDays(y);
  // No football in the top two levels on international-window weekends.
  const iw = intlBlankDays(y);
  for (const t of [0, 1]) blank[t] = [...(blank[t] || []), ...iw, ...iw.map(d => d + 1)];
  COUNTRY.tiers.forEach((tier, t) => {
    tier.slots.forEach((slot, s) => {
      const clubs = Object.values(world.clubs).filter(c => c.tier === t && c.slot === s).map(c => c.id);
      const start = nearestSaturday(dayNumber(y, tier.start[0], tier.start[1]));
      const end = dayNumber(y + 1, tier.end[0], tier.end[1]);
      const rounds = doubleRR(clubs);
      const dates = matchDates(start, end, rounds.length, new Set(blank[t] || []));
      const fx = [];
      rounds.forEach((games, r) => games.forEach(([h, a]) => fx.push([dates[r], h, a, -1, -1])));
      fx.sort((a, b) => a[D] - b[D]);
      const st = {};
      clubs.forEach(id => { st[id] = [0, 0, 0, 0, 0, 0, 0, 0]; }); // P W D L F A Pts awayGoals
      world.divisions.push({ key: divKey(t, s), t, s, clubs, fx, st, done: false, po: null, lastDay: dates[dates.length - 1] });
    });
  });
  // Points taken off clubs whose debts got out of hand (track.js).
  for (const d of world.divisions) for (const id of d.clubs) { const c = world.clubs[id]; if (c.pen) { d.st[id][6] -= c.pen; (d.ded = d.ded || {})[id] = c.pen; delete c.pen; } }
  newSeasonState(world);
  residencyYear(world);
  trainingYear(world);
  setupCups(world);
  if (world.cont) clearContClashes(world, englishContDates(world), 'European football');
  world.phase = 'season';
  world.endDay = dayNumber(y + 1, 6, 1);
  world.startDay = null;
  world.news.unshift({ d: world.date, text: `The ${seasonLabel(y)} season fixtures are out.` });
}

// ---------- Match simulation ----------

function record(div, h, a, hg, ag) {
  const sh = div.st[h], sa = div.st[a];
  sh[0]++; sa[0]++;
  sh[4] += hg; sh[5] += ag; sa[4] += ag; sa[5] += hg; sa[7] += ag;
  if (hg > ag) { sh[1]++; sa[3]++; sh[6] += 3; }
  else if (hg < ag) { sa[1]++; sh[3]++; sa[6] += 3; }
  else { sh[2]++; sa[2]++; sh[6]++; sa[6]++; }
}

// ---------- Tables ----------

function h2hPoints(div, ids) {
  const set = new Set(ids), pts = {};
  ids.forEach(id => { pts[id] = 0; });
  for (const f of div.fx) {
    if (f[HG] < 0 || !set.has(f[H]) || !set.has(f[A])) continue;
    if (f[HG] > f[AG]) pts[f[H]] += 3; else if (f[HG] < f[AG]) pts[f[A]] += 3; else { pts[f[H]]++; pts[f[A]]++; }
  }
  return pts;
}

export function table(world, div) {
  const tier = COUNTRY.tiers[div.t];
  const rows = div.clubs.map(id => {
    const s = div.st[id];
    return { id, p: s[0], w: s[1], d: s[2], l: s[3], f: s[4], a: s[5], gd: s[4] - s[5], pts: s[6], ag: s[7] };
  });
  const base = (x, y) => y.pts - x.pts || y.gd - x.gd || y.f - x.f;
  rows.sort(base);
  if (tier.tiebreak === 'efl') {
    // Head-to-head among clubs still level on points, goal difference and goals scored.
    for (let i = 0; i < rows.length;) {
      let j = i + 1;
      while (j < rows.length && base(rows[i], rows[j]) === 0) j++;
      if (j - i > 1) {
        const grp = rows.slice(i, j), hp = h2hPoints(div, grp.map(r => r.id));
        grp.sort((x, y) => hp[y.id] - hp[x.id] || y.w - x.w || y.ag - x.ag || x.id - y.id);
        rows.splice(i, j - i, ...grp);
      }
      i = j;
    }
  } else {
    rows.sort((x, y) => base(x, y) || y.w - x.w || x.id - y.id);
  }
  rows.forEach((r, i) => { r.pos = i + 1; r.zone = zoneFor(tier, div, i + 1, rows.length); });
  return rows;
}

export function zoneFor(tier, div, pos, n) {
  const slot = tier.slots[div.s];
  if (tier.up && pos <= tier.up) return 'Promotion';
  if (tier.playoff && !slot.champOnly) {
    const from = tier.playoff.from, to = from + (tier.playoff.type === 'nls6' || tier.playoff.type === 'efl6' ? 5 : 3);
    if (pos >= from && pos <= to) return 'Play-offs';
  }
  if (pos > n - tier.down) return 'Relegation';
  if (div.t === 0 && pos === 1) return 'Champions';
  return '';
}

// ---------- Play-offs ----------

function setupPlayoff(world, div) {
  const tier = COUNTRY.tiers[div.t];
  if (!tier.playoff || tier.slots[div.s].champOnly) return;
  const rows = table(world, div);
  const seed = pos => rows[pos - 1].id;
  const base = div.lastDay;
  const type = tier.playoff.type, from = tier.playoff.from;
  const po = { type, from, round: 0, rounds: [], winner: null, log: [] };
  const tie = (hPos, aPos, opts = {}) => ({ hp: hPos, ap: aPos, h: seed(hPos), a: seed(aPos), ...opts, res: null, winner: null });
  if (type === 'efl') {
    po.names = ['Semi-final', 'Final'];
    po.dates = [[base + 4, base + 8], [base + 22]];
    po.rounds.push([tie(from, from + 3, { legs: 2 }), tie(from + 1, from + 2, { legs: 2 })]);
  } else if (type === 'efl6') {
    // From 2026-27: 3rd and 4th go straight to two-legged semi-finals; 5th v 8th and 6th v 7th in one-off
    // eliminators at the higher-placed club; final at the national stadium.
    po.names = ['Eliminators', 'Semi-final', 'Final'];
    po.dates = [[base + 4], [base + 8, base + 12], [base + 22]];
    po.rounds.push([tie(from + 2, from + 5), tie(from + 3, from + 4)]);
  } else if (type === 'nls6') {
    po.names = ['Qualifying round', 'Semi-final', 'Final'];
    po.dates = [[base + 4], [base + 8], [base + 12]];
    po.rounds.push([tie(from + 2, from + 5), tie(from + 3, from + 4)]);
  } else {
    po.names = ['Semi-final', 'Final'];
    po.dates = [[base + 4], [base + 8]];
    po.rounds.push([tie(from, from + 3), tie(from + 1, from + 2)]);
  }
  po.seeds = rows.slice(0, 8).map(r => r.id);
  div.po = po;
}

function from0(po) { return po.from; }

// The knockout context for the next match of a tie, from the home side's point of view.
export function tieMatch(po, t, leg) {
  const neutral = po.type.startsWith('efl') && po.round === po.names.length - 1;
  if (t.legs === 2 && leg === 0) return { h: t.a, a: t.h, neutral: false, knockout: null };
  if (t.legs === 2) return { h: t.h, a: t.a, neutral: false, knockout: { agg: [t.l1[0], t.l1[1]] } };
  return { h: t.h, a: t.a, neutral, knockout: { agg: [0, 0] } };
}

function playTie(world, div, po, t, leg, override) {
  const tm = tieMatch(po, t, leg);
  const ov = override && override.h === tm.h && override.a === tm.a ? override.result : null;
  const r = ov || playFast(world, tm.h, tm.a, { tier: COUNTRY.tiers[div.t], neutral: tm.neutral, knockout: tm.knockout, league: true });
  afterMatch(world, r, tm.h, tm.a, div.t, true);
  if (!tm.neutral) homeGate(world, tm.h, tm.a);
  if (t.legs === 2 && leg === 0) {
    t.l1 = [r.ag, r.hg]; // stored as [higher seed goals, lower seed goals]
    return;
  }
  t.l2 = [r.hg, r.ag];
  if (t.legs === 2) t.agg = [t.l1[0] + r.hg, t.l1[1] + r.ag];
  if (r.et) t.et = r.et;
  if (r.pens) t.pens = r.pens;
  const tot = t.legs === 2 ? t.agg : t.l2;
  const etx = r.et || [0, 0];
  if (r.pens) t.winner = r.pens[0] > r.pens[1] ? t.h : t.a;
  else t.winner = tot[0] + etx[0] >= tot[1] + etx[1] ? t.h : t.a;
}

export function tieText(world, t) {
  const n = id => world.clubs[id].name;
  const et = t.et || [0, 0];
  const aet = t.et ? ' after extra time' : '';
  let s;
  if (t.legs === 2) {
    s = `${n(t.h)} against ${n(t.a)}: first leg ${n(t.a)} ${t.l1[1]}, ${n(t.h)} ${t.l1[0]}; second leg ${n(t.h)} ${t.l2[0] + et[0]}, ${n(t.a)} ${t.l2[1] + et[1]}${aet}; aggregate ${t.agg[0] + et[0]}–${t.agg[1] + et[1]}`;
  } else {
    s = `${n(t.h)} ${t.l2[0] + et[0]}, ${n(t.a)} ${t.l2[1] + et[1]}${aet}`;
  }
  if (t.pens) s += `; ${n(t.winner)} win ${Math.max(...t.pens)}–${Math.min(...t.pens)} on penalties`;
  else if (t.legs === 2) s += `; ${n(t.winner)} go through`;
  return s + '.';
}

function playPlayoffDay(world, div, day, override) {
  const po = div.po;
  const dates = po.dates[po.round];
  const leg = po.leg || 0;
  if (dates[leg] !== day) return null;
  const ties = po.rounds[po.round];
  for (const t of ties) playTie(world, div, po, t, leg, override);
  const info = { div: div.key, round: po.names[po.round], leg, legs: dates.length, ties, final: po.round === po.names.length - 1 };
  po.leg = leg + 1;
  if (po.leg < dates.length) return info;
  po.leg = 0;
  ties.forEach(t => po.log.push(`${po.names[po.round]}: ${tieText(world, t)}`));
  const ws = ties.map(t => ({ id: t.winner, pos: t.winner === t.h ? t.hp : t.ap }));
  po.round++;
  if (po.round >= po.names.length) {
    po.winner = ws[0].id;
    return info;
  }
  const seedPos = p => ({ id: po.seeds[p - 1], pos: p });
  let pairs;
  if (po.type === 'efl6' && po.round === 1) {
    const [w1, w2] = ws.slice().sort((x, y) => x.pos - y.pos);
    pairs = [[seedPos(from0(po)), w2], [seedPos(from0(po) + 1), w1]];
  } else if (po.type === 'nls6') {
    if (po.round === 1) pairs = [[seedPos(3), ws[0]], [seedPos(2), ws[1]]];
    else pairs = [ws[0].pos < ws[1].pos ? [ws[0], ws[1]] : [ws[1], ws[0]]];
  } else {
    pairs = [ws[0].pos < ws[1].pos ? [ws[0], ws[1]] : [ws[1], ws[0]]];
  }
  const legs = po.dates[po.round].length;
  po.rounds.push(pairs.map(([x, y]) => ({ hp: x.pos, ap: y.pos, h: x.id, a: y.id, legs, res: null, winner: null })));
  return info;
}

export function nextPlayoffDay(po) {
  if (!po || po.winner) return null;
  return po.dates[po.round][po.leg || 0];
}

// ---------- Advancing time ----------

export function nextEventDay(world) {
  // A national team manager (with no club): our national matches are days of their own.
  const nd = !world.followed && world.mgr && world.mgr.nt ? nextNtDay(world) : null;
  if (nd !== null) return Math.min(nd, clubEventDay(world));
  return clubEventDay(world);
}
function clubEventDay(world) {
  if (world.phase === 'offseason') {
    const open = dayNumber(world.season, 6, 15);
    const base = world.date < open ? open : world.startDay;
    // Our club's continental matches in the summer (the club world cup) are days of their own.
    const cd = nextClubContDay(world, world.followed);
    const lu = nextLiteUserDay(world);
    return Math.min(base, cd ?? Infinity, lu ?? Infinity);
  }
  // A club abroad: its own league's match days, and its continental days, are events too.
  const ab = world.clubs[world.followed] && world.clubs[world.followed].abroad;
  let best = Math.min(pendingDay(world), ab ? (nextLiteUserDay(world) ?? Infinity) : Infinity, ab ? (nextClubContDay(world, world.followed) ?? Infinity) : Infinity);
  // Once England's own season is played out, its last day is an event too, even while our club abroad (or English
  // clubs in continental qualifying) still has matches to come: otherwise England's season would never end.
  if (domesticDay(world) === Infinity) best = Math.min(best, Math.max(world.endDay, world.date));
  return best === Infinity ? Math.max(world.endDay, world.date) : best;
}

// The next day of England's own league, play-offs or cups, or Infinity when they are over.
function domesticDay(world) {
  let best = Infinity;
  for (const div of world.divisions) {
    for (const f of div.fx) { if (f[HG] < 0) { if (f[D] < best) best = f[D]; break; } }
    const pd = nextPlayoffDay(div.po);
    if (pd !== null && pd < best) best = pd;
  }
  const cd = nextCupDay(world);
  return cd !== null && cd < best ? cd : best;
}

// The next day with a league match, play-off or cup tie, or Infinity when the season's football is over.
function pendingDay(world) {
  let best = Infinity;
  for (const div of world.divisions) {
    for (const f of div.fx) { if (f[HG] < 0) { if (f[D] < best) best = f[D]; break; } }
    const pd = nextPlayoffDay(div.po);
    if (pd !== null && pd < best) best = pd;
  }
  const cd = nextCupDay(world);
  if (cd !== null && cd < best) best = cd;
  const xd = nextContDay(world);
  if (xd !== null && xd < best && xd >= world.date) best = xd;
  return best;
}

export function positionsMap(world) {
  const out = {};
  for (const div of world.divisions) {
    const rows = table(world, div);
    rows.forEach(r => { out[r.id] = { pos: r.pos, n: rows.length, played: r.p }; });
  }
  // Clubs in countries run in full detail: their league tables.
  for (const code of Object.keys(world.full || {})) {
    const L = world.lite.c[code];
    for (const d of (CFG[L.code].mls ? [overallDiv(L)] : L.divs)) {
      if (d.annual) continue;
      const rows = liteTable(L, d);
      rows.forEach(r => { if (!out[r.id]) out[r.id] = { pos: r.pos, n: rows.length, played: r.p }; });
    }
  }
  return out;
}

// Time passes up to `day`: recovery, injuries healing, and a week of training for every week gone by.
export function prepareDay(world, day) {
  attachAbroad(world);
  if (day <= world.date) return;
  dropNtSides(world);
  dropGuests(world);
  passDays(world, day - world.date);
  if (world.nextWeek === undefined) world.nextWeek = world.date + 7;
  while (world.nextWeek <= day) {
    world.date = world.nextWeek;
    weekTick(world); academyWeek(world, trainWeek); clubFinanceWeek(world); marketWeek(world); scoutingWeek(world); dressingWeek(world); aiDressingWeek(world); scoutNetworkWeek(world);
    recordsWeek(world);
    if (world.phase === 'season') managerWeek(world, positionsMap(world)); else managerWeek(world, {});
    if (world.mgr) abroadWeek(world);
    partialWeek(world);
    trackWeek(world);
    world.nextWeek += 7;
  }
  world.date = day;
  liteAdvance(world, day);
  contAdvance(world, day);
  clearLiteClashes(world);
  // Our national team's match day is held back until it is played (advanceDay plays it).
  const hold = !world.followed && world.mgr && world.mgr.nt && world.intl && !world.intl.ntOverride && ntUserMatch(world, day);
  intlAdvance(world, hold ? day - 1 : day);
}

// Play everything on the next day that has an event. Returns a report.
export function advanceDay(world, override = null) {
  dropNtSides(world);
  const day = nextEventDay(world);
  prepareDay(world, day);
  intlAdvance(world, day);
  const report = { day, results: [], playoffs: [], cups: [], cont: [], seasonEnded: false, seasonStarted: false };
  if (world.phase === 'offseason') {
    if (day < world.startDay) {
      if (day === dayNumber(world.season, 6, 15)) report.windowOpened = true;
      playContDay(world, day, override, report);
      liteMatchDay(world, day, override, liteStep);
      clearLiteClashes(world);
      boardGoals(world);
      return report;
    }
    summerDay(world);
    trackSummer(world);
    managerSummer(world);
    if (world.followed) ensureMinimum(world, world.clubs[world.followed]);
    startSeason(world);
    report.seasonStarted = true;
    return report;
  }
  for (const div of world.divisions) {
    let played = false;
    for (const f of div.fx) {
      if (f[D] !== day || f[HG] >= 0) continue;
      const ov = override && (f[H] === override.h && f[A] === override.a) ? override.result : null;
      const r = ov || playFast(world, f[H], f[A], { tier: COUNTRY.tiers[div.t], league: true });
      const hg = r.hg, ag = r.ag;
      afterMatch(world, r, f[H], f[A], div.t, false);
      homeGate(world, f[H], f[A]);
      fansAfterMatch(world, f[H], hg > ag, hg < ag); fansAfterMatch(world, f[A], ag > hg, ag < hg);
      boardAfterMatch(world, f[H], hg > ag, hg === ag, hg < ag);
      boardAfterMatch(world, f[A], ag > hg, hg === ag, ag < hg);
      f[HG] = hg; f[AG] = ag;
      record(div, f[H], f[A], hg, ag);
      played = true;
      report.results.push({ div: div.key, h: f[H], a: f[A], hg, ag });
    }
    if (played && !div.done && div.fx.every(f => f[HG] >= 0)) {
      div.done = true;
      setupPlayoff(world, div);
    }
    if (nextPlayoffDay(div.po) === day) {
      const info = playPlayoffDay(world, div, day, override);
      if (info) report.playoffs.push(info);
    }
  }
  playCupsDay(world, day, override, report);
  playContDay(world, day, override, report);
  liteMatchDay(world, day, override, liteStep);
  clearLiteClashes(world);
  boardGoals(world);
  if (day >= world.endDay && domesticDay(world) === Infinity) {
    endSeason(world, report);
    report.seasonEnded = true;
  }
  return report;
}

// ---------- End of season ----------

export const NOTE_CODES = ['', 'Champions', 'Champions, promoted', 'Promoted', 'Play-off winners, promoted', 'Relegated', 'Promoted from feeder leagues'];

export function endSeason(world, report) {
  const C = COUNTRY, y = world.season, label = seasonLabel(y);
  const nextTier = {};
  const review = { season: y, divisions: [] };
  const moves = { up: [], down: [] };

  for (const div of world.divisions) {
    const tier = C.tiers[div.t];
    const rows = table(world, div);
    const slot = tier.slots[div.s];
    const up = div.t === 0 ? [] : rows.slice(0, tier.up).map(r => r.id);
    const poWinner = div.po && div.po.winner;
    if (poWinner) up.push(poWinner);
    const down = rows.slice(rows.length - tier.down).map(r => r.id);
    rows.forEach(r => {
      nextTier[r.id] = div.t;
      let note = '';
      if (r.pos === 1) note = 'Champions';
      if (up.includes(r.id) && div.t > 0) { nextTier[r.id] = div.t - 1; note = note ? 'Champions, promoted' : (r.id === poWinner ? 'Play-off winners, promoted' : 'Promoted'); }
      if (down.includes(r.id)) { nextTier[r.id] = div.t + 1; note = 'Relegated'; }
      world.clubs[r.id].hist.push([y, div.t, div.s, r.pos, rows.length, NOTE_CODES.indexOf(note), r.pts]);
    });
    review.divisions.push({
      t: div.t, s: div.s, name: slot.name, champion: rows[0].id,
      promoted: div.t === 0 ? [] : up, playoffWinner: poWinner || null, relegated: down,
      playoffLog: div.po ? div.po.log.slice() : [],
    });
    up.forEach(id => moves.up.push(id));
    down.forEach(id => moves.down.push(id));
  }
  review.cups = (world.cups || []).filter(c => c.done).map(c => ({ key: c.key, name: c.name, winner: c.winner, runnerUp: c.runnerUp, final: c.log[c.log.length - 1] || '' }));
  world.review = review;
  // Every division's champions go into the trophy record, and the season's awards are given.
  for (const d of review.divisions) if (world.clubs[d.champion]) trophy(world, { kind: 'league', cid: d.champion, code: 'ENG', cname: world.clubs[d.champion].name, name: `${d.name} ${label}`, w: 3 * Math.max(0.1, Math.min(1.2, (C.tiers[d.t].quality - 50) / 26)) });
  seasonAwards(world, 'ENG');
  world.history.push({ s: label, champion: review.divisions[0].champion, cups: review.cups.map(c => [c.name, c.winner]) });
  managerSeasonEnd(world, review);
  clubSeasonEnd(world, review);

  // Apply movements. Clubs relegated from the top division get parachute payments for two seasons.
  for (const [id, t] of Object.entries(nextTier)) {
    const c = world.clubs[id];
    if (c.tier === 0 && t === 1) c.parachute = { amount: 40e6, seasons: 3 };
    c.tier = t;
  }

  // Feeder exchange below the lowest modelled tier.
  const lowest = C.tiers.length - 1;
  const lowTier = C.tiers[lowest];
  const droppedToFeeder = Object.values(world.clubs).filter(c => c.tier === lowest + 1 && !c.abroad && !world.feeder.includes(c.id));
  const remaining = Object.values(world.clubs).filter(c => c.tier === lowest && !c.abroad);
  const need = tierClubCount(lowTier) - remaining.length;
  const pool = world.feeder.map(id => world.clubs[id]);
  const chosen = new Set();
  if (lowTier.slots.length === 1) {
    // National lowest level: the strongest feeder clubs (with some luck) go up.
    pool.slice().sort((a, b) => (b.rep + normal() * 2) - (a.rep + normal() * 2)).slice(0, need).forEach(c => chosen.add(c.id));
  }
  // Each regional division is topped up from the feeder clubs nearest to it, by how many it is short.
  const nearestSlot = c => {
    let b = 0, bd = Infinity;
    lowTier.slots.forEach((s, i) => { const v = dist(c.lat, c.lon, s.lat, s.lon); if (v < bd) { bd = v; b = i; } });
    return b;
  };
  const have = lowTier.slots.map(() => lowTier.size);
  if (lowTier.slots.length > 1) { have.fill(0); remaining.forEach(c => have[nearestSlot(c)]++); }
  const short = have.map(h => Math.max(0, lowTier.size - h));
  const pickNear = si => {
    const s = lowTier.slots[si];
    const near = pool.filter(c => !chosen.has(c.id))
      .sort((a, b) => dist(a.lat, a.lon, s.lat, s.lon) - dist(b.lat, b.lon, s.lat, s.lon)).slice(0, 6);
    if (!near.length) return false;
    near.sort((a, b) => (b.rep + normal() * 3) - (a.rep + normal() * 3));
    chosen.add(near[0].id);
    return true;
  };
  for (let round = 0; chosen.size < need && short.some(v => v > 0); round++) {
    for (let si = 0; si < short.length && chosen.size < need; si++) if (short[si] > 0) { if (pickNear(si)) short[si]--; else short[si] = 0; }
  }
  for (let si = 0, guard = 0; lowTier.slots.length > 1 && chosen.size < need && guard < 1000; si = (si + 1) % lowTier.slots.length, guard++) pickNear(si);
  world.feeder.forEach(id => { if (!chosen.has(id)) world.clubs[id].hist.push([y, lowest + 1, -1, 0, 0, 0, 0]); });
  world.feeder = world.feeder.filter(id => !chosen.has(id));
  chosen.forEach(id => { world.clubs[id].tier = lowest; world.clubs[id].hist.push([y, lowest + 1, -1, 0, 0, NOTE_CODES.indexOf('Promoted from feeder leagues'), 0]); });
  droppedToFeeder.forEach(c => { c.tier = lowest + 1; c.slot = -1; world.feeder.push(c.id); });

  // Re-draw divisions for every tier.
  C.tiers.forEach((tier, t) => {
    placeTier(world, t, Object.values(world.clubs).filter(c => c.tier === t && !c.abroad));
  });

  offseasonSquads(world, new Set(moves.up), new Set(moves.down));
  trackYear(world);
  tierStrengths(world);
  calibrate(world);

  // Champion news.
  const champ = world.clubs[review.divisions[0].champion];
  world.news.unshift({ d: world.date, text: `${champ.name} are ${C.tiers[0].name} champions for ${label}.` });
  if (world.news.length > 60) world.news.length = 60;

  world.season = y + 1;
  world.phase = 'offseason';
  world.startDay = dayNumber(y + 1, 7, 1);
}

// Placeholder squad turnover until the transfer market (Milestone 4) exists:
// players age, develop and retire, and clubs re-sign players at the level their status attracts.
function offseasonSquads(world, promoted, relegated) {
  const C = COUNTRY;
  for (const club of Object.values(world.clubs)) {
    // Reputation drifts toward the level the club now plays at (its own country's), plus its natural size.
    club.rep = club.rep * 0.72 + (levelQuality(club) + (club.size - 50) / 50 * levelSpread(club)) * 0.28;
    // Success makes a club bigger over the years, and failure smaller.
    if (!club.nt && !club.guest) {
      const h = club.hist[club.hist.length - 1], ll = club.abroad ? club.lastLite : h && h[0] === world.season ? { pos: h[3], n: h[4] } : null;
      grow(club, promoted.has(club.id) || (club.abroad && ll && /promot/i.test(ll.note)), relegated.has(club.id) || (club.abroad && ll && /relegat/i.test(ll.note)), ll && ll.n > 1 ? (ll.pos - 1) / (ll.n - 1) : 0.5);
      if (club.own && --club.own.left <= 0) delete club.own;
    }
    if (promoted.has(club.id)) club.rep += 0.8;
    if (relegated.has(club.id)) club.rep -= 0.5;
    for (const id of club.squad.slice()) {
      const p = world.players[id];
      ageOneYear(p);
      if (retires(p)) {
        club.squad = club.squad.filter(x => x !== id);
        if (p.loan) { const o = world.clubs[p.loan.from]; if (o) o.loanedOut = (o.loanedOut || []).filter(x => x !== id); }
        if (club.id === world.followed) world.news.unshift({ d: world.date, text: `${p.f} ${p.l} has retired at ${p.age}.` });
        retired(world, p);
        delete world.players[id];
      }
    }
  }
  // Academy players grow up too, so they reach the age where the club must sign or release them.
  for (const club of Object.values(world.clubs)) for (const id of club.academy || []) { const p = world.players[id]; if (p) ageOneYear(p); }
  for (const id of (world.free || []).slice()) {
    const p = world.players[id];
    if (!p) continue;
    ageOneYear(p);
    if (retires(p)) { world.free = world.free.filter(x => x !== id); retired(world, p); delete world.players[id]; }
  }
  void C;
}

// Every club's strength from its squad, and the average at each of England's levels.
export function tierStrengths(world) {
  const n = COUNTRY.tiers.length + 1, sum = Array(n).fill(0), cnt = Array(n).fill(0);
  for (const c of Object.values(world.clubs)) {
    c.str = clubStrength(world, c);
    if (c.abroad) continue; // England's levels only
    const t = Math.min(c.tier, n - 1);
    sum[t] += c.str; cnt[t]++;
  }
  return sum.map((v, i) => v / Math.max(1, cnt[i]));
}

export function divisionOf(world, clubId) {
  return world.divisions.find(d => d.clubs.includes(clubId));
}

export function clubFixtures(world, clubId) {
  const div = divisionOf(world, clubId);
  if (!div) return [];
  return div.fx.filter(f => f[H] === clubId || f[A] === clubId);
}

export { D, H, A, HG, AG };
