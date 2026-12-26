// Shirt colours of the clubs (Dec 26, Lukas): the colours each team really plays in, plain shirts, never a badge or a pattern.
// Used by the app (index.html) and by the admin page, tab Maillots (admin-kits.js).
//
// Which colour a team gets, first one found:
//   1. the colour chosen by hand on the admin page for this match (GET /api/ping gives them, api/_control.js)
//   2. the colour that comes with the official lineups (often missing, sometimes a "no colour" placeholder that is ignored)
//   3. the list below: home shirt, and for the away team its away or third shirt when the two teams look alike
//   4. a club that is not in the list: grey at home, white away. Never a random colour.
//
// One line per club: API-Football's name(s), short name, home, away, third. Each shirt = main colour, second colour.
// Season 2026-27: the big leagues and the European cups were checked on Wikipedia and in the kit reviews on Dec 26 2026; for the smaller clubs the away shirt
// is the usual one. Striped shirts get their main colour. Away and third shirts change every summer: update them in July.
(function (root) {
  'use strict';
  const LIST = `
Manchester United|MUN|da291c 111111|1f4fc8 ffffff|faf9f6 6b1426
Manchester City|MCI|6cabdd 1c2c5b|111111 f2dc3c|ffffff 6cabdd
Liverpool|LIV|8f1e32 ffffff|ffffff c8102e|111111 8f1e32
Arsenal|ARS|ef0107 ffffff|0d1b5c 5fa8e0|faf7b4 0d1b5c
Chelsea|CHE|034694 ffffff|111111 6fb7ff|f1ead7 034694
Tottenham|TOT|ffffff 132257|132257 ffffff|6b3fa0 ffffff
Newcastle|NEW|111111 ffffff|4a5f78 ffffff|cbc3e3 4b2a87
Aston Villa|AVL|69091c bbd5f2|111111 c9a24b|bbd5f2 69091c
Brighton|BHA|0057b8 ffffff|ffffff 0057b8|00587e 7fe0dc
Everton|EVE|003399 ffffff|ffffff 1c2c5b|6b6f45 f37021
Nottingham Forest|NFO|dd0000 ffffff|0a3023 d70926|8ccbf0 ffffff
Crystal Palace|CRY|ffffff 1b458f|111111 c4122e|1b458f c4122e
Fulham|FUL|ffffff 111111|c4122e 111111|b9dcf2 e58ab0
Brentford|BRE|e30613 ffffff|14215c ffffff|ffed29 111111
Bournemouth|BOU|da291c 111111|b9a5dd 111111|faf9f6 111111
Leeds|LEE|ffffff 1d428a|f6c61d 111111|111111 c0c6cc
Sunderland|SUN|eb172b ffffff|ff9fbf 111111|16243f c77b4a
Coventry|COV|62b5e5 ffffff|f5f3f1 14213d|e795df 14213d
Hull City|HUL|f5a12d 111111|ffffff 111111|305cde ffffff
Ipswich|IPS|1f49a8 ffffff|f7ebc8 111111|111111 c9a24b
West Ham|WHU|7a263a 1bb1e7|efe5dc 7a263a|111111 ffffff
Wolves|WOL|fdb913 231f20|ffffff 231f20
Burnley|BUR|6c1d45 99d6ea|ffffff 6c1d45
Leicester|LEI|0053a0 ffffff|800000 ffffff|ffffff 0053a0
Southampton|SOU|d71920 ffffff|ffef00 14213d|111111 ffffff
Sheffield Utd,Sheffield United|SHU|ee2737 ffffff|ffffff 111111
Sheffield Wednesday|SHW|0f4fa8 ffffff|f6c61d 111111
Norwich|NOR|fff200 00a650|00a650 fff200
Watford|WAT|fbee23 111111|111111 fbee23
West Brom|WBA|122f67 ffffff|f6c61d 00843d
Middlesbrough|MID|e11b22 ffffff|ffffff 14213d
Birmingham|BIR|0e4ba8 ffffff|ffffff 0e4ba8
Blackburn|BLB|009ee0 ffffff|c4122e 111111
Bristol City|BRC|e21b22 ffffff|ffffff 111111
Cardiff|CAR|0070b5 ffffff|ffffff 0070b5
Swansea|SWA|ffffff 111111|111111 ffffff
Derby|DER|ffffff 111111|111111 ffffff
Stoke City|STK|e03a3e ffffff|14213d ffffff
Preston|PNE|ffffff 14213d|14213d ffffff
QPR|QPR|1d5ba4 ffffff|c4122e 111111
Millwall|MLW|14295c ffffff|ffffff 14295c
Portsmouth|PTM|0b3fa8 ffffff|ffffff 0b3fa8
Charlton|CHA|d4021d ffffff|ffffff 111111
Oxford United|OXF|f6d000 14213d|14213d f6d000
Wrexham|WRE|d3161b ffffff|f6d000 00843d
Luton|LUT|f78f1e 14213d|ffffff 14213d
Reading|REA|004494 ffffff|c4122e ffffff
Bolton|BOL|ffffff 14213d|14213d ffffff
Wigan|WIG|1d59af ffffff|111111 ffffff
Huddersfield|HUD|0e63ad ffffff|111111 ffffff
Barnsley|BAN|d71921 ffffff|ffffff 14213d
Blackpool|BPL|f68712 ffffff|ffffff f68712
Bradford|BRA|7b1f3a f6a81c|111111 f6a81c
Plymouth|PLY|0c5b3c ffffff|ffffff 0c5b3c
Peterborough|PET|0b4ea2 ffffff|ffffff 0b4ea2
Rotherham|ROT|d71920 ffffff|111111 ffffff
Doncaster|DON|e31b23 ffffff|14213d ffffff
Stockport County|STO|1f4f9e ffffff|ffffff 1f4f9e
Lincoln|LIN|e01a22 ffffff|14213d ffffff
Exeter City|EXE|d6111e ffffff|14213d ffffff
Leyton Orient|LEY|c4122e ffffff|ffffff c4122e
Mansfield Town|MAN|f6c61d 1d3f8f|1d3f8f f6c61d
Northampton|NTH|7a1f38 ffffff|ffffff 7a1f38
Stevenage|STE|c4122e ffffff|14213d ffffff
Port Vale|PVA|ffffff 111111|111111 f6c61d
Wycombe|WYC|7ab2dd 14213d|ffffff 14213d
Burton Albion|BUA|f6d21c 111111|14213d ffffff
AFC Wimbledon|WIM|14295c f6d21c|f6d21c 14295c
Milton Keynes Dons|MKD|ffffff 111111|c4122e 111111
Notts County|NCO|111111 ffffff|f6c61d 111111
Chesterfield|CHF|0f4fa8 ffffff|ffffff 0f4fa8
Grimsby|GRI|111111 ffffff|c4122e ffffff
Swindon Town|SWI|d71920 ffffff|ffffff d71920
Walsall|WAL|d71920 ffffff|ffffff d71920
Colchester|COL|0f4fa8 ffffff|ffffff 111111
Salford City|SAL|c4122e ffffff|111111 ffffff
Fleetwood Town|FLE|d71920 ffffff|ffffff d71920
Crewe|CRE|d71920 ffffff|14213d ffffff
Tranmere|TRA|ffffff 1d3f8f|1d3f8f ffffff
Barrow|BRW|1d4fa0 ffffff|f6c61d 1d4fa0
Gillingham|GIL|1d3f8f ffffff|c4122e ffffff
Cheltenham|CHT|c4122e ffffff|ffffff c4122e
Crawley Town|CRA|d71920 ffffff|ffffff d71920
Shrewsbury|SHR|1d3f8f f6b21b|ffffff 1d3f8f
Accrington ST|ACC|d71920 ffffff|ffffff d71920
Bristol Rovers|BRR|1d59af ffffff|f6c61d 1d59af
Newport County|NEP|f6a81c 111111|111111 f6a81c
Harrogate Town|HAR|f6c61d 111111|ffffff 111111
Bromley|BRO|ffffff 111111|c4122e ffffff
Barnet|BNT|f68712 111111|ffffff 111111
Oldham|OLD|1d4fa0 ffffff|ffffff 1d4fa0
Carlisle|CLI|1d4fa0 ffffff|ffffff 1d4fa0
York|YOR|c4122e 14213d|14213d ffffff
Rochdale|ROC|1d4fa0 111111|ffffff 1d4fa0
Scunthorpe|SCU|6c1d45 8cc4ec|ffffff 6c1d45
Real Madrid|RMA|ffffff febe10|162e32 ffffff|2e6ad1 ffffff
Barcelona|BAR|a50044 004d98|111111 f2dc3c|88d9d3 a50044
Atletico Madrid|ATM|cb3524 ffffff|111111 ffffff|7fb2e5 14213d
Sevilla|SEV|ffffff d71920|d71920 ffffff|111111 ffffff
Valencia|VAL|ffffff 111111|024560 ffffff|ee7623 111111
Villarreal|VIL|ffe667 005187|cbcbcb 14213d|ffffff 005187
Real Sociedad|RSO|0067b1 ffffff|111111 ffffff|b61d2f ffffff
Athletic Club|ATH|ee2523 ffffff|111111 ffffff|ffffff ee2523
Real Betis|BET|00954c ffffff|005c29 ffffff|14213d 00954c
Girona|GIR|cd2534 ffffff|14213d ffffff
Celta Vigo|CEL|8ac3ee ffffff|14213d 8ac3ee|ffffff c4122e
Alaves|ALA|1159a5 ffffff|ffffff 1159a5|111111 ffffff
Deportivo La Coruna|DEP|1f5fbf ffffff|ffffff 1f5fbf|14213d ffffff
Elche|ELC|ffffff 08772b|5f04b4 ffffff|111111 ffffff
Espanyol|ESP|1f6fc4 ffffff|ffffff 1f6fc4|c4122e ffffff
Getafe|GET|1d4fa0 ffffff|7b0018 ffffff|c2daff 14213d
Levante|LEV|1d3f8f b4053f|ffffff 1d3f8f|f6c61d 111111
Malaga|MAL|5db3e6 ffffff|14213d ffffff|ffffff 5db3e6
Osasuna|OSA|c8102e 14213d|14213d ffffff|ffffff 14213d
Racing Santander|RAC|ffffff 00843d|2d422c ffffff|111111 00843d
Rayo Vallecano|RAY|ffffff e53027|111111 e53027|f1c463 111111
Mallorca|MLL|e20613 111111|ffffff e20613
Oviedo|OVI|1d4fa0 ffffff|ffffff 1d4fa0
Valladolid|VLL|6b2f8f ffffff|ffffff 6b2f8f
Leganes|LEG|1d59af ffffff|111111 ffffff
Las Palmas|LPA|ffe400 0053a0|0053a0 ffe400
Granada CF|GRA|c4122e ffffff|14213d ffffff
Almeria|ALM|e30613 ffffff|14213d ffffff
Cadiz|CAD|ffe400 0053a0|0053a0 ffe400
Eibar|EIB|a50044 1d3f8f|ffffff a50044
Zaragoza|ZAR|ffffff 1d3f8f|1d3f8f ffffff
Sporting Gijon|SPG|e30613 ffffff|14213d ffffff
AC Milan|MIL|fb090b 111111|ffffff fb090b|3b3a3f fb090b
Inter|INT|0068a8 111111|ffffff 0068a8|707781 111111
Juventus|JUV|ffffff 111111|ffa8c6 111111|f29ac0 111111
Napoli|NAP|12a0d7 ffffff|ffffff 12a0d7|c8202a ffffff
AS Roma|ROM|8e1f2f f0bc42|ece3da 8e1f2f|46474b f0bc42
Lazio|LAZ|87d8f7 ffffff|ffffff 14213d|242d4e 87d8f7
Atalanta|ATA|1e71b8 111111|ffffff 1e71b8|ff8f00 111111
Fiorentina|FIO|482e92 ffffff|ffffff 482e92|1f3fc0 ffffff
Bologna|BOL|a21c26 1a2f48|ffffff 1a2f48|edc679 1a2f48
Torino|TOR|881f19 ffffff|ffffff 881f19|191919 ffffff
Genoa|GEN|a8172b 1a2f5b|ffffff a8172b|1f3246 ffffff
Cagliari|CAG|a8172b 14295c|ffffff 14295c|0fbaf0 14295c
Como|COM|1c4fa1 ffffff|ffffff 1c4fa1|111111 ffffff
Frosinone|FRO|f5d661 0053a0|fefef3 0053a0|111111 f5d661
Lecce|LEC|f6d21c d4122e|ffffff d4122e|0a1455 ffff00
Monza|MON|e30613 ffffff|ffffff e30613|111111 e30613
Parma|PAR|ffffff 111111|ffcf00 14295c|111111 ffcf00
Sassuolo|SAS|00a14b 111111|ffffff 00a14b|1f4fe0 ffffff
Udinese|UDI|ffffff 111111|14146b ffffff|e5e7da 111111
Venezia|VEN|111111 f37021|ece3da 111111|00843d ffffff
Cremonese|CRE|d3122a 9aa3ad|ffffff d3122a
Verona,Hellas Verona|VER|14295c ffe400|ffe400 14295c
Pisa|PIS|14295c 111111|ffffff 14295c
Empoli|EMP|1d59af ffffff|ffffff 1d59af
Sampdoria|SAM|1d4fa0 ffffff|ffffff 1d4fa0
Palermo|PAL|f4a6c0 111111|111111 f4a6c0
Catanzaro|CTZ|e8b62a c4122e|ffffff c4122e
Bari|BAI|ffffff e30613|e30613 ffffff
Bayern München,Bayern Munich|BAY|dc052d ffffff|ffffff 111111|1a0a4a dc052d
Borussia Dortmund|BVB|fde100 111111|111111 fde100|843daf ffffff
Bayer Leverkusen|B04|e32221 111111|d8e6e5 111111|14213d ffffff
RB Leipzig|RBL|ffffff dd0741|dd0741 ffffff|14213d dd0741
Eintracht Frankfurt|SGE|e1000f 111111|ffffff 111111|111111 ffffff
VfB Stuttgart|VFB|ffffff e32219|e32219 ffffff|d2a564 111111
Borussia Mönchengladbach|BMG|ffffff 111111|111111 ffffff|00843d ffffff
VfL Wolfsburg|WOB|1a3a2f 65b32e|c6d1ce 1a3a2f|f80000 ffffff
Union Berlin|FCU|eb1923 ffffff|444444 ffffff|ffee00 eb1923
SC Freiburg|SCF|e2001a 111111|ffffff 111111|111111 e2001a
1. FC Köln|KOE|ffffff ed1c24|ed1c24 ffffff|0a1455 ffffff
1899 Hoffenheim|TSG|1c63b7 ffffff|e0d9cc 1c63b7|b7b5e8 14213d
FC Augsburg|FCA|ffffff ba3733|016c76 c9a24b|5c111b ffffff
FC Schalke 04|S04|004d9d ffffff|ffffff 004d9d|abff00 111111
FSV Mainz 05|M05|c3141e ffffff|ffffff c3141e|555555 ffffff
Hamburger SV|HSV|ffffff 0a3f86|0a3f86 ffffff|111111 ffffff
SC Paderborn 07|SCP|111111 1d59af|e2001a ffffff|bad6e6 111111
SV Elversberg|ELV|ffffff 111111|111111 ffffff|c4122e ffffff
Werder Bremen|SVW|1d9053 ffffff|004432 ffffff|ff7070 ffffff
FC St. Pauli|STP|5c3a21 ffffff|ffffff 5c3a21
FC Heidenheim,1. FC Heidenheim|FCH|e30613 ffffff|ffffff 14295c
VfL Bochum|BOC|005ca9 ffffff|ffffff 005ca9
Fortuna Düsseldorf|F95|da1a20 ffffff|ffffff da1a20
1. FC Kaiserslautern|FCK|c4122e ffffff|ffffff c4122e
1. FC Magdeburg|FCM|1d59af ffffff|ffffff 1d59af
1. FC Nürnberg|FCN|8b1a2b ffffff|ffffff 8b1a2b
Dynamo Dresden|DYN|ffd400 111111|8b1a2b ffd400
Hannover 96|H96|c4122e 111111|111111 00843d
Hertha BSC,Hertha Berlin|BSC|1d4fa0 ffffff|c4122e 111111
Holstein Kiel|KSV|1d4fa0 ffffff|ffffff c4122e
SSV Jeddeloh|JED|1d4fa0 ffffff|ffffff 1d4fa0
SV Darmstadt 98|D98|1d4fa0 ffffff|ffffff 1d4fa0
Karlsruher SC|KSC|1d59af ffffff|ffffff 1d59af
SpVgg Greuther Fürth|SGF|ffffff 00843d|00843d ffffff
Arminia Bielefeld|DSC|1d59af 111111|ffffff 1d59af
Eintracht Braunschweig|EBS|ffd400 1d3f8f|1d3f8f ffd400
Paris Saint Germain|PSG|12308f c4122e|ffffff da291c|111111 ffffff
Marseille|OM|ffffff 2faee0|2c2c3e 2faee0|aebbed 14213d
Lyon|OL|ffffff 14387f|f35764 ffffff|111111 ffffff
Monaco|MON|e51b22 ffffff|542d34 c9a24b|ffffff e51b22
Lille|LIL|e01e13 20325f|ffffff e01e13|191970 ffffff
Nice|NIC|c8102e 111111|ffffff c8102e|c9a24b 111111
Lens|RCL|ffd700 e3001b|111111 ffd700|ffffff e3001b
Rennes|REN|e13327 111111|ffffff e13327|111111 e13327
Angers|ANG|111111 ffffff|ffffff 111111
Auxerre|AUX|ffffff 1d59af|1d3f8f ffffff|111111 ffffff
Estac Troyes|TRO|1d59af ffffff|ffffff 1d59af
Le Havre|HAC|8ed6f9 14295c|f0f7ef 14295c|2e2427 8ed6f9
Le Mans|LEM|c4122e f6c61d|ffee00 c4122e|00514b ffffff
Lorient|FCL|f4521d 111111|fffae4 f4521d|0a0f3d f4521d
Paris FC|PFC|14295c 7fc0e8|ffffff 14295c|f29ac0 14295c
Stade Brestois 29|SB2|e30613 ffffff|ffffff e30613|0a1455 ffffff
Strasbourg|RCS|009fe3 ffffff|faf7f0 009fe3|111111 009fe3
Toulouse|TFC|4a1a8c ffffff|ffffff 5b2d8c
Nantes|FCN|fff200 00843d|00843d fff200
Metz|FCM|7b1f3a ffffff|ffffff 7b1f3a
Saint Etienne,Saint-Etienne|STE|009639 ffffff|ffffff 009639
Reims|SDR|c4122e ffffff|14213d ffffff
Montpellier|MHS|14295c f68712|ffffff 14295c
Annecy|FCA|c4122e ffffff|ffffff c4122e
Nancy|ASN|c4122e ffffff|ffffff c4122e
Sochaux|FCS|ffd400 14295c|14295c ffd400
Valenciennes|VA|c4122e ffffff|ffffff c4122e
Orleans|USO|f6c61d c4122e|ffffff c4122e
Quevilly|QRM|f6c61d c4122e|ffffff c4122e
Concarneau|USC|1d59af ffffff|ffffff 1d59af
Bourg-en-bresse 01|FBB|1d59af ffffff|ffffff 1d59af
Guingamp|EAG|c4122e 111111|ffffff c4122e
Caen|SMC|14295c c4122e|ffffff 14295c
Dijon|DFC|c4122e ffffff|ffffff c4122e
Grenoble|GF3|1d59af ffffff|ffffff 1d59af
Clermont Foot|CF6|c4122e 1d4fa0|ffffff c4122e
Bastia|SCB|1d59af ffffff|ffffff 1d59af
Amiens|ASC|ffffff 111111|111111 ffffff
Rodez|RAF|c4122e f6c61d|ffffff c4122e
Red Star FC 93,Red Star|RSF|00843d ffffff|ffffff 00843d
Benfica|BEN|e83030 ffffff|ffffff e83030|111111 e83030
FC Porto|POR|0a3bc4 ffffff|41001d ffffff|bae0e3 14213d
Sporting CP|SCP|008057 ffffff|d3b06c 111111|004f2f ffffff
SC Braga|BRA|e30613 ffffff|ffffff e30613|5e417b ffffff
Torreense|TOR|8b1a2b 1d3f8f|ffffff 8b1a2b
Ajax|AJA|ffffff d2122e|111111 ffffff|cbdeef d2122e
PSV Eindhoven|PSV|ed1c24 ffffff|ffffff ed1c24|00245a ffffff
Feyenoord|FEY|ed1c24 111111|111111 ffffff|3d3f56 ffffff
AZ Alkmaar|AZ|e30613 ffffff|0f3fd8 ffffff
Twente|TWE|e30613 ffffff|111111 e30613|ffffff e30613
NEC Nijmegen|NEC|c4122e 00843d|111111 c4122e|1a3e3d ffffff
Celtic|CEL|018749 ffffff|114b40 ffffff|f4eedc 114b40
Rangers|RAN|1b458f ffffff|f4f5ef 1b458f|111111 ffffff
Heart Of Midlothian|HEA|7b1f3a ffffff|ffffff 7b1f3a|003497 ffffff
Galatasaray|GAL|a90432 fdb912|111111 fdb912|2c2c2c ffffff
Fenerbahçe|FEN|163962 ffed00|ffffff 163962
Beşiktaş|BJK|111111 ffffff|ffffff 111111
Trabzonspor|TRA|7b1f3a 7fc0e8|74b7e6 7b1f3a|111111 ffffff
Club Brugge KV|BRU|0062ae 111111|ffffff 0062ae
Anderlecht|AND|4b2a87 ffffff|ffffff 4b2a87
Union St. Gilloise|USG|ffe000 1d4fa0|b9e9ff 14295c|37654b ffffff
Gent|GNT|0c468e ffffff|ffffff 0c468e
St. Truiden|STR|ffea00 1d4fa0|1d4fa0 ffea00
Genk|GNK|1d4fa0 ffffff|ffffff 1d4fa0
BSC Young Boys|YB|ffe000 111111|111111 ffe000
FC Basel 1893|BAS|d71920 003da5|ffffff d71920
FC Zurich|FCZ|ffffff 0065b3|0065b3 ffffff
Servette FC|SER|8b1a2b ffffff|ffffff 8b1a2b
FC Lugano|LUG|111111 ffffff|ffffff 111111|fff7eb 111111
FC St. Gallen|STG|008a3e ffffff|ffffff 008a3e
Grasshoppers|GCZ|004c97 ffffff|ffffff 004c97
FC Luzern|LUZ|0055a5 ffffff|ffffff 0055a5
FC Thun|THU|b7012d ffffff|ffffff b7012d
Red Bull Salzburg|RBS|ffffff d4002d|900018 ffffff
Sturm Graz|STU|111111 ffffff|ffffff 111111|004300 ffffff
Lask Linz|LAS|ffffff 111111|111111 ffffff|ef0000 ffffff
Rapid Vienna|RAP|00843d ffffff|ffffff 00843d
Shakhtar Donetsk|SHA|f37021 111111|cdebef 111111
Dynamo Kyiv|DYK|ffffff 1d59af|1d59af ffffff
Dinamo Zagreb|DZG|004a9f ffffff|ffffff 004a9f|111111 ffffff
HNK Hajduk Split|HAJ|ffffff 1d4fa0|d71920 ffffff
Olympiakos Piraeus|OLY|e30613 ffffff|fffbe9 e30613|0a1455 ffffff
PAOK|PAO|111111 ffffff|ffffff 111111
Panathinaikos|PAN|1b6a4f ffffff|ffffff 00843d|111111 ffffff
AEK Athens FC|AEK|ffe000 111111|111111 ffe000
OFI|OFI|ffffff 111111|111111 ffffff
FC Copenhagen|FCK|ffffff 003e7e|111111 ffffff
FC Midtjylland|FCM|111111 e30613|ffffff 111111|8b638f ffffff
FC Nordsjaelland|FCN|e30613 f6c61d|0a1455 ffffff|ffffff e30613
Aarhus|AGF|ffffff 1d4fa0|191c51 ffffff
Brondby|BIF|ffe000 1d4fa0|1d3f8f ffe000
Bodo/Glimt|BOD|ffe000 111111|00093b ffdd00
Brann|BRN|e30613 ffffff|111111 e30613
Viking|VIK|14295c ffffff|ffffff 14295c
Lillestrom|LSK|ffe000 111111|d71920 ffffff
Mjallby AIF|MJA|fae567 111111|ffffff 111111
KuPS|KPS|ffe000 111111|ffffff 111111|111111 ffdd00
Slavia Praha|SLA|e30613 ffffff|111111 ffffff|fffedb e30613
Sparta Praha|SPA|8b1a2b ffffff|ffffff 8b1a2b
Plzen|PLZ|c4122e 1d4fa0|3c2324 ffffff|ffffff c4122e
FK Jablonec|JAB|00843d ffffff|333333 ffffff
Slovan Bratislava|SLO|7fc0e8 ffffff|ffffff 7fc0e8|111111 7fc0e8
FK Crvena Zvezda|CZV|e30613 ffffff|111111 e30613
Ferencvarosi TC|FTC|00843d ffffff|111111 00843d|ffffff 00843d
Lech Poznan|LEC|1d4fa0 ffffff|ffffff 1d4fa0|afafaf 111111
Jagiellonia|JAG|f6c61d c4122e|fefce7 c4122e|791823 f6c61d
Legia Warszawa|LEW|ffffff 00843d|00843d ffffff
Rakow Czestochowa|RAK|c4122e 1d4fa0|ffffff c4122e
CSKA Sofia|CSK|c4122e ffffff|ffffff c4122e
Levski Sofia|LEV|1d4fa0 ffffff|efd478 1d4fa0
Ludogorets|LUD|00843d ffffff|ffffff 00843d
Celje|CLJ|1d4fa0 f6c61d|ff6600 ffffff
Universitatea Craiova|CRA|ffffff 1d59af|0f44e8 ffffff|111111 ffffff
FCSB|FCS|c4122e 1d4fa0|ffffff c4122e
Hapoel Beer Sheva|HBS|c4122e ffffff|ffffff c4122e|111111 ffffff
Maccabi Tel Aviv|MTA|ffe000 1d4fa0|1d4fa0 ffe000
Omonia Nicosia|OMO|00843d ffffff|111111 ffffff|ffffff 00843d
Pafos|PAF|1d4fa0 ffffff|ffffff 1d4fa0
Sabah FA|SAB|1d59af ffffff|ffffff 1d59af
Qarabag|QAR|111111 ffffff|ffffff 111111
Ararat-Armenia|ARA|1d4fa0 ffffff|ffffff 1d4fa0
Borac Banja Luka|BOR|c4122e 1d4fa0|ffffff c4122e
Egnatia Rrogozhinë|EGN|1d4fa0 ffffff|ffffff 1d4fa0
FC Iberia 1999|IBE|ffffff c4122e|c4122e ffffff
Inter Club d'Escaldes|ICE|1d59af 111111|fd6a00 111111
Kairat Almaty|KAI|ffe000 111111|ffffff 111111
Kauno Žalgiris|KAU|00843d ffffff|ffffff 00843d|111111 ffffff
Lincoln Red Imps FC|LRI|c4122e 111111|ffffff c4122e
Riga|RIG|1d59af ffffff|353935 ffffff|ff9fcf 111111`;
  const GREY = { ab: '', home: ['#5b6b7d', '#1a2533'], away: ['#f4f7fb', '#1a2533'], third: null };
  const norm = s => String(s || '').toLowerCase().replace(/ı/g, 'i').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/\s+/g, ' ').trim();
  const CLUBS = new Map();
  LIST.trim().split('\n').forEach(l => {
    const [names, ab, ...k] = l.split('|'), [home, away, third] = k.map(x => x.split(' ').map(c => '#' + c)), c = { ab, home, away: away || null, third: third || null };
    names.split(',').forEach(n => CLUBS.set(norm(n), c));
  });
  // The club of a team name, or null. The women's and youth teams ("Arsenal W", "Ajax U19") play in the same colours.
  const club = n => { const k = norm(n); return CLUBS.get(k) || CLUBS.get(k.replace(/ (w|ii|u\d\d)$/, '')) || null; };

  const hexOf = v => { const h = String(v || '').replace('#', '').toLowerCase(); return /^[0-9a-f]{6}$/.test(h) ? '#' + h : null; };
  const rgb = c => { const h = hexOf(c) || '#8899aa'; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lum = c => { const [r, g, b] = rgb(c); return (.2126 * r + .7152 * g + .0722 * b) / 255; };
  // How different two colours look (0 = same, about 765 = black and white)
  const dist = (a, b) => { const x = rgb(a), y = rgb(b), m = (x[0] + y[0]) / 2, [r, g, l] = x.map((v, i) => v - y[i]); return Math.sqrt((2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * l * l); };
  const ALIKE = 200, alike = (a, b) => dist(a, b) < ALIKE;
  // The colours of API-Football's lineups: {p: [shirt, number], g: the keeper's} or null.
  // 000000 + 222226 + 808080 is what it sends when it does not know (seen on several cup matches), not a black shirt.
  function fromLineup(c) {
    const one = o => { const p = o && hexOf(o.primary); return p && !(p === '#000000' && hexOf(o.number) === '#222226') ? [p, hexOf(o.number)] : null; };
    const p = c && one(c.player); return p ? { p, g: one(c.goalkeeper) } : null;
  }
  // The number must be readable on the shirt
  const ink = ([c, n]) => [c, n && dist(c, n) >= 240 ? n : lum(c) > .45 ? '#06121f' : '#ffffff'];
  // Shirts of a match: [[shirt, number] of the home team, [shirt, number] of the away team]
  // h and a = {name, kit: what fromLineup gave, or nothing, own: colours of an invented club}. set = [home, away] chosen on the admin page, each may be missing
  function match(h, a, set) {
    const s = set || [], H0 = club(h.name) || h.own || GREY, A0 = club(a.name) || a.own || GREY;
    const H = s[0] || (h.kit && h.kit.p) || H0.home;
    if (s[1]) return [ink(H), ink(s[1])];
    let A = (a.kit && a.kit.p) || (A0 === GREY ? GREY.away : A0.home);
    // Both colours came from the official data: a real match is never played in two colours that look the same, so only a clear mistake is corrected
    if (dist(A[0], H[0]) < (h.kit && a.kit && !s[0] ? 100 : ALIKE)) A = [A0.away, A0.third, A0.home, [A0.home[1]], ['#f4f7fb'], ['#1b2430']].find(k => k && k[0] && !alike(k[0], H[0])) || A;
    return [ink(H), ink(A)];
  }

  // Colours chosen on the admin page: {match id: [[shirt, number] or null, [shirt, number] or null]}
  let chosen = {};
  root.FLDKits = { club, match, fromLineup, ink, alike, dist, lum, hexOf, GREY, names: () => [...CLUBS.keys()],
    set(k) { const n = k && typeof k === 'object' ? k : {}, ch = JSON.stringify(n) !== JSON.stringify(chosen); chosen = n; return ch; }, chosen: id => chosen[id] || null };
})(typeof window !== 'undefined' ? window : globalThis);
