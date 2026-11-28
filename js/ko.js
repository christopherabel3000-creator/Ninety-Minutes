// Knockout ties, shared by cups and play-offs in every country.
//
// A tie is { h, a, legs, ... }. h is the better seed, or the club drawn at home for a one-off cup tie.
// Two legs: a hosts the first leg, h the second. Best of three (bo3): h hosts games one and three.
// A one-off tie with a replay rule is replayed at a's ground if it is level after ninety minutes.
//
// Rules for a round: { noET: penalties straight after ninety minutes, seedWins: a level tie goes to the
// better seed with no extra time or penalties, etThenSeed: extra time, then the better seed, replay }.

// What to play for this tie on this leg, or null. ko is the knockout context for the match engine,
// with the aggregate from the host's point of view; null means a draw stands.
export function tieLeg(t, leg, rule = {}) {
  if (t.winner) return null;
  if (t.bo3) {
    const [host, away] = leg % 2 === 0 ? [t.h, t.a] : [t.a, t.h];
    return { host, away, neutral: false, ko: { agg: [0, 0], noET: true } };
  }
  if (t.legs === 2) {
    if (leg === 0) return { host: t.a, away: t.h, neutral: false, ko: null };
    if (leg !== 1) return null;
    return { host: t.h, away: t.a, neutral: false, ko: rule.seedWins ? null : { agg: [t.l1[0], t.l1[1]], noET: !!rule.noET, noPens: !!rule.etThenSeed } };
  }
  if (rule.replay) {
    if (leg === 0) return { host: t.h, away: t.a, neutral: !!t.neutral, ko: null };
    if (leg === 1 && t.replay) return { host: t.a, away: t.h, neutral: false, ko: { agg: [0, 0], noET: !!rule.noET } };
    return null;
  }
  if (leg !== 0) return null;
  return { host: t.h, away: t.a, neutral: !!t.neutral, ko: rule.seedWins ? null : { agg: [0, 0], noET: !!rule.noET, noPens: !!rule.etThenSeed } };
}

// Record a played match. res = { hg, ag, et, pens, winner } from the host's point of view
// (winner 0 = host, 1 = away, null = level).
export function applyLeg(t, leg, rule, lg, res) {
  const flip = lg.host !== t.h;
  const g = flip ? [res.ag, res.hg] : [res.hg, res.ag];
  const et = res.et ? (flip ? [res.et[1], res.et[0]] : res.et.slice()) : null;
  const pens = res.pens ? (flip ? [res.pens[1], res.pens[0]] : res.pens.slice()) : null;
  const win = res.winner === null || res.winner === undefined ? null : ((res.winner === 0) !== flip ? t.h : t.a);
  if (t.bo3) {
    t.games = t.games || [];
    t.games.push({ host: lg.host, g, pens });
    t.bw = t.bw || [0, 0];
    const w = win ?? (g[0] > g[1] ? t.h : t.a);
    t.bw[w === t.h ? 0 : 1]++;
    if (t.bw[0] === 2 || t.bw[1] === 2) finish(t, t.bw[0] === 2 ? t.h : t.a);
    return;
  }
  if (t.legs === 2 && leg === 0) { t.l1 = g; return; }
  if (rule.replay && leg === 0) {
    t.l2 = g;
    if (g[0] !== g[1]) finish(t, g[0] > g[1] ? t.h : t.a);
    else t.replay = true;
    return;
  }
  if (rule.replay && leg === 1) { t.r2 = g; }
  else t.l2 = g;
  if (t.legs === 2) t.agg = [t.l1[0] + g[0], t.l1[1] + g[1]];
  if (et) t.et = et;
  if (pens) t.pens = pens;
  const tot = t.legs === 2 ? t.agg : g;
  const e = et || [0, 0];
  if (pens) return finish(t, pens[0] > pens[1] ? t.h : t.a);
  if (tot[0] + e[0] !== tot[1] + e[1]) return finish(t, tot[0] + e[0] > tot[1] + e[1] ? t.h : t.a);
  t.note = 'seed';
  finish(t, t.h);
}

function finish(t, w) { t.winner = w; t.loser = w === t.h ? t.a : t.h; }

// Is every tie of the round decided (or, after the first match of a replay round, are none level)?
export function roundDone(ties) { return ties.every(t => t.winner); }

export function tieText(n, t) {
  const et = t.et || [0, 0];
  const aet = t.et ? ' after extra time' : '';
  let s;
  if (t.bo3) {
    const games = t.games.map((x, i) => `game ${i + 1} ${n(x.host)} ${x.host === t.h ? x.g[0] : x.g[1]}, ${n(x.host === t.h ? t.a : t.h)} ${x.host === t.h ? x.g[1] : x.g[0]}${x.pens ? ` (${n(x.pens[0] > x.pens[1] ? t.h : t.a)} on penalties)` : ''}`).join('; ');
    return `${n(t.winner)} beat ${n(t.loser)} ${Math.max(...t.bw)}–${Math.min(...t.bw)} in games: ${games}.`;
  }
  if (t.legs === 2) {
    s = `${n(t.h)} against ${n(t.a)}: first leg ${n(t.a)} ${t.l1[1]}, ${n(t.h)} ${t.l1[0]}; second leg ${n(t.h)} ${t.l2[0] + et[0]}, ${n(t.a)} ${t.l2[1] + et[1]}${aet}; aggregate ${t.agg[0] + et[0]}–${t.agg[1] + et[1]}`;
  } else if (t.r2) {
    s = `${n(t.h)} ${t.l2[0]}, ${n(t.a)} ${t.l2[1]}; replay ${n(t.a)} ${t.r2[1] + et[1]}, ${n(t.h)} ${t.r2[0] + et[0]}${aet}`;
  } else {
    s = `${n(t.h)} ${t.l2[0] + et[0]}, ${n(t.a)} ${t.l2[1] + et[1]}${aet}`;
  }
  if (t.pens) s += `; ${n(t.winner)} win ${Math.max(...t.pens)}–${Math.min(...t.pens)} on penalties`;
  else if (t.note === 'seed') s += `; ${n(t.winner)} go through on league position`;
  else if (t.legs === 2) s += `; ${n(t.winner)} go through`;
  return s + '.';
}

export function roundNames(n) {
  const names = ['Final', 'Semi-finals', 'Quarter-finals', 'Round of 16', 'Round of 32', 'Round of 64', 'Round of 128', 'Round of 256'];
  return Array.from({ length: n }, (_, i) => names[n - 1 - i] || `Round ${i + 1}`);
}
