// What each place in a league table leads to: titles, promotion and relegation (from the leagues themselves) and
// continental places (worked out here from the same access lists that fill the competitions), with the lines
// between them for the tables, and the places the boards aim for.
import { CFG, liteTable } from './lite.js';
import { table } from './season.js';
import { confOf, compName, ranking, uefaSlots, afcPlaces, CENTRAL_PLACES, CARIBBEAN_PLACES, confCountries, seasonCoef } from './continental.js';

const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// The league places and cup places a country's clubs get for next season, in the order they are filled:
// [[competition, 'direct' or 'qual', 'L' league | 'C' cup winners | 'LC' league cup winners | 'P' best-season place]].
// y: the season being played. The associations' order is always settled a season ahead, so it never moves mid-season.
export function accessList(world, code, y) {
  if (!world.cont || (CFG[code] && CFG[code].noCont)) return [];
  const conf = confOf(code), out = [], A = (k, how, kind = 'L', n = 1) => { for (let i = 0; i < n; i++) out.push([k, how, kind]); };
  if (!confCountries(conf).includes(code)) return [];
  const at = c => ranking(world, c, y - 1).map(r => r.code);
  if (conf === 'UEFA') {
    for (const s of uefaSlots(at('UEFA').indexOf(code) + 1)) {
      if (s[0] === 'eps') { out.push(['ucl', 'direct', 'P']); continue; }
      A(s[0], s[1] === 'LP' ? 'direct' : 'qual', s[2]);
    }
  } else if (conf === 'CONMEBOL') {
    if (code === 'BRA' || code === 'ARG') { A('lib', 'direct'); A('lib', 'direct', 'C'); A('lib', 'direct', 'L', 3); A('lib', 'qual', 'L', code === 'BRA' ? 2 : 1); A('sud', 'direct', 'L', 6); }
    else { A('lib', 'direct', 'L', 2); A('lib', 'qual', 'L', 2); A('sud', 'qual', 'L', 4); }
  } else if (conf === 'CONCACAF') {
    if (CENTRAL_PLACES[code]) A('cac', 'direct', 'L', CENTRAL_PLACES[code]);
    else if (CARIBBEAN_PLACES[code]) A('cbc', 'direct', 'L', CARIBBEAN_PLACES[code]);
    else if (code === 'USA') A('ccc', 'direct', 'L', 5);
    else if (code === 'CAN') A('ccc', 'direct', 'L', 2);
  } else if (conf === 'AFC') {
    const p = afcPlaces(at('AFC').filter(c => world.lite.c[c]), code);
    A('acle', 'direct', 'L', p.direct); A('acle', 'qual', 'L', p.prelim); A('acl2', 'direct', 'C', p.cup); A('acl2', 'direct', 'L', p.extra);
  } else if (conf === 'CAF') {
    const top = at('CAF').filter(c => world.lite.c[c]).indexOf(code) < 12;
    A('cafcl', 'qual', 'L', top ? 2 : 1); A('cafcc', 'qual', 'C'); if (top) A('cafcc', 'qual');
  }
  return out;
}

// Give the places out to clubs in finishing order. cup / lc: the winners' ids, null when the country has no such
// cup (the place goes to the league) or undefined while it is still being played (the place waits).
export function awardPlaces(list, order, cup, lc) {
  const used = new Set(), got = {}, waiting = [];
  const next = () => order.find(id => !used.has(id));
  const give = (id, s, via) => { if (id !== undefined && id !== null) { used.add(id); got[id] = { comp: s[0], how: s[1], via }; } };
  for (const s of list) {
    if (s[2] === 'P') continue;
    if (s[2] === 'L') { give(next(), s); continue; }
    const w = s[2] === 'C' ? cup : lc;
    if (w === undefined) { waiting.push(s); continue; }
    give(w !== null && !used.has(w) ? w : next(), s, w !== null && !used.has(w) ? s[2] : undefined);
  }
  return { got, waiting };
}

const howText = p => (p.how === 'qual' ? `${compName(p.comp)} qualifying` : compName(p.comp));

// Is the national title settled by play-offs after the table? (The champions then take the first place.)
function titleByPlayoff(C) { const t = C.tiers[0]; return !!C.mls || (t.apcl ? !t.apcl.annualTitle && t.apcl.po.n > 0 : !!(t.po && t.po.champion)) || (C.code === 'CAN' && !!t.po); }

// Continental places in a top division's table: { places: { club id: {comp, how, via} }, notes: [] }.
export function continental(world, code, order) {
  const eng = code === 'ENG', L = eng ? null : world.lite.c[code], C = CFG[code];
  const list = accessList(world, code, eng ? world.season : L.season), notes = [];
  if (code === 'MEX' && world.cont) return { places: {}, notes: [`The ${compName('ccc')} takes the winners and runners-up of both tournaments, then the best clubs of the overall table.`] };
  if (!list.length) return { places: {}, notes };
  let cup = null, lc = null, cupN = '', lcN = '';
  if (eng) {
    const c = (world.cups || []).find(x => x.key === 'cup'), l = (world.cups || []).find(x => x.key === 'lc');
    cup = c ? (c.done ? c.winner : undefined) : undefined; lc = l ? (l.done ? l.winner : undefined) : undefined;
    cupN = c ? c.name : ''; lcN = l ? l.name : '';
  } else if (L.cups[0]) { cup = L.cups[0].done ? L.cups[0].winner : undefined; cupN = L.cups[0].name; }
  let L2 = list;
  // The play-off champions take the first place, wherever they finish.
  if (!eng && titleByPlayoff(C) && list[0][2] === 'L') {
    L2 = list.slice(); const last = L2.map((s, i) => (s[2] === 'L' && s[0] === list[0][0] && s[1] === list[0][1] ? i : -1)).filter(i => i >= 0).pop();
    L2.splice(last, 1);
    notes.push(`The champions, decided in the play-offs, take one ${howText({ comp: list[0][0], how: list[0][1] })} place; if they are already in one of the places shown, the next club in the table gets it.`);
  }
  const { got, waiting } = awardPlaces(L2, order, cup, lc);
  for (const s of waiting) notes.push(`The ${s[2] === 'C' ? cupN || 'cup' : lcN || 'league cup'} winners also ${s[1] === 'qual' ? `enter the ${compName(s[0])} qualifying rounds` : `qualify for the ${compName(s[0])}`}; if they have a place already, the place goes to the next club in the table.`);
  for (const p of Object.values(got)) if (p.via) p.name = p.via === 'C' ? cupN : lcN;
  if (list.some(s => s[2] === 'P')) {
    // The extra European places go to the two countries with the best season so far.
    const y = eng ? world.season : L.season;
    const ucl = world.cont.comps.find(c => c.id === `ucl-${y}`);
    if (ucl && ucl.data.lpTable) {
      const best = confCountries('UEFA').map(c => ({ c, v: seasonCoef(world, 'UEFA', c, y) })).sort((a, b) => b.v - a.v).slice(0, 2).map(x => x.c);
      if (best.includes(code)) notes.push(`${eng ? 'England' : C.name} ${ucl.done ? 'has' : 'is on course for'} an extra ${compName('ucl')} place for one of the two best seasons in Europe, so every place moves down by one.`);
    }
  }
  if (code === 'USA') notes.push(`The ${compName('usoc')} winners also qualify for the ${compName('ccc')}, as do the top three of the ${compName('lgc')}.`);
  if (code === 'CAN') notes.push(`The ${compName('cch')} winners also qualify for the ${compName('ccc')}.`);
  return { places: got, notes };
}

const BAD = /releg|play-out|pyramid/i;
const GOOD = /champion|promotion|play-off|finals|premiers|leader|title/i;

// Each row's places: [{ label, key, kind: 'cont' | 'up' | 'down' | '' }], and notes. rows come from the league's
// own table (with r.zone); top: is this the top division's main table?
export function rowZones(world, code, div, rows) {
  const C = CFG[code], eng = code === 'ENG';
  // Continental places go by the overall table where a league has more than one.
  const main = div.t === 0 && (eng || (C.mls ? div.g === -1 : C.tiers[0].apcl ? !!div.annual : (div.g || 0) === 0 && !(C.tiers[0].groups && C.tiers[0].groups.length > 1)));
  const { places, notes } = main ? continental(world, code, rows.map(r => r.id)) : { places: {}, notes: [] };
  const out = rows.map(r => {
    const p = places[r.id], z = r.zone || '';
    const bad = BAD.test(z), base = { label: z, key: z.replace('Division leader, ', '').replace('Premiers, f', 'F').replace(/^p/, 'P'), kind: bad ? 'down' : GOOD.test(z) ? 'up' : '' };
    if (!p) return base;
    const t = howText(p);
    const label = p.via ? `${t} (as ${p.name || 'cup'} winners)` : t;
    // A place won through a cup marks that club's own row, not a band of the table.
    if (p.via) return { ...base, label: z ? `${z}; ${label}` : label };
    const showBase = z && (/champion|leader|play-off|final|premier/i.test(z) || bad);
    return { label: showBase ? `${z}; ${label}` : label, key: bad ? base.key : t, kind: bad ? 'down' : 'cont', comp: p.comp };
  });
  rows.forEach((r, i) => {
    // A cup winner in the middle of clubs with the same kind of place belongs to their band.
    const p = places[r.id], t = p && p.via ? howText(p) : null;
    if (t && out[i].kind !== 'down' && [i - 1, i + 1].some(k => rows[k] && places[rows[k].id] && howText(places[rows[k].id]) === t)) { out[i].key = t; out[i].kind = 'cont'; }
    // Clubs going down on points average can be anywhere in the table: marked, but not a band.
    if (/points average/.test(out[i].key)) { out[i].key = ''; out[i].kind = ''; }
  });
  // Nor is a club with a play-off place of its own lower down (a division leader).
  out.forEach((z, i) => { if (z.kind === 'up' && i > 0 && out[i - 1].key !== z.key && out.slice(0, i - 1).some(x => x.key === z.key)) { z.key = ''; z.kind = ''; } });
  // The champions' own line would only separate first from second: it is left out.
  out.forEach(z => { if (/^(champions|league champions|leader)$/i.test(z.key)) { z.key = ''; z.kind = ''; } });
  return { zones: out, notes };
}

// The lines in a table: after row i, { text, kind }. Only between solid bands (a line that would have the same
// kind of place on both sides would mislead).
export function tableLines(zones) {
  const lines = {};
  for (let i = 0; i + 1 < zones.length; i++) {
    const a = zones[i], b = zones[i + 1];
    if (a.key === b.key) continue;
    if (a.key && zones.slice(i + 1).some(z => z.key === a.key)) continue;
    if (b.key && zones.slice(0, i + 1).some(z => z.key === b.key)) continue;
    const parts = [];
    if (a.key && a.kind !== 'down') parts.push(`${a.key} above this line`);
    if (b.kind === 'down') parts.push(`${b.key} below this line`);
    if (!parts.length && a.kind === 'down') parts.push(`${a.key} above this line`);
    if (parts.length) lines[i] = { text: parts.join('; '), kind: b.kind === 'down' ? 'down' : a.kind };
  }
  return lines;
}

// A summary of the bands: ["1st to 4th: European Champions Cup", ...].
export function bandList(zones) {
  const out = [];
  for (let i = 0; i < zones.length;) {
    let j = i;
    while (j + 1 < zones.length && zones[j + 1].key === zones[i].key) j++;
    if (zones[i].key) out.push(`${i === j ? ord(i + 1) : `${ord(i + 1)} to ${ord(j + 1)}`}: ${zones[i].key}`);
    i = j + 1;
  }
  return out;
}

// The last table place that earns a continental place from a given standing among the clubs, for the boards:
// { pos, comp } for a club expected to finish `rank`th, or null.
export function boardPlace(world, code, rank) {
  const list = accessList(world, code, code === 'ENG' ? world.season : world.lite.c[code].season);
  const { got } = awardPlaces(list, Array.from({ length: 30 }, (_, i) => i + 1));
  const p = got[rank];
  if (!p) return null;
  let pos = rank;
  while (got[pos + 1] && got[pos + 1].comp === p.comp) pos++;
  return { pos, comp: p.comp };
}

// Where a club stands now, as a phrase: "in the European League places", or ''.
export function standingPlace(world, code, div, id) {
  const rows = code === 'ENG' ? table(world, div) : liteTable(world.lite.c[code], div);
  const i = rows.findIndex(r => r.id === id);
  if (i < 0 || !rows[i].p) return '';
  const z = rowZones(world, code, div, rows).zones[i];
  if (z.key) return `in the ${z.key} ${/place$/i.test(z.key) ? '' : 'places'}`.trim();
  return i === 0 ? 'top of the table' : '';
}
export { ord };
