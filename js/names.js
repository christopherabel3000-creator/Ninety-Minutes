// Names: the game ships only made-up league, cup and club names. Players can rename any of them, copy their
// names out as a list, and load a list back in (their own, or one shared with them).
//
// List format, one entry per line (blank lines and lines starting with # are ignored):
//   country ESP                       the country the following lines belong to
//   league 2: Segunda División        a level's name (level 1 is the top)
//   group 3.1: Grupo 1                a regional group or conference (level 3, group 1)
//   cup cup: Copa del Rey             a cup (England: cup, lc, trophy; elsewhere: cup)
//   club 1: Real Madrid / Madrid      clubs at a level, strongest first; the town after / is optional
//   club 3.1: ...                     clubs in one group of a level
//   club feeder: ...                  clubs below the modelled levels
//   competition ucl: Champions League a continental or international competition (no country line needed)
// Club lines rename the clubs currently at that level (or group), strongest first, so a list fits any career,
// best of all one that has just started.
import { COUNTRY } from './world.js';
import { CFG } from './lite.js';
import { ENGLISH_CUPS, CUP_NAMES } from './cups.js';
import { COMP_NAMES, COMP_DEFAULTS } from './continental.js';
import { NAT_COMP_NAMES, NAT_COMP_DEFAULTS } from './national.js';

// Every renamable competition key, continental then international, with what it is.
export const COMPETITIONS = [
  ...Object.keys(COMP_DEFAULTS).map(k => [k, COMP_DEFAULTS[k], 'club']),
  ...Object.keys(NAT_COMP_DEFAULTS).filter(k => k !== 'friendly').map(k => [k, NAT_COMP_DEFAULTS[k], 'nation']),
];

// The game's own names, kept so renames can be undone and a different save can be loaded cleanly.
const DEFAULTS = {
  ENG: { tiers: COUNTRY.tiers.map(t => t.name), cups: ENGLISH_CUPS.map(c => c.name) },
  ...Object.fromEntries(Object.values(CFG).map(C => [C.code, {
    tiers: C.tiers.map(t => t.name),
    groups: C.tiers.map(t => (t.groups || []).map(g => g.name)),
    cups: (C.cups || []).map(c => c.name),
  }])),
};

function store(world) {
  world.names = world.names || { leagues: {}, groups: {}, cups: {} };
  world.names.comps = world.names.comps || {};
  return world.names;
}

// Put the save's league, group and cup names into effect.
export function applyLabels(world) {
  const N = (world && world.names) || { leagues: {}, groups: {}, cups: {} };
  const cn = N.comps || {};
  for (const k of Object.keys(COMP_DEFAULTS)) COMP_NAMES[k] = cn[k] || COMP_DEFAULTS[k];
  for (const k of Object.keys(NAT_COMP_DEFAULTS)) NAT_COMP_NAMES[k] = cn[k] || NAT_COMP_DEFAULTS[k];
  const lg = c => N.leagues[c] || {}, gp = c => N.groups[c] || {}, cp = c => N.cups[c] || {};
  COUNTRY.tiers.forEach((t, i) => { t.name = lg('ENG')[i + 1] || DEFAULTS.ENG.tiers[i]; if (t.slots && t.slots[0]) t.slots[0].name = t.name; });
  ENGLISH_CUPS.forEach((c, i) => { c.name = cp('ENG')[c.key] || DEFAULTS.ENG.cups[i]; CUP_NAMES[c.key] = c.name; });
  if (world && world.cups) world.cups.forEach(c => { c.name = CUP_NAMES[c.key] || c.name; });
  for (const C of Object.values(CFG)) {
    const D = DEFAULTS[C.code];
    C.tiers.forEach((t, i) => {
      t.name = lg(C.code)[i + 1] || D.tiers[i];
      (t.groups || []).forEach((g, k) => { g.name = gp(C.code)[`${i + 1}.${k + 1}`] || D.groups[i][k]; });
    });
    (C.cups || []).forEach((c, i) => { c.name = cp(C.code)[i === 0 ? 'cup' : `cup${i + 1}`] || D.cups[i]; });
    const L = world && world.lite && world.lite.c[C.code];
    if (!L) continue;
    for (const d of L.divs) {
      const tier = C.tiers[d.t];
      if (d.phase !== undefined) d.name = `${tier.name}, ${tier.apcl.phases[d.phase].name}`;
      else d.name = tier.groups ? `${tier.name}, ${tier.groups[d.g].name}` : tier.name;
    }
    L.cups.forEach((c, i) => { if (C.cups[i]) c.name = C.cups[i].name; });
  }
}

export function renameLeague(world, code, level, name) {
  const N = store(world);
  N.leagues[code] = N.leagues[code] || {};
  if (name && name.trim()) N.leagues[code][level] = name.trim(); else delete N.leagues[code][level];
  applyLabels(world);
}
export function renameGroup(world, code, key, name) {
  const N = store(world);
  N.groups[code] = N.groups[code] || {};
  if (name && name.trim()) N.groups[code][key] = name.trim(); else delete N.groups[code][key];
  applyLabels(world);
}
export function renameComp(world, key, name) {
  const N = store(world);
  if (name && name.trim()) N.comps[key] = name.trim(); else delete N.comps[key];
  applyLabels(world);
}
export function renameCup(world, code, key, name) {
  const N = store(world);
  N.cups[code] = N.cups[code] || {};
  if (name && name.trim()) N.cups[code][key] = name.trim(); else delete N.cups[code][key];
  applyLabels(world);
}

// Clubs at a level (or one group of it), strongest first. Level 'feeder' is below the modelled levels.
function clubsAt(world, code, level, group) {
  if (code === COUNTRY.code) {
    let list;
    if (level === 'feeder') list = (world.feeder || []).map(id => world.clubs[id]);
    else list = Object.values(world.clubs).filter(c => c.tier === level - 1 && !c.abroad);
    return list.filter(Boolean).sort((a, b) => (b.rep ?? b.str) - (a.rep ?? a.str) || b.str - a.str);
  }
  const L = world.lite && world.lite.c[code];
  if (!L) return [];
  const n = CFG[code].tiers.length;
  const t = level === 'feeder' ? n : level - 1;
  return Object.values(L.clubs).filter(c => c.t === t && (group === null || c.g === group - 1)).sort((a, b) => b.str - a.str);
}

export function renameClub(club, name, town) {
  if (name && name.trim()) { if (!club.baseName) club.baseName = club.name; club.name = name.trim(); }
  else if (club.baseName) { club.name = club.baseName; delete club.baseName; }
  if (town !== undefined) { if (town && town.trim()) club.dtown = town.trim(); else delete club.dtown; }
}

// A foreign club that is also run in full detail has a second record: keep its name the same, or the next sync
// between the two would bring the old name back.
function mirrorName(world, lc) {
  const c = world.clubs[lc.id];
  if (!c || !c.abroad) return;
  for (const k of ['name', 'baseName', 'dtown']) { if (lc[k] === undefined) delete c[k]; else c[k] = lc[k]; }
}
export function renameLiteClub(world, lc, name, town) { renameClub(lc, name, town); mirrorName(world, lc); }

// Give a world the names of another one made from the same start (their clubs have the same numbers).
export function copyNames(from, to) {
  to.names = structuredClone(from.names);
  const put = (a, b) => { if (a && b) for (const k of ['name', 'baseName', 'dtown']) { if (a[k] === undefined) delete b[k]; else b[k] = a[k]; } };
  for (const c of Object.values(to.clubs)) if (!c.abroad) put(from.clubs[c.id], c);
  for (const L of Object.values(to.lite.c)) for (const lc of Object.values(L.clubs)) { put(from.lite.c[L.code].clubs[lc.id], lc); mirrorName(to, lc); }
  applyLabels(to);
}

// Load a names list. Returns a short report.
export function loadNames(world, text) {
  const N = store(world);
  let code = null, leagues = 0, cups = 0, clubs = 0, groups = 0, comps = 0;
  const known = new Set(COMPETITIONS.map(c => c[0]));
  const bad = [];
  const queues = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let m;
    if ((m = line.match(/^country\s+([A-Za-z]{3})\b/i))) {
      code = m[1].toUpperCase();
      if (code !== COUNTRY.code && !CFG[code]) { bad.push(`unknown country ${code}`); code = null; }
      continue;
    }
    if ((m = line.match(/^competition\s+(\w+)\s*:\s*(.+)$/i))) {
      if (known.has(m[1])) { N.comps[m[1]] = m[2].trim(); comps++; } else bad.push(line.slice(0, 40));
      continue;
    }
    if (!code) continue;
    if ((m = line.match(/^league\s+(\d+)\s*:\s*(.+)$/i))) { (N.leagues[code] = N.leagues[code] || {})[+m[1]] = m[2].trim(); leagues++; continue; }
    if ((m = line.match(/^group\s+(\d+\.\d+)\s*:\s*(.+)$/i))) { (N.groups[code] = N.groups[code] || {})[m[1]] = m[2].trim(); groups++; continue; }
    if ((m = line.match(/^cup\s+(\w+)\s*:\s*(.+)$/i))) { (N.cups[code] = N.cups[code] || {})[m[1]] = m[2].trim(); cups++; continue; }
    if ((m = line.match(/^club\s+(feeder|\d+(?:\.\d+)?)\s*:\s*(.+)$/i))) {
      const key = `${code}|${m[1]}`;
      const [name, town] = m[2].split('/').map(x => x.trim());
      (queues[key] = queues[key] || []).push({ name, town });
      continue;
    }
    bad.push(line.slice(0, 40));
  }
  for (const [key, list] of Object.entries(queues)) {
    const [c, lv] = key.split('|');
    const level = lv === 'feeder' ? 'feeder' : +lv.split('.')[0];
    const group = lv.includes('.') ? +lv.split('.')[1] : null;
    const targets = clubsAt(world, c, level, group);
    list.slice(0, targets.length).forEach((e, i) => { if (c === COUNTRY.code) renameClub(targets[i], e.name, e.town); else renameLiteClub(world, targets[i], e.name, e.town); clubs++; });
  }
  applyLabels(world);
  return { leagues, groups, cups, clubs, comps, bad };
}

// The current names as a list, in the same format.
export function exportNames(world) {
  const out = ['# Ninety Minutes names list', '# Load it from the Names screen. Club lines are strongest first at each level.'];
  out.push('', '# Continental and international competitions');
  for (const [k] of COMPETITIONS) out.push(`competition ${k}: ${COMP_NAMES[k] || NAT_COMP_NAMES[k]}`);
  const clubLine = (key, c) => `club ${key}: ${c.name} / ${c.dtown || c.town}`;
  out.push('', `country ${COUNTRY.code}`);
  COUNTRY.tiers.forEach((t, i) => out.push(`league ${i + 1}: ${t.name}`));
  ENGLISH_CUPS.forEach(c => out.push(`cup ${c.key}: ${c.name}`));
  COUNTRY.tiers.forEach((t, i) => clubsAt(world, COUNTRY.code, i + 1, null).forEach(c => out.push(clubLine(i + 1, c))));
  clubsAt(world, COUNTRY.code, 'feeder', null).forEach(c => out.push(clubLine('feeder', c)));
  for (const C of Object.values(CFG)) {
    if (!world.lite || !world.lite.c[C.code]) continue;
    out.push('', `country ${C.code}`);
    C.tiers.forEach((t, i) => { out.push(`league ${i + 1}: ${t.name}`); (t.groups || []).forEach((g, k) => out.push(`group ${i + 1}.${k + 1}: ${g.name}`)); });
    (C.cups || []).forEach((c, i) => out.push(`cup ${i === 0 ? 'cup' : `cup${i + 1}`}: ${c.name}`));
    C.tiers.forEach((t, i) => {
      if (t.groups) t.groups.forEach((g, k) => clubsAt(world, C.code, i + 1, k + 1).forEach(c => out.push(clubLine(`${i + 1}.${k + 1}`, c))));
      else clubsAt(world, C.code, i + 1, null).forEach(c => out.push(clubLine(i + 1, c)));
    });
    if (C.feeder) clubsAt(world, C.code, 'feeder', null).forEach(c => out.push(clubLine('feeder', c)));
  }
  return out.join('\n');
}

// Go back to the game's own names everywhere.
export function resetNames(world) {
  world.names = { leagues: {}, groups: {}, cups: {}, comps: {} };
  const undo = c => { if (c.baseName) { c.name = c.baseName; delete c.baseName; } delete c.dtown; };
  Object.values(world.clubs).forEach(undo);
  if (world.lite) Object.values(world.lite.c).forEach(L => Object.values(L.clubs).forEach(lc => { undo(lc); mirrorName(world, lc); }));
  applyLabels(world);
}

export function countryNames() {
  return [[COUNTRY.code, COUNTRY.name], ...Object.values(CFG).map(C => [C.code, C.name]).sort((a, b) => a[1].localeCompare(b[1]))];
}
export { DEFAULTS };
