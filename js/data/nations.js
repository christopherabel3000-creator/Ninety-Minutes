// Every national team (the 211 FIFA members, plus the non-FIFA teams of the North and Central American
// confederation), with its confederation and a starting rating on an Elo-style scale (roughly the
// mid-2026 picture). Real country names; the ratings move with results.
const RAW = `
UEFA:ESP:Spain:2150;FRA:France:2080;ENG:England:2050;POR:Portugal:2000;NED:Netherlands:1990;GER:Germany:1970;CRO:Croatia:1930;BEL:Belgium:1920;ITA:Italy:1920;SUI:Switzerland:1870;DEN:Denmark:1870;NOR:Norway:1860;AUT:Austria:1850;TUR:Turkey:1830;SRB:Serbia:1780;UKR:Ukraine:1790;GRE:Greece:1780;SCO:Scotland:1760;POL:Poland:1760;CZE:Czech Republic:1750;SWE:Sweden:1750;RUS:Russia:1750;HUN:Hungary:1740;WAL:Wales:1720;SVK:Slovakia:1700;SVN:Slovenia:1700;ROU:Romania:1700;GEO:Georgia:1700;IRL:Republic of Ireland:1690;ALB:Albania:1680;FIN:Finland:1650;NIR:Northern Ireland:1650;ISL:Iceland:1640;ISR:Israel:1640;BIH:Bosnia and Herzegovina:1620;KOS:Kosovo:1620;MNE:Montenegro:1620;MKD:North Macedonia:1600;ARM:Armenia:1560;BUL:Bulgaria:1530;KAZ:Kazakhstan:1530;BLR:Belarus:1510;LUX:Luxembourg:1500;AZE:Azerbaijan:1480;CYP:Cyprus:1450;MDA:Moldova:1380;LVA:Latvia:1370;LTU:Lithuania:1360;EST:Estonia:1350;FRO:Faroe Islands:1350;MLT:Malta:1300;AND:Andorra:1130;LIE:Liechtenstein:1080;GIB:Gibraltar:1050;SMR:San Marino:950
CONMEBOL:ARG:Argentina:2140;BRA:Brazil:2010;COL:Colombia:1960;URU:Uruguay:1920;ECU:Ecuador:1910;PAR:Paraguay:1810;VEN:Venezuela:1740;PER:Peru:1720;CHI:Chile:1700;BOL:Bolivia:1600
CONCACAF:MEX:Mexico:1840;USA:United States:1800;CAN:Canada:1780;PAN:Panama:1700;CRC:Costa Rica:1640;JAM:Jamaica:1620;HON:Honduras:1600;CUW:Curaçao:1580;HAI:Haiti:1560;GUA:Guatemala:1560;SUR:Suriname:1520;SLV:El Salvador:1500;TRI:Trinidad and Tobago:1450;NCA:Nicaragua:1450;CUB:Cuba:1350;DOM:Dominican Republic:1300;GUY:Guyana:1300;SKN:Saint Kitts and Nevis:1250;BER:Bermuda:1250;PUR:Puerto Rico:1200;BLZ:Belize:1200;GRN:Grenada:1150;ATG:Antigua and Barbuda:1150;LCA:Saint Lucia:1150;VIN:Saint Vincent and the Grenadines:1150;DMA:Dominica:1100;BRB:Barbados:1100;ARU:Aruba:1100;MSR:Montserrat:1050;BAH:Bahamas:1000;CAY:Cayman Islands:980;TCA:Turks and Caicos Islands:900;VGB:British Virgin Islands:900;VIR:US Virgin Islands:900;AIA:Anguilla:850
AFC:JPN:Japan:1900;IRN:Iran:1810;KOR:South Korea:1780;AUS:Australia:1760;UZB:Uzbekistan:1700;KSA:Saudi Arabia:1660;IRQ:Iraq:1660;JOR:Jordan:1660;QAT:Qatar:1650;UAE:United Arab Emirates:1610;PLE:Palestine:1600;OMA:Oman:1590;SYR:Syria:1580;TJK:Tajikistan:1570;CHN:China:1560;BHR:Bahrain:1560;KGZ:Kyrgyzstan:1560;PRK:North Korea:1540;LBN:Lebanon:1520;THA:Thailand:1500;IDN:Indonesia:1500;VIE:Vietnam:1490;TKM:Turkmenistan:1440;MAS:Malaysia:1440;KUW:Kuwait:1430;YEM:Yemen:1430;IND:India:1400;HKG:Hong Kong:1350;PHI:Philippines:1350;SGP:Singapore:1320;MYA:Myanmar:1250;NEP:Nepal:1200;BAN:Bangladesh:1180;AFG:Afghanistan:1150;TPE:Chinese Taipei:1150;CAM:Cambodia:1150;MDV:Maldives:1120;LAO:Laos:1100;SRI:Sri Lanka:1050;MNG:Mongolia:1050;PAK:Pakistan:1050;GUM:Guam:950;BRU:Brunei:950;BHU:Bhutan:950;TLS:Timor-Leste:900;MAC:Macau:900
CAF:MAR:Morocco:1880;SEN:Senegal:1790;EGY:Egypt:1740;CIV:Ivory Coast:1740;ALG:Algeria:1720;NGA:Nigeria:1700;MLI:Mali:1700;COD:DR Congo:1700;TUN:Tunisia:1690;CMR:Cameroon:1680;RSA:South Africa:1680;BFA:Burkina Faso:1650;CPV:Cape Verde:1650;GHA:Ghana:1640;GAB:Gabon:1580;ANG:Angola:1580;UGA:Uganda:1580;GUI:Guinea:1560;ZAM:Zambia:1560;BEN:Benin:1560;EQG:Equatorial Guinea:1560;LBY:Libya:1530;MTN:Mauritania:1520;MOZ:Mozambique:1500;KEN:Kenya:1500;TAN:Tanzania:1490;MAD:Madagascar:1480;GAM:Gambia:1480;CGO:Congo:1480;ZIM:Zimbabwe:1470;NAM:Namibia:1460;SLE:Sierra Leone:1460;SDN:Sudan:1450;TOG:Togo:1450;COM:Comoros:1450;GNB:Guinea-Bissau:1440;NIG:Niger:1420;MWI:Malawi:1420;ETH:Ethiopia:1400;RWA:Rwanda:1400;BDI:Burundi:1400;BOT:Botswana:1400;LBR:Liberia:1380;CTA:Central African Republic:1370;LES:Lesotho:1350;SWZ:Eswatini:1300;SSD:South Sudan:1250;CHA:Chad:1200;MRI:Mauritius:1150;ERI:Eritrea:1150;STP:São Tomé and Príncipe:1100;SOM:Somalia:1100;DJI:Djibouti:1100;SEY:Seychelles:1050
CONCACAF*:MTQ:Martinique:1300;GLP:Guadeloupe:1300;GYF:French Guiana:1200;SMA:Sint Maarten:1000;SMN:Saint Martin:1000;BOE:Bonaire:950
OFC:NZL:New Zealand:1600;NCL:New Caledonia:1350;FIJ:Fiji:1300;SOL:Solomon Islands:1300;TAH:Tahiti:1250;PNG:Papua New Guinea:1200;VAN:Vanuatu:1200;SAM:Samoa:1000;TGA:Tonga:950;COK:Cook Islands:850;ASA:American Samoa:750
`;

export const NATIONS = [];
for (const line of RAW.trim().split('\n')) {
  const [c0, rest] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)];
  // A * marks members of a confederation that are not FIFA members (they play only in that confederation).
  const nonFifa = c0.endsWith('*'), conf = c0.replace('*', '');
  for (const item of rest.split(';')) {
    const [code, name, elo] = item.split(':');
    NATIONS.push({ code, name, conf, elo: +elo, nonFifa });
  }
}
export const NATION = Object.fromEntries(NATIONS.map(n => [n.code, n]));
// Suspended from international football.
export const BANNED_NATIONS = new Set(['RUS']);
