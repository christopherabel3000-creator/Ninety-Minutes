// Countries run in full detail abroad. A results-level country is brought up to full detail when the user takes
// a job there: every club in its modelled levels gets a generated squad, staff, a stadium, finances, a board
// and a manager, kept in world.clubs under the same id as in the country's results-level data. The country's own
// schedule stays in charge (its real formats: split seasons, conferences, play-offs, cups); its matches are
// played from the full squads, and ours on the match day screen.
//
// A full club abroad has abroad: country code; tier is the English level whose standard is closest (used for
// money, crowds, staff and squad sizes), and slot -1 keeps it out of every English division.
import { initTraining } from './homegrown.js';
import { assignDual } from './dual.js';
import { homeNat, homeNats, roomFor } from './foreign.js';
import { CFG, liteHooks, liteTable, overallDiv, zoneFor } from './lite.js';
import { leagueTarget } from './board.js';
import { COUNTRY } from './world.js';
import { makePlayer, squadTemplate, clubStrength } from './players.js';
import { namesFor, langGroup } from './data/names2.js';
import { randomFormation } from './tactics.js';
import { setupClub, homeGate, fansAfterMatch, leaguePrize, payPrize } from './club.js';
import { initFinances, initialContract, setBudgets } from './money.js';
import { boardAfterMatch, makeAIManager, salaryFor, levelRep, leaveJob, abroadHooks, badgeOk } from './manager.js';
import { playFast } from './match.js';
import { afterMatch } from './squad.js';
import { tieLeg } from './ko.js';
import { confOf, confCountries } from './continental.js';
import { rand, normal, pick, chance, shuffle } from './rng.js';
import { NATION } from './data/nations.js';
import { eligible, natElo, eloOvr } from './national.js';
import { bTeamLite, recallAll } from './bteam.js';
import { hooks } from './hooks.js';
import { bumpStand, addXp, ensureAbilities } from './ability.js';
import { startClubsAbroad, startThreshold } from './manager.js';
import { takeSquad, keepSquad, clubsWith, destinations } from './track.js';
import { endLoan } from './transfers.js';

const D = 0, H = 1, A = 2, HG = 3;
let W = null; // the world, for the lite hooks

export const isAbroad = c => !!(c && c.abroad);
// The English level whose quality is closest to a country's level.
export function econTier(code, t) {
  const q = CFG[code].tiers[Math.min(t, CFG[code].tiers.length - 1)].quality;
  let best = 0;
  COUNTRY.tiers.forEach((tr, i) => { if (Math.abs(tr.quality - q) < Math.abs(COUNTRY.tiers[best].quality - q)) best = i; });
  return best;
}
export function fullCountries(world) { return Object.keys(world.full || {}); }
export function isFull(world, code) { return code === 'ENG' || !!(world.full && world.full[code]); }

// Bring a country up to full detail (once).
export function promoteCountry(world, code) {
  world.full = world.full || {};
  if (world.full[code] || !world.lite.c[code]) return;
  world.full[code] = { since: world.date };
  const L = world.lite.c[code], n = CFG[code].tiers.length;
  for (const lc of Object.values(L.clubs)) if (lc.t < n) makeFullClub(world, code, lc);
  attach(world);
  syncStrength(world, code);
}

// Facilities, the stadium and building work survive a club's return to results level, and come back with it.
function keepBuilt(world, c) {
  const L = world.lite && world.lite.c[c.abroad], lc = L && L.clubs[c.id];
  if (lc) lc.keep = { fac: { ...c.facilities }, cap: c.stadium && c.stadium.cap, projects: (c.projects || []).map(p => ({ ...p })) };
}
function restoreBuilt(world, club, lc) {
  const k = lc.keep;
  if (!k) return;
  club.facilities = { ...club.facilities, ...k.fac };
  if (k.cap) club.stadium.cap = k.cap;
  club.projects = [];
  for (const p of k.projects || []) {
    if (world.date < p.done) club.projects.push(p);
    else if (p.kind === 'stadium') club.stadium.cap += Math.round(Math.max(1000, club.stadium.cap * 0.2) / 100) * 100;
    else club.facilities[p.kind] = Math.min(20, (club.facilities[p.kind] || 1) + (p.step || 1));
  }
}

function makeFullClub(world, code, lc) {
  if (world.clubs[lc.id]) return world.clubs[lc.id];
  const tier = econTier(code, lc.t);
  const club = {
    id: lc.id, name: lc.name, town: lc.dtown || lc.town, lat: lc.lat, lon: lc.lon, size: lc.size, rep: lc.str,
    tier, slot: -1, abroad: code, lt: lc.t, squad: [], hist: [], str: lc.str, formation: randomFormation(),
    ...(lc.pa ? { pa: lc.pa } : {}),
  };
  if (lc.rep !== undefined) club.rep = lc.rep;
  if (lc.own) club.own = lc.own;
  if (lc.s0 !== undefined) club.s0 = lc.s0;
  world.clubs[club.id] = club;
  const pool = namesFor(code);
  const size = COUNTRY.tiers[tier].squad;
  // The club's real players come with it (track.js); only a club that never had a squad gets a new one.
  const real = takeSquad(world, lc.id);
  if (real) for (const p of real) { p.club = club.id; club.squad.push(p.id); }
  else for (const pos of squadTemplate(size)) {
    // Mostly home players, a few from abroad (named from the same pool: a simplification).
    const p = makePlayer(world, club.id, lc.str, pos);
    // Foreigners only while the country's quota has room.
    const away = pick(['ESP', 'BRA', 'ARG', 'FRA', 'NGA', 'POR', 'COL', 'SEN', 'GHA', 'URU'].filter(n => !homeNats(code).includes(n)));
    p.nat = rand() < 0.15 && roomFor(world, club, away, p.age, p.pos) ? away : homeNat(code);
    assignDual(p);
    initTraining(world, p, club);
    const pl = homeNats(code).includes(p.nat) ? pool : namesFor(p.nat);
    p.f = pick(pl.first); p.l = pick(pl.last);
    club.squad.push(p.id);
  }
  setupClub(world, club);
  restoreBuilt(world, club, lc);
  initFinances(world, club);
  const ranked = club.squad.map(id => world.players[id]).sort((a, b) => b.ovr - a.ovr);
  if (!real) ranked.forEach((p, i) => initialContract(world, p, club, i, ranked.length));
  if (real) { if (lc.bal !== undefined) { club.fin.bal = lc.bal; setBudgets(world, club); } }
  const tot = ranked.reduce((a, p) => a + p.con.wage, 0);
  const k = real ? 1 : Math.min(1.8, (club.fin.wBudget * (0.85 + rand() * 0.1)) / Math.max(1, tot));
  if (!real) ranked.forEach(p => { p.con.wage = Math.max(100, Math.round(p.con.wage * k / 50) * 50); });
  club.mgr = makeAIManager(world, 30 + (lc.str - 50) * 1.2 + normal() * 6);
  club.board = { conf: 55 + rand() * 20, obj: null, objPos: 0 };
  club.mgrSalary = salaryFor(world, club, club.mgr.rep);
  setAbroadObjective(world, club);
  return club;
}

// The results-level strength of a full club follows its squad.
export function syncStrength(world, code) {
  const L = world.lite.c[code];
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    if (c && c.abroad === code) { c.str = clubStrength(world, c); lc.str = c.str; lc.name = c.name; }
  }
}

// A club's players go back to the worldwide store with it: loans are settled first, and the academy is let go.
function leaveDetail(world, c) {
  for (const id of c.squad.slice()) {
    const p = world.players[id];
    if (!p || !p.loan) continue;
    if (world.clubs[p.loan.from]) { delete p.loan.opt; endLoan(world, p); } else delete p.loan;
  }
  for (const id of (c.loanedOut || []).slice()) {
    const p = world.players[id];
    if (p && p.loan && p.loan.from === c.id) { delete p.loan.opt; endLoan(world, p); }
  }
  const L = world.lite.c[c.abroad];
  keepSquad(world, c, L && L.clubs[c.id]);
  for (const id of [...c.squad, ...(c.academy || [])]) { const p = world.players[id]; if (p && p.club === c.id) delete world.players[id]; }
  c.squad = [];
}

// Take a country back to results level (used for the new career screen's preview of a country's jobs).
export function demoteCountry(world, code) {
  if (!world.full || !world.full[code]) return;
  for (const c of Object.values(world.clubs)) {
    if (c.abroad !== code) continue;
    keepBuilt(world, c);
    leaveDetail(world, c);
    if (c.mgr && c.mgr.ai) world.aiMgrs.push(c.mgr);
    delete world.clubs[c.id];
  }
  delete world.full[code];
  // Nothing may point at the clubs that have gone.
  world.vacancies = (world.vacancies || []).filter(v => world.clubs[v.club]);
  world.mgrOffers = (world.mgrOffers || []).filter(o => o.lite || world.clubs[o.club]);
  for (const c of Object.values(world.clubs)) if (c.mgr && c.mgr.from && !world.clubs[c.mgr.from]) delete c.mgr.from;
}

// ---------- Single clubs in full detail ----------
// Outside the countries run in full detail, single clubs can have full squads too: every top-division club of
// our confederation while we manage a top-division club (for continental football), and clubs we scout for
// transfers. They keep their results-level league (matches played from their squads' strength).
export function promoteClub(world, code, lid, reason) {
  const L = world.lite.c[code], lc = L && L.clubs[lid];
  // A B team is brought into detail for its first team wherever it plays, even in the regional leagues.
  if (!lc || (lc.t >= CFG[code].tiers.length && reason !== 'b')) return null;
  world.partial = world.partial || {};
  const had = world.clubs[lid];
  const c = had || makeFullClub(world, code, lc);
  if (!had) { c.partial = true; syncOne(world, c, lc); }
  if (c.partial) world.partial[lid] = { code, reason: world.partial[lid] && world.partial[lid].reason === 'scout' && reason === 'top' ? 'scout' : reason, since: world.date };
  return c;
}
export function demoteClub(world, lid) {
  const c = world.clubs[lid];
  if (c && c.partial && c.id !== world.followed) {
    keepBuilt(world, c);
    leaveDetail(world, c);
    if (c.mgr && c.mgr.ai) world.aiMgrs.push(c.mgr);
    delete world.clubs[lid];
    world.vacancies = (world.vacancies || []).filter(v => world.clubs[v.club]);
    world.offers = (world.offers || []).filter(o => world.clubs[o.from] || !o.from);
    world.scouting = (world.scouting || []).filter(x => world.players[x.pid]);
  }
  if (world.partial) delete world.partial[lid];
}
function syncOne(world, c, lc) { c.str = clubStrength(world, c); lc.str = c.str; lc.name = c.name; }
// Our confederation's top-division clubs in full detail while we manage a top-division club.
export function continentalDetail(world) {
  const c = world.followed && world.clubs[world.followed];
  const code = c ? (c.abroad || 'ENG') : null;
  const top = c && (c.abroad ? c.lt === 0 : c.tier === 0);
  // A national team manager sees every country's top division in full detail (to pick players from anywhere).
  const conf = world.mgr && world.mgr.nt ? 'ALL' : top ? confOf(code) : null;
  if (world.topConf !== conf) {
    // Drop the previous confederation's clubs (scouted clubs stay).
    for (const [lid, x] of Object.entries(world.partial || {})) if (x.reason === 'top') demoteClub(world, +lid);
    world.topConf = conf;
  }
  if (!conf) return;
  for (const k of conf === 'ALL' ? Object.keys(CFG) : confCountries(conf)) {
    if (k === 'ENG' || !world.lite.c[k] || (world.full && world.full[k])) continue;
    for (const lc of Object.values(world.lite.c[k].clubs)) if (lc.t === 0 && !world.clubs[lc.id]) promoteClub(world, k, lc.id, 'top');
  }
}
// ---------- Our B team ----------
// While we manage a club with a B team, the B team is in full detail (reason 'b') so players can move between
// the sides. When we leave, players we sent down come back and it returns to results level.
export function bTeamDetail(world) {
  const c = world.followed && world.clubs[world.followed];
  const bx = bTeamLite(world, c), lc = bx && bx.lc;
  for (const [lid, x] of Object.entries(world.partial || {})) {
    if (x.reason !== 'b' || (lc && +lid === lc.id)) continue;
    const b = world.clubs[lid], L = world.lite.c[x.code], blc = L && L.clubs[lid];
    const parent = blc && world.clubs[blc.pa];
    if (parent) recallAll(world, parent, true);
    demoteClub(world, +lid);
  }
  if (lc && !world.clubs[lc.id]) promoteClub(world, bx.code, lc.id, 'b');
}

// ---------- A national manager's players abroad ----------
// National squads are picked from clubs in full detail. While we manage a nation short of such players, the clubs
// that have the most of its better players are brought up to detail (reason 'nt'), at most 24; they go back to
// results level, players and all, when the job ends.
const NT_MAX = 24;
export function nationalDetail(world) {
  const code = world.mgr && world.mgr.nt ? world.mgr.nt.code : null;
  if (world.ntPool !== code) {
    for (const [lid, x] of Object.entries(world.partial || {})) if (x.reason === 'nt') demoteClub(world, +lid);
    world.ntPool = code;
    tidySquads(world);
  }
  if (!code || !world.lite) return;
  const std = eloOvr(natElo(world, code));
  const have = eligible(world, code).filter(p => p.ovr >= std - 8).length;
  const nt = Object.values(world.partial || {}).filter(x => x.reason === 'nt').length;
  if (have >= 35 || nt >= NT_MAX) return;
  // Candidate clubs, closest to the nation's standard first.
  const opts = [];
  const add = (k, lc, own) => { if (!world.clubs[lc.id] && lc.t < CFG[k].tiers.length) opts.push({ k, lc, own, d: Math.abs((lc.str || 50) - (std - 3)) + (own ? -3 : 0) + rand() * 4 }); };
  // The clubs that really have the most of the nation's better players.
  const real = clubsWith(world, code, std - 9, 12).filter(x => !world.clubs[x.lc.id] && !(world.full && world.full[x.code]));
  if (real.length) for (const x of real.slice(0, Math.min(6, NT_MAX - nt))) promoteClub(world, x.code, x.lc.id, 'nt');
  else for (const k of Object.keys(world.lite.c)) {
    if (world.full && world.full[k]) continue;
    const own = homeNats(k).includes(code), dest = destinations(code).includes(k);
    if (!own && !dest) continue;
    for (const lc of Object.values(world.lite.c[k].clubs)) if (lc.t >= 1 && (own || lc.t === 1)) add(k, lc, own);
  }
  opts.sort((a, b) => a.d - b.d);
  // Top divisions abroad are already in detail: a few of the nation's players join the clubs nearest its standard.
  const tops = Object.values(world.clubs).filter(c => c.partial && c.abroad && destinations(code).includes(c.abroad) && !(c.ntAdd && c.ntAdd[code]))
    .map(c => ({ c, d: Math.abs((c.str || 50) - std) + rand() * 3 })).sort((a, b) => a.d - b.d).slice(0, 8);
  if (!real.length) for (const { c } of tops) addNationals(world, c, code, 2);
  for (const o of opts.slice(0, Math.min(6, NT_MAX - nt))) {
    promoteClub(world, o.k, o.lc.id, 'nt');
  }
}
function addNationals(world, c, code, n) {
  const pool = namesFor(code);
  c.ntAdd = c.ntAdd || {};
  c.ntAdd[code] = true;
  for (let i = 0; i < n; i++) {
    const p = makePlayer(world, c.id, c.str + normal() * 2, pick(squadTemplate(20)));
    p.nat = code; p.nat2 = null; assignDual(p);
    p.f = pick(pool.first); p.l = pick(pool.last);
    initTraining(world, p, c);
    c.squad.push(p.id);
    initialContract(world, p, c, Math.floor(c.squad.length / 2), c.squad.length);
  }
}
// National squads lose players whose clubs went back to results level.
function tidySquads(world) {
  if (!world.intl || !world.intl.squads) return;
  for (const sq of Object.values(world.intl.squads)) { sq.pids = sq.pids.filter(id => world.players[id]); if (sq.auto) sq.auto = sq.auto.filter(id => world.players[id]); }
  for (const k of Object.keys(world.intl.picks || {})) if (world.intl.picks[k]) world.intl.picks[k] = world.intl.picks[k].filter(id => world.players[id]);
}

// Scouted clubs: at most 20, the oldest dropped first.
export function scoutClub(world, code, lid) {
  const c = promoteClub(world, code, lid, 'scout');
  const sc = Object.entries(world.partial || {}).filter(([, x]) => x.reason === 'scout').sort((a, b) => a[1].since - b[1].since);
  while (sc.length > 20) demoteClub(world, +sc.shift()[0]);
  return c;
}
hooks.scoutClub = scoutClub;
// Weekly: strengths follow squads; clubs that left the top division (or joined it) change detail.
export function partialWeek(world) {
  continentalDetail(world);
  bTeamDetail(world);
  nationalDetail(world);
  for (const [lid, x] of Object.entries(world.partial || {})) {
    const c = world.clubs[lid], L = world.lite.c[x.code], lc = L && L.clubs[lid];
    if (!c || !lc) { delete world.partial[lid]; continue; }
    if (lc.t !== c.lt) { c.lt = lc.t; c.tier = econTier(x.code, Math.min(lc.t, CFG[x.code].tiers.length - 1)); }
    if (x.reason === 'top' && lc.t !== 0) { demoteClub(world, +lid); continue; }
    if (x.reason === 'b' && lc.t >= CFG[x.code].tiers.length) c.tier = econTier(x.code, CFG[x.code].tiers.length - 1);
    syncOne(world, c, lc);
  }
}

// ---------- Jobs abroad ----------
// The language a country's board and players expect (English-speaking countries need none).
const LANG_NAME = { ES: 'Spanish', PT: 'Portuguese', FR: 'French', IT: 'Italian', DE: 'German', NL: 'Dutch', AR: 'Arabic', JA: 'Japanese', TR: 'Turkish', SL: 'Polish', NO: 'Swedish', RU: 'Russian', KO: 'Korean', ZH: 'Mandarin' };
export function languageOf(code) { return code === 'ENG' ? null : LANG_NAME[langGroup(code)] || null; }
hooks.languageOf = languageOf;
// The real strength of a club's own level, and how far its clubs spread around it.
const ownTier = c => CFG[c.abroad].tiers[Math.min(c.lt ?? 0, CFG[c.abroad].tiers.length - 1)];
hooks.levelQuality = c => ((c.lt ?? 0) >= CFG[c.abroad].tiers.length && CFG[c.abroad].feeder ? CFG[c.abroad].feeder.quality : ownTier(c).quality);
hooks.levelName = c => `${ownTier(c).name} (${CFG[c.abroad].name})`;
hooks.levelCount = c => CFG[c.abroad].tiers.length;
hooks.levelSpread = c => ownTier(c).spread ?? 2.5;
const speaks = (m, code) => { const l = languageOf(code); return !l || m.langs.includes(l); };
// A club's details for the career page, whether in full detail or at results level.
export function jobClub(world, id, code) {
  if (world.clubs[id]) return world.clubs[id];
  const lc = world.lite.c[code].clubs[id];
  return { id, name: lc.name, abroad: code, lt: lc.t, tier: econTier(code, lc.t), lite: true };
}
// Each week a few clubs in results-level countries look for a manager; boards that like the look of you call.
// Applications are decided against the other candidates. A board that has to talk through an interpreter is
// less keen: not speaking the language costs some reputation in their eyes.
export function abroadWeek(world) {
  world.abroadVac = (world.abroadVac || []).filter(v => world.lite.c[v.code] && world.lite.c[v.code].clubs[v.club] && !(world.full && world.full[v.code] && !world.clubs[v.club]));
  const m = world.mgr;
  const codes = Object.keys(world.lite.c).filter(c => !(world.full && world.full[c]));
  if (world.abroadVac.length < 14 && codes.length && chance(0.7)) {
    const code = pick(codes), L = world.lite.c[code], n = CFG[code].tiers.length;
    const cands = Object.values(L.clubs).filter(c => c.t < n && !world.abroadVac.some(v => v.club === c.id));
    if (cands.length) { const c = pick(cands); world.abroadVac.push({ club: c.id, code, opened: world.date, decide: world.date + 21 + Math.floor(rand() * 21) }); }
  }
  for (const v of world.abroadVac.slice()) {
    const c = jobClub(world, v.club, v.code), lang = speaks(m || { langs: [] }, v.code) ? 0 : 6;
    if (m && m.club !== v.club && !world.mgrOffers.some(o => o.club === v.club) && badgeOk(m, c.tier)) {
      const fit = m.rep - lang - (levelRep(c.tier) - 10);
      if (fit > -4 && chance(Math.min(0.3, 0.03 + fit * 0.01) * (m.agent ? 1.6 : 1))) {
        world.mgrOffers.push({ club: v.club, code: v.code, lite: true, salary: Math.round(salaryFor(world, c, m.rep) * (m.agent ? 1.15 : 1) / 50) * 50, years: 2 + (fit > 10 ? 1 : 0), expires: world.date + 10 });
        world.news.unshift({ d: world.date, text: `${c.name} (${CFG[v.code].name}) have approached you about becoming their manager. See the Career page.` });
      }
    }
    if (world.date < v.decide) continue;
    if (m && m.applied.includes(v.club) && badgeOk(m, c.tier)) {
      const us = m.rep - lang + normal() * 6, them = levelRep(c.tier) + normal() * 6;
      m.applied = m.applied.filter(x => x !== v.club);
      if (us >= them) {
        world.mgrOffers.push({ club: v.club, code: v.code, lite: true, salary: salaryFor(world, c, m.rep), years: 2, expires: world.date + 7, applied: true });
        world.news.unshift({ d: world.date, text: `${c.name} (${CFG[v.code].name}) have offered you the manager's job after your interview. See the Career page.` });
        v.decide = world.date + 8;
        continue;
      }
      world.news.unshift({ d: world.date, text: `${c.name} (${CFG[v.code].name}) have appointed someone else after your interview.` });
    }
    world.abroadVac = world.abroadVac.filter(x => x !== v);
  }
}
// Taking a job in a results-level country brings it up to full detail.
export function prepareJob(world, o) {
  if (o.lite) { promoteCountry(world, o.code); world.abroadVac = (world.abroadVac || []).filter(v => v.club !== o.club); }
}
// After taking a job: keep full detail for the last two countries we have managed in (England always stays).
function tookJob(world, club) {
  const code = club.abroad || 'ENG';
  world.mgrCountries = [code, ...(world.mgrCountries || []).filter(c => c !== code)];
  const keep = new Set(world.mgrCountries.slice(0, 2));
  for (const c of Object.keys(world.full || {})) if (!keep.has(c)) demoteCountry(world, c);
  continentalDetail(world);
}
// The clubs a new manager can start at in a country, which is brought into full detail: only clubs no stronger
// than a typical National Conference side (see startClubsAbroad).
export function abroadStartClubs(world, code) {
  const elig = new Set(startClubsAbroad(world, CFG)[code] || []);
  // Only one or two clubs were weak enough and a season has been played since: the country's weakest club.
  if (!elig.size) {
    const low = Object.values(world.lite.c[code].clubs).filter(c => c.t < CFG[code].tiers.length && !c.pa).sort((a, b) => a.str - b.str)[0];
    if (low) elig.add(low.id);
  }
  promoteCountry(world, code);
  // Every club's strength is known now, so the boards can judge where they stand.
  for (const c of Object.values(world.clubs)) if (c.abroad === code) setAbroadObjective(world, c);
  const lim = startThreshold(world);
  const all = Object.values(world.clubs).filter(c => c.abroad === code && elig.has(c.id)).sort((a, b) => a.str - b.str);
  // In full detail a club's rating is worked out from its real squad and can come out a little different; leave
  // out any that come out clearly above the line.
  const ok = all.filter(c => c.str <= lim + 2.5);
  return (ok.length ? ok : all.slice(0, 1)).map(c => c.id);
}

// ---------- Our club's matches ----------

// Is this our club's match, still to be played on the match day screen?
function held(L, h, a, day) {
  const world = W;
  if (!world || !world.full || !world.full[L.code]) return false;
  const me = world.followed;
  if (h !== me && a !== me) return false;
  if (L.release === day) return false;
  return day >= world.date;
}
// Every match in a full country is played from the squads; ours with the result from the match day screen.
function play(L, h, a, neutral, ko) {
  const world = W;
  if (!world || !world.full || !world.full[L.code]) return null;
  const ch = world.clubs[h], ca = world.clubs[a];
  if (!ch || !ca || ch.abroad !== L.code || ca.abroad !== L.code) return null;
  let res;
  const o = L.ovr;
  if (o && o.h === h && o.a === a) { res = o.result; L.ovr = null; }
  else res = playFast(world, h, a, { tier: COUNTRY.tiers[ch.tier], neutral, knockout: ko || null, league: !ko });
  afterMatch(world, res, h, a, ch.tier, false, !ko);
  // Gate receipts, the supporters and the board follow every match, as in England.
  if (!neutral) homeGate(world, h, a);
  const w = res.winner ?? (res.hg > res.ag ? 0 : res.ag > res.hg ? 1 : null);
  fansAfterMatch(world, h, w === 0, w === 1); fansAfterMatch(world, a, w === 1, w === 0);
  if (!ko) { boardAfterMatch(world, h, w === 0, w === null, w === 1); boardAfterMatch(world, a, w === 1, w === null, w === 0); }
  // Keep strengths current through the season.
  ch.str = clubStrength(world, ch); ca.str = clubStrength(world, ca);
  L.clubs[h].str = ch.str; L.clubs[a].str = ca.str;
  const out = { hg: res.hg, ag: res.ag, et: res.et, pens: res.pens, winner: res.winner };
  return out;
}

// Our club's match on a day, for the match day screen.
export function liteUserMatch(world, day) {
  const id = world.followed, c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  const tier = COUNTRY.tiers[c.tier];
  for (const d of L.divs) {
    const f = d.fx.find(x => x[D] === day && x[HG] < 0 && (x[H] === id || x[A] === id));
    if (f) return { day, h: f[H], a: f[A], neutral: false, knockout: null, label: d.name, tier, lite: c.abroad };
  }
  for (const K of L.ko) {
    if (K.done) continue;
    if (K.gfx) { const f = K.gfx.find(x => x[D] === day && x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) return { day, h: f[H], a: f[A], neutral: false, knockout: null, label: K.label, tier, lite: c.abroad }; }
    const R = K.rounds[K.r];
    if (!R || R.days[K.leg] !== day) continue;
    const t = R.ties.find(x => !x.winner && (x.h === id || x.a === id));
    if (!t) continue;
    const lg = tieLeg(t, K.leg, (K.ruleByRound && K.ruleByRound[K.r]) || K.rule || {});
    if (lg) return { day, h: lg.host, a: lg.away, neutral: lg.neutral, knockout: lg.ko, label: `${K.label}, ${R.name.toLowerCase()}${R.days.length > 1 ? (K.leg ? ', second leg' : ', first leg') : ''}`, tier, lite: c.abroad };
  }
  for (const cup of L.cups) {
    if (cup.done) continue;
    const R = cup.rounds[cup.r];
    if (!R || R.days[cup.leg] !== day) continue;
    const t = R.ties.find(x => !x.winner && (x.h === id || x.a === id));
    if (!t) continue;
    const lg = tieLeg(t, cup.leg, {});
    if (lg) return { day, h: lg.host, a: lg.away, neutral: lg.neutral, knockout: lg.ko, label: `${cup.name}, ${R.name.toLowerCase()}`, tier, lite: c.abroad, cup: true };
  }
  return null;
}
// The next day our club plays at home in a full country.
export function nextLiteUserDay(world) {
  const id = world.followed, c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  let best = null;
  const take = d => { if (d !== undefined && d !== null && d >= world.date && (best === null || d < best)) best = d; };
  for (const d of L.divs) { const f = d.fx.find(x => x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) take(f[D]); }
  for (const K of L.ko) {
    if (K.done) continue;
    if (K.gfx) { const f = K.gfx.find(x => x[HG] < 0 && (x[H] === id || x[A] === id)); if (f) take(f[D]); }
    const R = K.rounds[K.r];
    if (R && R.ties.some(t => !t.winner && (t.h === id || t.a === id))) take(R.days[K.leg]);
  }
  for (const cup of L.cups) { const R = !cup.done && cup.rounds[cup.r]; if (R && R.ties.some(t => !t.winner && (t.h === id || t.a === id))) take(R.days[cup.leg]); }
  return best;
}
// Play our match (and the rest of the day) after the match day screen.
export function liteMatchDay(world, day, override, step) {
  const c = world.clubs[world.followed];
  if (!c || !c.abroad) return;
  const L = world.lite.c[c.abroad];
  L.release = day;
  L.ovr = override && override.result ? { h: override.h, a: override.a, result: override.result } : null;
  step(world, L, day);
  L.release = null; L.ovr = null;
}

// ---------- League position and the board ----------

export function liteDivOf(world, id) {
  const c = world.clubs[id];
  if (!c || !c.abroad) return null;
  const L = world.lite.c[c.abroad];
  return L.divs.find(d => d.st[id] && !d.annual) || null;
}
export function abroadPosition(world, id) {
  const c = world.clubs[id], L = world.lite.c[c.abroad], d = liteDivOf(world, id);
  if (!d) return null;
  // North American league: the place in the one table of all its clubs.
  // Its division's Division Series standings are given as well.
  const mls = !!CFG[c.abroad].mls, all = mls ? overallDiv(L) : d;
  const rows = liteTable(L, all), r = rows.find(x => x.id === id);
  const ser = mls ? liteTable(L, d, true).find(x => x.id === id) : null;
  return r ? { pos: r.pos, n: rows.length, played: r.p, pts: r.pts, div: all, row: r, ser: ser && { pos: ser.pos, n: d.clubs.length, pts: ser.pts, played: ser.p, name: d.name.split(', ').pop() } } : null;
}
// The board's aim: by the club's standing among its league rivals.
export function setAbroadObjective(world, club) {
  const L = world.lite.c[club.abroad], C = CFG[club.abroad], tier = C.tiers[club.lt];
  if (!tier) return;
  // Judged in its own group, where the level has several; the North American league has one table of all its clubs.
  const g = tier.groups && !C.mls ? (L.clubs[club.id] || {}).g || 0 : null;
  const rivals = Object.values(L.clubs).filter(x => x.t === club.lt && (g === null || x.g === g)).sort((a, b) => b.str - a.str);
  const n = rivals.length, rank = rivals.findIndex(x => x.id === club.id) + 1;
  // The last play-off place and the last safe one, as the table marks them.
  let po = C.mls ? 16 : tier.apcl ? tier.apcl.po.n : 0, safe = n;
  if (!C.mls) for (let p = 1; p <= n; p++) {
    const z = zoneFor(L, { t: club.lt, g: g || 0, annual: !!tier.apcl }, p, n);
    if (/^play-offs|finals|^promotion play-off/i.test(z)) po = p;
    if (safe === n && /releg|play-out|pyramid/i.test(z)) safe = p - 1;
  }
  const { obj, pos } = leagueTarget({ world, code: club.abroad, top: club.lt === 0, rank, n, up: club.lt > 0 ? tier.up || 0 : 0, po, safe, overall: !!(tier.apcl || C.mls) });
  club.board.obj = obj; club.board.objPos = pos; club.board.games = 0;
}

// ---------- The hooks ----------

function seasonStart(world, L) {
  if (!world.full || !world.full[L.code]) return;
  const n = CFG[L.code].tiers.length;
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    if (lc.t < n && !c) makeFullClub(world, L.code, lc);
    else if (c) { c.lt = lc.t; c.tier = econTier(L.code, Math.min(lc.t, n - 1)); setAbroadObjective(world, c); }
  }
  syncStrength(world, L.code);
}
function seasonEnd(world, L) {
  // Every country's champions and cup winners go into the trophy record (for world awards and our career).
  const last = L.history[L.history.length - 1], q0 = CFG[L.code].tiers[0].quality;
  const lcName = id => (world.clubs[id] || L.clubs[id] || {}).name || '';
  if (last && last.champ && hooks.recTrophy) hooks.recTrophy(world, { kind: 'league', cid: last.champ, code: L.code, cname: lcName(last.champ), name: `${CFG[L.code].tiers[0].name} ${L.label}`, w: 3 * Math.max(0.1, Math.min(1.2, (q0 - 50) / 26)) });
  if (last && last.cup && hooks.recTrophy) { const cu = (CFG[L.code].cups || [])[0]; hooks.recTrophy(world, { kind: 'cup', cid: last.cup, code: L.code, cname: lcName(last.cup), name: `${(cu && cu.name) || 'Cup'} ${L.label}`, w: 1.2 * Math.max(0.1, Math.min(1.2, (q0 - 50) / 26)) }); }
  if (!world.full || !world.full[L.code]) return;
  if (hooks.seasonAwards) hooks.seasonAwards(world, L.code);
  // Each full club's season goes into its history (the results-level record has the detail).
  for (const lc of Object.values(L.clubs)) {
    const c = world.clubs[lc.id];
    const h = lc.hist[lc.hist.length - 1];
    if (c && h && h.s === L.label) c.lastLite = { s: h.s, pos: h.pos, n: h.n, div: h.div, note: h.note || '' };
    if (c && c.fin && h && h.s === L.label && h.n) payPrize(c, leaguePrize(c, h.pos, h.n));
    if (c && h && h.s === L.label && c.board && c.board.obj) judge(world, c, h, L);
  }
}
// The board's verdict on the season, as in England: confidence, reputation, and the sack for a failing manager.
function judge(world, c, h, L) {
  const note = (h.note || '').toLowerCase();
  const promoted = note.includes('promot'), relegated = note.includes('relegat'), champ = h.pos === 1 && c.lt === 0;
  const pos = h.pos, n = h.n || 1, met = pos <= c.board.objPos || promoted;
  let delta = met ? 15 : -12 - Math.max(0, pos - c.board.objPos) / n * 30;
  if (promoted) delta += 20; if (champ) delta += 15; if (relegated) delta -= 25;
  c.board.conf = Math.max(0, Math.min(100, c.board.conf * 0.6 + 24 + delta));
  const mg = c.mgr, m = world.mgr;
  if (mg) {
    const rd = (c.board.objPos - pos) / n * 10 + (promoted ? 6 : 0) + (champ ? 8 : 0) - (relegated ? 6 : 0);
    if (!mg.ai && m) {
      ensureAbilities(m);
      bumpStand(m, rd + (levelRep(c.tier) - m.stand) * 0.05, 5, 99);
      mg.rep = m.rep;
      addXp(world, (met ? 15 : 0) + (promoted ? 15 : 0) + (champ ? 20 : 0));
      if (hooks.recSeason) hooks.recSeason(world, { s: L.label, cid: c.id, club: c.name, div: `${h.div} (${CFG[c.abroad].name})`, lvl: c.lt ?? 0, pos, n, pts: h.pts || 0 });
      const hh = m.hist[m.hist.length - 1];
      if (hh) { if (champ) hh.honours.push(`${h.div} champions ${L.label}`); else if (promoted) hh.honours.push(`Promoted from ${h.div} ${L.label}`); }
      world.news.unshift({ d: world.date, text: `${c.name} finish ${pos} of ${n} in ${h.div}. The board ${met ? 'are pleased: the target was met' : 'are disappointed: the target was missed'}.` });
      if (c.board.conf < 20) leaveJob(world, 'sacked');
    } else mg.rep = Math.max(5, Math.min(99, mg.rep + rd + (levelRep(c.tier) - mg.rep) * 0.05));
  }
}
export function attach(world) {
  W = world;
  abroadHooks.objective = (w, c) => { if (!c.board.obj) setAbroadObjective(w, c); };
  abroadHooks.took = tookJob; abroadHooks.prepare = prepareJob;
  liteHooks.held = held; liteHooks.play = play; liteHooks.seasonStart = seasonStart; liteHooks.seasonEnd = seasonEnd;
}
