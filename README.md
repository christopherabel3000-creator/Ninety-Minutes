# Ninety Minutes

A screen-reader-first, single-player football (soccer) management career game. Start at the bottom of any country's pyramid and climb to the top.

See [DESIGN.md](DESIGN.md) for the full design.

## Status: Milestone 9 (balance and polish) in progress

- England levels 1 to 5 (down to the top non-league division), using the real 2026-27 structure and rules: division sizes, automatic promotion, play-off formats, relegation places and tie-breakers.
- 164 fictional clubs in real English towns and cities (116 in the leagues plus a 48-club feeder pool), about 3,700 generated players.
- Fixtures on real-style calendars (Saturdays plus midweek rounds), results, tables, play-offs with extra time and penalties, end-of-season promotion and relegation, and a feeder pool below level 5.
- League matches are postponed when they clash, in England and abroad: a league match on, or next to, one of a club's cup or continental matches moves to a free midweek, a clashing play-off round abroad is put back, and the news tells you when it is your match.
- Start a career at any club up to about level 5 standard, chosen by continent, country and division, on the first day of its offseason.
- Autosave, three save slots, and save file export and import.

- Match day: pick your eleven and substitutes position by position (with each player's rating in that position), formation and tactics.
- Live matches with commentary read out (all of it or key moments only), a full commentary log, synthesised crowd and whistle sounds, touchline shouts, substitutions in real windows, tactical changes, extra time and penalty shootouts.
- Full-time report with match stats and player ratings.

- Squad management: condition and recovery between matches, match sharpness, morale, 17 kinds of injury, FA suspension rules, weekly training with team and individual focus, learning new positions, season stats and top scorers.

- Transfers and contracts: real windows, bids and counter-offers, personal terms, loans, free agents, pre-contracts, renewals, releases, sell-on clauses, under-24 compensation, scouting, budgets and wages, youth intake, and every computer club buying and selling.

- Manager career: board objectives and confidence, sackings, a manager at every club, vacancies, applications and approaches, reputation, salary and savings, coaching badges with real licence requirements, languages, an agent, and post-match press conferences.

- The club: income by stream and full accounts, gate receipts and supporters' mood, league cost rules and transfer embargoes, backroom staff with real effects, facilities and board requests, and a youth academy.

- The world (Milestone 7, first batch): the English Cup, League Cup and National Trophy, played in full with your own ties live; the new six-team Second Division play-offs; and Scotland, Spain, Germany, Italy, France, Portugal, Belgium, the Netherlands, Turkey, Greece, Austria, Switzerland, Denmark, Sweden, Norway, Poland, the Czech Republic, Croatia, Serbia, Romania, Ukraine, Russia, Israel, Cyprus, Hungary, Slovakia, Slovenia, Bulgaria, Ireland, Northern Ireland, Wales, Finland, Iceland, Mexico, Argentina, Brazil, Colombia, Chile, Uruguay, Paraguay, Peru, Ecuador, Bolivia, Venezuela, Costa Rica, Honduras, Guatemala, El Salvador, Panama, Jamaica, Canada, Ghana, Senegal, Ivory Coast, Cameroon, Kenya, Tanzania, Uganda, Zambia, DR Congo, Angola, Ethiopia, Zimbabwe, India, Indonesia, Malaysia, Vietnam, Uzbekistan, Jordan, Iraq, Kuwait, Bahrain, Oman, Singapore, Hong Kong, San Marino, Gibraltar, Trinidad and Tobago, Nicaragua, Japan, South Korea, Saudi Arabia, China, Australia and New Zealand, Qatar, the UAE, Iran, Thailand, Egypt, South Africa, Morocco, Tunisia, Algeria, Nigeria, 18 smaller European leagues and the North American league (with its 2027-28 format and salary-cap rules) running alongside at results level with their real 2026-27 formats, play-offs, play-outs and cups. A Cups page, a country choice on the Tables page and pages for every foreign club.

- Continental and international football (Milestone 8): every confederation's club competitions with real formats and coefficient-based places (your club's matches played in full), the Leagues Cup between the Mexican and North American leagues, the intercontinental cup (with Oceania's professional league champions), the club world cup every four years from 2029, all 211 national teams with a world ranking that works as FIFA's (starting from FIFA's of 25 November 2026), the real cycle of tournaments and qualifiers (World Championship draws as FIFA makes them: hosts at the head of the groups, pots by the world ranking, no group with two nations of one confederation except Europe's one or two; no group rematches in the first knockout round; including the North American Nations League, which decides the Nations Cup places), international windows and call-ups for players in the English game, and national team jobs with the home nations. Continental and International pages.

- Tactics: 15 formations, 27 player roles with fit, six team styles plus build-up and pressing choices, familiarity learned through matches and the Tactics training focus, three saved tactics, and changes only at stoppages.

- International youth football: real qualifying rounds in every confederation, Oceania's Under-16 and Under-19 championships, the Olympic over-age rule (and no Great Britain team), and, as a national manager, your nation's Under-21, Under-23 or Under-20 side and Olympic team to pick and play, and the younger sides too if you take charge of them. A national manager's nation with few players in the game has the clubs where its players would be brought into detail.

- Club depth: personalities for every player, a Dressing room page (captain, leaders, friendship groups, atmosphere, unhappy players, talks, promises and transfer requests), set-piece takers, corner routines and marking, opposition instructions on match day, and a Scouting page with a network of scouts, regional knowledge, assignments and reports.
- Finding your way: the home page groups everything that happened since you last played (needs your attention, your club, competitions, international, around the game), the News page marks new items, and Search finds any player, club or competition by name.
- Every player in the world: about 65,000 players at 2,800 clubs with skills, contracts, wages and career records, clubs with real budgets that buy, sell, rise, fall and get into debt, rich owners, top scorers in every league, and a worldwide player search.
- How to play: a guide to the game under its own headings (getting started, finding your way, playing through the season, match day, squad and training, the dressing room, transfers, the club and your career, the wider world, North America), from the title screen or the main menu.
- Transfer and squad rules: a league squad list for players over 21, the continental registration deadline, release clauses in Spain, add-ons, loans with an option or obligation to buy, solidarity payments and training compensation, B teams in Spain, Germany, Portugal and the Netherlands, and the SuperDraft in North America.
- More club depth: team talks before kick-off and at half-time, squad meetings, press questions about unhappy players, unsettled players and transfer requests at other clubs, opposition instructions at stoppages, and free-kick routines.
- B teams you can use (send players down, promote youngsters), add-ons for promotion and caps, and North American roster rules: the salary budget, designated players, allocation money and trades.
- MLS Next Pro (the league's second teams and a few independents), waivers, tradeable international slots, homegrown and Generation places off the budget, the U22 Initiative, a 30-man roster, and league squad lists for computer clubs.
- The Re-Entry Draft, two contract buyouts a year, cash in trades, Next Pro's own roster rules, and Next Pro's independent clubs in the US Open Cup.

- Names (Milestone 7): rename any league, group, cup, club or continental and international competition, and share or load a names list. A real-names list for your own use, with every country's leagues, cups and clubs, is in `names/real-names.txt`; load it from the Names screen.

- Balance (Milestone 9, part 1): star players keep coming through, better academies find more potential superstars, better training lifts players higher, clubs spend their money instead of hoarding it, and clubs abroad are paid their gate money. See DESIGN.md section 36.
- Tables show what every place leads to (continental competitions, promotion, play-offs, relegation), with labelled lines between them; boards set an exact league place and a round to reach in each cup.
- The match engine, rebuilt: attacks move through the players actually in each part of the pitch, every skill counts, each player learns a system for himself, attacking and pressing have real costs, computer managers react to the score, and there are rebounds, own goals, an offside trap and goalkeepers going up late on. A scouting report before each match and advice from your assistant during it. See DESIGN.md section 42.
- Records and awards: your career records, club records, players' careers season by season, monthly and season awards in every league played in full, world awards each December, and a hall of fame (DESIGN.md section 37).

## Testing

Play it on GitHub Pages. Everything runs in the browser and saves on the device.
