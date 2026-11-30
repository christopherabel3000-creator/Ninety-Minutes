// Manager abilities: how good the manager is at each part of the job (1 to 100). They grow with use, with XP
// spent on them, with licences and with short courses, and never go down. Reputation is half the ability average
// and half standing (results). Where a member of staff covers the same area, the effect is half his rating and
// half the manager's. Computer managers have abilities too, made to match their reputation.
import { hooks } from './hooks.js';

export const ABILITIES = {
  att: { name: 'Attacking coaching', group: 'Coaching', note: 'Training for finishing, dribbling, crossing and composure (with your attacking coach).' },
  def: { name: 'Defensive coaching', group: 'Coaching', note: 'Training for tackling, marking, positioning and heading (with your defending coach).' },
  gk: { name: 'Goalkeeper coaching', group: 'Coaching', note: 'Goalkeepers in training (with your goalkeeping coach).' },
  fit: { name: 'Fitness', group: 'Coaching', note: 'Pace, stamina and strength training and recovery between games (with your fitness coach).' },
  sp: { name: 'Set pieces', group: 'Coaching', note: 'How well corner and free-kick routines work.' },
  youth: { name: 'Youth development', group: 'Development', note: 'How fast young players grow, and the youngsters the academy brings in (with your head of youth development).' },
  teach: { name: 'Tactical teaching', group: 'Development', note: 'How fast the team learns formations.' },
  read: { name: 'Reading the game', group: 'Matchday', note: 'How much your changes during a match help, above all in the second half.' },
  mot: { name: 'Motivation', group: 'Matchday', note: 'How well team talks land.' },
  man: { name: 'Man management', group: 'People', note: 'How talks with unhappy players go, and whether they believe your promises.' },
  disc: { name: 'Discipline', group: 'People', note: 'Fewer cards, and a steadier dressing room.' },
  media: { name: 'Media handling', group: 'People', note: 'Press conferences, and keeping the board calm when results go badly.' },
  jab: { name: 'Judging ability', group: 'Recruitment', note: 'How close estimates of other players are (with your chief scout).' },
  jpot: { name: 'Judging potential', group: 'Recruitment', note: 'How close guesses of what youngsters could become are.' },
  neg: { name: 'Negotiation', group: 'Recruitment', note: 'Fees and wages in transfers and contracts; with a national team, winning over dual nationals.' },
  s_balanced: { name: 'Balanced style', group: 'Styles', style: 'balanced' },
  s_possession: { name: 'Possession style', group: 'Styles', style: 'possession' },
  s_counter: { name: 'Counter-attack style', group: 'Styles', style: 'counter' },
  s_direct: { name: 'Direct style', group: 'Styles', style: 'direct' },
  s_press: { name: 'High press style', group: 'Styles', style: 'press' },
  s_bus: { name: 'Park the bus style', group: 'Styles', style: 'bus' },
};
export const KEYS = Object.keys(ABILITIES);
export const CORE = KEYS.filter(k => !k.startsWith('s_'));
export const STYLE_KEYS = KEYS.filter(k => k.startsWith('s_'));
export const GROUPS = ['Coaching', 'Development', 'Matchday', 'People', 'Recruitment', 'Styles'];
export const STYLE_AB = Object.fromEntries(STYLE_KEYS.map(k => [ABILITIES[k].style, k]));
for (const k of STYLE_KEYS) ABILITIES[k].note = 'The team learns this style faster, and it works a little better on the pitch.';

// Abilities whose ceiling is set by the coaching licences.
const CEILED = new Set(['att', 'def', 'gk', 'fit', 'sp', 'youth', 'teach', ...STYLE_KEYS]);
// Abilities weakened when the manager does not speak the language where he works.
const LANG_AB = new Set(['man', 'mot', 'teach']);
// Staff roles that share an area with an ability.
export const ROLE_AB = { attack: 'att', defence: 'def', gk: 'gk', fitness: 'fit', youth: 'youth', scout: 'jab' };

export const BACKGROUNDS = {
  pro: { name: 'Former professional player', strong: ['mot', 'media', 'disc'], weak: ['jab', 'jpot', 'youth'], pool: 40, note: 'Strong motivation, media handling and discipline; weak at recruitment and youth development.' },
  academy: { name: 'Academy coach', strong: ['youth', 'teach', 'jpot'], weak: [], pool: 40, note: 'Strong youth development, tactical teaching and judging potential.' },
  scout: { name: 'Scout', strong: ['jab', 'jpot', 'neg'], weak: [], pool: 40, note: 'Strong at judging ability and potential, and at negotiation.' },
  educator: { name: 'Coach educator', strong: ['att', 'def', 'gk', 'fit', 'sp', 'teach'], weak: ['man', 'disc', 'media'], pool: 40, small: true, note: 'Strong across coaching and tactical teaching; weak with people.' },
  sunday: { name: 'Sunday league coach', strong: [], weak: [], pool: 80, flat: true, note: 'Level across everything but low, with the most points to spend.' },
};

// The world in play, for effects worked out where no world is passed (set by main.js).
export const CTX = { world: null };
export function setWorld(w) { CTX.world = w; }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

export function abWord(v) { return v >= 90 ? 'World-class' : v >= 78 ? 'Excellent' : v >= 65 ? 'Very good' : v >= 52 ? 'Good' : v >= 40 ? 'Competent' : v >= 20 ? 'Basic' : 'Poor'; }

// ---------- Our manager ----------

export function newAbilities(bg, style) {
  const B = BACKGROUNDS[bg] || BACKGROUNDS.sunday;
  const ab = {};
  for (const k of KEYS) ab[k] = B.flat ? 22 : k.startsWith('s_') ? 15 : 24;
  if (B.flat) for (const k of STYLE_KEYS) ab[k] = 18;
  for (const k of B.strong) ab[k] += B.small ? 12 : 18;
  for (const k of B.weak) ab[k] -= 8;
  const sk = STYLE_AB[style] || 's_balanced';
  ab[sk] += 25;
  return ab;
}

export function ceilingOf(m, k) {
  if (!CEILED.has(k)) return 100;
  const b = m.badges || [];
  return b.includes('P') ? 100 : b.includes('A') ? 85 : b.includes('B') ? 70 : b.includes('C') ? 55 : 40;
}

export function ensureAbilities(m) {
  if (!m) return;
  if (!m.ab) m.ab = newAbilities('sunday', 'balanced');
  for (const k of KEYS) if (m.ab[k] === undefined) m.ab[k] = 20;
  if (m.xp === undefined) m.xp = 0;
  if (m.stand === undefined) { m.stand = m.rep ?? 12; syncRep(m); }
}

// The ability average that counts for reputation: the core abilities and the best two styles.
export function abilityAverage(ab) {
  const styles = STYLE_KEYS.map(k => ab[k]).sort((a, b) => b - a).slice(0, 2);
  const v = [...CORE.map(k => ab[k]), ...styles];
  return v.reduce((a, b) => a + b, 0) / v.length;
}
export function syncRep(m) {
  if (!m || !m.ab) return;
  m.rep = r2(clamp(0.5 * abilityAverage(m.ab) + 0.5 * (m.stand ?? 12), 0, 100));
}
// Standing moves with results; reputation follows.
export function bumpStand(m, d, lo = 0, hi = 100) {
  if (!m) return;
  ensureAbilities(m);
  m.stand = r2(clamp(m.stand + d, lo, hi));
  syncRep(m);
}
export function setStand(m, v) { ensureAbilities(m); m.stand = r2(clamp(v, 0, 100)); syncRep(m); }

// Growth from doing the job: smaller the higher the ability, never past the licence ceiling.
export function grow(world, k, base) {
  const m = world && world.mgr;
  if (!m || !m.ab || !(k in m.ab) || base <= 0) return;
  const cap = ceilingOf(m, k);
  if (m.ab[k] >= cap) return;
  m.ab[k] = r2(Math.min(cap, m.ab[k] + base * Math.max(0.08, 1 - m.ab[k] / 110)));
}
export function addXp(world, n) { const m = world && world.mgr; if (m && m.ab) m.xp = Math.round((m.xp || 0) + n); }

export function xpCost(v) { return 1 + Math.floor(v / 15); }
export function spendXp(world, k) {
  const m = world.mgr;
  if (!m || !m.ab || !(k in m.ab)) return 'Unknown ability.';
  const v = Math.floor(m.ab[k]), cost = xpCost(v);
  if (m.ab[k] >= ceilingOf(m, k)) return `${ABILITIES[k].name} is at its limit (${ceilingOf(m, k)}) for your licences.`;
  if ((m.xp || 0) < cost) return `You need ${cost} XP to raise ${ABILITIES[k].name.toLowerCase()}; you have ${m.xp || 0}.`;
  m.xp -= cost;
  m.ab[k] = Math.min(ceilingOf(m, k), v + 1);
  syncRep(m);
  return `${ABILITIES[k].name} is now ${Math.floor(m.ab[k])}. ${m.xp} XP left.`;
}

// Short paid courses: one ability, six weeks, four points.
export const COURSE_DAYS = 42, COURSE_GAIN = 4;
export function courseCost(v) { return Math.round((400 + v * v * 0.5) / 50) * 50; }
export function studying(m) {
  if (!m) return null;
  if (m.study) return 'a licence course';
  if (m.learning) return `${m.learning.lang} lessons`;
  if (m.course) return `the ${ABILITIES[m.course.k].name.toLowerCase()} course`;
  return null;
}
export function startCourse(world, k, money) {
  const m = world.mgr;
  if (!ABILITIES[k]) return 'Unknown course.';
  const busy = studying(m);
  if (busy) return `You can only study one thing at a time, and you are on ${busy}.`;
  if (m.ab[k] >= ceilingOf(m, k)) return `${ABILITIES[k].name} is already at its limit for your licences.`;
  const cost = courseCost(Math.floor(m.ab[k]));
  if (m.savings < cost) return `The course costs ${money(cost)}.`;
  m.savings -= cost;
  m.course = { k, end: world.date + COURSE_DAYS };
  return `Enrolled on the ${ABILITIES[k].name.toLowerCase()} course for ${money(cost)}. It takes six weeks.`;
}
// Weekly: finished courses. A new licence also lifts the coaching abilities.
export function abilityWeek(world) {
  const m = world.mgr;
  if (!m || !m.ab) return;
  if (m.course && world.date >= m.course.end) {
    const k = m.course.k;
    m.ab[k] = Math.min(ceilingOf(m, k), r2(m.ab[k] + COURSE_GAIN));
    world.news.unshift({ d: world.date, text: `${m.name} has finished the ${ABILITIES[k].name.toLowerCase()} course. ${ABILITIES[k].name} is now ${Math.floor(m.ab[k])}.` });
    m.course = null;
  }
  syncRep(m);
}
export function licenceBoost(m) {
  for (const k of CEILED) m.ab[k] = Math.min(ceilingOf(m, k), r2(m.ab[k] + 5));
  syncRep(m);
}

// ---------- Computer managers ----------

function hash(n) { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }
export function aiAbilities(mgr) {
  if (mgr.abx) return mgr.abx;
  const base = clamp((mgr.rep ?? 40) * 0.85 + 8, 10, 95), id = (mgr.id || 1) * 37;
  const fav = Math.floor(hash(id + 999) * STYLE_KEYS.length);
  mgr.abx = KEYS.map((k, i) => {
    const s = k.startsWith('s_') ? (STYLE_KEYS.indexOf(k) === fav ? 15 : -8) : 0;
    const noise = (hash(id + i) + hash(id + i + 100) - 1) * 22;
    return Math.round(clamp(base + s + noise, 5, 99));
  });
  return mgr.abx;
}

// ---------- Who manages a club, and his ability there ----------

export function isOurs(world, club) {
  const m = world && world.mgr;
  if (!m || !club) return false;
  if (club.nt) return !!(m.nt && m.nt.code === club.nt);
  return m.club === club.id;
}
// How much of an ability the manager can use where he works: full if he speaks the language, 75% if he does not,
// in between while he is learning it.
export function langFactor(world, club) {
  const m = world.mgr;
  if (!m || !hooks.languageOf) return 1;
  const code = club.nt || club.abroad || 'ENG';
  const l = hooks.languageOf(code);
  if (!l || (m.langs || []).includes(l)) return 1;
  if (m.learning && m.learning.lang === l) return 0.75 + 0.25 * Math.min(100, m.learning.prog) / 100;
  return 0.75;
}
export function abOf(world, club, k) {
  world = world || CTX.world;
  if (!world || !club) return 50;
  if (isOurs(world, club)) {
    const m = world.mgr;
    if (!m.ab) ensureAbilities(m);
    return (m.ab[k] ?? 20) * (LANG_AB.has(k) ? langFactor(world, club) : 1);
  }
  if (club.nt) return 50;
  if (!club.mgr) return 35; // a caretaker
  if (!club.mgr.ai && world.mgr) return world.mgr.ab ? world.mgr.ab[k] : 40;
  return aiAbilities(club.mgr)[KEYS.indexOf(k)];
}
// A staff member's rating blended half and half with the manager's ability in the same area.
export function blendStaff(world, club, role, staffVal) {
  const k = ROLE_AB[role];
  world = world || CTX.world;
  if (!k || !world) return staffVal;
  return 0.5 * staffVal + 0.5 * abOf(world, club, k);
}
// A computer manager's or candidate's ability in a style (for hiring).
export function styleAbOf(world, mgr, style) {
  const k = STYLE_AB[style];
  if (!k) return 50;
  if (mgr && !mgr.ai && world.mgr && mgr === world.mgr) return world.mgr.ab ? world.mgr.ab[k] : 50;
  return mgr ? aiAbilities(mgr)[KEYS.indexOf(k)] : 50;
}
// In hiring: a club with a style of its own counts his ability in it as reputation, one point for every 10 above or
// below 50, up to five either way.
export function styleFit(abil) { return clamp((abil - 50) / 10, -5, 5); }

// ---------- Effects on the pitch (match.js) ----------
export function styleFactor(world, club, style) { return 1 + 0.025 * (abOf(world, club, STYLE_AB[style] || 's_balanced') - 50) / 50; }
export function readFactor(world, club) { return 1 + 0.02 * (abOf(world, club, 'read') - 50) / 50; }
export function setPieceFactor(world, club) { return 0.88 + 0.24 * abOf(world, club, 'sp') / 100; }
export function disciplineFactor(world, club) { return 1.15 - 0.3 * abOf(world, club, 'disc') / 100; }
// How fast the team learns (familiar.js): formations from tactical teaching, styles from the style ability.
export function learnFactor(world, club, k) { return 0.6 + 0.8 * abOf(world, club, k) / 100; }

// ---------- Weekly growth from the job (squad.js weekTick) ----------
const FOCUS_AB = { fitness: ['fit'], attacking: ['att'], defending: ['def'], passing: ['teach'], matchprep: ['read'], recovery: ['fit'], tactics: ['teach'] };
export function weeklyGrowth(world, club, focus, styleNow) {
  const m = world.mgr;
  if (!m || !m.ab || !club) return;
  for (const k of FOCUS_AB[focus] || []) grow(world, k, 0.1);
  if (focus === 'tactics' && styleNow) grow(world, STYLE_AB[styleNow], 0.06);
  if (focus === 'balanced') for (const k of ['att', 'def', 'fit']) grow(world, k, 0.03);
  grow(world, 'gk', 0.025);
  if (club.academy && club.academy.length) grow(world, 'youth', 0.03);
  if (club.sp) grow(world, 'sp', 0.02);
  // Learning from better staff.
  for (const [role, k] of Object.entries(ROLE_AB)) {
    const s = club.staff && club.staff[role];
    if (s && s.rating > m.ab[k]) grow(world, k, 0.03 * (s.rating - m.ab[k]) / 20);
  }
}
// After each match we manage: experience on the touchline, and XP for the result.
export function afterOurMatch(world, won, lost, style) {
  const m = world.mgr;
  if (!m || !m.ab) return;
  grow(world, 'read', 0.06); grow(world, 'disc', 0.03); grow(world, 'teach', 0.02);
  if (style) grow(world, STYLE_AB[style], 0.06);
  addXp(world, won ? 3 : lost ? 1 : 2);
}
