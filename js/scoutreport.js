// The scouting report on the next opponent: how they play, where they are strong, where they can be hurt, and how
// our eleven lines up against theirs. Words only, worked out from the likely elevens.
import { POSITIONS, ratingAt, playerName } from './players.js';
import { autoPick, formationLabel, STYLE_OPTIONS } from './tactics.js';
import { beats } from './matchup.js';
import { unavailableSet } from './squad.js';
import { clubSystem, famValue, famWord } from './familiar.js';

const avg = (l, f) => (l.length ? l.reduce((s, x) => s + f(x), 0) / l.length : 0);
const pos = r => POSITIONS[r].name.toLowerCase();
const BACK = ['CB', 'RB', 'LB', 'RWB', 'LWB'], MIDS = ['DM', 'CM', 'AM', 'RM', 'LM'], FWDS = ['ST', 'RW', 'LW', 'AM', 'RM', 'LM'];

export function likelyEleven(world, club) {
  return autoPick(world, club, clubSystem(world, club).f, unavailableSet(world, club), 0).slots.filter(s => s.pid)
    .map(s => ({ role: s.role, p: world.players[s.pid], r: ratingAt(world.players[s.pid], s.role) }));
}

// Returns { play, strengths: [], weak: [], ideas: [] }, all plain text.
export function scoutReport(world, club, ours) {
  const S = clubSystem(world, club), xi = likelyEleven(world, club);
  if (xi.length < 8) return null;
  const v = famValue(world, club, S.f, S.s, xi.map(x => x.p.id));
  const st = STYLE_OPTIONS.style.values[S.s][0].toLowerCase();
  const play = `They usually line up in ${formationLabel(S.f)} ${S.s === 'balanced' ? 'and play a balanced game' : `with a ${st} style`}, ${S.b === 'short' ? 'playing out from the back' : S.b === 'long' ? 'going long from the back' : 'mixing up their build-up'}. ${S.t === 'on' ? 'They use an offside trap. ' : ''}Their players know this system ${famWord((v.f + v.s) / 2)}.`;
  const team = avg(xi, x => x.r), g = rs => xi.filter(x => rs.includes(x.role));
  const back = g(BACK), mids = g(MIDS), fw = g(FWDS), gk = xi.find(x => x.role === 'GK'), sts = g(['ST']);
  const strengths = [], weak = [], ideas = [];
  const say = (list, d, t) => list.push([d, t]);
  // Each part of the side against the side as a whole.
  const line = (name, l, f, up, down, idea) => {
    if (!l.length) return;
    const d = avg(l, f) - team;
    if (d >= 4) say(strengths, d, up);
    if (d <= -6) { say(weak, -d, down); if (idea) say(ideas, -d, idea); }
  };
  line('pace', fw, x => x.p.a.pac, 'Quick forwards who can hurt a high line.', 'Their forwards are not quick, so a high line is safer than usual.');
  line('bpac', back, x => x.p.a.pac, 'A quick back line that is hard to run behind.', 'Their defenders are slow to turn.', 'Counter-attacks and balls in behind should suit us.');
  line('pass', mids, x => (x.p.a.pas + x.p.a.vis + x.p.a.cmp) / 3, 'Midfielders who keep the ball well.', 'Their midfield gives the ball away.', 'Pressing them could win it back in good places.');
  line('bpass', back, x => (x.p.a.pas + x.p.a.cmp) / 2, null, S.b === 'short' ? 'They play out from the back without the passers to do it.' : null, S.b === 'short' ? 'A high press could force mistakes near their goal.' : null);
  line('air', sts, x => (x.p.a.hea + x.p.a.str) / 2, 'Strong in the air up front.', null);
  line('dair', back.filter(x => x.role === 'CB'), x => (x.p.a.hea + x.p.a.str) / 2, 'Centre-backs who win their headers.', 'Their centre-backs are weak in the air.', 'Crosses, corners and a target man could pay off.');
  line('legs', xi.filter(x => x.role !== 'GK'), x => (x.p.a.sta + x.p.a.wor) / 2 + 3, 'A fit side who run all day.', 'They tend to tire, so fresh legs late on could count.');
  if (gk) { if (gk.r - team >= 5) say(strengths, gk.r - team, `A goalkeeper, ${gk.p.l}, well above their usual standard.`); if (gk.r - team <= -6) { say(weak, team - gk.r, `Their goalkeeper, ${gk.p.l}, is a weak spot.`); say(ideas, team - gk.r, 'It is worth shooting on sight and following up for rebounds.'); } }
  const star = xi.slice().sort((a, b) => b.r - a.r)[0];
  if (star) say(strengths, 6 + star.r - team, `Their best player is ${playerName(star.p)}, ${pos(star.role)}, rated ${star.r}.`);
  const low = xi.filter(x => x.role !== 'GK').sort((a, b) => a.r - b.r)[0];
  if (low && team - low.r >= 5) say(weak, 4 + team - low.r, `${playerName(low.p)}, ${pos(low.role)}, is their weakest player at ${low.r}.`);
  // Down the flanks, man against man: our right faces their left.
  if (ours && ours.length) for (const [side, wing, full] of [['right', ['RW', 'RM', 'RWB'], ['LB', 'LWB']], ['left', ['LW', 'LM', 'LWB'], ['RB', 'RWB']]]) {
    const a = ours.find(x => wing.includes(x.role)), b = xi.find(x => full.includes(x.role));
    if (!a || !b) continue;
    const e = (0.45 * a.p.a.pac + 0.55 * a.p.a.dri) - (0.5 * b.p.a.pac + 0.5 * b.p.a.tac);
    if (e >= 8) say(ideas, e, `${playerName(a.p)} should have the beating of ${playerName(b.p)} down our ${side}.`);
    const c = ours.find(x => (side === 'right' ? ['RB', 'RWB'] : ['LB', 'LWB']).includes(x.role)), d = xi.find(x => (side === 'right' ? ['LW', 'LM', 'LWB'] : ['RW', 'RM', 'RWB']).includes(x.role));
    if (c && d) { const h = (0.45 * d.p.a.pac + 0.55 * d.p.a.dri) - (0.5 * c.p.a.pac + 0.5 * c.p.a.tac); if (h >= 10) say(ideas, h, `Watch our ${side}: ${playerName(d.p)} could trouble ${playerName(c.p)}. Tight marking would help.`); }
  }
  const names = k => STYLE_OPTIONS.style.values[k][0].toLowerCase(), all = Object.keys(STYLE_OPTIONS.style.values);
  const good = all.filter(k => beats(k, S.s)).map(names), bad = all.filter(k => beats(S.s, k)).map(names);
  say(ideas, 30, `Styles that trouble them: ${good.length ? good.join(' and ') : 'none in particular'}.${bad.length ? ` Styles they cope well with: ${bad.join(' and ')}.` : ''}`);
  if (S.s === 'press') say(ideas, 6, 'Going long would get us past their press.');
  if (S.s === 'bus' || S.s === 'counter') say(ideas, 5, 'Leaving too many men forward against them is a risk.');
  if (S.s === 'possession') say(ideas, 5, 'They push up when they have the ball, so there is room to counter.');
  const top = (l, n) => l.filter(x => x[1]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
  return { play, strengths: top(strengths, 3), weak: top(weak, 3), ideas: top(ideas, 4) };
}
