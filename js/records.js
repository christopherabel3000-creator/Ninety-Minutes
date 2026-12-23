// Records and awards: our career records, records at the clubs we have managed, players' season-by-season careers,
// league awards (monthly and season), cup and tournament awards, world awards, and a hall of fame.
import { COUNTRY, seasonLabel, divisionName } from './world.js';
import { POSITIONS, playerName } from './players.js';
import { levelQuality } from './levels.js';
import { stars, honour } from './track.js';
import { hooks } from './hooks.js';
import { addXp, bumpStand } from './ability.js';
import { nationName, natCompName } from './national.js';
import { compName } from './continental.js';
hooks.nationName = nationName;
import { setNatWord } from './commentary.js';
setNatWord(nationName);

// ---------- Storage ----------

export function rec(world) {
  if (!world.rec) world.rec = { tally: {}, month: {}, year: {}, months: {}, seasons: {}, world: [], hof: [], trophies: [], club: {}, ci: 0, ii: 0 };
  return world.rec;
}
export function myRec(world) {
  const m = world.mgr;
  if (!m) return null;
  if (!m.rec) m.rec = { g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, nt: 0, run: 0, unb: 0, bestRun: 0, bestUnb: 0, big: null, worst: null, firsts: {}, seasons: [], trophies: [], aw: [], repMax: Math.round(m.rep || 0) };
  return m.rec;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dt = day => new Date(day * 86400000);
const news = (world, text) => world.news.unshift({ d: world.date, text });
const short = p => playerName(p);

export const AWARDS = {
  pots: 'Player of the Season', ypots: 'Young Player of the Season', boot: 'Top scorer', glove: 'Best goalkeeper',
  mots: 'Manager of the Season', tots: 'Team of the Season', potm: 'Player of the Month', motm: 'Manager of the Month',
  wpoy: 'World Player of the Year', wypoy: 'World Young Player of the Year', wmoy: 'World Manager of the Year', wtoy: 'World Team of the Year',
};
// How much an award adds to a player's standing in the market (halved every summer).
const PRESTIGE = { pots: 2, ypots: 1.2, boot: 1, glove: 1, tots: 0.8, potm: 0.4, wpoy: 4, wypoy: 2.5, wtoy: 1.5 };

// The league a club plays in, for awards.
export function leagueKey(c) {
  if (!c || c.nt || c.guest || c.partial) return null;
  return c.abroad ? `${c.abroad}-${c.lt ?? 0}` : COUNTRY.tiers[c.tier] ? `ENG-${c.tier}-${c.slot}` : null;
}
function leagueLabel(c) {
  if (c.abroad) return hooks.levelName ? hooks.levelName(c) : c.abroad;
  return divisionName(c.tier, c.slot);
}
const isTop = c => (c.abroad ? (c.lt ?? 0) === 0 : c.tier === 0);

// ---------- After every match in full detail ----------
// res: the match summary; league: a league match (counts for the league's awards).
function noteMatch(world, res, hId, aId, league) {
  const R = rec(world);
  const goals = [res.hg + (res.et ? res.et[0] : 0), res.ag + (res.et ? res.et[1] : 0)];
  [hId, aId].forEach((cid, side) => {
    const c = world.clubs[cid];
    if (!c || c.nt || c.guest) return;
    const lines = (res.players || []).filter(l => l.side === side);
    const k = league ? leagueKey(c) : null;
    const T = k && (R.tally[k] = R.tally[k] || { label: leagueLabel(c), top: isTop(c), players: {}, clubs: {} });
    const M = k && (R.month[k] = R.month[k] || { label: leagueLabel(c), players: {}, clubs: {} });
    if (T) { T.label = leagueLabel(c); for (const X of [T, M]) addClub(X.clubs, cid, goals[side], goals[1 - side]); }
    const crec = R.club[cid];
    // Our own matches count for our records however they were played: on the match day screen or simulated.
    if (world.mgr && world.mgr.club === cid && cid === world.followed) {
      const o = world.clubs[side ? hId : aId];
      ourMatch(world, { gf: goals[side], ga: goals[1 - side], opp: o ? o.name : 'the opposition', kind: o && (o.abroad || 'ENG') !== (c.abroad || 'ENG') ? 'cont' : 'club', club: c.name });
    }
    for (const l of lines) {
      const p = world.players[l.id];
      if (!p) continue;
      const cs = goals[1 - side] === 0 && p.pos === 'GK' && l.min >= 60 ? 1 : 0;
      if (cs) { p.st.cs = (p.st.cs || 0) + 1; }
      p.car.a = (p.car.a || 0) + l.a;
      addLine(R.year, l, cs);
      if (T) { addLine(T.players, l, cs); addLine(M.players, l, cs); }
      if (crec) { const x = crec.pl[l.id] = crec.pl[l.id] || [short(p), 0, 0]; x[0] = short(p); x[1]++; x[2] += l.g; }
    }
  });
}
function addClub(o, cid, gf, ga) {
  const x = o[cid] = o[cid] || [0, 0, 0, 0];
  x[0]++; x[1] += gf > ga ? 3 : gf === ga ? 1 : 0; x[2] += gf; x[3] += ga;
}
// [apps, minutes, goals, assists, rating total, clean sheets]
function addLine(o, l, cs) {
  const x = o[l.id] = o[l.id] || [0, 0, 0, 0, 0, 0];
  x[0]++; x[1] += l.min; x[2] += l.g; x[3] += l.a; x[4] += l.rating; x[5] += cs;
}

// ---------- Our matches (every competition, club and national team) ----------
function ourMatch(world, { gf, ga, opp, kind, club }) {
  const r = myRec(world), m = world.mgr;
  if (!r) return;
  r.g++; r.gf += gf; r.ga += ga;
  if (kind === 'nt') r.nt++;
  const res = gf > ga ? 'w' : gf < ga ? 'l' : 'd';
  r[res]++;
  r.run = res === 'w' ? r.run + 1 : 0;
  r.unb = res === 'l' ? 0 : r.unb + 1;
  const team = club || (m.nt ? hooks.nationName(m.nt.code) : '');
  const when = seasonLabel(world.season);
  const say = [];
  if (r.run > r.bestRun) { r.bestRun = r.run; if (r.run >= 5) say.push(`a new personal best of ${r.run} wins in a row`); }
  if (r.unb > r.bestUnb) { r.bestUnb = r.unb; if (r.unb >= 10) say.push(`a new personal best of ${r.unb} matches unbeaten`); }
  const margin = gf - ga, txt = `${gf}–${ga} against ${opp} with ${team}, ${when}`;
  if (margin > 0 && (!r.big || margin > r.big.m || (margin === r.big.m && gf > r.big.gf))) { if (r.big && margin >= 3) say.push(`your biggest win as a manager`); r.big = { m: margin, gf, t: txt }; }
  if (margin < 0 && (!r.worst || -margin > r.worst.m || (-margin === r.worst.m && ga > r.worst.ga))) { r.worst = { m: -margin, ga, t: txt }; }
  const f = r.firsts;
  if (res === 'w' && !f.win) f.win = txt;
  if (kind === 'cont' && !f.cont) f.cont = `against ${opp} with ${team}, ${when}`;
  if (kind === 'nt' && !f.nt) f.nt = `against ${opp}, ${when}`;
  if ([100, 250, 500, 750, 1000].includes(r.g)) news(world, `Your ${r.g}th match as a manager: ${r.w} won, ${r.d} drawn, ${r.l} lost.`);
  if (say.length) news(world, `${gf}–${ga} against ${opp}: ${say.join(', and ')}.`);
  // Records at the club we manage.
  const C = club && world.followed && rec(world).club[world.followed];
  if (C) {
    if (margin > 0 && (!C.big || margin > C.big.m || (margin === C.big.m && gf > C.big.gf))) { const had = !!C.big; C.big = { m: margin, gf, t: `${gf}–${ga} against ${opp}, ${when}` }; if (had && margin >= 3) news(world, `A new club record: ${C.big.t} is ${club}'s biggest win since you arrived.`); }
    if (margin < 0 && (!C.worst || -margin > C.worst.m || (-margin === C.worst.m && ga > C.worst.ga))) C.worst = { m: -margin, ga, t: `${gf}–${ga} against ${opp}, ${when}` };
  }
}

// A club we take charge of starts keeping records (they carry on if we come back).
function tookClub(world, club) {
  const R = rec(world);
  if (!R.club[club.id]) R.club[club.id] = { name: club.name, since: world.date, big: null, worst: null, crowd: null, paid: null, got: null, pl: {}, best: null };
  R.club[club.id].name = club.name;
}

function crowd(world, c, att, oppName) {
  const C = world.rec && world.rec.club[c.id];
  if (!C || c.id !== world.followed) return;
  if (!C.crowd || att > C.crowd.n) {
    const had = !!C.crowd;
    C.crowd = { n: att, t: `against ${oppName}, ${seasonLabel(world.season)}` };
    if (had) news(world, `A new club record crowd: ${att.toLocaleString('en-GB')} against ${oppName}.`);
  }
}

function fee(world, buyer, seller, amount, p, money) {
  if (!amount || !world.rec) return;
  const B = buyer && world.rec.club[buyer.id], S = seller && world.rec.club[seller.id];
  const t = `${playerName(p)}, ${seasonLabel(world.season)}`;
  if (B && (!B.paid || amount > B.paid.n)) { const had = !!B.paid; B.paid = { n: amount, t: `${t}, from ${seller ? seller.name : 'free'}` }; if (had && buyer.id === world.followed) news(world, `A club record signing: ${playerName(p)} for ${money(amount)}.`); }
  if (S && (!S.got || amount > S.got.n)) { const had = !!S.got; S.got = { n: amount, t: `${t}, to ${buyer.name}` }; if (had && seller.id === world.followed) news(world, `A club record sale: ${playerName(p)} for ${money(amount)}.`); }
}

// Our finishing place in a league season.
function mgrSeason(world, s) {
  const r = myRec(world);
  if (!r) return;
  r.seasons.push(s);
  const C = rec(world).club[s.cid];
  if (C && (!C.best || s.lvl < C.best.lvl || (s.lvl === C.best.lvl && s.pos < C.best.pos))) C.best = { lvl: s.lvl, pos: s.pos, t: `${s.pos} of ${s.n} in ${s.div}, ${s.s}` };
}

// ---------- Trophies (every country; used for world awards and our career) ----------
const sf = q => clamp((q - 50) / 26, 0.1, 1.2);
const CONT_W = { ucl: 4, uel: 2.2, uecl: 1.3, lib: 3, sud: 1.5, acl: 2, caf: 2, ccc: 2, cwc: 3.5 };
export function trophy(world, t) {
  const R = rec(world);
  R.trophies.push({ d: world.date, ...t });
  R.trophies = R.trophies.filter(x => world.date - x.d < 800);
  const m = world.mgr;
  if (!m) return;
  const mine = (t.cid && m.club === t.cid && t.kind !== 'league') || (t.kind === 'intl' && m.nt && m.nt.code === t.code);
  if (mine) {
    myRec(world).trophies.push({ d: world.date, name: t.name, team: t.cname });
    if (!myRec(world).firsts.trophy) myRec(world).firsts.trophy = `${t.name} with ${t.cname}`;
  }
}

// Senior national team trophies and their weight.
const SENIOR = { wc: 4, euro: 2.8, copa: 2.8, afcon: 2.2, asian: 2.2, gold: 2, nl: 0.8, cnl: 0.6 };

// New continental and international winners since we last looked.
function scanWinners(world) {
  const R = rec(world);
  const ch = (world.cont && world.cont.hist) || [];
  if (R.ci > ch.length) R.ci = ch.length;
  for (const h of ch.slice(R.ci)) {
    if (!h.winner) continue;
    const i = h.winner.indexOf(':'), code = h.winner.slice(0, i), id = +h.winner.slice(i + 1);
    trophy(world, { kind: 'cont', cid: id, code, cname: h.wname || '', name: `${compName(h.key)} ${h.label}`, w: CONT_W[h.key] || 1.5 });
  }
  R.ci = ch.length;
  const ih = (world.intl && world.intl.hist) || [];
  if (R.ii > ih.length) R.ii = ih.length;
  for (const h of ih.slice(R.ii)) {
    const w = SENIOR[h.key];
    if (!h.winner || !w || String(h.id).includes('-')) continue;
    trophy(world, { kind: 'intl', code: h.winner, cname: nationName(h.winner), name: `${natCompName(h.key)} ${h.label}`, w });
  }
  R.ii = ih.length;
}

// ---------- League awards ----------

function playerRows(world, T, minShare, minApps) {
  const rows = [];
  let max = 0;
  for (const x of Object.values(T.players)) max = Math.max(max, x[0]);
  const clubRank = rankClubs(world, T);
  for (const [pid, x] of Object.entries(T.players)) {
    const p = world.players[pid];
    if (!p || !p.club || x[0] < Math.max(minApps, max * minShare)) continue;
    const apps = x[0], rk = clubRank[p.club];
    const score = x[4] / apps + 1.1 * x[2] / apps + 0.7 * x[3] / apps + (p.pos === 'GK' ? 0.6 * x[5] / apps : 0) + (rk ? 0.5 * rk.top : 0);
    rows.push({ p, x, score });
  }
  if (rows.length) { const avg = rows.reduce((s, r) => s + r.p.ovr, 0) / rows.length; rows.forEach(r => { r.score += 0.02 * (r.p.ovr - avg); }); }
  return rows.sort((a, b) => b.score - a.score);
}
// Clubs by points (then goal difference): top 1 for the leaders down to 0; and by strength, for expectations.
function rankClubs(world, T) {
  const ids = Object.keys(T.clubs).filter(id => world.clubs[id]);
  const byPts = ids.slice().sort((a, b) => T.clubs[b][1] - T.clubs[a][1] || (T.clubs[b][2] - T.clubs[b][3]) - (T.clubs[a][2] - T.clubs[a][3]));
  const byStr = ids.slice().sort((a, b) => world.clubs[b].str - world.clubs[a].str);
  const n = Math.max(1, ids.length - 1), out = {};
  ids.forEach(id => { out[id] = { pos: byPts.indexOf(id), exp: byStr.indexOf(id), n: ids.length, top: 1 - byPts.indexOf(id) / n }; });
  return out;
}
function mgrName(world, cid) {
  const c = world.clubs[cid];
  if (!c) return '';
  if (world.mgr && world.mgr.club === +cid) return world.mgr.name;
  return c.mgr ? c.mgr.name : 'the caretaker';
}
const entry = (key, p, c, v) => ({ a: key, pid: p ? p.id : null, name: p ? playerName(p) : '', club: c ? c.name : '', cid: c ? c.id : null, v });

function bestManager(world, T, monthly) {
  const rk = rankClubs(world, T);
  let best = null, bs = -1e9;
  for (const [cid, r] of Object.entries(rk)) {
    const x = T.clubs[cid];
    if (monthly && x[0] < 2) continue;
    const s = monthly ? x[1] / x[0] + 0.6 * r.exp / r.n : (r.exp - r.pos) / r.n + (r.pos === 0 ? 0.25 : 0);
    if (s > bs) { bs = s; best = cid; }
  }
  if (!best) return null;
  const c = world.clubs[best], x = T.clubs[best];
  return { a: monthly ? 'motm' : 'mots', pid: null, name: mgrName(world, best), club: c.name, cid: c.id, v: monthly ? `${x[1]} points from ${x[0]} games` : `${rk[best].pos + 1}${['st', 'nd', 'rd'][rk[best].pos] || 'th'} with ${x[1]} points` };
}

function teamOf(rows) {
  const want = { GK: 1, DF: 4, MF: 4, FW: 2 }, out = [];
  for (const r of rows) {
    const g = POSITIONS[r.p.pos].group;
    if (want[g] > 0) { want[g]--; out.push(r); }
  }
  return out;
}

function giveAward(world, key, p, what) {
  if (!p) return;
  p.aw = p.aw || [];
  p.aw.push([key, what]);
  p.prest = (p.prest || 0) + (PRESTIGE[key] || 0);
  p.mor = Math.min(100, (p.mor || 60) + (key === 'potm' ? 4 : 10));
  if (!world.players[p.id]) honour(world, p);
}
function myAward(world, key, what, xp, stand) {
  const r = myRec(world);
  r.aw.push([key, what]);
  addXp(world, xp);
  bumpStand(world.mgr, stand, 5, 99);
}

// The season's awards in every league whose key starts with `prefix` (a country). Called as each league's season ends.
export function seasonAwards(world, prefix) {
  const R = rec(world);
  const mine = leagueKey(world.clubs[world.followed]);
  for (const [k, T] of Object.entries(R.tally)) {
    if (!k.startsWith(prefix + '-')) continue;
    const s = seasonLabel(world.season), lab = `${T.label} ${s}`;
    const rows = playerRows(world, T, 0.45, 5);
    const list = [];
    if (rows.length) {
      const top = rows[0];
      list.push(entry('pots', top.p, world.clubs[top.p.club], `${top.x[0]} games, ${top.x[2]} goals, ${top.x[3]} assists, average rating ${(top.x[4] / top.x[0]).toFixed(2)}`));
      giveAward(world, T.top ? 'pots1' : 'pots', top.p, lab);
      const y = rows.find(r => r.p.age <= 21);
      if (y) { list.push(entry('ypots', y.p, world.clubs[y.p.club], `${y.x[0]} games, ${y.x[2]} goals, ${y.x[3]} assists`)); giveAward(world, 'ypots', y.p, lab); }
    }
    const scorers = Object.entries(T.players).map(([id, x]) => [world.players[id], x]).filter(([p, x]) => p && p.club && x[2] > 0)
      .sort((a, b) => b[1][2] - a[1][2] || a[1][1] - b[1][1]);
    if (scorers.length) { const [p, x] = scorers[0]; list.push(entry('boot', p, world.clubs[p.club], `${x[2]} goals in ${x[0]} games`)); giveAward(world, 'boot', p, lab); }
    const gks = rows.filter(r => r.p.pos === 'GK').sort((a, b) => b.x[5] - a.x[5] || b.score - a.score);
    if (gks.length) { const g = gks[0]; list.push(entry('glove', g.p, world.clubs[g.p.club], `${g.x[5]} clean sheets in ${g.x[0]} games`)); giveAward(world, 'glove', g.p, lab); }
    const mg = bestManager(world, T, false);
    if (mg) { list.push(mg); if (world.mgr && world.mgr.club === mg.cid) myAward(world, 'mots', lab, 25, 2); }
    const team = teamOf(rows).map(r => { giveAward(world, 'tots', r.p, lab); return entry('tots', r.p, world.clubs[r.p.club], POSITIONS[r.p.pos].name); });
    const done = { s, label: T.label, list, team, months: R.months[k] || [] };
    (R.seasons[k] = R.seasons[k] || []).push(done);
    if (R.seasons[k].length > 30) R.seasons[k].shift();
    delete R.tally[k]; delete R.months[k]; delete R.month[k];
    // News: our league in full, and any award won by our players.
    const ours = new Set(world.followed && world.clubs[world.followed] ? world.clubs[world.followed].squad : []);
    if (k === mine) news(world, `${T.label} awards, ${s}: ${list.map(e => `${AWARDS[e.a]}, ${e.name} (${e.club})`).join('; ')}.`);
    else for (const e of list.concat(team)) if (ours.has(e.pid)) news(world, `${e.name} is in the ${T.label} ${AWARDS[e.a]} for ${s}.`);
  }
}

function monthAwards(world, monthName) {
  const R = rec(world);
  const mine = leagueKey(world.clubs[world.followed]);
  for (const [k, M] of Object.entries(R.month)) {
    const games = Object.values(M.clubs).reduce((s, x) => s + x[0], 0) / Math.max(1, Object.keys(M.clubs).length);
    if (games < 2) { delete R.month[k]; continue; }
    const rows = playerRows(world, M, 0.6, 2), list = [];
    if (rows.length) { const t = rows[0]; list.push(entry('potm', t.p, world.clubs[t.p.club], `${t.x[2]} goals, ${t.x[3]} assists, average rating ${(t.x[4] / t.x[0]).toFixed(2)}`)); giveAward(world, 'potm', t.p, `${M.label}, ${monthName}`); }
    const mg = bestManager(world, M, true);
    if (mg) { list.push(mg); if (world.mgr && world.mgr.club === mg.cid) myAward(world, 'motm', `${M.label}, ${monthName}`, 5, 0.3); }
    (R.months[k] = R.months[k] || []).push({ m: monthName, list });
    if (k === mine && list.length) news(world, `${M.label}, ${monthName}: ${list.map(e => `${AWARDS[e.a]}, ${e.name} (${e.club}, ${e.v})`).join('; ')}.`);
    delete R.month[k];
  }
}

// ---------- World awards ----------
// Ability counts for a great deal: a player has to be among the best in the world to be in the running, and what he
// does on the pitch counts for more in stronger leagues.
function worldRows(world, young) {
  const R = rec(world), out = [];
  const since = world.date - 365;
  const tro = R.trophies.filter(t => t.d >= since);
  const pool = [];
  for (const p of Object.values(world.players)) {
    const c = p.club && world.clubs[p.club];
    if (!c || c.nt || c.guest || p.acad || p.guest) continue;
    if (young ? p.age > 21 || p.ovr < 66 : p.ovr < 77) continue;
    pool.push([p, c, levelQuality(c), R.year[p.id]]);
  }
  // Players at the rest of the world's clubs, on what they have done this season.
  for (const { p, club, q } of stars(world, young ? 66 : 77, young)) pool.push([p, club, q, [p.st.apps, p.st.min, p.st.g, p.st.a, p.st.rs, p.st.cs || 0]]);
  for (const [p, c, q, x] of pool) {
    const lf = clamp((q - 55) / 20, 0, 1.1);
    let perf = 0;
    if (x && x[0]) perf = ((x[4] / x[0] - 6.8) * 2.5 + 3 * x[2] / x[0] + 2 * x[3] / x[0] + (p.pos === 'GK' ? 1.5 * x[5] / x[0] : 0)) * Math.min(1, x[0] / 15);
    let t = 0;
    for (const tr of tro) {
      if (tr.cid === c.id && tr.kind !== 'intl') t += tr.w;
      else if (tr.kind === 'intl' && tr.code === p.nat && (p.caps || 0) >= 3) t += tr.w;
    }
    out.push({ p, c, x, score: (p.ovr - 75) * 0.6 + perf * lf + 0.6 * t });
  }
  return out.sort((a, b) => b.score - a.score);
}
function worldManagers(world) {
  const R = rec(world), since = world.date - 365, sc = {};
  for (const t of R.trophies.filter(x => x.d >= since)) {
    const key = t.kind === 'intl' ? `n:${t.code}` : `c:${t.cid}`;
    sc[key] = (sc[key] || 0) + t.w;
  }
  const out = [];
  for (const [key, s] of Object.entries(sc)) {
    if (key.startsWith('c:')) {
      const c = world.clubs[key.slice(2)];
      if (!c) continue;
      const me = world.mgr && world.mgr.club === c.id;
      out.push({ name: me ? world.mgr.name : c.mgr ? c.mgr.name : null, team: c.name, me, score: s + 0.02 * ((c.mgr && c.mgr.rep) || 40) + 0.05 * ((c.str || 60) - 60) });
    } else {
      const code = key.slice(2), me = !!(world.mgr && world.mgr.nt && world.mgr.nt.code === code);
      const ai = world.intl && world.intl.mgrs && world.intl.mgrs[code];
      out.push({ name: me ? world.mgr.name : ai ? ai.name : null, team: hooks.nationName ? hooks.nationName(code) : code, me, score: s });
    }
  }
  // A manager needs real silverware (a title in a strong league, or a big cup) to be in the running.
  return out.filter(x => x.name && x.score >= 2).sort((a, b) => b.score - a.score);
}

function shortlist(world, y) {
  const R = rec(world);
  const pl = worldRows(world, false).slice(0, 3), yg = worldRows(world, true).slice(0, 3), mg = worldManagers(world).slice(0, 3);
  const W = { y, short: { wpoy: pl.map(r => [playerName(r.p), r.c.name]), wypoy: yg.map(r => [playerName(r.p), r.c.name]), wmoy: mg.map(m => [m.name, m.team]) }, list: [], team: [] };
  R.world.push(W);
  if (R.world.length > 30) R.world.shift();
  const txt = k => W.short[k].map(([n, t]) => `${n} (${t})`).join(', ');
  news(world, `Shortlists for the ${y} world awards. ${AWARDS.wpoy}: ${txt('wpoy')}. ${AWARDS.wypoy}: ${txt('wypoy')}.${W.short.wmoy.length ? ` ${AWARDS.wmoy}: ${txt('wmoy')}.` : ''} The winners are named on 15 December.`);
  if (mg.some(m => m.me)) news(world, `You are on the shortlist for ${AWARDS.wmoy}.`);
}

function worldWinners(world, y) {
  const R = rec(world);
  let W = R.world.find(x => x.y === y);
  if (!W) { shortlist(world, y); W = R.world.find(x => x.y === y); }
  const pl = worldRows(world, false), yg = worldRows(world, true), mg = worldManagers(world);
  const lab = String(y);
  if (pl.length) { const p = pl[0].p; W.list.push(entry('wpoy', p, pl[0].c, `rated ${p.ovr}`)); giveAward(world, 'wpoy', p, lab); }
  if (yg.length) { const p = yg[0].p; W.list.push(entry('wypoy', p, yg[0].c, `rated ${p.ovr}, age ${p.age}`)); giveAward(world, 'wypoy', p, lab); }
  if (mg.length) { W.list.push({ a: 'wmoy', pid: null, name: mg[0].name, club: mg[0].team, v: '' }); if (mg[0].me) myAward(world, 'wmoy', lab, 60, 5); }
  W.team = teamOf(pl).map(r => { giveAward(world, 'wtoy', r.p, lab); return entry('wtoy', r.p, r.c, POSITIONS[r.p.pos].name); });
  news(world, `The ${y} world awards: ${W.list.map(e => `${AWARDS[e.a]}, ${e.name} (${e.club})`).join('; ')}.`);
  const ours = new Set(world.followed && world.clubs[world.followed] ? world.clubs[world.followed].squad : []);
  for (const e of W.team) if (ours.has(e.pid)) news(world, `${e.name} is in the ${AWARDS.wtoy} for ${y}.`);
  R.year = {};
}

// ---------- Weekly ----------
export function recordsWeek(world) {
  const R = rec(world), d = dt(world.date), y = d.getUTCFullYear(), mo = d.getUTCMonth();
  scanWinners(world);
  const ym = y * 12 + mo;
  if (R.ym === undefined) R.ym = ym;
  if (ym !== R.ym) { const p = R.ym; monthAwards(world, `${MONTHS[p % 12]} ${Math.floor(p / 12)}`); R.ym = ym; }
  if (mo === 10 && d.getUTCDate() >= 20 && R.wsY !== y) { R.wsY = y; shortlist(world, y); }
  if (mo === 11 && d.getUTCDate() >= 15 && R.wwY !== y) { R.wwY = y; worldWinners(world, y); }
  const r = myRec(world);
  if (r && world.mgr) r.repMax = Math.max(r.repMax || 0, Math.round(world.mgr.rep || 0));
}

// ---------- Players: a season's line, prestige, retirement ----------
export function closePlayerSeason(world, p) {
  if (p.prest) p.prest = Math.round(p.prest * 50) / 100;
  const st = p.st;
  if (!st || !st.apps) return;
  const c = world.clubs[p.club];
  p.hist = p.hist || [];
  p.hist.push([seasonLabel(world.season - 1), c ? c.name : 'Free agent', st.apps, st.g, st.a, Math.round(st.rs / st.apps * 100) / 100, st.cs || 0]);
  if (p.hist.length > 25) p.hist.shift();
}

const MAJOR = new Set(['wpoy', 'wypoy', 'pots1', 'wtoy']);
export function retired(world, p, club = null) {
  if (!p.aw || !p.aw.some(([k]) => MAJOR.has(k))) return;
  const c = world.clubs[p.club];
  rec(world).hof.push({ name: playerName(p), nat: p.nat, pos: p.pos, age: p.age, y: world.season, last: c ? c.name : club || '', apps: p.car.apps, g: p.car.g, a: p.car.a || 0, caps: p.caps || 0, aw: p.aw.slice() });
}

hooks.recRetired = retired;
hooks.recMatch = noteMatch;
hooks.recOurMatch = ourMatch;
hooks.recTook = tookClub;
hooks.recCrowd = crowd;
hooks.recFee = fee;
hooks.recSeason = mgrSeason;
hooks.recTrophy = trophy;
