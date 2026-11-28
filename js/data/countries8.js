// Batch 8: Bolivia and Venezuela, Central America, Jamaica and Canada (2026 and 2026-27 rules).
// Generic league and cup names; fictional clubs in real towns. Second levels in these countries are largely
// semi-professional, so each has one modelled level with feeder clubs below.

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const SA = ['Club Atlético {T}', 'Deportivo {T}', 'Sportivo {T}', 'Atlético {T}', 'Unión {T}', 'Club {T}', 'Real {T}', 'Independiente {T}', 'Racing {T}', 'Estudiantes de {T}', 'Defensores de {T}', 'Juventud {T}', 'Sporting {T}', 'Universitario de {T}'];
const CA = ['Club Deportivo {T}', 'Deportivo {T}', 'Atlético {T}', 'Real {T}', 'Municipal {T}', 'Unión {T}', 'Sporting {T}', 'Club {T}', 'Juventud {T}', 'Independiente {T}', 'Racing {T}', 'Social {T}', 'Club Sport {T}', 'Atlético Municipal {T}'];
const EN = ['{T} FC', '{T} United', '{T} City', '{T} Athletic', '{T} Rovers', '{T} Wanderers', 'Real {T}', '{T} Football Club', '{T} SC', 'Inter {T}', '{T} Town', 'Sporting {T}', '{T} Rangers', '{T} Stars'];

// Central American calendar: Apertura from late July to December, Clausura from January to May.
const AP = { name: 'Apertura', from: [7, 25], to: [11, 8] }, CL = { name: 'Clausura', from: [1, 10, 1], to: [4, 18, 1] };

export const BATCH8 = [
  {
    // A single home-and-away league. Simplified: the 15th-placed club's promotion play-off is not modelled.
    code: 'BOL', name: 'Bolivia', conf: 'South America', calYear: true, start: [4, 3], end: [12, 13],
    tiers: [{ name: 'División Profesional', size: 16, down: 1, quality: 52, spread: 4.5 }],
    feeder: { size: 6, quality: 42 },
    cups: [{ name: 'Bolivian Cup', final: [12, 2] }],
    suffix: SA,
    blocked: 'Bolívar|Club Bolívar|The Strongest|Always Ready|Blooming|Oriente Petrolero|Jorge Wilstermann|Wilstermann|Aurora|Club Aurora|San José|Real Potosí|Nacional Potosí|Universitario de Vinto|Guabirá|Royal Pari|Real Santa Cruz|Independiente Petrolero|Real Tomayapo|GV San José|ABB|Academia del Balompié Boliviano|Totora Real Oruro|CDT Real Oruro|San Antonio Bulo Bulo|Gualberto Villarroel San José|Real Oruro|Destroyers|Universitario de Sucre|Petrolero de Yacuiba|Ciclón',
    towns: T(`La Paz:-16.50:-68.15:3;El Alto:-16.50:-68.19:2;Santa Cruz de la Sierra:-17.78:-63.18:3;Cochabamba:-17.39:-66.16:2;Sucre:-19.04:-65.26;Oruro:-17.97:-67.11;Potosí:-19.58:-65.75;Tarija:-21.53:-64.73;Trinidad:-14.83:-64.90;Montero:-17.34:-63.25;Quillacollo:-17.40:-66.28;Sacaba:-17.40:-66.04;Vinto:-17.40:-66.31;Yacuiba:-22.02:-63.68;Warnes:-17.51:-63.17;Cobija:-11.03:-68.77;Riberalta:-11.01:-66.07;Tupiza:-21.44:-65.72;Villazón:-22.09:-65.59;Viacha:-16.65:-68.30;Bulo Bulo:-17.25:-64.38;Punata:-17.55:-65.83`),
  },
  {
    // Apertura and Clausura of 13 games; the top eight play two groups of four and the group winners meet in a final.
    // The two tournament champions meet over two legs for the season title. The bottom club overall goes down.
    code: 'VEN', name: 'Venezuela', conf: 'South America', calYear: true, start: [1, 29], end: [12, 13],
    tiers: [{ name: 'Primera División', size: 14, quality: 52, spread: 4.5, apcl: {
      phases: [{ name: 'Apertura', from: [1, 29], to: [5, 3] }, { name: 'Clausura', from: [7, 31], to: [10, 25] }],
      split: 'mirror', rel: { mode: 'table', n: 1, years: 1 }, final: 'two',
      finalDesc: 'the Apertura and Clausura champions meet over two legs for the season title; a club that wins both is champion outright',
      po: { n: 8, format: 'quads', desc: 'two groups of four (1st, 4th, 5th and 8th; 2nd, 3rd, 6th and 7th) play home and away, and the group winners meet in a two-legged final' },
    } }],
    feeder: { size: 6, quality: 42 },
    cups: [{ name: 'Venezuelan Cup', final: [11, 22] }],
    suffix: SA,
    blocked: 'Caracas FC|Deportivo Táchira|Carabobo|Carabobo FC|Metropolitanos|Deportivo La Guaira|Universidad Central|Academia Puerto Cabello|Monagas|Monagas SC|Zamora|Zamora FC|Estudiantes de Mérida|Portuguesa|Portuguesa FC|Mineros de Guayana|Deportivo Lara|Anzoátegui|Anzoátegui FC|Rayo Zuliano|Trujillanos|Trujillanos FC|Titanes|Titanes FC|Yaracuyanos|Angostura|Aragua FC|Hermanos Colmenárez|Inter de Barinas|Zulia FC|Deportivo Anzoátegui|Atlético Venezuela|Llaneros de Guanare',
    towns: T(`Caracas:10.49:-66.88:3;Maracaibo:10.65:-71.64:2;Valencia:10.16:-68.00:2;Barquisimeto:10.07:-69.32;Maracay:10.25:-67.60;Barcelona:10.13:-64.69;Puerto La Cruz:10.21:-64.63;Ciudad Guayana:8.35:-62.64;Ciudad Bolívar:8.12:-63.55;San Cristóbal:7.77:-72.22;Mérida:8.59:-71.14;Maturín:9.75:-63.18;Barinas:8.62:-70.21;Cumaná:10.46:-64.17;Puerto Cabello:10.47:-68.01;Acarigua:9.55:-69.20;Guanare:9.04:-69.74;Valera:9.32:-70.60;San Felipe:10.34:-68.74;Los Teques:10.34:-67.04;La Guaira:10.60:-66.93;Coro:11.40:-69.67;El Tigre:8.89:-64.25;Guarenas:10.47:-66.54;Cabimas:10.40:-71.45;San Fernando de Apure:7.89:-67.47`),
  },
  {
    // Ten clubs. Each tournament: 18 games home and away, then two-legged semi-finals (1st v 4th, 2nd v 3rd) and a
    // final. The table leader meets the play-off winner in a two-legged grand final unless it won the play-offs
    // itself. The bottom club in the season table goes down.
    code: 'CRC', name: 'Costa Rica', conf: 'Central America', start: [7, 25], end: [5, 23],
    tiers: [{ name: 'Primera División', size: 10, quality: 52, spread: 4.5, apcl: {
      phases: [{ name: 'Apertura', from: [7, 25], to: [11, 29] }, { name: 'Clausura', from: [1, 10, 1], to: [4, 25, 1] }],
      split: 'mirror2', rel: { mode: 'table', n: 1, years: 1 },
      po: { n: 4, legs: [2, 2, 2], leaderFinal: true, desc: 'two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final; if the table leader did not win them, it meets the winner in a two-legged grand final' },
    } }],
    feeder: { size: 6, quality: 43 },
    cups: [{ name: 'Costa Rican Cup', final: [12, 13] }],
    suffix: CA,
    blocked: 'Saprissa|Deportivo Saprissa|Alajuelense|Liga Deportiva Alajuelense|Herediano|Club Sport Herediano|Cartaginés|Club Sport Cartaginés|Puntarenas|Puntarenas FC|Pérez Zeledón|Municipal Pérez Zeledón|San Carlos|AD San Carlos|Sporting FC|Sporting San José|Liberia|Municipal Liberia|Guanacasteca|Santos de Guápiles|Grecia|Jicaral|Escorpiones|Escorpiones de Belén|Inter San Carlos|Limón|Uruguay de Coronado|Carmelita|Universidad de Costa Rica|Brujas',
    towns: T(`San José:9.93:-84.08:3;Alajuela:10.02:-84.21:2;Heredia:10.00:-84.12:2;Cartago:9.86:-83.92:2;Puntarenas:9.98:-84.83;Liberia:10.63:-85.44;Limón:9.99:-83.03;San Isidro de El General:9.37:-83.70;Ciudad Quesada:10.32:-84.43;Grecia:10.07:-84.31;Guápiles:10.22:-83.78;Belén:9.98:-84.18;Desamparados:9.90:-84.06;Escazú:9.92:-84.14;Nicoya:10.15:-85.45;Santa Bárbara:10.04:-84.16;Coronado:9.98:-84.00;Turrialba:9.90:-83.68;Santa Ana:9.93:-84.18;Paraíso:9.84:-83.87;Tibás:9.96:-84.08`),
  },
  {
    // Twelve clubs. Simplified: each tournament is a home-and-away league (the real one splits north and centre
    // groups). 3rd to 6th play two-legged ties for semi-final places against the top two; two-legged semi-finals and
    // final. Simplified: the bottom club in the season table goes down (the real decider is a play-off between the
    // last-placed clubs of each tournament).
    code: 'HON', name: 'Honduras', conf: 'Central America', start: [7, 31], end: [5, 23],
    tiers: [{ name: 'Liga Nacional', size: 12, quality: 50, spread: 4.5, apcl: {
      phases: [{ name: 'Apertura', from: [7, 31], to: [12, 6] }, { name: 'Clausura', from: [1, 10, 1], to: [5, 2, 1] }],
      split: 'mirror2', rel: { mode: 'table', n: 1, years: 1 },
      po: { n: 6, legs: [2, 2, 2], desc: 'two-legged ties between 3rd and 6th and between 4th and 5th, then two-legged semi-finals against the top two and a two-legged final' },
    } }],
    feeder: { size: 6, quality: 41 },
    cups: [{ name: 'Honduran Cup', final: [12, 13] }],
    suffix: CA,
    blocked: 'Olimpia|CD Olimpia|Motagua|FC Motagua|Real España|Marathón|CD Marathón|Platense|Vida|CD Vida|Victoria|CD Victoria|Lobos UPNFM|Olancho FC|Génesis|Juticalpa|Real Sociedad|Honduras Progreso|Atlético Independiente|Estrella Roja|Arsenal SAO|Parrillas One|Real Juventud',
    towns: T(`Tegucigalpa:14.07:-87.19:3;San Pedro Sula:15.50:-88.03:3;La Ceiba:15.78:-86.79:2;Choloma:15.61:-87.95;El Progreso:15.40:-87.80;Puerto Cortés:15.84:-87.94;Comayagua:14.45:-87.64;Siguatepeque:14.60:-87.83;Juticalpa:14.66:-86.22;Danlí:14.03:-86.58;Choluteca:13.30:-87.19;Tocoa:15.68:-86.00;Santa Rosa de Copán:14.77:-88.78;Tela:15.78:-87.46;Olanchito:15.48:-86.57;Villanueva:15.32:-87.99;La Lima:15.43:-87.91;Catacamas:14.85:-85.89;Trujillo:15.92:-85.95;Roatán:16.32:-86.54`),
  },
  {
    // Twelve clubs, 22 games per tournament; from 2026 only the top six reach the play-offs (as Honduras). The two
    // lowest clubs in the season table go down.
    code: 'GUA', name: 'Guatemala', conf: 'Central America', start: [7, 25], end: [5, 23],
    tiers: [{ name: 'Liga Nacional', size: 12, quality: 50, spread: 4.5, apcl: {
      phases: [{ name: 'Apertura', from: [7, 25], to: [11, 29] }, { name: 'Clausura', from: [1, 10, 1], to: [4, 25, 1] }],
      split: 'mirror2', rel: { mode: 'table', n: 2, years: 1 },
      po: { n: 6, legs: [2, 2, 2], desc: 'two-legged ties between 3rd and 6th and between 4th and 5th, then two-legged semi-finals against the top two and a two-legged final' },
    } }],
    feeder: { size: 8, quality: 41 },
    cups: [{ name: 'Guatemalan Cup', final: [5, 9] }],
    suffix: CA,
    blocked: 'Municipal|CSD Municipal|Comunicaciones|Comunicaciones FC|Antigua GFC|Antigua|Xelajú|Xelajú MC|Deportivo Mixco|Mixco|Guastatoya|Cobán Imperial|Malacateco|Marquense|Deportivo Marquense|Mictlán|Achuapa|Zacapa|Suchitepéquez|San Pedro|Deportivo Iztapa|Sacachispas|Coatepeque|Nueva Concepción|Petapa|Siquinalá|Sololá|Chiantla|Aurora FC',
    towns: T(`Guatemala City:14.63:-90.51:4;Mixco:14.63:-90.61;Villa Nueva:14.53:-90.59;Quetzaltenango:14.84:-91.52:2;Antigua Guatemala:14.56:-90.73;Escuintla:14.30:-90.79;Cobán:15.47:-90.37;Huehuetenango:15.32:-91.47;Mazatenango:14.53:-91.50;Retalhuleu:14.53:-91.68;Zacapa:14.97:-89.53;Chiquimula:14.80:-89.54;Jalapa:14.63:-89.99;Coatepeque:14.70:-91.86;San Marcos:14.97:-91.80;Malacatán:14.91:-92.06;Guastatoya:14.85:-90.07;Puerto Barrios:15.73:-88.59;Iztapa:13.93:-90.71;Sololá:14.77:-91.18;Chimaltenango:14.66:-90.82;Jutiapa:14.29:-89.90;Santa Lucía Cotzumalguapa:14.33:-91.02`),
  },
  {
    // Twelve clubs, 22 games per tournament, top six into the play-offs; the final is a single match. One down.
    // Simplified: the league's planned cut to ten clubs and the two-year freeze on promotion are not modelled.
    code: 'SLV', name: 'El Salvador', conf: 'Central America', start: [7, 24], end: [5, 23],
    tiers: [{ name: 'Primera División', size: 12, quality: 47, spread: 4, apcl: {
      phases: [{ name: 'Apertura', from: [7, 24], to: [11, 22] }, { name: 'Clausura', from: [1, 17, 1], to: [4, 25, 1] }],
      split: 'mirror2', rel: { mode: 'table', n: 1, years: 1 },
      po: { n: 6, legs: [2, 2, 1], desc: 'two-legged ties between 3rd and 6th and between 4th and 5th, two-legged semi-finals against the top two, and a single-match final' },
    } }],
    feeder: { size: 6, quality: 39 },
    cups: [],
    suffix: CA,
    blocked: 'FAS|CD FAS|Alianza|Alianza FC|Águila|CD Águila|Luis Ángel Firpo|LA Firpo|Isidro Metapán|Metapán|Municipal Limeño|Once Deportivo|Platense|Platense Zacatecoluca|Zacatecoluca|Hércules|Fuerte San Francisco|Inter FA|Cacahuatique|Atlético Balboa|Dragón|Santa Tecla|Jocoro|Chalatenango',
    towns: T(`San Salvador:13.69:-89.19:3;Santa Ana:13.99:-89.56:2;San Miguel:13.48:-88.18:2;Soyapango:13.71:-89.14;Santa Tecla:13.68:-89.28;Mejicanos:13.72:-89.21;Apopa:13.81:-89.18;Usulután:13.34:-88.44;Sonsonate:13.72:-89.72;Metapán:14.33:-89.45;Zacatecoluca:13.51:-88.87;La Unión:13.34:-87.84;Chalatenango:14.04:-88.94;Ahuachapán:13.92:-89.85;Cojutepeque:13.72:-88.94;San Vicente:13.64:-88.78;Ilobasco:13.84:-88.85;Santa Rosa de Lima:13.62:-87.89;Jocoro:13.62:-88.02;Ciudad Barrios:13.77:-88.27;Acajutla:13.59:-89.83`),
  },
  {
    // Twelve clubs. Simplified: each tournament is a home-and-away league (the real one has East and West conferences
    // of six). 3rd to 6th play single-match ties for semi-final places against the top two; two-legged semi-finals and a
    // single-match final. One down.
    code: 'PAN', name: 'Panama', conf: 'Central America', start: [7, 24], end: [5, 23],
    tiers: [{ name: 'Liga Panameña', size: 12, quality: 48, spread: 4, apcl: {
      phases: [{ name: 'Apertura', from: [7, 24], to: [11, 15] }, { name: 'Clausura', from: [1, 17, 1], to: [4, 25, 1] }],
      split: 'mirror2', rel: { mode: 'table', n: 1, years: 1 },
      po: { n: 6, legs: [1, 2, 1], desc: 'single-match ties between 3rd and 6th and between 4th and 5th, two-legged semi-finals against the top two, and a single-match final' },
    } }],
    feeder: { size: 6, quality: 40 },
    cups: [{ name: 'Panamanian Cup', final: [12, 6] }],
    suffix: CA,
    blocked: 'Tauro|Tauro FC|Plaza Amador|CD Plaza Amador|Árabe Unido|Deportivo Árabe Unido|San Francisco FC|Alianza FC|CAI|Independiente|Club Atlético Independiente|Sporting San Miguelito|Sporting SM|Veraguas United|Herrera FC|Umecit|Umecit FC|CD Universitario|Unión Coclé|Costa del Este|Chorrillo FC|Santa Gema|Atlético Chiriquí|Atlético Veragüense|Potros del Este',
    towns: T(`Panama City:8.98:-79.52:4;San Miguelito:9.03:-79.50:2;Colón:9.36:-79.90;La Chorrera:8.88:-79.78;Arraiján:8.95:-79.65;David:8.43:-82.43;Santiago de Veraguas:8.10:-80.98;Chitré:7.96:-80.43;Penonomé:8.52:-80.36;Aguadulce:8.24:-80.55;Las Tablas:7.76:-80.27;Boquete:8.78:-82.44;Changuinola:9.43:-82.52;Bugaba:8.48:-82.62;Costa del Este:9.01:-79.47;Chepo:9.17:-79.10;Capira:8.76:-79.88;Antón:8.40:-80.27`),
  },
  {
    // Fourteen clubs play three rounds (39 games); the top six play off for the title (3rd v 6th and 4th v 5th in one
    // match, two-legged semi-finals against the top two, a single-match final). Two down.
    code: 'JAM', name: 'Jamaica', conf: 'Caribbean', start: [9, 13], end: [5, 23],
    tiers: [{ name: 'Premier League', size: 14, rr: 3, down: 2, quality: 44, spread: 4,
      po: { seeds: [1, 2, 3, 4, 5, 6], template: 'qf6', legs: [1, 2, 1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Quarter-finals', 'Semi-finals', 'Final'], desc: 'the top six play off for the title: single-match ties between 3rd and 6th and between 4th and 5th, two-legged semi-finals against the top two, and a single-match final' } }],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Jamaican Cup', final: [5, 9] }],
    suffix: EN,
    blocked: 'Portmore United|Cavalier|Cavalier FC|Mount Pleasant|Mount Pleasant FA|Arnett Gardens|Harbour View|Waterhouse|Waterhouse FC|Tivoli Gardens|Montego Bay United|Dunbeholden|Molynes United|Humble Lion|Humble Lions|Tru-Juice|Spanish Town Police|Chapelton Maroons|Vere United|Racing United|Lennon|Faulkland',
    towns: T(`Kingston:17.99:-76.79:4;Portmore:17.95:-76.88:2;Spanish Town:17.99:-76.96:2;Montego Bay:18.47:-77.92:2;May Pen:17.97:-77.25;Mandeville:18.04:-77.51;Ocho Rios:18.41:-77.10;Old Harbour:17.94:-77.11;Savanna-la-Mar:18.22:-78.13;Port Antonio:18.18:-76.45;Linstead:18.14:-77.03;Falmouth:18.49:-77.66;Morant Bay:17.88:-76.41;Lucea:18.45:-78.17;St. Ann's Bay:18.44:-77.20;Black River:18.03:-77.85;Clarendon Park:17.93:-77.35;Half Way Tree:18.01:-76.80`),
  },
  {
    // Eight clubs meet four times each (28 games); no promotion or relegation. The top four play two-legged semi-finals
    // (1st v 4th, 2nd v 3rd) and a single-match final hosted by the higher seed.
    code: 'CAN', name: 'Canada', conf: 'North America', calYear: true, start: [4, 4], end: [11, 22],
    tiers: [{ name: 'Premier League', size: 8, rr: 4, closed: true, quality: 50, spread: 3.5,
      po: { seeds: [1, 2, 3, 4], template: 'sf4', legs: [2, 1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Semi-finals', 'Final'], desc: 'the top four play two-legged semi-finals (1st against 4th, 2nd against 3rd) and a single-match final hosted by the higher seed' } }],
    feeder: null,
    cups: [],
    suffix: EN,
    blocked: 'Forge FC|Cavalry FC|Atlético Ottawa|Pacific FC|HFX Wanderers|Halifax Wanderers|Vancouver FC|York United|Inter Toronto|Inter Toronto FC|FC Edmonton|Valour FC|FC Supra|Toronto FC|CF Montréal|Vancouver Whitecaps',
    towns: T(`Hamilton:43.26:-79.87;Calgary:51.05:-114.07;Ottawa:45.42:-75.70;Langford:48.45:-123.50;Halifax:44.65:-63.58;Langley:49.10:-122.66;Toronto:43.65:-79.38;Montreal:45.50:-73.57;Winnipeg:49.90:-97.14;Edmonton:53.55:-113.49;Saskatoon:52.13:-106.67;Quebec City:46.81:-71.21;London:42.98:-81.25;Kitchener:43.45:-80.49`),
  },
];
