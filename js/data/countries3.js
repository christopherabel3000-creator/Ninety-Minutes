// Batch 3: the Americas' big leagues and more of Europe (2026-27 formats; calendar-year leagues use the
// 2027 rules from the start). Generic league and cup names; fictional clubs in real towns.
//
// apcl: two short tournaments a season (Apertura and Clausura), each with its own table and play-off.
//   phases: [{ name, from: [m, d, yearOffset], to }], split: 'mirror' (everyone once in each, venues swapped)
//   or 'half' (everyone once over the year plus a rivals' round), po: { n, legs, ruleByRound, neutralFrom, desc },
//   annualTitle: the overall table also crowns a league champion, rel: { years } relegation by overall table and average.

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });

export const BATCH3 = [
  {
    // From 2026-27 there is no promotion or relegation between the top division and the level below.
    code: 'MEX', name: 'Mexico', conf: 'North and Central America', start: [7, 16], end: [5, 31],
    tiers: [
      { name: 'Primera División', size: 18, closed: true, quality: 64, spread: 4.5, apcl: {
        phases: [{ name: 'Apertura', from: [7, 16], to: [11, 8] }, { name: 'Clausura', from: [1, 9, 1], to: [4, 26, 1] }],
        split: 'mirror',
        po: { n: 8, legs: [2, 2, 2], ruleByRound: [{ seedWins: true }, { seedWins: true }, {}],
          desc: 'quarter-finals and semi-finals over two legs, the better-placed club going through if level on aggregate, then a two-legged final with extra time and penalties' },
      } },
    ],
    feeder: null,
    cups: [],
    suffix: ['Club {T}', 'Deportivo {T}', 'Atlético {T}', '{T} FC', 'Real {T}', 'Unión {T}', 'Racing {T}', 'Inter {T}', 'Sporting {T}', 'Estudiantes {T}', 'Halcones de {T}', 'Coyotes de {T}', 'Águilas de {T}', 'Lobos de {T}'],
    blocked: 'Club América|Club León|Club Puebla|Club Tijuana|Club Necaxa|Atlético San Luis|Club Atlas|Tigres UANL|Rayados Monterrey|CF Monterrey|Monterrey FC|Toluca FC|Deportivo Toluca|Pachuca FC|CF Pachuca|Querétaro FC|Santos Laguna|Mazatlán FC|FC Juárez|Club Atlante|Atlante FC|Cruz Azul|Pumas UNAM|Chivas Guadalajara|Guadalajara FC|Atlético Morelia|Club Celaya|Venados de Mérida|Alebrijes de Oaxaca|Dorados de Sinaloa|Correcaminos|Mineros de Zacatecas|Leones Negros|Cancún FC|Tlaxcala FC|Club Irapuato|Toros de Celaya|Lobos BUAP|Club Tepatitlán|Atlético Morelia|Club Querétaro|Club Veracruz|Tiburones Rojos|Club Durango|Club Saltillo|Club Acapulco',
    towns: T(`Ciudad de México:19.43:-99.13:3;Guadalajara:20.67:-103.35:2;Monterrey:25.69:-100.32:2;Puebla:19.04:-98.21;Toluca:19.29:-99.65;León:21.12:-101.68;Pachuca:20.10:-98.76;Querétaro:20.59:-100.39;Torreón:25.54:-103.41;Tijuana:32.51:-117.04;Aguascalientes:21.88:-102.29;Mazatlán:23.24:-106.41;Ciudad Juárez:31.69:-106.42;San Luis Potosí:22.15:-100.98;Morelia:19.70:-101.19;Cancún:21.16:-86.85;Veracruz:19.17:-96.13;Mérida:20.97:-89.62;Hermosillo:29.07:-110.96;Chihuahua:28.63:-106.07;Culiacán:24.81:-107.39;Zacatecas:22.77:-102.58;Oaxaca:17.07:-96.73;Celaya:20.52:-100.81;Saltillo:25.42:-101.00`),
  },
  {
    // From 2027: 30 clubs, every club meets every other once over the year (15 games in each tournament).
    code: 'ARG', name: 'Argentina', conf: 'South America', calYear: true, start: [1, 23], end: [12, 13],
    tiers: [
      { name: 'Primera División', size: 30, quality: 66, spread: 5, apcl: {
        phases: [{ name: 'Apertura', from: [1, 23], to: [5, 10] }, { name: 'Clausura', from: [7, 17], to: [11, 22] }],
        split: 'half', annualTitle: true, rel: { years: 3 },
        po: { n: 16, legs: [1, 1, 1, 1], neutralFrom: 2, ruleByRound: [{ noET: true }, { noET: true }, { noET: true }, {}],
          desc: 'single matches, 1st against 16th and so on; the better-placed club hosts the round of 16 and quarter-finals, the semi-finals and final are at neutral grounds; level matches go to penalties, the final to extra time first' },
      } },
      // Simplified: two zones of 18, each zone winner promoted (the real second promotion goes through a play-off).
      { name: 'Primera Nacional', size: 18, start: [2, 6], end: [11, 15], groups: [{ name: 'Zone A', lat: -34.0, lon: -60.0 }, { name: 'Zone B', lat: -31.0, lon: -64.0 }], up: 1, down: 1, quality: 56, spread: 3 },
    ],
    feeder: { size: 10, quality: 50 },
    cups: [{ name: 'Argentine Cup', final: [11, 29] }],
    suffix: ['Club Atlético {T}', 'Deportivo {T}', 'Sportivo {T}', 'Atlético {T}', '{T} Juniors', 'Club Social {T}', 'Unión {T}', 'Defensores de {T}', 'Talleres de {T}', 'Estudiantes de {T}', 'Gimnasia de {T}', 'Racing de {T}', 'Sarmiento de {T}', 'Ferro de {T}'],
    blocked: 'Estudiantes de La Plata|Gimnasia de La Plata|Gimnasia de Jujuy|Gimnasia de Mendoza|Talleres de Córdoba|Talleres de Remedios de Escalada|Racing de Córdoba|Unión de Santa Fe|Atlético Tucumán|Sarmiento de Junín|Defensores de Belgrano|Deportivo Morón|Deportivo Merlo|Deportivo Riestra|Atlético Rafaela|Club Atlético Tigre|Club Atlético Lanús|Club Atlético Banfield|Club Atlético Temperley|Sportivo Italiano|Deportivo Maipú|Godoy Cruz|Independiente Rivadavia|Central Córdoba|Instituto de Córdoba|Belgrano de Córdoba|Olimpo de Bahía Blanca|Aldosivi|Alvarado de Mar del Plata|Estudiantes de Río Cuarto|Chacarita Juniors|Argentinos Juniors|Boca Juniors|All Boys|Deportivo Armenio|Almagro|Club Atlético Atlanta|Ferro Carril Oeste|Club Atlético Platense|Club Atlético Huracán|Club Atlético San Lorenzo|Club Atlético Independiente|Club Atlético Rosario Central|Club Atlético Newell|Club Atlético Colón|Club Atlético Patronato|Club Atlético Quilmes|Club Atlético Barracas Central|Club Atlético Los Andes|Club Atlético San Telmo|Club Atlético Brown|Deportivo Madryn|Club Atlético Güemes|Club Atlético Mitre|Sportivo Belgrano|Atlético Güemes|Gimnasia de Concepción del Uruguay|Defensores de Pronunciamiento|Racing de Olavarría|Ferro de General Pico|Club Atlético Tucumán|Club Atlético Chaco For Ever|Deportivo Morón',
    towns: T(`Avellaneda:-34.66:-58.37:2;Lanús:-34.70:-58.39;Lomas de Zamora:-34.76:-58.40;Quilmes:-34.72:-58.25;La Plata:-34.92:-57.95:2;Florencio Varela:-34.81:-58.27;Berazategui:-34.76:-58.21;Almirante Brown:-34.80:-58.39;Morón:-34.65:-58.62;Merlo:-34.66:-58.73;Moreno:-34.65:-58.79;San Martín:-34.57:-58.54;San Isidro:-34.47:-58.53;Tigre:-34.43:-58.58;Vicente López:-34.53:-58.48;Tres de Febrero:-34.60:-58.56;Hurlingham:-34.59:-58.64;Ituzaingó:-34.66:-58.67;La Matanza:-34.67:-58.56;Ezeiza:-34.85:-58.52;Escobar:-34.35:-58.79;Pilar:-34.46:-58.91;Zárate:-34.10:-59.03;Campana:-34.16:-58.96;Luján:-34.57:-59.11;Palermo:-34.58:-58.43;Boedo:-34.63:-58.42;Liniers:-34.64:-58.52;Parque Patricios:-34.64:-58.40;Floresta:-34.63:-58.48;Caballito:-34.62:-58.44;Villa Crespo:-34.60:-58.44;Núñez:-34.55:-58.46;Barracas:-34.65:-58.38;Flores:-34.63:-58.46;Rosario:-32.95:-60.65:2;Córdoba:-31.42:-64.18:3;Santa Fe:-31.63:-60.70:2;Mendoza:-32.89:-68.84:2;Tucumán:-26.81:-65.22:2;Mar del Plata:-38.00:-57.56:2;Bahía Blanca:-38.72:-62.27;Salta:-24.79:-65.41;Jujuy:-24.19:-65.30;Santiago del Estero:-27.79:-64.26;Paraná:-31.73:-60.53;Rafaela:-31.25:-61.49;San Juan:-31.54:-68.54;San Luis:-33.30:-66.34;Resistencia:-27.46:-58.98;Corrientes:-27.47:-58.83;Posadas:-27.37:-55.90;Neuquén:-38.95:-68.06;Junín:-34.59:-60.95;Pergamino:-33.89:-60.57;Tandil:-37.32:-59.13;Olavarría:-36.89:-60.32;Río Cuarto:-33.12:-64.35;Venado Tuerto:-33.75:-61.97;Puerto Madryn:-42.77:-65.04;Concepción del Uruguay:-32.48:-58.24;General Pico:-35.66:-63.76`),
  },
  {
    code: 'BRA', name: 'Brazil', conf: 'South America', calYear: true, start: [1, 28], end: [12, 6], tiebreak: 'wins',
    tiers: [
      { name: 'Série Ouro', size: 20, down: 4, quality: 69, spread: 6 },
      // Two up automatically; 3rd v 6th and 4th v 5th over two legs for two more places.
      { name: 'Série Prata', size: 20, start: [3, 21], end: [11, 28], up: 2, down: 4, po: { seeds: [3, 4, 5, 6], template: 'pairs', legs: [2] }, quality: 59, spread: 3.5 },
      // Simplified: a double round robin with four up and two down (the real level 3 has a group stage and is growing to 24 and then 28 clubs).
      { name: 'Série Bronze', size: 20, start: [4, 5], end: [10, 25], up: 4, down: 2, quality: 52, spread: 3 },
    ],
    feeder: { size: 12, quality: 46 },
    cups: [{ name: 'Brazilian Cup', twoLegSemis: true, final: [11, 29] }],
    suffix: ['EC {T}', '{T} FC', 'Atlético {T}', 'Esporte Clube {T}', 'América {T}', 'Sport {T}', 'União {T}', 'Associação {T}', 'Clube Atlético {T}', 'Ferroviário {T}', 'Operário {T}', 'Grêmio {T}', 'Nacional {T}', 'Paulista {T}'],
    blocked: 'Atlético Mineiro|Atlético Goianiense|América Mineiro|Grêmio Porto Alegre|Sport Recife|América de Natal|América Natal|Ferroviário Fortaleza|Operário Ponta Grossa|Nacional Manaus|Fortaleza EC|EC Vitória|Paulista Jundiaí|EC Bahia|EC Juventude|Esporte Clube Bahia|Clube Atlético Paranaense|Atlético Paranaense|Santos FC|Botafogo|Flamengo|Fluminense|Vasco da Gama|Corinthians|Palmeiras|São Paulo FC|Cruzeiro|Internacional|Coritiba|Paraná Clube|Goiás EC|Vila Nova|Criciúma EC|Avaí FC|Figueirense|Chapecoense|Joinville EC|Londrina EC|Ponte Preta|Guarani FC|Ceará SC|Náutico|Santa Cruz|CRB|CSA|Sampaio Corrêa|Remo|Paysandu|Cuiabá EC|Mirassol FC|Ituano FC|Novorizontino|Botafogo SP|Volta Redonda FC|Tombense|ABC FC|Brusque FC|Ypiranga FC|Caxias EC|Esporte Clube Pelotas|Brasil de Pelotas|Operário Ferroviário|Atlético Clube Goianiense|América FC|Sport Club Recife|União Rondonópolis|Associação Ferroviária|EC São Bernardo|São Bernardo FC|Santo André|Água Santa|Grêmio Novorizontino|Grêmio Anápolis|Anápolis FC|Nacional Patos|Paulista FC',
    towns: T(`São Paulo:-23.55:-46.63:4;Rio de Janeiro:-22.91:-43.17:4;Belo Horizonte:-19.92:-43.94:3;Porto Alegre:-30.03:-51.23:2;Curitiba:-25.43:-49.27:3;Salvador:-12.97:-38.50:2;Recife:-8.05:-34.88:3;Fortaleza:-3.73:-38.52:2;Goiânia:-16.69:-49.26:2;Belém:-1.46:-48.49:2;Florianópolis:-27.60:-48.55:2;Campinas:-22.91:-47.06:2;Santos:-23.96:-46.33;Ribeirão Preto:-21.18:-47.81;Natal:-5.79:-35.21:2;Maceió:-9.67:-35.74:2;São Luís:-2.53:-44.30;Manaus:-3.12:-60.02;Cuiabá:-15.60:-56.10;Campo Grande:-20.47:-54.62;João Pessoa:-7.12:-34.86;Teresina:-5.09:-42.80;Aracaju:-10.91:-37.07;Vitória:-20.32:-40.34;Juiz de Fora:-21.76:-43.35;Londrina:-23.31:-51.16;Maringá:-23.42:-51.94;Chapecó:-27.10:-52.62;Criciúma:-28.68:-49.37;Joinville:-26.30:-48.85;Caxias do Sul:-29.17:-51.18:2;Pelotas:-31.77:-52.34;Novo Hamburgo:-29.69:-51.13;Bragança Paulista:-22.95:-46.54;Mirassol:-20.82:-49.52;Sorocaba:-23.50:-47.46;Bauru:-22.31:-49.06;Piracicaba:-22.73:-47.65;Jundiaí:-23.19:-46.88;Volta Redonda:-22.52:-44.10;Campos:-21.75:-41.32;Uberlândia:-18.92:-48.28;Ipatinga:-19.47:-42.54;Brasília:-15.79:-47.88:2;Anápolis:-16.33:-48.95;Palmas:-10.18:-48.33;Porto Velho:-8.76:-63.90;Feira de Santana:-12.27:-38.97;Campina Grande:-7.23:-35.88;Caruaru:-8.28:-35.98;Itu:-23.26:-47.30;Novo Horizonte:-21.47:-49.22;Barueri:-23.51:-46.88;Santo André:-23.66:-46.53;São Bernardo:-23.69:-46.56;Guarulhos:-23.45:-46.53;Ponta Grossa:-25.09:-50.16;Rondonópolis:-16.47:-54.64;Patos:-7.02:-37.28`),
  },
  {
    code: 'RUS', name: 'Russia', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 8, 2, 28]],
    tiers: [
      // 15th and 16th go down; 13th and 14th play 4th and 3rd in the level below over two legs.
      { name: 'Premier Liga', size: 16, down: 2, quality: 65, spread: 5.5 },
      { name: 'Pervaya Liga', size: 18, up: 2, down: 3, relWith: { source: 'pos', pairs: [[14, 3], [13, 4]], legs: 2 }, quality: 55, spread: 3 },
    ],
    feeder: { size: 10, quality: 49 },
    cups: [{ name: 'Russian Cup', twoLegSemis: true, final: [5, 24] }],
    suffix: ['FC {T}', 'FK {T}', 'Dinamo {T}', 'Lokomotiv {T}', 'Torpedo {T}', 'Spartak {T}', 'Krylya {T}', 'Akron {T}', 'Neftekhimik {T}', 'Metallurg {T}', 'Energiya {T}', 'Avangard {T}', 'Sokol {T}', 'Volga {T}'],
    blocked: 'Spartak Moscow|CSKA Moscow|Lokomotiv Moscow|Dinamo Moscow|Torpedo Moscow|Zenit St Petersburg|Zenit Saint Petersburg|Krasnodar|FC Krasnodar|Rostov|FC Rostov|Rubin Kazan|Akhmat Grozny|Krylya Sovetov Samara|Akron Tolyatti|Fakel Voronezh|Orenburg|FC Orenburg|Ural Yekaterinburg|Dinamo Makhachkala|Nizhny Novgorod|Pari Nizhny Novgorod|Baltika Kaliningrad|Khimki|Sochi|FC Sochi|Arsenal Tula|Rotor Volgograd|Tom Tomsk|Shinnik Yaroslavl|SKA Khabarovsk|Yenisey Krasnoyarsk|Chernomorets Novorossiysk|Volga Ulyanovsk|Sokol Saratov|Neftekhimik Nizhnekamsk|KAMAZ Naberezhnye Chelny|Tekstilshchik Ivanovo|Alania Vladikavkaz|Spartak Kostroma|Kuban Krasnodar|Amkar Perm|Zvezda Perm|Metallurg Lipetsk|Avangard Kursk|Torpedo Vladimir|Luch Vladivostok|Dinamo Barnaul|Irtysh Omsk|Rodina Moscow|Leningradets|Murom|Dinamo Bryansk|Energiya Khabarovsk|Volga Tver',
    towns: T(`Moscow:55.76:37.62:5;Saint Petersburg:59.94:30.31:2;Kazan:55.79:49.12;Krasnodar:45.04:38.98;Rostov-on-Don:47.24:39.71;Samara:53.20:50.15;Tolyatti:53.51:49.42;Voronezh:51.66:39.20;Orenburg:51.77:55.10;Yekaterinburg:56.84:60.61;Makhachkala:42.98:47.50;Nizhny Novgorod:56.33:44.00;Kaliningrad:54.71:20.51;Khimki:55.89:37.44;Sochi:43.60:39.73;Tula:54.19:37.62;Volgograd:48.71:44.51;Tomsk:56.48:84.95;Yaroslavl:57.63:39.87;Khabarovsk:48.48:135.07;Krasnoyarsk:56.01:92.89;Novorossiysk:44.72:37.77;Ulyanovsk:54.32:48.40;Saratov:51.53:46.03;Nizhnekamsk:55.64:51.82;Naberezhnye Chelny:55.73:52.41;Ivanovo:57.00:40.97;Vladikavkaz:43.02:44.68;Kostroma:57.77:40.93;Perm:58.01:56.25;Lipetsk:52.61:39.60;Kursk:51.73:36.19;Vladimir:56.13:40.41;Vladivostok:43.12:131.89;Barnaul:53.35:83.78;Omsk:54.99:73.37;Novosibirsk:55.03:82.92;Grozny:43.32:45.69;Tver:56.86:35.90;Bryansk:53.24:34.36;Ufa:54.74:55.97;Chelyabinsk:55.16:61.40;Astrakhan:46.35:48.04;Stavropol:45.04:41.97`),
  },
  {
    code: 'ISR', name: 'Israel', conf: 'Europe', start: [8, 22], end: [5, 25],
    tiers: [
      // After 26 games: the top six play home and away, the bottom eight once each, keeping their points.
      { name: 'Premier League', size: 14, split: { groups: [[1, 6], [7, 14]], rr: [2, 1], names: ['Championship round', 'Relegation round'] }, down: 2, quality: 62, spread: 5 },
      { name: 'National League', size: 16, split: { groups: [[1, 8], [9, 16]], rr: [1, 1], names: ['Promotion round', 'Relegation round'] }, up: 2, down: 2, quality: 52, spread: 3 },
    ],
    feeder: { size: 8, quality: 46 },
    cups: [{ name: 'Israeli Cup', final: [5, 19] }],
    suffix: ['Maccabi {T}', 'Hapoel {T}', 'Beitar {T}', 'Bnei {T}', 'Ironi {T}', 'Sektzia {T}', 'Agudat {T}', 'Shimshon {T}', 'Elitzur {T}', 'Hakoah {T}', 'FC {T}', 'Moadon {T}', 'Tzeirei {T}', 'Kfar {T}'],
    blocked: 'Maccabi Tel Aviv|Hapoel Tel Aviv|Maccabi Haifa|Hapoel Haifa|Beitar Jerusalem|Hapoel Jerusalem|Hapoel Beer Sheva|Maccabi Netanya|Bnei Sakhnin|Maccabi Petah Tikva|Hapoel Petah Tikva|Ironi Kiryat Shmona|Hapoel Kiryat Shmona|Ironi Tiberias|Hapoel Hadera|Maccabi Bnei Reineh|Bnei Yehuda|Hapoel Ra\'anana|Sektzia Ness Ziona|Hapoel Ironi Rishon LeZion|Hapoel Rishon LeZion|Maccabi Herzliya|Hapoel Kfar Saba|Hapoel Afula|Hapoel Nof HaGalil|Hapoel Umm al-Fahm|Hapoel Ramat Gan|Hakoah Amidar Ramat Gan|Maccabi Kabilio Jaffa|Hapoel Acre|Maccabi Ahi Nazareth|Hapoel Ashkelon|Maccabi Ashdod|FC Ashdod|Hapoel Ironi Ashdod|Beitar Tel Aviv|Hapoel Holon|Maccabi Yavne|Hapoel Eilat|Hapoel Kfar Shalem|Agudat Sport Ashdod|Hapoel Rehovot|Maccabi Kiryat Gat|Ironi Modiin|Hapoel Raanana',
    towns: T(`Tel Aviv:32.08:34.78:3;Jerusalem:31.77:35.21:2;Haifa:32.79:34.99:2;Beersheba:31.25:34.79;Netanya:32.33:34.86;Petah Tikva:32.09:34.89:2;Rishon LeZion:31.97:34.80;Ashdod:31.80:34.65:2;Ashkelon:31.67:34.57;Holon:32.01:34.78;Ramat Gan:32.07:34.82;Rehovot:31.89:34.81;Herzliya:32.16:34.84;Kfar Saba:32.18:34.91;Ra'anana:32.18:34.87;Hadera:32.44:34.92;Afula:32.61:35.29;Tiberias:32.79:35.53;Kiryat Shmona:33.21:35.57;Sakhnin:32.86:35.30;Nazareth:32.70:35.30;Umm al-Fahm:32.52:35.15;Acre:32.93:35.08;Nof HaGalil:32.71:35.33;Ness Ziona:31.93:34.80;Yavne:31.88:34.74;Kiryat Gat:31.61:34.76;Eilat:29.56:34.95;Modiin:31.90:35.01;Reineh:32.72:35.31;Jaffa:32.05:34.75`),
  },
  {
    code: 'CYP', name: 'Cyprus', conf: 'Europe', start: [8, 22], end: [5, 16],
    tiers: [
      { name: 'First Division', size: 14, split: { groups: [[1, 6], [7, 14]], rr: [2, 1], names: ['Championship round', 'Relegation round'] }, down: 3, quality: 61, spread: 5 },
      { name: 'Second Division', size: 16, up: 3, down: 3, quality: 50, spread: 3 },
    ],
    feeder: { size: 8, quality: 44 },
    cups: [{ name: 'Cypriot Cup', twoLegSemis: true, final: [5, 20] }],
    suffix: ['AEL {T}', 'AEK {T}', 'Anorthosis {T}', 'Apollon {T}', 'Omonia {T}', 'Olympiakos {T}', 'Ethnikos {T}', 'Doxa {T}', 'Enosis {T}', 'Nea Salamis {T}', 'Aris {T}', 'Digenis {T}', 'Karmiotissa {T}', 'PAEEK {T}'],
    blocked: 'APOEL Nicosia|Omonia Nicosia|Olympiakos Nicosia|AEL Limassol|Apollon Limassol|Aris Limassol|AEK Larnaca|Anorthosis Famagusta|Nea Salamis Famagusta|Ethnikos Achna|Doxa Katokopias|Enosis Neon Paralimni|Karmiotissa Pano Polemidia|Omonia Aradippou|Digenis Morphou|PAEEK Kyrenia|Pafos FC|AEP Paphos|Akritas Chlorakas|Ermis Aradippou|Alki Larnaca|Othellos Athienou|Ayia Napa FC|Krasava Ypsonas|Omonia 29M|Chalkanoras Idaliou|ASIL Lysi|MEAP Nisou|Spartakos Kitiou|Olympias Lympion|Omonia Psevda|Achyronas Liopetriou|EN Parekklisia|Digenis Akritas Morphou|Anagennisi Deryneia|Nikos & Sokratis Erimis|Atromitos Yeroskipou|Peyia 2014|AEZ Zakakiou|Elpida Xylofagou',
    towns: T(`Nicosia:35.17:33.36:4;Limassol:34.68:33.04:3;Larnaca:34.92:33.63:3;Paphos:34.77:32.42:2;Paralimni:35.04:33.98;Achna:35.04:33.80;Ayia Napa:34.99:34.00;Aradippou:34.95:33.59;Katokopia:35.21:33.07;Deryneia:35.06:33.96;Athienou:35.06:33.54;Idalion:35.02:33.42;Ypsonas:34.69:32.96;Lympia:35.00:33.45;Liopetri:35.01:33.90;Xylofagou:34.97:33.84;Geroskipou:34.76:32.46;Peyia:34.88:32.38;Chlorakas:34.81:32.40;Erimi:34.68:32.92;Polemidia:34.70:33.00;Psevdas:34.96:33.47;Nisou:35.08:33.36;Lysi:35.10:33.68;Zakaki:34.66:33.00;Parekklisia:34.73:33.15;Dali:35.02:33.42;Kiti:34.85:33.57;Strovolos:35.14:33.35;Lakatamia:35.12:33.32`),
  },
  {
    code: 'HUN', name: 'Hungary', conf: 'Europe', start: [7, 25], end: [5, 23], breaks: [[12, 14, 2, 1]],
    tiers: [
      { name: 'NB I', size: 12, rr: 3, down: 2, quality: 62, spread: 5 },
      { name: 'NB II', size: 16, up: 2, down: 3, quality: 52, spread: 3 },
    ],
    feeder: { size: 8, quality: 46 },
    cups: [{ name: 'Hungarian Cup', lowerHosts: true, final: [5, 13] }],
    suffix: ['{T} FC', '{T} SE', '{T} TE', '{T} VSC', 'FC {T}', '{T} ETO', '{T} Vasas', '{T} Honvéd', '{T} Haladás', '{T} Diósgyőr', '{T} Kinizsi', '{T} AC', '{T} SC', '{T} Bányász'],
    blocked: 'Ferencváros|Ferencvárosi TC|Újpest FC|MTK Budapest|Budapest Honvéd|Vasas SC|Puskás Akadémia|Debreceni VSC|Paksi FC|Kecskeméti TE|Zalaegerszegi TE|Diósgyőri VTK|Győri ETO|Fehérvár FC|Videoton|Kisvárda FC|Nyíregyháza Spartacus|Szombathelyi Haladás|BFC Siófok|Mezőkövesd Zsóry|Budafoki MTE|Soroksár SC|Békéscsaba 1912 Előre|Kazincbarcika SC|Szeged-Csanád|Szegedi AK|Tatabánya FC|Ajka FC|Pécsi MFC|Dorogi FC|Kozármisleny|Csákvár|Gyirmót FC|Szentlőrinc|Karcag|BVSC Budapest|Mosonmagyaróvári TE|Monor|Komárom VSE|Kaposvári Rákóczi|Szolnoki MÁV|Vác FC|Budaörs|Tiszakécske|Dunaújváros',
    towns: T(`Budapest:47.50:19.04:6;Debrecen:47.53:21.63;Szeged:46.25:20.15;Miskolc:48.10:20.78;Pécs:46.07:18.23;Győr:47.69:17.63;Nyíregyháza:47.96:21.72;Kecskemét:46.91:19.69;Székesfehérvár:47.19:18.41;Szombathely:47.23:16.62;Szolnok:47.17:20.18;Tatabánya:47.57:18.40;Kaposvár:46.36:17.80;Békéscsaba:46.68:21.09;Zalaegerszeg:46.84:16.84;Sopron:47.68:16.58;Eger:47.90:20.37;Veszprém:47.09:17.91;Paks:46.62:18.86;Kisvárda:48.22:22.08;Mezőkövesd:47.81:20.57;Felcsút:47.45:18.59;Siófok:46.91:18.05;Ajka:47.10:17.56;Dorog:47.72:18.73;Vác:47.78:19.13;Dunaújváros:46.96:18.94;Kazincbarcika:48.25:20.64;Mosonmagyaróvár:47.87:17.27;Budaörs:47.46:18.96;Karcag:47.31:20.92;Komárom:47.74:18.12;Gyirmót:47.66:17.67;Tiszakécske:46.94:20.10`),
  },
  {
    code: 'SVK', name: 'Slovakia', conf: 'Europe', start: [7, 25], end: [5, 23], breaks: [[12, 14, 2, 8]],
    tiers: [
      { name: 'Prvá Liga', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Championship group', 'Relegation group'] }, down: 1, quality: 60, spread: 5 },
      { name: 'Druhá Liga', size: 16, up: 1, down: 2, relWith: { source: 'pos', pairs: [[11, 2]], legs: 2 }, quality: 50, spread: 3 },
    ],
    feeder: { size: 8, quality: 44 },
    cups: [{ name: 'Slovak Cup', lowerHosts: true, final: [5, 1] }],
    suffix: ['FK {T}', 'MFK {T}', 'FC {T}', 'ŠK {T}', 'MŠK {T}', 'Spartak {T}', 'Slovan {T}', 'Dukla {T}', 'Tatran {T}', 'Inter {T}', 'Lokomotíva {T}', 'Zemplín {T}', 'Baník {T}', 'Družstevník {T}'],
    blocked: 'Slovan Bratislava|ŠK Slovan Bratislava|Spartak Trnava|MŠK Žilina|DAC Dunajská Streda|AS Trenčín|MFK Ružomberok|FC Košice|MFK Zemplín Michalovce|FK Železiarne Podbrezová|MFK Skalica|KFC Komárno|FC Petržalka|Dukla Banská Bystrica|Tatran Prešov|Inter Bratislava|Lokomotíva Košice|FC Nitra|FK Senica|Spartak Myjava|MFK Dubnica|FC ViOn Zlaté Moravce|MŠK Púchov|Tatran Liptovský Mikuláš|FK Pohronie|Slavoj Trebišov|MFK Zvolen|FK Humenné|Baník Prievidza|Námestovo|Šamorín|MFK Snina|FK Poprad',
    towns: T(`Bratislava:48.15:17.11:3;Košice:48.72:21.26:2;Prešov:49.00:21.24;Žilina:49.22:18.74;Nitra:48.31:18.09;Banská Bystrica:48.74:19.15;Trnava:48.38:17.59;Trenčín:48.89:18.04;Martin:49.07:18.92;Poprad:49.06:20.30;Prievidza:48.77:18.63;Zvolen:48.58:19.13;Michalovce:48.75:21.92;Dunajská Streda:47.99:17.62;Ružomberok:49.08:19.30;Podbrezová:48.82:19.53;Skalica:48.84:17.23;Komárno:47.76:18.13;Senica:48.68:17.37;Myjava:48.76:17.57;Dubnica:48.96:18.17;Zlaté Moravce:48.38:18.40;Púchov:49.12:18.33;Liptovský Mikuláš:49.08:19.61;Trebišov:48.63:21.72;Humenné:48.93:21.91;Námestovo:49.41:19.48;Šamorín:48.03:17.31;Snina:48.99:22.15;Šaľa:48.15:17.88`),
  },
  {
    code: 'SVN', name: 'Slovenia', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 14, 2, 22]],
    tiers: [
      { name: 'Prva Liga', size: 10, rr: 4, down: 1, quality: 59, spread: 5 },
      { name: 'Druga Liga', size: 16, up: 1, down: 2, relWith: { source: 'pos', pairs: [[9, 2]], legs: 2 }, quality: 49, spread: 3 },
    ],
    feeder: { size: 8, quality: 43 },
    cups: [{ name: 'Slovenian Cup', lowerHosts: true, final: [5, 20] }],
    suffix: ['NK {T}', 'ND {T}', 'FC {T}', 'NK {T} Olimpija', 'Rudar {T}', 'Triglav {T}', 'Jadran {T}', 'Aluminij {T}', 'Krka {T}', 'Primorje {T}', 'Svoboda {T}', 'Bravo {T}', 'Tabor {T}', 'Dravinja {T}'],
    blocked: 'NK Olimpija Ljubljana|Olimpija Ljubljana|NK Maribor|NK Celje|NK Koper|NK Domžale|NK Mura|ND Gorica|NK Rudar Velenje|NK Radomlje|NK Bravo|NK Aluminij|NK Primorje|NK Triglav Kranj|NK Tabor Sežana|NK Krka|NK Nafta 1903|NK Bistrica|NK Jadran Dekani|NK Rogaška|NK Dravinja|NK Fužinar|NK Krško|NK Brežice|NK Ilirija|NK Svoboda Ljubljana|NK Beltinci|NK Grosuplje|NK Kalcer Radomlje|NK Drava Ptuj|NK Šmartno|NK Ankaran|NK Dob',
    towns: T(`Ljubljana:46.06:14.51:3;Maribor:46.55:15.65:2;Celje:46.24:15.27;Koper:45.55:13.73;Domžale:46.14:14.59;Murska Sobota:46.66:16.17;Nova Gorica:45.96:13.65;Velenje:46.36:15.11;Radomlje:46.17:14.62;Kidričevo:46.40:15.79;Ajdovščina:45.89:13.91;Kranj:46.24:14.36;Sežana:45.71:13.87;Novo Mesto:45.80:15.17;Lendava:46.56:16.45;Slovenska Bistrica:46.39:15.57;Dekani:45.55:13.81;Rogaška Slatina:46.24:15.64;Slovenske Konjice:46.34:15.42;Ravne:46.54:14.97;Krško:45.96:15.49;Brežice:45.90:15.59;Ptuj:46.42:15.87;Beltinci:46.61:16.24;Grosuplje:45.96:14.66;Šmartno:46.33:15.03;Ankaran:45.58:13.74;Kamnik:46.23:14.61;Trbovlje:46.15:15.05;Jesenice:46.43:14.06`),
  },
  {
    // Level 1 shrinks from 16 to 14 clubs in 2026-27; the split is provisional until the new regulations are confirmed.
    code: 'BUL', name: 'Bulgaria', conf: 'Europe', start: [7, 18], end: [5, 29], breaks: [[12, 14, 2, 14]],
    tiers: [
      { name: 'Parva Liga', size: 14, split: { groups: [[1, 4], [5, 8], [9, 14]], rr: [2, 2, 1], names: ['Championship group', 'European group', 'Relegation group'] }, down: 1, quality: 60, spread: 5 },
      { name: 'Vtora Liga', size: 16, up: 1, down: 3, relWith: { source: 'pos', pairs: [[13, 2]], legs: 1 }, quality: 49, spread: 3 },
    ],
    feeder: { size: 8, quality: 43 },
    cups: [{ name: 'Bulgarian Cup', lowerHosts: true, twoLegSemis: true, final: [5, 20] }],
    suffix: ['FC {T}', 'PFC {T}', 'Lokomotiv {T}', 'Botev {T}', 'Spartak {T}', 'Slavia {T}', 'Levski {T}', 'Dobrudzha {T}', 'Beroe {T}', 'Etar {T}', 'Minyor {T}', 'Marek {T}', 'Septemvri {T}', 'Yantra {T}'],
    blocked: 'Levski Sofia|CSKA Sofia|CSKA 1948 Sofia|Slavia Sofia|Lokomotiv Sofia|Septemvri Sofia|Ludogorets Razgrad|Lokomotiv Plovdiv|Botev Plovdiv|Botev Vratsa|Cherno More Varna|Spartak Varna|Beroe Stara Zagora|Arda Kardzhali|Pirin Blagoevgrad|Krumovgrad|Montana|Dobrudzha Dobrich|Etar Veliko Tarnovo|Minyor Pernik|Marek Dupnitsa|Yantra Gabrovo|Hebar Pazardzhik|Lokomotiv Gorna Oryahovitsa|Neftochimic Burgas|Chernomorets Burgas|Litex Lovech|Spartak Pleven|Dunav Ruse|Sportist Svoge|Strumska Slava Radomir|Belasitsa Petrich|Fratria|Vihren Sandanski|Rilski Sportist Samokov|Botev Galabovo|Svilengrad|Maritsa Plovdiv',
    towns: T(`Sofia:42.70:23.32:5;Plovdiv:42.14:24.75:3;Varna:43.21:27.92:2;Burgas:42.50:27.47:2;Ruse:43.85:25.97;Stara Zagora:42.43:25.63;Pleven:43.42:24.61;Razgrad:43.53:26.52;Vratsa:43.21:23.56;Kardzhali:41.64:25.37;Blagoevgrad:42.02:23.10;Krumovgrad:41.47:25.65;Montana:43.41:23.23;Dobrich:43.57:27.83;Veliko Tarnovo:43.08:25.63;Pernik:42.61:23.04;Dupnitsa:42.27:23.12;Gabrovo:42.87:25.32;Pazardzhik:42.19:24.33;Gorna Oryahovitsa:43.13:25.70;Lovech:43.13:24.72;Svoge:42.96:23.35;Radomir:42.55:22.96;Petrich:41.40:23.21;Sandanski:41.56:23.28;Samokov:42.34:23.56;Galabovo:42.14:25.86;Svilengrad:41.77:26.20;Haskovo:41.93:25.56;Shumen:43.27:26.92;Sliven:42.68:26.32;Yambol:42.48:26.51`),
  },
  {
    // Calendar-year season. Ten clubs meet four times; 10th goes down and 9th meets the winner of the level 2 play-off (2nd to 5th).
    code: 'IRL', name: 'Republic of Ireland', conf: 'Europe', calYear: true, start: [2, 13], end: [10, 31],
    tiers: [
      { name: 'Premier Division', size: 10, rr: 4, down: 1, quality: 55, spread: 4 },
      { name: 'First Division', size: 10, rr: 4, up: 1, po: { seeds: [2, 3, 4, 5], template: 'sf4', legs: [2, 1] }, relWith: { upperPos: 9, source: 'po', legs: 1 }, quality: 46, spread: 3 },
    ],
    feeder: null,
    cups: [{ name: 'Irish National Cup', final: [11, 8] }],
    suffix: ['{T} Rovers', '{T} United', '{T} City', '{T} Athletic', '{T} Celtic', '{T} Town', '{T} Wanderers', '{T} Harps', '{T} Rangers', '{T} Albion', '{T} Hibernians', '{T} Bohemians', '{T} Shamrocks', '{T} Swifts'],
    blocked: 'Shamrock Rovers|Bohemians|Bohemian FC|St Patrick\'s Athletic|Shelbourne|Derry City|Dundalk|Drogheda United|Sligo Rovers|Galway United|Waterford|Waterford United|Cork City|Finn Harps|Treaty United|Bray Wanderers|Wexford|UCD|Longford Town|Athlone Town|Kerry FC|Cobh Ramblers|Limerick United|Limerick City|Kilkenny City|Monaghan United|Home Farm|Dundalk City|Cork Celtic|Galway Rovers',
    towns: T(`Dublin:53.35:-6.26:4;Cork:51.90:-8.47:2;Limerick:52.66:-8.63;Galway:53.27:-9.05;Waterford:52.26:-7.11;Dundalk:54.00:-6.40;Drogheda:53.72:-6.35;Sligo:54.27:-8.47;Derry:55.00:-7.32;Bray:53.20:-6.11;Wexford:52.33:-6.46;Longford:53.73:-7.80;Athlone:53.42:-7.94;Tralee:52.27:-9.70;Cobh:51.85:-8.30;Letterkenny:54.95:-7.73;Kilkenny:52.65:-7.25;Navan:53.65:-6.68`),
  },
  {
    code: 'NIR', name: 'Northern Ireland', conf: 'Europe', start: [8, 8], end: [4, 25],
    tiers: [
      // After 33 games: top and bottom six, five more games each. 12th goes down; 11th plays 2nd in the level below.
      { name: 'Premiership', size: 12, rr: 3, split: { groups: [[1, 6], [7, 12]], rr: [1, 1], names: ['Top six', 'Bottom six'] }, down: 1, quality: 50, spread: 4 },
      { name: 'Championship', size: 12, rr: 3, up: 1, down: 1, relWith: { source: 'pos', pairs: [[11, 2]], legs: 2 }, quality: 42, spread: 3 },
    ],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Northern Irish Cup', final: [5, 2] }],
    suffix: ['{T} FC', '{T} United', '{T} Rovers', '{T} Athletic', '{T} Celtic', '{T} Swifts', '{T} Town', '{T} Wanderers', '{T} Rangers', '{T} Victoria', '{T} Olympic', '{T} Strollers', '{T} Comrades', '{T} Distillery'],
    blocked: 'Linfield|Glentoran|Crusaders|Cliftonville|Larne|Coleraine|Ballymena United|Glenavon|Portadown|Dungannon Swifts|Carrick Rangers|Loughgall|Newry City|Ards|Bangor|Annagh United|Dundela|Institute|Ballinamallard United|Harland & Wolff Welders|H&W Welders|Lisburn Distillery|Warrenpoint Town|Knockbreda|Limavady United|Armagh City|PSNI|Queen\'s University|Ballyclare Comrades|Newington',
    towns: T(`Belfast:54.60:-5.93:6;Derry:55.00:-7.32;Lisburn:54.51:-6.04;Newry:54.18:-6.34;Bangor:54.65:-5.67;Ballymena:54.86:-6.28;Coleraine:55.13:-6.67;Larne:54.85:-5.82;Portadown:54.42:-6.44;Lurgan:54.46:-6.33;Dungannon:54.50:-6.77;Carrickfergus:54.72:-5.81;Newtownards:54.59:-5.69;Armagh:54.35:-6.65;Limavady:55.05:-6.95;Enniskillen:54.34:-7.64;Ballyclare:54.75:-6.00;Warrenpoint:54.10:-6.25;Loughgall:54.41:-6.61;Omagh:54.60:-7.30;Cookstown:54.64:-6.74;Ballinamallard:54.41:-7.59`),
  },
  {
    code: 'WAL', name: 'Wales', conf: 'Europe', start: [8, 8], end: [4, 25],
    tiers: [
      // After 22 games: two groups of six, home and away, keeping their points; the bottom two go down.
      { name: 'Premier League', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Championship conference', 'Play-off conference'] }, down: 2, quality: 46, spread: 4 },
    ],
    feeder: { size: 12, quality: 38 },
    cups: [{ name: 'Welsh Cup', final: [5, 3] }],
    suffix: ['{T} Town', '{T} City', '{T} Athletic', '{T} Rovers', '{T} United', '{T} Celtic', 'CPD {T}', '{T} Nomads', '{T} Albion', '{T} Rangers', '{T} Victoria', '{T} Wanderers', '{T} Harlequins', '{T} Saints'],
    blocked: 'The New Saints|TNS|Connah\'s Quay Nomads|Bala Town|Caernarfon Town|Penybont|Cardiff Metropolitan University|Cardiff Met|Barry Town United|Haverfordwest County|Newtown|Aberystwyth Town|Colwyn Bay|Flint Town United|Briton Ferry Llansawel|Llanelli Town|Airbus UK Broughton|Cefn Druids|Bangor 1876|Bangor City|Rhyl|Prestatyn Town|Carmarthen Town|Port Talbot Town|Cardiff City|Swansea City|Newport County|Wrexham|Merthyr Town|Pontypridd United|Llandudno|Holywell Town|Mold Alexandra|Buckley Town|Afan Lido|Trefelin',
    towns: T(`Cardiff:51.48:-3.18:2;Swansea:51.62:-3.94;Newport:51.59:-3.00;Barry:51.40:-3.27;Bridgend:51.51:-3.58;Llanelli:51.68:-4.16;Port Talbot:51.59:-3.78;Neath:51.66:-3.80;Merthyr Tydfil:51.75:-3.38;Pontypridd:51.60:-3.34;Caerphilly:51.57:-3.22;Carmarthen:51.86:-4.31;Haverfordwest:51.80:-4.97;Aberystwyth:52.42:-4.08;Newtown:52.51:-3.31;Welshpool:52.66:-3.15;Bala:52.91:-3.60;Caernarfon:53.14:-4.27;Bangor:53.23:-4.13;Colwyn Bay:53.29:-3.73;Llandudno:53.32:-3.83;Rhyl:53.32:-3.49;Prestatyn:53.34:-3.41;Flint:53.25:-3.13;Connah's Quay:53.22:-3.07;Mold:53.17:-3.14;Buckley:53.17:-3.08;Holywell:53.27:-3.22;Oswestry:52.86:-3.05;Ammanford:51.79:-3.99`),
  },
  {
    code: 'FIN', name: 'Finland', conf: 'Europe', calYear: true, start: [4, 5], end: [10, 25],
    tiers: [
      // Calendar-year season. After 22 games: two groups of six, home and away. 12th goes down; 11th plays 2nd in the level below.
      { name: 'Veikkausliiga', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Championship series', 'Relegation series'] }, down: 1, quality: 54, spread: 4 },
      { name: 'Ykkösliiga', size: 10, rr: 3, up: 1, down: 1, relWith: { source: 'pos', pairs: [[11, 2]], legs: 2 }, quality: 45, spread: 3 },
    ],
    feeder: { size: 6, quality: 40 },
    cups: [{ name: 'Finnish Cup', lowerHosts: true, final: [9, 26] }],
    suffix: ['{T} PS', '{T} JK', 'FC {T}', '{T} IFK', '{T} Ilves', '{T} Palloseura', '{T} Jaro', '{T} KuPS', 'Inter {T}', '{T} United', '{T} Haka', 'SJK {T}', '{T} KTP', '{T} Honka'],
    blocked: 'HJK Helsinki|HJK|KuPS Kuopio|FC Inter Turku|Inter Turku|SJK Seinäjoki|FC Haka|Ilves Tampere|FC Lahti|IFK Mariehamn|VPS Vaasa|AC Oulu|FC Honka|Gnistan|IF Gnistan|KTP Kotka|Jaro Jakobstad|FF Jaro|TPS Turku|FC KTP|Klubi 04|PK-35|Ekenäs IF|EIF|JJK Jyväskylä|FC Jazz|MyPa|RoPS Rovaniemi|TPV Tampere|SalPa|KPV Kokkola|PEPO Lappeenranta|HIFK|Mikkelin Palloilijat|FC Ilves|Hämeenlinna|FC Hämeenlinna|SJK Akatemia|KäPa',
    towns: T(`Helsinki:60.17:24.94:3;Espoo:60.21:24.66;Tampere:61.50:23.79:2;Turku:60.45:22.27:2;Oulu:65.01:25.47;Kuopio:62.89:27.68;Lahti:60.98:25.66;Jyväskylä:62.24:25.75;Vaasa:63.10:21.62;Seinäjoki:62.79:22.84;Kotka:60.47:26.95;Mariehamn:60.10:19.94;Pori:61.48:21.80;Rovaniemi:66.50:25.73;Lappeenranta:61.06:28.19;Jakobstad:63.67:22.70;Ekenäs:59.98:23.43;Valkeakoski:61.27:24.03;Kokkola:63.84:23.13;Hämeenlinna:61.00:24.46;Mikkeli:61.69:27.27;Joensuu:62.60:29.76;Vantaa:60.29:25.04;Salo:60.38:23.13`),
  },
  {
    code: 'ISL', name: 'Iceland', conf: 'Europe', calYear: true, start: [4, 6], end: [10, 25],
    tiers: [
      // Calendar-year season. After 22 games: two groups of six, once each. The bottom two go down.
      { name: 'Úrvalsdeild', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [1, 1], names: ['Championship group', 'Relegation group'] }, down: 2, quality: 50, spread: 4 },
      // Champions up, plus a play-off for 2nd to 5th (two-legged semi-finals, one-off final at a neutral ground).
      { name: 'Fyrsta deild', size: 12, up: 1, down: 2, po: { seeds: [2, 3, 4, 5], template: 'sf4', legs: [2, 1] }, quality: 42, spread: 3 },
    ],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Icelandic Cup', final: [8, 22] }],
    suffix: ['{T} FC', 'ÍF {T}', 'UMF {T}', '{T} ÍA', 'KF {T}', 'Fram {T}', 'Víkingur {T}', 'Þróttur {T}', 'Leiknir {T}', 'Fylkir {T}', 'Valur {T}', 'Haukar {T}', 'Grótta {T}', 'Afturelding {T}'],
    blocked: 'KR Reykjavík|Valur|Víkingur Reykjavík|Fram Reykjavík|Fylkir|Breiðablik|Stjarnan|FH Hafnarfjörður|Haukar|KA Akureyri|Þór Akureyri|ÍBV Vestmannaeyjar|ÍA Akranes|Keflavík|Grindavík|Leiknir Reykjavík|Þróttur Reykjavík|HK Kópavogur|Afturelding|Grótta|Vestri|Selfoss|Njarðvík|Fjölnir|Völsungur|KF Fjallabyggð|Víkingur Ólafsvík|Ægir|Dalvík/Reynir|Þróttur Vogum',
    towns: T(`Reykjavík:64.15:-21.94:5;Kópavogur:64.11:-21.91:2;Hafnarfjörður:64.07:-21.95:2;Akureyri:65.68:-18.09:2;Garðabær:64.09:-21.92;Mosfellsbær:64.17:-21.70;Keflavík:64.00:-22.56;Grindavík:63.84:-22.43;Akranes:64.32:-22.08;Selfoss:63.93:-21.00;Vestmannaeyjar:63.44:-20.27;Ísafjörður:66.07:-23.13;Húsavík:66.04:-17.34;Seltjarnarnes:64.15:-22.00;Njarðvík:63.97:-22.55;Ólafsvík:64.89:-23.71;Dalvík:65.97:-18.53;Egilsstaðir:65.27:-14.40;Sauðárkrókur:65.75:-19.64;Hveragerði:64.00:-21.19`),
  },
];
