// Other countries (first batch). Real 2026-27 league formats; generic league and cup names rather than the real
// brands; fictional clubs in real towns.
// Modelled to the last professional level, or the first level below it with contracts and transfers.
//
// Tier fields:
//   size, groups (regional groups with centroids), rr (times each pair meets), split {top} (Scottish-style
//   split after the round robin, then one more round within each half), up, down,
//   po:      promotion play-off within the tier (winner promoted, or meets an upper club if relWith.source is 'po')
//            seeds = league positions; template: 'sf4' (1v4, 2v3, final), 'step3' (2v3, then 1 v winner),
//            'qf6' (3v6, 4v5, then 1 and 2 join), 'cross8' (2nd–5th of two groups, two promoted), 'national8';
//            legs per round; final: 'neutral' | 'higher' | 'two' (two legs)
//   relWith: promotion/relegation play-off against a club from the tier above: {upperPos, source: 'pos3'|'po'|'joinPo', legs}
//   playout: relegation play-outs within the tier: pairs of positions, loser relegated (higher-placed side survives a draw)
//   pyramid: last place plays the best feeder club over two legs
//   quality/spread: playing standard on the same scale as England (Premier Division about 76)

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });

import { BATCH2 } from './countries2.js';
import { BATCH3 } from './countries3.js';
import { BATCH4 } from './countries4.js';
import { BATCH5 } from './countries5.js';
import { BATCH6 } from './countries6.js';
import { BATCH7 } from './countries7.js';
import { BATCH8 } from './countries8.js';
import { BATCH9 } from './countries9.js';
import { BATCH10 } from './countries10.js';

const BATCH1 = [
  {
    code: 'SCO', name: 'Scotland', conf: 'Europe', start: [8, 1], end: [5, 16],
    tiers: [
      { name: 'Premier Division', size: 12, rr: 3, split: { groups: [[1, 6], [7, 12]], rr: [1, 1], names: ['Top six', 'Bottom six'] }, down: 1, quality: 62, spread: 6 },
      { name: 'Second Division', size: 10, end: [5, 2], rr: 4, up: 1, down: 1, po: { seeds: [2, 3, 4], template: 'step3', legs: [2, 2], pens: true }, relWith: { upperPos: 11, source: 'po', legs: 2 }, quality: 52, spread: 3 },
      { name: 'Third Division', size: 10, end: [5, 2], rr: 4, up: 1, down: 1, po: { seeds: [2, 3, 4], template: 'sf4', legs: [2, 2] }, relWith: { upperPos: 9, source: 'joinPo' }, quality: 46, spread: 3 },
      { name: 'Fourth Division', size: 10, end: [5, 2], rr: 4, up: 1, po: { seeds: [2, 3, 4], template: 'sf4', legs: [2, 2] }, relWith: { upperPos: 9, source: 'joinPo' }, pyramid: true, quality: 41, spread: 3 },
    ],
    feeder: { size: 12, quality: 36 },
    cups: [{ name: 'Scottish Cup', final: [5, 29] }],
    suffix: ['{T} Athletic', '{T} United', '{T} Rovers', '{T} City', '{T} Albion', '{T} Academicals', '{T} Wanderers', '{T} Thistle', '{T} Victoria', '{T} Star', '{T} Hearts', '{T} Saints', '{T} Harps', '{T} Rose'],
    blocked: 'Dundee United|Ayr United|Stirling Albion|Hamilton Academical|Alloa Athletic|Raith Rovers|Albion Rovers|Forfar Athletic|Annan Athletic|Elgin City|Edinburgh City|Brechin City|Dunfermline Athletic|Partick Thistle|Kelty Hearts|Bonnyrigg Rose|Cove Rangers|Buckie Thistle|Brora Rangers|Linlithgow Rose|Berwick Rangers|East Fife|Queen of the South|Clyde|Montrose|Arbroath|Falkirk|Livingston|Motherwell|Kilmarnock|Aberdeen|Peterhead|Stranraer|Stenhousemuir|Cowdenbeath|Inverness Caledonian Thistle|Glasgow Rangers|Glasgow Celtic|Greenock Morton|Airdrie United|Dumbarton|East Stirlingshire|Spartans|Rangers|Celtic',
    towns: T(`Glasgow:55.86:-4.25:5;Edinburgh:55.95:-3.19:4;Aberdeen:57.15:-2.09:2;Dundee:56.46:-2.97:2;Inverness:57.48:-4.22:2;Perth:56.40:-3.43;Kilmarnock:55.61:-4.50;Motherwell:55.79:-3.99;Paisley:55.85:-4.42;Livingston:55.90:-3.52;Falkirk:56.00:-3.78;Ayr:55.46:-4.63;Greenock:55.95:-4.76;Dunfermline:56.07:-3.45;Kirkcaldy:56.11:-3.16;Stirling:56.12:-3.94;Arbroath:56.56:-2.58;Montrose:56.71:-2.47;Forfar:56.64:-2.89;Brechin:56.73:-2.66;Peterhead:57.51:-1.78;Elgin:57.65:-3.32;Dumbarton:55.94:-4.57;Airdrie:55.87:-3.98;Hamilton:55.78:-4.05;Alloa:56.12:-3.79;Annan:54.99:-3.26;Stranraer:54.90:-5.03;Dumfries:55.07:-3.61;Cowdenbeath:56.11:-3.34;East Kilbride:55.76:-4.18;Coatbridge:55.86:-4.03;Cumbernauld:55.95:-3.99;Musselburgh:55.94:-3.05;Galashiels:55.62:-2.81;Buckie:57.68:-2.96;Fraserburgh:57.69:-2.00;Brora:58.01:-3.85;Linlithgow:55.98:-3.60;Bonnyrigg:55.87:-3.10;Methil:56.18:-3.01;Larbert:56.02:-3.83;Berwick:55.77:-2.00;Huntly:57.45:-2.79;Nairn:57.59:-3.87;Wick:58.44:-3.09`),
  },
  {
    code: 'ESP', name: 'Spain', conf: 'Europe', start: [8, 15], end: [5, 30], tiebreak: 'h2h',
    tiers: [
      { name: 'Primera División', size: 20, down: 3, quality: 77, spread: 7 },
      { name: 'Segunda División', size: 22, up: 2, down: 4, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [2, 2] }, quality: 66, spread: 3.5 },
      { name: 'Tercera División', size: 20, groups: [{ name: 'Group 1', lat: 42.3, lon: -5.0 }, { name: 'Group 2', lat: 38.8, lon: -1.0 }], up: 1, down: 5, po: { seeds: [2, 3, 4, 5], template: 'cross8', legs: [2, 2], etThenSeed: true }, quality: 57, spread: 3 },
    ],
    // Reserve sides in the league pyramid: they must play below their first team, never above level top + 1,
    // and do not enter the cup.
    bteams: { top: 1, n: 5, name: '{P} B' },
    feeder: { size: 30, quality: 50 },
    cups: [{ name: 'Spanish Cup', twoLegSemis: true, lowerHosts: true, final: [4, 24] }],
    suffix: ['CD {T}', 'UD {T}', 'CF {T}', '{T} CF', 'Deportivo {T}', 'Atlético {T}', 'Sporting {T}', 'Unión {T}', 'SD {T}', 'Racing {T}', 'Club {T}', 'Balompié {T}', 'Arenas {T}', 'Olímpico {T}'],
    blocked: 'Atlético Madrid|Real Madrid|Sporting Gijón|Racing Santander|Deportivo La Coruña|UD Las Palmas|CD Leganés|UD Almería|CD Tenerife|Racing Ferrol|CD Mirandés|SD Eibar|SD Huesca|CD Castellón|CF Fuenlabrada|UD Logroñés|CD Lugo|UD Ibiza|CD Numancia|CF Rayo Majadahonda|CD Badajoz|CD Alcoyano|UD Melilla|CD Ourense|SD Ponferradina|CD Teruel|UD Salamanca|CD Guadalajara|Atlético Baleares|CF Talavera|Unión Adarve|Arenas Getxo|Club Portugalete|CD Alavés|Sevilla FC|Valencia CF|Getafe CF|Villarreal CF|Granada CF|Elche CF|Girona FC|Cádiz CF|Málaga CF|Córdoba CF|Burgos CF|Albacete Balompié|UD Mérida|CD Eldense|CD Cartagena|CF Intercity|CD Calahorra|SD Amorebieta|Sestao River|Deportivo Alavés|Racing Santander|Atlético Sanluqueño|CD Arenteiro|CF Lorca Deportiva|Recreativo Huelva|Real Betis|Real Sociedad|Real Zaragoza|Real Oviedo|Real Valladolid|Real Murcia|Real Jaén|Real Unión|Real Avilés|Unión Deportiva Logroñés',
    towns: T(`Madrid:40.42:-3.70:6;Barcelona:41.39:2.17:4;Valencia:39.47:-0.38:3;Seville:37.39:-5.98:3;Bilbao:43.26:-2.93:2;Zaragoza:41.65:-0.88:2;Málaga:36.72:-4.42:2;Murcia:37.99:-1.13;Palma:39.57:2.65;Las Palmas:28.12:-15.43;Alicante:38.35:-0.48;Córdoba:37.89:-4.78;Valladolid:41.65:-4.72;Vigo:42.24:-8.72;Gijón:43.53:-5.66;A Coruña:43.36:-8.41;Granada:37.18:-3.60;Oviedo:43.36:-5.84;Santander:43.46:-3.80;Pamplona:42.81:-1.64;San Sebastián:43.32:-1.98;Almería:36.84:-2.46;Castellón:39.99:-0.05;Burgos:42.34:-3.70;Salamanca:40.97:-5.66;Albacete:38.99:-1.86;Logroño:42.47:-2.45;Badajoz:38.88:-6.97;Huelva:37.26:-6.95;Cádiz:36.53:-6.29;Jaén:37.78:-3.79;León:42.60:-5.57;Tarragona:41.12:1.25;Lleida:41.62:0.62;Girona:41.98:2.82;Cartagena:37.60:-0.98;Elche:38.27:-0.70;Jerez:36.69:-6.14;Marbella:36.51:-4.88;Algeciras:36.13:-5.45;Lugo:43.01:-7.56;Ourense:42.34:-7.86;Ferrol:43.48:-8.24;Pontevedra:42.43:-8.64;Santiago:42.88:-8.54;Ponferrada:42.55:-6.60;Huesca:42.14:-0.41;Teruel:40.34:-1.11;Cuenca:40.07:-2.13;Guadalajara:40.63:-3.17;Talavera:39.96:-4.83;Toledo:39.86:-4.03;Mérida:38.92:-6.34;Cáceres:39.48:-6.37;Linares:38.10:-3.64;Lorca:37.68:-1.70;Elda:38.48:-0.79;Alcoy:38.70:-0.47;Ibiza:38.91:1.43;Manacor:39.57:3.21;Santa Cruz de Tenerife:28.46:-16.25;Melilla:35.29:-2.94;Ceuta:35.89:-5.32;Getafe:40.31:-3.73;Leganés:40.33:-3.76;Fuenlabrada:40.28:-3.79;Alcorcón:40.35:-3.82;Móstoles:40.32:-3.86;Majadahonda:40.47:-3.87;Sabadell:41.55:2.11;Terrassa:41.56:2.01;Reus:41.16:1.11;Eibar:43.18:-2.47;Vitoria:42.85:-2.67;Irún:43.34:-1.79;Langreo:43.30:-5.69;Avilés:43.56:-5.92;Torrelavega:43.35:-4.05;Palencia:42.01:-4.53;Zamora:41.50:-5.75;Ávila:40.66:-4.70;Segovia:40.95:-4.12;Soria:41.77:-2.46;Calahorra:42.30:-1.97;Tudela:42.06:-1.60;Alcalá:40.48:-3.36;Villarreal:39.94:-0.10;Sagunto:39.68:-0.27;Gandía:38.97:-0.18;Benidorm:38.54:-0.13;Motril:36.75:-3.52;Antequera:37.02:-4.56;Écija:37.54:-5.08;Sanlúcar:36.78:-6.35;Ronda:36.74:-5.17`),
  },
  {
    code: 'GER', name: 'Germany', conf: 'Europe', start: [8, 22], end: [5, 22], breaks: [[12, 21, 1, 8]],
    tiers: [
      { name: 'Erste Liga', size: 18, down: 2, quality: 77, spread: 7 },
      { name: 'Zweite Liga', size: 18, up: 2, down: 2, relWith: { upperPos: 16, source: 'pos3', legs: 2 }, quality: 67, spread: 3.5 },
      { name: 'Dritte Liga', size: 20, up: 2, down: 4, relWith: { upperPos: 16, source: 'pos3', legs: 2 }, quality: 60, spread: 3 },
    ],
    // Reserve sides in the league pyramid: they must play below their first team, never above level top + 1,
    // and do not enter the cup.
    bteams: { top: 2, n: 4, name: '{P} II' },
    feeder: { size: 20, quality: 53 },
    cups: [{ name: 'German Cup', lowerHosts: true, final: [5, 29] }],
    suffix: ['{T} SV', 'SV {T}', 'SC {T}', 'FC {T}', '{T} FC', 'VfB {T}', 'VfL {T}', 'TSV {T}', 'Union {T}', 'SpVgg {T}', 'Eintracht {T}', 'Fortuna {T}', 'Rot-Weiss {T}', 'Borussia {T}', 'Kickers {T}', 'Viktoria {T}', 'Germania {T}', 'Sportfreunde {T}'],
    blocked: 'VfB Stuttgart|VfL Wolfsburg|VfL Bochum|SC Freiburg|SV Darmstadt|SpVgg Greuther Fürth|Eintracht Frankfurt|Eintracht Braunschweig|Fortuna Düsseldorf|Borussia Dortmund|Borussia Mönchengladbach|FC Augsburg|FC Köln|FC Nürnberg|FC Magdeburg|FC Schalke|Union Berlin|SV Sandhausen|SC Paderborn|Kickers Offenbach|SV Elversberg|SC Verl|VfL Osnabrück|FC Ingolstadt|TSV Havelse|Rot-Weiss Essen|FC Heidenheim|FC Kaiserslautern|FC Saarbrücken|SSV Ulm|TSV München|FC Hansa Rostock|Viktoria Köln|Alemannia Aachen|Stuttgarter Kickers|Eintracht Trier|SV Meppen|Rot-Weiss Erfurt|FC Gütersloh|Sportfreunde Lotte|SV Werder Bremen|FC Bayern|FC St. Pauli|SV Waldhof|Fortuna Köln|Union Fürstenwalde|SV Babelsberg|Borussia Neunkirchen|Wuppertaler SV|SC Paderborn|Germania Halberstadt|VfL Bochum|VfB Lübeck|FC Energie Cottbus',
    towns: T(`Berlin:52.52:13.40:4;Hamburg:53.55:9.99:3;Munich:48.14:11.58:3;Cologne:50.94:6.96:2;Frankfurt:50.11:8.68:2;Stuttgart:48.78:9.18:2;Düsseldorf:51.23:6.77:2;Leipzig:51.34:12.37:2;Dortmund:51.51:7.47:2;Essen:51.46:7.01:2;Bremen:53.08:8.80;Dresden:51.05:13.74:2;Hanover:52.37:9.73:2;Nuremberg:49.45:11.08:2;Duisburg:51.43:6.76;Bochum:51.48:7.22;Wuppertal:51.26:7.15;Bielefeld:52.02:8.53;Bonn:50.74:7.10;Münster:51.96:7.63;Mannheim:49.49:8.47;Karlsruhe:49.01:8.40;Augsburg:48.37:10.90;Wiesbaden:50.08:8.24;Mönchengladbach:51.19:6.44;Gelsenkirchen:51.51:7.10;Aachen:50.78:6.08;Kiel:54.32:10.12;Rostock:54.09:12.10;Magdeburg:52.13:11.63;Freiburg:47.99:7.84;Lübeck:53.87:10.69;Erfurt:50.98:11.03;Kassel:51.31:9.48;Mainz:49.99:8.25;Saarbrücken:49.24:6.99;Chemnitz:50.83:12.92;Halle:51.48:11.97;Braunschweig:52.27:10.52;Oldenburg:53.14:8.21;Osnabrück:52.28:8.05;Heidelberg:49.40:8.67;Darmstadt:49.87:8.65;Regensburg:49.01:12.10;Ingolstadt:48.77:11.43;Würzburg:49.79:9.95;Ulm:48.40:9.99;Paderborn:51.72:8.75;Offenbach:50.10:8.77;Cottbus:51.76:14.33;Jena:50.93:11.59;Zwickau:50.72:12.50;Aue:50.59:12.70;Fürth:49.48:10.99;Heidenheim:48.68:10.15;Sandhausen:49.34:8.66;Verl:51.88:8.52;Meppen:52.69:7.29;Trier:49.75:6.64;Koblenz:50.36:7.59;Siegen:50.87:8.02;Hagen:51.36:7.47;Oberhausen:51.47:6.86;Krefeld:51.33:6.56;Elversberg:49.30:7.13`),
  },
  {
    code: 'ITA', name: 'Italy', conf: 'Europe', start: [8, 22], end: [5, 30], tiebreak: 'h2h',
    tiers: [
      { name: 'Prima Divisione', size: 20, down: 3, quality: 76, spread: 7 },
      { name: 'Seconda Divisione', size: 20, up: 2, down: 3, po: { seeds: [3, 4, 5, 6, 7, 8], template: 'qf6', legs: [1, 2, 2], seedWins: true, directGap: 14 }, playout: { pairs: [[16, 17]], gap: 4 }, quality: 66, spread: 3 },
      { name: 'Terza Divisione', size: 20, groups: [{ name: 'Group A', lat: 45.5, lon: 10.0 }, { name: 'Group B', lat: 43.3, lon: 12.5 }, { name: 'Group C', lat: 40.3, lon: 16.0 }], up: 1, down: 1, po: { template: 'national8', legs: [2, 2, 2], seedWins: true }, playout: { pairs: [[16, 19], [17, 18]], gap: 8 }, quality: 57, spread: 3 },
    ],
    feeder: { size: 27, quality: 50 },
    cups: [{ name: 'Italian Cup', twoLegSemis: true, final: [5, 12] }],
    suffix: ['{T} Calcio', 'AC {T}', 'US {T}', 'SS {T}', 'FC {T}', '{T} FC', 'Sporting {T}', 'Virtus {T}', 'Pro {T}', 'Atletico {T}', 'Unione {T}', 'Polisportiva {T}', 'Audace {T}', 'Libertas {T}'],
    blocked: 'AC Milan|US Lecce|SS Lazio|FC Bari|US Cremonese|US Salernitana|FC Südtirol|US Sassuolo|AC Pisa|US Catanzaro|AC Reggiana|Pro Vercelli|Pro Patria|Virtus Entella|Virtus Verona|FC Crotone|SS Juve Stabia|Udinese Calcio|Cagliari Calcio|Parma Calcio|Spezia Calcio|Brescia Calcio|Frosinone Calcio|Ternana Calcio|AC Perugia|Ascoli Calcio|Padova Calcio|FC Novara|Catania FC|Foggia Calcio|AC Monza|Empoli FC|Venezia FC|Genoa FC|Bologna FC|Torino FC|Modena FC|Cesena FC|Palermo FC|Como FC|Carrarese Calcio|Mantova FC|Juventus FC|Inter FC|AS Roma|Lecco Calcio|Latina Calcio|Potenza Calcio|Benevento Calcio|Avellino Calcio|Taranto FC|Pescara Calcio|Arezzo Calcio|Rimini FC|Vicenza Calcio|Trento Calcio|Triestina Calcio',
    towns: T(`Rome:41.90:12.50:4;Milan:45.46:9.19:4;Naples:40.85:14.27:2;Turin:45.07:7.69:2;Palermo:38.12:13.36;Genoa:44.41:8.93:2;Bologna:44.49:11.34;Florence:43.77:11.25;Bari:41.12:16.87;Catania:37.50:15.09;Venice:45.44:12.33;Verona:45.44:10.99:2;Messina:38.19:15.55;Padua:45.41:11.88;Trieste:45.65:13.78;Brescia:45.54:10.21;Parma:44.80:10.33;Taranto:40.47:17.24;Prato:43.88:11.10;Modena:44.65:10.93;Reggio Calabria:38.11:15.65;Reggio Emilia:44.70:10.63;Perugia:43.11:12.39;Livorno:43.55:10.31;Ravenna:44.42:12.20;Cagliari:39.22:9.12;Foggia:41.46:15.54;Rimini:44.06:12.57;Salerno:40.68:14.77;Ferrara:44.84:11.62;Sassari:40.73:8.56;Latina:41.47:12.90;Monza:45.58:9.27;Syracuse:37.08:15.29;Pescara:42.46:14.21;Bergamo:45.70:9.67;Vicenza:45.55:11.55;Trento:46.07:11.12;Novara:45.45:8.62;Piacenza:45.05:9.69;Ancona:43.62:13.52;Andria:41.23:16.29;Udine:46.06:13.24;Arezzo:43.46:11.88;Lecce:40.35:18.17;La Spezia:44.10:9.82;Como:45.81:9.09;Cosenza:39.30:16.25;Catanzaro:38.91:16.59;Crotone:39.08:17.12;Benevento:41.13:14.78;Avellino:40.91:14.79;Potenza:40.64:15.81;Cremona:45.13:10.02;Pisa:43.72:10.40;Lucca:43.84:10.50;Pistoia:43.93:10.91;Siena:43.32:11.33;Grosseto:42.76:11.11;Terni:42.56:12.64;Frosinone:41.64:13.35;Empoli:43.72:10.95;Carrara:44.08:10.10;Mantua:45.16:10.79;Alessandria:44.91:8.61;Vercelli:45.32:8.42;Lecco:45.86:9.40;Bolzano:46.50:11.35;Pordenone:45.96:12.66;Cesena:44.14:12.24;Forlì:44.22:12.04;Sassuolo:44.55:10.78;Carpi:44.78:10.89;Pesaro:43.91:12.91;Teramo:42.66:13.70;Campobasso:41.56:14.66;Caserta:41.07:14.33;Torre del Greco:40.79:14.37;Altamura:40.83:16.55;Monopoli:40.95:17.30;Trapani:38.02:12.51;Giugliano:40.93:14.20;Picerno:40.64:15.64`),
  },
  {
    code: 'FRA', name: 'France', conf: 'Europe', start: [8, 14], end: [5, 22],
    tiers: [
      { name: 'Première Division', size: 18, down: 2, quality: 74, spread: 6.5 },
      { name: 'Deuxième Division', size: 18, up: 2, down: 2, po: { seeds: [3, 4, 5], template: 'step3', legs: [1, 1] }, relWith: { upperPos: 16, source: 'po', legs: 2 }, quality: 65, spread: 3 },
      { name: 'Troisième Division', size: 18, up: 2, down: 3, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1] }, relWith: { upperPos: 16, source: 'po', legs: 2 }, quality: 57, spread: 3 },
    ],
    feeder: { size: 18, quality: 51 },
    cups: [{ name: 'French Cup', lowerHosts: true, final: [5, 22] }],
    suffix: ['{T} FC', 'FC {T}', 'AS {T}', 'US {T}', 'Stade {T}', 'Olympique {T}', 'Racing {T}', 'SC {T}', 'AJ {T}', 'Entente {T}', 'Union {T}', 'Sporting {T}', 'Étoile {T}', 'Avenir {T}'],
    blocked: 'Stade Rennais|AS Monaco|FC Nantes|FC Lorient|FC Metz|Stade Brestois|Stade de Reims|Stade Lavallois|AJ Auxerre|AS Nancy|US Orléans|SC Bastia|Racing Strasbourg|RC Lens|FC Sochaux|Le Havre AC|Paris FC|Toulouse FC|OGC Nice|Angers SCO|Amiens SC|US Boulogne|FC Annecy|Pau FC|Rodez AF|US Concarneau|Le Mans FC|FC Martigues|FC Rouen|US Créteil|Valenciennes FC|FC Versailles|FC Villefranche|AS Saint-Étienne|Olympique Lyon|Olympique Marseille|AS Nancy Lorraine|US Dunkerque|FC Bordeaux|AS Béziers|Stade Briochin|AS Cannes|Olympique Nîmes|US Quevilly|SC Toulon|AS Beauvais|Racing Club',
    towns: T(`Paris:48.86:2.35:4;Marseille:43.30:5.37:2;Lyon:45.76:4.84:2;Toulouse:43.60:1.44;Nice:43.71:7.26;Nantes:47.22:-1.55;Strasbourg:48.57:7.75;Montpellier:43.61:3.88;Bordeaux:44.84:-0.58;Lille:50.63:3.06;Rennes:48.11:-1.68;Reims:49.26:4.03;Saint-Étienne:45.44:4.39;Le Havre:49.49:0.11;Toulon:43.12:5.93;Grenoble:45.19:5.72;Dijon:47.32:5.04;Angers:47.47:-0.55;Nîmes:43.84:4.36;Clermont-Ferrand:45.78:3.08;Le Mans:48.01:0.20;Amiens:49.89:2.30;Tours:47.39:0.69;Limoges:45.83:1.26;Metz:49.12:6.18;Besançon:47.24:6.02;Perpignan:42.70:2.90;Orléans:47.90:1.90;Rouen:49.44:1.10;Caen:49.18:-0.37;Nancy:48.69:6.18;Brest:48.39:-4.49;Lorient:47.75:-3.37;Valenciennes:50.36:3.52;Lens:50.43:2.83;Troyes:48.30:4.07;Auxerre:47.80:3.57;Guingamp:48.56:-3.15;Laval:48.07:-0.77;Sochaux:47.51:6.83;Annecy:45.90:6.13;Pau:43.30:-0.37;Rodez:44.35:2.57;Dunkerque:51.03:2.38;Boulogne:50.73:1.61;Niort:46.32:-0.46;Châteauroux:46.81:1.69;Bastia:42.70:9.45;Ajaccio:41.92:8.74;Quevilly:49.42:1.04;Concarneau:47.87:-3.92;Martigues:43.40:5.05;Versailles:48.80:2.13;Créteil:48.79:2.46;Saint-Denis:48.94:2.36;Cannes:43.55:7.01;Béziers:43.34:3.22;Avignon:43.95:4.81;Bourg-en-Bresse:46.21:5.23;Villefranche:45.99:4.72;Chambly:49.17:2.25;Beauvais:49.43:2.08;Calais:50.95:1.86;Saint-Brieuc:48.51:-2.76;Vannes:47.66:-2.76;Cholet:47.06:-0.88;Poitiers:46.58:0.34`),
  },
  {
    code: 'POR', name: 'Portugal', conf: 'Europe', start: [8, 8], end: [5, 23],
    tiers: [
      { name: 'Primeira Divisão', size: 18, down: 2, quality: 70, spread: 6.5 },
      { name: 'Segunda Divisão', size: 18, up: 2, down: 2, relWith: { upperPos: 16, source: 'pos3', legs: 2 }, quality: 58, spread: 3 },
    ],
    // Reserve sides in the league pyramid: they must play below their first team, never above level top + 1,
    // and do not enter the cup.
    bteams: { top: 1, n: 3, name: '{P} B' },
    feeder: { size: 12, quality: 51 },
    cups: [{ name: 'Portuguese Cup', twoLegSemis: true, final: [5, 30] }],
    suffix: ['{T} FC', 'FC {T}', 'SC {T}', 'CD {T}', 'Académico {T}', 'Sporting {T}', 'União {T}', 'Desportivo {T}', 'Atlético {T}', 'GD {T}', 'CF {T}', 'Clube {T}', 'Lusitano {T}'],
    blocked: 'Sporting CP|FC Porto|SL Benfica|SC Braga|Vitória SC|Boavista FC|Rio Ave FC|Gil Vicente FC|FC Famalicão|Moreirense FC|FC Arouca|CD Santa Clara|CF Estrela|CD Nacional|CD Tondela|FC Vizela|GD Chaves|SC Farense|Académico Viseu|União Leiria|CD Feirense|Leixões SC|SC Covilhã|CD Mafra|FC Penafiel|FC Paços de Ferreira|Portimonense SC|SC Torreense|CS Marítimo|FC Alverca|SC Olhanense|Varzim SC|Lusitano Évora|Atlético CP|União Madeira|FC Felgueiras|CD Trofense|GD Estoril|FC Oliveirense|Sporting Braga|SC Espinho|Académica Coimbra',
    towns: T(`Lisbon:38.72:-9.14:4;Porto:41.15:-8.61:3;Braga:41.55:-8.42;Guimarães:41.44:-8.29;Coimbra:40.21:-8.43;Funchal:32.65:-16.91:2;Setúbal:38.52:-8.89;Aveiro:40.64:-8.65;Faro:37.02:-7.93;Leiria:39.74:-8.81;Viseu:40.66:-7.91;Vila do Conde:41.35:-8.74;Barcelos:41.53:-8.62;Famalicão:41.41:-8.52;Vila Nova de Gaia:41.12:-8.61;Arouca:40.93:-8.25;Ponta Delgada:37.74:-25.67;Amadora:38.75:-9.23;Tondela:40.52:-8.08;Vizela:41.38:-8.31;Chaves:41.74:-7.47;Santa Maria da Feira:40.93:-8.54;Matosinhos:41.18:-8.69;Covilhã:40.28:-7.50;Mafra:38.94:-9.33;Penafiel:41.21:-8.28;Paços de Ferreira:41.28:-8.38;Portimão:37.14:-8.54;Torres Vedras:39.09:-9.26;Alverca:38.90:-9.04;Olhão:37.03:-7.84;Póvoa de Varzim:41.38:-8.76;Évora:38.57:-7.91;Felgueiras:41.37:-8.20;Trofa:41.34:-8.56;Estoril:38.71:-9.40;Oliveira de Azeméis:40.84:-8.48;Espinho:41.01:-8.64;Fafe:41.45:-8.17;Castelo Branco:39.82:-7.49;Bragança:41.81:-6.76;Beja:38.02:-7.86;Lagos:37.10:-8.67;Sintra:38.80:-9.39;Barreiro:38.66:-9.07`),
  },
  {
    code: 'BEL', name: 'Belgium', conf: 'Europe', start: [8, 7], end: [5, 23],
    tiers: [
      { name: 'Premier Division', size: 18, down: 2, quality: 67, spread: 6 },
      { name: 'Second Division', size: 15, up: 2, down: 2, quality: 56, spread: 3 },
    ],
    feeder: { size: 8, quality: 49 },
    cups: [{ name: 'Belgian Cup', twoLegSemis: true, final: [5, 13] }],
    suffix: ['{T} FC', 'FC {T}', 'KV {T}', 'KSC {T}', 'Sporting {T}', 'Royal {T}', 'RFC {T}', 'SK {T}', 'KFC {T}', 'Union {T}', 'Racing {T}', 'Olympic {T}', 'Excelsior {T}', 'Daring {T}'],
    blocked: 'Club Brugge|RSC Anderlecht|Standard Liège|KRC Genk|KAA Gent|Royal Antwerp|Union Saint-Gilloise|Cercle Brugge|KV Mechelen|OH Leuven|Sporting Charleroi|KV Kortrijk|Sint-Truidense VV|KAS Eupen|FCV Dender|Zulte Waregem|SK Beveren|KV Oostende|RFC Seraing|Lommel SK|KMSK Deinze|RFC Liège|Patro Eisden|SK Lierse|KSC Lokeren|KVC Westerlo|RAAL La Louvière|Royal Francs Borains|Olympic Charleroi|Excelsior Virton|Racing Mechelen|Daring Brussels|RWD Molenbeek|KFC Dessel|Sporting Hasselt|Royal Antwerp FC',
    towns: T(`Brussels:50.85:4.35:3;Antwerp:51.22:4.40:2;Ghent:51.05:3.72:2;Charleroi:50.41:4.44:2;Liège:50.63:5.57:2;Bruges:51.21:3.22:2;Namur:50.47:4.87;Leuven:50.88:4.70;Mons:50.45:3.95;Mechelen:51.03:4.48;Aalst:50.94:4.04;Kortrijk:50.83:3.26;Hasselt:50.93:5.34;Genk:50.97:5.50;Ostend:51.23:2.92;Sint-Truiden:50.82:5.19;Lier:51.13:4.57;Lokeren:51.10:3.99;Westerlo:51.09:4.92;Waregem:50.89:3.43;Beveren:51.21:4.25;Eupen:50.63:6.03;Seraing:50.60:5.51;Lommel:51.23:5.31;Deinze:50.98:3.53;La Louvière:50.48:4.19;Tubize:50.69:4.20;Virton:49.57:5.53;Dessel:51.24:5.12;Tournai:50.61:3.39;Roeselare:50.95:3.12;Turnhout:51.32:4.95;Mouscron:50.74:3.21;Knokke:51.35:3.29;Dendermonde:51.03:4.10`),
  },
  {
    // Major League Soccer (closed, 30 clubs). The game starts straight in the summer-to-spring format the league
    // announced on 3 December 2026 for 2027-28: a single table of 30, five divisions of six by region, 34 games (the
    // Division Series, home and away against division rivals, on one matchday a month from July to November and the
    // last five matchdays; every other club once), a winter break from mid-December to early February, pauses for
    // the international windows, and a 16-club play-off (the five division winners and the next eleven, seeded by
    // the single table; two-legged first round and quarter-finals, then one-off semi-finals and final at the higher seed).
    code: 'USA', name: 'United States and Canada', conf: 'North and Central America', mls: true, tiebreak: 'wins',
    start: [7, 18], end: [5, 1], breaks: [[12, 13, 2, 5], [9, 21, 10, 6], [11, 9, 11, 17], [3, 22, 3, 31]],
    tiers: [
      { name: 'Continental Soccer League', size: 6, closed: true, quality: 63, spread: 4, groups: [
        { name: 'Northeast Division', towns: ['New York', 'Boston', 'Philadelphia', 'Montreal', 'Toronto'] },
        { name: 'Southeast Division', towns: ['Washington', 'Charlotte', 'Atlanta', 'Miami', 'Orlando', 'Nashville'] },
        { name: 'Central Division', towns: ['Chicago', 'Columbus', 'Cincinnati', 'St. Louis', 'Kansas City', 'Minneapolis'] },
        { name: 'Southwest Division', towns: ['Dallas', 'Houston', 'Austin', 'Los Angeles', 'San Diego'] },
        { name: 'Northwest Division', towns: ['Seattle', 'Portland', 'Vancouver', 'San Jose', 'Salt Lake City', 'Denver'] },
      ] },
    ],
    feeder: null,
    // The national open cup is played with the USL's clubs too, so it lives with the continental competitions.
    cups: [],
    // League roster and salary rules (2026 Roster Rules and Regulations; 2027 figures from the CBA schedule).
    roster: {
      size: 30, senior: 20, supplemental: 10, dpMax: 3, u22Max: 3,
      budget: { 2026: 6425000, 2027: 7067500 }, growth: 0.05,
      maxCharge: { 2026: 803125, 2027: 883438 }, tamMax: { 2026: 1803125 },
      seniorMin: { 2026: 113400, 2027: 125875 },
    },
    suffix: ['{T} United', '{T} FC', '{T} SC', '{T} City', '{T} Athletic', '{T} Republic', '{T} Rovers', '{T} Union', '{T} Pioneers', '{T} Stars', '{T} Rangers', '{T} Wolves', '{T} Strikers', '{T} Harbour'],
    blocked: 'Atlanta United|Austin FC|Charlotte FC|Chicago Fire|FC Cincinnati|Colorado Rapids|Columbus Crew|D.C. United|FC Dallas|Houston Dynamo|Inter Miami|LA Galaxy|Los Angeles FC|Minnesota United|CF Montréal|Nashville SC|New England Revolution|New York City FC|New York Red Bulls|Orlando City|Philadelphia Union|Portland Timbers|Real Salt Lake|San Diego FC|San Jose Earthquakes|Seattle Sounders|Sporting Kansas City|St. Louis City|Toronto FC|Vancouver Whitecaps|Sacramento Republic|Louisville City|Phoenix Rising|Tampa Bay Rowdies|Detroit City|Indy Eleven|San Antonio FC|Las Vegas Lights|Miami FC|Orlando City SC|Austin FC|Charlotte Independence|Memphis 901|Oakland Roots|El Paso Locomotive|Pittsburgh Riverhounds|Birmingham Legion|Hartford Athletic|Rhode Island FC|Colorado Springs Switchbacks|Monterey Bay FC|New Mexico United|Orange County SC|Charleston Battery|Loudoun United|Tulsa Athletic',
    towns: T(`New York:40.71:-74.01:2;Los Angeles:34.05:-118.24:2;Chicago:41.88:-87.63;Houston:29.76:-95.37;Philadelphia:39.95:-75.17;Atlanta:33.75:-84.39;Miami:25.76:-80.19;Orlando:28.54:-81.38;Charlotte:35.23:-80.84;Washington:38.91:-77.04;Boston:42.36:-71.06;Columbus:39.96:-83.00;Cincinnati:39.10:-84.51;Nashville:36.16:-86.78;Toronto:43.65:-79.38;Montreal:45.50:-73.57;Seattle:47.61:-122.33;Portland:45.52:-122.68;Vancouver:49.28:-123.12;San Jose:37.34:-121.89;San Diego:32.72:-117.16;Salt Lake City:40.76:-111.89;Denver:39.74:-104.99;Dallas:32.78:-96.80;Austin:30.27:-97.74;Kansas City:39.10:-94.58;Minneapolis:44.98:-93.27;St. Louis:38.63:-90.20`),
  },
  {
    // MLS Next Pro: the reserve league of the clubs above, a closed league (no promotion or relegation) on the same
    // calendar. Most of its clubs are those clubs' second teams; a few are independent.
    code: 'MNP', name: 'United States and Canada (Next Pro)', conf: 'North and Central America', noCont: true, tiebreak: 'wins',
    start: [7, 25], end: [5, 8], breaks: [[12, 13, 2, 12]],
    tiers: [
      { name: 'Next Pro League', size: 16, closed: true, quality: 50, spread: 4, groups: [
        { name: 'Eastern Conference', size: 17, towns: ['New York', 'Philadelphia', 'Atlanta', 'Miami', 'Orlando', 'Charlotte', 'Washington', 'Boston', 'Columbus', 'Cincinnati', 'Nashville', 'Toronto', 'Montreal', 'Chicago', 'Chattanooga', 'High Point'] },
        { name: 'Western Conference', size: 15, towns: ['Los Angeles', 'Houston', 'Seattle', 'Portland', 'Vancouver', 'San Jose', 'San Diego', 'Salt Lake City', 'Denver', 'Dallas', 'Austin', 'Kansas City', 'Minneapolis', 'St. Louis'] },
      ],
        po: { template: 'conf8', seeds: [1, 2, 3, 4, 5, 6, 7, 8], legs: [1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Conference quarter-finals', 'Conference semi-finals', 'Conference finals', 'Final'],
          desc: 'there is no promotion or relegation; the top eight in each conference play one-off conference play-offs at the higher seed, and the two conference winners meet in the final' } },
    ],
    feeder: null,
    cups: [],
    // Second teams of the clubs in the league above (code USA), named "<club> II", in their home towns.
    bteams: { parent: 'USA', top: 0, n: 28, name: '{P} II', sameTown: true },
    suffix: ['{T} FC', '{T} SC', '{T} City', '{T} United', '{T} Athletic', '{T} Red Wolves', '{T} Core'],
    blocked: 'Chattanooga FC|Carolina Core FC',
    towns: T(`New York:40.71:-74.01:2;Los Angeles:34.05:-118.24:2;Chicago:41.88:-87.63;Houston:29.76:-95.37;Philadelphia:39.95:-75.17;Atlanta:33.75:-84.39;Miami:25.76:-80.19;Orlando:28.54:-81.38;Charlotte:35.23:-80.84;Washington:38.91:-77.04;Boston:42.36:-71.06;Columbus:39.96:-83.00;Cincinnati:39.10:-84.51;Nashville:36.16:-86.78;Toronto:43.65:-79.38;Montreal:45.50:-73.57;Seattle:47.61:-122.33;Portland:45.52:-122.68;Vancouver:49.28:-123.12;San Jose:37.34:-121.89;San Diego:32.72:-117.16;Salt Lake City:40.76:-111.89;Denver:39.74:-104.99;Dallas:32.78:-96.80;Austin:30.27:-97.74;Kansas City:39.10:-94.58;Minneapolis:44.98:-93.27;St. Louis:38.63:-90.20;Chattanooga:35.05:-85.31;High Point:35.96:-80.01`),
  },
  {
    // The USL's professional leagues, a separate closed pyramid below the league above (no promotion or relegation
    // with it, and none between these two levels until the planned three-division structure arrives). They play
    // the calendar year, March to November. Championship: two conferences (13 and 12), home and away within the
    // conference; the top eight of each play one-off conference play-offs and a final. League One: a single table,
    // home and away; the top eight play one-off play-offs. No continental places.
    code: 'USL', name: 'United States (USL)', conf: 'North and Central America', calYear: true, noCont: true, fixedTiers: true,
    start: [3, 7], end: [10, 24], tiebreak: 'wins',
    tiers: [
      { name: 'Second Division', size: 13, closed: true, quality: 51, spread: 4, groups: [
        { name: 'Eastern Conference', size: 13, towns: ['Birmingham', 'Brooklyn', 'Charleston', 'Detroit', 'Hartford', 'Indianapolis', 'Leesburg', 'Louisville', 'Miami', 'Pittsburgh', 'Pawtucket', 'Jacksonville', 'St. Petersburg'] },
        { name: 'Western Conference', size: 12, towns: ['Colorado Springs', 'El Paso', 'Las Vegas', 'Lexington', 'Seaside', 'Albuquerque', 'Oakland', 'Irvine', 'Phoenix', 'Sacramento', 'San Antonio', 'Tulsa'] },
      ],
        po: { template: 'conf8', seeds: [1, 2, 3, 4, 5, 6, 7, 8], legs: [1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Conference quarter-finals', 'Conference semi-finals', 'Conference finals', 'Final'],
          desc: 'there is no promotion or relegation; the top eight in each conference play one-off conference play-offs at the higher seed (1st against 8th, 4th against 5th, 2nd against 7th, 3rd against 6th), and the two conference winners meet in the final' } },
      { name: 'Third Division', size: 17, closed: true, quality: 45, spread: 3.5,
        towns: ['Lancaster', 'Boise', 'Charlotte', 'Chattanooga', 'Corpus Christi', 'Paterson', 'Naples', 'Fort Wayne', 'Madison', 'Greenville', 'Knoxville', 'Portland', 'Richmond', 'Sarasota', 'Spokane', 'Omaha', 'Mount Vernon'],
        po: { seeds: [1, 2, 3, 4, 5, 6, 7, 8], template: 'qf8', legs: [1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Quarter-finals', 'Semi-finals', 'Final'],
          desc: 'there is no promotion or relegation; the top eight play one-off play-offs at the higher seed (1st against 8th, 4th against 5th, 2nd against 7th, 3rd against 6th)' } },
    ],
    feeder: null,
    cups: [],
    suffix: ['{T} United', '{T} FC', '{T} SC', '{T} City', '{T} Athletic', '{T} Republic', '{T} Rovers', '{T} Union', '{T} Pioneers', '{T} Stars', '{T} Rangers', '{T} Wolves', '{T} Strikers', '{T} Harbour'],
    blocked: 'Birmingham Legion|Brooklyn FC|Charleston Battery|Detroit City|Hartford Athletic|Indy Eleven|Loudoun United|Louisville City|Miami FC|Pittsburgh Riverhounds|Rhode Island FC|Sporting Jacksonville|Tampa Bay Rowdies|Colorado Springs Switchbacks|El Paso Locomotive|Las Vegas Lights|Lexington SC|Monterey Bay FC|New Mexico United|Oakland Roots|Orange County SC|Phoenix Rising|Sacramento Republic|San Antonio FC|FC Tulsa|AV Alta|Athletic Club Boise|Charlotte Independence|Chattanooga Red Wolves|Corpus Christi FC|New York Cosmos|FC Naples|Fort Wayne FC|Forward Madison|Greenville Triumph|One Knoxville|Portland Hearts of Pine|Richmond Kickers|Sarasota Paradise|Spokane Velocity|Union Omaha|Westchester SC|Lexington FC|Naples FC|Tulsa FC|Madison FC',
    towns: T(`Birmingham:33.52:-86.81;Brooklyn:40.68:-73.94;Charleston:32.78:-79.93;Detroit:42.33:-83.05;Hartford:41.76:-72.67;Indianapolis:39.77:-86.16;Leesburg:39.12:-77.56;Louisville:38.25:-85.76;Miami:25.76:-80.19;Pittsburgh:40.44:-80.00;Pawtucket:41.88:-71.38;Jacksonville:30.33:-81.66;St. Petersburg:27.77:-82.64;Colorado Springs:38.83:-104.82;El Paso:31.76:-106.49;Las Vegas:36.17:-115.14;Lexington:38.04:-84.50;Seaside:36.61:-121.85;Albuquerque:35.08:-106.65;Oakland:37.80:-122.27;Irvine:33.68:-117.83;Phoenix:33.45:-112.07;Sacramento:38.58:-121.49;San Antonio:29.42:-98.49;Tulsa:36.15:-95.99;Lancaster:34.70:-118.14;Boise:43.62:-116.20;Charlotte:35.23:-80.84;Chattanooga:35.05:-85.31;Corpus Christi:27.80:-97.40;Paterson:40.92:-74.17;Naples:26.14:-81.79;Fort Wayne:41.08:-85.14;Madison:43.07:-89.40;Greenville:34.85:-82.40;Knoxville:35.96:-83.92;Portland:43.66:-70.26;Richmond:37.54:-77.44;Sarasota:27.34:-82.53;Spokane:47.66:-117.43;Omaha:41.26:-95.94;Mount Vernon:40.91:-73.84`),
  },
];

export const COUNTRIES = [...BATCH1, ...BATCH2, ...BATCH3, ...BATCH4, ...BATCH5, ...BATCH6, ...BATCH7, ...BATCH8, ...BATCH9, ...BATCH10];
