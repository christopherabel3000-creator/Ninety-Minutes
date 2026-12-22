// Squad life between matches: fitness, sharpness, morale, injuries, suspensions, season stats and training.
import { NATION } from './data/nations.js';
import { rand, normal, chance, pick, randInt } from './rng.js';
import { COUNTRY } from './world.js';
import { POSITIONS, OUTFIELD, GK_ATTRS, yearlyTrend, recomputeOvr, newStats, playerName, ratingAt } from './players.js';
import { levelAdj } from './levels.js';
import { hooks } from './hooks.js';
import { trainingFactor, trainEdge, recoveryFactor, physioFactor, injuryRiskFactor } from './club.js';
import { proFactor, moraleSwing, notePlayingTime, happinessNewSeason } from './dressing.js';
import { famWeek } from './familiar.js';
import { abOf, weeklyGrowth } from './ability.js';

// ---------- Injuries ----------
// [name, shortest days, longest days, how common]
export const INJURIES = [
  ['knock', 2, 7, 30], ['bruised ankle', 5, 12, 12], ['back spasms', 4, 14, 4], ['calf strain', 10, 25, 10],
  ['groin strain', 10, 30, 8], ['hamstring strain', 14, 42, 14], ['thigh strain', 14, 35, 6], ['ankle sprain', 14, 42, 7],
  ['concussion', 7, 14, 2], ['dislocated shoulder', 28, 56, 1], ['knee ligament strain', 28, 70, 4], ['broken toe', 21, 42, 2],
  ['broken metatarsal', 42, 84, 1], ['torn hamstring', 56, 100, 1.5], ['Achilles tendon rupture', 180, 270, 0.3],
  ['anterior cruciate ligament tear', 200, 300, 0.7], ['broken leg', 120, 200, 0.5],
];

export function makeInjury(p) {
  let r = rand() * INJURIES.reduce((s, x) => s + x[3], 0);
  let inj = INJURIES[0];
  for (const x of INJURIES) { if ((r -= x[3]) <= 0) { inj = x; break; } }
  const days = Math.round(inj[1] + rand() * (inj[2] - inj[1]) * (0.7 + 0.3 * p.prone));
  return { type: inj[0], days, total: days };
}

export function injuryText(inj) {
  const d = inj.days;
  const when = d <= 3 ? 'a few days' : d <= 10 ? 'about a week' : d < 21 ? 'about 2 weeks' : d < 60 ? `about ${Math.round(d / 7)} weeks` : `about ${Math.round(d / 30)} months`;
  return `${inj.type}, out for ${when}`;
}

const NAT_LABEL = { IRL: 'the Republic of Ireland', USA: 'the United States', UAE: 'the United Arab Emirates', NED: 'the Netherlands', CZE: 'the Czech Republic' };
export function available(p) { return !p.inj && !(p.ban > 0) && !p.intl; }

// For a national side, only injuries count (its players are away with it, and club bans do not apply).
export function availableFor(club, p) { return club && club.nt ? !!p && !p.inj : available(p); }
export function unavailableSet(world, club) {
  return new Set(club.squad.filter(id => !availableFor(club, world.players[id])));
}

export function availabilityText(p) {
  if (p.inj) return `Injured: ${injuryText(p.inj)}`;
  if (p.intl) return `Away with ${NAT_LABEL[p.intl] || (NATION[p.intl] ? NATION[p.intl].name : 'his national team')}`;
  if (p.ban > 0) return `Suspended for ${p.ban} ${p.ban === 1 ? 'match' : 'matches'}`;
  return p.yel ? `Available, ${p.yel} ${p.yel === 1 ? 'booking' : 'bookings'}` : 'Available';
}

export function moraleWord(m) {
  return m >= 80 ? 'Superb' : m >= 65 ? 'Good' : m >= 45 ? 'Okay' : m >= 30 ? 'Poor' : 'Very poor';
}

// ---------- Training ----------

export const TEAM_FOCUS = {
  balanced: { name: 'Balanced', attrs: [], note: 'Even work on every part of the game.' },
  fitness: { name: 'Fitness', attrs: ['sta', 'pac', 'str'], note: 'Stamina, pace and strength.' },
  attacking: { name: 'Attacking', attrs: ['fin', 'dri', 'cro', 'cmp'], note: 'Finishing, dribbling, crossing and composure.' },
  defending: { name: 'Defending', attrs: ['tac', 'mar', 'pos', 'hea'], note: 'Tackling, marking, positioning and heading.' },
  passing: { name: 'Passing and movement', attrs: ['pas', 'vis', 'wor'], note: 'Passing, vision and work rate.' },
  matchprep: { name: 'Match preparation', attrs: [], growth: 0.7, matchBonus: 1.015, note: 'Less development, but sharper for the next match.' },
  recovery: { name: 'Recovery', attrs: [], growth: 0.5, recovery: 1.3, note: 'Players recover faster; little development.' },
  tactics: { name: 'Tactics', attrs: ['pos', 'vis', 'wor'], growth: 0.75, tactics: true, note: 'The team learns the formation and style you choose below (and a little of your other saved tactics); less development.' },
};
export const INTENSITY = {
  light: { name: 'Light', growth: 0.8, recovery: 1.15, injury: 0.6, sharp: 50 },
  normal: { name: 'Normal', growth: 1, recovery: 1, injury: 1, sharp: 58 },
  heavy: { name: 'Heavy', growth: 1.2, recovery: 0.85, injury: 1.6, sharp: 65 },
};
export const INDIVIDUAL = {
  '': 'No focus', fin: 'Finishing', hea: 'Heading', cro: 'Crossing', dri: 'Dribbling', pas: 'Passing', vis: 'Vision',
  tac: 'Tackling', mar: 'Marking', pos: 'Positioning', pac: 'Pace', sta: 'Stamina', str: 'Strength', cmp: 'Composure', wor: 'Work rate',
  gk: 'Goalkeeping',
};

// Players train in position groups, each with its own skill focus (or none).
export const GROUPS = {
  gk: { name: 'Goalkeepers', pos: ['GK'], opts: ['', 'gk', 'pos', 'cmp', 'pas'] },
  cb: { name: 'Centre-backs', pos: ['CB'] },
  fb: { name: 'Full-backs and wing-backs', pos: ['RB', 'LB', 'RWB', 'LWB'] },
  cm: { name: 'Central midfielders', pos: ['DM', 'CM', 'AM'] },
  wide: { name: 'Wide midfielders and wingers', pos: ['RM', 'LM', 'RW', 'LW'] },
  st: { name: 'Strikers', pos: ['ST'] },
};
const OUT_OPTS = Object.keys(INDIVIDUAL).filter(k => k !== 'gk');
for (const g of Object.values(GROUPS)) if (!g.opts) g.opts = OUT_OPTS;
export function groupOf(p) { return Object.keys(GROUPS).find(g => GROUPS[g].pos.includes(p.pos)) || 'cm'; }

export function clubTraining(club) {
  if (!club.training) club.training = { focus: 'balanced', intensity: 'normal' };
  if (!club.training.groups) club.training.groups = {};
  return club.training;
}
export function groupFocus(club, p) { return (clubTraining(club).groups[groupOf(p)]) || ''; }

const PHYS = ['pac', 'sta', 'str'];
const MENTAL = ['vis', 'pos', 'cmp', 'wor'];
const r1 = v => Math.round(v * 10) / 10;

// One week of training and natural development for one player.
// `wk` weeks at once (clubs abroad that are only partly in detail train every other week, twice as much).
export function trainWeek(world, p, club, wk = 1) {
  const tr = clubTraining(club);
  const focus = TEAM_FOCUS[tr.focus] || TEAM_FOCUS.balanced, inten = INTENSITY[tr.intensity] || INTENSITY.normal;
  if (p.inj) return;
  // A small nudge for players still developing keeps each league near its real standard (levels.js).
  const drift = p.age <= 25 ? levelAdj(world, club).d : 0;
  const trend = (yearlyTrend(p, trainEdge(world, club)) + drift) / 52 * wk;
  const keys = p.pos === 'GK' ? [...GK_ATTRS, 'pos', 'cmp'] : OUTFIELD;
  const gf = groupFocus(club, p);
  const indiv = gf === 'gk' ? GK_ATTRS : gf ? [gf] : [];
  // Professional players get more out of training and keep their condition longer.
  const pf = proFactor(p);
  // Young players grow faster under a manager and head of youth who develop youngsters well.
  const youthF = p.age <= 21 ? 0.94 + 0.12 * (0.5 * abOf(world, club, 'youth') + 0.5 * (club.staff && club.staff.youth ? club.staff.youth.rating : 20)) / 100 : 1;
  const growthF = (focus.growth ?? 1) * inten.growth * pf * youthF;
  // Away with his national team, a player trains at its training centre when that is better than his club's.
  const fed = p.intl && world.intl && world.intl.fed && world.intl.fed[p.intl];
  let tc = club;
  if (fed) {
    // ...and with its coaches, where they are better.
    const staff = { ...(club.staff || {}) };
    for (const [r, x] of Object.entries(fed.staff || {})) if (!staff[r] || x.rating > staff[r].rating) staff[r] = x;
    tc = { ...club, staff, facilities: { ...club.facilities, train: Math.max(fed.train, (club.facilities && club.facilities.train) || 0) } };
  }
  for (const k of keys) {
    let mult = 1;
    if (focus.attrs.length) mult = focus.attrs.includes(k) ? 1.5 : 0.85;
    if (indiv.length) mult *= indiv.includes(k) ? 2.2 : 0.9;
    let d = trend > 0 ? trend * mult * growthF * trainingFactor(tc, k) : trend * (focus.attrs.includes(k) ? 0.85 : 1) / (trainingFactor(tc, k) * pf);
    if (p.age >= 29 && PHYS.includes(k)) d -= (1 + (p.age - 29) * 0.4) / 52 * wk * (tr.focus === 'fitness' ? 0.7 : 1) / pf;
    if (p.age >= 27 && MENTAL.includes(k)) d += 0.6 / 52 * wk;
    d += normal() * 0.06 * Math.sqrt(wk);
    p.a[k] = Math.max(1, Math.min(99, r1(p.a[k] + d)));
  }
  // A group focus on a skill outside a player's usual set also lifts it.
  if (gf && gf !== 'gk' && !keys.includes(gf)) p.a[gf] = Math.min(99, r1(p.a[gf] + Math.max(0.05, trend) * 2));
  recomputeOvr(p);
  // Learning a new position takes a few months, quicker for players who read the game well.
  if (p.learn) {
    p.learn.prog = Math.min(100, p.learn.prog + (4 + p.a.vis / 25 + p.a.pos / 25) * (inten.growth) * wk);
    if (p.learn.prog >= 100) {
      p.extra = p.extra || [];
      if (!p.extra.includes(p.learn.role)) p.extra.push(p.learn.role);
      const done = p.learn.role;
      p.learn = null;
      if (club.id === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} has learned to play ${POSITIONS[done].name.toLowerCase()}.` });
    }
  }
  // Training injuries.
  if (!p.acad && chance(0.003 * wk * p.prone * inten.injury * injuryRiskFactor(club))) {
    p.inj = makeInjury(p);
    p.inj.days = Math.max(2, Math.round(p.inj.days * 0.8));
    if (club.id === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} was hurt in training: ${injuryText(p.inj)}.` });
  }
}

// ---------- Day by day ----------

export function passDays(world, days) {
  if (days <= 0) return;
  for (const club of Object.values(world.clubs)) {
    const tr = clubTraining(club);
    const focus = TEAM_FOCUS[tr.focus] || TEAM_FOCUS.balanced, inten = INTENSITY[tr.intensity] || INTENSITY.normal;
    for (const id of club.squad) {
      const p = world.players[id];
      if (p.sharp === undefined) initState(p);
      const rec = 7.5 * (0.8 + p.a.sta / 250) * inten.recovery * (focus.recovery ?? 1) * recoveryFactor(club);
      p.cond = Math.min(100, p.cond + rec * days);
      // Sharpness fades without matches, down to what training keeps up.
      const floor = p.inj ? 20 : inten.sharp;
      if (p.sharp > floor) p.sharp = Math.max(floor, p.sharp - 1.2 * days);
      // Morale drifts back toward normal.
      p.mor += (60 - p.mor) * Math.min(1, 0.015 * days);
      if (p.inj) {
        p.inj.days -= days * physioFactor(club);
        if (p.inj.days <= 0) {
          p.inj = null;
          p.cond = Math.min(p.cond, 75 + rand() * 10);
          p.sharp = Math.min(p.sharp, 40);
          if (club.id === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} is fit again.` });
        } else p.cond = Math.min(p.cond, 60);
      }
    }
  }
}

export function initState(p) {
  p.cond = p.cond ?? 100; p.sharp = 60; p.mor = 60; p.inj = null; p.ban = 0; p.yel = 0;
  p.prone = p.prone ?? 1; p.extra = p.extra || []; p.st = p.st || newStats(); p.car = p.car || { apps: 0, g: 0 };
  p.train = p.train || ''; p.learn = p.learn || null;
}

// ---------- After a match ----------

// Real FA rules (2026-27): yellow-card bans by count and cut-off (in the club's league matches).
function yellowBan(tier, count, matchNo) {
  const cut = tier.yellowCuts || [[5, 19, 1], [10, 37, 2], [15, Infinity, 3]];
  for (const [n, by, ban] of cut) if (count === n && matchNo <= by) return ban;
  return 0;
}

// rec: per-player lines from the match engine. Applies fitness, sharpness, stats, morale, cards and injuries.
export function afterMatch(world, res, hId, aId, tierIdx, playoff, league = !playoff) {
  if (hooks.recMatch) hooks.recMatch(world, res, hId, aId, league);
  const tier = COUNTRY.tiers[tierIdx];
  const sides = [hId, aId];
  const goalsFor = [res.hg + (res.et ? res.et[0] : 0), res.ag + (res.et ? res.et[1] : 0)];
  sides.forEach((cid, side) => {
    const club = world.clubs[cid];
    const lines = (res.players || []).filter(l => l.side === side);
    const playedIds = new Set(lines.map(l => l.id));
    // Bans are served by missing the match.
    for (const id of club.squad) {
      const p = world.players[id];
      if (p.ban > 0 && !playedIds.has(id)) p.ban--;
    }
    club.lp = (club.lp || 0) + (playoff ? 0 : 1); // league matches played this season
    const diff = goalsFor[side] - goalsFor[1 - side];
    const won = res.winner !== undefined && res.winner !== null ? res.winner === side : diff > 0;
    const lost = res.winner !== undefined && res.winner !== null ? res.winner === 1 - side : diff < 0;
    const resMor = won ? 4 : lost ? -4 : 0.5;
    for (const l of lines) {
      const p = world.players[l.id];
      if (!p) continue;
      p.cond = Math.max(10, l.energy);
      p.sharp = Math.min(100, p.sharp + (l.min / 90) * 14);
      const s = p.st;
      s.apps++; if (l.sub) s.sub++; s.min += l.min; s.g += l.g; s.a += l.a; s.rs += l.rating;
      s.xg = Math.round(((s.xg || 0) + (l.xg || 0)) * 100) / 100; s.xa = Math.round(((s.xa || 0) + (l.xa || 0)) * 100) / 100;
      p.car.apps++; p.car.g += l.g;
      p.gs = l.g ? (p.gs || 0) + 1 : 0; // matches in a row with a goal
      p.mor = Math.max(5, Math.min(100, p.mor + (resMor + (l.rating - 6.6) * 3 + (l.g ? 2 : 0)) * moraleSwing(p)));
      if (l.y && !playoff) {
        s.y++; p.yel++;
        const b = yellowBan(tier, p.yel, club.lp);
        if (b) { p.ban += b; if (cid === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} has ${p.yel} bookings and is banned for ${b} ${b === 1 ? 'match' : 'matches'}.` }); }
      } else if (l.y) s.y++;
      if (l.r) {
        s.r++;
        p.ban += l.r;
        if (cid === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} is banned for ${l.r} ${l.r === 1 ? 'match' : 'matches'} after his red card.` });
      }
      if (l.inj && !p.inj) {
        p.inj = makeInjury(p);
        if (cid === world.followed) world.news.unshift({ d: world.date, text: `${playerName(p)} was injured in the match: ${injuryText(p.inj)}.` });
      }
    }
    if (cid === world.followed && !club.nt) notePlayingTime(world, club, lines, !!(res.et || res.pens));
    // Players who expect to start and are fit lose a little morale when left out.
    const ranked = club.squad.map(id => world.players[id]).filter(p => available(p)).sort((a, b) => b.ovr - a.ovr);
    ranked.slice(0, 11).forEach(p => { if (!playedIds.has(p.id)) p.mor = Math.max(5, p.mor - 2.5); });
    ranked.slice(0, 16).forEach(p => { if (!playedIds.has(p.id)) p.mor = Math.max(5, p.mor + resMor * 0.3); });
  });
  if (world.news.length > 80) world.news.length = 80;
}

// ---------- Season boundaries ----------

export function newSeasonState(world) {
  for (const p of Object.values(world.players)) {
    if (p.sharp === undefined) initState(p);
    if (hooks.recClose) hooks.recClose(world, p);
    p.st = newStats(); p.yel = 0;
    p.cond = 100; p.sharp = Math.max(p.sharp, 55); p.mor = 55 + rand() * 15;
  }
  for (const c of Object.values(world.clubs)) c.lp = 0;
  happinessNewSeason(world);
}

// Partly-detailed clubs (top divisions abroad, scouted clubs) take their week every other week, doubled.
export function slowWeek(world, club) { return !!club.partial && club.id !== world.followed; }
export function onSlowTurn(world, club) { return (Math.floor((world.nextWeek || world.date) / 7) + (+club.id || 0)) % 2 === 0; }
// What the Tactics focus works on: the chosen saved tactic (or the current set-up), and the other saved tactics.
function tacticsTarget(world, club) {
  const u = world.user || {}, saved = (u.saved || []).filter(Boolean);
  const tt = clubTraining(club).tt;
  const tr = clubTraining(club);
  if (tt === 'custom') return { main: { formation: tr.ttf || club.formation || '4-4-2', style: tr.tts || 'balanced' }, others: saved.map(x => ({ formation: x.formation, style: x.tactics.style })) };
  const pickT = tt !== undefined && tt !== 'current' && saved[+tt] ? saved[+tt] : null;
  const main = pickT ? { formation: pickT.formation, style: pickT.tactics.style } : { formation: u.formation || club.formation || '4-4-2', style: (u.tactics && u.tactics.style) || 'balanced' };
  return { main, others: saved.filter(x => x !== pickT).map(x => ({ formation: x.formation, style: x.tactics.style })) };
}
export function weekTick(world) {
  const mine = world.followed && world.clubs[world.followed];
  if (mine && !mine.nt) {
    const u = world.user || {}, tc = u.tactics || {};
    famWeek(world, mine, clubTraining(mine).focus === 'tactics' ? tacticsTarget(world, mine) : null, { formation: u.formation || mine.formation || '4-4-2', style: tc.style || 'balanced', trap: tc.trap === 'on' });
  }
  if (mine && !mine.nt && world.mgr && world.mgr.club === mine.id) weeklyGrowth(world, mine, clubTraining(mine).focus, world.user && world.user.tactics && world.user.tactics.style);
  for (const club of Object.values(world.clubs)) {
    if (slowWeek(world, club)) { if (!onSlowTurn(world, club)) continue; for (const id of club.squad) trainWeek(world, world.players[id], club, 2); continue; }
    for (const id of club.squad) trainWeek(world, world.players[id], club);
  }
}

export function seasonAverage(p) { return p.st.apps ? (p.st.rs / p.st.apps).toFixed(2) : '–'; }

export { ratingAt, pick, randInt };
