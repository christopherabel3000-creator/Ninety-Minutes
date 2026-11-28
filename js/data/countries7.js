// Batch 7: the rest of South America's main leagues (calendar-year seasons; the 2026 rules carried forward).
// Generic league and cup names; fictional clubs in real towns.

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const SA = ['Club Atlético {T}', 'Deportivo {T}', 'Sportivo {T}', 'Atlético {T}', 'Unión {T}', 'Club {T}', 'Real {T}', 'Independiente {T}', 'Racing {T}', 'Estudiantes de {T}', 'Defensores de {T}', 'Juventud {T}', 'Sporting {T}', 'Universitario de {T}'];

export const BATCH7 = [
  {
    // Two tournaments of 19 games (everyone once, venues swapped in the second). The top 8 play two groups of
    // four home and away; the group winners meet in a two-legged final. The two lowest three-season points
    // averages go down. No relegation from level 2.
    code: 'COL', name: 'Colombia', conf: 'South America', calYear: true, start: [1, 16], end: [12, 13],
    tiers: [
      { name: 'Primera A', size: 20, quality: 61, spread: 4.5, apcl: {
        phases: [{ name: 'Apertura', from: [1, 16], to: [5, 3] }, { name: 'Finalización', from: [7, 11], to: [11, 8] }],
        split: 'mirror', rel: { mode: 'average', n: 2, years: 3 },
        po: { n: 8, format: 'quads', desc: 'two groups of four (1st, 4th, 5th and 8th; 2nd, 3rd, 6th and 7th) play home and away, and the group winners meet in a two-legged final' },
      } },
      { name: 'Primera B', size: 16, up: 2, quality: 52, spread: 3 },
    ],
    feeder: null,
    cups: [{ name: 'Colombian Cup', twoLegSemis: true, final: [11, 29] }],
    suffix: SA,
    blocked: 'Atlético Nacional|Independiente Medellín|Independiente Santa Fe|Deportivo Cali|América de Cali|Millonarios|Junior|Atlético Junior|Deportes Tolima|Atlético Bucaramanga|Once Caldas|Deportivo Pereira|Deportivo Pasto|Real Cartagena|Unión Magdalena|Cúcuta Deportivo|Real Santander|Atlético Huila|Deportes Quindío|Boyacá Chicó|Jaguares de Córdoba|Envigado|Águilas Doradas|Alianza FC|Llaneros|Fortaleza CEIF|La Equidad|Internacional de Bogotá|Patriotas Boyacá|Bogotá FC|Tigres FC|Leones FC|Orsomarso|Atlético Fútbol Club|Deportes Quindío|Real Cundinamarca|Barranquilla FC|Valledupar FC|Atlético Bello|Itagüí Leones|Universitario de Popayán|Cortuluá|Deportivo Rionegro',
    towns: T(`Bogotá:4.71:-74.07:3;Medellín:6.24:-75.58:2;Cali:3.45:-76.53:2;Barranquilla:10.96:-74.80;Cartagena:10.39:-75.51;Bucaramanga:7.12:-73.12;Manizales:5.07:-75.52;Pereira:4.81:-75.69;Ibagué:4.44:-75.23;Pasto:1.21:-77.28;Cúcuta:7.89:-72.51;Tunja:5.54:-73.36;Montería:8.75:-75.88;Santa Marta:11.24:-74.20;Villavicencio:4.14:-73.63;Neiva:2.93:-75.28;Armenia:4.53:-75.68;Popayán:2.44:-76.61;Valledupar:10.46:-73.25;Sincelejo:9.30:-75.40;Envigado:6.17:-75.59;Itagüí:6.18:-75.60;Rionegro:6.15:-75.37;Bello:6.34:-75.56;Palmira:3.54:-76.30;Tuluá:4.08:-76.20;Zipaquirá:5.02:-74.01;Soacha:4.58:-74.22;Chía:4.86:-74.06;Riohacha:11.54:-72.91;Quibdó:5.69:-76.66;Barrancabermeja:7.07:-73.85;Sogamoso:5.72:-72.93;Duitama:5.83:-73.03;Girardot:4.30:-74.80`),
  },
  {
    code: 'CHI', name: 'Chile', conf: 'South America', calYear: true, start: [2, 7], end: [11, 29],
    tiers: [
      { name: 'Primera División', size: 16, down: 2, quality: 57, spread: 4.5 },
      // Simplified: champions up, plus a 2nd to 5th play-off over two legs.
      { name: 'Primera B', size: 16, up: 1, down: 2, po: { seeds: [2, 3, 4, 5], template: 'sf4', legs: [2, 2] }, quality: 48, spread: 3 },
    ],
    feeder: { size: 8, quality: 42 },
    cups: [{ name: 'Chilean Cup', final: [11, 22] }],
    suffix: SA,
    blocked: 'Universidad de Chile|Universidad Católica|Universidad de Concepción|Colo-Colo|Deportes Concepción|Deportes Temuco|Deportes Iquique|Deportes La Serena|Deportes Antofagasta|Deportes Copiapó|Unión La Calera|Unión San Felipe|Deportes Puerto Montt|Deportes Melipilla|Palestino|Everton|Rangers de Talca|Coquimbo Unido|Cobresal|Cobreloa|Huachipato|O\'Higgins|Ñublense|Audax Italiano|Unión Española|Santiago Wanderers|Magallanes|Deportes Limache|Curicó Unido|San Marcos de Arica|Deportes Recoleta|Santiago Morning|Deportes Santa Cruz|San Luis de Quillota|Barnechea|Deportes Valdivia|Provincial Osorno|Club Deportivo Arica|Unión San Felipe|Deportes Rengo|Trasandino',
    towns: T(`Santiago:-33.45:-70.66:2;La Florida:-33.52:-70.60;Macul:-33.49:-70.60;Ñuñoa:-33.46:-70.60;Puente Alto:-33.61:-70.58;San Bernardo:-33.59:-70.70;Maipú:-33.51:-70.76;La Cisterna:-33.53:-70.66;Renca:-33.41:-70.73;Independencia:-33.42:-70.66;Valparaíso:-33.05:-71.62;Viña del Mar:-33.02:-71.55;Concepción:-36.83:-73.05:2;Talcahuano:-36.72:-73.12;Antofagasta:-23.65:-70.40;Calama:-22.46:-68.93;Iquique:-20.21:-70.15;Arica:-18.48:-70.31;La Serena:-29.90:-71.25;Coquimbo:-29.95:-71.34;Copiapó:-27.37:-70.33;Rancagua:-34.17:-70.74;Talca:-35.43:-71.66;Curicó:-34.98:-71.24;Chillán:-36.61:-72.10;Temuco:-38.74:-72.60;Valdivia:-39.81:-73.25;Osorno:-40.57:-73.14;Puerto Montt:-41.47:-72.94;Quillota:-32.88:-71.25;San Felipe:-32.75:-70.73;Los Andes:-32.83:-70.60;Melipilla:-33.69:-71.21;Linares:-35.85:-71.59;San Fernando:-34.59:-70.99;Punta Arenas:-53.16:-70.91;Ovalle:-30.60:-71.20;Limache:-33.00:-71.27`),
  },
  {
    // Apertura and Clausura of 15 games (venues swapped); the tournament winners meet once, and the winner plays the
    // top club in the overall table over two legs for the title. The three lowest two-season points averages go down.
    // (The real Intermedio tournament between them is not modelled.)
    code: 'URU', name: 'Uruguay', conf: 'South America', calYear: true, start: [2, 6], end: [11, 29],
    tiers: [
      { name: 'Primera División', size: 16, quality: 57, spread: 4.5, apcl: {
        phases: [{ name: 'Apertura', from: [2, 6], to: [5, 31] }, { name: 'Clausura', from: [7, 24], to: [11, 8] }],
        split: 'mirror', rel: { mode: 'average', n: 3, years: 2 }, final: 'three',
        finalDesc: 'the Apertura and Clausura winners meet once, and the winner plays the top club in the overall table over two legs for the national title',
        po: { n: 0 },
      } },
      { name: 'Segunda División', size: 14, up: 3, down: 2, quality: 47, spread: 3 },
    ],
    feeder: { size: 6, quality: 41 },
    cups: [{ name: 'Uruguayan Cup', final: [11, 22] }],
    suffix: SA,
    blocked: 'Peñarol|Nacional|Club Nacional|Defensor Sporting|Danubio|Liverpool|Montevideo Wanderers|River Plate|Cerro|Racing Club de Montevideo|Boston River|Progreso|Fénix|Cerro Largo|Plaza Colonia|Deportivo Maldonado|Juventud de Las Piedras|Rampla Juniors|Montevideo City Torque|Torque|Albion|Central Español|Rentistas|Villa Española|Sud América|Miramar Misiones|Atenas|Tacuarembó|Juventud|Uruguay Montevideo|Colón|Oriental',
    towns: T(`Prado:-34.86:-56.20;Cerro:-34.88:-56.26;Centro:-34.91:-56.19;La Teja:-34.87:-56.23;Pocitos:-34.91:-56.15;Malvín:-34.89:-56.11;Belvedere:-34.85:-56.23;Jardines:-34.85:-56.16;Colón:-34.80:-56.22;Sayago:-34.84:-56.21;Unión:-34.87:-56.14;Parque Batlle:-34.89:-56.16;Capurro:-34.88:-56.21;Piedras Blancas:-34.83:-56.15;Canelones:-34.52:-56.28;Las Piedras:-34.73:-56.22;Maldonado:-34.90:-54.95;Rivera:-30.90:-55.55;Salto:-31.38:-57.96;Paysandú:-32.32:-58.08;Tacuarembó:-31.71:-55.98;Melo:-32.37:-54.17;Mercedes:-33.25:-58.03;Colonia:-34.46:-57.84;Florida:-34.10:-56.21;Durazno:-33.38:-56.52;Rocha:-34.48:-54.33;Minas:-34.38:-55.24`),
  },
  {
    // Twelve clubs; Apertura and Clausura are each a full home-and-away league, won by the club top of the table.
    // The two lowest three-season points averages go down.
    code: 'PAR', name: 'Paraguay', conf: 'South America', calYear: true, start: [1, 24], end: [11, 29],
    tiers: [
      { name: 'Primera División', size: 12, quality: 55, spread: 4.5, apcl: {
        phases: [{ name: 'Apertura', from: [1, 24], to: [6, 7] }, { name: 'Clausura', from: [7, 10], to: [11, 29] }],
        split: 'mirror2', rel: { mode: 'average', n: 2, years: 3 }, po: { n: 0, leaderTitle: true },
      } },
      { name: 'División Intermedia', size: 16, up: 2, down: 2, quality: 46, spread: 3 },
    ],
    feeder: { size: 6, quality: 40 },
    cups: [{ name: 'Paraguayan Cup', final: [11, 15] }],
    suffix: SA,
    blocked: 'Olimpia|Cerro Porteño|Libertad|Guaraní|Club Guaraní|Nacional|Club Nacional|Sportivo Luqueño|Sportivo San Lorenzo|Sportivo Trinidense|Sportivo Ameliano|General Caballero|Tacuary|2 de Mayo|Sportivo 2 de Mayo|Deportivo Recoleta|Resistencia|Rubio Ñu|Sol de América|12 de Octubre|Independiente FBC|Deportivo Capiatá|Fernando de la Mora|General Díaz|Atlético Colegiales|River Plate|Guaireña|Club Silvio Pettirossi|Deportivo Santaní|Deportivo Caaguazú|Atlético Tembetary|San Lorenzo|Sportivo Carapeguá|Martín Ledesma',
    towns: T(`Asunción:-25.26:-57.58:5;Luque:-25.27:-57.49;San Lorenzo:-25.34:-57.51;Capiatá:-25.36:-57.44;Lambaré:-25.35:-57.61;Fernando de la Mora:-25.32:-57.55;Limpio:-25.17:-57.49;Ñemby:-25.39:-57.54;Encarnación:-27.33:-55.87;Ciudad del Este:-25.51:-54.61;Pedro Juan Caballero:-22.55:-55.73;Villarrica:-25.78:-56.45;Coronel Oviedo:-25.45:-56.44;Concepción:-23.41:-57.43;Itauguá:-25.39:-57.36;Mariano Roque Alonso:-25.20:-57.53;Caaguazú:-25.47:-56.02;Pilar:-26.86:-58.30;Areguá:-25.31:-57.38;Itá:-25.51:-57.36;Villa Elisa:-25.37:-57.59;Caacupé:-25.39:-57.14;Carapeguá:-25.80:-57.24;Paraguarí:-25.62:-57.15`),
  },
  {
    // Apertura and Clausura of 17 games (venues swapped). The tournament winners (if in the top seven overall) and
    // the best of the rest overall play two-legged semi-finals and a final for the title; a club winning both
    // tournaments is champion outright. The bottom two in the overall table go down.
    code: 'PER', name: 'Peru', conf: 'South America', calYear: true, start: [1, 30], end: [12, 13],
    tiers: [
      { name: 'Liga 1', size: 18, quality: 54, spread: 4.5, apcl: {
        phases: [{ name: 'Apertura', from: [1, 30], to: [5, 24] }, { name: 'Clausura', from: [7, 17], to: [11, 15] }],
        split: 'mirror', rel: { mode: 'table', n: 2, years: 1 }, final: 'four',
        finalDesc: 'the two tournament winners (if they finish in the top seven overall) and the best of the rest in the overall table, four in all, play two-legged semi-finals and a final for the national title; a club that wins both tournaments is champion outright',
        po: { n: 0 },
      } },
      { name: 'Liga 2', size: 16, up: 2, down: 2, quality: 45, spread: 3 },
    ],
    feeder: { size: 6, quality: 39 },
    cups: [],
    suffix: SA,
    blocked: 'Universitario|Universitario de Deportes|Alianza Lima|Sporting Cristal|Melgar|FBC Melgar|Cienciano|Cusco FC|Deportivo Garcilaso|ADT|Asociación Deportiva Tarma|Sport Huancayo|Sport Boys|Alianza Atlético|Atlético Grau|UTC|Universidad Técnica de Cajamarca|Deportivo Municipal|Los Chankas|Comerciantes Unidos|Juan Pablo II|Deportivo Moquegua|FC Cajamarca|Carlos A. Mannucci|Ayacucho FC|Unión Comercio|Binacional|Deportivo Binacional|Cultural Santa Rosa|Universidad San Martín|León de Huánuco|Alianza Universidad|Coronel Bolognesi|Santos FC|Juan Aurich|Pirata FC|Deportes Tolima',
    towns: T(`La Victoria:-12.07:-77.03;Ate:-12.06:-76.92;Rímac:-12.03:-77.03;Callao:-12.06:-77.12;San Martín de Porres:-12.00:-77.06;Surco:-12.14:-76.99;Breña:-12.06:-77.05;Miraflores:-12.12:-77.03;Comas:-11.94:-77.05;San Juan de Lurigancho:-11.98:-77.00;Arequipa:-16.40:-71.54:2;Cusco:-13.53:-71.97:2;Trujillo:-8.11:-79.03;Chiclayo:-6.77:-79.84;Piura:-5.19:-80.63;Huancayo:-12.07:-75.21;Cajamarca:-7.16:-78.51;Juliaca:-15.50:-70.13;Puno:-15.84:-70.02;Tacna:-18.01:-70.25;Ica:-14.07:-75.73;Chimbote:-9.07:-78.59;Huánuco:-9.93:-76.24;Moquegua:-17.19:-70.94;Pucallpa:-8.38:-74.55;Iquitos:-3.75:-73.25;Tumbes:-3.57:-80.45;Sullana:-4.90:-80.69;Andahuaylas:-13.66:-73.39;Huaraz:-9.53:-77.53;Ayacucho:-13.16:-74.22;Chincha:-13.41:-76.13;Cerro de Pasco:-10.68:-76.26;Abancay:-13.63:-72.88;Tarma:-11.42:-75.69`),
  },
  {
    // Provisional: a home-and-away league of 30 games, then the top six play home and away for the title and the
    // other ten once each, keeping their points; two down.
    code: 'ECU', name: 'Ecuador', conf: 'South America', calYear: true, start: [2, 21], end: [12, 6],
    tiers: [
      { name: 'Serie A', size: 16, split: { groups: [[1, 6], [7, 16]], rr: [2, 1], names: ['Championship hexagonal', 'Relegation group'] }, down: 2, quality: 57, spread: 4.5 },
      { name: 'Serie B', size: 10, rr: 3, up: 2, down: 2, quality: 47, spread: 3 },
    ],
    feeder: { size: 6, quality: 41 },
    cups: [{ name: 'Ecuadorian Cup', final: [11, 22] }],
    suffix: SA,
    blocked: 'Barcelona SC|Emelec|LDU Quito|Liga de Quito|Independiente del Valle|El Nacional|Deportivo Quito|Universidad Católica|Aucas|Delfín|Orense|Mushuc Runa|Técnico Universitario|Deportivo Cuenca|Macará|Libertad|Manta FC|Imbabura|Cumbayá|Guayaquil City|9 de Octubre|Gualaceo|Liga de Portoviejo|LDU Portoviejo|Olmedo|América de Quito|Chacaritas|Vargas Torres|Independiente Juniors|Leones del Norte|Deportivo Santo Domingo|Club Deportivo Quevedo|Fuerza Amarilla|Deportivo Azogues',
    towns: T(`Quito:-0.18:-78.47:4;Guayaquil:-2.17:-79.92:4;Cuenca:-2.90:-79.00:2;Ambato:-1.24:-78.62:2;Manta:-0.95:-80.73;Portoviejo:-1.05:-80.45;Machala:-3.26:-79.96;Loja:-3.99:-79.20;Riobamba:-1.67:-78.65;Ibarra:0.35:-78.12;Latacunga:-0.93:-78.62;Esmeraldas:0.97:-79.65;Santo Domingo:-0.25:-79.17;Quevedo:-1.03:-79.46;Babahoyo:-1.80:-79.53;Milagro:-2.13:-79.59;Durán:-2.17:-79.83;Sangolquí:-0.33:-78.45;Tulcán:0.81:-77.72;Azogues:-2.74:-78.85;Cumbayá:-0.20:-78.43;Gualaceo:-2.89:-78.78`),
  },
];
