// Match day: team selection, the live match, and the full-time report.
import { abOf } from './ability.js';
import { notListed } from './registration.js';
import { matchLimits, limitCounts, lineupProblem } from './foreign.js';
import { uefaLeftOut } from './homegrown.js';
import { liteUserMatch, abroadPosition } from './abroad.js';
import { COUNTRY, formatDate } from './world.js';
import { divisionOf, nextPlayoffDay, tieMatch, advanceDay, prepareDay, table, D, H, A, HG } from './season.js';
import { POSITIONS, POS_ORDER, ratingAt, playerName, ATTRS, ATTR_ORDER } from './players.js';
import { FORMATIONS, FORMATION_NAMES, TACTIC_OPTIONS, autoPick, defaultTactics, benchRules , formationLabel, STYLE_OPTIONS } from './tactics.js';
import { chance } from './rng.js';
import { ROLES, rolesFor, slotRole, roleEdge, fitWord, bestRole, keySkills } from './roles.js';
import { famValue, famWord, clubSystem, playerKnows } from './familiar.js';
import { scoutReport } from './scoutreport.js';
import { createMatch, step, summary, applySubs, setFormation, shout, canSub, clock, played, ROUTINES, MARKINGS, FK_ROUTINES, aiSetPieces } from './match.js';
import { TALKS, teamTalk, harmony } from './dressing.js';
import * as sound from './sound.js';
import { available, availableFor, availabilityText, moraleWord, unavailableSet } from './squad.js';
import { ntUserMatch, ensureNtSides, ntClubId, setNtResult } from './ntplay.js';
import { userCupMatch } from './cups.js';
import { userContMatch } from './continental.js';

let X = null; // shared helpers from main.js
export function initMatchday(ctx) { X = ctx; }

const W = () => X.world();
const esc = s => X.esc(s);
const P = id => W().players[id];

export const SPEEDS = { slow: ['Slow, about 5 minutes', 3100], normal: ['Normal, about 4 minutes', 2400], quick: ['Quick, about 2 minutes', 1200], fast: ['Fast, about 1 minute', 600] };
const SHOUTS = [['encourage', 'Encourage'], ['demand', 'Demand more'], ['push', 'Push forward'], ['tight', 'Keep it tight'], ['calm', 'Calm down']];

// ---------- Finding our next match ----------

// Our side: the club we manage, or the national team (a temporary side for its matches; see ntplay.js).
// Whether the match being prepared is in a UEFA competition (then only the UEFA list can play).
let uefaNow = false;
let leagueNow = false; // a league match: players left off the league squad list cannot play
// The Tactics page: setting up the team with no match in view.
let planning = false;
const here = () => planning ? 'tactics' : 'matchday';
function curMi() {
  if (live) return live.mi;
  if (planning) { uefaNow = false; leagueNow = false; return { tier: ourClub().tier }; }
  return userMatchOn(X.nextDay());
}
function ourId() { const w = W(); return w.followed || (w.mgr && w.mgr.nt ? ntClubId(w.mgr.nt.code) : null); }
function ourClub() { return W().clubs[ourId()]; }

export function userMatchOn(day) {
  const world = W(), id = world.followed;
  if (!id && world.mgr && world.mgr.nt) {
    const mi = ntUserMatch(world, day);
    if (!mi) return null;
    ensureNtSides(world, mi);
    return { ...mi, hc: mi.h, ac: mi.a, h: ntClubId(mi.h), a: ntClubId(mi.a) };
  }
  if (!id) return null;
  leagueNow = false;
  const cm = userCupMatch(world, day, id);
  if (cm) return cm;
  const xm = userContMatch(world, day, id);
  uefaNow = !!(xm && xm.uefa);
  if (xm) { xm.cont = true; return xm; }
  const am = liteUserMatch(world, day);
  if (am) { leagueNow = !am.cup; return am; }
  leagueNow = true;
  const div = divisionOf(world, id);
  if (!div) return null;
  const tier = COUNTRY.tiers[div.t];
  const name = tier.slots[div.s].name;
  const f = div.fx.find(x => x[D] === day && x[HG] < 0 && (x[H] === id || x[A] === id));
  if (f) return { day, h: f[H], a: f[A], neutral: false, knockout: null, label: name, tier };
  const po = div.po;
  if (po && !po.winner && nextPlayoffDay(po) === day) {
    const leg = po.leg || 0;
    const t = po.rounds[po.round].find(x => x.h === id || x.a === id);
    if (t) {
      const tm = tieMatch(po, t, leg);
      const legs = po.dates[po.round].length;
      return { day, ...tm, tier, label: `${name} play-off ${po.names[po.round].toLowerCase()}${legs > 1 ? (leg ? ', second leg' : ', first leg') : ''}` };
    }
  }
  return null;
}

// ---------- Our team selection (kept between matches) ----------

export function userTeam(tier) {
  const world = W();
  const club = ourClub();
  const rules = benchRules(tier);
  let u = world.user;
  const inSquad = new Set(club.squad);
  const valid = u && u.slots && u.slots.length === 11 && u.slots.every(s => inSquad.has(s.pid)) &&
    u.bench.every(id => inSquad.has(id)) && new Set([...u.slots.map(s => s.pid), ...u.bench]).size === 11 + u.bench.length;
  if (!u) u = world.user = { formation: club.formation || '4-4-2', tactics: defaultTactics(), settings: { speed: 'normal', announce: 'all', sound: true } };
  const out = unavailableSet(world, club);
  const leftOut = uefaNow ? uefaLeftOut(world, club) : new Set();
  if (leagueNow) for (const x of notListed(world, club)) leftOut.add(x);
  for (const x of leftOut) out.add(x);
  u.changes = u.changes || [];
  if (!valid) {
    const p = autoPick(world, club, u.formation, out, rules.bench);
    u.slots = p.slots; u.bench = p.bench;
  } else {
    // Replace anyone who has become injured or suspended with the best available player for that spot.
    const used = () => new Set([...u.slots.map(s => s.pid), ...u.bench]);
    for (const s of u.slots) {
      if (!out.has(s.pid)) continue;
      const cand = club.squad.filter(id => !out.has(id) && !u.slots.some(x => x.pid === id))
        .sort((a, b) => ratingAt(P(b), s.role) - ratingAt(P(a), s.role))[0];
      if (cand) {
        u.changes.push(`${playerName(P(s.pid))} is ${P(s.pid).inj ? 'injured' : leftOut.has(s.pid) ? (uefaNow ? 'not on the UEFA list' : 'not on the league squad list') : 'suspended'}; ${playerName(P(cand))} comes in.`);
        u.bench = u.bench.filter(x => x !== cand);
        s.pid = cand;
      }
    }
    u.bench = u.bench.filter(id => !out.has(id));
    void used;
  }
  if (u.bench.length > rules.bench) u.bench.length = rules.bench;
  if (u.bench.length < rules.bench) {
    const used = new Set([...u.slots.map(s => s.pid), ...u.bench]);
    club.squad.filter(id => !used.has(id) && !out.has(id)).sort((a, b) => P(b).ovr - P(a).ovr).slice(0, rules.bench - u.bench.length).forEach(id => u.bench.push(id));
  }
  return u;
}

// The foreign-player limit, when the club's country has one.
function foreignLine(u) {
  const world = W(), club = ourClub(), L = matchLimits(world, club);
  if (!L) return '';
  const f = id => id && limitCounts(world, club, P(id));
  const on = u.slots.filter(s => f(s.pid)).length, all = on + u.bench.filter(f).length;
  const lims = [L.squad < Infinity ? `${L.squad} in the matchday squad` : '', L.pitch < L.squad ? `${L.pitch} on the pitch` : ''].filter(Boolean).join(' and ');
  return `<p>${L.hg ? 'Players who are not homegrown' : 'Foreign players'}: ${on} starting, ${all} in the squad (at most ${lims}).</p>`;
}

function pickBest(tier) {
  const world = W(), u = userTeam(tier);
  const club = ourClub();
  const out = unavailableSet(world, club);
  if (uefaNow) for (const x of uefaLeftOut(world, club)) out.add(x);
  if (leagueNow) for (const x of notListed(world, club)) out.add(x);
  const p = autoPick(world, club, u.formation, out, benchRules(tier).bench);
  u.slots = p.slots; u.bench = p.bench;
}

function setUserFormation(tier, f) {
  const u = userTeam(tier);
  u.formation = f;
  const roles = FORMATIONS[f];
  // Keep the same eleven, re-arranged for the new shape.
  const fake = { squad: u.slots.map(s => s.pid) };
  const p = autoPick(W(), fake, f, new Set(), 0);
  u.slots = p.slots.map((s, i) => ({ role: roles[i], pid: s.pid }));
}

function assign(tier, kind, index, pid) {
  const u = userTeam(tier);
  const cur = kind === 'slot' ? u.slots[index].pid : u.bench[index];
  if (cur === pid) return;
  const si = u.slots.findIndex(s => s.pid === pid), bi = u.bench.indexOf(pid);
  if (kind === 'slot') { u.slots[index].pid = pid; u.slots[index].pr = null; } else u.bench[index] = pid;
  if (si >= 0) { u.slots[si].pid = cur; u.slots[si].pr = null; }
  else if (bi >= 0) u.bench[bi] = cur;
}

// ---------- Views ----------

function posName(role) { return POSITIONS[role].name; }
// How well the chosen eleven know the chosen shape and style, and who is still learning it.
function famLine(formation, style, ids = null, trap = 'off') {
  const world = W(), c = ourClub();
  if (!c || c.nt || c.id !== world.followed) return '';
  const st = style || 'balanced', v = famValue(world, c, formation, st, ids);
  const both = p => { const k = playerKnows(world, c, p, formation, st); return (k.f + k.s) / 2; };
  const team = (v.f + v.s) / 2;
  const slow = (ids || []).map(P).filter(Boolean).map(p => [p, both(p)]).filter(([, k]) => k < Math.min(60, team - 12)).sort((a, b) => a[1] - b[1]).slice(0, 4);
  return `<p>This eleven know ${formationLabel(formation)} ${famWord(v.f)} (${Math.round(v.f)}) and the ${STYLE_OPTIONS.style.values[st][0].toLowerCase()} style ${famWord(v.s)} (${Math.round(v.s)}).${trap === 'on' ? ` They know the offside trap ${famWord(v.t)} (${Math.round(v.t)}).` : ''}${slow.length ? ` Still learning: ${slow.map(([p, k]) => `${esc(playerName(p))} (${Math.round(k)})`).join(', ')}.` : ''}${team < 55 ? ' Expect misplaced passes and gaps until they learn it.' : ''} Matches and the Tactics training focus teach them.</p>`;
}

// ---------- Saved tactics ----------
export function saveTactic(u, i) {
  u.saved = u.saved || [null, null, null];
  u.saved[i] = { name: (u.saved[i] && u.saved[i].name) || `Tactic ${i + 1}`, formation: u.formation, roles: u.slots.map(s => s.pr || null), tactics: { ...u.tactics } };
}
function applySaved(u, tier, sv) {
  setUserFormation(tier, sv.formation);
  u.tactics = { ...defaultTactics(), ...sv.tactics };
  u.slots.forEach((s, i) => { s.pr = sv.roles ? sv.roles[i] || null : null; });
}
const tacDesc = sv => `${formationLabel(sv.formation)}, ${STYLE_OPTIONS.style.values[sv.tactics.style || 'balanced'][0].toLowerCase()}`;
function savedSection(u) {
  const saved = u.saved || [null, null, null];
  return `<h4>Saved tactics</h4><ul>${[0, 1, 2].map(i => {
    const sv = saved[i];
    return `<li>${sv ? `${esc(sv.name)}: ${esc(tacDesc(sv))}. <button type="button" data-md-loadtac="${i}">Use ${esc(sv.name)}</button> ` : `Slot ${i + 1} is empty. `}<button type="button" data-md-savetac="${i}">Save the current set-up in slot ${i + 1}</button>${sv ? ` <label for="tac-name-${i}">Name</label> <input id="tac-name-${i}" data-md-tacname="${i}" value="${esc(sv.name)}" maxlength="30">` : ''}</li>`;
  }).join('')}</ul>`;
}
function liveSavedSelect(u) {
  const saved = (u.saved || []).map((sv, i) => [sv, i]).filter(([sv]) => sv);
  if (!saved.length) return '';
  return `<div><label for="live-tac">Switch to a saved tactic</label><select id="live-tac" data-md-livetac><option value="">Choose one</option>${saved.map(([sv, i]) => `<option value="${i}">${esc(sv.name)}: ${esc(tacDesc(sv))}</option>`).join('')}</select></div>`;
}

// Team style, build-up and what to do on losing the ball, each with a one-line note on the choice made.
function styleSelects(tc, idp, data) {
  return Object.entries(STYLE_OPTIONS).map(([k, o]) => {
    const cur = tc[k] || o.def;
    return `<div><label for="${idp}-${k}">${o.label}</label><select id="${idp}-${k}" ${data}="${k}" aria-describedby="${idp}-${k}-note">${Object.entries(o.values).map(([v, [name]]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${name}</option>`).join('')}</select><p id="${idp}-${k}-note">${esc(o.values[cur][1])}</p></div>`;
  }).join('');
}
// A list of the roles for a slot, each with how well this player suits it; the first is the staff's choice.
function roleSelect(p, slot, id, data) {
  const best = bestRole(p, slot.role), cur = slot.pr && ROLES[slot.pr] && ROLES[slot.pr].pos.includes(slot.role) ? slot.pr : '';
  const opt = k => `${ROLES[k].name}, fit ${fitWord(roleEdge(p, slot.role, k))}`;
  return `<label class="sr" for="${id}">Role for ${esc(playerName(p))}</label><select id="${id}" ${data}><option value="">Staff choice: ${esc(opt(best))}</option>${rolesFor(slot.role).map(k => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(opt(k))}</option>`).join('')}</select>`;
}

// ---------- Set pieces and opposition instructions ----------

export const OPP_INSTR = { '': 'No instruction', tight: 'Tight marking', close: 'Close down quickly', weak: 'Show onto his weaker foot', hard: 'Tackle hard' };
const OPP_MAX = 3;
function ourSp() {
  const world = W(), c = ourClub();
  if (c.nt) return (world.user.ntSp = world.user.ntSp || {});
  return (c.sp = c.sp || {});
}
function oppId(m) { return m.h === ourId() ? m.a : m.h; }
function oppInstr(m) {
  const u = W().user;
  if (!u.opp || u.opp.club !== oppId(m)) u.opp = { club: oppId(m), ins: {} };
  return u.opp.ins;
}
function oppEleven(m) {
  const world = W(), c = world.clubs[oppId(m)];
  return autoPick(world, c, clubSystem(world, c).f, unavailableSet(world, c), 0).slots.filter(s => s.pid);
}

function setPieceSection(squad) {
  const sp = ourSp();
  const best = (f) => squad.slice().filter(p => p.pos !== 'GK').sort((a, b) => f(b.a) - f(a.a));
  const sel = (key, label, f, what) => {
    const ps = best(f);
    return `<div><label for="sp-${key}">${label}</label><select id="sp-${key}" data-md-sp="${key}"><option value="">Best available (${esc(ps[0] ? playerName(ps[0]) : 'none')})</option>${ps.map(p => `<option value="${p.id}" ${sp[key] === p.id ? 'selected' : ''}>${esc(playerName(p))}, ${what(p.a)}</option>`).join('')}</select></div>`;
  };
  return `<h3>Set pieces</h3>
  <div class="grid">
    ${sel('cr', 'Corners and crossed free kicks', a => a.cro, a => `crossing ${Math.round(a.cro)}, passing ${Math.round(a.pas)}`)}
    ${sel('fk', 'Shots from free kicks', a => a.fin + a.cro, a => `finishing ${Math.round(a.fin)}, crossing ${Math.round(a.cro)}`)}
    ${sel('pen', 'Penalties', a => a.fin + a.cmp, a => `finishing ${Math.round(a.fin)}, composure ${Math.round(a.cmp)}`)}
    <div><label for="sp-rt">Corner routine</label><select id="sp-rt" data-md-sp="rt">${Object.entries(ROUTINES).map(([k, v]) => `<option value="${k}" ${(sp.rt || 'mixed') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div><label for="sp-fr">Free kicks in range</label><select id="sp-fr" data-md-sp="fr">${Object.entries(FK_ROUTINES).map(([k, v]) => `<option value="${k}" ${(sp.fr || 'mixed') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div><label for="sp-def">Defending corners</label><select id="sp-def" data-md-sp="def">${Object.entries(MARKINGS).map(([k, v]) => `<option value="${k}" ${(sp.def || 'mixed') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
  </div>
  <details><summary>About set pieces</summary>
  <p>Near post suits quick, sharp attackers; far post suits big, strong headers; short corners need a good passer and finishers; edge of the box needs a good shot from outside the area. Mixed is a bit of everything.</p>
  <p>Free kicks: shooting when in range suits a taker with a good shot; crossing suits big headers; working it short needs good passers. Mixed decides each time.</p>
  <p>Zonal marking is strong against far-post balls but leaves room at the near post and on the edge of the box; man-marking follows runners and short routines but loses some battles with big headers. Mixed sits between.</p>
  </details>`;
}

function talkSection() {
  const u = W().user, k = u.talk || 'none';
  return `<h3>Team talk</h3>
  <div><label for="md-talk">Before kick-off</label><select id="md-talk" data-md-talk>${Object.entries(TALKS).map(([v, t]) => `<option value="${v}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
  <p>How the players take it depends on the occasion, the mood in the squad and their personalities. You can speak to them again at half-time.</p>`;
}

function oppSection(m) {
  const world = W(), ins = oppInstr(m), c = world.clubs[oppId(m)];
  const xi = oppEleven(m);
  const n = Object.keys(ins).length;
  const st = c.sp || aiSetPieces(c);
  return `<h3>Opposition instructions</h3>
  <p>${esc(c.name)} take ${ROUTINES[st.rt || 'mixed'].toLowerCase()} corners and defend them with ${MARKINGS[st.def || 'mixed'].toLowerCase()}. You can give instructions for up to ${OPP_MAX} of their players (${n} given).</p>
  <table><caption>Their likely eleven</caption><thead><tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Rating there</th><th scope="col">Foot</th><th scope="col">Instruction</th></tr></thead>
  <tbody>${xi.map(s => { const p = P(s.pid); return `<tr><th scope="row">${esc(playerName(p))}</th><td>${posName(s.role)}</td><td>${ratingAt(p, s.role)}</td><td>${{ R: 'Right', L: 'Left', B: 'Both' }[p.foot]}</td>
  <td><label class="sr" for="opp-${p.id}">Instruction for ${esc(playerName(p))}</label><select id="opp-${p.id}" data-md-opp="${p.id}">${Object.entries(OPP_INSTR).map(([k, v]) => `<option value="${k}" ${(ins[p.id] || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>
  <details><summary>About opposition instructions</summary>
  <p>Tight marking keeps a player out of the game but pulls your shape about a little. Closing down hurries his shots and tires your players. Showing him onto his weaker foot spoils his shooting with his good foot (no use against a two-footed player). Tackling hard knocks him out of his stride but gives away more fouls and cards.</p>
  </details>`;
}

function playerOption(p, role, selected) {
  const here = ratingAt(p, role);
  const nat = p.pos === role ? 'natural position' : `natural ${posName(p.pos).toLowerCase()}`;
  return `<option value="${p.id}" ${selected ? 'selected' : ''}>${esc(playerName(p))}: ${here} here, ${nat}, condition ${Math.round(p.cond)}%</option>`;
}

function opponentNote(m) {
  const world = W(), opp = m.h === ourId() ? m.a : m.h;
  const c = world.clubs[opp];
  // The assistant compares our best eleven in each formation.
  const ours = ourClub(), u = world.user;
  const out = unavailableSet(world, ours);
  const avgFor = f => { const pk2 = autoPick(world, ours, f, out, 0); return pk2.slots.reduce((s, x) => s + (x.pid ? ratingAt(P(x.pid), x.role) : 0), 0) / 11; };
  let advice = '';
  if (u && ours.staff && ours.staff.assistant) {
    const now = avgFor(u.formation);
    let bestF = u.formation, bestV = now;
    for (const f of FORMATION_NAMES) { const v = avgFor(f); if (v > bestV + 0.8) { bestV = v; bestF = f; } }
    const a = ours.staff.assistant;
    advice = bestF !== u.formation ? ` Your assistant, ${esc(a.name)}, thinks ${bestF} suits the squad better (average ${Math.round(bestV)} against ${Math.round(now)})${famValue(world, ours, bestF, 'balanced').f < 60 ? ', but the players would have to learn it' : ''}.` : ` Your assistant, ${esc(a.name)}, is happy with ${u.formation}.`;
  }
  const mine = u && u.slots ? u.slots.filter(s => s.pid).map(s => ({ role: s.role, p: P(s.pid) })) : null;
  const rep = scoutReport(world, c, mine);
  const list = (title, l) => (l.length ? `<h4>${title}</h4><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  return `${rep ? `<h3>Scouting report: ${esc(c.name)}</h3><p>${esc(rep.play)}</p>${list('Strengths', rep.strengths)}${list('Weak spots', rep.weak)}${list('Ideas for us', rep.ideas)}` : `<p>${esc(c.name)} usually play ${c.formation}.</p>`}${advice ? `<p>${advice.trim()}</p>` : ''}`;
}

export function matchdayView() {
  const world = W();
  planning = false;
  let m = userMatchOn(X.nextDay());
  if (m && world.date < m.day) { X.withRng(() => prepareDay(world, m.day)); m = userMatchOn(m.day) || m; }
  if (!m) return `<h2>Match day</h2><p>There is no match for us on the next day of fixtures.</p><button type="button" data-nav="home">Back to home</button>`;
  const u = userTeam(m.tier);
  const home = m.h === ourId();
  const venue = m.neutral ? 'at the national stadium' : home ? 'at home' : 'away';
  const opp = home ? m.a : m.h;
  const tc = u.tactics;
  const allSquad = ourClub().squad.map(P);
  // Players barred from this competition: off the UEFA list, or off the league squad list.
  const barred = new Map();
  if (uefaNow) for (const id of uefaLeftOut(world, ourClub())) barred.set(id, 'not on the UEFA list');
  if (leagueNow) for (const id of notListed(world, ourClub())) barred.set(id, 'not on the league squad list');
  const squad = allSquad.filter(p => availableFor(ourClub(), p) && !barred.has(p.id));
  const missing = allSquad.filter(p => !availableFor(ourClub(), p) || barred.has(p.id));
  const changes = u.changes || [];
  u.changes = [];
  const { rows, benchRows, avg } = selectionRows(u, squad);
  const firstLeg = m.knockout && (m.knockout.agg[0] || m.knockout.agg[1]) ? `<p>First leg: ${esc(X.cname(m.a))} ${m.knockout.agg[1]}, ${esc(X.cname(m.h))} ${m.knockout.agg[0]}.</p>` : '';
  planning = false;
  const st = u.settings;
  return matchdayHtml(m, u, tc, venue, opp, firstLeg, changes, missing, barred, squad, rows, benchRows, avg, st);
}

function selectionRows(u, squad) {
  const rows = u.slots.map((s, i) => {
    const opts = squad.slice().sort((a, b) => ratingAt(b, s.role) - ratingAt(a, s.role)).map(p => playerOption(p, s.role, p.id === s.pid)).join('');
    return `<tr><th scope="row">${posName(s.role)}</th><td><label class="sr" for="slot-${i}">${posName(s.role)}</label><select id="slot-${i}" data-md-slot="${i}">${opts}</select></td><td>${roleSelect(P(s.pid), s, `role-${i}`, `data-md-role="${i}"`)}</td><td>${ratingAt(P(s.pid), s.role)}</td><td>${Math.round(P(s.pid).cond)}%</td><td>${moraleWord(P(s.pid).mor)}</td></tr>`;
  }).join('');
  const benchRows = u.bench.map((id, i) => {
    const opts = squad.slice().sort((a, b) => b.ovr - a.ovr).map(p => `<option value="${p.id}" ${p.id === id ? 'selected' : ''}>${esc(playerName(p))}: ${posName(p.pos).toLowerCase()}, ${p.ovr}, condition ${Math.round(p.cond)}%</option>`).join('');
    return `<tr><th scope="row">Substitute ${i + 1}</th><td><label class="sr" for="bench-${i}">Substitute ${i + 1}</label><select id="bench-${i}" data-md-bench="${i}">${opts}</select></td><td>${P(id).ovr}</td></tr>`;
  }).join('');
  const avg = Math.round(u.slots.reduce((s, x) => s + ratingAt(P(x.pid), x.role), 0) / 11);
  return { rows, benchRows, avg };
}

function tacticsControls(u, tc) {
  return `${famLine(u.formation, tc.style, u.slots.map(s => s.pid), tc.trap)}
  ${savedSection(u)}
  <div class="grid">
    <div><label for="md-formation">Formation</label><select id="md-formation" data-md-formation>${FORMATION_NAMES.map(f => `<option value="${f}" ${f === u.formation ? 'selected' : ''}>${formationLabel(f)}</option>`).join('')}</select></div>
    ${styleSelects(tc, 'md-s', 'data-md-style')}
    ${Object.entries(TACTIC_OPTIONS).map(([k, o]) => `<div><label for="md-t-${k}">${o.label}</label><select id="md-t-${k}" data-md-tactic="${k}">${o.values.map((v, i) => `<option value="${i}" ${i === tc[k] ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}
  </div>`;
}

// The Tactics page: formation, style, lineup and set pieces at any time; the set-up carries into the next match.
export function tacticsView() {
  const world = W(), club = ourClub();
  if (!club || !world.followed) return '<h2>Tactics</h2><p>You need a club to set up a team.</p>';
  planning = true;
  uefaNow = false; leagueNow = false;
  const u = userTeam(club.tier), tc = u.tactics;
  u.changes = [];
  const allSquad = club.squad.map(P);
  const squad = allSquad.filter(p => availableFor(club, p));
  const missing = allSquad.filter(p => !availableFor(club, p));
  const { rows, benchRows, avg } = selectionRows(u, squad);
  return `<h2>Tactics</h2>
  <p>Try out formations, styles and lineups at any time. Whatever you leave here is your set-up for the next match. To teach the team a new system, use the Tactics focus on the Training page.</p>
  ${missing.length ? `<p>Unavailable: ${missing.map(p => `${esc(playerName(p))} (${esc(availabilityText(p).toLowerCase())})`).join('; ')}.</p>` : ''}
  <div class="actions"><button type="button" data-md="best">Pick my best team</button> <button type="button" data-md="player-info">Compare my players' skills</button></div>
  <h3>Formation and tactics</h3>
  ${tacticsControls(u, tc)}
  <table><caption>Starting eleven, average rating in position ${avg}</caption>
  <thead><tr><th scope="col">Position</th><th scope="col">Player</th><th scope="col">Role</th><th scope="col">Rating there</th><th scope="col">Condition</th><th scope="col">Morale</th></tr></thead><tbody>${rows}</tbody></table>
  <table><caption>Substitutes: name ${u.bench.length}, use up to ${benchRules(club.tier).subs}</caption>
  <thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Rating</th></tr></thead><tbody>${benchRows}</tbody></table>
  ${setPieceSection(squad)}
  ${rolesGuide()}`;
}

// What each role does, by position, with the skills that matter most in it.
export function rolesGuide() {
  const groups = [['Goalkeepers', ['GK']], ['Centre-backs', ['CB']], ['Full-backs', ['RB']], ['Wing-backs', ['RWB']], ['Defensive midfielders', ['DM']], ['Central midfielders', ['CM']], ['Attacking midfielders', ['AM']], ['Wide midfielders and wingers', ['RM', 'RW']], ['Strikers', ['ST']]];
  const shown = new Set();
  const PLACE = { GK: 'goalkeeper', CB: 'centre-back', RB: 'full-back', LB: 'full-back', RWB: 'wing-back', LWB: 'wing-back', DM: 'defensive midfield', CM: 'central midfield', AM: 'attacking midfield', RM: 'wide midfield', LM: 'wide midfield', RW: 'wing', LW: 'wing', ST: 'striker' };
  const where = k => [...new Set(ROLES[k].pos.map(x => PLACE[x]))];
  return `<h3>Player roles</h3><p>A role changes how a player does his job and which skills count. "Fit" in each role menu says how well a player suits it.</p>` + groups.map(([name, ps]) => {
    const ks = [...new Set(ps.flatMap(x => rolesFor(x)))].filter(k => !shown.has(k));
    ks.forEach(k => shown.add(k));
    return `<h4>${name}</h4><ul>${ks.map(k => { const w = where(k); return `<li>${esc(ROLES[k].name)}: ${esc(ROLES[k].note || '')} Key skills: ${keySkills(k).map(a => ATTRS[a].toLowerCase()).join(', ')}.${w.length > 1 ? ` Can be used at ${w.join(' or ')}.` : ''}</li>`; }).join('')}</ul>`;
  }).join('');
}

function matchdayHtml(m, u, tc, venue, opp, firstLeg, changes, missing, barred, squad, rows, benchRows, avg, st) {
  return `<h2>Match day: ${esc(X.cname(m.h))} against ${esc(X.cname(m.a))}</h2>
  <p>${formatDate(m.day)}, ${esc(m.label)}, ${venue} against ${esc(X.cname(opp))}.</p>
  ${firstLeg}
  ${changes.length ? `<p>${changes.map(esc).join(' ')}</p>` : ''}
  ${missing.length ? `<p>Unavailable: ${missing.map(p => `${esc(playerName(p))} (${esc(availableFor(ourClub(), p) ? barred.get(p.id) : availabilityText(p).toLowerCase())})`).join('; ')}.</p>` : ''}
  ${opponentNote(m)}
  ${foreignLine(u)}
  <div class="actions">
    <button type="button" data-md="kickoff">Kick off</button>
    <button type="button" data-md="instant">Instant result</button>
    <button type="button" data-md="best">Pick my best team</button>
  </div>
  <h3>Formation and tactics</h3>
  ${tacticsControls(u, tc)}
  <table><caption>Starting eleven, average rating in position ${avg}</caption>
  <thead><tr><th scope="col">Position</th><th scope="col">Player</th><th scope="col">Role</th><th scope="col">Rating there</th><th scope="col">Condition</th><th scope="col">Morale</th></tr></thead><tbody>${rows}</tbody></table>
  <table><caption>Substitutes: name ${u.bench.length}, use up to ${benchRules(m.tier).subs}</caption>
  <thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Rating</th></tr></thead><tbody>${benchRows}</tbody></table>
  ${setPieceSection(squad)}
  ${oppSection(m)}
  ${talkSection()}
  <h3>Match settings</h3>
  <div class="grid">
    <div><label for="md-speed">Commentary speed</label><select id="md-speed" data-md-setting="speed">${Object.entries(SPEEDS).map(([k, v]) => `<option value="${k}" ${st.speed === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
    <div><label for="md-announce">Read out</label><select id="md-announce" data-md-setting="announce"><option value="all" ${st.announce === 'all' ? 'selected' : ''}>All commentary</option><option value="key" ${st.announce === 'key' ? 'selected' : ''}>Key moments only</option></select></div>
    <div><label><input type="checkbox" data-md-setting="sound" ${st.sound ? 'checked' : ''}> Sound effects</label></div>
    <div><label><input type="checkbox" data-md-setting="advice" ${st.advice === false ? '' : 'checked'}> Advice from your assistant during the match</label></div>
  </div>
  <button type="button" data-md="player-info">Compare my players' skills</button>`;
}

export function skillsView() {
  const world = W();
  const ps = ourClub().squad.map(P).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  const cols = ATTR_ORDER.filter(k => !['ref', 'han', 'aer', 'kic'].includes(k));
  return `<h2>Player skills</h2>
  <p><button type="button" data-md="back-selection">Back to team selection</button></p>
  <table><caption>Outfield skills, out of 100</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Position</th>${cols.map(k => `<th scope="col">${ATTRS[k]}</th>`).join('')}</tr></thead>
  <tbody>${ps.filter(p => p.pos !== 'GK').map(p => `<tr><th scope="row">${esc(playerName(p))}</th><td>${POSITIONS[p.pos].short}</td>${cols.map(k => `<td>${p.a[k]}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <table><caption>Goalkeeping skills, out of 100</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Reflexes</th><th scope="col">Handling</th><th scope="col">Command of area</th><th scope="col">Kicking</th><th scope="col">Positioning</th><th scope="col">Composure</th></tr></thead>
  <tbody>${ps.filter(p => p.pos === 'GK').map(p => `<tr><th scope="row">${esc(playerName(p))}</th><td>${p.a.ref}</td><td>${p.a.han}</td><td>${p.a.aer}</td><td>${p.a.kic}</td><td>${p.a.pos}</td><td>${p.a.cmp}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- The live match ----------

let live = null;

function ourSide() { return live.m.teams[0].club === ourId() ? 0 : 1; }

// What is at stake in our match, for the commentary: finals, continental knockouts, title races and relegation fights.
function stakesFor(world, mi) {
  const s = {}, lab = (mi.label || '').toLowerCase();
  if (/semi-final|semi final/.test(lab)) s.semi = true;
  else if (/\bfinal\b/.test(lab) && !/quarter/.test(lab)) s.final = true;
  if (mi.cont && mi.knockout) s.contko = true;
  if (mi.knockout || mi.nt) return s;
  const id = ourId(), c = world.clubs[id];
  if (!c) return s;
  let pos, n, played, total;
  if (c.abroad) { const p = abroadPosition(world, id); if (!p) return s; pos = p.pos; n = p.n; played = p.played; total = 2 * (n - 1); }
  else { const div = divisionOf(world, id); if (!div) return s; const r = table(world, div).find(x => x.id === id); if (!r) return s; pos = r.pos; n = div.clubs.length; played = r.p; total = 2 * (n - 1); }
  const left = total - played;
  if (left <= 6 && pos <= 2) s.title = true;
  if (left <= 8 && pos > n - 4) s.releg = true;
  return s;
}

export function startLive(instant) {
  const world = W();
  let mi = userMatchOn(X.nextDay());
  X.withRng(() => prepareDay(world, mi.day));
  // Time has passed: a foreign opponent's squad is loaded again for the match itself.
  mi = userMatchOn(mi.day) || mi;
  const u = userTeam(mi.tier);
  const side = mi.h === ourId() ? 0 : 1;
  const lineups = {}; lineups[side] = { formation: u.formation, slots: u.slots.map(s => ({ ...s })), bench: u.bench.slice() };
  const tactics = {}; tactics[side] = { ...u.tactics };
  const sp = {}; sp[side] = { ...ourSp() };
  const opp = {}; opp[side] = { ...oppInstr(mi) };
  const m = X.withRng(() => createMatch(world, mi.h, mi.a, { cx: stakesFor(world, mi), league: leagueNow, tier: mi.tier, neutral: mi.neutral, knockout: mi.knockout ? { ...mi.knockout, agg: mi.knockout.agg.slice() } : null, userSide: instant ? null : side, lineups, tactics, sp, opp }));
  live = { m, mi, timer: null, paused: false, pending: [], instant };
  // The assistant speaks up during the match, unless he has been asked not to.
  const as = ourClub().staff && ourClub().staff.assistant;
  if (!instant && u.settings.advice !== false) m.advise = { side, q: (as ? as.rating : 25) / 100, name: as ? as.name : '' };
  // The pre-match team talk.
  if (u.talk && u.talk !== 'none') giveTalk(u.talk, 0);
  u.talk = 'none';
  if (instant) {
    X.withRng(() => { let g = 0; while (!m.over && g++ < 500) { step(m); m.attention = null; } });
    finishLive();
    return;
  }
  sound.setSound(u.settings.sound);
  sound.unlock();
  sound.startCrowd();
  X.go('live');
  tick();
}

function speedMs() { return SPEEDS[W().user.settings.speed][1]; }

function schedule() {
  clearTimeout(live.timer);
  if (live.paused || live.m.over) return;
  live.timer = setTimeout(tick, speedMs());
}

function tick() {
  if (!live || live.paused) return;
  const m = live.m;
  const evs = X.withRng(() => step(m));
  publish(evs);
  if (m.over) { sound.stopCrowd(); live.paused = true; renderLive(); X.announceAppend('Full time report is ready.'); return; }
  if (m.phase === 'halftime' || m.phase === 'et-break') { live.waitStop = false; pause(true); return; }
  // Changes are only made when the ball is out of play: wait for the next stoppage.
  if (live.waitStop) {
    const why = stoppageIn(evs) || (X.withRng(() => chance(0.45)) ? 'The ball goes out for a throw-in' : null);
    if (why) { live.waitStop = false; live.stoppage = why; pause(false); X.announceAppend(`${why}. Make your changes; play restarts when you resume.`); return; }
  }
  if (m.attention) {
    const a = m.attention; m.attention = null;
    pause(false);
    if (a.reason === 'red') { X.announceAppend(`We are down to ${m.teams[ourSide()].on.filter(s => s.pid).length} men. You can reshape the side now, or resume to play on.`); return; }
    X.announceAppend(`${P(a.pid).l} is injured. ${canSub(m, m.teams[ourSide()]) ? 'Make a substitution, or resume to play on.' : 'We have no substitutions left.'}`);
    return;
  }
  updateScoreboard();
  schedule();
}

// The first stoppage in a minute's events, as words.
const STOPS = { goal: 'A goal: play stops', fk: 'A free kick', foul: 'A free kick', yellow: 'A booking stops play', red: 'A sending-off stops play', corner: 'A corner', offside: 'Offside: a free kick', injury: 'Play stops for an injury', sub: 'A substitution stops play', penwon: 'A penalty', clear: 'The ball is cleared out of play', save: 'The keeper saves and play stops' };
function stoppageIn(evs) { for (const e of evs) if (STOPS[e.type]) return STOPS[e.type]; return null; }

function publish(evs) {
  if (!evs.length) return;
  const st = W().user.settings;
  const list = document.getElementById('commentary');
  const side = ourSide();
  const speak = [];
  for (const e of evs) {
    if (list) {
      const li = document.createElement('li');
      li.textContent = `${e.min}′ ${e.text}`;
      if (e.key) li.className = 'key';
      list.insertBefore(li, list.firstChild);
    }
    if (st.announce === 'all' || e.key) speak.push(e.text);
    if (e.sound) sound.play(e.sound, e.team === null ? undefined : e.team === side);
  }
  if (speak.length) X.announceAppend(speak.join(' '));
  updateScoreboard();
}

function scoreText() {
  const m = live.m, [a, b] = m.teams;
  let s = `${a.name} ${m.score[0]}, ${b.name} ${m.score[1]}`;
  if (m.pens) s += `. Penalties ${m.pens.score[0]}–${m.pens.score[1]}`;
  return s;
}

function updateScoreboard() {
  const el = document.getElementById('scoreboard');
  if (!el || !live) return;
  const m = live.m;
  const when = m.over ? 'Full time' : m.phase === 'halftime' ? 'Half-time' : m.phase === 'pens' ? 'Penalties' : m.phase === 'et-break' ? 'Break' : `${clock(m)} minutes`;
  el.textContent = `${when}. ${scoreText()}.`;
}

function pause(isBreak) {
  live.paused = true;
  clearTimeout(live.timer);
  renderLive();
  if (isBreak) X.announceAppend(`${live.m.phase === 'halftime' ? 'Half-time' : 'Break'}. You can make changes, then start the next period.`);
}

function resume() {
  const m = live.m, t = m.teams[ourSide()];
  live.stoppage = null;
  if (live.pending.length) {
    try { X.withRng(() => publish(applySubs(m, t, live.pending))); } catch (e) { X.announceAppend(e.message); return; }
    live.pending = [];
  }
  live.paused = false;
  renderLive();
  sound.startCrowd();
  tick();
}

function renderLive() { X.go('live', null, false); }

export function liveView() {
  if (!live) return '<h2>No match in progress</h2>';
  const m = live.m, side = ourSide(), t = m.teams[side];
  const atBreak = m.phase === 'halftime' || m.phase === 'et-break';
  const log = m.events.slice().reverse().map(e => `<li${e.key ? ' class="key"' : ''}>${e.min}′ ${esc(e.text)}</li>`).join('');
  let controls;
  if (m.over) controls = `<button type="button" data-md="report">Full-time report</button>`;
  else if (live.paused) controls = `<button type="button" data-md="resume">${atBreak ? (m.period === 1 ? 'Start the second half' : 'Start the next period') : 'Resume the match'}</button>`;
  else controls = live.waitStop ? `<button type="button" data-md="cancelstop">Carry on without changes</button>` : `<button type="button" data-md="pause">Make changes at the next stoppage</button>`;
  return `<h2>${esc(m.teams[0].name)} against ${esc(m.teams[1].name)}</h2>
  <p id="scoreboard"></p>
  <div class="actions">${controls}
    <button type="button" data-md="score">Hear the score</button>
    ${!m.over ? '<button type="button" data-md="skip">Skip to the result</button>' : ''}
  </div>
  ${!m.over ? `<div class="grid"><div><label for="md-shout">Touchline shout</label><select id="md-shout">${SHOUTS.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><div><button type="button" data-md="shout">Shout</button></div></div>` : ''}
  ${live.paused && !m.over ? changesPanel(m, t) : ''}
  <h3>Commentary, latest first</h3>
  <ol id="commentary" reversed>${log}</ol>
  <h3>Match stats</h3>
  ${statsTable(m)}`;
}

// A team talk: before kick-off (when 0) or at a break.
function giveTalk(kind, when) {
  const m = live.m, side = ourSide(), t = m.teams[side], world = W();
  const club = world.clubs[t.club];
  const diff = m.score[side] - m.score[1 - side];
  const h = club && !club.nt ? harmony(world, club) : 60;
  const avg = tm => { const ps = tm.on.filter(s => s.pid).map(s => P(s.pid).ovr); return ps.reduce((a, b) => a + b, 0) / Math.max(1, ps.length); };
  const gap = avg(t) - avg(m.teams[1 - side]);
  const fav = gap > 3 ? 1 : gap < -3 ? -1 : 0;
  const mot = club ? abOf(world, club, 'mot') : 50;
  const r = X.withRng(() => teamTalk(world, t.on.filter(s => s.pid).map(s => s.pid), kind, { when, diff, fav, big: !!m.knockout, h, mot }));
  t.talkF = r.f; m.dirty = true;
  live.talked = m.phase + ':' + m.period;
  m.events.push({ min: when ? clock(m) : 0, text: `Team talk (${TALKS[kind].toLowerCase()}): ${r.text}` });
  return r.text;
}

function talkPanel(m) {
  if (live.talked === m.phase + ':' + m.period) return '<h4>Team talk</h4><p>You have spoken to the players.</p>';
  return `<h4>Team talk</h4><div class="grid"><div><label for="ht-talk">What do you tell them?</label><select id="ht-talk">${Object.entries(TALKS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
  <div><button type="button" data-md="httalk">Give the team talk</button></div></div>`;
}

// Opposition instructions can be changed at any stoppage.
function liveOppPanel(m, t) {
  const other = m.teams[1 - ourSide()];
  const ins = t.opp || (t.opp = {});
  const n = Object.keys(ins).filter(id => other.on.some(s => s.pid === +id)).length;
  return `<h4>Opposition instructions, ${n} of ${OPP_MAX}</h4><div class="grid">${other.on.filter(s => s.pid).map(s => { const p = P(s.pid); return `<div><label for="lopp-${p.id}">${esc(playerName(p))}, ${posName(s.role).toLowerCase()}</label><select id="lopp-${p.id}" data-md-liveopp="${p.id}">${Object.entries(OPP_INSTR).map(([k, v]) => `<option value="${k}" ${(ins[p.id] || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`; }).join('')}</div>`;
}

function changesPanel(m, t) {
  const atBreak = m.phase === 'halftime' || m.phase === 'et-break';
  const pendingOff = new Set(live.pending.map(p => p.off)), pendingOn = new Set(live.pending.map(p => p.on));
  const onP = t.on.filter(s => s.pid && !pendingOff.has(s.pid));
  const bench = t.bench.filter(id => !pendingOn.has(id));
  const subsLeft = t.subsLeft - live.pending.length;
  const can = subsLeft > 0 && (atBreak || t.windowsLeft > 0) && bench.length && onP.length;
  const onOpts = onP.map(s => `<option value="${s.pid}">${esc(playerName(P(s.pid)))}: ${posName(s.role).toLowerCase()}, energy ${Math.round(t.energy[s.pid])}%, rating ${t.rating[s.pid].toFixed(1)}${t.injured.has(s.pid) ? ', injured' : ''}</option>`).join('');
  const benchOpts = bench.map(id => `<option value="${id}">${esc(playerName(P(id)))}: ${posName(P(id).pos).toLowerCase()}, ${P(id).ovr}</option>`).join('');
  const roleOpts = POS_ORDER.map(r => `<option value="${r}">${posName(r)}</option>`).join('');
  return `<h3>Changes</h3>
  ${famLine(t.formation, t.tactics.style, t.on.map(s => s.pid).filter(Boolean), t.tactics.trap)}
  ${live.stoppage && !atBreak ? `<p>${esc(live.stoppage)}.</p>` : ''}
  <p>${t.subsLeft} ${t.subsLeft === 1 ? 'substitution' : 'substitutions'} and ${t.windowsLeft} ${t.windowsLeft === 1 ? 'window' : 'windows'} left${atBreak ? '. Changes at a break do not use a window' : '. Changes made now use one window'}.</p>
  ${live.pending.length ? `<ul>${live.pending.map((p, i) => `<li>${esc(playerName(P(p.on)))} on for ${esc(playerName(P(p.off)))}, ${posName(p.role).toLowerCase()} <button type="button" data-md-unsub="${i}">Remove</button></li>`).join('')}</ul>` : ''}
  ${can ? `<div class="grid">
    <div><label for="sub-off">Player coming off</label><select id="sub-off" data-md-suboff>${onOpts}</select></div>
    <div><label for="sub-on">Player coming on</label><select id="sub-on" data-md-subon>${benchOpts}</select></div>
    <div><label for="sub-role">Position</label><select id="sub-role">${roleOpts}</select></div>
    <div><button type="button" data-md="addsub">Add substitution</button></div>
  </div>
  <p id="sub-hint"></p>` : '<p>No more substitutions can be made now.</p>'}
  ${atBreak ? talkPanel(m) : ''}
  <h4>Shape and tactics</h4>
  <div class="grid">
    <div><label for="live-formation">Formation</label><select id="live-formation" data-md-liveformation>${FORMATION_NAMES.map(f => `<option value="${f}" ${f === t.formation ? 'selected' : ''}>${formationLabel(f)}</option>`).join('')}</select></div>
    ${liveSavedSelect(W().user)}
    ${styleSelects(t.tactics, 'live-s', 'data-md-livestyle')}
    ${Object.entries(TACTIC_OPTIONS).map(([k, o]) => `<div><label for="live-t-${k}">${o.label}</label><select id="live-t-${k}" data-md-livetactic="${k}">${o.values.map((v, i) => `<option value="${i}" ${i === t.tactics[k] ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}
  </div>
  ${liveOppPanel(m, t)}
  <h4>On the pitch</h4>
  <ul>${t.on.map((s, i) => [s, i]).filter(([s]) => s.pid).map(([s, i]) => `<li>${posName(s.role)}: ${esc(playerName(P(s.pid)))}, ${roleSelect(P(s.pid), s, `live-role-${i}`, `data-md-liverole="${i}"`)}, energy ${Math.round(t.energy[s.pid])}%, rating ${t.rating[s.pid].toFixed(1)}${t.injured.has(s.pid) ? ', injured' : ''}${t.yellow.has(s.pid) ? ', booked' : ''}</li>`).join('')}</ul>`;
}

function statsTable(m) {
  const [a, b] = m.teams;
  const tot = a.st.poss + b.st.poss || 1;
  const pa = Math.round(100 * a.st.poss / tot);
  const passes = t => `${Math.round(t.st.passOk)} of ${Math.round(t.st.passes)} (${Math.round(100 * t.st.passOk / Math.max(1, t.st.passes))}%)`;
  const row = (label, x, y) => `<tr><th scope="row">${label}</th><td>${x}</td><td>${y}</td></tr>`;
  return `<table><caption>Match stats</caption><thead><tr><th scope="col">Stat</th><th scope="col">${esc(a.name)}</th><th scope="col">${esc(b.name)}</th></tr></thead><tbody>
  ${row('Goals', m.score[0], m.score[1])}${row('Possession', pa + '%', (100 - pa) + '%')}${row('Shots', a.st.shots, b.st.shots)}${row('Shots on target', a.st.on, b.st.on)}
  ${row('Expected goals', a.st.xg.toFixed(2), b.st.xg.toFixed(2))}${row('Passes completed', passes(a), passes(b))}${row('Tackles and interceptions', a.st.tackles, b.st.tackles)}${row('Corners', a.st.corners, b.st.corners)}${row('Fouls', a.st.fouls, b.st.fouls)}
  ${row('Yellow cards', a.st.yel, b.st.yel)}${row('Red cards', a.st.red, b.st.red)}${row('Offsides', a.st.offside, b.st.offside)}${row('Saves', a.st.saves, b.st.saves)}
  </tbody></table>`;
}

function ratingsTable(m, t) {
  const ids = [...t.on.map(s => s.pid).filter(Boolean), ...t.off];
  const roleOf = id => { const s = t.on.find(x => x.pid === id); return s ? s.role : null; };
  const rows = [...new Set(ids)].map(id => {
    const p = P(id), g = t.goals[id] || 0, as = t.assists[id] || 0;
    const notes = [g ? `${g} ${g === 1 ? 'goal' : 'goals'}` : '', as ? `${as} ${as === 1 ? 'assist' : 'assists'}` : '', t.og && t.og[id] ? 'own goal' : '', t.used.includes(id) ? 'came on' : '', t.sentOff.has(id) ? 'sent off' : t.yellow.has(id) ? 'booked' : '', t.injured.has(id) ? 'injured' : ''].filter(Boolean).join(', ');
    return `<tr><th scope="row">${esc(playerName(p))}</th><td>${roleOf(id) ? posName(roleOf(id)) : 'Substituted'}</td><td>${t.rating[id].toFixed(1)}</td><td>${Math.round(t.pas[id] || 0)}</td><td>${t.tk[id] || 0}</td><td>${(t.xg[id] || 0).toFixed(2)}</td><td>${(t.xa[id] || 0).toFixed(2)}</td><td>${notes}</td></tr>`;
  }).join('');
  return `<table><caption>${esc(t.name)} player ratings</caption><thead><tr><th scope="col">Player</th><th scope="col">Position at the end</th><th scope="col">Rating</th><th scope="col">Passes completed</th><th scope="col">Tackles and interceptions</th><th scope="col">Expected goals</th><th scope="col">Expected assists</th><th scope="col">Notes</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function scorersText(m, t) {
  const evs = m.events.filter(e => e.type === 'goal' && e.team === t.side);
  if (!evs.length) return 'no scorers';
  return evs.map(e => `${P(e.pid).l} ${e.min}′${e.og ? ' (own goal)' : ''}`).join(', ');
}

export function reportView() {
  if (!live) return '<h2>No report</h2>';
  const m = live.m, [a, b] = m.teams;
  let res = `${a.name} ${m.score[0]}, ${b.name} ${m.score[1]}`;
  if (m.period >= 3) res += ' after extra time';
  if (m.pens) res += `. ${m.teams[m.pens.winner].name} win ${Math.max(...m.pens.score)}–${Math.min(...m.pens.score)} on penalties`;
  return `<h2>Full time: ${esc(res)}</h2>
  <p>${esc(a.name)} scorers: ${esc(scorersText(m, a))}. ${esc(b.name)} scorers: ${esc(scorersText(m, b))}.</p>
  <div class="actions"><button type="button" data-md="continue">Continue</button></div>
  ${statsTable(m)}
  ${ratingsTable(m, m.teams[ourSide()])}
  ${ratingsTable(m, m.teams[1 - ourSide()])}
  <h3>Full commentary</h3>
  <ol>${m.events.map(e => `<li${e.key ? ' class="key"' : ''}>${e.min}′ ${esc(e.text)}</li>`).join('')}</ol>`;
}

function finishLive() {
  sound.stopCrowd();
  X.go('report');
  const m = live.m;
  X.announce(`Full time. ${scoreText()}.`);
  void m;
}

function commitResult() {
  const world = W(), m = live.m, mi = live.mi;
  const r = summary(m);
  let rep;
  if (mi.nt) { setNtResult(world, { h: mi.hc, a: mi.ac }, r); rep = X.withRng(() => advanceDay(world)); }
  else rep = X.withRng(() => advanceDay(world, { h: mi.h, a: mi.a, result: r }));
  // Remember who played, so the same team is ready next time.
  const side = ourSide();
  world.news.unshift({ d: mi.day, text: `${m.teams[0].name} ${m.score[0]}, ${m.teams[1].name} ${m.score[1]}${m.pens ? ` (${m.teams[m.pens.winner].name} win on penalties)` : ''}. Our scorers: ${scorersText(m, m.teams[side])}.` });
  // What the press will ask about.
  const us = m.teams[side], them = m.teams[1 - side];
  const played = Object.keys(us.rating).map(Number).filter(id => us.minOn[id] !== undefined);
  const byRating = played.slice().sort((a, b) => us.rating[b] - us.rating[a]);
  const scorers = Object.entries(us.goals).sort((a, b) => b[1] - a[1]);
  const res = { ourGoals: m.score[side], theirGoals: m.score[1 - side], opponent: them.name, topRated: byRating[0], poor: us.rating[byRating[byRating.length - 1]] < 6 ? byRating[byRating.length - 1] : null, scorer: scorers.length ? +scorers[0][0] : null };
  live = null;
  X.afterMatch(rep, res);
}

// ---------- Events from main.js ----------

export function handleClick(b) {
  const d = b.dataset;
  const world = W();
  if (d.mdSavetac !== undefined) { const mi2 = curMi(); const u = userTeam(mi2.tier); saveTactic(u, +d.mdSavetac); X.autosave(); X.go(here(), null, false); X.announce(`Saved as ${u.saved[+d.mdSavetac].name}.`); return true; }
  if (d.mdLoadtac !== undefined) { const mi2 = curMi(); const u = userTeam(mi2.tier); const sv = u.saved[+d.mdLoadtac]; applySaved(u, mi2.tier, sv); X.autosave(); X.go(here(), null, false); X.announce(`Using ${sv.name}: ${tacDesc(sv)}.`); return true; }
  if (d.mdUnsub !== undefined) { live.pending.splice(+d.mdUnsub, 1); renderLive(); return true; }
  if (!d.md) return false;
  const mi = curMi();
  switch (d.md) {
    case 'best': pickBest(mi.tier); X.go(here(), null, false); X.announce('Best team picked.'); return true;
    case 'kickoff': case 'instant': {
      const u = userTeam(mi.tier), bad = lineupProblem(world, ourClub(), u.slots, u.bench);
      if (bad) { X.announce(bad); return true; }
      X.autosave(); startLive(d.md === 'instant'); return true;
    }
    case 'player-info': X.go('skills'); return true;
    case 'back-selection': X.go(here()); return true;
    case 'pause': live.waitStop = true; renderLive(); X.announceAppend('Changes will be made at the next stoppage.'); return true;
    case 'cancelstop': live.waitStop = false; renderLive(); X.announceAppend('Play on.'); return true;
    case 'resume': resume(); return true;
    case 'score': X.announceAppend(`${document.getElementById('scoreboard').textContent}`); return true;
    case 'skip': {
      const m = live.m;
      clearTimeout(live.timer);
      X.withRng(() => { let g = 0; m.userSide = null; m.user = null; while (!m.over && g++ < 500) { step(m); m.attention = null; } });
      finishLive();
      return true;
    }
    case 'shout': {
      const kind = document.getElementById('md-shout').value;
      X.withRng(() => publish([shoutEvent(kind)]));
      return true;
    }
    case 'httalk': {
      const el = document.getElementById('ht-talk');
      if (!live || !el || el.value === 'none') { X.announce('No team talk given.'); return true; }
      const text = giveTalk(el.value, 1);
      X.go('live', null, false);
      const f = document.querySelector('[data-md="resume"]'); if (f) f.focus();
      X.announce(text);
      return true;
    }
    case 'addsub': {
      const off = +document.getElementById('sub-off').value, on = +document.getElementById('sub-on').value, role = document.getElementById('sub-role').value;
      live.pending.push({ off, on, role });
      renderLive();
      X.announceAppend(`${P(on).l} will come on for ${P(off).l} when play resumes.`);
      return true;
    }
    case 'report': finishLive(); return true;
    case 'continue': commitResult(); return true;
  }
  void world;
  return false;
}

function shoutEvent(kind) {
  const m = live.m, t = m.teams[ourSide()];
  shout(m, t, kind);
  return m.events[m.events.length - 1];
}

export function handleChange(el) {
  const d = el.dataset;
  const mi = curMi();
  if (!mi) return false;
  const world = W();
  if (d.mdRole !== undefined) {
    const sl = userTeam(mi.tier).slots[+d.mdRole];
    sl.pr = el.value || null;
    X.announce(`${P(sl.pid).l}: ${ROLES[slotRole(P(sl.pid), sl)].name}.`);
    return true;
  }
  if (d.mdLiverole !== undefined && live) {
    const t = live.m.teams[ourSide()], sl = t.on[+d.mdLiverole];
    sl.pr = el.value || null; live.m.dirty = true;
    X.announce(`${P(sl.pid).l}: ${ROLES[slotRole(P(sl.pid), sl)].name}.`);
    return true;
  }
  if (d.mdSlot !== undefined) { assign(mi.tier, 'slot', +d.mdSlot, +el.value); X.go(here(), null, false); refocus(el.id); return true; }
  if (d.mdBench !== undefined) { assign(mi.tier, 'bench', +d.mdBench, +el.value); X.go(here(), null, false); refocus(el.id); return true; }
  if (d.mdFormation !== undefined) { setUserFormation(mi.tier, el.value); X.go(here(), null, false); refocus(el.id); return true; }
  if (d.mdTactic) { userTeam(mi.tier).tactics[d.mdTactic] = +el.value; return true; }
  if (d.mdStyle) { userTeam(mi.tier).tactics[d.mdStyle] = el.value; X.go(here(), null, false); refocus(el.id); X.announce(STYLE_OPTIONS[d.mdStyle].values[el.value][1]); return true; }
  if (d.mdSp) {
    const sp = ourSp();
    if (d.mdSp === 'rt' || d.mdSp === 'def' || d.mdSp === 'fr') sp[d.mdSp] = el.value; else if (el.value) sp[d.mdSp] = +el.value; else delete sp[d.mdSp];
    X.announce(el.value ? `${el.labels && el.labels[0] ? el.labels[0].textContent : 'Set piece'}: ${el.options[el.selectedIndex].text.split(',')[0]}.` : 'The best available player will take them.');
    return true;
  }
  if (d.mdOpp) {
    const ins = oppInstr(mi), pid = +d.mdOpp;
    if (el.value && !ins[pid] && Object.keys(ins).length >= OPP_MAX) { el.value = ''; X.announce(`You can give instructions for at most ${OPP_MAX} players. Clear one first.`); return true; }
    if (el.value) ins[pid] = el.value; else delete ins[pid];
    X.announce(el.value ? `${OPP_INSTR[el.value]} on ${P(pid).l}.` : `No instruction for ${P(pid).l}.`);
    return true;
  }
  if (d.mdTalk !== undefined) { W().user.talk = el.value; X.announce(`${TALKS[el.value]}.`); return true; }
  if (d.mdLiveopp && live) {
    const t = live.m.teams[ourSide()], other = live.m.teams[1 - ourSide()], pid = +d.mdLiveopp;
    t.opp = t.opp || {};
    const used = Object.keys(t.opp).filter(id => other.on.some(s => s.pid === +id) && +id !== pid).length;
    if (el.value && used >= OPP_MAX) { el.value = t.opp[pid] || ''; X.announce(`You can give instructions for at most ${OPP_MAX} players. Clear one first.`); return true; }
    if (el.value) t.opp[pid] = el.value; else delete t.opp[pid];
    live.m.dirty = true;
    X.announce(el.value ? `${OPP_INSTR[el.value]} on ${P(pid).l}.` : `No instruction for ${P(pid).l}.`);
    return true;
  }
  if (d.mdSetting) {
    const st = world.user.settings;
    st[d.mdSetting] = el.type === 'checkbox' ? el.checked : el.value;
    if (d.mdSetting === 'sound') sound.setSound(el.checked);
    return true;
  }
  if (d.mdSuboff !== undefined) {
    // Default the new player's position to the one being vacated.
    const t = live.m.teams[ourSide()];
    const s = t.on.find(x => x.pid === +el.value);
    if (s) document.getElementById('sub-role').value = s.role;
    hint();
    return true;
  }
  if (d.mdSubon !== undefined) { hint(); return true; }
  if (d.mdLiveformation !== undefined) { const t = live.m.teams[ourSide()]; X.withRng(() => setFormation(live.m, t, el.value)); world.user.formation = el.value; renderLive(); refocus(el.id); return true; }
  if (d.mdLivetactic) { const t = live.m.teams[ourSide()]; t.tactics[d.mdLivetactic] = +el.value; live.m.dirty = true; return true; }
  if (d.mdTacname !== undefined) { const u = W().user; if (u.saved && u.saved[+d.mdTacname]) u.saved[+d.mdTacname].name = el.value.trim().slice(0, 30) || `Tactic ${+d.mdTacname + 1}`; X.announce('Renamed.'); return true; }
  if (d.mdLivetac !== undefined && live && el.value !== '') {
    const m = live.m, t = m.teams[ourSide()], sv = W().user.saved[+el.value];
    X.withRng(() => setFormation(m, t, sv.formation));
    t.tactics = { ...defaultTactics(), ...sv.tactics };
    t.on.forEach((s, i) => { if (s.pid) s.pr = sv.roles ? sv.roles[i] || null : null; });
    m.dirty = true;
    renderLive();
    X.announce(`Switched to ${sv.name}: ${tacDesc(sv)}.`);
    return true;
  }
  if (d.mdLivestyle) { const t = live.m.teams[ourSide()]; t.tactics[d.mdLivestyle] = el.value; live.m.dirty = true; X.announce(`${STYLE_OPTIONS[d.mdLivestyle].values[el.value][0]}. ${STYLE_OPTIONS[d.mdLivestyle].values[el.value][1]}`); return true; }
  return false;
}

function hint() {
  const on = document.getElementById('sub-on'), role = document.getElementById('sub-role'), h = document.getElementById('sub-hint');
  if (!on || !role || !h) return;
  const p = P(+on.value);
  h.textContent = `${playerName(p)} would be rated ${ratingAt(p, role.value)} as ${posName(role.value).toLowerCase()}. Pace ${p.a.pac}, finishing ${p.a.fin}, heading ${p.a.hea}, tackling ${p.a.tac}, crossing ${p.a.cro}, stamina ${p.a.sta}.`;
}

function refocus(id) { const el = document.getElementById(id); if (el) el.focus(); }

export function liveActive() { return !!live; }
export function onLiveRendered() {
  if (!live) return;
  updateScoreboard();
  const off = document.getElementById('sub-off');
  if (off) { const t = live.m.teams[ourSide()]; const s = t.on.find(x => x.pid === +off.value); if (s) document.getElementById('sub-role').value = s.role; hint(); }
}

export { played };
