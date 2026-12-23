// Every player in the world. Clubs in full detail keep their players in world.players; every other club in a
// modelled division has a real squad here, in a compact store (world.wp): name, nation, position, age, skills,
// contract, season and career totals. The same player moves between the two when a club is brought into full detail
// or goes back to results level, so nobody is ever made twice. A club's playing strength is its real best eleven.
//
// The store is a set of typed arrays, one entry a player ("slot"): small, and quick for the browser to save.
import { CFG } from './lite.js';
import { COUNTRY } from './world.js';
import { ATTR_ORDER, GK_ATTRS, POSITIONS, POS_ORDER, makePlayer, newStats, roleScore, retires, yearlyTrend, squadTemplate, squadKey, playerName } from './players.js';
import { playerValue, marketWage, roundFee, money, STATUS_ORDER, statusForRank } from './money.js';
import { leagueIncome } from './club.js';
import { counts, homeNat, homeNats } from './foreign.js';
import { RULES } from './data/rules.js';
import { initTraining } from './homegrown.js';
import { assignDual } from './dual.js';
import { NATION } from './data/nations.js';
import { namesFor, langGroup } from './data/names2.js';
import { rand, normal, chance, pick, randInt, shuffle } from './rng.js';
import { hooks } from './hooks.js';

const FEET = 'RLB';
// Tables from other modules, worked out on first use (the modules import each other).
let NA = 0, POSI, KEY_OF, GRP_OF, FIN, VIS, CRO, PAS;
function boot() {
  if (NA) return;
  NA = ATTR_ORDER.length;
  POSI = Object.fromEntries(POS_ORDER.map((k, i) => [k, i]));
  KEY_OF = POS_ORDER.map(k => KEYS.indexOf(squadKey(k)));
  GRP_OF = POS_ORDER.map(k => ({ GK: 0, DF: 1, MF: 2, FW: 3 }[POSITIONS[k].group]));
  [FIN, VIS, CRO, PAS] = ['fin', 'vis', 'cro', 'pas'].map(k => ATTR_ORDER.indexOf(k));
}
const U8 = ['pos', 'pos2', 'foot', 'age', 'ovr', 'pot', 'st', 'ap', 'g', 'as', 'cs'];
const U16 = ['f', 'l', 'nat', 'nat2', 'end', 'cap', 'cg', 'ca', 'rs'];
const I32 = ['id', 'club', 'wage'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KEYS = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
const MIN_SQUAD = 20, MAX_SQUAD = 28;

// ---------- The store ----------

function alloc(cap, old = null) {
  boot();
  const s = { v: 1, n: 0, room: cap, names: [''], at: new Uint8Array(cap * NA), x: {}, lv: {}, eco: {}, big: [] };
  for (const k of U8) s[k] = new Uint8Array(cap);
  for (const k of U16) s[k] = new Uint16Array(cap);
  for (const k of I32) s[k] = new Int32Array(cap);
  if (old) {
    s.at.set(old.at);
    for (const k of [...U8, ...U16, ...I32]) s[k].set(old[k]);
    Object.assign(s, { n: old.n, names: old.names, x: old.x, lv: old.lv, eco: old.eco, big: old.big });
  }
  return s;
}
// Lookups worked out from the store when a game is loaded (never saved).
const cache = new WeakMap();
function rt(world) {
  const s = world.wp;
  let r = cache.get(s);
  if (r) return r;
  boot();
  r = { by: new Map(), slot: new Map(), free: [], names: new Map(), lc: new Map(), xi: new Map() };
  s.names.forEach((n, i) => r.names.set(n, i));
  for (let i = s.n - 1; i >= 0; i--) if (!s.id[i]) r.free.push(i);
  for (let i = 0; i < s.n; i++) {
    if (!s.id[i]) continue;
    r.slot.set(s.id[i], i);
    if (s.club[i]) { let a = r.by.get(s.club[i]); if (!a) r.by.set(s.club[i], a = []); a.push(i); }
  }
  for (const [code, L] of Object.entries(world.lite.c)) for (const lc of Object.values(L.clubs)) r.lc.set(lc.id, { code, lc });
  cache.set(s, r);
  return r;
}
// Lists stay in slot order, so a game that has been saved and loaded carries on exactly as one that has not.
function insert(a, i, down = false) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (down ? a[m] > i : a[m] < i) lo = m + 1; else hi = m; }
  a.splice(lo, 0, i);
}
function nameId(world, n) {
  const r = rt(world), s = world.wp;
  let i = r.names.get(n);
  if (i === undefined) { i = s.names.length; if (i > 65000) return 1; s.names.push(n); r.names.set(n, i); }
  return i;
}
export const tracked = world => !!world.wp;
export const isTracked = (world, id) => !!world.wp && rt(world).slot.has(id);
export const squadSlots = (world, cid) => (world.wp && rt(world).by.get(cid)) || [];
export const clubInfo = (world, cid) => rt(world).lc.get(cid) || null;
export const trackedCount = world => (world.wp ? rt(world).slot.size : 0);

// Things worth keeping about a player who has been in full detail.
const EXTRA = ['hist', 'aw', 'prest', 'caps', 'igoals', 'ycaps', 'ygoals', 'tied', 'ccaps', 'ccapAge', 'ccapLast', 'finCap', 'switched', 'hgC2', 'hgK', 'res', 'inC', 'nick', 'nodesc', 'ex'];

function put(world, p, cid) {
  let s = world.wp;
  const r = rt(world);
  let i = r.free.pop();
  if (i === undefined) {
    if (s.n >= s.room) {
      const big = alloc(Math.ceil(s.room * 1.15) + 500, s);
      cache.set(big, r); world.wp = s = big;
    }
    i = s.n++;
  }
  s.id[i] = p.id; s.club[i] = cid;
  s.f[i] = nameId(world, p.f); s.l[i] = nameId(world, p.l); s.nat[i] = nameId(world, p.nat); s.nat2[i] = p.nat2 ? nameId(world, p.nat2) : 0;
  s.pos[i] = POSI[p.pos]; s.pos2[i] = p.pos2 ? POSI[p.pos2] + 1 : 0; s.foot[i] = Math.max(0, FEET.indexOf(p.foot));
  s.age[i] = p.age; s.ovr[i] = p.ovr; s.pot[i] = clamp(Math.round(p.pot), p.ovr, 99);
  for (let k = 0; k < NA; k++) s.at[i * NA + k] = clamp(Math.round((p.a[ATTR_ORDER[k]] || 1) * 2), 2, 198);
  const c = p.con || { wage: 0, end: world.season, status: 'back' };
  s.wage[i] = Math.round(c.wage); s.end[i] = c.end; s.st[i] = Math.max(0, STATUS_ORDER.indexOf(c.status));
  const st = p.st || newStats();
  s.ap[i] = Math.min(255, st.apps); s.g[i] = Math.min(255, st.g); s.as[i] = Math.min(255, st.a); s.cs[i] = Math.min(255, st.cs || 0); s.rs[i] = Math.min(65535, Math.round(st.rs * 10));
  s.cap[i] = (p.car && p.car.apps) || 0; s.cg[i] = (p.car && p.car.g) || 0; s.ca[i] = (p.car && p.car.a) || 0;
  const x = {};
  for (const k of EXTRA) { const v = p[k]; if (v !== undefined && v !== null && v !== 0 && v !== false && !(Array.isArray(v) && !v.length)) x[k] = v; }
  if (p.extra && p.extra.length) x.extra = p.extra;
  if (Object.keys(x).length) s.x[p.id] = x; else delete s.x[p.id];
  r.slot.set(p.id, i);
  if (cid) { let a = r.by.get(cid); if (!a) r.by.set(cid, a = []); insert(a, i); r.xi.delete(cid); }
  return i;
}
function detach(world, i) {
  const s = world.wp, r = rt(world), a = r.by.get(s.club[i]);
  if (a) { const k = a.indexOf(i); if (k >= 0) a.splice(k, 1); r.xi.delete(s.club[i]); }
}
function drop(world, i) {
  const s = world.wp, r = rt(world);
  detach(world, i);
  r.slot.delete(s.id[i]); delete s.x[s.id[i]];
  s.id[i] = 0; s.club[i] = 0; insert(r.free, i, true);
}
function move(world, i, cid) {
  const s = world.wp, r = rt(world);
  detach(world, i);
  s.club[i] = cid;
  if (cid) { let a = r.by.get(cid); if (!a) r.by.set(cid, a = []); insert(a, i); r.xi.delete(cid); }
}

// A full player from a slot (a copy: the slot is left as it is).
export function read(world, i) {
  const s = world.wp, a = {}, nm = s.names;
  for (let k = 0; k < NA; k++) a[ATTR_ORDER[k]] = s.at[i * NA + k] / 2;
  const id = s.id[i], x = s.x[id] || {}, st = newStats();
  st.apps = s.ap[i]; st.g = s.g[i]; st.a = s.as[i]; st.cs = s.cs[i]; st.rs = s.rs[i] / 10; st.min = s.ap[i] * 78; st.xg = s.g[i]; st.xa = s.as[i];
  const p = {
    id, f: nm[s.f[i]], l: nm[s.l[i]], nat: nm[s.nat[i]], pos: POS_ORDER[s.pos[i]], pos2: s.pos2[i] ? POS_ORDER[s.pos2[i] - 1] : null, foot: FEET[s.foot[i]],
    age: s.age[i], a, ovr: s.ovr[i], pot: s.pot[i], club: s.club[i], cond: 100, sharp: 70, mor: 60, inj: null, ban: 0, yel: 0,
    prone: 0.7 + ((id * 7919) % 61) / 100, extra: [], st, car: { apps: s.cap[i], g: s.cg[i], a: s.ca[i] }, train: '', learn: null,
    nat2: s.nat2[i] ? nm[s.nat2[i]] : null, ...x,
  };
  p.con = s.club[i] ? { wage: s.wage[i], end: s.end[i], status: STATUS_ORDER[s.st[i]] } : null;
  const info = s.club[i] && clubInfo(world, s.club[i]);
  if (info) initTraining(world, p, { id: s.club[i], abroad: info.code });
  return p;
}
export function readPlayer(world, id) { const i = world.wp && rt(world).slot.get(id); return i === undefined || i === false || i === null ? null : read(world, i); }

// ---------- Between full detail and here ----------

// A club comes into full detail: its players leave the store and are returned.
export function takeSquad(world, cid) {
  if (!world.wp) return null;
  const a = squadSlots(world, cid).slice();
  if (a.length < 11) { for (const i of a) drop(world, i); return null; }
  return a.map(i => { const p = read(world, i); drop(world, i); world.players[p.id] = p; return p; });
}
// A club goes back to results level: its players go into the store (they leave world.players).
export function keepSquad(world, c, lc) {
  if (!world.wp || !lc) return false;
  const info = clubInfo(world, lc.id), here = info && lc.t < CFG[info.code].tiers.length;
  for (const id of c.squad) {
    const p = world.players[id];
    if (!p || p.guest || isTracked(world, id)) continue;
    const i = put(world, p, here ? lc.id : 0);
    if (!here) world.wp.end[i] = world.season;
  }
  if (c.fin) { lc.bal = Math.round(c.fin.bal); lc.rep = Math.round(c.rep * 100) / 100; if (c.own) lc.own = c.own; else delete lc.own; }
  lc.size = c.size; if (c.s0 !== undefined) lc.s0 = c.s0;
  if (here) { setMoney(world, info.code, lc); refresh(world, info.code, lc); }
  return true;
}

// A visiting club's real players for a match against us: copies, whose games and goals are written back afterwards.
export function guestSquad(world, cid) {
  const a = squadSlots(world, cid);
  return a.length >= 14 ? a.map(i => read(world, i)) : null;
}
export function guestBack(world, ps) {
  const s = world.wp, r = rt(world);
  if (!ps.length || !ps.every(p => r.slot.has(p.id))) return false;
  for (const p of ps) {
    const i = r.slot.get(p.id);
    s.ap[i] = Math.min(255, p.st.apps); s.g[i] = Math.min(255, p.st.g); s.as[i] = Math.min(255, p.st.a); s.cs[i] = Math.min(255, p.st.cs || 0); s.rs[i] = Math.min(65535, Math.round(p.st.rs * 10));
    s.cap[i] = p.car.apps; s.cg[i] = p.car.g; s.ca[i] = p.car.a || 0;
  }
  return true;
}

// ---------- Leagues ----------

const levelKey = (code, t) => `${code}-${t}`;
const isLv = (code, t) => t < CFG[code].tiers.length;
// The standard of a level now: its starting strength, moved by how far the league has really risen or fallen.
export function levelNow(world, code, t) {
  const C = CFG[code], tr = C.tiers[Math.min(t, C.tiers.length - 1)], lv = world.wp && world.wp.lv[levelKey(code, t)];
  return tr.quality + (lv ? clamp(lv.d, -5, 5) * 0.5 : 0);
}
const need = rep => 23 * marketWage({ ovr: Math.round(rep) - 1, age: 26 });
const wages = (world, cid) => { const s = world.wp; let t = 0; for (const i of squadSlots(world, cid)) t += s.wage[i]; return t; };
export const wageBill = wages;

// A club's yearly income and what the board let it spend.
function setMoney(world, code, lc) {
  const C = CFG[code], eco = Math.exp(world.wp.eco[code] || 0);
  const last = lc.hist && lc.hist[lc.hist.length - 1];
  const place = last && last.n > 1 && last.t === lc.t ? 1.08 - 0.16 * (last.pos - 1) / (last.n - 1) : 1;
  // Clubs in a league with a salary budget all work with much the same money.
  const size = C.roster ? 50 + (lc.size - 50) * 0.35 : lc.size;
  lc.inc = Math.round(leagueIncome(levelNow(world, code, lc.t), size) * eco * place + (lc.own ? lc.own.amt : 0));
  const care = lc.bal < 0 ? 0.8 : lc.bal < lc.inc * 0.1 ? 0.92 : 1;
  // Most boards allow 45 to 65% of income for wages; a badly run club gambles on more.
  const run = lc.run || 0, share = clamp(0.56 + ((lc.id * 37) % 11 - 5) / 100, 0.45, 0.65) + (run < -0.4 ? (-0.4 - run) * 0.45 : 0);
  lc.wb = Math.round((lc.inc * share * care + Math.max(0, lc.bal - lc.inc * 0.4) * 0.15) / 52);
  lc.tb = Math.max(0, Math.round(Math.min(lc.bal * 0.6, lc.inc * 0.5)));
}
// What a club pays compared with the going rate.
const wealth = lc => clamp(Math.sqrt(lc.wb / Math.max(1, need(lc.rep))), 0.75, 1.5);

// ---------- Making squads ----------

// Which countries' players move to which leagues.
const DEST = {
  UEFA: ['GER', 'ITA', 'ESP', 'FRA', 'NED', 'TUR', 'BEL', 'POR', 'SUI', 'AUT'],
  CONMEBOL: ['ESP', 'POR', 'ITA', 'MEX', 'USA', 'BRA', 'ARG', 'CHI'],
  CONCACAF: ['USA', 'USL', 'MNP', 'MEX', 'POR', 'BEL', 'SCO', 'CRC'],
  CAF: ['POR', 'BEL', 'TUR', 'SWE', 'NOR', 'RSA', 'EGY', 'KSA', 'FRA'],
  CAF_FR: ['FRA', 'BEL', 'SUI', 'TUR', 'POR', 'KSA', 'QAT', 'MAR'],
  AFC: ['JPN', 'KOR', 'KSA', 'QAT', 'UAE', 'POR', 'GER', 'BEL', 'AUS'],
  OFC: ['AUS', 'USL', 'SCO', 'USA'],
};
export function destinations(code) {
  const n = NATION[code];
  if (!n) return [];
  const key = n.conf === 'CAF' && langGroup(code) === 'FR' ? 'CAF_FR' : n.conf;
  return (DEST[key] || []).filter(k => k !== code && CFG[k]);
}
const confOfLeague = code => (NATION[code] || NATION[homeNats(code)[0]] || {}).conf;
let sources = null;
function sourceNat(code) {
  if (!sources) {
    sources = {};
    for (const k of Object.keys(CFG)) {
      const home = homeNats(k), list = [];
      let tot = 0;
      for (const n of Object.values(NATION)) {
        if (home.includes(n.code)) continue;
        const near = n.conf === confOfLeague(k), dest = destinations(n.code).includes(k);
        if (!near && !dest) continue;
        const w = Math.exp((n.elo - 1500) / 170) * (dest ? 1.5 : 0.6);
        list.push([n.code, w]); tot += w;
      }
      sources[k] = { list, tot };
    }
  }
  const { list, tot } = sources[code];
  let r = rand() * tot;
  for (const [n, w] of list) if ((r -= w) < 0) return n;
  return homeNat(code);
}
// Does the league's foreign player rule leave room for this player? (ms: the squad as { nat, nat2, age } rows.)
function foreignRoom(code, lc, ms, p) {
  const r = RULES[code], club = { abroad: code, lt: lc.t };
  if (!r || !counts(club, p)) return true;
  if (r.permit && p.ovr < r.permit[Math.min(lc.t, r.permit.length - 1)]) return false;
  if (r.noGK && p.pos === 'GK') return false;
  const lim = r.reg !== undefined ? r.reg + (r.young && p.age <= r.young.maxAge ? r.young.n : 0) : r.nonEU !== undefined ? r.nonEU : r.newNonEU !== undefined ? 8 : r.squad !== undefined ? r.squad + 2 : 99;
  return ms.filter(m => counts(club, m)).length < lim;
}
const row = (world, i) => { const s = world.wp, x = s.x[s.id[i]]; return { nat: s.names[s.nat[i]], nat2: s.nat2[i] ? s.names[s.nat2[i]] : null, age: s.age[i], ovr: s.ovr[i], pos: POS_ORDER[s.pos[i]], res: x && x.res }; };

const nobody = { players: {}, clubs: {}, nextPlayerId: 1 };
function make(world, code, lc, q, posCode, age, ms, local = 1) {
  nobody.players = {};
  const p = makePlayer(nobody, 0, q, posCode, age);
  p.id = world.nextPlayerId++;
  const share = clamp(0.06 + (lc.str - 40) / 110, 0.03, 0.38) * (lc.t ? 0.7 : 1) * local;
  p.nat = homeNat(code); p.nat2 = null;
  if (rand() < share) {
    // The best players come from stronger football nations.
    let n = sourceNat(code);
    for (let g = 0; g < 4 && p.ovr > 62 + (NATION[n].elo - 1100) / 22; g++) n = sourceNat(code);
    if (p.ovr <= 62 + (NATION[n].elo - 1100) / 22 && foreignRoom(code, lc, ms, { nat: n, age: p.age, ovr: p.ovr, pos: p.pos })) p.nat = n;
  }
  assignDual(p);
  const pool = namesFor(homeNats(code).includes(p.nat) ? code : p.nat);
  p.f = pick(pool.first); p.l = pick(pool.last);
  ms.push({ nat: p.nat, nat2: p.nat2, age: p.age });
  return p;
}
const squadSize = lc => (lc.rep >= 68 ? 25 : lc.rep >= 55 ? 24 : 22);

// A new squad for a club that has none, at its present playing strength.
function makeSquad(world, code, lc) {
  if (lc.rep === undefined) lc.rep = Math.round(lc.str * 100) / 100;
  if (lc.s0 === undefined) lc.s0 = lc.size;
  if (lc.run === undefined) lc.run = Math.round(clamp(normal() * 0.5, -1, 1) * 100) / 100;
  const ms = [], ps = [];
  for (const pc of squadTemplate(squadSize(lc))) ps.push(make(world, code, lc, lc.rep, pc, undefined, ms));
  ps.sort((a, b) => b.ovr - a.ovr);
  if (lc.bal === undefined) { lc.bal = 0; setMoney(world, code, lc); lc.bal = Math.round(lc.inc * (0.15 + rand() * 0.25)); }
  setMoney(world, code, lc);
  const raw = ps.map(p => marketWage(p) * (0.8 + rand() * 0.4)), k = clamp(lc.wb * (0.85 + rand() * 0.1) / Math.max(1, raw.reduce((a, b) => a + b, 0)), 0.55, 1.6);
  ps.forEach((p, n) => {
    p.con = { wage: Math.max(100, Math.round(raw[n] * k / 50) * 50), end: world.season + 1 + Math.floor(rand() * (p.age >= 30 ? 2 : 4)), status: statusForRank(n, ps.length, p.age) };
    // A career so far.
    const yrs = Math.max(0, p.age - 18), games = Math.round(yrs * (n < 14 ? 24 : 12) * (0.7 + rand() * 0.5));
    const rate = [0, 0.03, 0.1, 0.32][GRP_OF[POSI[p.pos]]];
    p.car = { apps: games, g: Math.round(games * rate * (0.6 + rand() * 0.8)), a: Math.round(games * [0, 0.05, 0.12, 0.12][GRP_OF[POSI[p.pos]]] * (0.6 + rand() * 0.8)) };
    put(world, p, lc.id);
  });
  refresh(world, code, lc);
}
// Give every results-level club in a country a squad.
export function trackCountry(world, code) {
  if (!world.wp) world.wp = alloc(4000);
  const L = world.lite.c[code], r = rt(world), n = CFG[code].tiers.length;
  for (const lc of Object.values(L.clubs)) {
    r.lc.set(lc.id, { code, lc });
    if (lc.t < n && !(world.clubs && world.clubs[lc.id]) && !squadSlots(world, lc.id).length) makeSquad(world, code, lc);
  }
}
export function trackAll(world) {
  // Room for everyone at once, instead of growing step by step.
  if (!world.wp) { let c = 0; for (const [k, L] of Object.entries(world.lite.c)) c += Object.values(L.clubs).filter(x => isLv(k, x.t)).length; world.wp = alloc(c * 27 + 2000); }
  for (const code of Object.keys(world.lite.c)) trackCountry(world, code);
}
export function startStore(world, players = 72000) { if (!world.wp) world.wp = alloc(players); }

// ---------- Strength and line-ups ----------

// The best eleven (one goalkeeper, two centre-backs, two more defenders, four midfielders, two forwards), and squad
// roles by rank.
function refresh(world, code, lc) {
  const s = world.wp, sq = squadSlots(world, lc.id).slice().sort((a, b) => s.ovr[b] - s.ovr[a]);
  sq.forEach((i, n) => { s.st[i] = STATUS_ORDER.indexOf(statusForRank(n, sq.length, s.age[i])); });
  const used = new Set(), xi = [], CB = POSI.CB;
  const take = (f, n) => { for (const i of sq) { if (!n) break; if (!used.has(i) && f(i)) { used.add(i); xi.push(i); n--; } } };
  take(i => s.pos[i] === 0, 1); const gk = xi.length;
  take(i => s.pos[i] === CB, 2); take(i => GRP_OF[s.pos[i]] === 1, 2); take(i => GRP_OF[s.pos[i]] === 2, 4); take(i => GRP_OF[s.pos[i]] === 3, 2);
  if (xi.length < 11) take(i => s.pos[i] !== 0, 11 - xi.length);
  let t = 0; for (const i of xi) t += s.ovr[i];
  if (!gk) t -= 15;
  if (xi.length) lc.str = Math.round(t / 11 * 100) / 100;
}

function lineup(world, cid) {
  const r = rt(world), s = world.wp;
  let g = r.xi.get(cid);
  if (!g) {
    g = [[], [], [], []];
    for (const i of squadSlots(world, cid)) g[GRP_OF[s.pos[i]]].push(i);
    g.forEach(a => a.sort((x, y) => s.ovr[y] - s.ovr[x]));
    r.xi.set(cid, g);
  }
  const on = [];
  [[0, 1, 0.95], [1, 4, 0.86], [2, 4, 0.86], [3, 2, 0.86]].forEach(([k, n, p]) => {
    const rest = [];
    for (const i of g[k]) { if (n && rand() < p) { on.push(i); n--; } else rest.push(i); }
    for (const i of rest) if (n) { on.push(i); n--; }
  });
  for (const k of [2, 1, 3]) for (const i of g[k]) if (on.length < 11 && !on.includes(i)) on.push(i);
  let subs = 3;
  for (const k of [3, 2, 1]) for (const i of g[k]) if (subs && !on.includes(i) && rand() < 0.4) { on.push(i); subs--; }
  return on;
}
// A results-level match has been played: who played, who scored, who made the goals.
export function played(world, cid, gf, ga) {
  const s = world.wp;
  if (!s || !squadSlots(world, cid).length) return;
  const on = lineup(world, cid), diff = gf > ga ? 0.25 : gf < ga ? -0.25 : 0;
  const gw = on.map(i => [0.0005, 0.12, 0.42, 1][GRP_OF[s.pos[i]]] * Math.pow(s.at[i * NA + FIN] / 120, 2));
  const aw = on.map(i => [0.01, 0.35, 1, 0.8][GRP_OF[s.pos[i]]] * Math.pow((s.at[i * NA + VIS] + s.at[i * NA + PAS] + s.at[i * NA + CRO]) / 360, 2));
  const gs = gw.reduce((a, b) => a + b, 0), as = aw.reduce((a, b) => a + b, 0);
  const draw = (w, t) => { let r = rand() * t; for (let k = 0; k < w.length; k++) if ((r -= w[k]) < 0) return k; return w.length - 1; };
  const bonus = on.map(() => 0);
  for (let n = 0; n < gf; n++) {
    if (rand() < 0.025) continue; // an own goal
    const k = draw(gw, gs), i = on[k];
    if (s.g[i] < 255) s.g[i]++; s.cg[i]++; bonus[k] += 0.8;
    if (rand() < 0.7) { const q = draw(aw, as); if (q !== k) { const j = on[q]; if (s.as[j] < 255) s.as[j]++; s.ca[j]++; bonus[q] += 0.5; } }
  }
  on.forEach((i, k) => {
    if (s.ap[i] < 255) s.ap[i]++; s.cap[i]++;
    const back = GRP_OF[s.pos[i]] < 2 ? (ga === 0 ? 0.35 : -0.1 * Math.max(0, ga - 1)) : 0;
    s.rs[i] = Math.min(65535, s.rs[i] + Math.round(clamp(6.7 + diff + back + bonus[k] + normal() * 0.45, 4, 10) * 10));
    if (GRP_OF[s.pos[i]] === 0 && ga === 0) s.cs[i]++;
  });
}

// ---------- The year ----------

function shift(s, i, d, body = 0) {
  for (let k = 0; k < NA; k++) {
    const key = ATTR_ORDER[k];
    if (s.pos[i] !== 0 && GK_ATTRS.includes(key)) continue;
    const e = key === 'pac' || key === 'sta' ? body : 0;
    s.at[i * NA + k] = clamp(Math.round(s.at[i * NA + k] + (d + e) * 2), 2, 198);
  }
}
function rate(s, i) {
  const a = {};
  for (let k = 0; k < NA; k++) a[ATTR_ORDER[k]] = s.at[i * NA + k] / 2;
  return Math.round(roleScore({ a }, POS_ORDER[s.pos[i]]));
}
// 1 June: everyone is a year older; the young improve, the old decline, some retire.
export function trackYear(world) {
  const s = world.wp;
  if (!s) return;
  rt(world).xi.clear(); // everyone's rating moves
  for (let i = 0; i < s.n; i++) {
    if (!s.id[i]) continue;
    s.age[i]++;
    const ex = s.x[s.id[i]];
    if (ex && ex.prest) ex.prest = Math.round(ex.prest * 50) / 100;
    const p = { age: s.age[i], ovr: s.ovr[i], pot: s.pot[i] };
    if (retires(p)) { retire(world, i); continue; }
    const info = s.club[i] && clubInfo(world, s.club[i]);
    const edge = info ? (info.lc.size - 45) / 50 * 3 + (info.lc.run || 0) : -3;
    let d = yearlyTrend(p, edge) + normal() * (p.age <= 23 ? 1.1 : 0.7);
    if (p.age <= 23) d = Math.max(d, -0.4);
    // A league more than three points from where it began is eased back, by two points a year at most.
    const lv = info && s.lv[levelKey(info.code, info.lc.t)], off = lv ? lv.d - clamp(lv.d, -3, 3) : 0;
    if (off) d -= clamp(off * 0.6, -2, 2);
    d = Math.floor(d) + (rand() < d - Math.floor(d) ? 1 : 0);
    const want = clamp(s.ovr[i] + d, 5, 98);
    shift(s, i, d, p.age >= 30 ? -1.5 : 0);
    // Older players lose pace but read the game better: the overall change is still the one above.
    let now = rate(s, i);
    for (let g = 0; g < 3 && now !== want; g++) { shift(s, i, want - now); now = rate(s, i); }
    s.ovr[i] = now;
    if (s.pot[i] < now) s.pot[i] = now;
  }
}
function retire(world, i) {
  const s = world.wp, x = s.x[s.id[i]];
  if (x && x.aw && hooks.recRetired) hooks.recRetired(world, read(world, i), clubName(world, s.club[i]));
  drop(world, i);
}
const clubName = (world, cid) => { const f = cid && clubInfo(world, cid); return f ? f.lc.name : ''; };
const eachClub = (world, fn) => {
  for (const [code, L] of Object.entries(world.lite.c)) { const n = CFG[code].tiers.length; for (const lc of Object.values(L.clubs)) if (lc.t < n && !world.clubs[lc.id]) fn(lc, code, L); }
};

// 1 July: accounts, contracts ending, youngsters, new budgets.
export function trackSummer(world) {
  const s = world.wp;
  if (!s) return;
  // The year's accounts.
  eachClub(world, (lc) => {
    if (lc.bal === undefined) return;
    lc.bal += Math.round(lc.inc * 0.59 - wages(world, lc.id) * 52);
    const over = lc.bal - lc.inc * 0.4;
    if (over > 0) lc.bal = Math.round(lc.inc * 0.4 + over * 0.5); // the owners take half of what is above the reserve
    if (lc.own && --lc.own.left <= 0) delete lc.own;
  });
  // Contracts that have run out.
  for (let i = 0; i < s.n; i++) {
    if (!s.id[i]) continue;
    if (s.club[i]) { if (s.end[i] <= world.season) { move(world, i, 0); s.wage[i] = 0; s.end[i] = world.season; } }
    else {
      if (s.end[i] < world.season) { retire(world, i); continue; } // a year without a club
      s.ap[i] = s.g[i] = s.as[i] = s.cs[i] = 0; s.rs[i] = 0;
    }
  }
  measure(world);
  for (const code of Object.keys(world.lite.c)) s.eco[code] = Math.round(clamp((s.eco[code] || 0) * 0.94 + normal() * 0.07, -0.4, 0.4) * 1000) / 1000;
  // How rich each club is for its standing, against the rest of its own league.
  const riches = lc => clamp(Math.log(lc.wb / Math.max(1, need(lc.rep))) * 1.3, -1.6, 1.8), avg = {};
  eachClub(world, (lc, code) => { if (lc.rep === undefined || !lc.wb) return; const a = avg[levelKey(code, lc.t)] = avg[levelKey(code, lc.t)] || [0, 0]; a[0] += riches(lc); a[1]++; });
  eachClub(world, (lc, code) => {
    if (lc.rep === undefined) return;
    if (chance(0.15)) lc.run = Math.round(clamp(normal() * 0.5, -1, 1) * 100) / 100;
    intake(world, code, lc);
    // Where the club sees itself: its level, its size, how well it is run and what it can pay.
    const tr = CFG[code].tiers[lc.t];
    if (lc.bal === undefined) lc.bal = 0;
    setMoney(world, code, lc);
    const a = avg[levelKey(code, lc.t)], rich = a ? riches(lc) - a[0] / a[1] : 0;
    lc.rep = Math.round((lc.rep * 0.75 + (levelNow(world, code, lc.t) + (tr.spread ?? 2.5) * 2 * (lc.size - 50) / 50 + (lc.run || 0) * 1.5) * 0.25 + rich * 0.9) * 100) / 100;
    trouble(world, code, lc);
    refresh(world, code, lc);
  });
  fullTrouble(world);
  for (const L of Object.values(world.lite.c)) penalties(world, L, false);
  owners(world);
}
// How far each level stands from where it started. The rating scale's own two points: a best eleven is about two
// above its level's standard.
function measure(world) {
  const s = world.wp, was = s.lv, sum = {};
  s.lv = {};
  for (const [code, L] of Object.entries(world.lite.c)) for (const lc of Object.values(L.clubs)) if (isLv(code, lc.t)) { const k = levelKey(code, lc.t); (sum[k] = sum[k] || [0, 0]); sum[k][0] += lc.str; sum[k][1]++; }
  for (const [k, [t, n]] of Object.entries(sum)) {
    const [code, lt] = [k.slice(0, k.lastIndexOf('-')), +k.slice(k.lastIndexOf('-') + 1)];
    const d = t / n - 2 - CFG[code].tiers[lt].quality;
    // A league can drift by about five points; beyond three its youngsters start to pull it back.
    const free = clamp(d, -3, 3) * 0.6, a = clamp(((was[k] && was[k].a) || 0) * 0.7 + (free - d) * 1.2, -9, 9);
    s.lv[k] = { d: Math.round(d * 100) / 100, a: Math.round(a * 100) / 100 };
  }
}
export const levelDrift = (world, code, t) => (world.wp && world.wp.lv[levelKey(code, t)] ? world.wp.lv[levelKey(code, t)].d : 0);

const starChance = q => Math.min(0.05, 0.00045 * Math.pow(1.21, q));
function youth(world, code, lc, pc, ms, ready = false) {
  const lv = world.wp.lv[levelKey(code, lc.t)], age = ready ? randInt(19, 23) : randInt(17, 18);
  let pot = lc.rep - (lc.t ? 3 : 4) + (lv ? lv.a : 0) + (lc.run || 0) + normal() * 5;
  if (chance(starChance(clamp((lc.rep - 20) / 4, 1, 15)) * 2.2)) pot = Math.max(pot, Math.min(84 - 2.7 * Math.log(1 - rand()), lc.rep + 30));
  const now = ready ? lc.rep - 4 - rand() * 3 : pot - 6 - rand() * 8 - (18 - age) * 2;
  const p = make(world, code, lc, Math.max(now, lc.rep - 16) + (21 - Math.min(21, age)) * 1.5, pc, age, ms, 0.3);
  p.pot = clamp(Math.round(Math.max(pot, p.ovr + (ready ? 0 : 2))), p.ovr, 97);
  p.hgK = lc.id;
  p.con = { wage: Math.max(100, Math.round(marketWage(p) * 0.7 / 50) * 50), end: world.season + 3, status: 'youth' };
  return put(world, p, lc.id);
}
function intake(world, code, lc) {
  const ms = squadSlots(world, lc.id).map(i => row(world, i)), n = 2 + (ms.length < 21 ? 1 : 0) + (chance(0.4) ? 1 : 0);
  const pcs = squadTemplate(20);
  for (let k = 0; k < n; k++) youth(world, code, lc, pick(pcs), ms);
}

// ---------- Money trouble and rich owners ----------

const news = (world, text) => world.news.unshift({ d: world.date, text });
const homeCode = world => { const c = world.followed && world.clubs[world.followed]; return c ? c.abroad || 'ENG' : null; };
function trouble(world, code, lc) {
  delete lc.ban;
  if (lc.bal < -0.25 * lc.inc) lc.ban = world.season;
  lc.dbt = lc.bal < -0.5 * lc.inc ? (lc.dbt || 0) + 1 : 0;
  if (lc.dbt >= 2) {
    // Two years deep in debt: the creditors settle for part of it and the league takes points off.
    lc.bal = Math.round(lc.bal * 0.35); lc.dbt = 0; lc.pen = 9;
    if (code === homeCode(world)) news(world, `${lc.name} have agreed terms with their creditors after two years deep in debt. They will start their next league season with 9 points deducted.`);
  }
  if (!lc.dbt) delete lc.dbt;
}
// The same rules for clubs in full detail, ours included.
function fullTrouble(world) {
  for (const c of Object.values(world.clubs)) {
    if (!c.fin || c.nt || c.guest || !c.fin.income || (!c.abroad && !COUNTRY.tiers[c.tier])) continue;
    const inc = c.fin.income, me = c.id === world.followed;
    if (c.fin.bal < -0.25 * inc) {
      c.embargo = world.season;
      if (me) news(world, `We owe more than a quarter of a year's income. We are under a signing ban this season: free agents and loans only.`);
    }
    c.dbt = c.fin.bal < -0.5 * inc ? (c.dbt || 0) + 1 : 0;
    if (me && c.dbt === 1) news(world, `The club is deep in debt. If we still owe more than half a year's income next summer, the league will deduct points.`);
    if (c.dbt >= 2) {
      c.fin.bal = Math.round(c.fin.bal * 0.35); c.dbt = 0;
      if (c.abroad) { const f = clubInfo(world, c.id); if (f) f.lc.pen = 9; } else c.pen = 9;
      if (me || (c.abroad || 'ENG') === homeCode(world)) news(world, `${c.name} have agreed terms with their creditors after two years deep in debt. They will start their next league season with 9 points deducted.`);
    }
    if (!c.dbt) delete c.dbt;
  }
}
// Points taken off at the start of a country's league season.
export function penalties(world, L, fresh = true) {
  if (fresh) delete L.ded;
  for (const lc of Object.values(L.clubs)) {
    if (!lc.pen) continue;
    const d = L.divs.find(x => x.st[lc.id] && !x.annual);
    if (!fresh && (!d || d.ptr > 0)) continue; // its season is under way: the deduction waits for the next one
    if (d) { d.st[lc.id][6] -= lc.pen; (L.ded = L.ded || {})[lc.id] = lc.pen; }
    delete lc.pen;
  }
}
// One or two clubs a year, anywhere in the world, are bought by rich owners.
const INVEST = ['a group of American investors', 'a Gulf investment fund', 'a technology billionaire', 'a wealthy local family', 'an international football group', 'a shipping magnate', 'a consortium of former players and bankers'];
function owners(world) {
  const s = world.wp, pool = [];
  eachClub(world, (lc, code) => { if (lc.t <= 1 && lc.size >= 30 && !lc.own && !lc.pa && !CFG[code].roster) pool.push({ lc, code, c: lc }); });
  for (const c of Object.values(world.clubs)) if (c.fin && !c.nt && !c.guest && !c.own && c.size >= 30 && !c.pa && c.abroad !== 'USA' && (c.abroad ? (c.lt ?? 0) <= 1 : c.tier <= 2)) pool.push({ c, code: c.abroad || 'ENG', full: true });
  for (let n = 1 + (chance(0.5) ? 1 : 0); n > 0 && pool.length; n--) {
    const { c, code, full } = pool.splice(Math.floor(rand() * pool.length), 1)[0], inc = full ? c.fin.income : c.inc;
    const amt = Math.round(inc * (0.35 + rand() * 0.65)), who = pick(INVEST);
    c.own = { amt, left: randInt(6, 12), who, y: world.season };
    c.size = Math.min(100, c.size + randInt(5, 12));
    if (c.s0 !== undefined) c.s0 = Math.min(100, c.s0 + 6);
    if (full) c.fin.bal += Math.round(amt * 0.5); else { c.bal += Math.round(amt * 0.5); setMoney(world, code, c); }
    news(world, `${c.name} (${code === 'ENG' ? COUNTRY.name : CFG[code].name}) have been taken over by ${who}, who promise about ${money(amt)} a year to strengthen the club.${full && c.id === world.followed ? ' That is our club.' : ''}`);
  }
  void s;
}

// ---------- A league season ends ----------

// was: each club's level before the season's promotions and relegations.
export function trackSeason(world, L, was) {
  const s = world.wp;
  if (!s) return;
  const code = L.code, C = CFG[code], n = C.tiers.length, label = L.label;
  // The leading scorers of the top level go into the record.
  const last = L.history[L.history.length - 1], top = scorers(world, L, id => was[id] === 0, 1)[0];
  if (last && top) last.ts = [top.name, top.club, top.g];
  const best = new Set();
  for (let t = 0; t < n; t++) for (const x of scorers(world, L, id => was[id] === t, 3)) if (!x.full) best.add(x.i);
  for (const lc of Object.values(L.clubs)) {
    if (world.clubs[lc.id]) continue;
    const up = lc.t < was[lc.id], down = lc.t > was[lc.id], h = lc.hist[lc.hist.length - 1];
    for (const i of squadSlots(world, lc.id)) {
      const x = s.x[s.id[i]];
      if (s.ap[i] && (s.ovr[i] >= 75 || best.has(i) || (x && (x.hist || x.caps)))) {
        const e = s.x[s.id[i]] = x || {};
        (e.hist = e.hist || []).push([label, lc.name, s.ap[i], s.g[i], s.as[i], Math.round(s.rs[i] / s.ap[i] * 10) / 100, s.cs[i]]);
        if (e.hist.length > 25) e.hist.shift();
      }
      s.ap[i] = s.g[i] = s.as[i] = s.cs[i] = 0; s.rs[i] = 0;
      if (down) s.wage[i] = Math.round(s.wage[i] * 0.8 / 50) * 50; // relegation clauses
    }
    if (lc.s0 === undefined) lc.s0 = lc.size;
    grow(lc, up, down, h && h.n > 1 ? (h.pos - 1) / (h.n - 1) : 0.5);
    if (lc.t >= n) { // down to the regional leagues: the players are released
      for (const i of squadSlots(world, lc.id).slice()) { move(world, i, 0); s.wage[i] = 0; s.end[i] = world.season; }
      if (was[lc.id] < n) lc.str -= 2;
      continue;
    }
    if (!squadSlots(world, lc.id).length) { lc.rep = Math.round(lc.str * 100) / 100; makeSquad(world, code, lc); }
    if (up || down) setMoney(world, code, lc);
  }
}
// Success makes a club bigger, failure smaller; without either it drifts back to its natural size.
export function grow(c, up, down, place) {
  const s0 = c.s0 ?? (c.s0 = c.size);
  c.size = Math.round(clamp(c.size + (up ? 2.5 : 0) - (down ? 1.5 : 0) + (place < 0.15 ? 0.7 : place > 0.85 ? -0.4 : 0) + (s0 - c.size) * 0.03, 5, 100) * 10) / 10;
}

// ---------- The market ----------

function windowOpen(code, date) {
  const d = new Date(date * 86400000), v = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return CFG[code].calYear ? ((v >= 110 && v <= 331) || (v >= 701 && v <= 805) ? (v < 401 ? 'summer' : 'winter') : null)
    : ((v >= 615 && v <= 901) ? 'summer' : v <= 201 ? 'winter' : null);
}
// Players by country and position group, best first (built once a week).
function index(world) {
  const s = world.wp, r = rt(world), ix = { by: {}, fa: KEYS.map(() => []), all: KEYS.map(() => []) };
  for (let i = 0; i < s.n; i++) {
    if (!s.id[i]) continue;
    const k = KEY_OF[s.pos[i]];
    if (!s.club[i]) { ix.fa[k].push(i); continue; }
    const f = r.lc.get(s.club[i]);
    if (!f) continue;
    (ix.by[f.code] = ix.by[f.code] || KEYS.map(() => []))[k].push(i);
    ix.all[k].push(i);
  }
  const ord = (a, b) => s.ovr[b] - s.ovr[a];
  for (const l of Object.values(ix.by)) l.forEach(a => a.sort(ord));
  ix.fa.forEach(a => a.sort(ord)); ix.all.forEach(a => a.sort(ord));
  return ix;
}
// Up to n random players rated from lo to hi, out of a list sorted best first.
function band(s, list, lo, hi, n, out) {
  let a = 0, b = list.length;
  while (a < b) { const m = (a + b) >> 1; if (s.ovr[list[m]] > hi) a = m + 1; else b = m; }
  const from = a; b = list.length;
  while (a < b) { const m = (a + b) >> 1; if (s.ovr[list[m]] >= lo) a = m + 1; else b = m; }
  const len = a - from;
  if (len <= n) { for (let k = from; k < a; k++) out.push(list[k]); return; }
  for (let k = 0; k < n; k++) out.push(list[from + Math.floor(rand() * len)]);
}
const template = new Map();
function wantOf(lc) {
  const n = squadSize(lc);
  if (!template.has(n)) { const w = KEYS.map(() => 0); squadTemplate(n).forEach(c => { w[KEYS.indexOf(squadKey(c))]++; }); template.set(n, w); }
  return template.get(n);
}
function lacks(world, lc) {
  const s = world.wp, want = wantOf(lc), have = KEYS.map(() => 0), best = KEYS.map(() => 0);
  for (const i of squadSlots(world, lc.id)) { const k = KEY_OF[s.pos[i]]; have[k]++; if (s.ovr[i] > best[k]) best[k] = s.ovr[i]; }
  let k = have.findIndex((h, j) => h < want[j] - (j === 0 ? 0 : 1));
  if (k >= 0) return { k, q: lc.rep - 1, depth: true };
  k = 0;
  for (let j = 1; j < KEYS.length; j++) if (best[j] < best[k]) k = j;
  return best[k] < lc.rep + (lc.rep >= 55 ? 4 : 2) ? { k, q: lc.rep + (lc.rep >= 55 ? 1 : 0), depth: false } : null;
}
const valueOf = (world, i) => { const s = world.wp, x = s.x[s.id[i]]; return playerValue(world, { ovr: s.ovr[i], pot: s.pot[i], age: s.age[i], con: { end: s.end[i] }, prest: x && x.prest }); };
const PRICE = [1.6, 1.3, 1.05, 0.85, 0.85];
// What his club want for him, or null if they will not sell to this buyer.
function price(world, i, buyerRep) {
  const s = world.wp, f = clubInfo(world, s.club[i]), broke = f.lc.bal < 0;
  if (!broke && squadSlots(world, s.club[i]).length <= MIN_SQUAD - 1) return null;
  if (!broke && s.st[i] === 0 && buyerRep < f.lc.rep + 2) return null; // they keep their key players
  return roundFee(valueOf(world, i) * PRICE[s.st[i]] * (broke ? 0.75 : 1) * (0.92 + rand() * 0.16));
}
// The wage he wants at this club, or null if he will not go.
function demand(world, i, lc, code) {
  const s = world.wp, base = marketWage({ ovr: s.ovr[i], age: s.age[i], prest: 0 }) * Math.max(0.85, wealth(lc));
  if (!s.club[i]) return s.ovr[i] > lc.rep + (lc.rep >= 50 ? 5 : 3) + (s.age[i] >= 31 ? 2 : 0) ? null : Math.round(base * 0.9 / 50) * 50; // free agents will not drop far
  const f = clubInfo(world, s.club[i]), gap = f.lc.rep - lc.rep;
  if (gap > 4 && s.age[i] < 30 && s.st[i] < 3) return null; // no wish to step that far down
  // More money, a bigger club or more games: he needs at least one reason to move.
  let better = 0;
  for (const j of squadSlots(world, lc.id)) if (s.ovr[j] > s.ovr[i]) better++;
  const games = better < 13;
  if (!games && gap > -3 && s.age[i] < 32) return null;
  return Math.round(Math.max(base, s.wage[i] * (gap > 0 ? 1.15 : games && gap < -2 ? 1 : 1.05)) / 50) * 50;
}
const linked = code => LINK[code] || (LINK[code] = [...new Set([...homeNats(code).flatMap(destinations), ...Object.keys(CFG).filter(k => confOfLeague(k) === confOfLeague(code))])].filter(k => k !== code));
const LINK = {};
const fits = (world, code, lc, i) => foreignRoom(code, lc, squadSlots(world, lc.id).map(j => row(world, j)), row(world, i));

const isHome = (world, code, i) => { const s = world.wp, h = homeNats(code); return h.includes(s.names[s.nat[i]]) || (s.nat2[i] > 0 && h.includes(s.names[s.nat2[i]])); };
function join(world, i, lc, code, fee, wage) {
  const s = world.wp, from = s.club[i], f = from ? clubInfo(world, from) : null;
  if (f) { f.lc.bal += fee; f.lc.tb = (f.lc.tb || 0) + Math.round(fee * 0.5); }
  lc.bal -= fee; lc.tb = Math.max(0, lc.tb - fee);
  move(world, i, lc.id);
  s.wage[i] = wage; s.end[i] = world.season + (s.age[i] >= 33 ? 1 : s.age[i] >= 30 ? randInt(1, 2) : s.age[i] <= 23 ? randInt(3, 5) : randInt(2, 4));
  if (f) refresh(world, f.code, f.lc);
  refresh(world, code, lc);
  if (fee) bigMove(world, `${s.names[s.f[i]]} ${s.names[s.l[i]]}`, s.id[i], f ? f.lc.name : '', lc.name, fee);
}
// The biggest moves in the world: kept for the Transfers page, and news when they are huge.
export function bigMove(world, name, pid, from, to, fee) {
  const b = world.wp.big;
  if (fee < 5e6) return;
  b.unshift({ d: world.date, name, pid, from, to, fee });
  while (b.length && (world.date - b[b.length - 1].d > 250 || b.length > 400)) b.pop();
  if (fee >= 7e7) news(world, `Major transfer: ${name} has moved from ${from} to ${to} for ${money(fee)}.`);
}

function buy(world, ix, lc, code, open) {
  const s = world.wp, gap = lacks(world, lc);
  if (!gap) return;
  const room = lc.wb * 1.03 - wages(world, lc.id), n = squadSlots(world, lc.id).length;
  if (room <= 0 || n >= MAX_SQUAD) return;
  const lo = Math.round(gap.q - 2), hi = Math.round(gap.q + (gap.q >= 60 ? 8 : gap.q >= 50 ? 6 : 3)), list = [];
  band(s, ix.fa[gap.k], lo - 1, hi, 14, list);
  if (open && !lc.ban) {
    if (ix.by[code]) band(s, ix.by[code][gap.k], lo, hi, 16, list);
    const near = linked(code);
    for (let g = 0; g < 2 && near.length; g++) { const k = pick(near); if (ix.by[k]) band(s, ix.by[k][gap.k], lo, hi, 3, list); }
    band(s, ix.all[gap.k], lo, hi, 3, list);
  }
  let best = -1, bs = -1e9, bf = 0, bw = 0;
  // Clubs look at home first; the stronger the club, the more easily it brings players in from abroad.
  const away = clamp(6 - (lc.rep - 45) * 0.14, 1.5, 6);
  for (const i of list) {
    if (!s.id[i] || s.club[i] === lc.id || s.age[i] > 33) continue;
    let fee = 0;
    if (s.club[i]) { if (world.clubs[s.club[i]]) continue; fee = price(world, i, lc.rep); if (fee === null || fee > lc.tb) continue; }
    const w = demand(world, i, lc, code);
    if (w === null || w > room) continue;
    const v = s.ovr[i] + (s.age[i] <= 23 ? (s.pot[i] - s.ovr[i]) * 0.3 : 0) - Math.max(0, s.age[i] - 29) * 1.2 - fee / Math.max(1, lc.tb) * 2.5 - w / room * 2 - (isHome(world, code, i) ? 0 : away) + normal() * 0.8;
    if (v > bs) { bs = v; best = i; bf = fee; bw = w; }
  }
  if (best >= 0 && bs > lc.rep - 6 && fits(world, code, lc, best)) join(world, best, lc, code, bf, bw);
}
// A club in debt sells its most valuable player to whoever will pay.
function sell(world, lc, code, all) {
  const s = world.wp, sq = squadSlots(world, lc.id);
  if (sq.length < MIN_SQUAD - 2) return;
  let b = -1, bv = 0;
  for (const i of sq) { const v = valueOf(world, i); if (v > bv) { bv = v; b = i; } }
  if (b < 0) return;
  const fee = roundFee(bv * 0.8);
  for (let g = 0; g < 25; g++) {
    const o = pick(chance(0.6) ? all[code] || all.any : all.any);
    if (!o || o.lc.id === lc.id || o.lc.bal < 0 || o.lc.ban || o.lc.tb < fee || !windowOpen(o.code, world.date) || s.ovr[b] < o.lc.rep - 4 || s.ovr[b] > o.lc.rep + 9) continue;
    const w = demand(world, b, o.lc, o.code);
    if (w === null || w > o.lc.wb * 1.05 - wages(world, o.lc.id) || squadSlots(world, o.lc.id).length >= MAX_SQUAD || !fits(world, o.code, o.lc, b)) continue;
    join(world, b, o.lc, o.code, fee, w);
    return;
  }
}
// Never fewer than twenty players: free agents the club can pay, then youngsters.
function fill(world, ix, lc, code) {
  const s = world.wp;
  for (let g = 0; g < 14 && squadSlots(world, lc.id).length < MIN_SQUAD; g++) {
    const gap = lacks(world, lc) || { k: 4 }, list = [];
    band(s, ix.fa[gap.k], Math.round(lc.rep - 7), Math.round(lc.rep + 3), 20, list);
    const cap = marketWage({ ovr: Math.round(lc.rep) - 1, age: 26 });
    const ok = list.filter(i => s.id[i] && !s.club[i] && s.age[i] <= 34).sort((a, b) => s.ovr[b] + (isHome(world, code, b) ? 20 : 0) - s.ovr[a] - (isHome(world, code, a) ? 20 : 0)).find(i => (isHome(world, code, i) || chance(0.25)) && fits(world, code, lc, i));
    if (ok !== undefined) join(world, ok, lc, code, 0, Math.min(cap, Math.max(100, Math.round(marketWage({ ovr: s.ovr[ok], age: s.age[ok] }) * 0.85 / 50) * 50)));
    else { const pc = { GK: 'GK', CB: 'CB', FB: 'FB', DM: 'DM', CM: 'CM', AM: 'AM', W: 'WIDE', ST: 'ST' }[KEYS[gap.k]]; youth(world, code, lc, pc, squadSlots(world, lc.id).map(i => row(world, i)), true); refresh(world, code, lc); }
  }
}
function trim(world, lc, code) {
  const s = world.wp, want = wantOf(lc);
  while (squadSlots(world, lc.id).length > MAX_SQUAD - 1) {
    const have = KEYS.map(() => 0), sq = squadSlots(world, lc.id);
    for (const i of sq) have[KEY_OF[s.pos[i]]]++;
    const w = i => s.ovr[i] + (s.age[i] <= 22 ? (s.pot[i] - s.ovr[i]) * 0.6 : 0) - Math.max(0, s.age[i] - 30) + (have[KEY_OF[s.pos[i]]] <= want[KEY_OF[s.pos[i]]] ? 6 : 0);
    const i = sq.reduce((a, b) => (w(b) < w(a) ? b : a));
    lc.bal -= Math.round(s.wage[i] * 13);
    move(world, i, 0); s.wage[i] = 0; s.end[i] = world.season;
  }
  refresh(world, code, lc);
}
// March: new deals for players the club wants and can pay.
function renew(world, lc) {
  const s = world.wp;
  let room = lc.wb * (lc.bal < 0 ? 0.95 : 1.02) - wages(world, lc.id);
  for (const i of squadSlots(world, lc.id).slice().sort((a, b) => s.ovr[b] - s.ovr[a])) {
    if (s.end[i] - world.season !== 1) continue;
    const o = s.ovr[i], a = s.age[i];
    if (!((o >= lc.rep - 4 && a <= 31) || (o >= lc.rep + 1 && a <= 34) || (a <= 22 && s.pot[i] >= lc.rep - 1))) continue;
    if (o >= lc.rep + 7 && a >= 22 && a <= 30 && chance(0.5)) continue; // he has outgrown the club
    const w = Math.round(marketWage({ ovr: o, age: a }) * wealth(lc) * (0.95 + rand() * 0.15) / 50) * 50;
    if (w > room + s.wage[i]) continue;
    room -= w - s.wage[i]; s.wage[i] = w;
    s.end[i] = world.season + 1 + (a >= 32 ? 1 : a >= 29 ? randInt(1, 2) : randInt(2, 4));
  }
}

// Every week.
export function trackWeek(world) {
  const s = world.wp;
  if (!s) return;
  const d = new Date(world.date * 86400000), march = d.getUTCMonth() === 2 && d.getUTCDate() <= 7;
  const ix = index(world), clubs = [], all = { any: clubs };
  eachClub(world, (lc, code) => { if (lc.rep === undefined) { lc.rep = lc.str; if (lc.bal === undefined) lc.bal = 0; setMoney(world, code, lc); } const o = { lc, code }; clubs.push(o); (all[code] = all[code] || []).push(o); });
  const open = {}; for (const k of Object.keys(all)) if (k !== 'any') open[k] = windowOpen(k, world.date);
  for (const { lc, code } of shuffle(clubs.slice())) {
    if (squadSlots(world, lc.id).length < MIN_SQUAD) fill(world, ix, lc, code);
    const w = open[code];
    if (w && lc.bal < 0) { if (chance(0.5)) sell(world, lc, code, all); } else if (chance(w === 'summer' ? 0.4 : w ? 0.22 : 0.04)) buy(world, ix, lc, code, !!w);
    if (squadSlots(world, lc.id).length >= MAX_SQUAD) trim(world, lc, code);
    if (march) renew(world, lc);
  }
  withFull(world, ix, all);
}

// ---------- Between tracked clubs and clubs in full detail ----------

const toLite = (world, p, lc, code, fee, wage) => {
  const from = p.club ? world.clubs[p.club] : null;
  if (from) {
    from.squad = from.squad.filter(x => x !== p.id);
    from.fin.bal += fee; from.fin.got += fee; from.fin.tBudget += Math.round(fee * 0.5);
    if (from.fin.led) from.fin.led.sales += fee;
    p.ex = [from.id, ...(p.ex || []).filter(x => x !== from.id)].slice(0, 5);
    world.transfers.unshift({ d: world.date, pid: p.id, name: playerName(p), from: from.name, to: lc.name, fee, loan: false });
    if (world.transfers.length > 300) world.transfers.length = 300;
  } else world.free = world.free.filter(x => x !== p.id);
  p.con = { wage, end: world.season + (p.age >= 30 ? 2 : 3), status: 'rot' };
  delete world.players[p.id];
  lc.bal -= fee; lc.tb = Math.max(0, lc.tb - fee);
  put(world, p, lc.id);
  refresh(world, code, lc);
  if (fee) bigMove(world, playerName(p), p.id, from ? from.name : '', lc.name, fee);
};
// Results-level clubs sign players from computer clubs in full detail and from their free agents, about as many as go
// the other way (buyTracked).
function withFull(world, ix, all) {
  const free = (world.free || []).map(id => world.players[id]).filter(p => p && !p.pre && !p.reent && !p.rights && !p.draft && !p.comp && p.age <= 33 && world.date - (p.freeSince || world.date) > 28);
  const place = (p, fee) => {
    for (let g = 0; g < 30; g++) {
      const o = pick(all.any), lc = o && o.lc;
      if (!lc || lc.bal < 0 || lc.ban || Math.abs(p.ovr - lc.rep - 1) > 4 || (fee && (lc.tb < fee || !windowOpen(o.code, world.date))) || squadSlots(world, lc.id).length >= MAX_SQUAD - 1) continue;
      const w = Math.round(Math.max(marketWage(p) * wealth(lc), fee && p.con ? p.con.wage : 0) / 50) * 50;
      if (w > lc.wb * 1.03 - wages(world, lc.id) || !foreignRoom(o.code, lc, squadSlots(world, lc.id).map(j => row(world, j)), p)) continue;
      toLite(world, p, lc, o.code, fee, w);
      return true;
    }
    return false;
  };
  for (const p of free) if (chance(0.06)) place(p, 0);
  const owed = world.wp.owe || 0; // how many more have come in than gone out
  if (owed <= 0) return;
  const clubs = shuffle(Object.values(world.clubs).filter(c => c.fin && !c.nt && !c.guest && c.id !== world.followed && c.squad.length >= 23 && c.abroad !== 'USA' && c.abroad !== 'MNP'));
  let n = Math.min(6, Math.ceil(owed / 3));
  for (const c of clubs.slice(0, 24)) {
    if (!n) break;
    const ps = c.squad.map(id => world.players[id]).filter(p => p && p.con && !p.loan && !p.bt && !p.pre && !p.inj && p.age >= 20 && p.age <= 32).sort((a, b) => b.ovr - a.ovr);
    const p = chance(0.25) ? ps[randInt(2, 8)] : pick(ps.slice(9));
    if (p && place(p, roundFee(playerValue(world, p) * (0.9 + rand() * 0.4)))) { n--; world.wp.owe--; }
  }
}
// A computer club in full detail signs a player from a results-level club. rules: { demand(p), ok(p) } from transfers.js.
export function buyTracked(world, club, key, q, room, rules) {
  const s = world.wp;
  if (!s || club.embargo === world.season) return null;
  if (!bought.ix || bought.world !== world || bought.date !== world.date) bought = { world, date: world.date, ix: index(world) };
  const list = [], k = KEYS.indexOf(key), rep = club.rep || 50;
  const home = club.abroad && bought.ix.by[club.abroad];
  if (home) band(s, home[k], Math.round(q - 2), Math.round(q + 7), 10, list);
  band(s, bought.ix.all[k], Math.round(q - 1), Math.round(q + 7), 12, list);
  let best = null, bs = -1e9;
  for (const i of list) {
    if (!s.id[i] || !s.club[i] || s.age[i] > 31 || KEY_OF[s.pos[i]] !== k) continue;
    const f = clubInfo(world, s.club[i]);
    if (!f || f.lc.rep > rep + 3 || world.clubs[s.club[i]]) continue;
    const fee = price(world, i, rep);
    if (fee === null || fee > club.fin.tBudget) continue;
    const p = read(world, i), d = rules.demand(p);
    if (!d || d.wage > room || !rules.ok(p)) continue;
    const v = p.ovr - Math.max(0, p.age - 29) * 1.5 - fee / Math.max(1, club.fin.tBudget) * 3;
    if (v > bs) { bs = v; best = { i, p, fee, d, f }; }
  }
  if (!best) return null;
  release(world, best.i, best.fee, club.name);
  world.wp.owe = (world.wp.owe || 0) + 1;
  return best;
}
let bought = { ix: null };
// He leaves his results-level club for a club in full detail (which registers him itself).
function release(world, i, fee, to) {
  const s = world.wp, f = clubInfo(world, s.club[i]), p = read(world, i);
  f.lc.bal += fee; f.lc.tb = (f.lc.tb || 0) + Math.round(fee * 0.5);
  drop(world, i);
  refresh(world, f.code, f.lc);
  if (fee) bigMove(world, playerName(p), p.id, f.lc.name, to, fee);
}

// A results-level club that would pay for one of our players, brought into full detail (promote) to make its offer.
export function suitor(world, p, min, promote) {
  if (!world.wp || !promote) return null;
  const pool = [];
  eachClub(world, (lc, code) => { if (lc.rep !== undefined && !lc.ban && lc.bal > 0 && lc.tb >= min && Math.abs(p.ovr - lc.rep - 1) <= 4 && windowOpen(code, world.date) && !CFG[code].roster && lc.wb * 1.05 - wages(world, lc.id) >= marketWage(p) * wealth(lc)) pool.push({ lc, code }); });
  for (let g = 0; g < 5 && pool.length; g++) {
    const o = pick(pool);
    if (foreignRoom(o.code, o.lc, squadSlots(world, o.lc.id).map(j => row(world, j)), p)) return promote(world, o.code, o.lc.id);
  }
  return null;
}

// ---------- Looking things up ----------

// The leading scorers among clubs in a country that pass a test, from both kinds of squad.
export function scorers(world, L, test, n = 10, by = 'g') {
  const s = world.wp, out = [];
  for (const lc of Object.values(L.clubs)) {
    if (!test(lc.id)) continue;
    const c = world.clubs[lc.id];
    if (c) { for (const id of c.squad) { const p = world.players[id]; if (p && p.st && (by === 'g' ? p.st.g : p.st.a)) out.push({ full: true, id, name: playerName(p), club: c.name, g: p.st.g, a: p.st.a, ap: p.st.apps }); } }
    else if (s) for (const i of squadSlots(world, lc.id)) if (by === 'g' ? s.g[i] : s.as[i]) out.push({ i, id: s.id[i], name: `${s.names[s.f[i]]} ${s.names[s.l[i]]}`, club: lc.name, g: s.g[i], a: s.as[i], ap: s.ap[i] });
  }
  return out.sort((x, y) => (by === 'g' ? y.g - x.g || y.a - x.a : y.a - x.a || y.g - x.g) || x.ap - y.ap).slice(0, n);
}
// The clubs that have most of a nation's better players, for a national team manager: [{ code, lc, n }].
export function clubsWith(world, nat, min, n) {
  const s = world.wp, by = new Map();
  if (!s) return [];
  const k = rt(world).names.get(nat);
  if (k === undefined) return [];
  for (let i = 0; i < s.n; i++) if (s.id[i] && s.club[i] && s.ovr[i] >= min && (s.nat[i] === k || s.nat2[i] === k)) by.set(s.club[i], (by.get(s.club[i]) || 0) + (s.ovr[i] - min + 2));
  return [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, w]) => ({ ...clubInfo(world, id), w }));
}
// Every tracked player who passes a quick test on his slot, as light rows.
export function find(world, test, limit, sort) {
  const s = world.wp, out = [];
  if (!s) return out;
  for (let i = 0; i < s.n; i++) if (s.id[i] && test(s, i)) out.push(i);
  out.sort(sort || ((a, b) => s.ovr[b] - s.ovr[a]));
  out.total = out.length;
  const cut = out.slice(0, limit).map(i => read(world, i));
  cut.total = out.length;
  return cut;
}
export const attrAt = (s, i, key) => s.at[i * NA + ATTR_ORDER.indexOf(key)] / 2;
export const posAt = (s, i) => [POS_ORDER[s.pos[i]], s.pos2[i] ? POS_ORDER[s.pos2[i] - 1] : null];
export const leagueOf = (world, cid) => { const f = cid ? clubInfo(world, cid) : null; return f ? f.code : null; };
export const trackedClubName = clubName;
// Players good enough for the world awards, with a way to write back what they win.
export function stars(world, min, young) {
  const s = world.wp, out = [];
  if (!s) return out;
  for (let i = 0; i < s.n; i++) {
    if (!s.id[i] || !s.club[i] || s.ovr[i] < min || (young && s.age[i] > 21)) continue;
    const f = clubInfo(world, s.club[i]);
    if (!f) continue;
    out.push({ p: read(world, i), club: { id: f.lc.id, name: f.lc.name, abroad: f.code, lt: f.lc.t, str: f.lc.str }, q: levelNow(world, f.code, f.lc.t) });
  }
  return out;
}
export function honour(world, p) {
  const i = world.wp && rt(world).slot.get(p.id);
  if (i === undefined || i === false) return;
  const x = world.wp.x[p.id] = world.wp.x[p.id] || {};
  if (p.aw) x.aw = p.aw; if (p.prest) x.prest = p.prest;
}

// The rest of the game reaches these through hooks (lite.js, continental.js and season.js load before this file).
hooks.track = { guestSquad, guestBack, trackCountry, trackSeason, penalties, played, isTracked: (w, id) => squadSlots(w, id).length > 0 };
