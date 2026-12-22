// Screens for the squad, a single player, training, and scoring charts.
import { nationalityText } from './dual.js';
import { NATION } from './data/nations.js';
import { POSITIONS, POS_ORDER, ATTRS, OUTFIELD, GK_ATTRS, ratingAt, playerName } from './players.js';
import { NAT_NAMES } from './data/names.js';
import { tfOf, famWord, playerKnows, playerTrap } from './familiar.js';
import { formationLabel, STYLE_OPTIONS, FORMATION_NAMES } from './tactics.js';
import { availabilityText, moraleWord, TEAM_FOCUS, INTENSITY, INDIVIDUAL, GROUPS, groupOf, groupFocus, clubTraining, seasonAverage, injuryText } from './squad.js';

let X = null;
export function initSquadUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const FOOT = { R: 'Right', L: 'Left', B: 'Both' };
const x1 = v => (v || 0).toFixed(1);
// How a tally compares with what was expected, in words.
function versus(actual, expected) {
  const d = actual - (expected || 0);
  if (Math.abs(d) < 1) return 'about as expected';
  return d > 0 ? `${x1(d)} above expected` : `${x1(-d)} below expected`;
}

function playerButton(p) {
  return `<button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>`;
}

export function squadTable(clubId) {
  const world = W(), c = world.clubs[clubId];
  const mine = clubId === world.followed;
  const ps = c.squad.map(id => world.players[id]).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  const out = ps.filter(p => p.inj || p.ban > 0);
  return `${mine && out.length ? `<p>Unavailable: ${out.map(p => `${esc(playerName(p))} (${p.inj ? esc(injuryText(p.inj)) : `suspended for ${p.ban}`})`).join('; ')}.</p>` : ''}
  <table><caption>Squad, ${ps.length} players</caption>
  <thead><tr><th scope="col">Name</th><th scope="col">Position</th><th scope="col">Age</th><th scope="col">Rating</th>${mine ? '<th scope="col">Condition</th><th scope="col">Morale</th><th scope="col">Availability</th>' : ''}<th scope="col">Games</th><th scope="col">Goals</th><th scope="col">Expected goals</th><th scope="col">Assists</th><th scope="col">Expected assists</th><th scope="col">Average rating</th></tr></thead>
  <tbody>${ps.map(p => `<tr><th scope="row">${playerButton(p)}</th><td>${POSITIONS[p.pos].name}</td><td>${p.age}</td><td>${p.ovr}</td>${mine ? `<td>${Math.round(p.cond)}%</td><td>${moraleWord(p.mor)}</td><td>${esc(availabilityText(p))}</td>` : ''}<td>${p.st.apps}</td><td>${p.st.g}</td><td>${x1(p.st.xg)}</td><td>${p.st.a}</td><td>${x1(p.st.xa)}</td><td>${seasonAverage(p)}</td></tr>`).join('')}</tbody></table>`;
}

export function playerView(id) {
  const world = W(), p = world.players[id];
  if (!p) return '<h2>Player not found</h2><p>He has left the game.</p>';
  const c = world.clubs[p.club];
  const mine = c && c.id === world.followed;
  const keys = p.pos === 'GK' ? [...GK_ATTRS, 'pos', 'cmp', 'str', 'pac'] : OUTFIELD;
  const positions = POS_ORDER.map(r => ({ r, v: ratingAt(p, r) })).sort((a, b) => b.v - a.v);
  const known = [p.pos, p.pos2, ...(p.extra || [])].filter(Boolean);
  const st = p.st;
  let train = '';
  if (mine) {
    const gf = groupFocus(world.clubs[world.followed], p);
    train = `<h3>Training</h3>
    <p>Trains with the ${GROUPS[groupOf(p)].name.toLowerCase()}${gf ? `, working on ${INDIVIDUAL[gf].toLowerCase()}` : ', with no extra focus'}. Group focuses are set on the Training page.</p>
    <label for="p-learn">Learn a new position</label>
    <select id="p-learn" data-plearn="${p.id}"><option value="">Not learning a position</option>${POS_ORDER.filter(r => !known.includes(r)).map(r => `<option value="${r}" ${p.learn && p.learn.role === r ? 'selected' : ''}>${POSITIONS[r].name}</option>`).join('')}</select>
    ${p.learn ? `<p>Learning ${POSITIONS[p.learn.role].name.toLowerCase()}: ${Math.round(p.learn.prog)}% of the way there.</p>` : ''}`;
  }
  return `<h2>${esc(playerName(p))}</h2>
  <p><button type="button" data-club="${c ? c.id : world.followed}">Back to ${esc(c ? c.name : 'club')}</button></p>
  <p>${POSITIONS[p.pos].name}, age ${p.age}, ${esc(nationalityText(world, p, n => NAT_NAMES[n] || (NATION[n] ? NATION[n].name : n)))}${p.caps ? `, ${p.caps} caps and ${p.igoals || 0} international goals` : ''}${p.ycaps ? `, ${p.ycaps} youth caps (${p.ygoals || 0} goals)` : ''}${p.hgC ? `. Homegrown in ${esc(NATION[p.hgC] ? NATION[p.hgC].name : p.hgC)}${c && p.hgK === c.id ? ', trained at the club' : ''}` : ''}. ${FOOT[p.foot]} foot${p.foot === 'B' ? 'ed' : ''}. Rating ${p.ovr}${mine ? (p.pot > p.ovr + 2 ? `, could reach about ${Math.round(p.pot / 5) * 5}` : ', close to his best') : ''}.</p>
  <p>Knows: ${known.map(r => POSITIONS[r].name.toLowerCase()).join(', ')}.</p>
  ${mine ? `<details><summary>Name and nickname</summary>
  <p>Change his name, or give him a nickname for the commentators to use now and then. With no nickname they sometimes use a description, such as the captain or the 19-year-old.</p>
  <label for="pn-f-${p.id}">First name</label> <input id="pn-f-${p.id}" type="text" maxlength="30" value="${esc(p.f)}">
  <label for="pn-l-${p.id}">Last name</label> <input id="pn-l-${p.id}" type="text" maxlength="30" value="${esc(p.l)}">
  <label for="pn-n-${p.id}">Nickname</label> <input id="pn-n-${p.id}" type="text" maxlength="30" value="${esc(p.nick || '')}">
  <label><input id="pn-d-${p.id}" type="checkbox" ${p.nodesc ? 'checked' : ''}> No nickname or descriptions: always his name</label>
  <button type="button" data-pname="${p.id}">Save name and nickname</button></details>` : ''}
  ${mine ? `<p>Condition ${Math.round(p.cond)}%, match sharpness ${Math.round(p.sharp)}%, morale ${moraleWord(p.mor).toLowerCase()}. ${esc(availabilityText(p))}.</p>` : `<p>${esc(availabilityText(p))}.</p>`}
  <p>This season: ${st.apps} ${st.apps === 1 ? 'game' : 'games'}${st.sub ? ` (${st.sub} as a substitute)` : ''}, ${st.min} minutes, average rating ${seasonAverage(p)}, ${st.y} yellow and ${st.r} red ${st.r === 1 ? 'card' : 'cards'}. Career: ${p.car.apps} games, ${p.car.g} goals.${p.caps ? ` International: ${p.caps} ${p.caps === 1 ? 'cap' : 'caps'}, ${p.igoals || 0} ${p.igoals === 1 ? 'goal' : 'goals'}.` : ''}</p>
  <p>Goals: ${st.g} from ${x1(st.xg)} expected, ${versus(st.g, st.xg)}. Assists: ${st.a} from ${x1(st.xa)} expected, ${versus(st.a, st.xa)}.${st.min >= 450 ? ` Per 90 minutes: ${(st.g * 90 / st.min).toFixed(2)} goals, ${((st.xg || 0) * 90 / st.min).toFixed(2)} expected goals, ${(st.a * 90 / st.min).toFixed(2)} assists, ${((st.xa || 0) * 90 / st.min).toFixed(2)} expected assists.` : ''}</p>
  <table><caption>Skills, out of 100</caption><thead><tr><th scope="col">Skill</th><th scope="col">Level</th></tr></thead>
  <tbody>${keys.map(k => `<tr><th scope="row">${ATTRS[k]}</th><td>${Math.round(p.a[k])}</td></tr>`).join('')}</tbody></table>
  <table><caption>Rating in each position, best first</caption><thead><tr><th scope="col">Position</th><th scope="col">Rating</th></tr></thead>
  <tbody>${positions.map(x => `<tr><th scope="row">${POSITIONS[x.r].name}${known.includes(x.r) ? ' (knows it)' : ''}</th><td>${x.v}</td></tr>`).join('')}</tbody></table>
  ${train}`;
}

// Each player's grasp of the system in use: he learns it himself, so new signings start behind.
function playerSystemTable(world, c, u) {
  const f = u.formation || c.formation || '4-4-2', st = (u.tactics && u.tactics.style) || 'balanced', trap = u.tactics && u.tactics.trap === 'on';
  const ps = c.squad.map(id => world.players[id]).filter(Boolean).map(p => ({ p, k: playerKnows(world, c, p, f, st), t: playerTrap(world, c, p) })).sort((a, b) => (a.k.f + a.k.s) - (b.k.f + b.k.s));
  return `<table><caption>How well each player knows ${esc(formationLabel(f))} and the ${esc(STYLE_OPTIONS.style.values[st][0].toLowerCase())} style, least first</caption><thead><tr><th scope="col">Player</th><th scope="col">Formation</th><th scope="col">Style</th>${trap ? '<th scope="col">Offside trap</th>' : ''}</tr></thead><tbody>${ps.map(({ p, k, t }) => `<tr><th scope="row">${esc(playerName(p))}</th><td>${Math.round(k.f)}</td><td>${Math.round(k.s)}</td>${trap ? `<td>${Math.round(t)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}

// What the Tactics focus works on, and how well the team knows each formation and style.
function tacticsTraining(world, c, tr) {
  const u = world.user || {}, saved = (u.saved || []).map((sv, i) => [sv, i]).filter(([sv]) => sv);
  const tf = tfOf(world, c);
  const rows = (o, name) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><th scope="row">${esc(name(k))}</th><td>${famWord(v)} (${Math.round(v)})</td></tr>`).join('');
  const stName = k => STYLE_OPTIONS.style.values[k || 'balanced'][0];
  const custom = tr.tt === 'custom';
  return `<h3>Tactical system</h3><div class="grid"><div><label for="t-tt">Tactics to work on</label><select id="t-tt" data-ttarget><option value="current" ${!tr.tt || tr.tt === 'current' ? 'selected' : ''}>The current set-up: ${esc(formationLabel(u.formation || c.formation || '4-4-2'))}, ${esc(stName(u.tactics && u.tactics.style).toLowerCase())}</option>${saved.map(([sv, i]) => `<option value="${i}" ${String(tr.tt) === String(i) ? 'selected' : ''}>${esc(sv.name)}: ${esc(formationLabel(sv.formation))}, ${esc(stName(sv.tactics.style).toLowerCase())}</option>`).join('')}<option value="custom" ${custom ? 'selected' : ''}>A new system of my choice</option></select></div>
  ${custom ? `<div><label for="t-ttf">Formation to install</label><select id="t-ttf" data-ttf>${FORMATION_NAMES.map(f => `<option value="${f}" ${(tr.ttf || c.formation || '4-4-2') === f ? 'selected' : ''}>${esc(formationLabel(f))}</option>`).join('')}</select></div>
  <div><label for="t-tts">Style to install</label><select id="t-tts" data-tts>${Object.keys(STYLE_OPTIONS.style.values).map(k => `<option value="${k}" ${(tr.tts || 'balanced') === k ? 'selected' : ''}>${esc(stName(k))}</option>`).join('')}</select></div>` : ''}</div>
  <p>${tr.focus === 'tactics' ? 'The team is working on its tactics this week.' : 'Choose the Tactics team focus to work on these; matches also teach the team the shape and style it plays.'}${custom ? ' When it is ready, pick the same formation and style on match day (and save it to a tactic slot to keep it).' : ''}</p>
  <table><caption>How well the team knows each formation</caption><thead><tr><th scope="col">Formation</th><th scope="col">Knows it</th></tr></thead><tbody>${rows(tf.f, formationLabel)}</tbody></table>
  <table><caption>How well the team knows each style</caption><thead><tr><th scope="col">Style</th><th scope="col">Knows it</th></tr></thead><tbody>${rows(tf.s, k => STYLE_OPTIONS.style.values[k] ? STYLE_OPTIONS.style.values[k][0] : k)}</tbody></table>
  <p>The team knows the offside trap ${famWord(tf.t)} (${Math.round(tf.t)}). It is learned only while the trap is switched on in your tactics.</p>
  ${playerSystemTable(world, c, u)}`;
}

export function trainingView() {
  const world = W(), c = world.clubs[world.followed], tr = clubTraining(c);
  const ps = c.squad.map(id => world.players[id]).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  return `<h2>Training</h2>
  <p>Training runs every week. Young players with potential improve most; older players slowly lose pace and stamina but gain in reading the game.</p>
  <div class="grid">
    <div><label for="t-focus">Team focus</label><select id="t-focus" data-tfocus>${Object.entries(TEAM_FOCUS).map(([k, v]) => `<option value="${k}" ${tr.focus === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
    <div><label for="t-int">Intensity</label><select id="t-int" data-tint>${Object.entries(INTENSITY).map(([k, v]) => `<option value="${k}" ${tr.intensity === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
  </div>
  <p id="t-note">${esc(TEAM_FOCUS[tr.focus].note)} ${intensityNote(tr.intensity)}</p>
  ${tacticsTraining(world, c, tr)}
  <h3>Position groups</h3>
  <p>Each group can work on one skill on top of the team focus. Players train with the group of their main position.</p>
  <div class="grid">${Object.entries(GROUPS).map(([g, G]) => {
    const n = ps.filter(p => groupOf(p) === g).length;
    return `<div><label for="tg-${g}">${G.name} (${n})</label><select id="tg-${g}" data-tgroup="${g}">${G.opts.map(k => `<option value="${k}" ${(tr.groups[g] || '') === k ? 'selected' : ''}>${INDIVIDUAL[k]}</option>`).join('')}</select></div>`;
  }).join('')}</div>
  <h3>Learning new positions</h3>
  ${ps.some(p => p.learn) ? `<ul>${ps.filter(p => p.learn).map(p => `<li>${playerButton(p)}: ${POSITIONS[p.learn.role].name.toLowerCase()}, ${Math.round(p.learn.prog)}%</li>`).join('')}</ul>` : '<p>Nobody is learning a new position.</p>'}
  <p>To teach a player a new position, open his page.</p>`;
}

function intensityNote(k) {
  return { light: 'Light: quicker recovery and fewer injuries, slower development.', normal: 'Normal intensity.', heavy: 'Heavy: faster development and sharper players, but slower recovery and more injuries.' }[k];
}

export function topScorers(div) {
  const world = W();
  const all = div.clubs.flatMap(cid => world.clubs[cid].squad.map(id => world.players[id]));
  const goals = all.filter(p => p.st.g > 0).sort((a, b) => b.st.g - a.st.g || b.st.a - a.st.a).slice(0, 10);
  const assists = all.filter(p => p.st.a > 0).sort((a, b) => b.st.a - a.st.a || b.st.g - a.st.g).slice(0, 10);
  if (!goals.length && !assists.length) return '';
  return `<h3>Top scorers</h3><ol>${goals.map(p => `<li>${playerButton(p)}, ${esc(world.clubs[p.club].name)}: ${p.st.g} ${p.st.g === 1 ? 'goal' : 'goals'}, ${x1(p.st.xg)} expected</li>`).join('')}</ol>
  <h3>Top assists</h3><ol>${assists.map(p => `<li>${playerButton(p)}, ${esc(world.clubs[p.club].name)}: ${p.st.a} ${p.st.a === 1 ? 'assist' : 'assists'}, ${x1(p.st.xa)} expected</li>`).join('')}</ol>`;
}

export function handleClick(b) {
  if (b.dataset.player) { X.go('player', +b.dataset.player); return true; }
  if (b.dataset.pname) {
    const p = W().players[+b.dataset.pname], v = k => (document.getElementById(`pn-${k}-${p.id}`) || {}).value || '';
    const f = v('f').trim(), l = v('l').trim(), n = v('n').trim();
    if (!f || !l) { X.announce('A first and last name are both needed.'); return true; }
    p.f = f; p.l = l;
    if (n) p.nick = n; else delete p.nick;
    if ((document.getElementById(`pn-d-${p.id}`) || {}).checked) p.nodesc = true; else delete p.nodesc;
    if (X.autosave) X.autosave();
    X.go('player', p.id, false);
    X.announce(`Saved: ${f} ${l}${n ? `, known as ${n}` : ''}.`);
    return true;
  }
  return false;
}

export function handleChange(el) {
  const world = W(), d = el.dataset;
  if (d.tgroup) { clubTraining(world.clubs[world.followed]).groups[d.tgroup] = el.value; X.announce(`${GROUPS[d.tgroup].name}: ${INDIVIDUAL[el.value].toLowerCase()}.`); return true; }
  if (d.plearn) {
    const p = world.players[+d.plearn];
    p.learn = el.value ? { role: el.value, prog: 0 } : null;
    X.go('player', p.id, false); document.getElementById('p-learn').focus();
    X.announce(el.value ? `${p.l} will learn to play ${POSITIONS[el.value].name.toLowerCase()}.` : 'No longer learning a position.');
    return true;
  }
  if (d.ttarget !== undefined) { clubTraining(world.clubs[world.followed]).tt = el.value; X.go('training', null, false); const t = document.getElementById(el.value === 'custom' ? 't-ttf' : 't-tt'); if (t) t.focus(); X.announce(el.value === 'custom' ? 'Choose the formation and style to install.' : 'Done.'); return true; }
  if (d.ttf !== undefined) { clubTraining(world.clubs[world.followed]).ttf = el.value; X.announce(`Installing ${formationLabel(el.value)}.`); return true; }
  if (d.tts !== undefined) { clubTraining(world.clubs[world.followed]).tts = el.value; X.announce(`Installing the ${STYLE_OPTIONS.style.values[el.value][0].toLowerCase()} style.`); return true; }
  if (d.tfocus !== undefined) { clubTraining(world.clubs[world.followed]).focus = el.value; X.go('training', null, false); const f = document.getElementById('t-focus'); if (f) f.focus(); X.announce(`${TEAM_FOCUS[el.value].note} ${intensityNote(clubTraining(world.clubs[world.followed]).intensity)}`); return true; }
  if (d.tint !== undefined) { clubTraining(world.clubs[world.followed]).intensity = el.value; document.getElementById('t-note').textContent = `${TEAM_FOCUS[clubTraining(world.clubs[world.followed]).focus].note} ${intensityNote(el.value)}`; return true; }
  return false;
}
