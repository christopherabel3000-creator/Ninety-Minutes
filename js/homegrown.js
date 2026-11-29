// Homegrown players. A player is trained in a country (association-trained) once he has been registered with
// clubs there for three seasons between 15 and 21, and club-trained at a club after three such seasons with it.
//   - Premier Division (England): at most 17 players aged over 21 who are not homegrown (in a 25-man squad).
//   - Belgium, Denmark, Slovenia (top divisions): at least eight homegrown players, so at most 17 others in a
//     25-man list (Denmark's four club-trained places and Belgium's three are folded into the eight).
//   - Sweden: at most nine players who are not homegrown in a matchday squad.
//   - UEFA competitions: a 25-man list A with at most 17 players who are not homegrown, and places for four
//     club-trained and four association-trained players that stay empty if the club does not have them;
//     players aged 21 or under go on list B freely. Those left out cannot play in the club's UEFA matches.
import { countryOf, homeNats } from './foreign.js';
import { lateForContinent } from './registration.js';
import { playerName } from './players.js';
import { NATION } from './data/nations.js';

export const HG = {
  ENG: { tier: 0, maxNon: 17, text: 'Premier Division squads may include at most 17 players aged over 21 who are not homegrown (three seasons at clubs in England or Wales before 21).' },
  BEL: { tier: 0, maxNon: 17, text: 'At least eight Belgian-trained players in the 25-man squad.' },
  DEN: { tier: 0, maxNon: 17, text: 'At least eight homegrown players (four club-trained, four trained in Denmark) in the 25-man squad.' },
  SVN: { tier: 0, maxNon: 17, text: 'At least eight homegrown players in the squad.' },
  SWE: { hgSquad: 9, text: 'At most nine players who are not homegrown (three seasons at Swedish clubs between 12 and 21) in a matchday squad.' },
};
const levelOf = club => (club.abroad ? club.lt : club.tier);
export function hgRule(club) {
  const r = HG[countryOf(club)];
  if (!r) return null;
  if (r.tier !== undefined && levelOf(club) !== r.tier) return null;
  return r;
}
// England and Wales share a homegrown pool for English clubs.
const poolOf = code => (code === 'ENG' || code === 'WAL' ? 'ENG' : code);
export const homegrownIn = (p, code) => !!p.hgC && (p.hgC === poolOf(code) || (p.hgC2 && p.hgC2 === poolOf(code)));
export const clubTrained = (p, club) => p.hgK === club.id;

// Once a season (at its start): a season of training for every player aged 21 or under.
export function trainingYear(world) {
  for (const p of Object.values(world.players)) {
    if (p.guest || p.age > 21 || p.age < 15) continue;
    const club = p.club && world.clubs[p.club];
    if (!club || club.ntTemp) continue;
    const code = poolOf(countryOf(club));
    p.ty = p.ty || {}; p.tk = p.tk || {};
    p.ty[code] = (p.ty[code] || 0) + 1;
    p.tk[club.id] = (p.tk[club.id] || 0) + 1;
    if (p.ty[code] >= 3) { if (!p.hgC) p.hgC = code; else if (p.hgC !== code) p.hgC2 = p.hgC2 || code; }
    if (p.tk[club.id] >= 3 && !p.hgK) p.hgK = club.id;
  }
}

// A new player's training so far: home players grew up at home; academy players at their club.
export function initTraining(world, p, club) {
  if (!club) return;
  const code = poolOf(countryOf(club));
  const years = Math.max(0, Math.min(6, p.age - 15));
  const home = homeNats(countryOf(club)).includes(p.nat) || (p.nat2 && homeNats(countryOf(club)).includes(p.nat2)) || (code === 'ENG' && ['ENG', 'WAL'].includes(p.nat));
  if (home) { p.ty = { [code]: years }; if (years >= 3) p.hgC = code; }
  if (p.acad) { p.tk = { [club.id]: years }; if (years >= 3) p.hgK = club.id; }
}

// For old saves: an estimate from nationality and age (home-country players are homegrown there).
export function backfillTraining(world) {
  if (world.hgV) return;
  for (const p of Object.values(world.players)) {
    if (p.guest || p.hgC !== undefined) continue;
    const club = p.club && world.clubs[p.club];
    p.hgC = null;
    if (club) initTraining(world, p, club);
    else if (p.age >= 18) { p.hgC = poolOf(p.nat === 'WAL' ? 'ENG' : p.nat); }
    // Long-serving players who came through: about a third of home players over 21 are club-trained.
    if (club && p.hgC && !p.hgK && (p.acad || (Math.abs(Math.sin(p.id * 7.13)) % 1) < 0.3)) p.hgK = club.id;
  }
  world.hgV = 1;
}

// Why a squad cannot take this player (registration), or null.
export function hgNote(world, club, p) {
  const r = hgRule(club);
  if (!r || !r.maxNon || p.age <= 21) return null;
  const code = countryOf(club);
  if (homegrownIn(p, code)) return null;
  const non = club.squad.map(id => world.players[id]).filter(x => x && x.id !== p.id && x.age > 21 && !homegrownIn(x, code)).length;
  return non >= r.maxNon ? `the squad already has ${r.maxNon} players over 21 who are not homegrown` : null;
}

// The UEFA list: who is left out of a club's continental squad.
export function uefaLeftOut(world, club) {
  const code = countryOf(club);
  const seniors = club.squad.map(id => world.players[id]).filter(p => p && p.age > 21).sort((a, b) => b.ovr - a.ovr);
  const ct = seniors.filter(p => clubTrained(p, club)), at = seniors.filter(p => !clubTrained(p, club) && homegrownIn(p, code));
  const non = seniors.filter(p => !clubTrained(p, club) && !homegrownIn(p, code));
  const list = new Set([...non.slice(0, 17), ...ct.slice(0, 4), ...at.slice(0, 4)]);
  // Spare places among the 25 go to the best remaining homegrown players.
  for (const p of [...ct.slice(4), ...at.slice(4)]) { if (list.size >= 25) break; list.add(p); }
  const out = new Set(seniors.filter(p => !list.has(p)).map(p => p.id));
  // Players who joined after the list closed (until the knockout stage, when three may be added).
  for (const id of lateForContinent(world, club)) out.add(id);
  return out;
}

// Text for a club's screens.
export function hgText(world, club) {
  const r = hgRule(club), code = countryOf(club);
  const sq = club.squad.map(id => world.players[id]).filter(Boolean);
  const hg = sq.filter(p => homegrownIn(p, code)).length;
  const line = `${hg} of the squad are homegrown in ${code === 'ENG' ? 'England' : 'this country'}${sq.some(p => clubTrained(p, club)) ? `, ${sq.filter(p => clubTrained(p, club)).length} of them trained at the club` : ''}.`;
  const inUefa = code === 'ENG' || (NATION[code] && NATION[code].conf === 'UEFA');
  const out = !inUefa ? [] : [...uefaLeftOut(world, club)].map(id => world.players[id]).filter(Boolean);
  const uefa = out.length ? ` In UEFA competitions, ${out.map(playerName).join(', ')} would be left off the 25-man list (at most 17 players over 21 who are not homegrown, and four places each for club-trained and association-trained players).` : '';
  return (r ? `Homegrown players: ${r.text} ${line}` : `Homegrown players: ${line}`) + uefa;
}
