// Batch 9: more of Africa, Asia, the last of Europe and the Caribbean (2025-26, 2026-27 or 2026 rules).
// Generic league and cup names; fictional clubs in real towns. Second levels here are largely semi-professional
// or do not exist, so each has one modelled level (with feeder clubs where a lower level exists).

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const S = {"EN": ["{T} FC", "{T} United", "{T} City", "{T} Athletic", "{T} Rovers", "{T} Wanderers", "Real {T}", "{T} Stars", "{T} SC", "Inter {T}", "{T} Town", "Sporting {T}", "{T} Rangers", "{T} Warriors"], "FR": ["AS {T}", "US {T}", "Olympique de {T}", "Stade {T}", "FC {T}", "Racing {T}", "Union {T}", "Étoile de {T}", "Jeunesse {T}", "Espoir de {T}", "Sporting {T}", "Avenir {T}", "Renaissance {T}", "Club {T}"], "PT": ["Clube Desportivo {T}", "Atlético {T}", "Sporting de {T}", "União de {T}", "Académica de {T}", "Desportivo de {T}", "Estrela de {T}", "Recreativo de {T}", "Progresso de {T}", "Real {T}", "Inter de {T}", "Juventude de {T}", "Benfica de {T}", "Futebol Clube de {T}"], "ES": ["Club Deportivo {T}", "Deportivo {T}", "Atlético {T}", "Real {T}", "Municipal {T}", "Unión {T}", "Sporting {T}", "Club {T}", "Juventud {T}", "Independiente {T}", "Racing {T}", "Social {T}", "Club Sport {T}", "Atlético Municipal {T}"], "AR": ["{T} SC", "{T} Club", "Al-Ittihad {T}", "Al-Nahda {T}", "Al-Shabab {T}", "Al-Ahli {T}", "Nadi {T}", "Al-Wahda {T}", "Al-Najm {T}", "Al-Taawun {T}", "Al-Riyadi {T}", "{T} United", "Al-Amal {T}", "Al-Fajr {T}"], "ID": ["Persatuan {T}", "PS {T}", "{T} FC", "{T} United", "Persikota {T}", "Putra {T}", "Garuda {T}", "Laskar {T}", "{T} City", "Bintang {T}", "Harimau {T}", "Elang {T}", "Banteng {T}", "Rajawali {T}"], "VN": ["{T} FC", "Câu lạc bộ {T}", "{T} United", "Thép {T}", "Sông {T}", "Công Nghiệp {T}", "Đông Á {T}", "Thanh Niên {T}", "Sao {T}", "Hùng Vương {T}", "Lửa {T}", "Rồng {T}", "Hải Âu {T}", "Phương Nam {T}"], "IT": ["AC {T}", "SS {T}", "SP {T}", "Polisportiva {T}", "Virtus {T}", "Libertas {T}", "Juventus {T}", "Folgore {T}", "Tre Colli {T}", "Aurora {T}", "Stella {T}", "Audax {T}", "Sporting {T}", "Pro {T}"]};

export const BATCH9 = [
  {
    // 18 clubs, home and away, three down.
    code: 'GHA', name: 'Ghana', conf: 'Africa', start: [9, 13], end: [5, 23],
    tiers: [{ name: 'Premier League', size: 18, down: 3, quality: 46, spread: 4 }],
    feeder: { size: 6, quality: 39 },
    cups: [{ name: 'Ghanaian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Medeama|Asante Kotoko|Hearts of Oak|Aduana FC|Samartex|Bechem United|Dreams|Heart of Lions|Berekum Chelsea|Vision FC|Karela United|Bibiani Goldstars|Basake Holy Stars|Port City FC|Ashanti Gold SC 04|Young Apostles FC|All Black|Debibi United|Legon Cities|Accra Lions|Nations FC|Great Olympics|Real Tamale United|Bofoakwa Tano',
    towns: T('Accra:5.60:-0.19:3;Kumasi:6.69:-1.62:2;Tarkwa:5.30:-1.99;Samreboi:5.57:-2.56;Takoradi:4.90:-1.76;Dormaa:7.29:-2.88;Ainyinase:5.03:-2.40;Kpando:7.00:0.29;Obuasi:6.20:-1.67;Bechem:7.09:-2.03;Tema:5.67:-0.02;Nalerigu:10.53:-0.37;Swedru:5.53:-0.70;Bibiani:6.46:-2.32;Berekum:7.45:-2.58;Wenchi:7.74:-2.10;Dawu:5.98:-0.17;Cape Coast:5.11:-1.25;Tamale:9.40:-0.85;Sunyani:7.34:-2.33;Koforidua:6.09:-0.26;Ho:6.60:0.47;Techiman:7.59:-1.94'),
  },
  {
    // 16 clubs, home and away, two down.
    code: 'SEN', name: 'Senegal', conf: 'Africa', start: [10, 25], end: [6, 27],
    tiers: [{ name: 'Ligue 1', size: 16, down: 2, quality: 44, spread: 4 }],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Senegalese Cup', final: [5, 9] }],
    suffix: S.FR,
    blocked: 'Jaraaf|Teungueth FC|Génération Foot|AS Pikine|Casa Sports|US Gorée|Guédiawaye FC|Diambars|Wallydaan|Linguère|Dakar Sacré-Cœur|Jamono Fatick|Oslo FA|SONACOS|AJEL Rufisque|US Ouakam|HLM Dakar|ASC Linguère B|Stade de Mbour|Amitié FC|CNEPS Excellence|Port Autonome',
    towns: T('Dakar:14.69:-17.45:4;Pikine:14.75:-17.39;Rufisque:14.72:-17.27;Guédiawaye:14.78:-17.40;Thiès:14.79:-16.93;Ziguinchor:12.56:-16.27;Saint-Louis:16.03:-16.49;Kaolack:14.15:-16.07;Fatick:14.34:-16.41;Diourbel:14.65:-16.23;Mbour:14.42:-16.96;Louga:15.62:-16.23;Tambacounda:13.77:-13.67;Saly:14.45:-17.01;Sangalkam:14.78:-17.23'),
  },
  {
    // 16 clubs, home and away, two down.
    code: 'CIV', name: 'Ivory Coast', conf: 'Africa', start: [9, 20], end: [5, 30],
    tiers: [{ name: 'Ligue 1', size: 16, down: 2, quality: 46, spread: 4 }],
    feeder: { size: 6, quality: 39 },
    cups: [{ name: 'Ivorian Cup', final: [5, 9] }],
    suffix: S.FR,
    blocked: 'ASEC Mimosas|Stade d’Abidjan|SC Gagnoa|FC San-Pédro|Africa Sports|AFAD Djékanou|SOA|Racing Club Abidjan|Lys Sassandra|Mouna FC|Bouaké FC|ISCA|Zoman FC|SO Armée|AS Indenié Abengourou|Sporting Gagnoa|Stella Club d’Adjamé|ASC Ouragahio|Séwé Sport|CO Korhogo|AS Denguélé|Williamsville AC',
    towns: T('Abidjan:5.35:-4.01:5;Bouaké:7.69:-5.03:2;Gagnoa:6.13:-5.95;San-Pédro:4.75:-6.64;Daloa:6.88:-6.45;Yamoussoukro:6.82:-5.28;Korhogo:9.46:-5.63;Abengourou:6.73:-3.49;Man:7.41:-7.55;Sassandra:4.95:-6.09;Divo:5.84:-5.36;Bingerville:5.36:-3.89;Soubré:5.78:-6.61;Séguéla:7.96:-6.67'),
  },
  {
    // 18 clubs, home and away, four down.
    code: 'CMR', name: 'Cameroon', conf: 'Africa', start: [10, 4], end: [6, 13],
    tiers: [{ name: 'Elite One', size: 18, down: 4, quality: 45, spread: 4 }],
    feeder: { size: 6, quality: 38 },
    cups: [{ name: 'Cameroonian Cup', final: [5, 9] }],
    suffix: S.FR,
    blocked: 'Coton Sport|Colombe Sportive|Canon Yaoundé|Union Douala|Fovu Baham|Les Astres|PWD Bamenda|Bamboutos|Dynamo Douala|Gazelle FA|Victoria United|Avion Academy|Aigle Royal Menoua|Stade Renard|Fortuna Mfou|Yong Sports Academy|Panthère du Ndé|Apejes Academy|Tonnerre Yaoundé|Racing Bafoussam|Unisport Bafang|Feutcheu FC|UMS Loum|Renaissance Ngoumou',
    towns: T('Yaoundé:3.87:11.52:3;Douala:4.05:9.70:3;Garoua:9.30:13.40;Bamenda:5.96:10.15;Baham:5.33:10.40;Mbouda:5.63:10.25;Limbe:4.02:9.21;Bafoussam:5.48:10.42;Dschang:5.45:10.05;Bangangté:5.15:10.52;Mfou:3.72:11.64;Buea:4.16:9.24;Kumba:4.64:9.45;Ngaoundéré:7.32:13.58;Ebolowa:2.91:11.15;Bertoua:4.58:13.68'),
  },
  {
    // 18 clubs, home and away, two down (the 16th-placed club’s play-off is not modelled).
    code: 'KEN', name: 'Kenya', conf: 'Africa', start: [8, 22], end: [5, 30],
    tiers: [{ name: 'Premier League', size: 18, down: 2, quality: 42, spread: 4 }],
    feeder: { size: 6, quality: 35 },
    cups: [{ name: 'Kenyan Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Gor Mahia|Kenya Police|Tusker|AFC Leopards|Shabana|KCB|Bandari|Kakamega Homeboyz|Ulinzi Stars|Posta Rangers|Nairobi City Stars|Bidco United|Murang’a Seal|Mara Sugar|APS Bomet|Kariobangi Sharks|Mathare United|Sofapaka|Kenya Commercial Bank B|Vihiga Bullets|Nzoia Sugar|Kisumu All Stars|Western Stima|Naivas',
    towns: T('Nairobi:-1.29:36.82:5;Mombasa:-4.04:39.67;Kakamega:0.28:34.75;Kisumu:-0.09:34.77;Nakuru:-0.30:36.07;Thika:-1.04:37.08;Machakos:-1.52:37.26;Eldoret:0.51:35.27;Murang’a:-0.72:37.15;Migori:-1.06:34.47;Bomet:-0.78:35.34;Kericho:-0.37:35.28;Nyeri:-0.42:36.95;Kisii:-0.68:34.77;Embu:-0.54:37.46'),
  },
  {
    // 16 clubs, home and away, two down (the play-off for 13th and 14th is not modelled).
    code: 'TAN', name: 'Tanzania', conf: 'Africa', start: [9, 13], end: [5, 30],
    tiers: [{ name: 'Premier League', size: 16, down: 2, quality: 46, spread: 4 }],
    feeder: { size: 6, quality: 39 },
    cups: [{ name: 'Tanzanian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Young Africans|Simba|Azam|Singida Black Stars|Tabora United|Coastal Union|JKT Tanzania|Fountain Gate|Mashujaa|Dodoma Jiji|KMC|Namungo|Pamba Jiji|Tanzania Prisons|Mtibwa Sugar|Mbeya City|Kagera Sugar|KenGold|Geita Gold|Ihefu|Biashara United|Polisi Tanzania',
    towns: T('Dar es Salaam:-6.79:39.21:5;Tanga:-5.07:39.10;Tabora:-5.02:32.80;Dodoma:-6.16:35.75;Mwanza:-2.52:32.90;Mbeya:-8.91:33.46;Lindi:-10.00:39.72;Morogoro:-6.82:37.66;Kigoma:-4.88:29.63;Singida:-4.82:34.75;Arusha:-3.39:36.68;Manyara:-4.15:35.75;Ruangwa:-10.07:38.94;Turiani:-6.15:37.55;Babati:-4.21:35.75'),
  },
  {
    // 16 clubs, home and away, three down.
    code: 'UGA', name: 'Uganda', conf: 'Africa', start: [9, 13], end: [5, 30],
    tiers: [{ name: 'Premier League', size: 16, down: 3, quality: 43, spread: 4 }],
    feeder: { size: 6, quality: 36 },
    cups: [{ name: 'Ugandan Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Vipers|KCCA|SC Villa|NEC|URA|BUL|Express|Maroons|Kitara|Lugazi|Police|Mbarara City|UPDF|Calvary|Wakiso Giants|Bright Stars|Gaddafi|Busoga United|Arua Hill|Onduparaka|Kyetume|Proline',
    towns: T('Kampala:0.35:32.58:5;Wakiso:0.40:32.46;Jinja:0.44:33.20;Mbarara:-0.61:30.65;Lugazi:0.37:32.94;Masindi:1.68:31.72;Entebbe:0.05:32.46;Gulu:2.78:32.30;Mbale:1.08:34.18;Hoima:1.43:31.35;Mukono:0.35:32.75;Kitende:0.21:32.55;Arua:3.02:30.91;Fort Portal:0.66:30.27'),
  },
  {
    // 18 clubs, home and away, four down.
    code: 'ZAM', name: 'Zambia', conf: 'Africa', start: [8, 22], end: [5, 30],
    tiers: [{ name: 'Super League', size: 18, down: 4, quality: 45, spread: 4 }],
    feeder: { size: 6, quality: 38 },
    cups: [{ name: 'Zambian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Power Dynamos|ZESCO United|Red Arrows|Zanaco|Nkana|Green Eagles|NAPSA Stars|Mutondo Stars|Kabwe Warriors|Forest Rangers|Green Buffaloes|Nkwazi|Lumwana Radiants|MUZA|Mufulira Wanderers|Prison Leopards|Kansanshi Dynamos|Indeni|Konkola Blades|Kafue Celtic|City of Lusaka|Nchanga Rangers|Roan United|Lusaka Dynamos',
    towns: T('Lusaka:-15.39:28.32:4;Kitwe:-12.80:28.21:2;Ndola:-12.96:28.64:2;Kabwe:-14.44:28.45;Chingola:-12.53:27.85;Mufulira:-12.55:28.24;Luanshya:-13.14:28.40;Solwezi:-12.17:26.39;Chililabombwe:-12.37:27.83;Kafue:-15.77:28.18;Livingstone:-17.86:25.85;Kasama:-10.21:31.18;Chipata:-13.63:32.65;Lumwana:-12.27:25.82;Kalulushi:-12.84:28.09'),
  },
  {
    // Simplified: one table of 16, home and away, two down (the real league plays regional groups and a play-off stage).
    code: 'COD', name: 'DR Congo', conf: 'Africa', start: [10, 4], end: [6, 13],
    tiers: [{ name: 'Linafoot', size: 16, down: 2, quality: 46, spread: 4 }],
    feeder: { size: 6, quality: 39 },
    cups: [{ name: 'Congolese Cup', final: [5, 9] }],
    suffix: S.FR,
    blocked: 'TP Mazembe|AS V.Club|FC Saint-Éloi Lupopo|DC Motema Pembe|AS Maniema Union|Sanga Balende|FC Les Aigles du Congo|JS Groupe Bazano|CS Don Bosco|OC Renaissance du Congo|AS Simba|US Tshinkunku|AS Dauphin Noir|FC Tanganyika|Céleste FC|Étoile du Kivu|AS Nyuki|FC Blessing|Lubumbashi Sport|AC Rangers|Daring Club Motema Pembe B|Molunge',
    towns: T('Kinshasa:-4.32:15.31:5;Lubumbashi:-11.66:27.48:3;Mbuji-Mayi:-6.15:23.60;Kananga:-5.90:22.42;Kisangani:0.52:25.19;Bukavu:-2.51:28.86;Goma:-1.68:29.23;Kindu:-2.94:25.92;Kalemie:-5.93:29.19;Matadi:-5.82:13.45;Likasi:-10.98:26.73;Kolwezi:-10.72:25.47'),
  },
  {
    // 16 clubs, home and away, three down.
    code: 'ANG', name: 'Angola', conf: 'Africa', start: [9, 6], end: [5, 23],
    tiers: [{ name: 'Girabola', size: 16, down: 3, quality: 45, spread: 4 }],
    feeder: { size: 6, quality: 38 },
    cups: [{ name: 'Angolan Cup', final: [5, 9] }],
    suffix: S.PT,
    blocked: 'Petro de Luanda|Primeiro de Agosto|Sagrada Esperança|Wiliete|Kabuscorp|Interclube|Desportivo da Huíla|Académica do Lobito|São Salvador|Bravos do Maquis|Santa Rita de Cássia|Progresso do Sambizanga|Recreativo do Libolo|Luanda City|Isaac de Benguela|Petro do Huambo|Recreativo da Caála|ASA|Sporting de Cabinda|Desportivo da Lunda Sul|Primeiro de Maio|Benfica de Luanda',
    towns: T('Luanda:-8.84:13.23:5;Benguela:-12.58:13.41;Lobito:-12.36:13.54;Huambo:-12.78:15.74;Lubango:-14.92:13.49;Dundo:-7.38:20.83;Calulo:-9.99:14.90;Mbanza Kongo:-6.27:14.24;Luena:-11.78:19.92;Uíge:-7.61:15.06;Malanje:-9.54:16.34;Cabinda:-5.55:12.20;Namibe:-15.20:12.15'),
  },
  {
    // 18 clubs, home and away, three down (the real league plays in blocks at host venues).
    code: 'ETH', name: 'Ethiopia', conf: 'Africa', start: [10, 11], end: [6, 20],
    tiers: [{ name: 'Premier League', size: 18, down: 3, quality: 41, spread: 4 }],
    feeder: { size: 6, quality: 34 },
    cups: [{ name: 'Ethiopian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'St George|Ethiopian Coffee|Fasil Kenema|Bahir Dar Kenema|Mekelle 70 Enderta|Hawassa City|Wolaitta Dicha|Sidama Coffee|Adama City|Dire Dawa City|Ethiopia Medhin|Hadiya Hossana|Arba Minch City|Wolkite City|Shashemene City|Ethio Electric|Mechal|Mekelakeya|Jimma Aba Jifar|Dessie City|Welwalo Adigrat University|Kidus Giorgis B|Bench Maji Coffee|Legetafo Legedadi',
    towns: T('Addis Ababa:9.03:38.74:5;Bahir Dar:11.59:37.39;Gondar:12.60:37.47;Mekelle:13.50:39.47;Hawassa:7.06:38.48;Sodo:6.86:37.76;Adama:8.54:39.27;Dire Dawa:9.59:41.87;Hossana:7.55:37.85;Arba Minch:6.03:37.55;Wolkite:8.29:37.78;Shashemene:7.20:38.60;Jimma:7.67:36.83;Dessie:11.13:39.63;Bishoftu:8.75:38.98'),
  },
  {
    // 18 clubs, calendar year, home and away, four down.
    code: 'ZIM', name: 'Zimbabwe', conf: 'Africa', calYear: true, start: [3, 7], end: [11, 29],
    tiers: [{ name: 'Premier Soccer League', size: 18, down: 4, quality: 42, spread: 4 }],
    feeder: { size: 6, quality: 35 },
    cups: [{ name: 'Zimbabwean Cup', final: [11, 15] }],
    suffix: S.EN,
    blocked: 'Simba Bhora|CAPS United|Dynamos|Highlanders|FC Platinum|Ngezi Platinum Stars|Manica Diamonds|Chicken Inn|Herentals|MWOS|Yadah|ZPC Kariba|TelOne|Triangle United|GreenFuel|Bikita Minerals|Scottland|Kwekwe United|Bulawayo Chiefs|Black Rhinos|Hwange|Sheasham|Cranborne Bullets|Chegutu Pirates',
    towns: T('Harare:-17.83:31.05:5;Bulawayo:-20.15:28.58:3;Zvishavane:-20.33:30.07;Kadoma:-18.33:29.92;Mutare:-18.97:32.67;Kariba:-16.52:28.80;Triangle:-21.03:31.46;Chipinge:-20.19:32.62;Gweru:-19.45:29.82;Kwekwe:-18.93:29.81;Bikita:-20.10:31.60;Shurugwi:-19.67:30.00;Mazowe:-17.50:30.97;Chinhoyi:-17.37:30.20;Masvingo:-20.07:30.83'),
  },
  {
    // Provisional: 14 clubs, home and away, then a six-club play-off for the title; one down. (The 2025-26 season was cut short; this is the regular format.)
    code: 'IND', name: 'India', conf: 'Asia', start: [9, 19], end: [4, 25],
    tiers: [{ name: 'Super League', size: 14, down: 1, quality: 47, spread: 4, po: { seeds: [1, 2, 3, 4, 5, 6], template: 'qf6', legs: [1, 2, 1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Knockouts', 'Semi-finals', 'Final'], desc: 'the top six play off for the title: single-match knockouts between 3rd and 6th and between 4th and 5th, two-legged semi-finals against the top two, and a single-match final' } }],
    feeder: { size: 6, quality: 40 },
    cups: [{ name: 'Indian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Mohun Bagan SG|FC Goa|Bengaluru FC|NorthEast United|Jamshedpur FC|Mumbai City|Punjab FC|East Bengal|Kerala Blasters|Odisha FC|Chennaiyin|Sporting Club Delhi|Mohammedan SC|Inter Kashi|Real Kashmir|Gokulam Kerala|Churchill Brothers|Shillong Lajong|Aizawl FC|Rajasthan United',
    towns: T('Kolkata:22.57:88.36:3;Mumbai:19.08:72.88:2;Bengaluru:12.97:77.59:2;Kochi:9.93:76.27;Margao:15.27:73.96;Bhubaneswar:20.30:85.82;Jamshedpur:22.80:86.20;Chennai:13.08:80.27;Guwahati:26.14:91.74;New Delhi:28.61:77.21;Mohali:30.70:76.72;Varanasi:25.32:82.97;Hyderabad:17.39:78.49;Shillong:25.58:91.89;Aizawl:23.73:92.72;Imphal:24.82:93.94;Pune:18.52:73.86;Ahmedabad:23.02:72.57'),
  },
  {
    // 18 clubs, home and away, three down.
    code: 'IDN', name: 'Indonesia', conf: 'Asia', start: [8, 8], end: [5, 23],
    tiers: [{ name: 'Super League', size: 18, down: 3, quality: 47, spread: 4 }],
    feeder: { size: 6, quality: 40 },
    cups: [{ name: 'Indonesian Cup', final: [5, 9] }],
    suffix: S.ID,
    blocked: 'Persib|Dewa United|Malut United|Persebaya|Borneo FC|Persija|PSM Makassar|Persita|Bali United|Arema|Persik|PSIM Yogyakarta|Bhayangkara|Persis Solo|Madura United|Semen Padang|PSBS Biak|Persijap|PSS Sleman|Barito Putera|PSIS Semarang|Sriwijaya|PSMS Medan|Persipura',
    towns: T('Jakarta:-6.21:106.85:3;Bandung:-6.91:107.61:2;Surabaya:-7.25:112.75:2;Tangerang:-6.18:106.63;Makassar:-5.15:119.43;Malang:-7.98:112.63;Gianyar:-8.54:115.33;Kediri:-7.82:112.01;Yogyakarta:-7.80:110.36;Solo:-7.57:110.82;Bangkalan:-7.05:112.74;Padang:-0.95:100.35;Biak:-1.18:136.08;Jepara:-6.59:110.67;Ternate:0.79:127.38;Samarinda:-0.50:117.15;Medan:3.59:98.67;Semarang:-6.97:110.42;Palembang:-2.98:104.76'),
  },
  {
    // 13 clubs, home and away, no relegation (places are decided by licensing).
    code: 'MAS', name: 'Malaysia', conf: 'Asia', start: [8, 8], end: [5, 9],
    tiers: [{ name: 'Super League', size: 13, closed: true, quality: 45, spread: 4 }],
    feeder: null,
    cups: [{ name: 'Malaysian Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Johor Darul Ta’zim|Selangor|Sabah|Terengganu|Kuching City|Negeri Sembilan|Kuala Lumpur City|Penang|PDRM|Immigration|Melaka|DPMM|Kelantan Red Warrior',
    towns: T('Kuala Lumpur:3.14:101.69:3;Johor Bahru:1.49:103.74:2;Shah Alam:3.07:101.52;Kota Kinabalu:5.98:116.07;Kuala Terengganu:5.33:103.14;Kuching:1.55:110.36;Seremban:2.73:101.94;George Town:5.41:100.33;Melaka:2.19:102.25;Kota Bharu:6.13:102.24;Ipoh:4.60:101.08;Kuantan:3.82:103.33;Alor Setar:6.12:100.37;Bandar Seri Begawan:4.90:114.94'),
  },
  {
    // 14 clubs, home and away, one down (13th plays 2nd in the level below: not modelled).
    code: 'VIE', name: 'Vietnam', conf: 'Asia', start: [8, 15], end: [6, 13],
    tiers: [{ name: 'V.League 1', size: 14, down: 1, quality: 44, spread: 4 }],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Vietnamese Cup', final: [5, 9] }],
    suffix: S.VN,
    blocked: 'Nam Định|Hà Nội FC|Thể Công-Viettel|Công An Hà Nội|Ninh Bình|Hải Phòng|Thanh Hóa|Becamex Hồ Chí Minh City|Công An Hồ Chí Minh City|Hà Tĩnh|Hoàng Anh Gia Lai|SHB Đà Nẵng|Sông Lam Nghệ An|PVF-CAND|Quy Nhơn Bình Định|Bà Rịa-Vũng Tàu|Long An|Huế|Đồng Nai|Phù Đổng Ninh Bình',
    towns: T('Hanoi:21.03:105.85:4;Ho Chi Minh City:10.82:106.63:3;Nam Định:20.42:106.17;Hải Phòng:20.86:106.68;Thanh Hóa:19.81:105.78;Vinh:18.68:105.68;Hà Tĩnh:18.34:105.91;Pleiku:13.98:108.00;Đà Nẵng:16.05:108.20;Thủ Dầu Một:10.98:106.65;Ninh Bình:20.25:105.97;Quy Nhơn:13.78:109.22;Huế:16.46:107.59;Bà Rịa:10.50:107.17;Long An:10.54:106.41'),
  },
  {
    // 16 clubs, calendar year, home and away, two down.
    code: 'UZB', name: 'Uzbekistan', conf: 'Asia', calYear: true, start: [3, 1], end: [11, 22],
    tiers: [{ name: 'Super League', size: 16, down: 2, quality: 48, spread: 4 }],
    feeder: { size: 6, quality: 41 },
    cups: [{ name: 'Uzbek Cup', final: [11, 15] }],
    suffix: S.EN,
    blocked: 'Neftchi Fergana|Pakhtakor|Nasaf|Navbahor|Andijon|AGMK|Bunyodkor|Surkhon|Sogdiana|Kokand 1912|Dinamo Samarqand|Qizilqum|Buxoro|Olympic Tashkent|Shortan|Xorazm|Lokomotiv Tashkent|Mash’al|Turon|Metallurg Bekabad|Aral Nukus|Navoiy',
    towns: T('Tashkent:41.30:69.24:4;Fergana:40.39:71.79;Qarshi:38.86:65.79;Namangan:41.00:71.67;Andijan:40.78:72.34;Olmaliq:40.85:69.60;Termez:37.22:67.28;Jizzakh:40.12:67.84;Kokand:40.53:70.94;Samarkand:39.65:66.96;Zarafshan:41.57:64.20;Bukhara:39.77:64.42;Nukus:42.46:59.60;Navoiy:40.10:65.37;Shurtan:38.40:66.20'),
  },
  {
    // 12 clubs, home and away, two down.
    code: 'JOR', name: 'Jordan', conf: 'Asia', start: [8, 22], end: [5, 16],
    tiers: [{ name: 'Pro League', size: 12, down: 2, quality: 44, spread: 4 }],
    feeder: { size: 6, quality: 37 },
    cups: [{ name: 'Jordanian Cup', final: [5, 9] }],
    suffix: S.AR,
    blocked: 'Al-Hussein|Al-Faisaly|Al-Wehdat|Al-Ramtha|Shabab Al-Ordon|Al-Salt|Sahab|Al-Ahli|Moghayer Al-Sarhan|Al-Jalil|Ma’an|Al-Baqa’a|Shabab Al-Aqaba|Al-Jazeera|Kfarsoum|Al-Sareeh|Al-Arabi|Doqarah',
    towns: T('Amman:31.95:35.93:5;Irbid:32.56:35.85:2;Zarqa:32.07:36.09;Salt:32.04:35.73;Ramtha:32.56:36.01;Sahab:31.87:36.00;Mafraq:32.34:36.21;Ma’an:30.19:35.73;Aqaba:29.53:35.01;Karak:31.18:35.70;Baqa’a:32.08:35.84;Madaba:31.72:35.79'),
  },
  {
    // 20 clubs, home and away, three down.
    code: 'IRQ', name: 'Iraq', conf: 'Asia', start: [9, 13], end: [6, 13],
    tiers: [{ name: 'Stars League', size: 20, down: 3, quality: 46, spread: 4 }],
    feeder: { size: 6, quality: 39 },
    cups: [{ name: 'Iraqi Cup', final: [5, 9] }],
    suffix: S.AR,
    blocked: 'Al-Shorta|Al-Zawraa|Al-Quwa Al-Jawiya|Al-Talaba|Erbil|Duhok|Zakho|Newroz|Al-Karkh|Al-Najaf|Al-Naft|Al-Kahrabaa|Karbala|Diyala|Al-Mina’a|Naft Maysan|Al-Qasim|Al-Karma|Al-Hudood|Naft Al-Basra|Amanat Baghdad|Al-Sinaa|Naft Al-Wasat|Al-Diwaniya|Al-Samawa|Kirkuk',
    towns: T('Baghdad:33.31:44.37:5;Basra:30.51:47.78:2;Erbil:36.19:44.01;Duhok:36.87:42.99;Zakho:37.14:42.68;Najaf:32.03:44.35;Karbala:32.62:44.02;Baqubah:33.75:44.64;Amarah:31.84:47.15;Kirkuk:35.47:44.39;Mosul:36.34:43.13;Sulaymaniyah:35.56:45.44;Nasiriyah:31.05:46.26;Diwaniyah:31.99:44.93;Ramadi:33.42:43.30;Hillah:32.48:44.43'),
  },
  {
    // 10 clubs meet three times, two down.
    code: 'KUW', name: 'Kuwait', conf: 'Asia', start: [9, 6], end: [5, 16],
    tiers: [{ name: 'Premier League', size: 10, rr: 3, down: 2, quality: 43, spread: 4 }],
    feeder: { size: 6, quality: 36 },
    cups: [{ name: 'Kuwaiti Cup', final: [5, 9] }],
    suffix: S.AR,
    blocked: 'Kuwait SC|Al-Arabi|Qadsia|Kazma|Al-Salmiya|Al-Fahaheel|Al-Nasr|Al-Tadamon|Khaitan|Al-Jahra|Al-Sahel|Al-Shabab|Burgan|Al-Yarmouk|Sulaibikhat|Al-Jazeera',
    towns: T('Kuwait City:29.38:47.99:4;Hawalli:29.33:48.03;Jahra:29.34:47.66;Salmiya:29.33:48.08;Fahaheel:29.08:48.13;Ahmadi:29.08:48.08;Farwaniya:29.28:47.96;Sabah Al-Salem:29.26:48.07;Khaitan:29.29:47.97;Sulaibikhat:29.33:47.85'),
  },
  {
    // 10 clubs, home and away, two down.
    code: 'BHR', name: 'Bahrain', conf: 'Asia', start: [9, 13], end: [5, 9],
    tiers: [{ name: 'Premier League', size: 10, down: 2, quality: 41, spread: 4 }],
    feeder: { size: 6, quality: 34 },
    cups: [{ name: 'Bahraini Cup', final: [5, 9] }],
    suffix: S.AR,
    blocked: 'Al-Khaldiya|Al-Muharraq|Riffa|East Riffa|Al-Ahli|Al-Hidd|Manama|Sitra|Al-Shabab|Al-Najma|Busaiteen|Malkiya|Bahrain SC|Isa Town|Al-Tadamun Buri|Qalali',
    towns: T('Manama:26.23:50.59:4;Muharraq:26.26:50.61:2;Riffa:26.13:50.56;Hidd:26.25:50.65;Sitra:26.15:50.62;Isa Town:26.17:50.55;Hamad Town:26.12:50.50;Budaiya:26.22:50.45;Zallaq:26.05:50.48;Malkiya:26.10:50.46'),
  },
  {
    // 12 clubs, home and away, two down.
    code: 'OMA', name: 'Oman', conf: 'Asia', start: [9, 13], end: [5, 16],
    tiers: [{ name: 'Professional League', size: 12, down: 2, quality: 41, spread: 4 }],
    feeder: { size: 6, quality: 34 },
    cups: [{ name: 'Omani Cup', final: [5, 9] }],
    suffix: S.AR,
    blocked: 'Al-Seeb|Al-Nahda|Dhofar|Al-Shabab|Al-Rustaq|Oman Club|Al-Nasr|Sur|Saham|Bahla|Ibri|Al-Khaburah|Fanja|Sohar|Al-Suwaiq|Muscat Club|Al-Orouba|Nizwa',
    towns: T('Muscat:23.59:58.41:4;Seeb:23.67:58.19;Salalah:17.02:54.09;Sur:22.57:59.53;Rustaq:23.39:57.42;Sohar:24.35:56.71;Ibri:23.23:56.52;Bahla:22.97:57.30;Nizwa:22.93:57.53;Saham:24.17:56.89;Khaburah:23.97:57.09;Barka:23.68:57.89'),
  },
  {
    // 8 clubs meet three times; no promotion or relegation.
    code: 'SGP', name: 'Singapore', conf: 'Asia', start: [8, 22], end: [5, 23],
    tiers: [{ name: 'Premier League', size: 8, rr: 3, closed: true, quality: 40, spread: 4 }],
    feeder: null,
    cups: [{ name: 'Singapore Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Lion City Sailors|BG Tampines Rovers|Geylang International|Balestier Khalsa|Albirex Niigata (S)|Hougang United|Tanjong Pagar United|Young Lions',
    towns: T('Bishan:1.35:103.85;Tampines:1.35:103.94;Bedok:1.32:103.93;Toa Payoh:1.33:103.85;Hougang:1.37:103.89;Jurong East:1.33:103.74;Kallang:1.31:103.87;Queenstown:1.29:103.80;Woodlands:1.44:103.79;Sengkang:1.39:103.89'),
  },
  {
    // 8 clubs meet three times; no promotion or relegation.
    code: 'HKG', name: 'Hong Kong', conf: 'Asia', start: [9, 6], end: [5, 16],
    tiers: [{ name: 'Premier League', size: 8, rr: 3, closed: true, quality: 40, spread: 4 }],
    feeder: null,
    cups: [{ name: 'Hong Kong Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Kitchee|Eastern|Lee Man|Tai Po|Southern|Kowloon City|North District|Rangers',
    towns: T('Kowloon:22.32:114.17:2;Wan Chai:22.28:114.17;Tai Po:22.45:114.17;Sha Tin:22.38:114.19;Aberdeen:22.25:114.15;Mong Kok:22.32:114.17;Sheung Shui:22.50:114.13;Tsuen Wan:22.37:114.11;Yuen Long:22.45:114.03;Tseung Kwan O:22.31:114.26'),
  },
  {
    // Simplified: all 15 clubs in one home-and-away league, then a four-club play-off for the title (the real league uses groups first). No other level exists.
    code: 'SMR', name: 'San Marino', conf: 'Europe', start: [9, 13], end: [5, 23],
    tiers: [{ name: 'Campionato', size: 15, closed: true, quality: 30, spread: 3, po: { seeds: [1, 2, 3, 4], template: 'sf4', legs: [1, 1], champion: 'Champions (play-off winners)', label: 'play-offs', names: ['Semi-finals', 'Final'], desc: 'the top four play single-match semi-finals and a final for the title' } }],
    feeder: null,
    cups: [{ name: 'San Marino Cup', final: [5, 9] }],
    suffix: S.IT,
    blocked: 'Tre Penne|La Fiorita|Virtus|Tre Fiori|Folgore|Cosmos|Murata|Libertas|Domagnano|Faetano|Fiorentino|Juvenes/Dogana|Cailungo|San Giovanni|Pennarossa',
    towns: T('Serravalle:43.97:12.48:2;Borgo Maggiore:43.94:12.45;Domagnano:43.95:12.47;Fiorentino:43.91:12.46;Faetano:43.93:12.50;Acquaviva:43.95:12.42;Chiesanuova:43.91:12.42;Montegiardino:43.91:12.48;Dogana:43.98:12.49;San Marino:43.94:12.45:2;Murata:43.93:12.45;Cailungo:43.95:12.45'),
  },
  {
    // 10 clubs meet three times; no other level exists.
    code: 'GIB', name: 'Gibraltar', conf: 'Europe', start: [9, 13], end: [5, 16],
    tiers: [{ name: 'National League', size: 10, rr: 3, closed: true, quality: 30, spread: 3.5 }],
    feeder: null,
    cups: [{ name: 'Gibraltar Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Lincoln Red Imps|St Joseph’s|Europa|Bruno’s Magpies|Lions Gibraltar|Glacis United|Manchester 62|Mons Calpe|College 1975|Lynx',
    towns: T('Gibraltar:36.14:-5.35:6;Europa Point:36.11:-5.35;Catalan Bay:36.14:-5.34;Westside:36.14:-5.36;South District:36.12:-5.35;Upper Town:36.14:-5.35'),
  },
  {
    // 10 clubs meet three times; no promotion or relegation.
    code: 'TRI', name: 'Trinidad and Tobago', conf: 'Caribbean', start: [9, 13], end: [5, 23],
    tiers: [{ name: 'Premier League', size: 10, rr: 3, closed: true, quality: 37, spread: 4 }],
    feeder: null,
    cups: [{ name: 'Trinidad and Tobago Cup', final: [5, 9] }],
    suffix: S.EN,
    blocked: 'Defence Force|AC Port of Spain|Police FC|Club Sando|San Juan Jabloteh|La Horquetta Rangers|Point Fortin Civic|Prisons FC|Caledonia AIA|1976 FC Phoenix',
    towns: T('Port of Spain:10.66:-61.51:3;San Fernando:10.28:-61.47:2;Chaguanas:10.52:-61.41;Arima:10.64:-61.28;Point Fortin:10.17:-61.68;San Juan:10.65:-61.45;Couva:10.42:-61.46;Morvant:10.65:-61.49;La Horquetta:10.60:-61.28;Scarborough:11.18:-60.74;Tunapuna:10.65:-61.39'),
  },
  {
    // 10 clubs. Apertura and Clausura of 18 games, each followed by two-legged semi-finals and a final. The bottom club in the season table goes down.
    code: 'NCA', name: 'Nicaragua', conf: 'Central America', start: [7, 25], end: [5, 16],
    tiers: [{ name: 'Liga Primera', size: 10, quality: 40, spread: 4, apcl: { phases: [{ name: 'Apertura', from: [7, 25], to: [11, 15] }, { name: 'Clausura', from: [1, 17, 1], to: [4, 25, 1] }], split: 'mirror2', rel: { mode: 'table', n: 1, years: 1 }, po: { n: 4, legs: [2, 2], desc: 'two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final' } } }],
    feeder: { size: 6, quality: 33 },
    cups: [{ name: 'Nicaraguan Cup', final: [5, 9] }],
    suffix: S.ES,
    blocked: 'Real Estelí|Diriangén|Managua FC|Walter Ferretti|CD Junior|Matagalpa|ART Jalapa|Juventus Managua|UNAN Managua|Sport Sébaco|Chinandega FC|Ocotal|Deportivo Masaya|Real Madriz|Las Sabanas|HYH Export Sébaco',
    towns: T('Managua:12.13:-86.25:4;Estelí:13.09:-86.35;Jinotepe:11.85:-86.20;Matagalpa:12.93:-85.92;Jalapa:13.92:-86.13;Sébaco:12.85:-86.10;León:12.43:-86.88;Chinandega:12.63:-87.13;Masaya:11.97:-86.09;Granada:11.93:-85.96;Juigalpa:12.11:-85.37;Bluefields:12.01:-83.76'),
  },
];
