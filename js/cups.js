import { seasonLabel } from './world.js';
import { hooks } from './hooks.js';
// English cups in full detail: every tie is a full match, including yours.
// Real formats (2026-27), fictional names:
//   English Cup (the FA Cup): fourth qualifying round with replays, then first round proper (levels 3-4 join),
//     third round (levels 1-2 join); no replays from the first round proper, extra time and penalties instead;
//     semi-finals and final at the national stadium. Gate receipts shared 45/45 between the clubs.
//   League Cup (the EFL Cup): the 92 clubs of levels 1-4. Regional draws for the first two rounds; top-division
//     clubs without European football join in round two and the rest in round three. Penalties straight after
//     ninety minutes until the final; two-legged semi-finals; final at the national stadium.
//   National Trophy (the FA Trophy): the National Conference and the feeder leagues; penalties after ninety
//     minutes until the final at the national stadium.
import { shuffle, normal } from './rng.js';
import { COUNTRY, dayNumber } from './world.js';
import { playFast } from './match.js';
import { afterMatch } from './squad.js';
import { homeGate } from './club.js';
import { tieLeg, applyLeg, tieText } from './ko.js';
import { englishInEurope } from './continental.js';

const SAT = 6, SUN = 0, TUE = 2;
const R = (name, md, wd, extra = {}) => ({ name, md, wd, ...extra });

export const ENGLISH_CUPS = [
  { key: 'cup', name: 'English Cup', gateShare: true, rounds: [
    R('Fourth qualifying round', [10, 17], SAT, { replay: true, enter: 'q4', prize: 11250 }),
    R('First round', [11, 7], SAT, { enter: [2, 3], prize: 41000 }),
    R('Second round', [12, 5], SAT, { prize: 67000 }),
    R('Third round', [1, 9, 1], SAT, { enter: [0, 1], prize: 113000 }),
    R('Fourth round', [2, 13, 1], SAT, { prize: 120000 }),
    R('Fifth round', [3, 6, 1], SAT, { prize: 225000 }),
    R('Quarter-finals', [4, 3, 1], SAT, { prize: 450000 }),
    R('Semi-finals', [4, 24, 1], SAT, { neutral: true, prize: 1000000 }),
    R('Final', [5, 15, 1], SAT, { neutral: true, prize: 2000000, runnerUp: 1000000 }),
  ] },
  { key: 'lc', name: 'League Cup', gateShare: true, noET: true, rounds: [
    R('First round', [8, 11], TUE, { enter: [1, 2, 3], regional: true }),
    R('Second round', [8, 25], TUE, { enter: 'pl-rest', regional: true }),
    R('Third round', [9, 22], TUE, { enter: 'pl-top' }),
    R('Fourth round', [10, 27], TUE),
    R('Quarter-finals', [12, 15], TUE),
    R('Semi-finals', [1, 12, 1], TUE, { second: [2, 2, 1], prize: 0 }),
    R('Final', [3, 21, 1], SUN, { neutral: true, prize: 100000, runnerUp: 50000 }),
  ] },
  { key: 'trophy', name: 'National Trophy', noET: true, rounds: [
    R('Second round', [11, 21], SAT, { enter: 'f16', prize: 3750 }),
    R('Third round', [12, 12], SAT, { enter: 'f32+4', prize: 5250 }),
    R('Fourth round', [1, 16, 1], SAT, { prize: 6750 }),
    R('Fifth round', [2, 6, 1], SAT, { prize: 8750 }),
    R('Quarter-finals', [2, 27, 1], SAT, { prize: 11250 }),
    R('Semi-finals', [3, 20, 1], SAT, { prize: 22500 }),
    R('Final', [5, 9, 1], SUN, { neutral: true, prize: 60000, runnerUp: 30000 }),
  ] },
];

const wd = day => new Date(day * 86400000).getUTCDay();
function snap(y, md, w) { let d = dayNumber(y + (md[2] || 0), md[0], md[1]); while (wd(d) !== w) d++; return d; }

// Saturdays kept free of league football at each level for the big cup rounds.
export function cupBlankDays(y) {
  const fa = ENGLISH_CUPS[0].rounds;
  const day = i => snap(y, fa[i].md, fa[i].wd);
  return { 0: [day(3), day(4)], 1: [day(3), day(4)], 2: [day(1), day(2)], 3: [day(1), day(2)], 4: [day(0)] };
}

// ---------- Setting up the season's cups ----------

export function setupCups(world) {
  const y = world.season;
  const clubs = Object.values(world.clubs).filter(c => !c.abroad); // England's cups are for English clubs
  const tierIds = ts => clubs.filter(c => ts.includes(c.tier)).map(c => c.id);
  const feeder = world.feeder.slice().sort((a, b) => (world.clubs[b].rep + normal()) - (world.clubs[a].rep + normal()));
  // Top-division clubs ranked by last season's finish (or reputation in the first season); the top eight
  // stand in for the clubs in European competition until those competitions exist.
  const plRank = tierIds([0]).map(id => {
    const h = world.clubs[id].hist.slice(-1)[0];
    return { id, k: h && h[0] === y - 1 && h[1] === 0 ? h[3] : 30 - world.clubs[id].rep / 10 };
  }).sort((a, b) => a.k - b.k).map(x => x.id);
  const europe = englishInEurope(world, y);
  world.cups = ENGLISH_CUPS.map(cfg => {
    const rounds = cfg.rounds.map(rc => {
      const d = snap(y, rc.md, rc.wd);
      const days = rc.second ? [d, snap(y, rc.second, rc.wd)] : rc.replay ? [d, d + 3] : [d];
      let enter = [];
      if (Array.isArray(rc.enter)) enter = tierIds(rc.enter);
      else if (rc.enter === 'q4') enter = [...tierIds([4]), ...feeder.slice(0, 40)];
      else if (rc.enter === 'pl-rest') enter = europe ? plRank.filter(id => !europe.includes(id)) : plRank.slice(8);
      else if (rc.enter === 'pl-top') enter = europe ? plRank.filter(id => europe.includes(id)) : plRank.slice(0, 8);
      else if (rc.enter === 'f16') enter = feeder.slice(-16);
      else if (rc.enter === 'f32+4') enter = [...feeder.slice(0, feeder.length - 16), ...tierIds([4])];
      return { name: rc.name, days, enter, ties: [], drawn: false };
    });
    return { key: cfg.key, name: cfg.name, rounds, r: 0, leg: 0, done: false, winner: null, runnerUp: null, prev: [], log: [] };
  });
  for (const cup of world.cups) draw(world, cup);
}

const cfgOf = cup => ENGLISH_CUPS.find(c => c.key === cup.key);
const rcOf = (cup, r) => cfgOf(cup).rounds[r];
export function roundRule(cup, r) {
  const rc = rcOf(cup, r), cfg = cfgOf(cup);
  return { noET: !!cfg.noET && rc.name !== 'Final', replay: !!rc.replay };
}

function draw(world, cup) {
  const R = cup.rounds[cup.r], rc = rcOf(cup, cup.r);
  let pool = [...cup.prev, ...R.enter];
  const pairs = [];
  const pairUp = list => { const s = shuffle(list.slice()); for (let i = 0; i + 1 < s.length; i += 2) pairs.push([s[i], s[i + 1]]); return s.length % 2 ? s[s.length - 1] : null; };
  if (rc.regional) {
    // North and south sections.
    const sorted = pool.slice().sort((a, b) => world.clubs[b].lat - world.clubs[a].lat);
    let north = sorted.slice(0, Math.ceil(sorted.length / 2)), south = sorted.slice(north.length);
    if (north.length % 2) { south.unshift(north.pop()); }
    const odd = [pairUp(north), pairUp(south)].filter(x => x !== null);
    if (odd.length === 2) pairs.push(odd);
    else if (odd.length) R.bye = odd[0];
  } else {
    const odd = pairUp(pool);
    if (odd !== null) R.bye = odd;
  }
  const legs = R.days.length === 2 && !rc.replay ? 2 : 1;
  R.ties = pairs.map(([h, a]) => ({ h, a, hp: 1, ap: 2, legs, neutral: !!rc.neutral, winner: null }));
  R.drawn = true;
  void pool;
  pool = null;
  clearClashes(world, cup);
}

// ---------- Fitting league fixtures around the cups ----------

// Other dates a club is busy (continental football), set by continental.js.
export const busyHook = { fn: null };

function busyDays(world, id) {
  const days = busyHook.fn ? busyHook.fn(world, id) : [];
  for (const div of world.divisions) for (const f of div.fx) if (f[1] === id || f[2] === id) days.push(f[0]);
  for (const cup of world.cups || []) {
    if (cup.done) continue;
    for (let r = cup.r; r < cup.rounds.length; r++) {
      const R = cup.rounds[r];
      const inIt = r === cup.r ? R.ties.some(t => (t.h === id || t.a === id) && !t.winner) : (R.enter.includes(id) || alive(cup, id));
      if (inIt) days.push(...R.days);
    }
  }
  return days;
}

function alive(cup, id) {
  const R = cup.rounds[cup.r];
  return R.ties.some(t => (t.h === id || t.a === id) && t.winner !== (t.h === id ? t.a : t.h)) || R.enter.includes(id);
}

// League fixtures of the clubs in a cup round, on or next to a cup day, move to a free midweek.
function clearClashes(world, cup) {
  const R = cup.rounds[cup.r];
  const ids = new Set(R.ties.flatMap(t => [t.h, t.a]));
  for (const div of world.divisions) {
    let moved = false;
    for (const f of div.fx) {
      if (f[3] >= 0 || !(ids.has(f[1]) || ids.has(f[2]))) continue;
      if (!R.days.some(d => Math.abs(f[0] - d) <= 1)) continue;
      const nd = freeMidweek(world, div, f, Math.max(...R.days) + 2);
      if (world.followed && (f[1] === world.followed || f[2] === world.followed)) {
        const opp = world.clubs[f[1] === world.followed ? f[2] : f[1]].name;
        world.news.unshift({ d: world.date, text: `Our league match against ${opp} has moved to ${dateText(nd)} because of the ${cup.name}.` });
      }
      f[0] = nd;
      moved = true;
    }
    if (moved) {
      div.fx.sort((a, b) => a[0] - b[0]);
      div.lastDay = Math.max(div.lastDay, div.fx[div.fx.length - 1][0]);
    }
  }
}

// League fixtures of English clubs on or next to their continental dates move to a free midweek.
export function clearContClashes(world, dates, label) {
  for (const div of world.divisions) {
    let moved = false;
    for (const f of div.fx) {
      if (f[3] >= 0) continue;
      for (const side of [f[1], f[2]]) {
        const ds = dates[side];
        if (!ds || ![...ds].some(d => Math.abs(f[0] - d) <= 1)) continue;
        const nd = freeMidweek(world, div, f, f[0] + 2);
        if (world.followed && (f[1] === world.followed || f[2] === world.followed) && nd !== f[0]) {
          const opp = world.clubs[f[1] === world.followed ? f[2] : f[1]].name;
          world.news.unshift({ d: world.date, text: `Our league match against ${opp} has moved to ${dateText(nd)} because of ${label}.` });
        }
        f[0] = nd; moved = true;
        break;
      }
    }
    if (moved) { div.fx.sort((a, b) => a[0] - b[0]); div.lastDay = Math.max(div.lastDay, div.fx[div.fx.length - 1][0]); }
  }
}

function dateText(day) {
  const d = new Date(day * 86400000);
  return `${d.getUTCDate()} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()]}`;
}

function freeMidweek(world, div, f, from) {
  const bh = busyDays(world, f[1]), ba = busyDays(world, f[2]);
  const ok = d => ![...bh, ...ba].some(x => x !== f[0] && Math.abs(x - d) <= 1);
  for (let d = from; d < div.lastDay - 1; d++) if ((wd(d) === 2 || wd(d) === 3) && ok(d)) return d;
  for (let d = Math.max(from, div.lastDay + 2); d < div.lastDay + 40; d++) if ((wd(d) === 2 || wd(d) === 3) && ok(d)) return d;
  return div.lastDay + 3;
}

// ---------- Playing ----------

export function nextCupDay(world) {
  let best = null;
  for (const cup of world.cups || []) {
    if (cup.done) continue;
    const d = cup.rounds[cup.r].days[cup.leg];
    if (d !== undefined && (best === null || d < best)) best = d;
  }
  return best;
}

const lowest = () => COUNTRY.tiers.length - 1;
export function cupTier(world, h, a) { return COUNTRY.tiers[Math.min(world.clubs[h].tier, world.clubs[a].tier, lowest())]; }
function tierIdx(world, id) { return Math.min(world.clubs[id].tier, lowest() + 1); }

// The user's cup match on this day, in the form the match day screens use.
export function userCupMatch(world, day, id) {
  for (const cup of world.cups || []) {
    if (cup.done) continue;
    const R = cup.rounds[cup.r];
    if (R.days[cup.leg] !== day) continue;
    const t = R.ties.find(x => x.h === id || x.a === id);
    if (!t) continue;
    const rule = roundRule(cup, cup.r);
    const lg = tieLeg(t, cup.leg, rule);
    if (!lg) continue;
    const legText = t.legs === 2 ? (cup.leg ? ', second leg' : ', first leg') : (rule.replay && cup.leg === 1 ? ', replay' : '');
    return { day, h: lg.host, a: lg.away, neutral: lg.neutral, knockout: lg.ko, tier: cupTier(world, lg.host, lg.away), label: `${cup.name} ${R.name.toLowerCase()}${legText}`, cup: cup.key };
  }
  return null;
}

function pay(world, id, amount) {
  const c = world.clubs[id];
  if (!amount || !c.fin) return;
  c.fin.bal += amount;
  if (c.fin.led) c.fin.led.prize += amount;
}

function gate(world, cup, host, away) {
  const h = world.clubs[host];
  const before = h.fin ? h.fin.bal : 0;
  homeGate(world, host, away);
  if (!cfgOf(cup).gateShare || !h.fin) return;
  const take = h.fin.bal - before;
  if (take <= 0) return;
  h.fin.bal -= take * 0.55; if (h.fin.led) h.fin.led.gate -= take * 0.55;
  const a = world.clubs[away];
  if (a.fin) { a.fin.bal += take * 0.45; if (a.fin.led) a.fin.led.gate += take * 0.45; }
}

export function playCupsDay(world, day, override, report) {
  for (const cup of world.cups || []) {
    if (cup.done) continue;
    const R = cup.rounds[cup.r];
    if (R.days[cup.leg] !== day) continue;
    const rule = roundRule(cup, cup.r);
    const played = [];
    for (const t of R.ties) {
      const lg = tieLeg(t, cup.leg, rule);
      if (!lg) continue;
      const ov = override && override.h === lg.host && override.a === lg.away ? override.result : null;
      const res = ov || playFast(world, lg.host, lg.away, { tier: cupTier(world, lg.host, lg.away), neutral: lg.neutral, knockout: lg.ko });
      afterMatch(world, res, lg.host, lg.away, tierIdx(world, lg.host), true);
      if (!lg.neutral) gate(world, cup, lg.host, lg.away);
      applyLeg(t, cup.leg, rule, lg, res);
      played.push({ t, host: lg.host, away: lg.away, res });
    }
    report.cups.push({ cup: cup.key, name: cup.name, round: R.name, leg: cup.leg, legs: R.days.length, replay: rule.replay && cup.leg === 1, played });
    cup.leg++;
    const more = cup.leg < R.days.length && R.ties.some(t => !t.winner);
    if (more) continue;
    finishRound(world, cup);
  }
}

function finishRound(world, cup) {
  const R = cup.rounds[cup.r], rc = rcOf(cup, cup.r);
  const name = id => world.clubs[id].name;
  cup.leg = 0;
  R.ties.forEach(t => cup.log.push(`${R.name}: ${tieText(name, t)}`));
  if (rc.name === 'Final') {
    const t = R.ties[0];
    cup.done = true; cup.winner = t.winner; cup.runnerUp = t.loser;
    pay(world, t.winner, rc.prize); pay(world, t.loser, rc.runnerUp);
    const w = world.clubs[t.winner];
    (w.honours = w.honours || []).push([world.season, cup.key]);
    if (hooks.recTrophy) hooks.recTrophy(world, { kind: 'cup', cid: w.id, code: 'ENG', cname: w.name, name: `${cup.name} ${seasonLabel(world.season)}`, w: cup.key === 'fa' ? 1.4 : 0.6 });
    world.news.unshift({ d: world.date, text: `${w.name} win the ${cup.name}. ${tieText(name, t)}` });
    return;
  }
  R.ties.forEach(t => pay(world, t.winner, rc.prize));
  cup.prev = R.ties.map(t => t.winner).concat(R.bye ? [R.bye] : []);
  const me = world.followed;
  if (me) {
    const mine = R.ties.find(t => t.h === me || t.a === me);
    if (mine && mine.winner !== me) world.news.unshift({ d: world.date, text: `We are out of the ${cup.name}.` });
  }
  cup.r++;
  draw(world, cup);
  if (me) {
    const t = cup.rounds[cup.r].ties.find(x => x.h === me || x.a === me);
    if (t) {
      const opp = name(t.h === me ? t.a : t.h);
      const where = t.neutral ? 'at the national stadium' : t.legs === 2 ? 'over two legs' : t.h === me ? 'at home' : 'away';
      world.news.unshift({ d: world.date, text: `${cup.name} ${cup.rounds[cup.r].name.toLowerCase()} draw: we play ${opp} ${where}, ${dateText(cup.rounds[cup.r].days[0])}.` });
    }
  }
}

export const CUP_NAMES = Object.fromEntries(ENGLISH_CUPS.map(c => [c.key, c.name]));
