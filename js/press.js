// Press conferences after our matches: one or two questions, each answer with consequences.
import { pick, chance } from './rng.js';
import { playerName } from './players.js';
import { WHY, LEVEL } from './dressing.js';
import { abOf, grow } from './ability.js';

// res: { ourGoals, theirGoals, opponent, topRated (player id), poor (player id or null), scorer (player id or null) }
export function makePress(world, res) {
  const qs = [];
  const won = res.ourGoals > res.theirGoals, lost = res.ourGoals < res.theirGoals;
  const opp = res.opponent;
  if (won) {
    qs.push({ q: pick([`A good win against ${opp}. What made the difference today?`, `A win over ${opp}. How pleased are you?`]), a: [
      { t: 'The players were outstanding. All the credit goes to them.', squad: 3, board: 0 },
      { t: 'We prepared well and the plan worked.', squad: 1, board: 2 },
      { t: 'We got the result, but we have to play better than that.', squad: -1, board: 1 },
    ] });
  } else if (lost) {
    qs.push({ q: pick([`A disappointing defeat to ${opp}. What went wrong?`, `Is this a worrying result?`]), a: [
      { t: 'I back my players. We will put it right.', squad: 2, board: -1 },
      { t: 'Some of the players let themselves down today.', squad: -4, board: 1 },
      { t: 'The officials made some big decisions against us.', squad: 1, board: -2 },
      { t: 'It is my responsibility. I need to get it right.', squad: 1, board: 0 },
    ] });
  } else {
    qs.push({ q: `A draw with ${opp}. A point gained or two dropped?`, a: [
      { t: 'A fair result. We showed good spirit.', squad: 1, board: 0 },
      { t: 'Two points dropped. We should have won that.', squad: -1, board: 1 },
      { t: 'I am happy with the performance, if not the result.', squad: 2, board: -1 },
    ] });
  }
  // A player who is unhappy (or has asked to leave) makes the papers.
  const club = world.clubs[world.followed];
  const unsettled = club ? club.squad.map(id => world.players[id]).filter(p => p && p.unh && p.unh.c === club.id && (p.unh.lvl >= 2 || p.req)) : [];
  if (unsettled.length && chance(0.4)) {
    const p = pick(unsettled);
    const what = p.req ? 'has handed in a transfer request' : `is said to be ${LEVEL[p.unh.lvl]}`;
    qs.push({ q: `${playerName(p)} ${what}; they say he ${WHY[p.unh.why]}. What is his future?`, a: [
      { t: 'He is an important part of our plans.', player: p.id, pm: 5, calm: 28, squad: 0 },
      { t: 'Nobody is bigger than this club.', player: p.id, pm: -6, lvl: 1, squad: 1 },
      { t: 'That stays between me and the player.', player: p.id, pm: 1, calm: 14, squad: 0 },
    ] });
  } else if (res.scorer && chance(0.5)) {
    const p = world.players[res.scorer];
    qs.push({ q: `${playerName(p)} scored again. How important is he to this team?`, a: [
      { t: `He is a big player for us, and he will only get better.`, player: p.id, pm: 6, squad: 0 },
      { t: 'Every player in this squad is important.', squad: 1 },
      { t: 'He knows he can do even more.', player: p.id, pm: -3, squad: 0 },
    ] });
  } else if (res.poor && chance(0.5)) {
    const p = world.players[res.poor];
    qs.push({ q: `${playerName(p)} had a difficult afternoon. Is his place under threat?`, a: [
      { t: 'He has my full support.', player: p.id, pm: 5, squad: 0 },
      { t: 'Everyone has to earn their place, him included.', player: p.id, pm: -3, squad: 1 },
      { t: 'I will not talk about individuals.', squad: 0 },
    ] });
  }
  return { qs, step: 0, said: [] };
}

export function answer(world, press, i) {
  const q = press.qs[press.step]; let a = q.a[i];
  const club = world.clubs[world.followed];
  // A national team manager: the squad that was with him, and the federation in place of a board.
  const nt = !club && world.mgr && world.mgr.nt;
  const squad = club ? club.squad : nt && world.intl.squads[nt.code] ? world.intl.squads[nt.code].pids : [];
  // Media handling: good answers do more good, and bad ones less harm.
  const media = abOf(world, club || (nt ? { nt: nt.code } : null), 'media');
  const sc = v => v > 0 ? v * (0.6 + 0.8 * media / 100) : v * (1.4 - 0.8 * media / 100);
  grow(world, 'media', 0.03);
  a = { ...a, squad: a.squad && sc(a.squad), pm: a.pm && sc(a.pm), board: a.board && sc(a.board) };
  if (a.squad) for (const id of squad) { const p = world.players[id]; if (p) p.mor = Math.max(5, Math.min(100, p.mor + a.squad)); }
  if (a.player) {
    const p = world.players[a.player];
    if (p) {
      p.mor = Math.max(5, Math.min(100, p.mor + a.pm));
      // Public words about an unhappy player: backing him buys time; a put-down makes it worse.
      if (p.unh && a.calm) p.unh.calm = Math.max(p.unh.calm || 0, world.date + a.calm);
      if (p.unh && a.lvl) {
        p.unh.lvl = Math.min(3, p.unh.lvl + a.lvl);
        if (p.unh.lvl === 3 && !p.req && chance(0.4)) { p.req = world.date; world.news.unshift({ d: world.date, text: `${playerName(p)} has handed in a transfer request after your comments.` }); }
      }
    }
  }
  if (a.board && nt) nt.conf = Math.max(0, Math.min(100, (nt.conf ?? 60) + a.board));
  if (a.board && club && club.board) club.board.conf = Math.max(0, Math.min(100, club.board.conf + a.board));
  press.said.push(a.t);
  press.step++;
  return press.step >= press.qs.length;
}
