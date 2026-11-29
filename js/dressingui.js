// Screens for the dressing room: atmosphere, captain and leaders, friendships, unhappy players and talks.
import { playerName, POSITIONS } from './players.js';
import {
  personalityText, captainOf, viceOf, leadersOf, setCaptain, friendGroups, harmony, harmonyWord, unhappyPlayers,
  happinessText, promiseText, canTalk, talkOptions, talkAnswer, friendsOf, WHY, MEETINGS, MEETING_GAP, canMeet, squadMeeting, aiUnrestText,
} from './dressing.js';

let X = null;
export function initDressingUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
let lastReply = null; // { pid, text }

function pbtn(p) { return `<button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>`; }

export function dressingView() {
  const world = W(), c = world.clubs[world.followed];
  if (!c) return '<h2>Dressing room</h2><p>You are not managing a club.</p>';
  const h = harmony(world, c), cap = world.players[captainOf(world, c)], vice = world.players[viceOf(world, c)];
  const leaders = leadersOf(world, c).map(id => world.players[id]);
  const unhappy = unhappyPlayers(world, c).sort((a, b) => b.unh.lvl - a.unh.lvl);
  const asking = unhappy.filter(p => p.unh.ask);
  const ps = c.squad.map(id => world.players[id]).sort((a, b) => b.ovr - a.ovr);
  const opts = sel => ps.map(p => `<option value="${p.id}" ${sel && sel.id === p.id ? 'selected' : ''}>${esc(playerName(p))}, ${POSITIONS[p.pos].short}, ${esc(personalityText(p).toLowerCase())}</option>`).join('');
  const groups = friendGroups(world, c);
  return `<h2>Dressing room</h2>
  <p>The atmosphere is ${harmonyWord(h)} (${h} out of 100). ${unhappy.length ? `${unhappy.length} ${unhappy.length === 1 ? 'player is' : 'players are'} unhappy${asking.length ? `, and ${asking.length} ${asking.length === 1 ? 'wants' : 'want'} to talk to you` : ''}.` : 'Nobody is unhappy.'}</p>
  <h3>Captain and leaders</h3>
  <p>Captain: ${cap ? pbtn(cap) : 'none'}${c.capt ? '' : ' (chosen by the coaching staff until you pick one)'}. Vice-captain: ${vice ? pbtn(vice) : 'none'}.</p>
  <p>${leaders.length ? `Other leaders: ${leaders.map(pbtn).join(', ')}.` : 'There are no other natural leaders in the squad.'}</p>
  <label for="dr-capt">Captain</label><select id="dr-capt" data-drcapt>${opts(cap)}</select>
  <label for="dr-vice">Vice-captain</label><select id="dr-vice" data-drvice>${opts(vice)}</select>
  <h3>Unhappy players</h3>
  ${unhappy.length ? `<ul>${unhappy.map(p => `<li>${pbtn(p)}: ${esc(happinessText(world, p))}${p.prm ? ` ${esc(promiseText(world, p))}` : ''}${p.unh.ask ? ' He wants to talk to you.' : ''} ${canTalk(world, p) ? `<button type="button" data-drtalk="${p.id}">Talk to ${esc(p.l)}</button>` : '<span>You have spoken to him in the last two weeks.</span>'}</li>`).join('')}</ul>` : '<p>Nobody is unhappy.</p>'}
  ${promised(world, c)}
  ${meetingSection(world, c)}
  <h3>Friendship groups</h3>
  ${groups.length ? `<ul>${groups.map(g => `<li>${g.map(id => esc(playerName(world.players[id]))).join(', ')}</li>`).join('')}</ul>` : '<p>No close groups have formed.</p>'}
  <details><summary>About the dressing room</summary>
  <p>Every player has a personality. Professional players get more out of training; ambitious ones want bigger clubs and better contracts; loyal ones are slow to ask for a move; hot-headed ones pick up more cards; big-game players raise their level in knockout matches and nervous ones lose some; leaders lift the squad.</p>
  <p>Players become unhappy when they play less than their contract role leads them to expect, when they are paid well below their worth, when an ambitious player outgrows the club, or when you turn down a bigger club's offer for him. Unhappy players ask to talk. You can make promises, but a broken promise hurts him, his friends and, if he is a leader, the whole squad, and makes your word count for less. Players who stay unhappy hand in transfer requests.</p>
  <p>The atmosphere comes from the squad's morale, with the captain and leaders counting most and unhappy players dragging it down. It has a small effect on how the team plays.</p>
  </details>`;
}

let lastMeeting = null;
function meetingSection(world, c) {
  const ok = canMeet(world, c);
  const wait = c.meet ? MEETING_GAP - (world.date - c.meet) : 0;
  return `<h3>Squad meeting</h3>
  ${lastMeeting && lastMeeting.d === world.date ? `<p>${esc(lastMeeting.text)}</p>` : ''}
  ${ok ? `<p>Call the whole squad together (once every four weeks). What is the message?</p>
  <div class="actions">${Object.entries(MEETINGS).map(([k, t]) => `<button type="button" data-drmeet="${k}">${esc(t)}</button>`).join(' ')}</div>` : `<p>You can hold the next squad meeting in ${wait} ${wait === 1 ? 'day' : 'days'}.</p>`}`;
}

function promised(world, c) {
  const ps = c.squad.map(id => world.players[id]).filter(p => p.prm && !p.unh);
  if (!ps.length) return '';
  return `<h3>Promises</h3><ul>${ps.map(p => `<li>${pbtn(p)}: ${esc(promiseText(world, p))}</li>`).join('')}</ul>`;
}

export function talkView(pid) {
  const world = W(), p = world.players[pid];
  if (!p) return '<h2>Talk</h2><p>He has left the club.</p>';
  const reply = lastReply && lastReply.pid === p.id ? lastReply.text : '';
  const opts = canTalk(world, p) ? talkOptions(world, p) : [];
  return `<h2>Talk with ${esc(playerName(p))}</h2>
  <p>${esc(reply || happinessText(world, p))}</p>
  ${reply ? `<p>${esc(happinessText(world, p))}${p.prm ? ` ${esc(promiseText(world, p))}` : ''}</p>` : ''}
  <p>Personality: ${esc(personalityText(p).toLowerCase())}.</p>
  ${opts.length ? `<h3>What do you say?</h3><div class="actions">${opts.map(([k, t]) => `<button type="button" data-drsay="${k}" data-pid="${p.id}">${esc(t)}</button>`).join('')}</div>` : ''}
  <div class="actions"><button type="button" data-player="${p.id}">Back to ${esc(p.l)}</button> <button type="button" data-nav="dressing">Back to the dressing room</button></div>`;
}

// For his player page.
export function playerDressing(p) {
  const world = W(), c = world.clubs[p.club];
  const mine = c && c.id === world.followed;
  let h = `<h3>Personality</h3><p>${esc(personalityText(p))}.${c && captainOf(world, c) === p.id ? ` ${mine ? 'Our' : 'Club'} captain.` : ''}</p>`;
  if (!mine) { const u = aiUnrestText(p); return u ? h + `<p>${esc(u)}</p>` : h; }
  const fr = friendsOf(world, c, p).map(id => world.players[id]);
  h += `<p>${esc(happinessText(world, p))}${p.prm ? ` ${esc(promiseText(world, p))}` : ''}</p>`;
  if (fr.length) h += `<p>Close to: ${fr.map(q => esc(playerName(q))).join(', ')}.</p>`;
  if (canTalk(world, p)) h += `<div class="actions"><button type="button" data-drtalk="${p.id}">Talk to him</button></div>`;
  return h;
}

// A line for the home page.
export function dressingHomeLine() {
  const world = W(), c = world.clubs[world.followed];
  if (!c) return '';
  const ask = unhappyPlayers(world, c).filter(p => p.unh.ask);
  if (!ask.length) return '';
  return `<p>${ask.map(p => `${esc(playerName(p))} ${esc(WHY[p.unh.why])}`).join('; ')}. ${ask.length === 1 ? 'He wants' : 'They want'} to talk to you on the Dressing room page.</p>`;
}

export function handleClick(b) {
  const world = W(), d = b.dataset;
  if (d.drtalk) { lastReply = null; X.go('ptalk', +d.drtalk); return true; }
  if (d.drmeet) {
    const c = world.clubs[world.followed];
    const text = X.withRng(() => squadMeeting(world, c, d.drmeet));
    lastMeeting = { text, d: world.date };
    X.autosave();
    X.go('dressing', null, false);
    const h = [...document.querySelectorAll('#main h3')].find(x => x.textContent === 'Squad meeting');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    X.announce(text);
    return true;
  }
  if (d.drsay) {
    const p = world.players[+d.pid], c = world.clubs[world.followed];
    const text = X.withRng(() => talkAnswer(world, c, p, d.drsay));
    if (d.drsay === 'renew') { X.autosave(); X.renew(p.id); X.announce(text); return true; }
    lastReply = { pid: p.id, text };
    X.autosave();
    X.go('ptalk', p.id, false);
    X.announce(text);
    const h = document.querySelector('#main h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    return true;
  }
  return false;
}

export function handleChange(el) {
  const d = el.dataset;
  if (d.drcapt === undefined && d.drvice === undefined) return false;
  const world = W(), c = world.clubs[world.followed];
  if (d.drcapt !== undefined || d.drvice !== undefined) {
    const vice = d.drvice !== undefined;
    setCaptain(world, c, +el.value, vice);
    X.go('dressing', null, false);
    const e = document.getElementById(vice ? 'dr-vice' : 'dr-capt'); if (e) e.focus();
    X.announce(`${playerName(world.players[+el.value])} is the new ${vice ? 'vice-captain' : 'captain'}.`);
    return true;
  }
  return false;
}
