// Commentary lines. Short, varied, and always naming who did what.
import { pick, chance } from './rng.js';
import { POSITIONS } from './players.js';

const N = (m, id) => (id ? m.world.players[id].l : 'a team-mate');
const T = t => t.name;

function scoreLine(m) {
  const [a, b] = m.teams;
  return `${a.name} ${m.score[0]}, ${b.name} ${m.score[1]}`;
}

function goalMood(m, side) {
  const us = m.score[side], them = m.score[1 - side];
  if (us === them) return pick(['All square.', 'Level again.', 'Game on.']);
  if (us === them + 1) return us === 1 ? pick(['They lead.', 'The breakthrough.', 'In front.']) : pick(['Back in front.', 'They lead again.', 'Ahead once more.']);
  if (us > them + 1) return pick(['That looks decisive.', 'Daylight now.', 'Surely that is that.']);
  return pick(['A lifeline.', 'They have one back.', 'Hope for them.']);
}

export const commentary = {
  kickoff: m => `${m.teams[0].name} get us under way against ${m.teams[1].name}.`,
  added: n => `${n} ${n === 1 ? 'minute' : 'minutes'} added on.`,
  halftime: m => `Half-time. ${scoreLine(m)}.`,
  restart: m => m.period === 2 ? `The second half is under way.` : m.period === 3 ? `Extra time begins.` : `The second half of extra time is under way.`,
  endNinety: m => `Ninety minutes are up. ${scoreLine(m)}${m.knockout.agg[0] || m.knockout.agg[1] ? `, ${m.score[0] + m.knockout.agg[0]}–${m.score[1] + m.knockout.agg[1]} on aggregate` : ''}. We go to extra time.`,
  etHalf: m => `Half-time in extra time. ${scoreLine(m)}.`,
  straightToPens: m => `Ninety minutes are up. ${scoreLine(m)}${m.knockout.agg[0] || m.knockout.agg[1] ? `, ${m.score[0] + m.knockout.agg[0]}–${m.score[1] + m.knockout.agg[1]} on aggregate` : ''}. There is no extra time in this competition, so it goes straight to penalties.`,
  toPens: m => `Extra time is over. ${scoreLine(m)}. It goes to penalties.`,
  fulltime: m => {
    const [a, b] = m.teams, [x, y] = m.score;
    const res = x > y ? `${a.name} win` : y > x ? `${b.name} win` : 'It ends level';
    let s = `Full time. ${scoreLine(m)}. ${res}.`;
    if (m.knockout && (m.knockout.agg[0] || m.knockout.agg[1])) s += ` ${x + m.knockout.agg[0]}–${y + m.knockout.agg[1]} on aggregate.`;
    return s;
  },

  flavour: (m, t, a, b) => pick([
    `${N(m, a)} keeps it moving for ${T(t)}.`,
    `${T(t)} pass it patiently across the back.`,
    `${N(m, a)} looks for ${N(m, b)}.`,
    `${N(m, a)} finds ${N(m, b)} in space.`,
    `${T(t)} are seeing plenty of the ball.`,
    `${N(m, a)} switches play out to ${N(m, b)}.`,
    `Neat work from ${N(m, a)} in midfield.`,
    `${T(t)} probe for an opening.`,
  ]),
  breakdown: (m, A, D, stopper) => pick([
    `${N(m, stopper)} steps in to stop the ${A.name} attack.`,
    `${A.name} build, but ${N(m, stopper)} reads it well.`,
    `Good tackle from ${N(m, stopper)}.`,
    `${N(m, stopper)} intercepts and ${D.name} clear.`,
    `The move breaks down; ${N(m, stopper)} wins it back.`,
  ]),
  offside: (m, A, id) => `${N(m, id)} is caught offside.`,
  foul: (m, D, f, A, v, dangerous) => dangerous
    ? pick([`${N(m, f)} brings down ${N(m, v)} just outside the box. Free kick in a dangerous area.`, `Free kick to ${A.name} in a good position after ${N(m, f)} fouls ${N(m, v)}.`])
    : pick([`${N(m, f)} fouls ${N(m, v)}.`, `Free kick to ${A.name}; ${N(m, f)} was late on ${N(m, v)}.`, `${N(m, v)} goes down under the challenge from ${N(m, f)}.`]),
  yellow: (m, D, f, A, v) => pick([`Yellow card for ${N(m, f)} of ${D.name} after a foul on ${N(m, v)}.`, `${N(m, f)} is booked for bringing down ${N(m, v)}.`, `The referee shows ${N(m, f)} a yellow card.`]),
  yellowPen: (m, D, f) => `${N(m, f)} is booked for the foul.`,
  secondYellow: (m, D, f) => `Second yellow card for ${N(m, f)}, and he is sent off. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  red: (m, D, f, A, v) => `Straight red card! ${N(m, f)} is sent off for a terrible challenge on ${N(m, v)}. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  dogso: (m, D, f) => `Red card! ${N(m, f)} is sent off for denying a clear goalscoring chance. ${D.name} are down to ${11 - D.sentOff.size} men.`,
  injury: (m, t, id) => `${N(m, id)} of ${t.name} is down injured and needs treatment.`,
  penaltyAwarded: (m, A, s, D, d) => `Penalty to ${A.name}! ${N(m, d)} brings down ${N(m, s)} in the box.`,

  corner: (m, A, k, rt) => rt === 'near' ? pick([`Corner to ${A.name}. ${N(m, k)} drives it to the near post.`, `${N(m, k)} whips the corner in low to the near post.`])
    : rt === 'far' ? pick([`Corner to ${A.name}. ${N(m, k)} floats it to the far post.`, `${N(m, k)} hangs the corner up at the back post.`])
    : pick([`Corner to ${A.name}. ${N(m, k)} to take.`, `${N(m, k)} swings in the corner.`, `${A.name} win a corner.`]),
  cornerShort: (m, A, k) => pick([`${A.name} take the corner short. ${N(m, k)} works it along the edge of the box.`, `Short corner from ${N(m, k)}.`]),
  cornerEdge: (m, A, k) => pick([`${N(m, k)} pulls the corner back to the edge of the area.`, `Corner to ${A.name}, played to the edge of the box.`]),
  freekickCross: (m, A, k) => `${N(m, k)} whips the free kick into the box.`,
  freekickLineUp: (m, A, k) => `${N(m, k)} lines up the free kick.`,
  freekickShort: (m, A, k) => pick([`${A.name} play the free kick short. ${N(m, k)} looks for an opening.`, `A short free kick from ${N(m, k)}.`]),
  cleared: (m, D, id) => pick([`${N(m, id)} heads it clear.`, `${D.name} clear their lines.`, `Cleared by ${N(m, id)}.`]),

  blocked: (m, c) => c.big
    ? pick([`Huge chance for ${N(m, c.sid)}, but ${N(m, c.did)} throws himself in front of it!`, `${N(m, c.sid)} shoots from close range, blocked by ${N(m, c.did)}!`])
    : pick([`${N(m, c.sid)} shoots, but it's blocked.`, `${N(m, c.sid)} tries his luck; ${N(m, c.did)} blocks.`]),
  miss: (m, c) => {
    if (c.type === 'pen') return `${N(m, c.sid)} misses the penalty! It goes wide.`;
    if (c.big) return pick([`What a chance! ${N(m, c.sid)} is clean through but drags it wide.`, `${N(m, c.sid)} has to score, but puts it over the bar!`, `${N(m, c.cid)} sets up ${N(m, c.sid)}, who somehow misses from six yards.`]);
    if (c.type === 'header' || c.type === 'corner') return pick([`${N(m, c.sid)} heads over.`, `${N(m, c.sid)} gets his head to it, but wide.`]);
    if (c.type === 'long') return pick([`${N(m, c.sid)} tries from distance. Well over.`, `Speculative from ${N(m, c.sid)}, it flies wide.`]);
    if (c.type === 'freekick') return `${N(m, c.sid)}'s free kick goes over the wall and over the bar.`;
    return pick([`${N(m, c.sid)} shoots wide.`, `${N(m, c.sid)} fires over.`, `${N(m, c.sid)} curls it just past the post.`]);
  },
  save: (m, c) => {
    if (c.type === 'pen') return `Saved! ${N(m, c.gid)} dives to keep out ${N(m, c.sid)}'s penalty!`;
    if (c.big) return pick([`Great save! ${N(m, c.gid)} denies ${N(m, c.sid)} from close range.`, `${N(m, c.sid)} should score, but ${N(m, c.gid)} gets a hand to it!`, `Brilliant stop from ${N(m, c.gid)} to deny ${N(m, c.sid)}.`]);
    if (c.type === 'header' || c.type === 'corner') return `${N(m, c.sid)} heads on target, ${N(m, c.gid)} catches.`;
    if (c.type === 'long') return `${N(m, c.sid)} shoots from range, straight at ${N(m, c.gid)}.`;
    if (c.type === 'freekick') return `${N(m, c.sid)}'s free kick is on target, but ${N(m, c.gid)} saves.`;
    return pick([`${N(m, c.sid)} shoots, saved by ${N(m, c.gid)}.`, `${N(m, c.gid)} gets down well to save from ${N(m, c.sid)}.`, `Comfortable save for ${N(m, c.gid)}.`]);
  },
  goal: (m, c) => {
    const who = N(m, c.sid), by = c.cid ? N(m, c.cid) : null, t = c.A.name;
    let how;
    switch (c.type) {
      case 'pen': how = `${who} sends the keeper the wrong way from the spot.`; break;
      case 'header': how = by ? `${by} crosses and ${who} heads it in.` : `${who} rises highest and heads home.`; break;
      case 'corner': how = by ? `From ${by}'s corner, ${who} powers in a header.` : `${who} heads in from the corner.`; break;
      case 'freekick': how = `${who} curls the free kick into the top corner.`; break;
      case 'long': how = `${who} hits it from 25 yards and it flies in!`; break;
      case 'through': how = by ? `${by} slides it through and ${who} finishes.` : `${who} runs through and slots it home.`; break;
      case 'dribble': how = `${who} beats his man and finishes low into the corner.`; break;
      case 'cutback': how = by ? `${by} cuts it back and ${who} sweeps it in.` : `${who} sweeps in the cut-back.`; break;
      case 'knock': how = by ? `${by} wins the long ball and knocks it down, and ${who} finishes.` : `${who} scores from the knock-down.`; break;
      case 'shortc': how = by ? `The short corner works: ${by} finds ${who}, who fires in.` : `${who} scores from the short corner.`; break;
      case 'edge': how = by ? `${by}'s corner drops to ${who} on the edge of the box, and he volleys it in!` : `${who} volleys in from the edge of the box!`; break;
      default: how = by ? `${by} crosses, ${who} finishes.` : `${who} finishes.`;
    }
    return `Goal for ${t}! ${how} ${goalMood(m, c.A.side)} ${scoreLine(m)}.`;
  },

  shootoutKick: (m, t, taker, gk, scored, score) => {
    const s = scored ? pick([`${N(m, taker)} scores for ${t.name}.`, `${N(m, taker)} sends the keeper the wrong way.`, `${N(m, taker)} smashes it in.`])
      : pick([`${N(m, taker)} misses! It's wide.`, `Saved! ${N(m, gk)} keeps out ${N(m, taker)}'s penalty.`, `${N(m, taker)} hits the post!`]);
    return `${s} Penalties: ${m.teams[0].name} ${score[0]}, ${m.teams[1].name} ${score[1]}.`;
  },
  shootoutWon: (m, t, s) => `${t.name} win ${Math.max(...s)}–${Math.min(...s)} on penalties!`,

  sub: (m, t, off, on, role) => `Substitution for ${t.name}: ${m.world.players[on].f} ${N(m, on)} comes on for ${N(m, off)}, playing ${POSITIONS[role].name.toLowerCase()}.`,
  formation: (m, t, f) => `${t.name} change to ${f}.`,
  shout: (m, t, kind) => ({
    encourage: `The ${t.name} manager urges his players on.`,
    demand: `The ${t.name} manager demands more from his players.`,
    calm: `The ${t.name} manager tells his players to calm down.`,
    push: `The ${t.name} manager waves his team forward.`,
    tight: `The ${t.name} manager tells his team to keep it tight.`,
  }[kind]),
  goingForward: (m, t) => `${t.name} push more players forward.`,
};

export { chance };
