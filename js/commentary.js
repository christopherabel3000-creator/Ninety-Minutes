// Commentary lines. Varied, aware of the score, the clock, the stakes, the crowd and the players, and never
// repeating a line within a match where another will do.
import { rand, chance } from './rng.js';
import { POSITIONS } from './players.js';

// ---------- Choosing lines ----------
// Pick from a list without repeating one of the last few used for the same kind of moment in this match.
function pk(m, key, list) {
  const L = list.filter(x => x);
  if (!L.length) return '';
  m.used = m.used || {};
  const recent = m.used[key] = m.used[key] || [];
  const keep = Math.min(L.length - 1, 8);
  let i, guard = 0;
  do { i = Math.floor(rand() * L.length); } while (recent.includes(L[i]) && guard++ < 20);
  recent.push(L[i]);
  while (recent.length > keep) recent.shift();
  return L[i];
}
const cap = s => s.replace(/(^|[.!?]\s+)([a-z])/g, (x, a, b) => a + b.toUpperCase());

// ---------- Names ----------
const P = (m, id) => m.world.players[id];
// A player by name: his full name the first time he is mentioned, his surname after that.
function N(m, id) {
  if (!id) return 'a team-mate';
  const p = P(m, id);
  m.named = m.named || {};
  if (!m.named[id]) { m.named[id] = 1; return `${p.f} ${p.l}`; }
  return p.l;
}
// Now and then a nickname or a description instead of his surname (never on his first mention).
function Nd(m, id, t) {
  if (!id) return 'a team-mate';
  const p = P(m, id);
  if (!m.named || !m.named[id] || p.nodesc || !chance(0.18)) return N(m, id);
  if (p.nick) return p.nick;
  const opts = [];
  if (p.age <= 19) opts.push(`the ${p.age}-year-old`);
  if (t && t.capt === id) opts.push('the captain');
  if (p.pos === 'CB' && p.a.str >= 65) opts.push('the big centre-back');
  if (p.pos === 'GK') opts.push('the keeper');
  if ((p.caps || 0) >= 10 && t && m.world.clubs[t.club] && !m.world.clubs[t.club].nt) opts.push(`the ${natWord(p.nat)} international`);
  if (p.age >= 33) opts.push('the veteran');
  opts.push(`the ${POSITIONS[p.pos].name.toLowerCase()}`);
  return opts[Math.floor(rand() * opts.length)];
}
let natWord = c => c;
export function setNatWord(f) { natWord = f; }
const T = t => t.name;
const foot = p => (p.foot === 'L' ? 'left' : p.foot === 'R' ? 'right' : chance(0.5) ? 'left' : 'right');

// ---------- The state of the match ----------
const lens = [45, 45, 15, 15], starts = [0, 45, 90, 105];
const minute = m => starts[m.period - 1] + Math.min(m.pmin, lens[m.period - 1]);
const stoppage = m => m.pmin > lens[m.period - 1];
const late = m => m.period >= 2 && minute(m) >= 85;
function scoreLine(m) { const [a, b] = m.teams; return `${a.name} ${m.score[0]}, ${b.name} ${m.score[1]}`; }
const cx = m => m.cx || {};
const homeSide = m => (m.neutral ? null : 0);

// How a goal changes the match, from the scorers' point of view.
function goalMood(m, side) {
  const us = m.score[side], them = m.score[1 - side], mi = minute(m), t = m.teams[side];
  const out = [];
  const lateOne = late(m) || m.period >= 3;
  if (us === them) {
    if (lateOne) out.push(pk(m, 'lateEq', [stoppage(m) ? 'An equaliser in stoppage time!' : 'A late, late equaliser!', 'Level at the death!', `${T(t)} refuse to lie down!`]));
    else if (them >= 2 && m.lowest && m.lowest[side] <= -2) out.push(pk(m, 'comeback', ['What a comeback this is!', `${T(t)} have come all the way back!`]));
    else out.push(pk(m, 'level', ['All square.', 'Level again.', 'Game on.', 'We have a match on our hands.', 'Back on terms.']));
  } else if (us === them + 1) {
    if (lateOne) out.push(pk(m, 'lateWin', [stoppage(m) ? 'Surely that is the winner, deep in stoppage time!' : 'Surely that is the winner!', 'That could be decisive, so late on!', 'A dramatic late twist!']));
    else if (us === 1 && mi <= 5) out.push(pk(m, 'early', ['What a start!', 'An early breakthrough.', 'Barely five minutes gone.']));
    else if (us === 1) out.push(pk(m, 'lead', ['They lead.', 'The breakthrough.', 'In front.', 'The deadlock is broken.', 'First blood.']));
    else out.push(pk(m, 'again', ['Back in front.', 'They lead again.', 'Ahead once more.', 'An immediate response.']));
  } else if (us > them + 1) out.push(pk(m, 'daylight', ['That looks decisive.', 'Daylight now.', 'Surely that is that.', 'This is turning into a rout.', 'They are running away with it.']));
  else out.push(pk(m, 'lifeline', ['A lifeline.', 'They have one back.', 'Hope for them.', 'Game on again?', 'Is there a twist to come?']));
  // The stakes and the crowd.
  const c = cx(m);
  if (us > them && lateOne && c.final) out.push('That could win the final!');
  else if (us > them && lateOne && c.derby) out.push('The bragging rights could be settled by that.');
  else if (us > them && lateOne && c.title) out.push('A huge goal in the title race.');
  else if (us > them && lateOne && c.releg) out.push('That could be a vital goal at the bottom.');
  if (homeSide(m) === side && c.full && chance(0.5)) out.push(pk(m, 'erupt', ['The ground erupts.', 'What a noise inside the stadium!', 'The home fans are on their feet.']));
  else if (homeSide(m) === 1 - side && chance(0.4)) out.push(pk(m, 'awayEnd', ['The away end goes wild.', 'Silence from the home fans; joy in the away end.']));
  return out.join(' ');
}

// What a goal means for the man who scored it.
function playerNote(m, A, D, sid) {
  const p = P(m, sid), n = A.goals[sid] || 0, w = m.world, notes = [];
  const club = w.clubs[A.club];
  if (n === 3) notes.push(pk(m, 'hat', [`That's his hat-trick!`, `A hat-trick for ${p.l}!`]));
  else if (n > 3) notes.push(`That's ${n} for him today!`);
  else if (n === 2) notes.push(pk(m, 'brace', ['His second of the match.', `${p.l} has two.`, 'He has a brace.']));
  if (!club || club.nt) return notes.join(' ');
  const car = p.car || {}, st = p.st || {};
  const season = (st.g || 0) + n;
  if (!car.apps && n === 1) notes.push('A goal on his senior debut!');
  else if (!st.apps && p.jd !== undefined && w.date - p.jd < 150 && n === 1) notes.push('A goal on his debut for the club!');
  else if (!st.g && n === 1 && p.jd !== undefined && w.date - p.jd < 300) notes.push('His first goal for the club.');
  else if (n === 1 && (p.gs || 0) >= 2) notes.push(`He has now scored in ${p.gs + 1} matches in a row.`);
  else if (n === 1 && season >= 10 && (season % 5 === 0 || chance(0.35))) notes.push(`That's his ${ord(season)} goal of the season.`);
  if ((p.ex || []).includes(D.club) && chance(0.8)) notes.push('Against his old club, too.');
  if (!notes.length && p.age <= 19 && chance(0.5)) notes.push(`What a moment for the ${p.age}-year-old.`);
  if (!notes.length && A.capt === sid && chance(0.4)) notes.push("A captain's goal.");
  return notes.slice(0, 2).join(' ');
}
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]);

// ---------- Build-ups for the big chances ----------
// The move in a sentence, as the engine played it: how it started, who won or carried the ball, and down which side.
export const buildup = (m, A, ctx) => cap(buildLine(m, A, ctx));
function buildLine(m, A, ctx) {
  const mv = ctx.mv || {}, side = ctx.lane === 'right' || ctx.lane === 'left' ? ctx.lane : null;
  const where = side ? pk(m, 'where' + side, [`down the ${side}`, `on the ${side}`, `out wide on the ${side}`]) : pk(m, 'whereC', ['through the middle', 'centrally', 'in the hole']);
  const st = ctx.starter, c = ctx.cid && ctx.cid !== ctx.sid ? ctx.cid : null, D = ctx.D;
  if (mv.sprung) return pk(m, 'buTrap', [`${T(D)} step up for offside, but the trap is beaten!`, `The offside trap fails, and ${T(A)} are in behind!`, `${T(D)} try to catch them offside, but the timing is perfect.`]);
  if (mv.counter) {
    if (st && P(m, st).pos === 'GK') return pk(m, 'buG', [`${N(m, st)} releases it early, and ${T(A)} are away${c ? ` through ${N(m, c)}` : ''}!`, `A superb long kick from ${N(m, st)} starts the break${c ? `, and ${N(m, c)} is on to it` : ''}!`, `Quick thinking from the keeper: ${N(m, st)} finds a man ${where} before ${T(D)} can get back.`]);
    if (st && c) return pk(m, 'buC1', [
      `${T(A)} break! ${Nd(m, st, A)} wins it and ${N(m, c)} carries it away ${where}.`,
      `Counter-attack! ${Nd(m, st, A)} nicks the ball and sets ${N(m, c)} running ${where}.`,
      `${T(D)} are caught upfield. ${Nd(m, st, A)} releases ${N(m, c)} ${where}.`,
      `${Nd(m, st, A)} reads it, steps in, and ${T(A)} pour forward through ${N(m, c)}.`]);
    return pk(m, 'buC2', [`${T(A)} counter at pace ${where}.`, `Now they can break: ${T(A)} have numbers ${where}.`, `${T(D)} lose it with men forward, and ${T(A)} race away ${where}.`]);
  }
  if (mv.high) {
    if (st) return pk(m, 'buH1', [`The press pays off: ${Nd(m, st, A)} wins it high up the pitch.`, `${Nd(m, st, A)} robs his man on the edge of the area!`, `${T(D)} try to play out, and ${Nd(m, st, A)} steals it.`, `A mistake at the back! ${Nd(m, st, A)} pounces.`]);
    return pk(m, 'buH2', [`${T(D)} give it away near their own goal!`, `${T(A)} win it high up the pitch.`]);
  }
  if (mv.longball) {
    if (mv.over) return pk(m, 'buL1', [`A long ball over the top turns the ${T(D)} defence.`, st ? `${Nd(m, st, A)} goes long, over everyone.` : `Route one from ${T(A)}, over everyone.`]);
    return pk(m, 'buL2', [st ? `${Nd(m, st, A)} launches it forward.` : `${T(A)} launch it forward.`, `${T(A)} go long and direct.`, st ? `A long, searching ball from ${Nd(m, st, A)}.` : null]);
  }
  if (st && c) return pk(m, 'bu1', [
    `${Nd(m, st, A)} picks it up deep and feeds ${N(m, c)} ${where}.`,
    `Quick passing from ${T(A)}: ${N(m, st)} to ${N(m, c)} ${where}.`,
    `${Nd(m, st, A)} carries it forward and slips in ${N(m, c)} ${where}.`,
    `${Nd(m, st, A)} breaks the lines and finds ${N(m, c)} ${where}.`,
    `Patient from ${T(A)}, then ${N(m, st)} spots ${N(m, c)} ${where}.`,
    `${N(m, st)} turns in midfield and gives it to ${N(m, c)} ${where}.`,
  ]);
  if (c) return pk(m, 'bu2', [`${N(m, c)} has space ${where}.`, `${T(A)} work it to ${N(m, c)} ${where}.`, `${N(m, c)} gets free ${where}.`, ctx.did && side ? `${N(m, c)} has the beating of ${N(m, ctx.did)} ${where}.` : null]);
  return pk(m, 'bu3', [`${N(m, ctx.sid)} drives forward ${where}.`, `${T(A)} open them up ${where}, and ${N(m, ctx.sid)} is in.`]);
}

// ---------- Summaries ----------
function standout(m) {
  let best = null, br = 0;
  for (const t of m.teams) for (const [id, r] of Object.entries(t.rating)) {
    if (!(t.minOn[id] !== undefined) || r <= br) continue;
    br = r; best = { id: +id, t };
  }
  return best && br >= 7 ? best : null;
}
function summaryText(m, final) {
  const [a, b] = m.teams, tot = a.st.poss + b.st.poss || 1, pa = Math.round(100 * a.st.poss / tot);
  const sa = a.st.shots, sb = b.st.shots, out = [];
  const lead = pa >= 58 && sa >= sb + 3 ? a : 100 - pa >= 58 && sb >= sa + 3 ? b : sa >= sb + 5 ? a : sb >= sa + 5 ? b : null;
  if (lead) out.push(`${T(lead)} have had the better of it, with ${lead === a ? pa : 100 - pa}% of the ball and ${lead === a ? sa : sb} shots to ${lead === a ? sb : sa}.`);
  else out.push(pk(m, 'even', [`It has been even: ${sa} shots to ${sb}, and possession ${pa}% to ${100 - pa}%.`, `Little to choose between them${final ? '' : ' so far'}: ${sa} shots to ${sb}.`]));
  const goals = m.events.filter(e => e.type === 'goal').map(e => `${P(m, e.pid).l} ${e.min}${e.og ? ' (own goal)' : ''}`);
  if (goals.length) out.push(`Goals: ${goals.join(', ')}.`);
  const s = standout(m);
  if (s) out.push(final ? `Player of the match: ${P(m, s.id).f} ${P(m, s.id).l} of ${T(s.t)}.` : `${P(m, s.id).l} of ${T(s.t)} has been the standout player.`);
  return out.join(' ');
}

// ---------- The lines ----------
export const commentary = {
  kickoff: m => {
    const c = cx(m), [h, a] = m.teams, bits = [pk(m, 'ko', [`${h.name} get us under way against ${a.name}.`, `We're under way: ${h.name} against ${a.name}.`, `The referee blows, and ${h.name} and ${a.name} are off.`])];
    if (c.final) bits.push('It is the final, and everything is on the line.');
    else if (c.semi) bits.push('A place in the final is at stake.');
    else if (c.contko) bits.push('Continental knockout football, and there is no margin for error.');
    if (c.derby) bits.push(pk(m, 'derby', ['A local derby, and the atmosphere is crackling.', 'Derby day. Bragging rights are up for grabs.']));
    if (c.title) bits.push('This one matters in the title race.');
    if (c.releg) bits.push('Points are precious at the bottom of the table.');
    if (c.crowd) bits.push(c.full ? `A full house of ${c.crowd.toLocaleString('en-GB')}.` : `A crowd of ${c.crowd.toLocaleString('en-GB')}.`);
    return bits.join(' ');
  },
  added: n => `${n} ${n === 1 ? 'minute' : 'minutes'} added on.`,
  halftime: m => `Half-time. ${scoreLine(m)}. ${summaryText(m, false)}`,
  restart: m => m.period === 2 ? pk(m, 'r2', ['The second half is under way.', 'We go again for the second half.', 'The second half begins.']) : m.period === 3 ? 'Extra time begins.' : 'The second half of extra time is under way.',
  endNinety: m => `Ninety minutes are up. ${scoreLine(m)}${m.knockout.agg[0] || m.knockout.agg[1] ? `, ${m.score[0] + m.knockout.agg[0]}–${m.score[1] + m.knockout.agg[1]} on aggregate` : ''}. We go to extra time.`,
  etHalf: m => `Half-time in extra time. ${scoreLine(m)}.`,
  straightToPens: m => `Ninety minutes are up. ${scoreLine(m)}${m.knockout.agg[0] || m.knockout.agg[1] ? `, ${m.score[0] + m.knockout.agg[0]}–${m.score[1] + m.knockout.agg[1]} on aggregate` : ''}. There is no extra time in this competition, so it goes straight to penalties.`,
  toPens: m => `Extra time is over. ${scoreLine(m)}. It goes to penalties.`,
  fulltime: m => {
    const [a, b] = m.teams, [x, y] = m.score;
    const res = x > y ? `${a.name} win` : y > x ? `${b.name} win` : 'It ends level';
    let s = `Full time. ${scoreLine(m)}. ${res}.`;
    if (m.knockout && (m.knockout.agg[0] || m.knockout.agg[1])) s += ` ${x + m.knockout.agg[0]}–${y + m.knockout.agg[1]} on aggregate.`;
    return `${s} ${summaryText(m, true)}`;
  },

  flavour: (m, t, a, b) => pk(m, 'flav', [
    `${Nd(m, a, t)} keeps it moving for ${T(t)}.`, `${T(t)} pass it patiently across the back.`, `${Nd(m, a, t)} looks for ${N(m, b)}.`,
    `${Nd(m, a, t)} finds ${N(m, b)} in space.`, `${T(t)} are seeing plenty of the ball.`, `${Nd(m, a, t)} switches play out to ${N(m, b)}.`,
    `Neat work from ${Nd(m, a, t)} in midfield.`, `${T(t)} probe for an opening.`, `${T(t)} keep the ball well, but there's no way through yet.`,
    `${Nd(m, a, t)} turns away from his man and plays it on.`, `A long spell of possession for ${T(t)}.`, `${N(m, b)} drops deep to collect it.`,
    `${T(t)} go back to the keeper and start again.`, `${Nd(m, a, t)} tries a ball over the top, but it runs through to the keeper.`,
  ]),
  // Quiet moments: the crowd, the touchline, the mood.
  atmos: (m) => {
    const c = cx(m), [h, a] = m.teams, diff = m.score[0] - m.score[1], mi = minute(m);
    const list = [
      `The ${h.name} fans are in good voice.`, `The away fans make themselves heard.`, `Both managers are out on the touchline.`,
      `The ${a.name} manager is giving instructions from the technical area.`, `A lull in the game.`, `The game has settled into a rhythm.`,
      c.derby ? 'Every tackle is cheered in this derby.' : null, c.final ? 'The tension is visible on both benches.' : null,
      !m.neutral && diff < 0 && mi >= 60 ? 'The home crowd are getting restless.' : null,
      !m.neutral && diff > 0 && mi >= 70 ? `The home fans are starting to enjoy this.` : null,
      !m.neutral && diff === 0 && mi >= 75 ? 'The crowd sense a chance for a winner.' : null,
    ];
    return pk(m, 'atmos', list);
  },
  pressure: (m, t) => pk(m, 'press', [`Wave after wave of ${T(t)} attacks.`, `${T(t)} are camped in the opposition half.`, `This is all ${T(t)} at the moment.`, `${T(t)} are turning the screw.`]),
  appeal: (m, A, s, D) => pk(m, 'appeal', [`${N(m, s)} goes down in the box and ${T(A)} want a penalty, but the referee waves play on.`, `Penalty shouts for ${T(A)} as ${N(m, s)} tumbles. Nothing given.`, `${N(m, s)} appeals for a penalty, but the referee is not interested.`]),
  breakdown: (m, A, D, stopper, lane) => pk(m, 'brk', [
    lane && lane !== 'middle' ? `${A.name} attack down the ${lane}, but ${Nd(m, stopper, D)} stands firm.` : null, lane && lane !== 'middle' ? `${Nd(m, stopper, D)} wins his battle on that side and stops the ${A.name} attack.` : null,
    `${Nd(m, stopper, D)} steps in to stop the ${A.name} attack.`, `${A.name} build, but ${Nd(m, stopper, D)} reads it well.`, `Good tackle from ${Nd(m, stopper, D)}.`,
    `${Nd(m, stopper, D)} intercepts and ${D.name} clear.`, `The move breaks down; ${Nd(m, stopper, D)} wins it back.`, `${Nd(m, stopper, D)} slides in and wins the ball cleanly.`,
    `${A.name} try to thread it through, but ${Nd(m, stopper, D)} is there.`, `A loose pass, and ${Nd(m, stopper, D)} pounces.`, `${Nd(m, stopper, D)} gets a vital touch.`,
    `${Nd(m, stopper, D)} shepherds it out for a goal kick.`,
  ]),
  offside: (m, A, id, trap) => trap && chance(0.6) ? pk(m, 'offT', [`The ${m.teams[1 - A.side].name} back line steps up together, and ${N(m, id)} is caught offside.`, `The offside trap works: the flag is up against ${N(m, id)}.`, `Well drilled by ${m.teams[1 - A.side].name}. ${N(m, id)} is offside.`]) : pk(m, 'off', [`${N(m, id)} is caught offside.`, `The flag goes up against ${N(m, id)}.`, `${N(m, id)} has strayed offside.`, `Offside: ${N(m, id)} went too early.`]),
  disallowed: (m, A, sid) => pk(m, 'disallow', [`${N(m, sid)} puts it in the net, but the flag is up! Offside, no goal.`, `It's in! But no, the linesman's flag is raised: ${N(m, sid)} was offside.`, `${N(m, sid)} wheels away to celebrate, but the goal is ruled out for offside.`]) + ` ${scoreLine(m)}.`,
  foul: (m, D, f, A, v, dangerous) => {
    const s = dangerous
      ? pk(m, 'foulD', [`${N(m, f)} brings down ${N(m, v)} just outside the box. Free kick in a dangerous area.`, `Free kick to ${A.name} in a good position after ${N(m, f)} fouls ${N(m, v)}.`, `${N(m, v)} is clipped on the edge of the area. A great chance from the free kick.`])
      : pk(m, 'foul', [`${Nd(m, f, D)} fouls ${N(m, v)}.`, `Free kick to ${A.name}; ${Nd(m, f, D)} was late on ${N(m, v)}.`, `${N(m, v)} goes down under the challenge from ${Nd(m, f, D)}.`, `${Nd(m, f, D)} pulls back ${N(m, v)}. Free kick.`, `A clumsy challenge from ${Nd(m, f, D)}.`, `${N(m, v)} is tripped by ${Nd(m, f, D)}.`]);
    return chance(0.12) ? `${s} ${N(m, v)} is down for a moment, but he's able to carry on.` : s;
  },
  yellow: (m, D, f, A, v) => pk(m, 'yel', [`Yellow card for ${N(m, f)} of ${D.name} after a foul on ${N(m, v)}.`, `${N(m, f)} is booked for bringing down ${N(m, v)}.`, `The referee shows ${N(m, f)} a yellow card.`, `${N(m, f)} goes into the book for a late challenge on ${N(m, v)}.`]),
  yellowPen: (m, D, f) => `${N(m, f)} is booked for the foul.`,
  secondYellow: (m, D, f) => `Second yellow card for ${N(m, f)}, and he is sent off. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  red: (m, D, f, A, v) => `Straight red card! ${N(m, f)} is sent off for a terrible challenge on ${N(m, v)}. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  dogso: (m, D, f) => `Red card! ${N(m, f)} is sent off for denying a clear goalscoring chance. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  injury: (m, t, id) => pk(m, 'inj', [`${N(m, id)} of ${t.name} is down injured and needs treatment.`, `${N(m, id)} pulls up holding his leg. That doesn't look good for ${t.name}.`, `The physio is on for ${N(m, id)}.`]),
  penaltyAwarded: (m, A, s, D, d) => pk(m, 'pen', [`Penalty to ${A.name}! ${N(m, d)} brings down ${N(m, s)} in the box.`, `The referee points to the spot! ${N(m, s)} is fouled by ${N(m, d)}.`, `Penalty! ${N(m, d)} catches ${N(m, s)} inside the area.`]),

  corner: (m, A, k, rt) => rt === 'near' ? pk(m, 'cN', [`Corner to ${A.name}. ${N(m, k)} drives it to the near post.`, `${N(m, k)} whips the corner in low to the near post.`, `${N(m, k)} aims the corner at the front post.`, `Another near-post delivery from ${N(m, k)}.`, `${A.name} try their near-post routine again; ${N(m, k)} delivers.`, `${N(m, k)} fizzes the corner towards the near post.`])
    : rt === 'far' ? pk(m, 'cF', [`Corner to ${A.name}. ${N(m, k)} floats it to the far post.`, `${N(m, k)} hangs the corner up at the back post.`, `${N(m, k)} sends a looping corner beyond the far post.`, `${N(m, k)} picks out the big men at the back post.`, `Another deep corner from ${N(m, k)}.`])
    : pk(m, 'cM', [`Corner to ${A.name}. ${N(m, k)} to take.`, `${N(m, k)} swings in the corner.`, `${A.name} win a corner.`, `Another corner for ${A.name}.`, `${N(m, k)} sends the corner into the box.`]),
  cornerShort: (m, A, k) => pk(m, 'cS', [`${A.name} take the corner short. ${N(m, k)} works it along the edge of the box.`, `Short corner from ${N(m, k)}.`]),
  cornerEdge: (m, A, k) => pk(m, 'cE', [`${N(m, k)} pulls the corner back to the edge of the area.`, `Corner to ${A.name}, played to the edge of the box.`]),
  freekickCross: (m, A, k) => pk(m, 'fkX', [`${N(m, k)} whips the free kick into the box.`, `${N(m, k)} floats the free kick towards the back post.`, `The free kick from ${N(m, k)} is swung in.`]),
  freekickLineUp: (m, A, k) => pk(m, 'fkL', [`${N(m, k)} lines up the free kick.`, `${N(m, k)} stands over the ball.`, `This is in range for ${N(m, k)}.`]),
  freekickShort: (m, A, k) => pk(m, 'fkS', [`${A.name} play the free kick short. ${N(m, k)} looks for an opening.`, `A short free kick from ${N(m, k)}.`]),
  cleared: (m, D, id) => pk(m, 'clr', [`${Nd(m, id, D)} heads it clear.`, `${D.name} clear their lines.`, `Cleared by ${Nd(m, id, D)}.`, `${Nd(m, id, D)} gets his head to it first.`, `${D.name} scramble it away.`, `${Nd(m, id, D)} hacks it to safety.`]),

  // How the scorer-to-be got away from his man.
  getsFree: (m, c) => {
    const s = N(m, c.sid), d = N(m, c.did), by = c.cid && c.cid !== c.sid ? N(m, c.cid) : null;
    if (c.how === 'ball' && by) return pk(m, 'fBall', [`The ball from ${by} takes ${d} out of the game.`, `${by} picks him out perfectly, away from ${d}.`, `${d} can't stop the delivery from ${by}.`]);
    if (c.how === 'run') return pk(m, 'fRun', [`${s} has the pace to get away from ${d}.`, `${s} times his run and leaves ${d} behind.`, `${d} can't live with the run of ${s}.`]);
    if (c.how === 'dribble') return pk(m, 'fDri', [`${s} goes past ${d}!`, `${s} leaves ${d} standing.`, `Quick feet from ${s}, and ${d} is beaten.`]);
    if (c.how === 'aerial') return pk(m, 'fAir', [`${s} climbs above ${d}.`, `${d} loses ${s} in the air.`]);
    return pk(m, 'fMov', [`${s} finds a yard on ${d}.`, `${s} slips away from ${d}.`]);
  },
  poorCross: (m, a, d) => pk(m, 'poorX', [`${N(m, d)} closes down ${N(m, a)}, and the cross is a poor one.`, `${N(m, a)} is hurried by ${N(m, d)} and overhits the cross.`, `${N(m, a)} tries to cross, but ${N(m, d)} gets a foot in.`, `Good pressure from ${N(m, d)}. ${N(m, a)} can't get the cross away cleanly.`]),
  // The goalkeeper comes out for a cross or a corner.
  claimed: (m, D, g, what) => pk(m, 'claim', [`${N(m, g)} comes off his line and claims the ${what}.`, `Good command of his area from ${N(m, g)}, who takes the ${what} under pressure.`, `${N(m, g)} rises above everyone to catch the ${what}.`, `The ${what} is too close to ${N(m, g)}, who gathers it.`]),
  // A loose ball in the box is hacked away.
  scramble: (m, D, id) => pk(m, 'scr', [`The ball drops loose in the box, and ${Nd(m, id, D)} gets there first to clear.`, `A scramble in the area! ${Nd(m, id, D)} hacks it away.`, `The rebound falls kindly for ${Nd(m, id, D)}, who clears.`, `${Nd(m, id, D)} reacts quickest to the loose ball.`, `Bodies everywhere, but ${D.name} get it clear.`]),
  // The goalkeeper goes up for a last-gasp set piece.
  keeperUp: (m, A, g, kind, k) => `${pk(m, 'gkUp', [`${N(m, g)}, the goalkeeper, is coming up for this ${kind === 'corner' ? 'corner' : 'free kick'}!`, `Everyone is up, even the keeper. ${N(m, g)} is in the opposition box!`, `${A.name} throw everything at it: ${N(m, g)} leaves his goal and charges forward.`])} ${pk(m, 'gkUp2', [`${N(m, k)} swings it in.`, `${N(m, k)} delivers.`, `In comes the ball from ${N(m, k)}.`])}`,
  emptyMiss: (m, c) => pk(m, 'emM', [`It's cleared, and the net is empty! ${N(m, c.sid)} goes for goal from distance, and it rolls just wide!`, `${N(m, c.sid)} has an open goal with the keeper stranded, but he gets it all wrong!`]),
  ownGoal: (m, c) => {
    const d = N(m, c.did), by = c.cid ? N(m, c.cid) : null;
    const how = c.how === 'deflect' ? pk(m, 'ogD', [`The shot takes a huge deflection off ${d} and wrong-foots the keeper!`, `${d} sticks out a leg, and it loops off him into his own net!`])
      : c.how === 'corner' ? pk(m, 'ogC', [`A scramble from the corner, and it goes in off ${d}!`, `${d} tries to head it clear, but sends it into his own net!`])
      : pk(m, 'ogX', [`${by ? `${by} fires it across the six-yard box` : 'The ball is fired across goal'}, and ${d} turns it into his own net!`, `${d} slides in to cut out the cross and can only divert it past his own keeper!`]);
    return `Own goal! ${how} ${pk(m, 'ogZ', ['He has his head in his hands.', 'Nothing he could do.', 'A cruel moment for him.', 'What a way to concede.'])} ${goalMood(m, c.A.side)} ${scoreLine(m)}.`;
  },
  doubleUp: (m, t, side) => pk(m, 'dbl', [`${T(t)} are doubling up on their ${side} to stop the attacks coming down that side.`, `The ${T(t)} manager has seen the danger and moves an extra man across to the ${side}.`]),
  shutShop: (m, t) => pk(m, 'shut', [`${T(t)} drop deeper to protect what they have.`, `${T(t)} are happy to slow this down now.`, `${T(t)} pull men back behind the ball.`]),

  // The assistant's lines (the engine adds his name).
  adviceWeak: (m, l, id) => `${id ? `their ${POSITIONS[P(m, id).pos].name.toLowerCase()}, ${P(m, id).l}, is struggling` : 'they are struggling'} on our ${l === 0 ? 'right' : 'left'}. We could attack that side more, with more width.`,
  adviceRisk: (m, side, id) => `they keep getting through on our ${side}${id ? `. ${P(m, id).l} needs tighter marking` : '. We need more cover there'}.`,
  adviceTired: (m, id) => `${P(m, id).l} is running on empty. I would take him off.`,
  advicePress: () => `the legs are going, and our press with them. Either freshen it up or stand off a little.`,
  adviceBooked: (m, id) => `${P(m, id).l} is on a booking. It might be safer to change him.`,
  adviceKnow: () => `the players still look unsure in this system. It will need more work in training.`,
  adviceOpen: () => `we are leaving too many gaps when we lose the ball. They are hurting us on the break.`,
  adviceBehind: () => `their back line is high and slow to turn. Balls in behind would hurt them.`,
  advicePressed: () => `we keep losing it trying to play out. Going longer would get us past their press.`,
  adviceTrap: () => `our offside line is ragged. I would turn the trap off before it costs us.`,
  adviceHold: () => `we are ahead and still pouring forward. It may be time to be more careful.`,
  adviceChase: () => `time is running out. We need more men forward.`,

  blocked: (m, c) => c.again ? pk(m, 'blkR', [`${N(m, c.sid)} hits the rebound, and that's blocked too!`, `The follow-up from ${N(m, c.sid)} is charged down!`]) : c.big
    ? pk(m, 'blkB', [`Huge chance for ${N(m, c.sid)}, but ${N(m, c.did)} throws himself in front of it!`, `${N(m, c.sid)} shoots from close range, blocked by ${N(m, c.did)}!`, `${N(m, c.sid)} looks certain to score, but ${N(m, c.did)} gets a block in!`])
    : pk(m, 'blk', [`${N(m, c.sid)} shoots, but it's blocked.`, `${N(m, c.sid)} tries his luck; ${N(m, c.did)} blocks.`, `${N(m, c.sid)}'s effort hits a defender.`, `${N(m, c.sid)} gets a shot away, but it's charged down.`]),
  // c.wood: off the post or bar.
  miss: (m, c) => {
    const p = P(m, c.sid), s = N(m, c.sid);
    if (c.type === 'rebound') return c.wood ? pk(m, 'woodR', [`${s} follows up and hits the post!`, `${s} smashes the rebound against the bar!`]) : pk(m, 'missR', [`The rebound falls to ${s}, but he puts it over!`, `${s} follows up, but it's wide!`, `${s} snatches at the loose ball and misses the target.`]);
    if (c.type === 'corner' && c.mv && c.mv.gk) return `${s}, the goalkeeper, gets his head to it! Just ${c.wood ? 'against the bar' : 'wide'}!`;
    if (c.wood) return pk(m, 'wood', [`${s} hits the post!`, `Off the crossbar! ${s} was so close.`, `${s} rattles the woodwork!`, `${s} strikes the inside of the post, and it bounces out!`]);
    if (c.type === 'pen') return pk(m, 'penM', [`${s} misses the penalty! It goes wide.`, `${s} blazes the penalty over the bar!`]);
    if (c.big) return pk(m, 'missB', [`What a chance! ${s} is clean through but drags it wide.`, `${s} has to score, but puts it over the bar!`, `${N(m, c.cid)} sets up ${s}, who somehow misses from six yards.`, `${s} is all alone, but he snatches at it and it goes wide.`, `An open goal, and ${s} misses! He can't believe it.`]);
    if (c.type === 'header' || c.type === 'corner') return pk(m, 'missH', [`${s} heads over.`, `${s} gets his head to it, but wide.`, `${s} glances a header just past the post.`, `${s} rises well but can't keep it down.`]);
    if (c.type === 'long') return pk(m, 'missL', [`${s} tries from distance. Well over.`, `Speculative from ${s}, it flies wide.`, `${s} lets fly from 30 yards, but it's off target.`, `${s} goes for it from long range. Not close.`]);
    if (c.type === 'freekick') return pk(m, 'missF', [`${s}'s free kick goes over the wall and over the bar.`, `${s} curls the free kick just wide.`]);
    return pk(m, 'miss', [`${s} shoots wide.`, `${s} fires over.`, `${s} curls it just past the post.`, `${s} tries with his ${foot(p)} foot, but it's wide.`, `${s} drags his shot across goal and wide.`, `${s} skies it.`]);
  },
  save: (m, c) => {
    const g = N(m, c.gid), s = N(m, c.sid);
    if (c.line) return pk(m, 'line', [`${s} beats the keeper, but ${N(m, c.did)} clears it off the line!`, `Off the line! ${N(m, c.did)} saves the day for his side.`]);
    if (c.type === 'rebound') return pk(m, 'saveR', [`${s} follows up, and ${g} saves again! What a double stop!`, `The rebound comes to ${s}, but ${g} is up quickly to deny him!`, `${s} is first to the loose ball, but ${g} smothers it.`]);
    if (c.type === 'corner' && c.mv && c.mv.gk) return `The goalkeeper, ${s}, meets it with his head, but ${g} keeps him out!`;
    const spill = c.out === 'loose' ? ' ' + pk(m, 'spill', ['He can only parry it, and the ball is loose!', 'He punches it away, but only into the box!', "He can't hold it!", 'It bounces off his gloves and back into play!']) : c.out === 'corner' ? ' ' + pk(m, 'spillC', ['Behind for a corner.', 'It goes out for a corner.', 'Pushed wide, and it is a corner.']) : '';
    if (c.type === 'punt') return `${N(m, c.cid)}'s long clearance sends ${s} through on goal, but ${g} saves!${spill}`;
    const line = saveLine(m, c, g, s);
    return line + (spill && !/corner|over the bar|round the post|catches|holds on/.test(line) ? spill : '');
  },
  goal: (m, c) => goalLine(m, c),
};
function saveLine(m, c, g, s) {
    if (c.type === 'pen') return pk(m, 'penS', [`Saved! ${g} dives to keep out ${s}'s penalty!`, `${g} guesses right and saves the penalty from ${s}!`]);
    if (c.big) return pk(m, 'saveB', [`Great save! ${g} denies ${s} from close range.`, `${s} should score, but ${g} gets a hand to it!`, `Brilliant stop from ${g} to deny ${s}.`, `A fingertip save from ${g}! ${s} thought he'd scored.`, `${g} spreads himself and blocks ${s}'s shot!`]);
    if (c.type === 'header' || c.type === 'corner') return pk(m, 'saveH', c.out === 'held' ? [`${s} heads on target, ${g} catches.`, `${s}'s header is straight at ${g}.`, `${g} gathers ${s}'s header.`] : [`${g} claws away ${s}'s header.`, `${s} heads for goal, and ${g} gets a hand to it.`]);
    if (c.type === 'long') return pk(m, 'saveL', c.out === 'held' ? [`${s} shoots from range, straight at ${g}.`, `${s} tries his luck from distance; ${g} holds on.`] : c.out === 'corner' ? [`${g} tips ${s}'s long-range effort over the bar.`, `${s} lets fly, and ${g} pushes it wide.`] : [`${s} hits it hard from distance, and ${g} beats it away.`]);
    if (c.type === 'freekick') return pk(m, 'saveF', [`${s}'s free kick is on target, but ${g} saves.`, `${g} flies across to keep out ${s}'s free kick!`]);
    return pk(m, 'save', c.out === 'held' ? [`${s} shoots, saved by ${g}.`, `${g} gets down well to hold ${s}'s shot.`, `${s} shoots; a comfortable save for ${g}.`, `${g} gathers ${s}'s effort.`] : c.out === 'corner' ? [`${g} pushes ${s}'s shot round the post.`, `${s} forces a save from ${g}.`] : [`${s} shoots, and ${g} parries.`, `${g} gets something on ${s}'s shot.`]);
  }
function goalLine(m, c) {
    const p = P(m, c.sid), who = N(m, c.sid), by = c.cid ? N(m, c.cid) : null, t = c.A.name, f = foot(p);
    let how;
    switch (c.type) {
      case 'pen': how = pk(m, 'gPen', [`${who} sends the keeper the wrong way from the spot.`, `${who} smashes the penalty into the roof of the net.`, `${who} rolls the penalty into the bottom corner.`, `${who} waits for the keeper to move and slots it home.`]); break;
      case 'rebound': how = pk(m, 'gRb', [`${who} is first to the loose ball and stabs it in!`, `${who} smashes in the rebound!`, `The loose ball falls to ${who}, and he can't miss from there!`, `${who} follows up and buries it!`]); break;
      case 'punt': how = pk(m, 'gPu', [`A huge clearance from goalkeeper ${by || 'the back'} goes over everyone, and ${who} runs on to finish! An assist from the keeper!`, `Goalkeeper ${by || ''} launches it the length of the pitch, ${who} gets in behind and scores!`]).replace('  ', ' '); break;
      case 'empty': how = pk(m, 'gEm', [`It's cleared with the keeper still upfield, and ${who} rolls it into an empty net!`, `The keeper is stranded, and ${who} runs clear to score into an open goal!`]); break;
      case 'header': how = by ? pk(m, 'gHd', [`${by} crosses and ${who} heads it in.`, `${by} delivers, and ${who} powers a header into the net.`, `${who} meets ${by}'s cross with a glancing header.`, `${by}'s cross is volleyed in by ${who}!`, `${by} crosses, and ${who} taps in at the far post.`]) : pk(m, 'gHd2', [`${who} rises highest and heads home.`, `${who} stoops to head it in.`]); break;
      case 'corner': how = c.gkGoal ? `Unbelievable! ${who}, the goalkeeper, heads it in${by ? ` from ${by}'s delivery` : ''}! The keeper has scored!` : by ? pk(m, 'gCo', [`From ${by}'s corner, ${who} powers in a header.`, `${by}'s corner is flicked on, and ${who} bundles it in.`, `${who} meets ${by}'s corner and heads it past the keeper.`]) : `${who} heads in from the corner.`; break;
      case 'freekick': how = pk(m, 'gFk', [`${who} curls the free kick into the top corner.`, `${who} whips the free kick over the wall and in!`, `${who} drills the free kick under the wall!`]); break;
      case 'long': how = pk(m, 'gLg', [`${who} hits it from ${20 + Math.floor(rand() * 14)} yards and it flies in!`, `${who} unleashes a thunderbolt with his ${f} foot from distance!`, `${who} spots the keeper off his line and lobs him from long range!`]); break;
      case 'through': how = by ? pk(m, 'gTh', [`${by} slides it through and ${who} finishes.`, `${by} plays ${who} in, and he rounds the keeper to score.`, `${by}'s pass puts ${who} through, and he chips the keeper!`, `${who} runs on to ${by}'s ball and fires it in with his ${f} foot.`]) : pk(m, 'gTh2', [`${who} runs through and slots it home.`, `${who} outpaces the defence and finishes coolly.`]); break;
      case 'dribble': how = pk(m, 'gDr', [`${who} beats his man and finishes low into the corner.`, `${who} cuts inside on to his ${f} foot and curls it in!`, `${who} weaves past two defenders and scores!`, `${who} skips past a challenge and fires it home.`]); break;
      case 'cutback': how = by ? pk(m, 'gCb', [`${by} cuts it back and ${who} sweeps it in.`, `${by} pulls it back from the byline, and ${who} finishes first time.`, `${by} squares it, and ${who} taps in.`]) : `${who} sweeps in the cut-back.`; break;
      case 'knock': how = by ? pk(m, 'gKn', [`${by} wins the long ball and knocks it down, and ${who} finishes.`, `${by} flicks on the long ball and ${who} is through to score.`]) : `${who} scores from the knock-down.`; break;
      case 'shortc': how = by ? `The short corner works: ${by} finds ${who}, who fires in.` : `${who} scores from the short corner.`; break;
      case 'edge': how = by ? `${by}'s corner drops to ${who} on the edge of the box, and he volleys it in!` : `${who} volleys in from the edge of the box!`; break;
      default: how = by ? pk(m, 'gX', [`${by} crosses, ${who} finishes.`, `${by} crosses, and ${who} volleys it in!`]) : `${who} finishes.`;
    }
    const note = playerNote(m, c.A, c.D, c.sid);
    return `Goal for ${t}! ${how}${note ? ' ' + note : ''} ${goalMood(m, c.A.side)} ${scoreLine(m)}.`;
}
Object.assign(commentary, {
  shootoutKick: (m, t, taker, gk, scored, score) => {
    const s = scored ? pk(m, 'soY', [`${N(m, taker)} scores for ${t.name}.`, `${N(m, taker)} sends the keeper the wrong way.`, `${N(m, taker)} smashes it in.`, `${N(m, taker)} keeps his nerve.`])
      : pk(m, 'soN', [`${N(m, taker)} misses! It's wide.`, `Saved! ${N(m, gk)} keeps out ${N(m, taker)}'s penalty.`, `${N(m, taker)} hits the post!`, `${N(m, taker)} blazes it over!`]);
    return `${s} Penalties: ${m.teams[0].name} ${score[0]}, ${m.teams[1].name} ${score[1]}.`;
  },
  shootoutWon: (m, t, s) => `${t.name} win ${Math.max(...s)}–${Math.min(...s)} on penalties!`,

  sub: (m, t, off, on, role) => `Substitution for ${t.name}: ${m.world.players[on].f} ${m.world.players[on].l} comes on for ${N(m, off)}, playing ${POSITIONS[role].name.toLowerCase()}.`,
  subs: (m, t, list) => `${list.length === 2 ? 'Double' : list.length === 3 ? 'Triple' : 'Several'} ${list.length > 3 ? 'changes' : 'change'} for ${t.name}: ${list.map(([off, on, role]) => `${m.world.players[on].f} ${m.world.players[on].l} for ${N(m, off)} at ${POSITIONS[role].name.toLowerCase()}`).join('; ')}.`,
  formation: (m, t, f) => `${t.name} change to ${f}.`,
  shout: (m, t, kind) => ({
    encourage: `The ${t.name} manager urges his players on.`,
    demand: `The ${t.name} manager demands more from his players.`,
    calm: `The ${t.name} manager tells his players to calm down.`,
    push: `The ${t.name} manager waves his team forward.`,
    tight: `The ${t.name} manager tells his team to keep it tight.`,
  }[kind]),
  goingForward: (m, t) => `${t.name} push more players forward.`,
});
// Every line starts with a capital, whatever name or description it opens with.
for (const k of Object.keys(commentary)) { const f = commentary[k]; commentary[k] = (...a) => cap(f(...a) || ''); }

export { chance };
