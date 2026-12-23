// How to play: a guide to the game, readable from the title screen or the main menu.
// Plain headings and short paragraphs, so it can be read with heading navigation.

const SECTIONS = [
  ['start', 'Getting started', `
  <p>Choose New game on the title screen. Type your name, choose your age (20 to 80; it does not affect your abilities or the jobs you can get), load a file of real team names if you have one, and choose a club: pick a continent, a country, then a division and a club. After choosing a country, press Show clubs to see its divisions. Your first club can be no stronger than a typical side in England's National Conference, the fifth level: in England that means a National Conference club; elsewhere, any club whose team rating is that low, at whatever level it plays. Countries with no club that weak (the North American league, for one) are not on the list, and each country in the list says how many clubs you could start at. Your career starts at the beginning of that country's offseason: June for leagues that play from autumn to spring, and late in the year for most leagues that play from spring to autumn. Look at this club shows its squad and tactics, and gives the club's level, team rating, what the board expects and what it pays.</p>
  <p>The game saves itself as you play. Save and load in the main menu has three save slots, and can export your game to a file or import one, so you can keep a copy or move it to another device.</p>`],
  ['moving', 'Finding your way around', `
  <p>Every page starts with a level 2 heading, and each part of a page has its own heading, so heading navigation (H in JAWS and NVDA, the headings rotor in VoiceOver) is the quickest way through. Tables have captions and column headers.</p>
  <p>The main menu is a list of buttons at the top of every page once you have a job. After you choose one, focus moves to the new page's heading. Messages such as "Offer accepted" are read out by a live region, so you hear them without moving.</p>
  <p>Search, in the main menu, finds any player, club or competition by name. Type at least two letters and press Enter; focus moves to the results heading, which says how many of each were found.</p>
  <p>Players worldwide, in the main menu, searches every player in the world by position, country, nationality, age, rating, wage, contract and any one skill. Any club's page shows its squad, wage bill and contract end dates, and each country's tables list the top scorers.</p>
  <p>Names, in the main menu, lets you rename leagues and competitions if you prefer other names, or load a whole list from a file. You can also load a names file when you start a career, before you pick a club.</p>`],
  ['time', 'Playing through the season', `
  <p>Time moves only when you press a button on the Home page:</p>
  <ul>
    <li>Play to our next match: everything up to the day of your next match.</li>
    <li>Play one day, or Play the next day of fixtures, for a closer look.</li>
    <li>In the summer, buttons take you on to the transfer window and to the start of the next season.</li>
  </ul>
  <p>On a match day the Home page shows Go to match day instead. The game stops to tell you about anything that needs you: a job offer, a player asking for a word, a bid for one of your players.</p>
  <p>A league match that falls on, or next to, one of your cup or continental matches is postponed to a free midweek, at home and abroad, and the news tells you the new date. Abroad, a play-off round that clashes is put back a few days.</p>
  <p>After you play on, the Home page shows Since you last played: what happened, grouped under headings (Needs your attention, Your club, Competitions, International, Around the game), each with a count. The News page has everything, with new items starting with the word New.</p>`],
  ['matchday', 'Match day', `
  <p>Go to match day opens the team sheet. Pick my best team fills it for you; you can then change any position. Each select lists the squad with each player's rating in that position. Players who cannot play (injured, suspended, away with their country, or not registered for this competition) are listed under Unavailable with the reason.</p>
  <p>Below the team are your tactics:</p>
  <ul>
    <li>Formation, and a role for each player (for example ball-playing defender, or target man). A role suits some players more than others; the role column says how well.</li>
    <li>Team style (balanced, possession, counter-attack, direct, high press, or park the bus), how you build up, and what happens when you lose the ball. Every player learns a formation and style for himself, from matches and from the Tactics training focus, so a new system takes about two months to learn well and new signings start behind. Similar systems share knowledge. The familiarity line tells you how well your eleven know the system and who is still learning it; the Training page lists every player. Up to three set-ups can be saved and loaded.</li>
    <li>What each style needs. Possession: passing, vision and composure in midfield and at the back. High press: stamina and work rate, or it fades after an hour. Counter-attack: a strong defence and pace, against sides that push up. Direct: a target man or quick forwards. Park the bus: disciplined defenders.</li>
    <li>Styles beat each other. Possession beats park the bus and direct. Counter-attack beats possession and high press. Direct beats high press and counter-attack. High press beats possession and balanced. Park the bus beats counter-attack and direct. Balanced beats park the bus.</li>
    <li>Width: wide play stretches deep or narrow defences; narrow play finds the gaps in a wide side and gets in behind a high line. A formation with nobody out wide should not also be told to play narrow.</li>
    <li>Tempo: fast catches a high line or an attacking side out of shape; patient draws out a press, but lets a deep side settle.</li>
    <li>Build-up: going long beats a high press or a high line, but not a deep defence. Playing out from the back needs time on the ball.</li>
    <li>A plan works best when it hangs together: for example, possession with short passing, or a high press with a high line. Pressing high in front of a deep defence leaves a gap.</li>
    <li>Mentality. Attacking makes more chances but leaves fewer men back when you lose the ball. It pays against weaker sides, is a gamble between equals, and usually backfires against better ones. Mentality, tempo and width need no learning.</li>
    <li>Offside trap: catches more forwards offside once the team has learned it, but a runner is clean through when it fails. It is learned only while it is switched on.</li>
    <li>Goalkeeper late on: one or two goals down in second-half stoppage time, he goes up for corners and dangerous free kicks, unless you tell him to stay back.</li>
    <li>Set pieces: who takes them, corner routines and marking, and free kicks.</li>
    <li>Opposition instructions for up to three of their players, such as tight marking or show onto his weaker foot.</li>
    <li>A team talk before kick-off. How it lands depends on the occasion and the mood in the squad.</li>
  </ul>
  <p>The scouting report above the team sheet says how the opponents play, their strengths, their weak spots, and ideas for us.</p>
  <p>During the match your assistant may offer a line of advice. A better assistant sees more and is right more often. You can switch his advice off under Match settings.</p>
  <p>Kick off starts the live match. Choose how fast the commentary runs and whether to hear all of it or key moments only; the full commentary is listed under a heading, latest first. Hear the score reads the score and time. Shout sends a touchline instruction.</p>
  <p>Changes are made only when the ball is out of play: press Make changes at the next stoppage, and the match pauses at the next goal, throw-in, free kick, corner or substitution. Then you can make substitutions, change the formation, style, roles and opposition instructions, and at half-time give a team talk. Instant result and Skip to the result jump ahead. The full-time report has the stats and player ratings, and a press conference may follow.</p>`],
  ['squad', 'Your squad and training', `
  <p>Squad lists your players with their position, age, rating, condition, morale, availability and season stats. Each player's page has his attributes, his history, his contract, his personality and how happy he is.</p>
  <p>Training sets the team focus for the week (balanced, fitness, attacking, defending, passing and movement, match preparation, recovery, or tactics) a skill focus for each position group (goalkeepers, centre-backs, full-backs, central midfielders, wide players and strikers). A single player can still learn a new position from his own page. With the Tactics focus, the team works on the system you choose on the Training page: your current set-up, a saved tactic, or any new formation and style you want to install before using it on match day. The Tactics page (in the menu) lets you try formations, styles, lineups and set pieces at any time, for example to see which positions you need to strengthen before the transfer window; whatever you leave there is your set-up for the next match. Training happens every week whichever way you move through time, with the settings in place that week; use Play one week (on Home) to change the focus from week to week, for example three weeks of tactics and then three of attacking in pre-season. Tired players play worse and get injured more, so rotate in busy weeks.</p>`],
  ['dressing', 'The dressing room', `
  <p>Every player has a personality, shown in plain words: how professional, ambitious, loyal, hot-headed and level-headed under pressure he is, and whether he is a leader. The Dressing room page shows the atmosphere, your captain and vice-captain (you can change them), the leaders, friendship groups, and anyone unhappy.</p>
  <p>Players expect a share of games that matches their contract status. If they do not get it, or want a move or a new contract, they become unhappy and may ask to talk. In a talk you can make a promise (more games, a new contract, a move if a good offer comes); break it and you lose his trust. Once every four weeks you can hold a squad meeting. The press may ask about unhappy players, and what you say matters.</p>`],
  ['transfers', 'Transfers and contracts', `
  <p>The Transfers page shows the window (when it opens and closes), your budgets, bids for your players, your contracts, and a search for players to sign. A player's page has the buttons to bid, ask for a loan, or offer a free agent a contract. Clubs answer bids, and then you agree personal terms: wage, length and his role in the squad.</p>
  <p>A bid can include a sell-on clause and an add-on (paid after a number of appearances, on promotion, or when he wins caps). A loan can include an option or obligation to buy. Spanish clubs' players have release clauses: bid that much and the club cannot refuse.</p>
  <p>Scouting: your scouts cover regions of the world. The better you know a region, the more exact the ratings you see for its players. The Scouting page lets you hire scouts and send them where you want to look.</p>
  <p>Wages at other clubs are estimates until your scouts have watched the player. To sign someone from a club abroad, open his page and choose Scout him: his club comes into full detail and you can make an offer straight away.</p>
  <p>Every club in the world has a wage budget set by its board, so its players' contracts have to fit. Better players cost far more: roughly £3,000 a week at a rating of 60, £19,000 at 70 and £105,000 at 80. A player keeps his old wage until he signs a new deal, so look for improving players on old contracts, and contracts about to end. Clubs in debt sell cheaply.</p>
  <p>Squad registration: players aged 21 and over must be on the league squad list to play league matches, and the list can only be changed while a window is open. It is on the Transfers page. Continental competitions have their own deadline.</p>`],
  ['club', 'The club and your career', `
  <p>Club has the finances and accounts, the stadium and facilities, your backroom staff, the youth academy and, at clubs that have one, the B team. You can ask the board for improvements.</p>
  <p>Facilities matter. A better training ground and better coaches let players develop further, past their natural potential at the best clubs. A better academy and head of youth development bring better youngsters, and a far better chance of finding a potential superstar. At the end of each season the board keep a reserve of about 40% of a year's income; money above that goes to the next season's transfer and wage budgets, building work and the owners. The Finances page shows the details.</p>
  <p>Records and awards has your career records (totals, trophies, best runs, biggest wins, best finishes and firsts), records at every club you have managed, the awards in every league played in full (Player and Manager of the Month, and at the end of each season Player, Young Player and Manager of the Season, the top scorer, the best goalkeeper and the Team of the Season), the world awards each December (with shortlists in November; ability counts for a lot, so only the world's best players are in the running), and a hall of fame. A player's page shows his career season by season and his awards. Award winners get a lift in morale and are worth a little more.</p>
  <p>On one of your players' pages, under Name and nickname, you can change his name and give him a nickname that the commentators will use now and then. Without one, they sometimes describe him instead (the captain, the 19-year-old), unless you tick the box to always use his name.</p>
  <p>Career shows exactly what the board want and how happy they are, your reputation, your coaching badges and languages, and any job offers. Do well and bigger clubs, abroad too, will approach you; do badly and you can be sacked. The Career page lists vacancies at home and abroad, with an Apply button where you qualify.</p>
  <p>Your manager also has 21 abilities, rated 1 to 100: coaching (attacking, defensive, goalkeeper, fitness, set pieces), development (youth, tactical teaching), matchday (reading the game, motivation), people (man management, discipline, media handling), recruitment (judging ability and potential, negotiation), and one for each team style. They grow as you use them, faster where your staff are better than you; you can also spend XP from results on them, or take a six-week course. Your licences set the limit for coaching, development and style abilities. Where a member of staff covers the same area, his rating and your ability count half each. Your reputation is half your abilities and half your results, and clubs with a style of their own prefer a manager who is good at it.</p>
  <p>Season review sums up each finished season.</p>`],
  ['world', 'The wider world', `
  <p>Tables shows any league in any country (choose the country first). Fixtures shows your matches. Cups shows every domestic cup. Continental shows the club competitions of every confederation, and International the national teams, the world ranking and tournaments. The world ranking works as FIFA's: it starts from FIFA's ranking of 25 November 2026, and after every full international each side gains or loses points by how much the match counts (a friendly least, the World Cup finals most) times its result against what the points gap expected.</p>
  <p>National team jobs come up as your reputation grows. A national manager picks squads for each international window and also runs the country's youth sides, which play their own qualifiers and tournaments.</p>`],
  ['northamerica', 'Managing in North America', `
  <p>The North American league has its own rules, all on the Transfers page when you manage there:</p>
  <ul>
    <li>A salary budget for the 20 best-paid players, up to three designated players, allocation money to bring charges down, and a roster of 30.</li>
    <li>Clubs in the league trade rather than buy from each other: players, allocation money, international slots, and sometimes cash.</li>
    <li>The SuperDraft of college players in January, waivers for released players, and the Re-Entry Draft for out-of-contract players in July.</li>
    <li>Your second team plays in MLS Next Pro; send young players there from the Club page.</li>
  </ul>`],
];

export function guideView() {
  return `<h2>How to play</h2>
  <p>A guide to how the game works. Each part is under its own heading.</p>
  <h3>Contents</h3>
  <ul>${SECTIONS.map(([id, title]) => `<li><button type="button" class="link" data-gto="${id}">${title}</button></li>`).join('')}</ul>
  ${SECTIONS.map(([id, title, body]) => `<h3 id="g-${id}" tabindex="-1">${title}</h3>${body}`).join('\n')}`;
}

// Contents links move focus to the section.
export function handleGuideClick(b) {
  if (!b.dataset.gto) return false;
  const h = document.getElementById(`g-${b.dataset.gto}`);
  if (h) h.focus();
  return true;
}
