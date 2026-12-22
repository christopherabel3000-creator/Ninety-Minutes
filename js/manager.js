// The manager's career: boards and their objectives, confidence and sackings, every club's manager,
// the job market, reputation, salary, coaching badges, languages and an agent.
import { rand, normal, chance, pick, shuffle } from './rng.js';
import { COUNTRY, formatDate, dayNumber, seasonLabel } from './world.js';
import { NAMES } from './data/names.js';
import { ntResign } from './national.js';
import { hooks } from './hooks.js';
import { money } from './money.js';
import { aiStyle } from './tactics.js';
import { ensureAbilities, newAbilities, syncRep, bumpStand, licenceBoost, abilityWeek, afterOurMatch, studying, styleAbOf, styleFit, abOf, BACKGROUNDS, addXp } from './ability.js';

// ---------- Coaching badges (FA / UEFA pathway) ----------
export const BADGES = {
  C: { name: 'UEFA C Licence', cost: 500, days: 120, needs: null },
  B: { name: 'UEFA B Licence', cost: 960, days: 270, needs: 'C' },
  A: { name: 'UEFA A Licence', cost: 4500, days: 365, needs: 'B' },
  P: { name: 'UEFA Pro Licence', cost: 12000, days: 545, needs: 'A' },
};
export const BADGE_ORDER = ['C', 'B', 'A', 'P'];

// What a club's head coach must hold, by level. Premier Division: the Pro Licence (an unqualified
// caretaker is allowed 12 weeks). Levels 2–4: the Pro Licence, or be enrolled on the course.
// National Conference: the A Licence.
export function badgeOk(mgr, tier) {
  const has = b => mgr.badges.includes(b);
  if (tier === 0) return has('P');
  if (tier <= 3) return has('P') || (mgr.study && mgr.study.badge === 'P');
  return has('A') || has('P');
}
export function badgeNeedText(tier) {
  return tier === 0 ? 'the UEFA Pro Licence' : tier <= 3 ? 'the UEFA Pro Licence, or to be studying for it' : 'the UEFA A Licence';
}

export const LANGUAGES = ['Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 'Arabic', 'Japanese', 'Turkish', 'Polish', 'Swedish', 'Russian', 'Korean', 'Mandarin'];
const LESSON_COST = 120; // a week

// Reputation (0–100) that each level expects of its managers.
const LEVEL_REP = [72, 52, 40, 32, 22];
export function levelRep(t) { return LEVEL_REP[Math.min(t, LEVEL_REP.length - 1)] ?? 15; }

export function repWord(r) {
  return r >= 85 ? 'World-class' : r >= 70 ? 'Highly respected' : r >= 55 ? 'Well known nationally' : r >= 40 ? 'Respected in the Football League' : r >= 25 ? 'Known in non-league' : 'Unknown';
}
export function confWord(c) {
  return c >= 80 ? 'delighted' : c >= 60 ? 'pleased' : c >= 40 ? 'satisfied' : c >= 25 ? 'concerned' : c >= 12 ? 'very unhappy' : 'considering your position';
}

// ---------- Managers ----------

function makeName() {
  const pool = chance(0.85) ? NAMES.ENG : pick([NAMES.SCO, NAMES.WAL, NAMES.IRL]);
  return `${pick(pool.first)} ${pick(pool.last)}`;
}

export function makeAIManager(world, rep) {
  return { id: world.nextMgrId++, name: makeName(), age: 38 + Math.floor(rand() * 22), rep: Math.max(5, Math.min(95, rep)), ai: true };
}

export function setupManagers(world) {
  world.nextMgrId = 1;
  world.aiMgrs = [];
  world.vacancies = [];
  world.mgrOffers = [];
  for (const c of Object.values(world.clubs)) {
    c.mgr = makeAIManager(world, levelRep(c.tier) + (c.rep - (COUNTRY.tiers[c.tier] ? COUNTRY.tiers[c.tier].quality : 50)) * 1.2 + normal() * 6);
    c.board = { conf: 55 + rand() * 20, obj: null, objPos: 0 };
    c.mgrSalary = salaryFor(world, c, c.mgr.rep);
  }
  for (let i = 0; i < 25; i++) world.aiMgrs.push(makeAIManager(world, 20 + rand() * 45));
}

// The age a new manager can choose to be. It changes nothing but his age.
export const START_AGE = 36, MIN_AGE = 25, MAX_AGE = 70;

export function newManager(world, name, bg = 'sunday', style = 'balanced', age = START_AGE) {
  const B = BACKGROUNDS[bg] ? bg : 'sunday';
  world.mgr = {
    name: name || 'The manager', age: Math.max(MIN_AGE, Math.min(MAX_AGE, Math.round(+age) || START_AGE)), rep: 18, stand: 12, savings: 25000, club: null, salary: 0, conEnd: 0,
    badges: ['C', 'B', 'A'], study: null, langs: ['English'], learning: null, course: null, agent: false,
    hist: [], since: null, games: 0, experienceDays: 0, applied: [], warned: 0,
    bg: B, style, ab: newAbilities(B, style), xp: BACKGROUNDS[B].pool,
  };
  syncRep(world.mgr);
}

// A club's own style, if it has one (computer-run clubs with a squad); null for Balanced or unknown.
export function clubStyle(world, club) {
  if (!club || !club.squad || !club.squad.length || club.lite) return null;
  const s = aiStyle(world, club).style;
  return s && s !== 'balanced' ? s : null;
}

// The jobs offered when a new career starts: the less glamorous end of the lowest level.
// A first job: no club stronger than a typical club at England's fifth level (the National Conference). In
// England that means the fifth level itself; abroad, any club in a league that is played out whose team rating is
// no higher than the National Conference's average (so the North American league, for one, is out of reach).
export function startThreshold(world) {
  const low = COUNTRY.tiers.length - 1;
  const s = Object.values(world.clubs).filter(c => c.tier === low && !c.abroad).map(c => c.str || 0);
  return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length * 10) / 10 : 55;
}
// Clubs abroad that a new manager can start at, by country: { code: [lite club ids] }.
export function startClubsAbroad(world, CFG) {
  const lim = startThreshold(world), out = {};
  for (const [code, L] of Object.entries((world.lite && world.lite.c) || {})) {
    const C = CFG[code];
    if (!C) continue;
    const ids = Object.values(L.clubs).filter(c => c.t < C.tiers.length && c.str <= lim && !c.pa).map(c => c.id); // not B teams
    if (ids.length) out[code] = ids;
  }
  return out;
}

export function startingOffers(world) {
  const low = COUNTRY.tiers.length - 1;
  const clubs = Object.values(world.clubs).filter(c => c.tier === low && !c.abroad).sort((a, b) => a.rep - b.rep);
  return shuffle(clubs.slice(0, 14)).slice(0, 4).map(c => c.id);
}

export function salaryFor(world, club, rep) {
  const base = [60000, 12000, 4500, 2500, 1200][Math.min(club.tier, 4)] ?? 800;
  return Math.round(base * (0.6 + rep / 120) / 50) * 50;
}

export function takeJob(world, clubId, salary, years) {
  const m = world.mgr, club = world.clubs[clubId];
  if (m.club) leaveJob(world, 'moved');
  // The club's previous manager moves on.
  if (club.mgr && club.mgr.ai) world.aiMgrs.push(club.mgr);
  club.mgr = { id: 0, name: m.name, rep: m.rep, ai: false };
  world.vacancies = world.vacancies.filter(v => v.club !== clubId);
  club.mgrSalary = salary;
  if (m.nt) ntResign(world, 'You left your national team job');
  m.club = clubId; m.salary = salary; m.conEnd = world.season + years; m.since = world.date; m.games = 0;
  m.unemployedSince = null; m.applied = [];
  if (hooks.recTook) hooks.recTook(world, club);
  m.hist.push({ club: clubId, code: club.abroad || 'ENG', name: club.name, from: world.date, to: null, w: 0, d: 0, l: 0, honours: [] });
  club.board = { conf: 60, obj: null, objPos: 0 };
  setObjective(world, club);
  if (club.abroad && abroadHooks.objective) abroadHooks.objective(world, club);
  if (abroadHooks.took) abroadHooks.took(world, club);
  world.followed = clubId;
  world.user = null; // pick a new team selection
  world.news.unshift({ d: world.date, text: `${m.name} has been appointed manager of ${club.name} on a ${years}-year contract worth ${money(salary)} a week.` });
}

export function leaveJob(world, why) {
  const m = world.mgr, club = world.clubs[m.club];
  if (!club) return;
  const h = m.hist[m.hist.length - 1];
  if (h) h.to = world.date;
  let comp = 0;
  if (why === 'sacked') {
    const weeks = Math.max(0, (dayNumber(m.conEnd, 6, 30) - world.date) / 7);
    comp = Math.round(m.salary * weeks * 0.5);
    m.savings += comp;
  }
  world.news.unshift({ d: world.date, text: why === 'sacked' ? `${m.name} has been sacked by ${club.name}.${comp ? ` A settlement of ${money(comp)} has been agreed.` : ''}` : why === 'resigned' ? `${m.name} has resigned as manager of ${club.name}.` : why === 'expired' ? `${m.name}'s contract at ${club.name} has ended.` : `${m.name} has left ${club.name}.` });
  club.mgr = null;
  openVacancy(world, club);
  m.club = null; m.salary = 0; m.unemployedSince = world.date;
  world.followed = null;
  world.user = null;
}

function openVacancy(world, club) {
  if (world.vacancies.some(v => v.club === club.id)) return;
  if (!COUNTRY.tiers[club.tier]) { club.mgr = makeAIManager(world, 12 + rand() * 10); return; } // feeder clubs are not followed
  world.vacancies.push({ club: club.id, opened: world.date, decide: world.date + 10 + Math.floor(rand() * 18) });
}

// ---------- Boards ----------

// Set by abroad.js (it imports this module, so the link is made at run time).
export const abroadHooks = { objective: null, took: null, prepare: null };

export function setObjective(world, club) {
  const tier = COUNTRY.tiers[club.tier];
  if (!tier || club.abroad) return; // clubs abroad get theirs from their own league (abroad.js)
  const rivals = Object.values(world.clubs).filter(c => c.tier === club.tier && c.slot === club.slot).sort((a, b) => b.rep - a.rep);
  const n = rivals.length, rank = rivals.findIndex(c => c.id === club.id) + 1;
  let obj, pos;
  const poEnd = tier.playoff ? tier.playoff.from + (tier.playoff.type === 'nls6' || tier.playoff.type === 'efl6' ? 5 : 3) : tier.up;
  if (club.tier === 0 && rank <= 2) { obj = 'Win the title'; pos = 1; }
  else if (tier.up && rank <= tier.up) { obj = 'Win promotion'; pos = tier.up; }
  else if (tier.up && rank <= poEnd) { obj = 'Reach the play-offs'; pos = poEnd; }
  else if (club.tier === 0 && rank <= 6) { obj = 'Finish in the top six'; pos = 6; }
  else if (rank > n - tier.down - 3) { obj = 'Avoid relegation'; pos = n - tier.down; }
  else if (rank <= n / 2) { obj = 'Finish in the top half'; pos = Math.floor(n / 2); }
  else { obj = 'Finish mid-table'; pos = Math.round(n * 0.65); }
  club.board.obj = obj; club.board.objPos = pos; club.board.games = 0;
}

export function setAllObjectives(world) {
  for (const c of Object.values(world.clubs)) { if (!c.board) c.board = { conf: 60 }; setObjective(world, c); }
}

// After every league match.
export function boardAfterMatch(world, clubId, won, drew, lost) {
  const c = world.clubs[clubId];
  if (!c || !c.board) return;
  c.board.games = (c.board.games || 0) + 1;
  c.board.conf = Math.max(0, Math.min(100, c.board.conf + (won ? 1.6 : lost ? -1.8 : 0.1)));
  if (clubId === world.followed && world.mgr && world.mgr.club === clubId) {
    const h = world.mgr.hist[world.mgr.hist.length - 1];
    if (h) { if (won) h.w++; else if (lost) h.l++; else h.d++; }
    world.mgr.games++;
    afterOurMatch(world, won, lost, world.user && world.user.tactics && world.user.tactics.style);
  }
}

// Weekly: compare league position with the objective.
function boardWeek(world, positions) {
  for (const c of Object.values(world.clubs)) {
    if (!c.board || !c.board.obj || !positions[c.id]) continue;
    const { pos, n, played } = positions[c.id];
    if (played < 6) continue;
    let gap = (c.board.objPos - pos) / n; // positive: doing better than asked
    if (gap < 0 && world.mgr && c.id === world.mgr.club) gap *= 1.2 - 0.4 * abOf(world, c, 'media') / 100; // media handling
    c.board.conf = Math.max(0, Math.min(100, c.board.conf + gap * 4 + (c.board.conf < 50 ? 0.4 : -0.3)));
  }
}

// ---------- Weekly business ----------

export function managerWeek(world, positions) {
  boardWeek(world, positions);
  const m = world.mgr;
  // Computer-managed clubs dismiss managers who have lost the board.
  for (const c of Object.values(world.clubs)) {
    if (!c.board || !c.mgr || !c.mgr.ai || !positions[c.id]) continue;
    if (positions[c.id].played >= 8 && c.board.conf < 12 && chance(0.6)) {
      world.sackings = (world.sackings || 0) + 1;
      c.mgr.rep = Math.max(5, c.mgr.rep - 5);
      world.aiMgrs.push(c.mgr);
      world.news.unshift({ d: world.date, text: `${c.name} have sacked their manager, ${c.mgr.name}.` });
      c.mgr = null;
      openVacancy(world, c);
    }
  }
  if (m) {
    ensureAbilities(m);
    if (m.nt) { m.savings += (m.nt.salary || 0) * (m.agent ? 0.9 : 1); m.experienceDays += 7; }
    if (m.club) {
      const c = world.clubs[m.club];
      m.savings += m.salary * (m.agent ? 0.9 : 1); // the agent takes 10%
      m.experienceDays += 7;
      if (c.board.conf < 12 && positions[c.id] && positions[c.id].played >= 8) leaveJob(world, 'sacked');
      else if (c.board.conf < 28 && world.date - (m.warned || 0) > 60) {
        m.warned = world.date;
        world.news.unshift({ d: world.date, text: `The ${c.name} board are ${confWord(c.board.conf)} with results. Their objective was: ${c.board.obj.toLowerCase()}.` });
      }
    }
    // Courses and lessons.
    if (m.study && world.date >= m.study.end) {
      m.badges.push(m.study.badge);
      licenceBoost(m);
      world.news.unshift({ d: world.date, text: `${m.name} has passed the ${BADGES[m.study.badge].name}. The coaching abilities rise, and their limit goes up.` });
      m.study = null;
    }
    if (m.learning) {
      m.savings -= LESSON_COST;
      m.learning.prog += 2.5 + rand() * 1.5;
      if (m.learning.prog >= 100) { m.langs.push(m.learning.lang); world.news.unshift({ d: world.date, text: `${m.name} can now speak ${m.learning.lang}.` }); m.learning = null; }
    }
    if (!m.club && !m.nt && m.stand > 12) bumpStand(m, -0.05, 12); // out of work, slowly out of mind
    abilityWeek(world);
  }
  fillVacancies(world);
  world.mgrOffers = (world.mgrOffers || []).filter(o => o.expires >= world.date && (o.renewal || (o.lite ? (world.abroadVac || []).some(v => v.club === o.club) : world.vacancies.some(v => v.club === o.club))));
}

// A club with a style of its own prefers a manager who is good at it.
export function styleBonus(world, mgr, club, style = clubStyle(world, club)) {
  return style ? styleFit(styleAbOf(world, mgr, style)) : 0;
}
function candidateScore(world, mgr, club, style) {
  return mgr.rep + styleBonus(world, mgr, club, style) + normal() * 6 - Math.max(0, levelRep(club.tier) - 12 - mgr.rep) * 1.5;
}

function fillVacancies(world) {
  const m = world.mgr;
  for (const v of world.vacancies.slice()) {
    const club = world.clubs[v.club];
    // Clubs sound out the human manager if his reputation fits, more often with an agent.
    if (m && m.club !== club.id && !world.mgrOffers.some(o => o.club === club.id) && badgeOk(m, club.tier)) {
      const fit = m.rep + styleBonus(world, m, club) - (levelRep(club.tier) - 10);
      const form = m.club ? (world.clubs[m.club].board.conf - 50) / 50 : 0;
      if (fit > -4 && chance(Math.min(0.5, 0.08 + fit * 0.02 + form * 0.1) * (m.agent ? 1.6 : 1))) {
        const salary = Math.round(salaryFor(world, club, m.rep) * (m.agent ? 1.15 : 1) / 50) * 50;
        world.mgrOffers.push({ club: club.id, salary, years: 2 + (fit > 10 ? 1 : 0), expires: world.date + 10 });
        world.news.unshift({ d: world.date, text: `${club.name} have approached you about becoming their manager. See the Career page.` });
      }
    }
    if (world.date < v.decide) continue;
    // Appointment: the best candidate from out-of-work managers, managers at smaller clubs, and the human applicant.
    const pool = world.aiMgrs.slice();
    for (const c of Object.values(world.clubs)) if (c.mgr && c.mgr.ai && c.tier > club.tier && chance(0.15)) pool.push({ ...c.mgr, from: c.id });
    let best = null, bs = -1e9;
    const cst = clubStyle(world, club);
    for (const cand of pool) { const s = candidateScore(world, cand, club, cst); if (s > bs) { bs = s; best = cand; } }
    const applied = m && m.applied.includes(club.id) && badgeOk(m, club.tier);
    if (applied) {
      const us = candidateScore(world, m, club, cst) + (m.club ? 2 : 0);
      if (us >= bs) {
        world.mgrOffers.push({ club: club.id, salary: salaryFor(world, club, m.rep), years: 2, expires: world.date + 7, applied: true });
        world.news.unshift({ d: world.date, text: `${club.name} have offered you the manager's job after your interview. See the Career page.` });
        v.decide = world.date + 8; // they wait for an answer
        continue;
      }
      m.applied = m.applied.filter(x => x !== club.id);
      world.news.unshift({ d: world.date, text: `${club.name} have appointed someone else after your interview.` });
    }
    if (!best) best = makeAIManager(world, levelRep(club.tier));
    if (best.from) {
      const old = world.clubs[best.from];
      if (old && old.mgr && old.mgr.id === best.id) { old.mgr = null; openVacancy(world, old); }
      delete best.from;
    } else world.aiMgrs = world.aiMgrs.filter(x => x.id !== best.id);
    club.mgr = best;
    club.mgrSalary = salaryFor(world, club, best.rep);
    club.board.conf = 60;
    world.vacancies = world.vacancies.filter(x => x !== v);
    world.news.unshift({ d: world.date, text: `${club.name} have appointed ${best.name} as manager.` });
  }
  while (world.aiMgrs.length < 20) world.aiMgrs.push(makeAIManager(world, 15 + rand() * 40));
}

// ---------- End of season ----------

export function managerSeasonEnd(world, review) {
  const m = world.mgr;
  for (const d of review.divisions) {
    for (const c of Object.values(world.clubs).filter(x => x.hist.length && x.hist[x.hist.length - 1][0] === review.season && x.hist[x.hist.length - 1][1] === d.t && x.hist[x.hist.length - 1][2] === d.s)) {
      const h = c.hist[c.hist.length - 1], pos = h[3], n = h[4];
      if (!c.board || !c.board.obj) continue;
      const promoted = d.promoted.includes(c.id), relegated = d.relegated.includes(c.id), champ = d.champion === c.id;
      const met = pos <= c.board.objPos || promoted;
      let delta = met ? 15 : -12 - Math.max(0, pos - c.board.objPos) / n * 30;
      if (promoted) delta += 20; if (champ) delta += 15; if (relegated) delta -= 25;
      c.board.conf = Math.max(0, Math.min(100, c.board.conf * 0.6 + 24 + delta));
      // Reputation follows results relative to expectations, and the level of the job.
      const mg = c.mgr;
      if (mg) {
        const rd = (c.board.objPos - pos) / n * 10 + (promoted ? 6 : 0) + (champ ? 8 : 0) - (relegated ? 6 : 0);
        if (!mg.ai && m) {
          // Our standing moves with results; reputation is half standing, half abilities.
          ensureAbilities(m);
          bumpStand(m, rd + (levelRep(c.tier) - m.stand) * 0.05, 5, 99);
          mg.rep = m.rep;
          addXp(world, (met ? 15 : 0) + (promoted ? 15 : 0) + (champ ? 20 : 0));
        } else mg.rep = Math.max(5, Math.min(99, mg.rep + rd + (levelRep(c.tier) - mg.rep) * 0.05));
        if (!mg.ai && m) {
          if (hooks.recSeason) hooks.recSeason(world, { s: seasonLabel(review.season), cid: c.id, club: c.name, div: d.name, lvl: d.t, pos, n, pts: h[6] || 0 });
          const hh = m.hist[m.hist.length - 1];
          if (hh) { if (champ) hh.honours.push(`${d.name} champions ${seasonLabel(review.season)}`); else if (promoted) hh.honours.push(`Promoted from ${d.name} ${seasonLabel(review.season)}`); }
        }
      }
      if (mg && mg.ai && (c.board.conf < 20 || (relegated && c.board.conf < 45))) {
        world.sackings = (world.sackings || 0) + 1;
        world.aiMgrs.push(mg); c.mgr = null; openVacancy(world, c);
        world.news.unshift({ d: world.date, text: `${c.name} have parted company with ${mg.name} after the season.` });
      }
    }
  }
  if (m && m.club) {
    const c = world.clubs[m.club];
    m.age++;
    if (c.board.conf < 20) leaveJob(world, 'sacked');
    else if (m.conEnd <= world.season + 1 && c.board.conf >= 45 && !world.mgrOffers.some(o => o.club === c.id)) {
      // The board offer a new deal before the contract runs out.
      world.mgrOffers.push({ club: c.id, salary: Math.round(salaryFor(world, c, m.rep) * 1.05 / 50) * 50, years: 2, expires: world.date + 40, renewal: true });
      world.news.unshift({ d: world.date, text: `The ${c.name} board have offered you a new contract. See the Career page.` });
    }
  } else if (m) m.age++;
}

// 1 July: contracts that have run out.
export function managerSummer(world) {
  const m = world.mgr;
  if (m && m.club && m.conEnd <= world.season) leaveJob(world, 'expired');
  setAllObjectives(world);
}

export function acceptMgrOffer(world, o) {
  const m = world.mgr;
  world.mgrOffers = world.mgrOffers.filter(x => x !== o);
  if (o.renewal) {
    m.salary = o.salary; m.conEnd = Math.max(m.conEnd, world.season + o.years);
    world.clubs[m.club].mgrSalary = o.salary;
    world.news.unshift({ d: world.date, text: `${m.name} has signed a new contract until June ${m.conEnd}.` });
    return;
  }
  if (o.lite && abroadHooks.prepare) abroadHooks.prepare(world, o);
  if (!world.clubs[o.club] || !badgeOk(m, world.clubs[o.club].tier)) return;
  takeJob(world, o.club, o.salary, o.years);
}

export function startBadge(world, b) {
  const m = world.mgr, info = BADGES[b];
  const busy = studying(m);
  if (busy) return `You can only study one thing at a time, and you are on ${busy}.`;
  if (m.study || m.badges.includes(b) || (info.needs && !m.badges.includes(info.needs))) return 'You cannot start that course now.';
  if (b === 'P' && m.experienceDays < 365) return 'The Pro Licence needs at least a year as a head coach since gaining the A Licence.';
  if (m.savings < info.cost) return `You need ${money(info.cost)} to enrol.`;
  m.savings -= info.cost;
  m.study = { badge: b, start: world.date, end: world.date + info.days };
  return `Enrolled on the ${info.name}. It finishes on ${formatDate(m.study.end, false)}.`;
}

export function startLanguage(world, lang) {
  const m = world.mgr;
  const busy = studying(m);
  if (busy) return `You can only study one thing at a time, and you are on ${busy}.`;
  m.learning = { lang, prog: 0 };
  return `Lessons in ${lang} start this week at ${money(LESSON_COST)} a week.`;
}

export { LESSON_COST };

hooks.leaveClub = world => leaveJob(world, 'resigned');
