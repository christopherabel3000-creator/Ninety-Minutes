// The dressing room: personalities, the captain and leaders, friendships, unhappy players,
// promises and transfer requests.
import { rand, chance } from './rng.js';
const rngChance = chance;
import { playerName, POSITIONS } from './players.js';
import { marketWage, yearsLeft } from './money.js';
import { abOf, grow } from './ability.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Personality ----------
// Six traits from 1 to 20, fixed for life and worked out from the player's id, so they cost nothing in a save.
// pro: professionalism, amb: ambition, loy: loyalty, vol: temper, lea: leadership, pre: handling big games.
const KEYS = ['pro', 'amb', 'loy', 'vol', 'lea', 'pre'];
function hash(id, k) {
  let h = (Math.imul(id + 1, 2654435761) ^ Math.imul(k + 7, 40503)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const cache = new Map();
export function personality(p) {
  let t = cache.get(p.id);
  if (!t) {
    t = {};
    KEYS.forEach((k, i) => { t[k] = clamp(Math.round(1 + (hash(p.id, i * 2) + hash(p.id, i * 2 + 1)) / 2 * 19.99 - 0.5), 1, 20); });
    if (cache.size > 60000) cache.clear();
    cache.set(p.id, t);
  }
  return t;
}

// Leadership grows with age and international experience.
export function leadership(p) {
  return clamp(personality(p).lea + Math.min(4, Math.max(0, p.age - 23) * 0.4) + Math.min(3, (p.caps || 0) / 20), 1, 24);
}

export function traitWords(p) {
  const t = personality(p), L = leadership(p), w = [];
  if (t.pro >= 16) w.push('model professional'); else if (t.pro >= 13) w.push('professional'); else if (t.pro <= 5) w.push('unprofessional');
  if (t.amb >= 16) w.push('driven'); else if (t.amb >= 13) w.push('ambitious'); else if (t.amb <= 5) w.push('content');
  if (t.loy >= 16) w.push('very loyal'); else if (t.loy >= 13) w.push('loyal'); else if (t.loy <= 5) w.push('money-minded');
  if (t.vol >= 16) w.push('hot-headed'); else if (t.vol >= 13) w.push('fiery'); else if (t.vol <= 5) w.push('calm');
  if (L >= 19) w.push('born leader'); else if (L >= 16) w.push('leader');
  if (t.pre >= 16) w.push('big-game player'); else if (t.pre <= 5) w.push('nervous in big games');
  return w.length ? w : ['easy-going'];
}
export function personalityText(p) {
  const w = traitWords(p).join(', ');
  return w.charAt(0).toUpperCase() + w.slice(1);
}

// Effects used elsewhere.
export function proFactor(p) { return 0.88 + 0.24 * personality(p).pro / 20; } // training gains
export function cardFactor(p) { return 0.7 + 0.6 * personality(p).vol / 20; } // bookings and sendings-off
export function bigGameFactor(p) { return 0.985 + 0.03 * personality(p).pre / 20; } // knockout matches
export function moraleSwing(p) { return 0.8 + 0.4 * personality(p).vol / 20; } // how much results move him

// ---------- Captain and leaders ----------

function senior(world, club) {
  const ps = club.squad.map(id => world.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
  return ps.slice(0, 16);
}
function autoCaptain(world, club, skip) {
  let best = null, bs = -1;
  for (const p of senior(world, club)) {
    if (p.id === skip || p.loan) continue;
    const s = leadership(p) * 2 + p.ovr * 0.3 + (p.age >= 24 ? 2 : 0);
    if (s > bs) { bs = s; best = p; }
  }
  return best ? best.id : null;
}
export function captainOf(world, club) {
  if (!club || !club.squad) return null;
  if (club.capt && club.squad.includes(club.capt)) return club.capt;
  return autoCaptain(world, club);
}
export function viceOf(world, club) {
  const c = captainOf(world, club);
  if (club.vice && club.vice !== c && club.squad.includes(club.vice)) return club.vice;
  return autoCaptain(world, club, c);
}
export function leadersOf(world, club) {
  const c = captainOf(world, club);
  return senior(world, club).filter(p => p.id !== c && leadership(p) >= 16).sort((a, b) => leadership(b) - leadership(a)).slice(0, 4).map(p => p.id);
}

export function setCaptain(world, club, pid, vice = false) {
  const old = vice ? viceOf(world, club) : captainOf(world, club);
  if (vice) club.vice = pid; else { club.capt = pid; if (club.vice === pid) club.vice = null; }
  const np = world.players[pid], op = world.players[old];
  if (np && old !== pid) np.mor = Math.min(100, np.mor + (vice ? 3 : 6));
  // A leader stripped of the armband takes it badly.
  if (op && old !== pid && leadership(op) >= 13) op.mor = Math.max(5, op.mor - (vice ? 4 : 8));
}

// ---------- Friendships ----------
// Worked out on the spot: countrymen of a similar age who play in the same part of the pitch, or who arrived together.
export function friendsOf(world, club, p) {
  const out = [];
  for (const id of club.squad) {
    if (id === p.id) continue;
    const q = world.players[id];
    if (!q) continue;
    let s = 0;
    if (q.nat === p.nat) s += 3; else if (q.nat2 === p.nat || q.nat === p.nat2) s += 2;
    if (Math.abs(q.age - p.age) <= 3) s += 1;
    if (POSITIONS[q.pos].group === POSITIONS[p.pos].group) s += 1;
    if (p.jn && q.jn === p.jn) s += 1;
    if (s >= 4) out.push([s + hash(p.id + q.id, 99), id]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
}

// Groups of friends, for the dressing room page: each player once, in his biggest circle.
export function friendGroups(world, club) {
  const seen = new Set(), groups = [];
  const ps = club.squad.map(id => world.players[id]).filter(Boolean).sort((a, b) => leadership(b) - leadership(a));
  for (const p of ps) {
    if (seen.has(p.id)) continue;
    const g = [p.id, ...friendsOf(world, club, p).filter(id => !seen.has(id))];
    if (g.length < 3) continue;
    g.forEach(id => seen.add(id));
    groups.push(g);
  }
  return groups;
}

// ---------- Playing time ----------

export const EXPECTED = { key: 0.8, first: 0.6, rot: 0.35, back: 0.15, youth: 0.1 };
function expected(p) { return EXPECTED[p.con ? p.con.status : 'rot'] ?? 0.35; }

// After each of our matches: a smoothed share of the minutes for everyone who could have played.
export function notePlayingTime(world, club, lines, extra) {
  const mins = new Map(lines.map(l => [l.id, l.min]));
  const full = extra ? 120 : 90;
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p || p.inj || (p.ban > 0 && !mins.has(id)) || p.intl) continue;
    const share = Math.min(1, (mins.get(id) || 0) / full);
    if (p.pt === undefined) p.pt = expected(p);
    p.pt = Math.round((p.pt * 0.85 + share * 0.15) * 1000) / 1000;
    p.ptN = (p.ptN || 0) + 1;
  }
}

// ---------- Happiness ----------

export const WHY = {
  time: 'wants more first-team football',
  contract: 'wants a better contract',
  move: 'wants a move to a bigger club',
  offer: 'is upset that you turned down an offer for him',
  promise: 'feels let down by a broken promise',
};
export const LEVEL = ['', 'a little unhappy', 'unhappy', 'very unhappy'];

function trust(p) { return p.trust ?? 60; }

function reasonNow(world, club, p) {
  const t = personality(p);
  if (p.unh && p.unh.why === 'promise' && world.date - p.unh.since < 120) return 'promise';
  if (p.bigInt && world.date - p.bigInt.d < 90) return 'offer';
  if (!p.loan && t.amb >= 14 && t.loy < 15 && p.age >= 21 && p.age <= 31 && p.ovr >= (club.str || 50) + 9) return 'move';
  if (p.con && !p.loan && p.age >= 20 && p.age <= 32 && yearsLeft(world, p) >= 1 && marketWage(p) > p.con.wage * (t.amb >= 13 ? 1.4 : 1.7)) return 'contract';
  if ((p.ptN || 0) >= 8 && p.age >= 18 && p.pt !== undefined) {
    const st = p.con ? p.con.status : 'rot';
    if (['key', 'first', 'rot'].includes(st) && p.pt < expected(p) - 0.25) return 'time';
    if (t.amb >= 14 && p.age >= 20 && p.age <= 30 && p.pt < 0.05 && p.ptN >= 10) return 'time';
  }
  return null;
}

function news(world, text) { world.news.unshift({ d: world.date, text }); }

function setUnhappy(world, club, p, why, lvl) {
  p.unh = { why, since: world.date, lvl, ask: true, c: club.id };
  p.mor = Math.max(5, p.mor - 5);
  news(world, `${playerName(p)} would like a word with you: he ${WHY[why]}.`);
}

function clearUnhappy(world, p, quiet) {
  const had = p.unh;
  p.unh = null; p.bigInt = null;
  if (p.req) { p.req = null; if (!quiet) news(world, `${playerName(p)} has withdrawn his transfer request.`); }
  else if (had && !quiet) news(world, `${playerName(p)} is happy again.`);
}

function transferRequest(world, p) {
  if (p.req) return;
  p.req = world.date;
  news(world, `${playerName(p)} has handed in a transfer request.`);
}

function keepPromise(world, p) {
  p.prm = null;
  p.trust = clamp(trust(p) + 10, 0, 100);
  p.mor = Math.min(100, p.mor + 8);
  news(world, `${playerName(p)} is pleased that you kept your word.`);
  if (p.unh) { p.unh.lvl = Math.max(0, p.unh.lvl - 2); if (!p.unh.lvl) clearUnhappy(world, p, true); }
}

export function breakPromise(world, club, p, text) {
  p.prm = null;
  p.trust = clamp(trust(p) - 30, 0, 100);
  p.mor = Math.max(5, p.mor - 20);
  p.unh = { why: 'promise', since: world.date, lvl: 3, ask: true, c: club.id };
  news(world, `${playerName(p)} says you broke your promise${text ? `: ${text}` : ''}.`);
  // His friends feel it too, and the whole squad if he is a leader.
  for (const id of friendsOf(world, club, p)) { const q = world.players[id]; q.mor = Math.max(5, q.mor - 8); q.trust = clamp(trust(q) - 10, 0, 100); }
  if (leadership(p) >= 16 || captainOf(world, club) === p.id) for (const id of club.squad) { const q = world.players[id]; if (q !== p) q.mor = Math.max(5, q.mor - 4); }
  if (chance(0.5)) transferRequest(world, p);
}

function checkPromise(world, club, p) {
  const pr = p.prm;
  if (!pr) return;
  if (pr.k === 'time') {
    if (world.date >= pr.by) { if ((p.pt ?? 0) >= expected(p) - 0.12) keepPromise(world, p); else breakPromise(world, club, p, 'he was promised more games'); }
  } else if (pr.k === 'contract') {
    if (p.con && (p.con.wage >= pr.w * 1.05 || p.con.end > pr.e)) keepPromise(world, p);
    else if (world.date >= pr.by) breakPromise(world, club, p, 'he was promised a new contract');
  } else if (pr.k === 'sell') {
    if (world.date >= pr.by) { p.prm = null; if (p.unh) p.unh.ask = true; }
  }
}

// Once a week, for our club only.
export function dressingWeek(world) {
  const club = world.followed && world.clubs[world.followed];
  if (!club || club.nt) return;
  const ps = club.squad.map(id => world.players[id]).filter(Boolean);
  for (const p of ps) {
    if (p.unh && p.unh.c !== club.id) { p.unh = null; p.prm = null; p.req = null; }
    checkPromise(world, club, p);
    let why = reasonNow(world, club, p);
    const t = personality(p);
    // No games in the summer, so nothing new to complain about playing time.
    if (why === 'time' && world.phase === 'offseason') { if (!p.unh) continue; why = p.unh.why; if (!p.prm) { p.mor = Math.min(p.mor, [60, 52, 40, 28][p.unh.lvl]); continue; } }
    if (!p.unh) {
      if (!why || why === 'promise') continue;
      const mood = why === 'time' ? 0.6 + (t.vol + 20 - t.pro) / 50 : 0.6 + (t.vol + t.amb) / 50 - (why === 'move' ? t.loy / 50 : 0);
      if (chance(0.2 * mood)) setUnhappy(world, club, p, why, 1);
      continue;
    }
    const u = p.unh;
    if (why && why !== u.why && u.why !== 'promise') u.why = why;
    if (!why) {
      // The cause has gone: he settles down.
      if (chance(0.5)) { u.lvl--; if (u.lvl <= 0) clearUnhappy(world, p); }
    } else if (!p.prm && !(u.calm > world.date)) {
      if (u.lvl < 3 && chance(0.2 * (1.2 - t.pro / 40) * (0.8 + t.vol / 40))) { u.lvl++; u.ask = true; news(world, `${playerName(p)} is getting ${LEVEL[u.lvl]}: he ${WHY[u.why]}.`); }
      else if (u.lvl === 3 && chance(0.25 * (1.5 - t.loy / 20))) transferRequest(world, p);
    }
    if (p.unh) {
      p.mor = Math.min(p.mor, [60, 52, 40, 28][p.unh.lvl]);
      if (p.unh.lvl >= 2) for (const id of friendsOf(world, club, p)) { const q = world.players[id]; q.mor = Math.max(5, q.mor - 0.4); }
      if (p.unh.lvl >= 2 && (leadership(p) >= 16 || captainOf(world, club) === p.id)) for (const q of ps) if (q !== p) q.mor = Math.max(5, q.mor - 0.3);
    }
  }
}

// An offer we turned down (or let expire) for one of our players.
export function offerTurnedDown(world, o, ask) {
  const p = world.players[o.pid], mine = world.clubs[world.followed], buyer = world.clubs[o.from];
  if (!p || !mine || p.club !== mine.id || !buyer || o.type !== 'buy') return;
  if (p.prm && p.prm.k === 'sell' && o.fee >= ask * 0.75) return breakPromise(world, mine, p, `you turned down ${buyer.name}`);
  const bigger = (buyer.rep || 0) >= (mine.rep || 0) + 3 || (buyer.tier < mine.tier && !buyer.abroad && !mine.abroad);
  if (bigger && personality(p).amb >= 11 && !p.listed) {
    p.bigInt = { c: buyer.id, d: world.date };
    if (!p.unh) setUnhappy(world, mine, p, 'offer', personality(p).amb >= 15 ? 2 : 1);
  }
}

// A player leaving our club: his friends miss him, and the squad notices if he was the captain.
export function onDeparture(world, club, p) {
  if (!club || club.id !== world.followed) return;
  for (const id of friendsOf(world, club, p)) { const q = world.players[id]; if (q) q.mor = Math.max(5, q.mor - 4); }
  if (captainOf(world, club) === p.id) {
    for (const id of club.squad) { const q = world.players[id]; if (q && q !== p) q.mor = Math.max(5, q.mor - 3); }
    news(world, `The squad will miss their captain, ${playerName(p)}.`);
    club.capt = null;
  }
}
// A new season is a fresh start for playing time.
export function happinessNewSeason(world) {
  const club = world.followed && world.clubs[world.followed];
  if (!club) return;
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p || p.pt === undefined) continue;
    p.pt = Math.round((p.pt + expected(p)) / 2 * 1000) / 1000; p.ptN = Math.min(p.ptN || 0, 4);
    if (p.unh && p.unh.why === 'time' && !p.req) { p.unh.lvl--; if (p.unh.lvl <= 0) p.unh = null; }
  }
}
export function resetHappiness(p) { p.unh = null; p.prm = null; p.req = null; p.bigInt = null; p.pt = undefined; p.ptN = 0; }

// ---------- Talks ----------

export function canTalk(world, p) { return !!p.unh && !(p.unh.t && world.date - p.unh.t < 14); }

// The choices open to us in a talk with an unhappy player.
export function talkOptions(world, p) {
  const u = p.unh, o = [];
  if (!u) return o;
  if (p.req) { o.push(['accept', 'Accept his transfer request and put him on the transfer list']); o.push(['refuse', 'Turn down his transfer request']); }
  if (u.why === 'time') {
    o.push(['ptime', 'Promise him more games over the next six weeks']);
    o.push(['earn', 'Tell him he has to earn his place']);
    if (p.age <= 25 && !p.loan) o.push(['loan', 'Offer to send him out on loan']);
  } else if (u.why === 'contract') {
    o.push(['pcontract', 'Promise him a new contract within four weeks']);
    o.push(['renew', 'Open contract talks now']);
    o.push(['stands', 'Tell him his contract stands']);
  } else if (u.why === 'move' || u.why === 'offer') {
    o.push(['psell', 'Promise to let him go if a suitable offer comes in']);
    o.push(['notforsale', 'Tell him he is not for sale']);
  } else if (u.why === 'promise') {
    o.push(['sorry', 'Apologise and promise to put it right']);
    o.push(['firm', 'Tell him to get on with his job']);
  }
  if (!p.listed && !p.loan && !p.req) o.push(['list', 'Put him on the transfer list']);
  return o;
}

// Plays out one answer. Returns the sentence to show and read out.
export function talkAnswer(world, club, p, key) {
  const u = p.unh, t = personality(p), n = p.l;
  if (!u) return `${n} has nothing more to say.`;
  u.t = world.date; u.ask = false;
  // Man management: a good man-manager talks players round more often (up to 0.15 either way on every chance).
  const mmB = club ? (abOf(world, club, 'man') - 50) / 333 : 0;
  grow(world, 'man', 0.25);
  const chance = pr => rngChance(Math.max(0.02, Math.min(0.98, pr + mmB)));
  const believes = () => chance(0.1 + 0.9 * trust(p) / 100);
  const lower = () => { u.lvl = Math.max(1, u.lvl - 1); };
  const worse = (m) => { u.lvl = Math.min(3, u.lvl + 1); p.mor = Math.max(5, p.mor - m); if (u.lvl === 3 && chance(0.3 * (1.5 - t.loy / 20))) transferRequest(world, p); };
  switch (key) {
    case 'ptime':
      if (!believes()) { p.mor = Math.max(5, p.mor - 2); return `${n} does not believe you. He has heard promises before.`; }
      p.prm = { k: 'time', by: world.date + 42, made: world.date }; lower(); p.mor = Math.min(100, p.mor + 6);
      return `${n} accepts your promise. He expects to play much more over the next six weeks.`;
    case 'earn':
      if (chance(0.25 + 0.5 * t.pro / 20 - 0.2 * t.vol / 20)) { u.calm = world.date + 28; p.mor = Math.min(100, p.mor + 2); return `${n} accepts it and says he will work harder in training.`; }
      worse(8); return `${n} storms out. He thinks he deserves better.`;
    case 'loan':
      p.loanListed = true; lower(); p.mor = Math.min(100, p.mor + 4);
      return `${n} is happy to go out on loan to get games. He is now available for loan.`;
    case 'pcontract':
      if (!believes()) { p.mor = Math.max(5, p.mor - 2); return `${n} does not believe you. He wants to see an offer.`; }
      p.prm = { k: 'contract', by: world.date + 28, w: p.con.wage, e: p.con.end, made: world.date }; lower(); p.mor = Math.min(100, p.mor + 5);
      return `${n} accepts your promise of a new contract within four weeks.`;
    case 'renew':
      return `${n} is ready to talk about a new contract.`;
    case 'stands':
      if (chance(0.2 + 0.5 * t.loy / 20 + 0.2 * t.pro / 20)) { u.calm = world.date + 56; lower(); return `${n} accepts it, for now.`; }
      worse(8); return `${n} is not happy with that answer.`;
    case 'psell':
      p.prm = { k: 'sell', by: world.date + 150, made: world.date }; lower(); p.mor = Math.min(100, p.mor + 5);
      return `${n} thanks you. He expects you to let him go if a suitable offer arrives in the next five months.`;
    case 'notforsale':
      if (chance(0.15 + 0.6 * t.loy / 20)) { u.calm = world.date + 56; lower(); return `${n} accepts that he is staying, for now.`; }
      worse(10); return `${n} is furious. He wants to leave.`;
    case 'sorry':
      if (chance(0.2 + 0.6 * trust(p) / 100 + 0.2 * t.pro / 20)) { lower(); p.trust = clamp(trust(p) + 5, 0, 100); return `${n} accepts your apology, but he will be watching.`; }
      p.mor = Math.max(5, p.mor - 4); return `${n} will not accept your apology.`;
    case 'firm':
      if (chance(0.1 + 0.4 * t.pro / 20)) { u.calm = world.date + 28; return `${n} says nothing more and gets on with it.`; }
      worse(8); return `${n} is even angrier now.`;
    case 'list':
      p.listed = true; lower(); p.mor = Math.min(100, p.mor + (u.why === 'move' || u.why === 'offer' ? 6 : 2));
      return `${n} is on the transfer list. He is relieved.`;
    case 'accept':
      p.listed = true; u.lvl = Math.min(u.lvl, 2); p.mor = Math.min(100, p.mor + 5);
      return `You accept ${n}'s transfer request. He is on the transfer list.`;
    case 'refuse':
      if (chance(0.1 + 0.4 * t.loy / 20 + 0.2 * t.pro / 20)) { p.req = null; u.calm = world.date + 42; return `${n} withdraws his transfer request.`; }
      p.mor = Math.max(5, p.mor - 10); return `${n} is angry. His transfer request stands.`;
  }
  return '';
}

// ---------- The dressing room as a whole ----------

export function harmony(world, club) {
  const ps = senior(world, club);
  if (!ps.length) return 55;
  const capt = captainOf(world, club);
  let s = 0, w = 0;
  for (const p of ps) { const k = 1 + leadership(p) / 20 + (p.id === capt ? 1 : 0); s += (p.mor ?? 60) * k; w += k; }
  let h = s / w;
  for (const id of club.squad) {
    const p = world.players[id];
    if (!p || !p.unh || p.unh.c !== club.id) continue;
    if (p.unh.lvl >= 2) h -= 2.5 + (leadership(p) >= 16 ? 2 : 0) + (p.id === capt ? 3 : 0);
    if (p.req) h -= 2;
  }
  if (club.mgr) h += (abOf(world, club, 'disc') - 50) / 12; // a disciplined manager keeps the room steady
  return clamp(Math.round(h), 0, 100);
}
export function harmonyWord(h) { return h >= 75 ? 'excellent' : h >= 62 ? 'good' : h >= 48 ? 'settled' : h >= 34 ? 'unsettled' : 'in turmoil'; }
// A small team-wide effect on the pitch, for our club.
export function harmonyFactor(world, club) { return 1 + (harmony(world, club) - 55) / 2500; }
export function captainFactor(world, pid) { const p = world.players[pid]; return p ? 1 + (leadership(p) - 12) / 1500 : 1; }

export function unhappyPlayers(world, club) {
  return club.squad.map(id => world.players[id]).filter(p => p && p.unh && p.unh.c === club.id);
}
export function happinessText(world, p) {
  if (!p.unh) return 'Happy at the club.';
  let s = `${LEVEL[p.unh.lvl].charAt(0).toUpperCase() + LEVEL[p.unh.lvl].slice(1)}: he ${WHY[p.unh.why]}.`;
  if (p.req) s += ' He has asked for a transfer.';
  return s;
}
export function promiseText(world, p) {
  const pr = p.prm;
  if (!pr) return '';
  const days = Math.max(0, pr.by - world.date), wk = Math.max(1, Math.round(days / 7));
  if (pr.k === 'time') return `You promised him more games: ${wk} ${wk === 1 ? 'week' : 'weeks'} left to keep it.`;
  if (pr.k === 'contract') return `You promised him a new contract: ${wk} ${wk === 1 ? 'week' : 'weeks'} left to offer it.`;
  if (pr.k === 'sell') return `You promised to let him go if a suitable offer comes in (for ${wk} more ${wk === 1 ? 'week' : 'weeks'}).`;
  return '';
}

export { rand };

// ---------- Team talks ----------
// Before kick-off and at half-time. The effect lasts until the next talk: up to about 1.6% either way on the
// whole side, depending on the score, the occasion and the players' personalities. Nothing is certain.
export const TALKS = {
  none: 'No team talk',
  calm: 'Keep calm and stick to the plan',
  encourage: 'Encourage them: you can do this',
  demand: 'Demand more from them',
  praise: 'Praise them',
};

function squadMind(world, pids) {
  const ts = pids.map(id => world.players[id]).filter(Boolean).map(personality);
  const n = Math.max(1, ts.length), avg = k => ts.reduce((s, t) => s + t[k], 0) / n;
  return { pro: avg('pro'), vol: avg('vol'), pre: avg('pre'), lea: Math.max(0, ...ts.map(t => t.lea)) };
}

// when: 0 before kick-off, 1 at a break. diff: our goals minus theirs. fav: before kick-off, 1 if we are clear
// favourites, -1 if clear underdogs. big: a knockout tie. h: harmony out of 100.
// Each talk suits some moments and backfires in others; none is right every time.
export function teamTalk(world, pids, kind, { when = 0, diff = 0, fav = 0, big = false, h = 55, mot = 50 } = {}) {
  if (!kind || kind === 'none') return { f: 1, text: '' };
  const mind = squadMind(world, pids);
  const pro = (mind.pro - 10) / 10; // -1 to 1
  let e = 0;
  if (!when) {
    if (kind === 'calm') e = 0.002 + (big ? 0.005 : 0) + (mind.pre < 10 ? 0.003 : 0) - (fav > 0 ? 0.002 : 0);
    if (kind === 'encourage') e = fav < 0 ? 0.006 : fav > 0 ? -0.001 : 0.003;
    if (kind === 'demand') e = fav > 0 ? 0.004 + 0.003 * pro : fav < 0 ? -0.004 : 0.001 * pro;
    if (kind === 'praise') e = h >= 62 ? 0.003 : h < 45 ? -0.004 : 0;
  } else {
    if (kind === 'calm') e = diff > 0 ? 0.006 : diff === 0 ? 0.002 : -0.003;
    if (kind === 'encourage') e = diff < 0 ? 0.005 : diff === 0 ? 0.004 : 0.001;
    if (kind === 'demand') e = diff < 0 ? 0.003 + 0.004 * pro + (mind.lea >= 16 ? 0.003 : 0) : diff === 0 ? 0.001 + 0.003 * pro : -0.006;
    if (kind === 'praise') e = diff > 0 ? 0.007 : diff === 0 ? -0.001 : -0.008;
    if (big && kind === 'calm') e += 0.003;
  }
  if (h < 40 && kind !== 'encourage') e -= 0.004; // an unhappy squad does not want to hear it
  // How the room takes it is never certain, and hot-headed players react more either way.
  e = e * (0.8 + 0.4 * mind.vol / 20) + (rand() - 0.5) * 0.008;
  // Motivation: a good motivator's words land harder, and his misjudgements cost less.
  e = e > 0 ? e * (0.6 + 0.8 * mot / 100) : e * (1.4 - 0.8 * mot / 100);
  grow(world, 'mot', 0.05);
  e = clamp(e, -0.016, 0.016);
  const text = e >= 0.006 ? 'The players respond well.' : e >= 0.0015 ? 'The players take it on board.' : e > -0.003 ? 'The message has little effect.' : 'The message falls flat.';
  return { f: 1 + e, text };
}

// ---------- Squad meetings ----------
// Once every four weeks, from the Dressing room page.
export const MEETINGS = {
  standards: 'Raise standards: everyone has to do more',
  backing: 'Back the players: I believe in this squad',
  clear: 'Clear the air: anyone with a problem can say so',
};
export const MEETING_GAP = 28;
export function canMeet(world, club) { return !(club.meet && world.date - club.meet < MEETING_GAP); }

export function squadMeeting(world, club, kind) {
  if (!canMeet(world, club)) return `The next squad meeting can be held in ${MEETING_GAP - (world.date - club.meet)} days.`;
  club.meet = world.date;
  const ps = club.squad.map(id => world.players[id]).filter(Boolean);
  const h = harmony(world, club);
  const capt = world.players[captainOf(world, club)];
  const captPro = capt ? personality(capt).pro : 10;
  const form = ps.reduce((s, p) => s + (p.mor ?? 60), 0) / Math.max(1, ps.length);
  const unhappy = ps.filter(p => p.unh && p.unh.c === club.id);
  const move = (p, v) => { p.mor = clamp((p.mor ?? 60) + v * moraleSwing(p), 5, 100); };
  let text;
  if (kind === 'standards') {
    // Works when things are slipping and the senior players back it; the less professional resent it.
    const good = form < 58 && (captPro >= 12 || leadersOf(world, club).length >= 2);
    for (const p of ps) { const t = personality(p); move(p, good ? (t.pro >= 10 ? 5 : 1) : (t.pro >= 13 ? 2 : -3)); }
    text = good ? 'The senior players back you, and the squad sets about raising its standards.' : form >= 58 ? 'The players think they are doing well already; some resent being told otherwise.' : 'The message does not get through to everyone.';
  } else if (kind === 'backing') {
    const good = h >= 40;
    for (const p of ps) move(p, good ? 4 : 1);
    text = good ? 'The players appreciate your faith in them.' : 'The players hear you, but the mood is too low for words alone.';
  } else {
    if (!unhappy.length) { for (const p of ps) move(p, -1); text = 'Nobody has anything to raise, and the meeting feels like a waste of time.'; }
    else {
      let eased = 0;
      for (const p of unhappy) if (chance((trust(p) / 100) * (p.prm ? 0.4 : 0.7))) { p.unh.lvl = Math.max(0, p.unh.lvl - 1); p.unh.calm = world.date + 21; eased++; if (!p.unh.lvl) clearUnhappy(world, p); }
      for (const p of ps) if (!p.unh) move(p, 2);
      text = eased ? `Problems are aired. ${eased === 1 ? 'One unhappy player feels' : `${eased} unhappy players feel`} better for it.` : 'Problems are aired, but nothing is settled.';
    }
  }
  news(world, `Squad meeting: ${text}`);
  return text;
}

// ---------- Unhappiness at computer-run clubs ----------
// A lighter weekly version: a player much better than his club, or a regular left out of their plans, may become
// unsettled and later hand in a transfer request. His club may then list him, and his price drops (see transfers).
export function aiDressingWeek(world) {
  for (const club of Object.values(world.clubs)) {
    if (club.id === world.followed || !club.fin || club.nt || club.ntTemp || club.guest) continue;
    const ps = club.squad.map(id => world.players[id]).filter(p => p && !p.loan);
    if (!ps.length) continue;
    const rank = new Map(ps.slice().sort((a, b) => b.ovr - a.ovr).map((p, i) => [p.id, i]));
    let open = ps.filter(p => p.unh).length;
    for (const p of ps) {
      if (p.unh) {
        if (p.unh.c !== club.id) { resetHappiness(p); continue; }
        // Settled again after a while, or his request goes in.
        if (world.date - p.unh.since > 200 && chance(0.1)) { resetHappiness(p); open--; continue; }
        if (!p.req && world.date - p.unh.since > 28 && chance(0.06 * (1.5 - personality(p).loy / 20))) { p.req = world.date; if (chance(0.5)) p.listed = true; }
        continue;
      }
      if (open >= 2 || p.age < 20 || p.age > 31) continue;
      const t = personality(p);
      const tooGood = t.amb >= 14 && t.loy < 14 && p.ovr >= (club.str || 50) + 10;
      const leftOut = p.con && (p.con.status === 'key' || p.con.status === 'first') && rank.get(p.id) > 15;
      if ((tooGood || leftOut) && chance(0.025 * (0.6 + (t.vol + t.amb) / 40))) {
        p.unh = { why: tooGood ? 'move' : 'time', since: world.date, lvl: 2, c: club.id, ai: true };
        open++;
      }
    }
  }
}

// A line for another club's player.
export function aiUnrestText(p) {
  if (!p.unh || !p.unh.ai) return '';
  return p.req ? `He has handed in a transfer request: he ${WHY[p.unh.why]}.` : `Reported to be unsettled: he ${WHY[p.unh.why]}.`;
}
