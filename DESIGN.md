# Ninety Minutes — Design Document

A single-player, screen-reader-first football (soccer) management career game. You start as an unknown manager at the lowest modelled level of any country in the world and try to climb to the top: bigger clubs, continental trophies, national teams.

Goal: the most realistic management game possible in league structures, competition formats and rules.

---

## 1. Core pillars

1. **Realism first.** Every country uses its real league pyramid, real promotion and relegation rules, real cups, real squad and eligibility rules, real transfer windows and real season calendar. Where real data is uncertain, we research it rather than guessing.
2. **A living world.** All ~210 countries exist and play every season. The world keeps moving even where you aren't looking.
3. **Screen reader first.** Every screen is built for VoiceOver (iPhone) and JAWS (computer) from day one: real headings, tables and buttons, short summaries before detail, no repeated spoken instructions.
4. **A career, not a season.** Your manager has a contract, salary, savings, qualifications, languages, reputation and an agent. You get hired, sacked and poached.

## 2. Platform

- Plain HTML/CSS/JavaScript, single-player and fully offline.
- Saves stored on the device (IndexedDB), with save slots plus export and import of save files.
- GitHub Pages for playtesting; iPhone app wrapper for the App Store, same process as Friday to Sunday.
- No online play (needed to keep a world this big).

## 3. The world

### 3.1 Countries
- Every football nation (~210), grouped into their real confederations (Europe, South America, North and Central America and the Caribbean, Africa, Asia, Oceania).
- Real country names and real city names are used.
- Fictional: all clubs, players, staff, competitions and governing bodies. Players can rename clubs and competitions.

### 3.2 League depth
- **Rule for every country:** model leagues down to the last professional level, or the first level below it if players there are still on contracts and transfers still happen. Stop there.
- Everything below the lowest modelled level is a feeder pool: those clubs are not simulated match by match, but each summer the strongest are promoted to replace the relegated clubs, following the country's real promotion numbers.
- England: levels 1–5 (down to the top non-league division).
- Smaller footballing nations may only have one or two professional tiers; they get exactly what the rule gives them.

### 3.3 Real structures (examples of what gets modelled)
- Number of divisions and teams per division, regional splits in lower tiers.
- Automatic promotion and relegation, promotion playoffs, relegation playoffs between tiers.
- Split seasons (Scotland-style split), championship and relegation playoff rounds (Belgium-style).
- Apertura/Clausura seasons (much of Latin America).
- Calendar-year seasons (Scandinavia, Brazil, Japan and others) versus August–May seasons.
- B teams playing in lower tiers where real (Spain, Germany and others), with their real restrictions (cannot be promoted into the same tier as the first team).
- Closed top leagues where real (USA, Canada, Australia): no promotion or relegation, salary caps, designated-player-style exceptions, drafts where they exist. Lower open tiers below them where they really exist. You reach a closed league only by being hired.
- Domestic cups with their real formats (rounds, replays where still used, two-legged semi-finals where used, seeding).
- League cups and super cups where they exist.

Per-country data is researched country by country and stored in data files, one per country.

### 3.4 Simulation levels
To keep a 210-country world fast (as built; section 20 has the detail):
- **Full detail:** England always, plus the country you manage in and the one before it. Every club has a squad, staff, finances and a board; every match is played from the squads.
- **Partial detail:** while you manage a top-division club, every top division in your confederation; while you manage a national team, every top division in the world. Clubs have full squads and finances, but their leagues are played from squad strength, and they train, develop youth and trade every other week.
- **Results only:** everything else. Real squads with contracts and budgets (section 43), quick results worked out from each club's best eleven, and who played, scored and assisted.
- Taking a job in a results-only country brings it up to full detail straight away.

## 4. Competitions

### 4.1 Continental club competitions
- Real current formats for each confederation (including today's league-phase format in Europe), qualifying rounds, seeding and draws.
- Places are awarded by **country coefficients** calculated from real-style rolling five-season results, so a country's number of spots rises and falls with how its clubs do.
- Cup winners' and league placings' routes into each competition follow the real access lists.

### 4.2 International football
- National teams for every country, with qualifiers and tournaments on the real cycle: world championship, continental championships, nations-league-style competitions, youth tournaments.
- International breaks on the real calendar; players get called up from your squad and can come back injured or tired.
- Player nationality, dual nationality and switching rules.
- National team manager jobs open to you as your reputation grows.
- All of this is built (sections 19-21); youth tournaments run on every continent, and the Olympic tournament from 2028.

## 5. Rules

### 5.1 Match rules
- Five substitutions in three windows (plus half-time), concussion substitutes, matchday squad sizes by competition.
- Yellow card accumulation and suspensions, with real thresholds per competition, red card bans, appeals.
- Extra time and penalties where they apply; away goals only where still used.
- Offside, fouls, penalties and VAR reviews exist in the match engine. VAR used only in competitions that really use it.

### 5.2 Squad and eligibility rules
- Foreign player limits by country, homegrown and club-trained quotas, under-21 rules.
- Work permits where real (points-based where real).
- Squad registration lists and deadlines for league and continental competitions.
- Loan limits, minimum and maximum squad sizes.

### 5.3 Transfer and contract rules
- Real transfer windows per country, plus free-agent signings outside windows where allowed.
- Pre-contracts with players in the final months of their deals.
- Training compensation for young players and solidarity payments.
- Release clauses where common (for example Spain), sell-on clauses, loan buy options and obligations, add-ons.

### 5.4 Financial rules
- TV money by league, prize money, parachute payments where real.
- Spending rules (wage-to-turnover limits, squad cost ratios) where real, with real-style penalties.
- Club licensing where real (stadium standards for promotion, for example).

## 6. Your club

### 6.1 Squad
- Players rated 1–100 in detailed attributes (technical, mental, physical, goalkeeping), plus hidden potential.
- Ratings of other clubs' players are only estimates until scouted.
- Personalities, morale, form, fitness and match sharpness.
- Realistic injuries with recovery times and recurrence risk.
- Dressing-room relationships, leaders and unhappy players.
- Ageing and development curves that depend on minutes, training and coaching.

### 6.2 Tactics
- Formations and player roles (false 9, inverted full-back, box-to-box, ball-playing defender, and more).
- Team instructions: pressing intensity, defensive line height, width, tempo, passing style.
- Set-piece routines.
- In-match changes, touchline shouts and substitutions.
- Opposition instructions for specific players.

### 6.3 Training
- Weekly training focus and individual player plans.
- Match preparation versus development balance.
- Rest and rotation in congested periods.

### 6.4 Transfers and scouting
- Scouts with ratings and regional knowledge; scouting assignments by region, position and age.
- Negotiating fees with clubs and wages, bonuses and agent fees with players.
- Loans in and out, free agents, contract renewals.

### 6.5 Youth
- Youth academy with ratings, yearly youth intake, under-age teams.
- Academy facilities matter for intake quality.

### 6.6 Staff
- Assistant manager, coaches, scouts, physios, fitness and goalkeeping coaches, each with ratings and specialties.
- Staff budgets set by the board.

### 6.7 Club and board
- Board expectations each season, budgets for transfers and wages.
- Club finances, gate income, sponsorship, stadium capacity and upgrades.
- Fan mood and attendance.
- Getting sacked when results fall short.

## 7. The manager

### 7.1 Career
- Start with no reputation at the lowest modelled tier of any country.
- Reputation grows with results; job offers, interviews and applications for open jobs.
- Getting sacked, resigning, being poached mid-contract (with compensation).
- Club and national team jobs.

### 7.2 Money
- Manager salary from negotiated contracts, bonuses for promotions, trophies and targets.
- Personal savings that carry across jobs.

### 7.3 Spending
- **Coaching qualifications:** realistic badge ladder (entry, B, A, Pro-style licence), each costing money and time. Higher levels require higher qualifications, following real-style rules (including grace periods while studying).
- **Language lessons:** learning a country's language makes managing there easier (player communication, morale, press).
- **Personal agent:** finds better offers and negotiates bigger contracts in exchange for a cut.

### 7.4 Media
- Press conferences before and after matches, with answers that affect morale, board and fans.

## 8. Match engine

- Possession-by-possession simulation with commentary.
- Match stats: possession, shots, shots on target, expected goals, passes, fouls, cards, player ratings.
- Viewing choices: full commentary, key moments only, or instant result.
- In-match control: tactics, shouts and substitutions at any stoppage.

## 9. Accessibility

- Every screen starts with a one-line summary, then detail.
- Real tables with headers for squads, league tables and stats, so VoiceOver and JAWS table navigation work.
- Headings on every section for quick rotor and heading navigation.
- Inbox-style news with "what changed since last time" digests.
- Quick search for any player, club or competition.
- No repeated spoken instructions; help is available on request only.
- Works with braille displays (no information only in sound or colour).

## 10. Milestones

1. **Foundation (built):** world data format, one fully researched country (England-style pyramid as the test), clubs and players generated, league tables, fixtures, promotion and relegation, save and load. Results-only simulation.
2. **Match engine (built):** commentary engine, match stats, tactics, substitutions, match viewing choices.
3. **Squad management (built):** ratings, morale, fitness, injuries, training, suspensions.
4. **Transfers and contracts (built):** windows, scouting, negotiations, loans, free agents, eligibility rules.
5. **Manager career (built):** contracts, salary, job market, sacking, qualifications, languages, agent, press.
6. **Club side (built):** finances, board, staff, youth academy, facilities.
7. **The world (built):** every country's real structure researched and added in ten batches (every league with continental places), cups, simulation levels.
8. **Continental and international (built):** coefficients, continental competitions, national teams, international breaks, national team jobs.
8a. **Managing abroad and national teams in depth (built, stages 1-5):** careers in any country, jobs abroad, transfers between countries, foreign-player and homegrown rules, national teams abroad, federations, full-time national jobs, dual nationality, youth tournaments (sections 20-21).
8d. **Tactics depth (built):** player roles, more formations, team styles, familiarity and Tactics training, saved tactics, changes only at stoppages (section 25).
8c. **International youth and national pools (built):** youth qualifying in every confederation, Oceania's youth championships, the Olympic rules, a national manager's youth side, and thin national pools filled (section 24).
8b. **Club depth (built):** personalities and the dressing room, set pieces and opposition instructions, a scouting network with regional knowledge (section 23).
9. **Balance and polish (in progress):** long-run world testing, realism checks, performance. Star players, club money and clubs abroad were put right first (section 36). See section 22.
10. **App Store preparation:** iPhone wrapper, store materials, review.

Milestone 1 is the first playable test: run seasons in one country, watch teams go up and down.

## 11. England reference (Milestone 1)

Real 2026-27 structure used (from the FA National League System Regulations and EFL/Premier League rules); all names are fictional.

| Level | Our name | Divisions x clubs | Up | Play-offs | Down |
|---|---|---|---|---|---|
| 1 | Premier Division | 1 x 20 | — | — | 3 |
| 2 | Second Division | 1 x 24 | 2 | 3rd–8th (from 2026-27): 5th v 8th and 6th v 7th one-off eliminators, then two-legged semis against 3rd and 4th, neutral final | 3 |
| 3 | Third Division | 1 x 24 | 2 | 3rd–6th, as above | 4 |
| 4 | Fourth Division | 1 x 24 | 3 | 4th–7th, as above | 2 |
| 5 (step 1) | National Conference | 1 x 24 | 1 | 2nd–7th, one leg at higher-placed club | 4, to the feeder pool |

Feeder pool: 48 clubs standing in for real level 6 (two regional divisions). Each summer 4 are promoted, matching the real number promoted from level 6.

Tie-breakers: levels 1–4 use points, goal difference, goals scored, then head-to-head; level 5 uses points, goal difference, goals scored, then wins.

Placeholders until later milestones: squad turnover each summer stands in for the transfer market; ground grading for promotion is not yet checked.

## 12. Match engine reference (Milestone 2)

The engine was rebuilt in December 2026: section 42 describes how it works now and replaces the Engine and Calibration lines below.

- **Skills (1–100):** pace, stamina, strength, passing, vision, crossing, dribbling, finishing, heading, tackling, marking, positioning, composure, work rate; goalkeepers also have reflexes, handling, command of area and kicking.
- **Positions:** goalkeeper, centre-back, right and left back, right and left wing-back, defensive, central and attacking midfielder, right and left midfielder, right and left winger, striker. Each position weighs the skills differently, so the same player has a different rating in each.
- **Familiarity:** natural position and an optional second position at full strength; the same job on the other side is a small drop (none for two-footed players); related positions a bigger drop; unrelated positions a large one.
- **Matchday squads (real 2026-27 rules):** Premier and Second Division name 9 substitutes; Third, Fourth and National Conference name 7. Five substitutions in three windows, plus half-time; one extra substitution and window in extra time.
- **Engine:** minute by minute. Midfield control decides possession; attacking quality against defending quality decides chances; the shooter's finishing or heading against the defender and goalkeeper decides the outcome. Stamina, work rate and pressing drain energy, and tired players play worse, so substitutions matter. Fouls, cards, sendings-off, injuries, corners, free kicks, penalties, offsides, extra time and penalty shootouts are all simulated.
- **Tactics:** ten formations; mentality, pressing, defensive line, tempo and width; touchline shouts that last ten minutes.
- **Calibration:** about 2.7 goals a game, 46% home wins, 26% draws, about 12 shots and 10 fouls per team.

## 13. Squad reference (Milestone 3)

- **Condition:** players finish matches tired (stamina, work rate and pressing decide how tired) and recover over the following days; about three days gets a tired player back to around 95%. Matches start from current condition, so midweek fixtures need rotation.
- **Match sharpness:** rises with minutes played and fades without them, down to a level that training keeps up (higher with heavier training). It affects performance slightly.
- **Morale:** moved by results, personal match ratings, goals, and being left out when expecting to play; drifts back to normal over time. It affects performance slightly.
- **Injuries:** in matches (more likely when tired and for injury-prone players) and in training (more likely with heavy training). Seventeen injury types from knocks (a few days) to anterior cruciate ligament tears (seven to ten months). About 19 injuries per club per season, one or two players out at any time. Players come back short of fitness and sharpness.
- **Suspensions (FA 2026-27):** straight red for serious foul play, 3 matches; denying a goalscoring chance, 1; two yellows, 1 (those two cautions do not count toward accumulation). Yellow accumulation: Premier Division 5 by match 19 (1 match), 10 by match 32 (2), 15 (3); other levels 5 by 19, 10 by 37, 15. Play-off cautions do not count. Bans are served in league and play-off matches and carry over between seasons.
- **Training (weekly):** team focus (balanced, fitness, attacking, defending, passing and movement, match preparation, recovery), intensity (light, normal, heavy), a skill focus for each position group (goalkeepers, centre-backs, full-backs and wing-backs, central midfielders, wide midfielders and wingers, strikers; changed from per-player focuses on 1 December 2026), and learning a new position over a few months. Development now happens week by week instead of in one summer jump.
- **Season stats:** games, substitute appearances, minutes, goals, assists, expected goals, expected assists, average rating, cards; career games and goals; top scorers and top assists for every division.
- **Expected goals (xG) and expected assists (xA):** measure the quality of each chance the way a real xG model does, without the shooter's own skill. Over a season good finishers beat their xG (about 10% in testing) and poor ones fall short, with luck on top. xA is the xG of the shots a player sets up, whether or not they are scored.

## 14. Transfers reference (Milestone 4)

- **Windows (real 2026-27 pattern):** summer 15 June – 1 September, January 1 – 1 February. Free agents can be signed at any time.
- **Contracts:** weekly wage, end date (30 June), and role (key player, first team, rotation, backup, youth prospect). Contracts end on 1 July; players who expected to start but are left out lose morale.
- **Under-24 compensation (FA rules):** an out-of-contract player under 24 whose club offered a new deal costs his new English club compensation, set by a tribunal.
- **Squad limits:** registered players aged 21 and over: 25 at the top two levels, 22 at levels 3 and 4, 26 in the National Conference; under-21s need not be registered.
- **Loans:** Premier Division clubs can hold 2 loans at a time and 4 a season, no more than one from the same club; other levels can hold 5 (the most that can be named in a matchday squad). Wage share agreed per loan; until January or the end of the season.
- **Bids:** clubs set asking prices from a player's value, role, contract length and whether he is listed; January sales of key players cost more. Offers 75% or more of the asking price get a counter; less is rejected. Optional sell-on clauses (10–20%) are paid when the player is sold on.
- **Personal terms:** players want their going rate (more to drop a level, and they refuse to drop two levels before 29), a role that matches where they would rank in the squad, and longer deals when older. Free agents lower their demands the longer they are out of work.
- **Pre-contracts:** players in the last year of a deal can agree to join on 1 July once the season has ended.
- **Scouting:** other clubs' players show an estimated rating range (narrower for clubs at your level) until scouted; a scouting report takes a week.
- **Money:** income by level and club size in real-world magnitudes; wage budgets near each league's cost rules; running costs; parachute payments for three seasons after relegation from the top division. The board blocks deals that push wages too far over budget.
- **Computer-run clubs:** buy to fill gaps and upgrade their weakest area within budget, renew players they want to keep from January, loan out spare young players, sign free agents when short, and release players when the squad is too big. They also bid for your players, especially ones you list.
- **Youth intake:** every club gets one to four academy players on 1 July, some of them real prospects.
- **Long-run checks:** 14 simulated seasons with stable squad sizes, finances and playing standards at every level.

## 15. Manager career reference (Milestone 5)

- **Starting out:** you choose your age (20 to 80, 36 unless changed; it has no effect on abilities or jobs), can load a names file before picking a club, hold the UEFA A Licence, have £25k saved and a reputation of 18 out of 100. You pick any club no stronger than a typical National Conference side, filtered by continent, country and division (section 40).
- **Boards:** every club sets an objective each summer from where it ranks in its division (win the title, win promotion, reach the play-offs, top six, top half, mid-table, avoid relegation). Board confidence moves with results and with league position against the objective, and with the season's outcome. Below about 28 the board warns you; below 12 after eight league games you are sacked.
- **Every club has a manager:** computer managers have reputations, are sacked when their boards lose patience (roughly 30 to 45 changes a season across the five levels, close to real English football), and are replaced by out-of-work managers or poached from smaller clubs.
- **Job market:** vacancies are listed with the reputation they usually want and the licence needed. You can apply; clubs interview and appoint the best candidate. Clubs also approach you directly if your reputation fits, more often with an agent.
- **Reputation (0–100):** rises with results above expectations, promotions and titles, and falls with failure; it drifts slowly down while you are out of work.
- **Contracts and money:** a salary by level and reputation, paid weekly into savings; boards offer new deals before contracts end; a sacked manager receives half of what is left on his contract; resigning pays nothing.
- **Coaching badges (FA/UEFA pathway):** C, B (£960, about 9 months), A (about 12 months), Pro (£12,000, about 18 months; needs a year as a head coach since the A Licence). Premier Division managers need the Pro Licence; Second to Fourth Division managers need it or must be studying for it; National Conference managers need the A Licence.
- **Languages:** weekly lessons in 14 languages; they will matter when managing abroad.
- **Agent:** takes 10% of salary; more approaches, about 15% better terms.
- **Press conferences:** after each match, one or two questions (the result, a scorer, a player who struggled), with answers that move squad morale, a player's morale, and board confidence. You can send your assistant instead.

## 16. Club reference (Milestone 6)

- **Income, in real-world magnitudes by level:** TV and central payments (Premier Division £90 million plus about £2.8 million prize money per league place; Second Division about £8 million; down to about £250k in the National Conference), parachute payments for three seasons after relegation from the top, gate receipts from every home match (attendance from club size, level, the visitors and supporters' mood, capped by stadium capacity), commercial income by club size, player sales.
- **Spending:** player wages, staff wages, the manager's salary, running costs (a share of income), transfer fees, building work, and interest on debt.
- **Cost rules:** Premier Division and Second Division clubs may spend at most 85% of income on player wages (Squad Cost Rules); Third Division 60% and Fourth Division 55% (Salary Cost Management Protocol); no rule in the National Conference. Breaking the rule brings a transfer embargo the next season: no fees can be paid.
- **Supporters:** mood moves with results, promotion and relegation, and drives attendance.
- **Staff:** assistant manager (match-day formation advice), attacking, defending, fitness and goalkeeping coaches (training gains in their skills; the fitness coach also speeds recovery), head physio (shorter injuries, fewer injuries), chief scout (quicker, more accurate scouting), head of youth development (better youngsters, better estimates of potential). Hire from a pool of available staff within the board's staff budget; replacing someone costs half of his remaining contract.
- **Facilities:** training ground and youth academy facilities rated 1 to 20 (rebalanced from 1 to 10 on 1 December 2026: new worlds start the top division at about 12 to 19 and the fifth level at about 2 to 10, leaving room to build; old saves map 1 to 1, 5 to 8 and 10 to 17, and work already paid for finishes as two new levels), and stadium capacity. Ask the board for upgrades; they approve if the club can afford it, results are good enough, and (for the stadium) the ground is usually full. Each facility upgrade adds one level, costs about half what an old one did and takes four months; a stadium expansion takes about fourteen months. A youth facility of 14 adds a youngster to the yearly intake, and 19 adds another.
- **Youth academy:** two to five youngsters join each summer, their quality set by the youth facilities and the head of youth development. Give them a professional contract or release them; at 18 they must be signed or they leave.
- **Long-run checks:** twelve simulated seasons: steady squads and playing standards, top clubs slowly richer, lower leagues around break-even, some National Conference clubs in debt.

## 17. The world reference (Milestone 7, batch 1)

### Simulation levels
- **Full detail:** England, and (since managing abroad, section 20) the countries you manage in. Every player, every match minute by minute, finances, staff and the rest.
- **Results level:** every other modelled country. Real league sizes, calendars, splits, play-offs, play-outs, relegation play-offs and cups, but each club is a single playing strength on the same scale as squad ratings. Results come from a goals model driven by the strength difference, with home advantage, extra time and penalties where the rules call for them. Strength drifts each summer toward the level a club plays at and its natural size.
- Taking a job abroad brings that country to full detail (section 20).

### Names
Leagues and cups use generic descriptive names rather than the real brands (for example Erste Liga, Prima Divisione, Spanish Cup). Clubs are fictional, in real towns, with real club names blocked.

### Countries in batch 1 (2026-27 formats)
| Country | Levels | Notable rules modelled |
|---|---|---|
| Scotland | 12, 10, 10, 10 | Top division splits after 33 games (top and bottom six, five more games). 11th meets the winner of the level 2 play-off (3rd v 4th, then v 2nd) over two legs. Level 2's 9th joins the level 3 play-offs, and level 3's 9th joins level 4's. Level 4's bottom club plays the winner of the feeder leagues' play-off. |
| Spain | 20, 22, 2 x 20 | Level 2 play-off 3rd–6th. Level 3 in two regional groups: champions promoted, 2nd–5th play off across the groups for two more places (better-placed club goes through if level after extra time), bottom five of each group relegated. Head-to-head tie-breaker. |
| Germany | 18, 18, 20 | 16th v 3rd of the level below over two legs at levels 1–2 and 2–3; bottom four of level 3 relegated. Winter break. |
| Italy | 20, 20, 3 x 20 | Level 2 play-offs 3rd–8th (preliminary round one leg, then two legs; better-placed club goes through if level; not played if 3rd is 14+ points clear). Level 2 play-out 16th v 17th unless the gap is over 4 points. Level 3: three groups, winners promoted, national play-off for a fourth place, play-outs 16th v 19th and 17th v 18th (gap rule 8 points). Head-to-head tie-breaker. |
| France | 18, 18, 18 | Level 2 play-off: 5th at 4th, winner at 3rd, then two legs against level 1's 16th. Level 3 play-off 3rd–6th, winner against level 2's 16th. |
| Portugal | 18, 18 | Level 1's 16th v level 2's 3rd over two legs. |
| Belgium | 18, 15 | No play-offs; two up, two down. |
| United States and Canada | 5 x 6, closed | The game starts straight in the league's summer-to-spring format (the real league plays a short transition season in spring 2027 first). Format as announced by the league on 3 December 2026 for 2027-28: one table of 30 clubs in five regional divisions of six (Northeast, Southeast, Central, Southwest, Northwest). 34 games: the Division Series, home and away against the five division rivals, on ten matchdays kept for division games only (one a month from July to November, then the last five matchdays of the regular season); and every other club once, each club hosting three clubs from each other division and visiting the other three, with hosting swapped every season. Mid-July to the end of April, no games from mid-December to early February, and pauses for the September-October, November and March international windows (a few midweek matchdays make up the difference). Division standings count only the ten Division Series games; the five division winners qualify whatever their overall place, plus the next eleven in the overall table. 16 clubs seeded by the overall table in a fixed bracket (1 v 16, 8 v 9, ...); two-legged first round and quarter-finals on aggregate with no away goals (higher seed hosts the second leg; the league has yet to choose between extra time and straight penalties, so the game uses extra time and penalties), one-off semi-finals and final at the higher seed, all finished in May. Season history and board targets use the place in the overall table. Tie-breaker: wins. Salary cap: every club has the same salary budget ($6,425,000 in 2026, $7,067,500 in 2027, then 5% a year as a placeholder until the next labour agreement), up to 3 Designated Players and 3 U22 Initiative players outside it; club strength comes mostly from those players and reverts strongly to the league average each summer. 30-man rosters (20 senior, 10 supplemental), maximum budget charge and senior minimum salary are recorded for full detail later. |
| United States (USL) | 13 + 12, 17; closed | The USL's professional leagues, a separate pyramid below the league above, played March to late October with play-offs into November. No promotion or relegation with the league above or between the two levels (the planned three-division structure is not modelled yet). Second level: Eastern (13) and Western (12) Conferences, home and away within the conference; the top eight of each play one-off conference play-offs at the higher seed (1 v 8, 4 v 5, 2 v 7, 3 v 6), then conference finals and a final. Third level: 17 clubs, home and away; the top eight play one-off play-offs the same way. Each club stays at the level of its home town. No continental places, and not in the US open cup (simplification: the real cup includes them). |

Where the 2027-28 North American play-off details are not yet official (seeding and exact qualification split between division and overall table), the game uses division winners plus the best of the rest, seeded by points.

Simplifications: Italy's level 3 play-off goes straight to an eight-club national phase (2nd, 3rd and the best two 4th-placed clubs); Spain's level 3 cross-group play-off pairings are fixed rather than drawn; feeder leagues are a pool of clubs rather than full divisions.

### Cups
- **England (full detail):** English Cup, League Cup and National Trophy with the real 2026-27 round structure, entry points, replay rules (fourth qualifying round only), penalties after 90 minutes where used, two-legged League Cup semi-finals, neutral semi-finals and finals, prize money by round and shared gate receipts. Big cup weekends are kept free of league football at the levels involved; other clashes move the league match to a free midweek, with news when it is yours.
- **Results-level countries:** each country's main cup, open to all its modelled and feeder clubs, with a preliminary round to reach a power of two, lower-division clubs hosting where the real rules say so, and two-legged semi-finals where used.
- **Clashes everywhere else:** every other country, in full detail or at results level, works the same way (js/clashes.js): a league match on, or the day before or after, one of a club's cup or continental matches moves to a free midweek (the first Tuesday or Wednesday outside the league's breaks with no other match for either club the day before, on the day or the day after; inside the season if there is one, otherwise just after it), and a play-off round whose next leg clashes is put back a day or more. Clubs are checked whenever a cup or continental round is drawn, a play-off round is made, or a league season (or its split) begins, with news when it is our match abroad. A save from before this is put right the first time it plays on.

### Countries in batch 2 (2026-27 formats)
| Country | Levels | Notable rules modelled |
|---|---|---|
| Netherlands | 18, 20 | 16th meets the winner of the level 2 play-off (six clubs below the top two, two-legged rounds) over two legs. No relegation from level 2. |
| Turkey | 18, 20, 2 x 18 | Level 2: two up; 3rd straight to the play-off final, 4th v 7th and 5th v 6th, two-legged semi-final, one-off final at a neutral ground. Level 3: two groups, winners up, 2nd–5th play off across groups at neutral grounds for one place. Head-to-head tie-breaker. |
| Greece | 14, 2 x 10 | After 26 games: groups 1–4, 5–8 and 9–14, home and away, points kept; bottom two down. Level 2 simplified to two groups with the winners promoted. |
| Austria | 12, 16 | After 22 games: two groups of six, points halved (rounded down), home and away; bottom club down. |
| Switzerland | 12, 10 | After 33 games: top and bottom six, five more each; 12th down, 11th v level 2's 2nd over two legs. |
| Denmark | 12, 12 | Both levels split after 22 games into groups of six, home and away, points kept. |
| Sweden | 16, 16 | Calendar-year season. 15th and 16th down; 14th v level 2's 3rd. |
| Norway | 16, 16 | Calendar-year season. 15th and 16th down; level 2 play-off (3rd–6th), winner v 14th over two legs. |
| Poland | 18, 18 | Bottom three down; level 2: two up, one-off play-off 3rd–6th at the higher-placed club. |
| Czech Republic | 16, 16 | After 30 games: groups 1–6, 7–10 and 11–16, once each, points kept; 16th down, 15th and 14th v level 2's 2nd and 3rd. |
| Croatia | 10, 12 | Ten clubs meet four times; 10th down, 9th v level 2's 2nd. |
| Serbia | 16, 16 | Both levels split after 30 games into top and bottom eight, seven more games each. |
| Romania | 16, 20 | After 30 games: top six home and away, other ten once each, points halved (rounded up); 15th and 16th down, 13th and 14th v level 2's 4th and 3rd. |
| Ukraine | 16, 16 | 15th and 16th down; 13th and 14th v level 2's 4th and 3rd. |

Simplifications in batch 2: the Czech 7th–10th stage is played as a mini-league rather than a knockout; Sweden's cup ends with the league season rather than the following May; Romania's level 2 has 20 clubs and no split; play-offs for European places wait for Milestone 8.

### Countries in batch 3
| Country | Levels | Notable rules modelled |
|---|---|---|
| Mexico | 18, closed | Apertura and Clausura, 17 games each with venues swapped; top 8 into two-legged quarter-finals and semi-finals (better-placed club through if level) and a two-legged final. No promotion or relegation from 2026-27. |
| Argentina | 30, 2 x 18 | 2027 format from the start: Apertura and Clausura of 15 games each (everyone once over the year plus a rivals' round); top 16 of each into single-match play-offs (better-placed club at home, neutral semi-finals and final, penalties without extra time until the final); the overall table crowns the league champion. Two down: bottom of the overall table and lowest three-season points average. Level 2 simplified: zone winners promoted. |
| Brazil | 20, 20, 20 | Calendar year. Bottom four down from levels 1 and 2; level 2 two up automatically plus 3rd v 6th and 4th v 5th over two legs. Level 3 simplified to a double round robin (four up, two down). Tie-breaker: wins. |
| Russia | 16, 18 | 15th and 16th down; 13th and 14th v level 2's 4th and 3rd. |
| Israel | 14, 16 | Top six home and away and bottom eight once each after 26 games; level 2 splits into eights after 30. |
| Cyprus | 14, 16 | Top six home and away, bottom eight once each; three down. |
| Hungary | 12, 16 | Twelve clubs meet three times; two down. |
| Slovakia | 12, 16 | Split into sixes after 22 games; 12th down, 11th v level 2's 2nd. |
| Slovenia | 10, 16 | Ten clubs meet four times; 10th down, 9th v level 2's 2nd. |
| Bulgaria | 14, 16 | Level 1 down to 14 clubs from 2026-27. Provisional: groups 1–4, 5–8 and 9–14 after 26 games; 14th down, 13th v level 2's 2nd in one match. |
| Republic of Ireland | 10, 10 | Calendar year; four rounds; 10th down; 9th v the winner of the level 2 play-off (2nd–5th). No relegation from level 2. |
| Northern Ireland | 12, 12 | Split into sixes after 33 games; 12th down, 11th v level 2's 2nd. |
| Wales | 12 | Split into sixes after 22 games, home and away; two down to the feeder pool. |
| Finland | 12, 10 | Calendar year; split into sixes after 22 games; 12th down, 11th v level 2's 2nd. |
| Iceland | 12, 12 | Calendar year; split into sixes after 22 games, once each; two down; level 2 champions up plus a play-off. |

### Countries in batch 4 (Asia and Oceania)
| Country | Levels | Notable rules modelled |
|---|---|---|
| Japan | 20, 20, 20 | First summer-to-spring season (8 August 2026 to early June 2027, winter break). Bottom three down from levels 1 and 2; two up plus a 3rd–6th play-off of one-off ties at the higher-placed club, which goes through if level. |
| South Korea | 12, 16 | Calendar year; split into sixes after 33 games; 12th down, 11th v level 2's 2nd, 10th v the level 2 play-off winner (4th v 5th, then v 3rd). No relegation from level 2 (simplified to 16 clubs). |
| Saudi Arabia | 18, 18 | Three down; level 2 two up plus a 3rd–6th one-off play-off. |
| China | 16, 16 | Calendar year; two up, two down. |
| Australia and New Zealand | 12, closed | Top six finals series: one-off elimination finals, two-legged semi-finals, one-off grand final; grand final winners are champions. (Simplified to a double round robin.) |
| Qatar, United Arab Emirates | 12; 14 | Single modelled level with feeder clubs; one and two down. |
| Iran | 16, 18 | Two down; level 2 two up. |
| Thailand | 16, 18 | Three down; level 2 two up plus a 3rd–6th play-off. |

### Countries in batch 5 (Africa)
| Country | Levels | Notable rules modelled |
|---|---|---|
| Egypt | 20, 20 | 2026-27 format: everyone once, then the top six home and away for the title and the other fourteen once each; four down. The planned reduction to 18 clubs is not modelled. |
| South Africa | 16, 16 | 16th down; 15th v level 2's 2nd (simplified from the three-club play-off). |
| Morocco | 16, 16 | Two up, two down. |
| Tunisia, Algeria, Nigeria | 16; 16; 20 | Single modelled level with feeder clubs; two, three and four down. |

## 18. Names

- The game ships only made-up league, cup and club names. Any of them can be renamed: leagues, regional groups and cups from the Names screen, clubs from their own pages.
- The names can be copied out or downloaded as a list and loaded back in, to share or to move to another device. Loading a list adds to the names you have; clearing a box goes back to the game's own name; one button goes back to the game's own names everywhere.
- List format, one entry per line: `country ESP`, then `league 2: Segunda División`, `group 3.1: Grupo 1`, `cup cup: Copa del Rey` (England: `cup`, `lc`, `trophy`), and `club 1: Real Madrid / Madrid` (level, or level.group, or `feeder`). Club lines rename the clubs currently at that level, strongest first, so a list fits any career, best of all one that has just started.
- Names are kept in the save.
- `names/real-names.txt` in the repository is a list of real names for the player's own use. It is not loaded by the game, and it stays out of the App Store build. It has every country's real league and cup names, and real clubs for the countries completed so far; more are added as each country is done.

### Countries in batch 6 (Europe's smaller leagues)
One modelled level each, with feeder clubs below: Bosnia and Herzegovina (12, three rounds, two down), Albania (10, four rounds; the top four play a final four for the title; two down), Kosovo (10, four rounds), North Macedonia (12, three rounds, two down), Montenegro (10, four rounds), Georgia (10, calendar year, four rounds), Armenia (10, three rounds), Azerbaijan (12, three rounds), Kazakhstan and Belarus (16, calendar year, two down), Moldova (8, four rounds), Latvia, Lithuania and Estonia (10, calendar year, four rounds), Luxembourg (16, two down), Malta (12, split into sixes, two down), the Faroe Islands (10, calendar year, three rounds) and Andorra (8, split into fours). Relegation play-offs against the level below are not modelled for these. San Marino, Gibraltar and Liechtenstein (whose clubs play in Switzerland) come later.

### Countries in batch 7 (South America)
All calendar-year seasons.
- Colombia: Primera A of 20 plays an Apertura and a Finalización of 19 games each (everyone once, venues swapped in the second). After each, the top eight play two groups of four home and away (1st, 4th, 5th and 8th; 2nd, 3rd, 6th and 7th), and the group winners meet over two legs for that tournament's title. The two lowest three-season points averages go down; Primera B (16) sends two up. Simplified: Primera B's own two tournaments and final are one league, and there are no clásico extra rounds.
- Peru: Liga 1 of 18 plays an Apertura and a Clausura of 17 games each. The tournament winners (if they are in the overall top seven) and the best of the rest overall, four in all, play two-legged semi-finals and a final for the national title; a club that wins both tournaments is champion outright. The bottom two overall go down; Liga 2 (16) sends two up.
- Uruguay: Primera División of 16 plays an Apertura and a Clausura of 15 games each. The two winners meet once, and the winner plays the top club in the overall table over two legs for the title. The three lowest two-season averages go down; the Segunda División (14) sends three up. Simplified: the Intermedio tournament is not played.
- Paraguay: Primera División of 12 plays an Apertura and a Clausura, each a full home-and-away league won by the club top of the table. The two lowest three-season averages go down; the Intermedia (16) sends two up.
- Chile: Primera División of 16, home and away, two down. Primera B (16): champions up, 2nd to 5th play two-legged play-offs for the second place, two down.
- Ecuador: Serie A of 16 plays home and away, then the top six play home and away again for the title and the other ten once each, keeping their points; two down. Serie B of 10 plays three rounds, two up. (Provisional: Ecuador's format changes often.)
Bolivia and Venezuela come later.

### Countries in batch 8 (Bolivia, Venezuela, Central America and the Caribbean, Canada)
One modelled level each; the second levels are largely semi-professional, so feeder clubs sit below.
- Bolivia: 16 clubs, home and away, calendar year, one down (the 15th-placed club's play-off is not modelled).
- Venezuela: 14 clubs, calendar year. Apertura and Clausura of 13 games; the top eight play two groups of four home and away and the group winners meet in a two-legged final. The two tournament champions then meet over two legs for the season title (no final if one club wins both). The bottom club overall goes down.
- Costa Rica: 10 clubs, Apertura and Clausura of 18 games, two-legged semi-finals (1st v 4th, 2nd v 3rd) and final; if the table leader did not win them, it meets the winner in a two-legged grand final. Bottom of the season table down.
- Honduras, Guatemala, El Salvador and Panama: 12 clubs, Apertura and Clausura of 22 games, then the top six play off (3rd v 6th and 4th v 5th for semi-final places against the top two). Honduras and Guatemala: two legs throughout; El Salvador: single-match final; Panama: single-match first round and final. Guatemala two down, the others one. Simplified: Honduras's north and centre groups and Panama's conferences are a single table, Honduras's last-place play-off is the season table, and El Salvador's cut to ten clubs is not modelled.
- Jamaica: 14 clubs, three rounds (39 games), the top six play off for the title, two down.
- Canada: 8 clubs, four rounds (28 games), closed; the top four play two-legged semi-finals and a single final hosted by the higher seed. (Its clubs' entry to the national cup with MLS clubs comes with Milestone 8.)

### Countries in batch 9 (more of Africa and Asia, the rest of Europe, the Caribbean)
One modelled level each (with feeder clubs where a lower level exists): Ghana (18, three down), Senegal (16, two down), Ivory Coast (16, two down), Cameroon (18, four down), Kenya (18, two down), Tanzania (16, two down), Uganda (16, three down), Zambia (18, four down), DR Congo (16, two down; simplified from regional groups and a play-off stage), Angola (16, three down), Ethiopia (18, three down), Zimbabwe (18, calendar year, four down), India (14; a six-club title play-off; one down), Indonesia (18, three down), Malaysia (13, no relegation), Vietnam (14, one down), Uzbekistan (16, calendar year, two down), Jordan (12, two down), Iraq (20, three down), Kuwait (10, three rounds, two down), Bahrain (10, two down), Oman (12, two down), Singapore and Hong Kong (8, three rounds, closed), San Marino (15, closed; one league, then a four-club title play-off), Gibraltar (10, three rounds, closed), Trinidad and Tobago (10, three rounds, closed) and Nicaragua (10, Apertura and Clausura with semi-finals and finals).

### Countries in batch 10 (the last leagues with continental places)
One modelled level each, no relegation (their lower divisions are amateur and not modelled): Belize (8; Opening and Closing seasons, home and away, two-legged semi-finals and final), the Dominican Republic (10; Apertura and Clausura, once each, two-legged semi-finals and final), Haiti (12 in 2026-27; Ouverture and Clôture, once each, two-legged semi-finals and final), Suriname (10, home and away) and Oceania's professional league (8 clubs from six countries, January to May: home and away, then a Leaders group of four playing for three semi-final places and a Challengers group of four for the last; one-off semi-finals and grand final). Belize's club joins the Central American cup; the Dominican Republic (3), Haiti (1) and Suriname (1) join Jamaica and Trinidad and Tobago in the Caribbean cup.

### League sizes brought in line with 2026-27
Greece's second level is a single league of 16 (top two up, four down); Serbia's top flight has 14 (top six and bottom eight after 26 games); Romania's second level has 22 (once each, then a promotion group of six and two play-out groups); Croatia's second level 16; Bulgaria's 18; Northern Ireland's Championship 16; the Welsh top flight 16; South Korea's K2 17; Iran's Pro League 18 and Azadegan League 16. Saves from version 9 recreate these countries.

## 19. Continental and international football (Milestone 8)

### Continental club competitions
All five confederations, at results level for everyone, with your own club's matches played in full (the foreign club gets a generated squad of its strength for the match only). Generic names; every competition can be renamed (Names screen, or `competition` lines in a names list).
- Europe: the real 2024-27 access list by association rank (the game's 53 ranks are the real ones without suspended Russia and Liechtenstein, which has no league). Champions' cup: league phase for the champions of 1-10, the runners-up of 1-6, the thirds of 1-5, the fourths of 1-4, two European Performance Spots (the next club of the two countries with the best last season) and the two title holders; Champions Path: champions of 24-53 in the first qualifying round, 15-23 in the second, 11-14 in the play-off round (five qualify); League Path: runners-up of 10-15 in the second round, runners-up of 7-9, the third of 6 and the fourth of 5 in the third (two qualify). If a holder qualified anyway through its league, its place goes to the next club in line exactly as UEFA rebalances (for the champions' cup holder, the best champion due in the second round moves up and two first-round champions move up a round; for the second competition's holder, the best League Path club in the third round moves up and two from the second round follow). Second competition: league phase for the cup winners of 1-7, the fifths of 1-5 and the third competition's holder; play-off round for the cup winners of 8-12; third round for the cup winners of 13-15; second round for the cup winners of 16-20, the thirds of 7-12 and the fourth of 6; first round for the cup winners of 21-32. Third competition: play-off round for the sixths of 1-5 (England: the League Cup winners); second round for the fifth of 6, fourths of 7-15, thirds of 13-28, runners-up of 16-32 and cup winners of 33-42; first round for the thirds of 29-48, runners-up of 33-53 and cup winners of 43-53. A cup winner already qualified passes its place down its league. Clubs knocked out drop as in reality: champions' cup Champions Path losers of the first round to the third competition's Champions Path, of the second to the second competition's third round, of the third to its play-off round and of the play-off round to its league phase; League Path losers to the second competition's third round, then league phase; second competition losers to the third competition's matching rounds and its play-off losers to its league phase. Clubs from the same country are kept apart in qualifying draws; an odd club out gets a bye, and a phase that would end up a club over or short drops its weakest qualifier or takes the best play-off loser. 36-club league phases (eight matches, or six in the third competition), 1st-8th to the round of 16, 9th-24th in a two-legged knockout play-off, two-legged rounds and a one-off final; the super cup in August. Russia's clubs are suspended.
- South America (real 2026 allocation): champions' cup of 47: Brazil and Argentina five each to the groups (league champions and cup winners among them) and two and one to the second stage; every other country two to the groups, one to the second stage and one to the first stage (the two best-ranked of them send that one to the second stage instead); the two title holders to the groups. First stage six clubs, second stage sixteen, third stage eight, all two-legged; the four third-stage winners join the groups and the losers go to the second cup's groups. Second cup: Brazil and Argentina six each to the groups; the other eight countries' four clubs each play one-off ties against clubs of their own country; eight groups of four, group runners-up against the champions' cup third-placed clubs in a knockout play-off.
- North and Central America: the 27-club champions' cup with the real allocation: the Leagues Cup's top three; Mexico 6 (the Apertura and Clausura winners and runners-up, then the overall table); the North American league 5 (play-off champions, then the overall table); the US open cup winners (or runners-up, if already in); the Canadian championship winners; the Canadian league 2 (play-off champions and regular-season winners); six from the Central American cup and three from the Caribbean cup. A club already qualified passes its place on: the Canadian championship's to its runner-up, the others down the tables. Five byes to the round of 16: the Leagues Cup, North American league, Central American cup and Caribbean cup champions, and the Mexican tournament champion higher in the overall table. The Central American cup (2025 format): 19 clubs here (Costa Rica 4; Honduras, Guatemala, El Salvador, Panama and Nicaragua 3; Belize is not modelled), four groups playing each other once, two-legged quarter-finals, semi-finals and final, and a two-legged play-in for the quarter-final losers; its six champions' cup places go to the finalists, the semi-finalists and the two play-in winners. The Caribbean cup: Jamaica's two and Trinidad and Tobago's two clubs (the other Caribbean countries are not modelled), two-legged semi-finals, final and third-place play-off; the top three qualify.
- National cups feeding it: the US open cup (real 2027 format, April to December, one-off ties): the North American league's 27 US-based clubs and the USL's clubs; the USL's five seeds (its second level's play-off champions and the next four in its table) join the league clubs in the round of 64; the other USL clubs start in the first round (here only the ten weakest have to play in it, as the amateur and reserve sides of the real first round are not modelled). The lower-division club is at home. And the Canadian championship (late April to September: the league's three Canadian clubs and the Canadian league's eight, a one-off preliminary round, two-legged quarter-finals and semi-finals, a one-off final). Both are shown with the continental competitions and earn no coefficient points.
- The Leagues Cup (August to early September): all 18 Mexican top-flight clubs and the top 18 North American league clubs. In Phase One each club plays the three clubs of the other league in its ranking pod; a level match goes straight to penalties (3 points for a win, 2 for a shoot-out win, 1 for a shoot-out loss), and each league has its own table. The top four of each meet the other league's in one-off quarter-finals, then semi-finals, a third-place match and the final, all without extra time. The top three go to the next season's champions' cup. (Before the first Leagues Cup has been played, the leagues fill those places.)
- Asia (real 2026-27 format): the elite league has 16 clubs in each region's league stage: by rank within the region, associations get 4, 3, 3, 2, 1, 1 and 0 league-stage places and 1, 1, 0, 0, 1, 0 and 1 preliminary places; the four preliminary clubs a region play one-off ties in August, the winners joining the league stage and the losers the second competition's groups. Last season's second-competition winners take one of their country's places. Eight league matches within the region, two-legged regional rounds of 16 and one-off finals at a single venue. The second competition: eight groups of four (cup winners and the next league clubs, plus the preliminary losers).
- Africa (real format): two clubs from each of the twelve best-ranked countries and one from the rest in each cup (champions' cup: league places; confederation cup: cup winners, plus the third club of the top twelve). The champions' cup qualifying losers meet the confederation cup's qualifiers in a two-legged play-off round; four groups of four, two-legged knockouts and final.
- The intercontinental cup (real 2026 format): Oceania's professional league champions (never its Australian club) against the Asian champions in the African–Asian–Pacific Cup play-off, the winners at the African champions in the African–Asian–Pacific Cup, the Derby of the Americas between the North and South American champions, the Challenger Cup between those two winners, and a final against the European champions.
- The club world cup, every four years from 2029, in June and July (FIFA has not yet set the 2029 access list or host, so it follows the 2025 edition): 32 clubs, Europe 12, South America 6, Asia 4, Africa 4, North and Central America 4, Oceania 1 and a club from the host country, drawn from the countries that have shown interest (Brazil, England, Germany, Mexico, the United States, Spain). Each confederation's champions of the last four seasons qualify, the rest by a four-season club ranking from its main competitions, at most two clubs a country unless more of its clubs were champions. Eight groups of four, no two clubs from one confederation in a group except two European clubs; the top two into one-off knockout rounds; all at neutral venues. An English club in it plays its matches in full, in the summer.
- Simplifications: Barbados's Caribbean cup place (through the regional shield) and the Oceania champions' league (no longer the route to FIFA's club competitions) are not modelled.
- England: the clubs in European competition join the League Cup in the third round; league fixtures on or next to their continental dates move to a free midweek; prize money is paid in full detail.

### International football
- All 211 nations, with playing ratings (hidden, Elo-style) that start in the order of FIFA's ranking of 25 November 2026 (the k-th ranked nation has the k-th highest of the earlier mid-2026 ratings, so the spread of strength is unchanged) and move with every result (a gentle pull back towards each nation's long-run level keeps them realistic). The non-FIFA members keep their own.
- The world ranking works as FIFA's: points start from FIFA's of 25 November 2026 (Spain 2004.48 first, the United States 16th, San Marino last) and move after every full international between FIFA members by importance x (result - expected result). Importance: friendlies 10, Nations League league and group matches 15, Nations League knockouts, qualifiers and play-offs 25, continental finals 35 (40 from the quarter-finals), World Cup finals 50 (60 from the quarter-finals). The expected result comes from the points gap over 600, with no home advantage; a shoot-out win counts 0.75 and a shoot-out defeat 0.5, and nobody loses points in the knockout rounds of a finals tournament. The International page and the federation's objectives use this ranking; draws and seeding still use the playing ratings. A world from before the change gets both on loading.
- The cycle: the European Nations League in even-year autumns (quarter-finals the next March, finals that June, promotion and relegation by group position); the European Championship in 2028 and every four years (qualifiers through the previous year, one-off play-offs in March, 24 nations); the World Championship in 2030 (48 nations; the six 2030 hosts qualify) and every four years, with each confederation's real-style qualifying and a six-nation intercontinental play-off (the two best-ranked seeded into the pathways' finals, and no two nations of one confederation in a pathway); the finals draw follows FIFA's: the hosts head groups A onwards, pots of twelve by the world ranking with the hosts in the first, each pot drawn into groups A onwards with every team going to the first group that keeps to the confederation rule and leaves the draw possible to finish (no group with two nations of one confederation, except Europe, with at least one and at most two in every group); the world youth championships and the Olympic tournament are drawn the same way, the host at the head of group A; in every finals tournament, no two teams from the same group meet in the first knockout round; a World Championship drawn the old way that breaks the confederation rule and has not begun is drawn again; the South American Championship in 2028 with six North and Central American guests; the North American Nations League from 2026-27 and every two years, and the North American Nations Cup in odd years; the African Nations Cup in 2027 and 2028, then every four years; the Asian Nations Cup in 2027 and every four years.
- The North American Nations League (41 teams, including the six non-FIFA members: Martinique, Guadeloupe, French Guiana, Sint Maarten, Saint Martin and Bonaire, who play only in this confederation's competitions and are left out of the world ranking): League A has 16 teams; the top four by rating go straight to the two-legged quarter-finals in November, the other twelve play two groups of six in September and October (four matches each) and the top two of each join them. Semi-finals, a third-place match and the final are played in March. League B has four groups of four and League C groups of three, home and away, each ending in March finals. The bottom team of each League A group and of each League B group go down; the best two League B group winners and the best League C teams go up.
- It decides the North American Nations Cup: League A's eight quarter-finalists and the third- and fourth-placed teams in its groups qualify directly; the groups' fifth- and sixth-placed teams meet League B's four group winners in one-off June prelims for the last four places. North American World Championship qualifying's second round now runs from November three years before the finals to the following June, so it clears the Nations League.
- Windows on the 2026-30 calendar: late September to early October (four matches), November, late March and early June (two each). No football in the top two English levels on window weekends; friendlies fill free window dates.
- Call-ups: England, Scotland, Wales and the Republic of Ireland pick from players in the English game (and, with stage 4 of managing abroad, every nation in full detail; see section 20). Called-up players miss club matches during windows and tournaments, earn caps and goals, and can come back tired or injured. England's rating also follows its best eleven.
- National team jobs: the four home nations (and, from stage 4, every modelled nation) change managers from time to time (more often after missing a tournament). With a big enough reputation you can take the job (full-time since stage 4: it means leaving your club), pick the squad for each call-up, and be judged on objectives, qualifying and tournaments. National matches are played on the match day screen (section 20).
- Simplifications: the lowest-ranked Asian and North American nations do not enter World Championship qualifying; entry to the South American and Asian tournaments is by rating (and to the North American Nations Cup only until the first Nations League has finished). Youth tournaments and their qualifying rounds: sections 21 and 24.

## 20. Managing abroad (stages 1-4)
- A career can start in any country (the country choice on the new career screen). The chosen country is brought up to full detail: every club in its modelled levels gets a generated squad (players named from the country's language, about one in seven from abroad), staff, a stadium, finances, a board and a manager, stored in the same club list as England's under the club's own id. Its money, crowds and squad sizes follow the English level of the closest standard.
- The country keeps its real schedule and formats (split seasons, conferences, play-offs, its cup). Every match in it is played by the quick match engine from the full squads, so players build appearances, form, injuries and suspensions; our club's matches are played on the match day screen. Clubs abroad play their continental matches with their full squads too, against guests as English clubs do.
- The board sets a target from the club's standing among its league rivals and judges it during the season and when the club's own league season ends: confidence, reputation, contract offers, and the sack. Home, tables, fixtures and the club page follow the club's league; the Continental screen's summary and filter follow its country.
- Stage 2, jobs abroad: each week a few clubs in results-level countries look for a manager (up to 14 open at a time, decided after three to six weeks). They are listed under Jobs abroad on the career page; boards approach you when your reputation fits, and applications are decided against the other candidates. Boards prefer a manager who speaks their language: not speaking it counts as six points of reputation against you. Taking a job in a results-level country brings it up to full detail; clubs abroad in full detail use the ordinary vacancies list. Full detail is kept for the last two countries you have managed in (England always stays); older ones drop back to results level, keeping their clubs' names and strength.
- Continental detail: while we manage a top-division club (in England or abroad), every top-division club of our confederation is in full detail too, with squads, staff and finances (about 700 clubs in Europe), so continental opponents are real squads. Their own leagues stay at results level, played from each squad's strength; a club relegated from its top division drops back, a promoted one comes up. If we leave the top division, they all drop back.
- Stage 3, transfers between countries: clubs in full detail anywhere buy and sell, mostly at home (about four in five of the players they look at are from their own country) but across borders too, and they can bid for our players. In the transfer search, Where can be every club abroad or one country's clubs. Clubs in results-level countries have no squads until scouted: Scout a club abroad gives that club full detail (up to 20 scouted clubs; the oldest drops back). Work permits: an English club can register a player from outside Britain and Ireland only if he is good enough for its level (a rating of about 68 in the top division down to 56 at level 5; a simplification of the Home Office points system). Other countries follow their real foreign-player rules where they were checked against current sources (late 2026; data/rules.js, about 75 countries): registration caps (for example Spain 3 non-EU, France 4 non-EU with African, Caribbean and Pacific nations exempt, Turkey 10 plus 4 aged 22 or under, Saudi Arabia 8 plus 2 young, Mexico 9, Russia 12, Israel 8, the North American league 8, Australia 5, Colombia 4, Vietnam 4, South Africa 5, Greece 7 non-EU over 23), Italy's two new non-EU arrivals a season plus one British player, Scotland's work permits, the Dutch minimum wage for players from outside the European Economic Area (150% of the league average, 75% up to age 20: a player's wage demand there never falls below it), and matchday limits in the squad or on the pitch (Japan, Korea, China, Brazil, Argentina, Mexico, Russia, India, Thailand, Malaysia, Chile, Paraguay, Tunisia, Ukraine, Bulgaria, Canada and others). Residency: a foreign player in the United States can get a green card (a chance each season after two years there) and then counts as domestic; in Israel a player stops counting after six years in the league. Computer line-ups and substitutions keep to the limits; a user line-up that breaks one cannot kick off, and the match day screen shows the count; the transfers screen states the club's rule. Generated squads stay within the caps. Countries with no quota (Germany, Poland, Portugal, Sweden and others) say so; for about 30 leagues no current rule could be confirmed (listed in data/rules.js) and none is modelled. Incentive schemes (payments for playing local players) are not modelled. Players made for clubs abroad (youngsters, squad fillers) are from that country.
- Stage 4, national teams abroad: every nation whose players are in full detail is modelled like the home nations: the nations of every whole country in full detail (the North American league counts for the United States and Canada, the Australian league for Australia and New Zealand), every country whose top division is in full detail while we manage a top-division club (about 50 in Europe), and the nation we manage. They call up their players from wherever they play in the full-detail world (the best 23 up to the nation's standard, filled with the next best down to ten points below it if there are too few), the players miss their clubs' matches during windows and tournaments, and they earn caps and goals. Their managers change from time to time, more often after missing a tournament; the job wants a reputation set by the nation's rating (about 77 for the best, 40 for the weakest; the home nations keep their own). The national team job screen lists every open job, best first.
- National team jobs are full-time: taking one means leaving your club, and accepting a club job means leaving the national team. The national team pays a salary set by its standing. Its matches (competitive and friendlies; on window days without a competitive match a friendly against a nation of similar strength is arranged when the window opens) are played on the match day screen like club matches: the squad is the call-up, the opponent's squad its own call-up if it is modelled or a generated squad of its strength otherwise; 15 substitutes may be named and 5 used. Home shows the nation, its ranking, the next match and the federation. While you manage a national team, every country's top division is in full detail (about 1,700 clubs, so a save is around 40 MB and a year of play takes longer).
- Federations: each modelled nation's federation has funds (a yearly grant set by its standing, about £1 million for the weakest to £50 million for the best, plus prize money: £7-8 million for qualifying for the European or World Championship, £1 million for each finals win, and up to £30 million for winning) and two facilities, starting at the level of the best club facilities in the country: the national training centre (called-up players train at it when it is better than their club's, and it adds a little to the team's strength) and the national academy (better homegrown youngsters at the country's clubs). Their facilities are also rated out of 20, and their manager can pay for improvements (about six months each); other federations invest on their own.
- Facilities, stadiums and building work at clubs abroad are kept when a club drops back to results level, and come back with it. News of national teams follows the home nations, our club's country and the nation we manage. Simplifications: players at clubs in results-level countries do not exist and cannot be picked; only England's rating also follows its players.
- Money is kept in pounds and shown, and typed, in the money of our club's country at fixed approximate late-2026 exchange rates (euros, dollars, yen, reais and 30 more; countries not listed use US dollars).

## 21. Speed, national teams in depth, dual nationality, youth tournaments and homegrown players (stage 5)
- Speed: clubs in partial detail (top divisions abroad that are not the country we manage in) train, run their academies and act in the market every other week, each step counting for two weeks. The market keeps a daily index of the players on offer instead of searching every player for each club. A year as a national manager now takes about a quarter of the time it did.
- Federation objectives: the federation sets a target from the nation's world ranking (reach the final of the next major tournament for the top 3, the semi-finals for the top 8, the quarter-finals for the top 16, qualify for a confederation's top 12 that is also in the world's top 70, otherwise compete well) and judges it after each tournament. Confidence (out of 100, starting at 60) moves after every match against what the ratings expected (three times as much for competitive matches as for friendlies); below 12 the manager is sacked.
- National staff: six roles (assistant manager, attacking, defensive, fitness and goalkeeping coaches, physio), paid from the federation's funds. Called-up players train with the better of their club's coach and the federation's in each role, and good staff add a little to the team's strength. The manager can look for a better person in each role from the free staff pool.
- Pre-tournament camp: after the finals squad is named the players are fully fit, a little sharper and happier. Press: the manager answers questions after national matches too, about the called-up squad and the federation's confidence.
- The job page shows the objective and confidence, the staff, and the eligible pool by position (the best goalkeepers, defenders, midfielders and forwards) with dual nationals who could still be persuaded.
- Dual nationality: about one player in twelve holds a second nationality, from a table of real heritage links (England and Ireland, Jamaica, Nigeria and Ghana; France and Algeria, Morocco, Senegal and Ivory Coast; Spain and Morocco; Argentina and Italy, and others). A dual national counts as domestic wherever either nationality would, so an EU passport counts for EU quotas and English work permits. He is eligible for both nations and prefers one; a call-up can be declined. One competitive cap ties him, but he can switch once if he has at most three competitive caps, all before he was 21, none at a tournament finals, and three years have passed since the last.
- Youth tournaments (dates and formats checked against the confederations' calendars, late 2026). Continental: Europe's Under-21 (16 nations, June of odd years), Under-19 (8, every July) and Under-17 (8, every May); Asia's Under-23 (16, January every four years from 2028), Under-20 (16, March-April of odd years) and Under-17 (16, every May); Africa's Under-23 (8, November of the year before the Olympics), Under-20 (12, February-March of odd years) and Under-17 (16, every May); South America's Olympic qualifying (all ten nations, January of Olympic years), Under-20 (January-February of odd years) and Under-17 (every April), in two groups of five; North and Central America's Under-20 (12, July-August of even years) and Under-17 (16, every February). World: the Under-20 World Championship (24, September-October of odd years; Uzbekistan has the host's place in 2027), the Under-17 World Championship (48, every November) and the Olympic tournament (12 from 2028, July: the United States as hosts, Europe 3, South America, Asia and Africa 2 each, North America and Oceania 1). The world tournaments take the best-placed teams of the continental ones that qualify for them (the Under-19 and Under-17 Europeans, the Under-20 and Under-17 championships elsewhere, and for the Olympics the Under-21 European, the Under-23 tournaments and the North American Under-20); a confederation with no result yet, and Oceania, fills by strength. Qualifying rounds are played (section 24). Teams' strength comes from the senior rating, the national academy and the nation's real young players; squads are named in the news and players earn youth caps and goals. They do not take players away from their clubs. The Olympics follow the real over-age rule, and the home nations do not take part (section 24).
- Homegrown players: a player is association-trained in a country after three seasons registered with its clubs between 15 and 21, and club-trained after three seasons at one club (England and Wales share a pool). Rules: the Premier Division allows at most 17 players over 21 who are not homegrown in the 25-man squad; the top divisions in Belgium, Denmark and Slovenia ask for eight homegrown players in 25 (the same limit); Sweden allows at most nine players who are not homegrown in a matchday squad. UEFA competitions use a 25-man list with at most 17 players over 21 who are not homegrown and four places each for club-trained and association-trained players that stay empty if the club does not have them; players aged 21 or under are free. Players left off cannot play in the club's UEFA matches. The transfers page states the rule, the count, and who would be left off the UEFA list; the player page says where he is homegrown. Old saves estimate training from nationality and age.
- More leagues' foreign-player rules (checked in local-language sources, late 2026): Serbia (four foreign players on the pitch, EU passports exempt), Kazakhstan (eight, Eurasian Economic Union players exempt), Cyprus (seven non-EU), Iran (eight), Iraq (seven, five on the pitch, no foreign goalkeepers), Uzbekistan (four), Jordan (four, no foreign goalkeepers), Singapore (nine, seven in a match), Hong Kong (seven on the team sheet, six on the pitch), Uruguay (five on the pitch), Bolivia (six), Ghana (five, three in a match), Finland (five in a matchday squad, from a secondary source); Switzerland, Norway and Azerbaijan have no limit.
- Speed with the extra tournaments: a year as a national manager takes about 38 seconds in testing (it was 88 before the speed work).

## 22. What is next

Stage 5 finished the managing-abroad work. The vision above still has these gaps, in a suggested order.

### Testing that is still owed
- Play the national-team job and the new youth tournaments in the browser (the last two rounds were checked in Node only, because the local web server could not be started).
- Long runs: done for clubs at home and abroad (section 36). Still owed: a long national-team run, and long-run checks of coefficients and the dual-nationality and homegrown counts.

### Speed and save size (Milestone 9)
- A national manager's world is about 43 MB and 1,700 clubs. Ideas: keep partial-detail clubs' players as compact records, store saves compressed, and spread a season's heavy work (youth intake, contract renewals) across weeks.

### Rules still missing
- Foreign-player rules for about 30 leagues that could not be confirmed (listed in data/rules.js), and parts of known rules: Serbia's 15 Serbians on the list from 2026-27, the Asian places in Iran and Uzbekistan, Germany's locally trained players, incentive payments for local players (Azerbaijan, Kazakhstan).
- Built in section 27: league squad lists and the continental deadline, release clauses, add-ons, loan options and obligations, solidarity and training compensation, B teams and the SuperDraft. B team moves, promotion and caps add-ons, and the North American salary budget, allocation money and trades are built (section 29). Waivers, traded international slots, supplemental places, the U22 Initiative, MLS Next Pro and squad lists for computer clubs are built (section 30). The Re-Entry Draft, buyouts, cash in trades, Next Pro's own roster rules and its independents in the US Open Cup are built (section 31).
- Disciplinary appeals; VAR is not modelled.

### Club and squad depth still to come
- Built in section 28: team talks, squad meetings, the press question about an unhappy player, computer clubs' unhappy players and transfer requests, opposition instructions during the match and free-kick routines. Still to come: talks to single players at half-time, and computer clubs giving team talks of their own.

### International football still to come
- The North American Under-16 pathway into the new Under-17 qualifiers (its format is not published yet: the 16 teams go by strength).

### Accessibility and navigation
- The news digest and search are built (section 26). Still owed: a full check by hand with JAWS, VoiceOver and a braille display.

### App Store preparation (Milestone 10)
- iPhone wrapper, store materials and review, once the balance work is done.

## 23. Club depth

### Personalities
- Every player has six traits from 1 to 20, fixed for life (worked out from the player, so they add nothing to a save): professionalism, ambition, loyalty, temper, leadership and big-game nerve. They are always shown in plain words on his page, for example "Professional, ambitious, hot-headed"; a player with nothing out of the ordinary is "easy-going". Leadership grows with age and caps.
- Effects: professional players get up to about 12% more from training and age a little more slowly; hot-headed players are booked and sent off up to 30% more often, calm ones less; big-game players are up to 1.5% better in knockout matches and nervous ones that much worse; temper also makes results move morale more. Ambitious players ask less to join a bigger club, loyal ones ask more to leave theirs.

### The dressing room (our club)
- Captain and vice-captain, picked on the Dressing room page (until then the coaching staff choose the best leader). Taking the armband from a leader upsets him. A captain on the pitch lifts the side a little (up to about 0.8%); every club has one.
- Leaders (the strongest personalities among the senior players) and friendship groups (countrymen of a similar age who play in the same part of the pitch, or who arrived together). Selling a player upsets his friends; selling the captain upsets the squad.
- Atmosphere, out of 100: the senior squad's morale, with the captain and leaders counting most, less for each unhappy player and transfer request. It moves our team's performance by up to about 2% either way.

### Unhappy players, talks and promises
- Playing time is tracked match by match against what a player's contract role leads him to expect (key player about 80% of the minutes, first team 60%, rotation 35%). Players become unhappy when they play far less than that, when they are paid well below their market rate, when an ambitious player has outgrown the club, or when we turn down a bigger club's offer for him. Bigger clubs now bid for our best players from time to time.
- An unhappy player asks to talk (the home page says so). Depending on why, we can promise more games within six weeks, promise a new contract within four weeks, promise to let him go if a suitable offer comes in, tell him to earn his place, tell him his contract stands or that he is not for sale, open contract talks, loan or list him, or accept or turn down a transfer request. Whether he believes a promise depends on how far he trusts us; how he takes the rest depends on his personality.
- A kept promise settles him and builds trust. A broken one makes him very unhappy and hurts his friends' morale and trust, and the whole squad's if he is a leader; he may hand in a transfer request. Players who stay unhappy hand in transfer requests (less often if loyal); a player who has asked to leave is cheaper to buy. Unhappiness fades once its cause is gone. The summer and a new season ease playing-time worries.

### Set pieces and opposition instructions (match day)
- Takers for corners and crossed free kicks, shots from free kicks and penalties (the penalty taker goes first in a shootout); by default the best man on the pitch.
- Corner routines: mixed, near post (suits quick, sharp attackers), far post (big headers), short (a good passer and finishers) and edge of the box (a good shot from distance). Defending corners: mixed, zonal (strong against the far post, weaker at the near post and the edge) or man-marking (good against runners and short routines, loses some battles with big headers). Tested over thousands of matches: each routine is worth about 0.09 to 0.13 set-piece goals a game depending on the match-up, with total goals unchanged at about 2.55 a game. Computer clubs keep a style of their own, shown on match day.
- Opposition instructions for up to three of the opponent's likely eleven: tight marking (keeps him out of the game, costs a little shape), close down quickly (hurries his shots, tires our players), show onto his weaker foot (spoils his shooting unless he is two-footed) and tackle hard (knocks him out of his stride, more fouls and cards). They last for the match against that club.

### The scouting network
- Ten regions: Britain and Ireland, Western Europe, Southern Europe, Scandinavia and the Baltics, Central and Eastern Europe, South America, North and Central America, Africa, Asia and Oceania.
- Besides the chief scout (who knows the club's own region), a club may employ 5 scouts at level 1, 4 at level 2, 3 at level 3, 2 at level 4 and 1 below, hired from a pool and paid from the staff budget. Each has a rating and knows one or two regions well; he learns a region while he works there.
- Knowledge of a region (the best of our scouts there, by skill and knowledge) decides how close the estimated ratings of its players are and how quickly a single-player report comes back.
- Assignments: a region, a position, a maximum age, what to look for (ready for the first team, young prospects, anyone worth a look) and a length (4 to 26 weeks). Each week he reports the best one or two players he finds (their ratings become known, with his estimate of their potential); where a region's leagues are at results level he also goes to watch a club of about the right standard there, so its players appear. Reports are listed on the Scouting page.

## 24. International youth football and national pools

### Youth qualifying (checked against the confederations' own pages, late 2026)
Played from strength like the finals; a finals tournament whose qualifying began before the game started takes its teams by strength. Hosts of future editions are drawn when first needed (known hosts are used: Albania and Serbia for the 2027 Under-21s, Czechia, Latvia, China, Uzbekistan, Egypt, Papua New Guinea and Samoa).
- Europe, Under-21: nine groups of five and six, home and away, from June two years before the finals to the next March; the nine winners and the best runner-up qualify, the other eight runners-up play two-legged play-offs in November; the two hosts go straight in.
- Europe, Under-17 (the new format): round 1 in the autumn (groups of four; the top two go into League A); round 2 the next spring in Leagues A and B. The seven League A winners join the hosts in the finals, and with the four best runners-up they are Europe's 11 at the Under-17 World Championship. Round 2 also sets the leagues for the same age group's Under-19 qualifying two years later.
- Europe, Under-19 (the new format): rounds 1 (spring) and 2 (autumn) in Leagues A and B with promotion and relegation (League A's fourth-placed teams down, League B's winners up), then round 3 (League A only, the next spring), whose seven winners join the hosts. The hosts play rounds 1 and 2 only.
- Asia: Under-23 qualifiers (44 teams, 11 groups of four in September at one venue each; winners and the four best runners-up join the hosts); Under-20 qualifiers (a qualification phase of eight groups, winners and the seven best runners-up through, and a development phase for the lowest-ranked nations, with promotion and relegation between them for the next edition); Under-17 qualifiers (the nine Asian teams at the last Under-17 World Championship go straight in; seven groups of five in November, winners through). The Under-23 Cup is every two years from 2028.
- Africa: Under-23 qualifiers in up to three two-legged rounds (the 14 best-ranked nations start in the second) for seven places beside the hosts; Under-20 and Under-17 qualifiers by the six zones (North, West A, West B, Central, Central-East, South), with places by zone (Under-17: 3, 2, 2, 2, 3, 3; Under-20: two each, one fewer for the hosts' zone). Simplification: the zonal tournaments are played at the same time, in October.
- North and Central America: Under-20 qualifiers (the six best-ranked nations go straight to the Championship; the rest play six groups in February and March, winners through). From 2027 the Under-17 qualifiers are 16 teams in four groups in February, the top two of each to the World Championship, with no knockout; the 16 go by strength (the new Under-16 pathway is not modelled).
- South America: all ten nations play every tournament (no qualifying).
- Oceania: the Under-16 Championship every July (eight teams after a four-team qualifying round in March; the top three go to the Under-17 World Championship) and the Under-19 Championship in even years (late August to September after a qualifying round in June; the two finalists go to the Under-20 World Championship). Without a third-place match, the better semi-final loser in the group stage is third.
- The Under-17 World Championship is in Qatar every year to 2029, 19 November to 13 December.

### The Olympic tournament
- An Under-23 tournament with up to three over-age players in a squad of 18; nations whose players are in the game pick them, the rest are a little stronger for it.
- Great Britain does not enter the men's tournament, so England, Scotland, Wales and Northern Ireland never take one of Europe's places: those go to the next-placed nations at the Under-21 finals.

### The national manager's youth sides
- A national manager always runs his nation's Olympic age group: the Under-21s in Europe; the Under-23s in Asia, Africa and South America; the Under-20s in North and Central America and Oceania (whose Under-20 championships are their Olympic qualifiers, so these also play the Under-20 World Championship), plus the Olympic team.
- The job page lists their next matches and the youth squad: tick the players you want (the age limit, plus up to three older players for the Olympics); places left are filled with the best of the rest, always with at least two goalkeepers. Youth players stay with their clubs.
- He can also take charge of the younger sides with a switch on the job page (otherwise the staff run them): the Under-19s (Under-19 qualifying, finals and Under-20 World Championship) and Under-17s in Europe; the Under-20s and Under-17s in Asia, Africa and South America; the Under-17s in North and Central America; and in Oceania the Under-16s (the Under-16 Championship and its qualifying, then the Under-17 World Championship). Each side has its own squad picks and record.
- When two of his teams play on the same day he takes the senior team first, then the oldest youth side; the staff take the rest.
- Their qualifiers and finals are played on the match day screen like senior matches (a match the manager does not take is simulated). The opponent is its own young players if they are in the game, otherwise a generated squad a few points below its senior standard. Players who play earn youth caps and goals; the record is kept on the job page.

### Thin national pools
- While managing a nation with fewer than 35 players within eight points of its standard, the clubs where its players would really be are brought into detail: its own country's lower divisions, and the second divisions of the leagues its players usually move to (by confederation and, in Africa, by language), each with a few of its players, at most 24 clubs; a few of its players also join top-division clubs abroad near its standard. They go back to results level when the job ends. In testing, New Zealand's best 23 rose from about 54 to 65 (standard 64) and Haiti's to 65 (standard 62).

### Fixes
- Importing a save file from the title screen works again (the screens' change handlers no longer run before a game is loaded).
- A friendly the national team had already played was offered again and stopped time moving.

## 25. Tactics depth

His decisions (29 November 2026): formations and styles take time to learn, with a way to train them during the week; add the other common formations; roles only, no individual instructions (they would repeat the roles); three saved tactics; any change can be made at any stoppage but none while the ball is in play; no unhappiness about roles (a player who is playing is happy).

### Formations
15 in all: 4-4-2, 4-3-3, 4-2-3-1, 4-1-4-1, 4-4-1-1, 4-3-1-2 (diamond), 3-5-2, 3-4-3, 5-3-2, 5-4-1, and new: 4-5-1, 4-2-2-2 (box midfield), 4-3-2-1 (Christmas tree), 3-4-2-1, 3-4-1-2.

### Player roles
Two to four for each position, 27 in all. Goalkeeper: goalkeeper, sweeper keeper. Centre-back: centre-back, ball-playing defender, stopper. Full-back: full-back, attacking full-back, inverted full-back. Wing-back: wing-back, defensive wing-back. Defensive midfield: holding midfielder, deep-lying playmaker, ball-winner. Central midfield: central midfielder, box-to-box, playmaker, ball-winner. Attacking midfield: attacking midfielder, playmaker, shadow striker. Wide midfield and wingers: wide midfielder or wide forward, winger, inside forward (best from the opposite flank to his stronger foot), wide playmaker. Striker: striker, poacher, target man, deep-lying forward, pressing forward.
- A role moves the player's weight between defence, midfield, attack and finishing (it moves strength rather than adding it), changes how the team attacks (more crosses from wingers and attacking full-backs, more through balls from playmakers, long balls aimed at a target man) and who makes and takes chances, and some have their own effects: target men win long balls and knock them down; sweeper keepers clean up through balls but are caught out by some long shots; stoppers win headers but can be turned by runners; ball-winners, box-to-box midfielders and pressing forwards tire faster, and ball-winners are booked more.
- Each role shows the player's fit (excellent, good, fair, poor) from his attributes; the staff choose the one that suits him best unless the manager picks another, and a role he does not suit costs him up to 4%. Roles are picked in the line-up and during matches; a substitute starts in the staff's role.
- Tested over 2,500 matches for each: goals about 2.55 a game; no role is better than the others whoever plays it.

### Team style
- Style: balanced; possession (rewards good passers, better chances, tires pressing sides); counter-attack (strong against sides who push up and against possession, needs pace); direct (long balls knocked down by a target man or over the top for quick forwards; skips the press, strong against pressing and possession sides); high press (punishes poor passers, tiring, leaves gaps for through balls); park the bus (very hard to break down, little threat).
- Build-up: play out from the back (better with good passers at the back, ball-playing defenders and sweeper keepers; punished by a press if they are poor), mixed, go long (skips the press at the cost of possession). On losing the ball: regroup (a little more solid) or counter-press (stops counter-attacks, tiring).
- Each choice has a one-line note on match day. Computer clubs pick a style from their squad (good passers keep the ball, quick forwards counter, a big striker goes direct, hard workers press; about half stay balanced), shown on match day.
- Tested over 21,600 matches (each style against each, sides swapped): every style averages within about 0.1 goals a game of the others; real match-ups (direct beats the press and possession by about 0.1 to 0.2, the press loses to direct by about 0.25, the bus gives about 2.0 goals a game at both ends); overall 2.59 goals a game.

### Familiarity and Tactics training
- The team knows each formation and style from 0 to 100 (the current set-up starts at about 80, balanced at 70, new ones at 30 for a formation and 40 for a style). A shape the team knows plays to its level; one it is learning costs up to about 4% (computer clubs know their own at 85).
- Each match adds 4 to the formation and style the team finishes with; everything fades by 0.5 a week. The new Tactics team focus (less attribute development) adds 7 a week to a chosen set-up (the current one or a saved tactic) and 2 to the other saved tactics; the Training page shows how well the team knows each formation and style. A new formation can be learned fully in about two months of Tactics training.
- A new signing takes about four weeks to settle into the team's way of playing (up to 1.5% below his level at first).

### Saved tactics
Three slots, each holding a formation, the roles, the style choices and the sliders; save, name and use them on match day, or switch to one during a match.

### Changes during a match
Changes are made only when the ball is out of play: "Make changes at the next stoppage" lets play run on until a goal, a free kick, a corner, an offside, a booking, an injury, a substitution or a throw-in, then stops for changes (formation, roles, style, sliders, saved tactics, substitutions). Half-time and breaks work as before; touchline shouts can still be given at any time.

## 26. Finding your way: the news digest and search

### What has changed since you last played
- Every news item gets a running number the first time the game looks at it. Pressing any button that plays on (to the next match, the next day, the start of the season, the next week) marks everything up to then as read.
- The home page (club, national team or out of work) then shows "Since you last played: N items" in place of the latest five, under level-4 headings with counts, in this order: Needs your attention (job approaches, players asking for a word, transfer requests, contracts ending, the board), Your club (or Your team: anything naming our club, our players, our nation or "we"), Competitions, International, Around the game. At most 10 items under each heading; the rest are on the News page. With nothing new, it shows the latest few as before.
- The News page starts new items with "New." so they can be found by ear.
- Grouping is by the wording of the item, so it needs no change where news is written. Old saves start with everything read.

### Search
- A Search page in the main menu (also before taking a job). One labelled search box in a search landmark; Enter or the Search button runs it and moves focus to the results heading, which says what was found ("Results for united: 3 players, 91 clubs").
- It looks through every player in the detailed world, every club (full-detail and results-level, in every country) and every competition (league divisions and cups in every country, and the latest continental and international editions). Accents and punctuation are ignored. A whole-name match comes first, then names that start with the search, then names with a word starting with each word searched, then (for four letters or more) names that contain it. Our own club and players come first among equals.
- Results under level-4 headings (Players, Clubs, Competitions), at most 25, 15 and 15, each a link to the player, club, table, cup or competition page, with position, age and club, or country.

## 27. Transfer and squad rules

### League squad list and continental deadlines (our club)
- Players aged 21 and over must be on the league squad list to play league matches: 25 places in the top two divisions, 22 at levels 3 and 4, 26 below (the same limits as before). Under-21s play without being listed. Our club may now sign beyond the limit; the game warns that the new man cannot play league matches until a place is freed.
- The list is on the Transfers page as a group of checkboxes, one per senior player. It can be changed only while a window is open. A new signing goes on it automatically if there is a place (a free agent can take an empty place at any time). Cup matches are not affected.
- Continental competitions: the list closes when the summer window shuts (2 September). Players who join after that cannot play continental matches until the knockout stage (2 February), when the first three newcomers can be added (UEFA's rule). This sits on top of the existing 25-man list A with homegrown places.
- On match day, players barred from that competition are no longer offered in the selects; they are listed under Unavailable with the reason.

### Release clauses (Spain)
- Every contract at a Spanish club has a clause: 5 times his value for a key player, 4 for a first-team regular, 3 for a rotation player, 2.5 otherwise (half as much again for a young player with room to grow), at least £250k. It is shown on the player's page. A new contract sets a new clause.
- A bid at or above the clause cannot be refused: we go straight to personal terms. A rich, bigger club can pay the clause of one of our best players in a window (about a 1% chance a week for each eligible player), and if he wants to go we cannot stop it.

### Add-ons
- A bid can include an add-on paid after 10, 25 or 50 appearances for the buying club. Selling clubs count it at 70%, 50% or 35% of its face value when weighing the offer. Computer clubs' bids for our players sometimes include one (4 in 10 bids over £200k). It is paid once he reaches the number for that club; it lapses if he leaves first.

### Loans with an option or obligation to buy
- When asking to borrow a player we can add an option (the fee must be at least his asking price) or an obligation (at least 85% of it, within our budget). An option lets the owner loan a player a little higher in their plans; an obligation lets them loan almost anyone, and covers higher divisions too.
- An option is taken up from the player's page at any time during the loan; the move goes through when the loan ends. We are reminded four weeks before. An obligation goes through automatically. Computer clubs' loan bids for our players carry an option (about 3 in 10) or an obligation (about 1 in 7); computer clubs take up an option when he would be in their best 14 and the price is fair.

### Solidarity and training compensation
- FIFA solidarity: when a player moves between countries for a fee (or within a country, for training clubs abroad), 0.5% of the fee for each season he spent at a club between 15 and 21 goes to that club, up to 5%, out of the selling club's fee. The selling club keeps its own share.
- Training compensation: a player under 23 who moves abroad at the end of his contract earns each foreign club that trained him a sum for each season there, at the rate for the buying club's category (about £77k, £51k, £26k or £9k a season, from a top division in England, Spain, Germany, Italy or France down to the lower levels).
- Only clubs in full detail are paid. English tribunal compensation for under-24s stays as it was.

### B teams
- Reserve sides play in the pyramid in Spain (five, "B"), Germany (four, "II"), Portugal (three, "B") and the Netherlands (four, "Jong"). They must play below their first team and no higher than level 2 (level 3 in Germany). A B team that finishes in a promotion place stays down and the next club goes up; if its first team is relegated to its level, it goes down. B teams do not enter the national cup.
- New worlds create them from the smallest clubs at the lowest level; older saves get them at the next season's end. Moving players between a club and its B team: section 29.

### The SuperDraft (North America)
- Played when the North American league is in full detail (a career there, or its clubs brought in for scouting or national teams). In mid-December about 100 college players (aged 20 to 22, rated about 50 to 62, mostly American and Canadian) are listed; in mid-January three rounds are drafted in reverse order of the last season's record.
- On the Transfers page of a club in that league: our draft order, our draft list (add and take off from the list or the player's page, Move up to reorder), and the eligible players. We take the highest player left on our list, then the staff's choice; clubs with full rosters (30) pass. Picks sign one- or two-year deals; undrafted players leave the game.
- Draft players cannot be signed as free agents or bought by computer clubs before the draft.

### Fixed along the way
- Computer clubs could buy a player still in another club's academy, leaving him in two squads (and later crashing the game when he retired). They no longer can, and a signing now always takes him out of the academy.

## 28. More club depth

### Team talks
- Before kick-off (on the match-day page) and at half-time or an extra-time break (in the changes panel): no talk, keep calm, encourage, demand more, or praise. The effect lasts until the next talk and moves the whole side by up to about 1.6% either way (the strength multiplier behind every unit).
- None is right every time. Before kick-off: encouragement suits underdogs, demanding more suits favourites with professional players, calm suits big ties and nervous squads, praise only a happy squad. At a break: praise when winning and it backfires when losing; demanding more works when losing if the squad is professional or has a strong leader, and annoys a winning side; encouragement is the safe middle; calm helps a lead. An unhappy squad (atmosphere under 40) takes anything but encouragement badly. Hot-headed squads react more either way, and there is always some luck.
- The reaction is announced and added to the commentary ("The players respond well", "take it on board", "little effect", "falls flat").

### Squad meetings
- On the Dressing room page, once every four weeks: raise standards, back the players, or clear the air. Raising standards works when morale is slipping and the captain or leaders are professional, and annoys a squad that thinks it is doing well. Backing the players lifts morale unless the atmosphere is very low. Clearing the air can ease each unhappy player's mood by a step (more likely if he trusts you and has no promise pending), and wastes everyone's time if nobody is unhappy. The result goes in the news.

### Press questions about unhappy players
- When one of our players is unhappy or has asked to leave, the press may ask about his future (4 in 10 press conferences): backing him buys four weeks before he gets any worse; "nobody is bigger than this club" pleases the squad a little but makes him unhappier and may bring a transfer request; refusing to discuss it buys two weeks.

### Computer clubs' unhappy players
- Each week a player at a computer-run club who has outgrown it (ambitious, not very loyal, about 10 above the club's strength) or a regular left out of their best 16 may become unsettled (at most two at a club). After four weeks he may hand in a transfer request, and his club may list him; his asking price is already 15% lower with a request in. After about seven months it may blow over.
- Shown on his page ("Reported to be unsettled", "He has handed in a transfer request") and in transfer search results. Taking over a club brings its unsettled players with it.

### Opposition instructions during the match
- At any stoppage (and at breaks) the changes panel lists the opposition's players on the pitch with the same instructions as before kick-off, still at most three at a time. Changes apply when play restarts.

### Free-kick routines
- A new set-piece choice for free kicks in range: mixed (shoot about 3 in 10, as before), shoot when in range (more than half, slightly worse chances on average), cross into the box (rarely shoot, slightly better shots when they do), or work it short (most worked short like a short corner). Computer clubs have a style of their own. Over 3,000 test matches each, none changes our goals by more than the margin of error.

## 29. B team moves, more add-ons, and North American roster rules

### Our B team
- While we manage a club with a B team, the B team is in full detail (even in the regional leagues below the national divisions) and a B team tab appears on the Club page: its league and position, a select to send one of our players down, and its squad with a button on each player.
- Players under 23 move between the sides at any time; older players only while a window is open. A player we send down stays ours: we keep paying his wages (the B team does not), he plays its matches, computer clubs cannot buy him from it, and it cannot release him. Everyone we sent down comes back in the last ten days of June, before contracts run out.
- Promoting one of the B team's own players makes him ours on his current contract (no fee). Player pages carry the same buttons.
- When we leave the club, players we sent down come back and the B team returns to results level.

### Add-ons that depend on promotion or caps
- Besides 10, 25 or 50 appearances, an add-on can be paid if the buying club is promoted (while he is there), or when he wins 5 or 10 senior caps after joining.
- The selling club weighs each by how likely it looks: promotion is worth nothing from a top-division buyer and about a quarter to a third otherwise; caps are worth more for a good young player or one who already has some. Computer clubs' bids use all six kinds.

### North American league: salary budget, designated players, allocation money, trades
- For clubs in that league in full detail. The 20 best-paid players count their yearly pay against the salary budget (from the league's figures: $6.4 million in 2026, then growing), each up to the maximum budget charge ($803k in 2026). Up to three designated players count the maximum whatever they earn. Anyone else paid more than the maximum must be bought down to it with allocation money.
- Allocation money: about $2.9 million a year for every club, arriving in January; unused money carries over. Buy-downs last until the next January. Half of a fee from a sale abroad (up to $3 million) is turned into allocation money.
- Signing a player or agreeing a new contract: the game uses a free designated place, then allocation money, to fit him in; if neither is enough, the league will not register him and says why. Computer clubs keep themselves within the rules each January.
- Clubs in the league do not sell to each other for fees (for us or computer clubs). Trades instead: on the Transfers page, choose a club, then a player to give and/or get and any allocation money each way. The other club accepts if it comes out ahead on value (a margin of 8% of what it gives up, at least £25k), and our side must stay within the rules with the incoming player.
- The Transfers page shows the budget, room, designated places, allocation money, and a table of the 20 budget charges with buttons to designate a player, remove the status (only if the rules still hold), or buy him down by an amount you choose.

## 30. The rest of the roster rules, MLS Next Pro, and computer clubs' squad lists

### North American league (clubs in full detail)
- Roster: at most 30 players, counting players sent to the club's Next Pro side (they stay on the roster and on the salary budget). A full roster cannot sign anyone, for us or computer clubs.
- Supplemental places: up to 10 players who do not count against the budget: homegrown players (two seasons or more in the club's 15-to-21 training years) paid no more than the maximum charge, and Generation players (the first four picks of each SuperDraft, until that first contract ends). Everyone else counts if he is among the 20 best-paid of the rest.
- U22 Initiative: up to three players aged 22 or under when they join count a reduced charge ($200,000 if 20 or under, otherwise the maximum charge) until the year they turn 25. When a young signing would cost more than the maximum, the game uses a free U22 place before a designated place or allocation money.
- International slots: eight each to start, and they can be traded (with or without players or allocation money). A trade is refused if either club would have more international players than slots. Clubs count a slot as worth about £150k when weighing a trade.
- Waivers: a player released while under contract (by us or a computer club) goes on waivers for three days. Clubs in the league can claim him; the club with the worst record wins and takes over his contract, and his old club gets back what it paid to release him. Computer clubs claim a player who would be in their best 18 and fits their budget. Unclaimed, he becomes a free agent. On the Transfers page (Waivers) and on his player page, with a button to claim or withdraw a claim.

### MLS Next Pro
- A new league in the world: 32 clubs in Eastern and Western Conferences on the same calendar as the league above, closed (no promotion or relegation), with eight-team conference play-offs and a final. 28 are second teams of the league's clubs ("<club> II", in the same town); four are independent. Older saves get it when loaded.
- Its second teams use the B team rules (section 29): while we manage a club with one, it is in full detail and appears on the Club page's B team tab. Players we send there stay on our roster and budget.
- Next Pro's own roster rules: section 31.

### Computer clubs' squad lists
- A computer club with more seniors than league places (after a loan comes back, a player turns 21, or a signing outside a window) no longer releases the weakest straight away. Outside windows it keeps them off its league list (its best players are registered) and they cannot play league matches; in a window it chooses its list again and releases any still over the limit.
- The North American league has no 25-man list: its 30-man roster takes its place.

## 31. Re-Entry Draft, buyouts, cash trades, Next Pro rules, and the Open Cup

### Re-Entry Draft (North American league)
- When contracts end (1 July here, after the season), players aged 22 to 34 with at least a year at a club in the league go into the Re-Entry Draft instead of free agency.
- Stage 1, a week later: clubs pick in reverse order of the table, one at a time; a club that passes is out of the stage, which goes on until everyone has passed. A pick joins at his last wage. No club can take its own former player.
- Stage 2, a week after that: the same with those left, but the pick only gives the club seven days to agree terms (computer clubs sign at once at his asking terms). A club can take its own former player only after every other club has passed.
- Anyone left becomes a free agent. Computer clubs pick a player who would be among their best 16, with at most one better player in his position, if he fits their budget.
- On the Transfers page (Re-Entry Draft): the eligible players with their stage, date and last wage, our ordered list (add and take off from the list or the player's page), and any rights we hold. We take the highest player left on our list when it is our turn, or pass. Rights from Stage 2 show on the player's page with an Offer him a contract button.

### Contract buyouts
- Up to two a calendar year, from the player's page. We pay everything left on the contract, he leaves at once as a free agent (no waivers) and stops counting against the budget. Releasing him instead puts him on waivers and costs half.

### Cash in trades
- Since 2025 the real league lets each club bring in two players and send out two a year in trades that include cash. Here: a trade can add cash one way, paid for a player; the payer's cash counts against its salary budget for the year (so it needs that much room), and half of cash received becomes allocation money. The other club weighs cash at face value.

### MLS Next Pro's own rules
- Rosters of up to 35, no salary budget and no age limits (as in the real guidelines). Seven international slots per club, which can be traded. Our Next Pro side can take up to 35 players.

### US Open Cup
- Next Pro's independent clubs (not the second teams, which the real cup leaves out) now enter, in the first round with the USL's lower clubs; Canadian clubs stay out.

## 32. Choosing the first club

- A new manager's first job is at a club no stronger than a typical side in England's National Conference (level 5): its team rating must be no higher than the average of the National Conference clubs (about 47 since leagues were set to their real strength (section 34)).
- In England, the offers come from the National Conference, as before. Abroad, any club in a league that is played out (not the regional feeder leagues) whose rating is at or below that line, at any level; B teams are left out. Weaker clubs come up more often.
- The country list on the start screen only offers countries with at least one such club, and says how many. The North American league, Germany, Portugal, the Netherlands, Mexico, Australia and New Zealand and the UAE usually have none, so a career there has to be earned. Each offer shows the club's level and team rating.
- A club's rating in full detail is worked out from its real squad and can come out slightly differently; clubs that come out clearly above the line (by more than 2.5) are left out of the offers.
- Later jobs are not limited this way: they depend on reputation, as before.

## 33. The rating scale

- Ratings of 70 and above are unchanged. Below 70 the scale is stretched by a fifth (new = 70 minus 1.2 times the distance below 70), for players' attributes and ratings, clubs' team ratings and reputations, every level's target rating and spread, national teams' expected squad ratings, and SuperDraft prospects. The weakest leagues now sit at about 15 to 25 (Andorra's second level about 16, San Marino and Gibraltar about 22), England's National Conference about 52, its feeder leagues about 45; the top leagues (about 74 to 78) and the best players (up to the low 90s) are where they were.
- Older saves are converted when loaded (save version 12): each player's attributes move down by the change in his rating, and clubs' ratings and reputations are rescaled.
- The match engine narrows gaps below 70 again (by half) when it compares sides, so results stay believable: in 600-match tests, San Marino clubs against each other score about 2.9 goals a game, National Conference sides about 2.8, top-flight sides about 2.4, and a top English side beats a San Marino side by about 7 to 0 on average (before this change the engine gave about 14, and weaker leagues scored more than stronger ones).
- Everything that compares ratings with each other (scouting, transfers, unhappiness, first jobs) works on the new scale unchanged.

## 34. Leagues at their real strength

- Every level of every league now takes its target rating from how strong the league really is (js/data/strength.js): the Global Football Rankings league table of 28 November 2026, which rates every club in the world on one 0-100 scale from its results. A league rating G becomes a level's target team rating as 76 + 1.04 x (G - 90.9), which keeps England's Premier Division where it was.
- 106 levels come straight from that table. Leagues it does not list (mostly smaller European, African, Asian, Caribbean and Central American leagues, MLS Next Pro, the USL's third level) are estimated and marked in the file; levels without a rating keep the gap to the level above that they had before, and feeder leagues the gap below the lowest level.
- What changed most: the other big-five leagues sit about 5 below the Premier Division (about 71 rather than 77), as the table has it; England's Championship now outranks most top divisions; MLS, Liga MX, Norway, Poland, Czechia, Colombia and Ecuador rose into the top 20; Saudi Arabia, Turkey and Japan fell. England's National Conference is about 47, and the weakest leagues (San Marino, Gibraltar, Andorra) about 24 to 25, with their regional levels down to about 15.
- National teams' expected squad ratings climb more slowly above an Elo of 1800, to match the best squads the leagues now produce (Spain about 81, Argentina and France about 79 to 80, Brazil about 77).
- Saves convert when loaded (save version 13): clubs move by the change in their level's target, and players at clubs in full detail move with their club.


## 35. Manager abilities (built)

The manager gets better at the job over a career, not just better known. Reputation decides who will hire you; abilities decide how good you are once there.

### The abilities
Twenty-one abilities, each rated 1 to 100 and always shown on the career page in plain words with the number:
- Coaching: Attacking, Defending, Goalkeeping, Fitness, Set pieces.
- Development: Youth development, Tactical teaching (how fast formations are learned).
- Matchday: Reading the game (how much in-match changes help, and how good the assistant's advice is), Motivation (team talks).
- People: Man management (talks and promises), Discipline, Media handling (press conferences and board pressure).
- Recruitment: Judging ability, Judging potential, Negotiation. With a national team, Recruitment decides how often dual nationals choose our country (it tilts the existing choice rule in dual.js).

- Styles: one ability for each of the six team styles (Balanced, Possession, Counter-attack, Direct, High press, Park the bus). Build-up and counter-pressing get no abilities of their own.

The same abilities apply at clubs and with national teams. Abilities never go down. Other managers' abilities are never shown.

### Style abilities
A style ability does two things: the team learns that style faster (Tactical teaching now covers formations only), and the style works a little better on the pitch, a small edge on top of how well the players know it. A style ability grows by playing that style in matches and training it in Tactics weeks, and can also be raised with XP and courses. Licences set its ceiling, as for the Coaching abilities.

### Hiring by style
A club with a known style of its own (any but Balanced) prefers a manager who is good at it. In hiring, his ability in that style counts for or against him as reputation in the board's eyes: one point for every 10 above or below 50, up to five either way, alongside the existing language rule. Vacancies and approaches mention the club's style so you know what they are looking for.

### Abilities and staff
Where a staff role covers the same area (attacking, defending, goalkeeping and fitness coaches, head of youth development, chief scout for both Judging abilities), the effect uses half the staff member's rating and half the manager's. Abilities with no matching staff rest on the manager alone. A staff member rated higher than the manager in his area makes the manager's ability there grow faster, so the staff budget also develops the manager.

### Growth
- Use: doing a thing trains the matching ability (a training-focus week, in-match changes, talks, press conferences, transfer deals), with smaller gains the higher the ability.
- XP: earned from matches (more for wins), beating the board's target, promotions and trophies; spent on any ability, each point costing more the higher the ability.
- Licences: each raises the ceiling on the Coaching and Development abilities (none 40, C 55, B 70, A 85, Pro 100) and gives +5 to them when earned.
- Courses: short paid courses, each raising one ability.
- Only one study at a time: a licence, language lessons or a course.

### Reputation
Reputation is half the ability average and half standing. The ability average counts the 15 core abilities plus the manager's best two style abilities, so a specialist is not dragged down by styles he never plays. Standing is the old results-based reputation number: it still moves with results against expectations and still drifts down while out of work. Computer managers get abilities generated to match their reputation, and their abilities work on their teams the same way.

### Languages
Not speaking the language where we manage weakens talks, Motivation and Tactical teaching there: 75% strength with none of it, rising smoothly to full as lessons progress.

### Starting backgrounds
Chosen on the new career screen, then a small pool of extra points to spend:
The manager also picks one style to start strong in, whatever the background.
- Former pro: strong Motivation, Media handling and Discipline; weak Recruitment and Youth development.
- Academy coach: strong Youth development, Tactical teaching and Judging potential.
- Scout: strong Judging ability, Judging potential and Negotiation.
- Coach educator: strong Coaching and Tactical teaching; weak People abilities.
- Sunday league: level across the board but low, with the biggest pool of extra points.

### Size of the effect
All else equal, a manager averaging 90 gives roughly a 5 to 8% edge over one averaging 20. Player quality still matters most. No save conversion is needed.

### As built
- Code: js/ability.js holds the abilities, backgrounds, growth, XP, courses and effects; the career page shows them in six tables (one per group) with a Raise button each, and the course picker. The new career screen asks for a background and the style you know best; the background's starting points come as XP to spend once you have a club (40, or 80 for a Sunday league coach).
- Starting values: 24 in each core ability and 15 in each style, +18 in the background's strengths (+12 for a coach educator) and -8 in its weaknesses; Sunday league coaches start at 22 everywhere (18 in styles). The chosen style gets +25. Standing starts at 12, so a new manager's reputation is about 19 to 21.
- Growth from use: a training focus week (+0.1 to its ability; Tactics also trains the current style), every match managed (reading the game, discipline, tactical teaching, the style played), player talks (man management), team talks (motivation), press answers (media handling), completed transfers in or out (negotiation), scouting reports (judging ability), youth intakes (judging potential), and a little each week in goalkeeping, youth development (with an academy) and set pieces (with routines set). Gains shrink as an ability rises. A staff member rated above you in his area adds growth in proportion to the gap.
- XP: 3 for a win, 2 for a draw, 1 for a defeat; 15 for meeting the board's target, 15 for promotion, 20 for a title; national teams: 10 for qualifying, more for doing well at finals, 25 for winning one. A point costs 1 XP plus 1 for every 15 the ability already has.
- Courses: six weeks, +4 points, costing about 400 plus half the square of the ability (about 700 at 25, 2,200 at 60).
- Effects: style ability changes team strength by up to 2.5% either way (50 is neutral); reading the game up to 2% in the second half; set pieces scale corner and free-kick success from 0.88 to 1.12; discipline scales card chances from 1.15 to 0.85 and moves dressing-room harmony a few points; motivation scales team talks (good words up to 1.4 times as strong, bad ones down to 0.6); man management adds or takes up to 0.15 on every chance in a player talk; media handling scales press answers the same way as motivation and softens the board's weekly worry when results are behind target; negotiation moves asking prices, wage demands and what buyers will pay by up to 8%; judging ability narrows estimates of unscouted players; judging potential and the head of youth (half each) set how close academy potential guesses are; youth development (with the head of youth) speeds the growth of players aged 21 or under by up to 6%; tactical teaching and the style abilities set how fast formations and styles are learned (0.6 to 1.4 times). With a national team, negotiation wins over up to 45% of the dual nationals who would otherwise pick the other country.
- Computer managers get abilities made from their reputation (about 0.85 times it plus 8, with spread) and a favourite style; a club's own style is the one the game already works out from its squad.

## 36. Star players, club money and clubs abroad (balance, part 1)

Long runs (23 seasons in England, 14 in Scotland, five countries side by side) showed three problems: the best players faded away (35 rated 85 or more at the start, none after about 15 seasons), top clubs piled up money (a typical Premier Division club went from about 80 million to 2 billion pounds), and clubs abroad were never paid league gate money, so nearly all of them fell into debt and their leagues lost strength.

### Players
- Potential at intake: a youngster's potential is centred about 3.5 below his club's level, with a spread of 5, so most fall a little short and a few beat it. Academy quality (0 to 20: 60% youth facilities, 40% head of youth development blended with the manager) lifts the whole intake when it is better than usual for the level (up to 5 points), and sets the chance of a potential superstar: 0.045% times 1.21 to the power of the academy quality (about 1 in 1,000 at a poor academy, 1 in 150 at a typical top-division one, 1 in 45 at the very best). A superstar's potential is 84 plus a long tail (about 1 in 10 reach 90), never more than 30 above his club's level. A news item says when the coaches think an intake has one.
- Training: the level a player can reach is his natural potential plus his club's training edge, from about 3 below (poor training ground and coaches) to about 4 above (the best), half training ground and half coaches. Players aged 26 to 29 still move slowly toward that level. In tests, identical 17-year-olds with potential 70 peak at about 66 with poor training and about 72 with the best, in every country tested.
- Potential no longer rises when a player's rating passes it.
- Each level of each country is measured against its own real strength (levels.js), never against England's. A level that drifts takes in slightly better or worse youngsters, and players aged 25 or under get a nudge of at most one point a year. The old correction, which took up to four points a year off every player in a level, including clubs abroad, is gone.
- Reputations abroad drift toward the club's own league's strength rather than the nearest English level's.
- Players far better than a small club rarely drop that far: computer clubs below a level of 60 only sign players at most 4 to 6 points above their need. Computer clubs only take on training compensation they can afford, and the top divisions of smaller countries are in the lower compensation categories.

### Money
- Running costs at the top two levels rose to real levels (29% and 24% of income). Players ask rich clubs, ours included, for more (up to 1.5 times the going rate, from how far the club's wage budget goes). Rich computer clubs bid more often in windows, look to improve their weakest position, and pay up to a quarter over the asking price.
- Year end at every club in every country: the board keep a reserve of 40% of a year's income. Of anything above it, half (at most half a year's income) is added to next season's transfer budget, 15% (at most a tenth of income) to wages, 15% is set aside for building work, and the owners take the rest. The Finances page explains it, a news item gives our club's figures, and the accounts have a Paid to the owners line.
- A board short of money tightens the wage budget (to 92% with under a tenth of a year's income in the bank, 80% in debt). Clubs abroad use their own wage shares (62% at the top, less lower down), with no parachute money.
- Computer clubs only build facilities up to what a club of their standing would have.

### Clubs abroad
- League and cup matches abroad pay gate receipts (spread over the number of home games a season there has), move the supporters' mood and, for league matches, the board's confidence. Our own matches abroad now count for the manager's record, experience points and abilities, as in England. League prize money is paid at the end of each season abroad, and continental prize money goes to clubs from every country. Clubs only partly in detail, or below the levels their country plays out, receive their gate money weekly.
- England's season now ends on 1 June even when our club abroad, or English clubs in continental qualifying, have matches to come. Before, while managing in North America, England's season could run a year late and a cup tie could crash the game.

### Results (long runs)
- England, 25 seasons: 30 to 48 players rated 85 or more at any time, 2 to 9 rated 90 or more; each level within about 2 points of its target; a typical Premier Division club keeps about 75 to 90% of a year's income in the bank, with wages at about 55 to 63% of income.
- Abroad (the USA, Mexico, Saudi Arabia, Morocco, Japan, Scotland, San Marino): money healthy at every level tested, wages at 45 to 75% of income, leagues within about 3 points of their targets (San Marino 3 above after ten seasons; it was 13 above before the signing limit).

### Saves
- Save version 15. Youngsters' potential (25 and under) above their club's level comes down by about half the difference, except at our own club. Computer clubs' balances are trimmed to at most 80% of a year's income. Clubs abroad short of money (they were never paid their gates) have their balance restored to a quarter of a year's income, our club included, with a news item.

## 37. Records and awards

- Our career (Records and awards page): totals in every competition (club and national team), trophies and promotions, longest winning and unbeaten runs, biggest win and heaviest defeat, most league points in a season, best finish in each league, firsts (win, trophy, promotion, continental and international match), highest reputation, and our awards. News at the 100th, 250th, 500th, 750th and 1,000th match and for new personal bests.
- Club records, for clubs we have managed only, counted from when we first arrive: biggest win, heaviest defeat, record home crowd, record fee paid and received, best league finish, top scorers and most appearances. News when one is broken.
- Players: clean sheets are counted; each summer a player's season goes into a season-by-season table on his page (club, games, goals, assists, average rating, clean sheets); career assists are counted.
- League awards, in every league played in full: Player and Manager of the Month (news only for our league), and at the end of each league's own season Player of the Season, Young Player of the Season (21 or under), top scorer, best goalkeeper (clean sheets), Manager of the Season (finish against expectation, with a bonus for the champions) and Team of the Season (4-4-2). Players are judged on average rating, goals, assists, clean sheets for goalkeepers and the team's finish, with a small weight for ability; they need to have played at least 45% of the most games played (60% for monthly awards).
- World awards each year: shortlists of three on 20 November, winners on 15 December: World Player, World Young Player (21 or under), World Manager and World Team of the Year. Ability counts most: only players rated 77 or more (66 or more for the young award) are considered, each point of rating is worth 0.6, and performance counts in proportion to the strength of the player's league (nothing below a league rating of 55, in full from about 75). Trophies won in the last year add to the score (league titles and cups weighted by league strength, continental and senior international trophies by competition). The World Manager needs real silverware.
- Effects: winners' morale rises and they are worth a little more and ask a little more (prestige, up to 15%, halved each summer); our manager awards give XP and a little reputation.
- Hall of fame: players who won a world award or Player of the Season in a top division, when they retire.
- Trophy record: every country's league champions and main cup winners, England's division champions and cups, continental and senior international winners, kept for about two years.
- Our own matches count for our records however they are played: on the match day screen, as an instant result, or simulated.
- Simplifications: world awards can only consider players who exist in full detail (England, the country we manage in, the top divisions of our confederation and scouted clubs); a player who moves mid-season has the whole season under his new club.

## 38. Commentary

- Bigger phrase banks (about 750 different lines across 46 test matches, against about 200 before; 80% of lines now come from about 200 wordings, against 40), and a line is not reused for the same kind of moment until several others have been.
- Context: the score (equalisers, comebacks, leads, routs), the clock (early goals, late winners and equalisers, stoppage time), the stakes (finals, semi-finals, continental knockouts, title races and relegation fights near the end of a season, derbies between clubs in the same town or within 25 km) and the crowd (the attendance at kick-off, a full house erupting, the away end, a restless home crowd).
- Players: hat-tricks and braces, goals on a debut, a first goal for the club, scoring runs, a season's tally, a goal against a former club, young players and the captain. Full names on first mention, surnames after, and now and then a nickname or a description (the captain, the 19-year-old, the big centre-back, the veteran, the left-back...).
- Big chances from open play are usually described from the start of the move (who won it, who carried it, down which side), in the same line.
- Goals, saves and misses in more detail: which foot, the distance, volleys, tap-ins, chips, rounding the keeper; the woodwork, fingertip saves and clearances off the line.
- New moments: about 6% of open-play goals from crosses, through balls, cut-backs and knock-downs are ruled out for offside (the chance of scoring is raised to match, so goals per match are unchanged); penalty appeals waved away; a fouled player carrying on; sustained pressure.
- About 15% fewer lines: fewer filler lines (some replaced by the crowd and the touchline), and not every speculative shot or clearance is described (they still count in the stats).
- Half-time and full-time summaries: who has been on top (possession and shots), the goals, and the standout player or player of the match.
- Sounds: a bigger roar for late or decisive goals, hat-tricks and big moments in finals and derbies; groans for the woodwork and disallowed goals; boos for a straight red card.
- Your players' names can be changed on their pages, with a nickname for the commentators, or an option to always use their name.

## 39. Saving safely

- A failed autosave is announced once (with the reason in plain words: out of space, storage unavailable, or refused), and a warning stays at the top of the Home and Save and load pages until a save works again, which is announced too. Manual saves, loads and save-file exports say when they fail.
- A full device aborts the storage transaction rather than failing it; saves used to hang silently then. Both are now caught.
- The game asks the browser to keep its saves even when the device is short of space.
- National team managers can save to their own slots too (the buttons were only shown to club managers).

- The home page only goes straight to match day when our next match is within a week. Before, it did so for any next match, so on 1 July the only button led to the first league match in August and pre-season (and any long break) was skipped in one go. Now the weeks before can be played one at a time for training and transfers, at home, abroad and with a national team.

## 40. Starting a career: the offseason and picking a club

- A new world begins on 1 June 2026, not 1 July, so a career in England or any other autumn-to-spring country has the whole summer ahead of it. A few seasons that end in June are finished first.
- A career starts at the beginning of the chosen country's offseason. Countries that play inside one calendar year (Ireland, Iceland, Finland, Sweden, Estonia, the Faroe Islands, Lithuania, Belarus, Brazil, China, South Korea, Uzbekistan, Zimbabwe, Canada, the USL and others) are in mid-season on 1 June: the season is played out first, with the whole world, and the career starts when it ends.
- Leagues that finished in April or May start on 1 June, the first day of the game's world.
- Picking a club: lists for continent, country, division and club, instead of four offers. Choosing a continent or country only redraws the lists below it; Show clubs prepares the country, so arrowing through the list never sets off a long wait.
- Every country is prepared from a copy of the same new world, so looking at one never changes another. The copy is dropped once a job is accepted. See `js/start.js`.

## 41. Fixtures, corners, penalties, table lines and board targets

- **Home and away:** every league's rounds are built in an alternating pattern and kept in that order (`js/fixtures.js`). Clubs get at most two home or two away league matches in a row, three or four at most in leagues that split or in the North American league. Cup postponements can still move single matches. Seasons already under way keep the fixtures they have.
- **Corners:** about eleven a match for both teams together.
- **Penalties:** always 0.78 expected goals, whoever takes them and whatever the tactics. About 78% are scored at every level (the taker against the keeper moves it a little). Shootouts do not count.
- **Table lines:** `js/places.js` works out what each place leads to from the same access lists that fill the continental competitions. The table has labelled lines between the bands and a list of them above it. Cup places wait until the cup is won, then pass down the league if the winners are already in.
- **Association rankings** now settle places a season ahead, as in reality, so a league's continental places do not move during its season.
- **Board targets:** an exact league place for every club, and for ours a round to reach in each cup and continental competition, from how strong we are among the clubs in it. Reaching a target raises the board's confidence at once; going out short of it lowers it. `js/board.js`.

## 42. The match engine, rebuilt (December 2026)

### Decisions
- Tactics matter, above all between even sides. A top side beats a lower-division one most of the time, but a plan that suits the underdog gives it a better chance.
- System knowledge is held by each player, not the team.
- Our own players react to the score only slightly by themselves; real changes are the manager's.
- The assistant offers short advice during a match, which can be switched off. A better assistant gives better advice.
- A scouting report before each match gives the opponents' style, strengths and weak spots.
- The goalkeeper goes up for late set pieces by himself, only when one or two goals down, never three or more, and can be told to stay back.

### How a match plays
- About two possessions a minute. Each starts deep, in midfield, or where the ball was won, and has to get out from the back (or go long over it), through midfield, and past the defence on the right, the left or in the middle. Each step compares the players in that area. Attacks lean towards the side where the opponents are weakest.
- A lost ball can become a counter-attack: more likely when the side that lost it had men forward or a high line, and when the other side is quick or plays on the counter. A ball won near goal by the press is a chance at once.
- **Nothing is judged against a fixed standard** (rule set 23 December 2026). Every check compares the two sides: what one player is trying, against whoever is trying to stop him. There is still luck, but never a test that looks at one player alone. New checks must follow the same rule.
  - `Q` in `match.js` lists the skills of each area of the pitch (building up against the press, midfield against midfield, attack against defence in each lane).
  - `DUEL` lists the man-against-man contests, with the skills on each side: a cross against the man closing it down, the final pass against the man reading it, dribbling past a man, running in behind him, finding space in the box, rising above him, a corner against the markers, a loose ball, a mistimed challenge (fouls, cards and penalties), and own goals.
  - `EVEN` allows for different skills running at different levels, so that a duel between equally rated players is an even one at any level.
- A chance is decided in two steps. First, does he get free of his marker: by his pace, dribbling, movement or leap, or because the ball he is given beats the defender? That sets how good the chance is and how likely a block is. Then the shot against that goalkeeper.
- Goalkeepers: shots against reflexes; the power of the shot against his handling; his command of the area against the delivery and the men attacking it; his kicking against their press, their back line or how fast they get back; the offside line's timing against the runners'.
- Things that are not contests stay as they are: which player is involved, tiredness, injuries, a manager's or assistant's own judgement, and luck such as the woodwork.
- Tiredness takes the legs first (pace, strength, work rate), then the touch.

### Systems
- Each player has a value from 0 to 100 for each formation and style (`p.tk`, `js/familiar.js`). A player who barely knows the system plays about 12% below his level.
- Matches teach those who play most, the Tactics focus teaches everyone, and everything fades slowly. About two months from new to well known. Similar formations and styles share knowledge.
- Computer clubs keep a system (`club.sys`) until a new manager changes it, and then learn it in the same way.
- Older saves keep what the team already knew.

### Tactics
- Mentality: more chances, but fewer men back. Between even sides every setting earns about the same number of points; very attacking brings about 3.6 goals a match against 2.3 for very defensive. Against a much weaker side attacking pays; against a much stronger one it backfires. Everyone forward with a deep back line leaves a hole in midfield.
- Offside trap: learned separately, from use. Untrained it costs goals; learned, with alert defenders, it catches nearly twice as many.

### Match-ups (`js/matchup.js`)
- What two plans do to each other, added to the man-against-man contests. The winner of a match-up between styles earns about 1.5 points a match, the loser about 1.24.
  - Possession beats park the bus and direct. Counter-attack beats possession and high press. Direct beats high press and counter-attack. High press beats possession and balanced. Park the bus beats counter-attack and direct. Balanced beats park the bus.
- Width: wide stretches deep and narrow defences; narrow goes through a wide side and in behind a high line. Tempo: fast catches high lines and attacking sides; patient draws out a press but lets a deep side settle. Build-up: long beats a high press or line, not a deep one; short needs time on the ball. Counter-press works against sides that break, not against long balls.
- Plans that hang together do a little better, and contradictory ones worse: pressing high in front of a deep line, a high line with nobody pressing, patient play with everyone forward, or a formation with nobody out wide told to stay narrow.
- `X.base` holds small corrections, from the tournament, that keep every choice level on average. After changing anything tactical, run a tournament again and set them afresh.
- The scouting report names the styles that trouble the opponents and those they cope with.

### Discipline, injuries, game state
- About 4 yellow cards a match, and a red about every 9 or 10 matches. Booked players foul less and more carefully. Ten men from kick-off between even sides earns about 0.65 points a match, from the hour about 1.05.
- Injuries are half as common, in matches, training and national team matches. About 8 a season for each club, against 15 before.
- Computer managers make four or five substitutions, shut up shop with a lead, chase when behind, play for a point when outclassed, double up on a side that is hurting them, and reshuffle after a red card. Those who read the game better act sooner.

### Goals
- Own goals about 1 in 40 goals. Assists on about 70% of goals.
- Rebounds from parries, blocks and the woodwork: a race between the players in the box, for up to three shots in one attack. Expected goals for one attack never add up to more than one. About 6% of goals.
- Corners: about 10 or 11 a match, roughly 3% to 4% of them leading to a goal, rebounds included.
- Goalkeepers: a goal about once in 1,000 matches, and an assist from a long clearance about once in 200. With the keeper upfield, a cleared ball can end in an empty net.

### Balance (24,000 matches at every English level)
- 2.76 goals and 2.73 expected goals a match, 44% home wins, 24% draws, 22 shots, 3.7 offsides. Each English division averages between about 2.65 and 2.85 goals: before every check became a contest, the lower ones scored less because they were measured against a top-flight standard.
- Tactics were balanced by tournament (23 December 2026): random set-ups against random set-ups at equal strength (15 formations and 29,160 combinations of instructions, 437,400 in all), then the 120 strongest predicted ones replayed about 3,300 times each with fresh matches. The final round was 830,801 matches.
  - An average set-up earns 1.36 points a match. Each formation, style and instruction averages between 1.34 and 1.38 against the field.
  - The best set-ups found earn about 1.55, and the 120 strongest average 1.47. Before this work they were about 1.65 and 1.61.
  - The stronger side wins about 55% of matches with a 5-point rating advantage, 73% with 10 and 94% with 20 (top-flight level; gaps count for less lower down).
- The numbers to adjust are in `K` at the top of `match.js`.

### Every country and level (23 December 2026)
- Tested on the live engine: all 121 league systems (184 divisions), all 217 national teams, clubs of different countries against each other, and ratings from 20 to 90. Goals average 2.68 a match worldwide and between 2.65 and 2.72 in every band of ratings.
- Matches that are not played by the engine (leagues that are not being followed, their cups, and continental ties between clubs without squads in the game) use `clubGoals` in `comp.js`, fitted to the engine and limited in a hopeless mismatch. Before, it made rating gaps count far too much, with scores up to 30-0. **If the engine changes, fit it again**, so that a league behaves the same whether or not it is being followed.
- National teams use their own scale (`eloStr`) and formula, which already agreed with the engine.

## 43. Every player in the world (December 2026)

About 65,000 players at every club in a level that is played out, about 2,800 clubs in 121 countries, outside full detail (`js/track.js`, screens in `js/playersui.js`). Clubs in the regional leagues below have no squads.

### Decisions (Christopher, 23 December 2026)
- Players move clubs, age, improve, decline and retire everywhere, and a team's strength comes from its real players.
- Wages follow skill, clubs have real budgets, and squads stay realistic.
- Clubs can rise and fall freely. Whole leagues drift slowly, by about five points either way.
- Money trouble brings forced sales and a signing ban, with points deducted only for serious, lasting debt. Clubs never fold.
- Rich owners take over one or two clubs a season in the whole world, always reported.
- Wages at other clubs are estimates until the player is scouted.
- Regional leagues are not tracked: a promoted club gets a squad, and a relegated club's players become free agents.

### The store
- `world.wp` holds typed arrays, one entry a player: names (as numbers into one list), nationality, position, age, all 18 skills (to half a point), rating, potential, contract, season and career totals. About 65 bytes a player. Season-by-season history is kept only for players rated 75 or more, each division's three top scorers, capped players and anyone who has been in full detail.
- A player is in the store or in `world.players`, never both, and keeps his number for life. `takeSquad` brings a club into full detail and `keepSquad` sends it back, players, balance and all. Visiting continental opponents are copies of the real squad, and their goals are written back.
- Lists are kept in slot order so a loaded game carries on exactly like one that was not saved.
- Save files hold the arrays as base64 and are compressed where the browser can; older plain files still load. Save version 16: older saves get squads made at each club's present strength.

### Money
- Income: England's five levels and its feeder leagues are points on one smooth curve of league standard against income (`leagueIncome` in club.js), by club size, so a league between two levels earns something between. It applies to clubs abroad in full detail too. League place moves it by up to 8% either way, and each country's economy wanders slowly.
- Boards allow 45 to 65% of income for wages. A badly run club gambles on more. Budgets tighten when the bank is low and stop in debt.
- 1 July: accounts settled (half of anything above a reserve of 40% of income goes to the owners), contracts ended, youngsters in, budgets set. March: renewals. Owing a quarter of a year's income brings a signing ban; owing half for two summers brings nine points off at the start of the next season, with part of the debt written off. The same rules apply to clubs in full detail, ours included.
- Players take a 20% wage cut on relegation. Success makes a club bigger and failure smaller, slowly, with a pull back to its natural size.

### The market
- Each week in its country's window a club looks at its weakest position, mostly at home, among players it can pay who want to come: more money, a bigger club or more games. Foreign player limits apply. Clubs keep 20 to 28 players; one short of twenty signs free agents, then youngsters.
- English and other full-detail computer clubs buy from tracked clubs, and about as many go the other way. Tracked clubs also bid for players we list.
- Balance comes from `measure`: each level is compared with where it began, and its youngsters (and, beyond three points, a nudge of at most two points a year) ease it back. **After changing anything about player development, intake or the market, rerun a simulation of 20 seasons.**

### Results (December 2026)
- Two worlds of 22 seasons, and a third of 16 after the last change to how small leagues are held near their level: typical league within half a point of where it began, nine in ten within about 3, the furthest about 6 (tiny leagues such as Andorra's move most). England as before.
- 150 to 165 tracked players rated 80 or more at any time, wages about 40 to 60% of income at the top levels, squads of 19 to 28, about 1% of clubs in debt, up to 30 under a signing ban.
- Wages by rating after 22 seasons (middle player): 60s £5,600 a week, 70s £27,000, 80s £79,000 (many are young and on old deals).
- A season takes about 35 seconds in testing against 27 before. A save grows from about 9 to 18 MB in the first year and to about 26 MB after 22 seasons; exported files are 3 to 4 MB early in a career.
