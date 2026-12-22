// Starting a career: which clubs a new manager can pick, by continent, country and division, and moving the world
// on to the start of the chosen country's offseason.
//
// A new world begins on 1 June 2026. In countries that play from autumn to spring the season has just ended, so a
// career there starts then, or the day after the season ends if that is later in June. Countries that play inside
// one calendar year are in mid-season on 1 June: their season is played out first, and the career starts the day
// it ends. Every country is prepared from a copy of the same new world.
import { COUNTRY, dayNumber } from './world.js';
import { CFG, seasonOver } from './lite.js';
import { nextEventDay, advanceDay, prepareDay } from './season.js';
import { startClubsAbroad } from './manager.js';
import { abroadStartClubs } from './abroad.js';

const CONTINENT = { 'North America': 'N', 'Central America': 'N', 'North and Central America': 'N', Caribbean: 'N' };
const contOf = conf => (CONTINENT[conf] ? 'North America, Central America and the Caribbean' : conf);

// { continent: [{ code, name, n }] }, countries in alphabetical order.
export function startCountries(world) {
  const open = startClubsAbroad(world, CFG);
  const all = [{ code: 'ENG', name: 'England', conf: 'Europe', n: englishClubs(world).length },
    ...Object.keys(open).map(k => ({ code: k, name: CFG[k].name, conf: CFG[k].conf, n: open[k].length }))];
  all.sort((a, b) => a.name.localeCompare(b.name));
  const out = {};
  for (const c of all) (out[contOf(c.conf)] = out[contOf(c.conf)] || []).push(c);
  return Object.fromEntries(Object.entries(out).sort((a, b) => a[0].localeCompare(b[0])));
}

function englishClubs(world) {
  return Object.values(world.clubs).filter(c => c.tier === COUNTRY.tiers.length - 1 && !c.abroad).map(c => c.id);
}

// Play the world on to the start of a country's offseason, a day of events at a time: call it until it returns
// true. (A whole season takes several seconds, so the page does it in short bursts.)
export function towardsOffseason(world, code) {
  if (code === 'ENG') return true;
  const L = world.lite.c[code], s0 = L.season;
  if (L.divs.some(d => d.ptr > 0)) {
    // One day at a time, so the career starts the day after the season ends even when nothing else is on.
    if (nextEventDay(world) <= world.date + 1) advanceDay(world); else prepareDay(world, world.date + 1);
    return L.season !== s0;
  }
  // Between seasons already.
  if (world.date > dayNumber(world.season, 6, 1)) return true;
  const day = seasonOver(code, s0 - 1) + 1;
  for (let g = 0; nextEventDay(world) <= day && world.date < day && g < 100; g++) advanceDay(world);
  if (world.date < day) prepareDay(world, day);
  return true;
}

// Is there more than a couple of weeks of this country's season to play out first?
export function longWait(world, code) {
  const L = world.lite.c[code];
  return !!L && L.divs.some(d => d.ptr > 0) && seasonOver(code, L.season) > world.date + 45;
}

// The clubs open to a new manager in a prepared country, by division, highest first:
// [{ name, level, clubs: [ids, by name] }]
export function startDivisions(world, code) {
  const ids = code === 'ENG' ? englishClubs(world) : abroadStartClubs(world, code);
  const divs = {};
  for (const id of ids) {
    const c = world.clubs[id];
    let key, name, level;
    if (code === 'ENG') { const t = COUNTRY.tiers[c.tier]; key = 'ENG'; name = t.name; level = t.level; }
    else {
      const tier = CFG[code].tiers[c.lt], g = world.lite.c[code].clubs[id].g || 0;
      key = c.lt * 100 + g; level = c.lt + 1;
      name = tier.groups && tier.groups[g] ? `${tier.name}, ${tier.groups[g].name}` : tier.name;
    }
    (divs[key] = divs[key] || { key, name, level, clubs: [] }).clubs.push(id);
  }
  const out = Object.values(divs).sort((a, b) => a.key - b.key);
  out.forEach(d => d.clubs.sort((a, b) => world.clubs[a].name.localeCompare(world.clubs[b].name)));
  return out;
}
