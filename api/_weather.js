// Real weather of a match (Dec 22, Lukas), for the face-to-face screen and a small icon during the match.
// Source: MET Norway (api.met.no, the service behind yr.no). Free, commercial use allowed with credit (CC BY 4.0; see privacy.html).
// Their rules: say which app is asking (User-Agent), keep answers in cache, under 20 requests per second.
// Called by api/football.js (?path=weather&id=<fixture>), once per match and per half hour for everybody together.
import { TOWNS } from './_towns.js';

const UA = 'FootballLiveDuel/1.0 https://football-live-duel.vercel.app/support.html';

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
// Country names of API-Football -> TOWNS. "World" (European cups) = any country, biggest town first.
const COUNTRY = { England: 'GB', Scotland: 'GB', Wales: 'GB', Spain: 'ES', Italy: 'IT', Germany: 'DE', France: 'FR' };
// Local names and small stadium towns that are not in TOWNS (which has the English names)
const ALIAS = {
  milano: 'milan', roma: 'rome', torino: 'turin', napoli: 'naples', firenze: 'florence', genova: 'genoa', venezia: 'venice', padova: 'padua', munchen: 'munich', muenchen: 'munich', koln: 'cologne', nurnberg: 'nuremberg',
  sevilla: 'seville', zaragoza: 'zaragoza', lisboa: 'lisbon', praha: 'prague', wien: 'vienna', warszawa: 'warsaw', beograd: 'belgrade', bucuresti: 'bucharest', kobenhavn: 'copenhagen', athina: 'athens', bruxelles: 'brussels', brussel: 'brussels',
  brugge: 'bruges', geneve: 'geneva', kyiv: 'kiev', kiev: 'kyiv', goteborg: 'gothenburg', antwerpen: 'antwerp', gent: 'gent', 'den haag': 'the hague', 'freiburg im breisgau': 'freiburg', krakow: 'krakow', newcastle: 'newcastle upon tyne', brighton: 'brighton', 'brighton hove': 'brighton', palma: 'palma', 'palma de mallorca': 'palma',
  hove: 'brighton', 'frankfurt am main': 'frankfurt am main', frankfurt: 'frankfurt am main', bergame: 'bergamo', 'st etienne': 'saint etienne', 'vigo pontevedra': 'vigo', 'iruna pamplona': 'pamplona', iruna: 'pamplona', donostia: 'san sebastian' };
const EXTRA = {
  villarreal: [39.94, -.10], 'vila real': [39.94, -.10], heidenheim: [48.68, 10.15], 'heidenheim an der brenz': [48.68, 10.15], 'reggio emilia': [44.70, 10.63], "reggio nell emilia": [44.70, 10.63], brentford: [51.49, -.31], bodo: [67.28, 14.40],
  cologne: [50.94, 6.96], bruges: [51.21, 3.22], 'san sebastian': [43.31, -1.98], 'donostia san sebastian': [43.31, -1.98], 'vitoria gasteiz': [42.85, -2.67], vitoria: [42.85, -2.67], falmer: [50.86, -.08], monaco: [43.73, 7.42], 'fontvieille': [43.73, 7.42],
  guingamp: [48.56, -3.15], clermont: [45.78, 3.08], decines: [45.77, 4.96], 'saint denis': [48.92, 2.36], wembley: [51.56, -.28], sassuolo: [44.54, 10.78], hoffenheim: [49.24, 8.89], freiburg: [48.02, 7.83], razgrad: [43.53, 26.52], qarabag: [40.41, 49.87] };

const cache = {};
function table(cc) {
  if (!cache[cc]) { cache[cc] = new Map(); for (const r of TOWNS[cc].split(';')) { const [k, la, lo] = r.split(','); cache[cc].set(k, [Number(la), Number(lo)]); } }
  return cache[cc];
}
// Where is this town? "Decines-Charpieu", "London, Greater London", "Milano" -> [lat, lon] or null
export function townOf(city, country) {
  const c = COUNTRY[country], full = norm(city), first = norm(String(city || '').split(/[,(/]/)[0]);
  for (const k0 of [full, first]) for (const k of [k0, ALIAS[k0]]) {
    if (!k) continue;
    if (EXTRA[k]) return EXTRA[k];
    for (const cc of c ? [c] : ['GB', 'ES', 'IT', 'DE', 'FR', ...Object.keys(TOWNS)]) { const p = TOWNS[cc] && table(cc).get(k); if (p) return p; }
  }
  return null;
}

// Is the sun down there at that time? (simple sun height, good to a few minutes)
export function isNight([lat, lon], t) {
  const d = (t / 864e5 + 2440587.5) - 2451545, r = Math.PI / 180, g = (357.529 + .98560028 * d) * r, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), h = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * r - ra;
  return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(h)) < -.02;
}

// MET symbol ("lightrainshowers_day") -> { k: sun|part|cloud|fog|rain|sleet|snow|storm, l: 1 light, 2 normal, 3 heavy }
export function kindOf(sym) {
  const s = String(sym || ''), l = /heavy/.test(s) ? 3 : /light(?!ning)/.test(s) ? 1 : 2;
  const k = /thunder/.test(s) ? 'storm' : /sleet/.test(s) ? 'sleet' : /snow/.test(s) ? 'snow' : /rain/.test(s) ? 'rain' : /fog/.test(s) ? 'fog' : /^cloudy/.test(s) ? 'cloud' : /partly/.test(s) ? 'part' : /clearsky|fair/.test(s) ? 'sun' : '';
  return k ? { k, l } : null;
}

// Weather at the match: at kickoff, or right now once it has started. null = we don't know (the app then shows no weather)
export async function weatherAt(city, country, kickoff, get = fetch) {
  const p = townOf(city, country); if (!p) return null;
  const t = Math.max(Date.now(), Date.parse(kickoff) || 0);
  const r = await get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p[0]}&lon=${p[1]}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  const ts = ((await r.json()).properties || {}).timeseries || [];
  const best = ts.reduce((a, x) => !a || Math.abs(Date.parse(x.time) - t) < Math.abs(Date.parse(a.time) - t) ? x : a, null);
  if (!best || Math.abs(Date.parse(best.time) - t) > 4 * 3600e3) return null;
  const d = best.data || {}, n = d.next_1_hours || d.next_6_hours, now = (d.instant && d.instant.details) || {}, k = kindOf(n && n.summary && n.summary.symbol_code);
  if (!k) return null;
  return { ...k, t: Math.round(now.air_temperature), w: Math.round(now.wind_speed || 0), n: isNight(p, t) ? 1 : 0, city: String(city).split(',')[0].trim().slice(0, 40) };
}

// Preview links: a different weather for each fake match, to look at them all
const FAKE = [['snow', 2, -1, 1, 'Milano'], ['rain', 2, 8, 1, 'London'], ['sun', 2, 24, 0, 'Sevilla'], ['storm', 3, 16, 1, 'Lyon'], ['fog', 2, 5, 1, 'Torino'], ['part', 2, 14, 0, 'Madrid'], ['snow', 3, -4, 0, 'München'], ['sun', 2, 11, 1, 'Marseille'], ['cloud', 2, 9, 0, 'Manchester'], ['rain', 3, 10, 0, 'Bilbao']];
export const fakeWeather = seed => { const [k, l, t, n, city] = FAKE[Math.abs(Math.floor(seed)) % FAKE.length]; return { k, l, t, w: 4, n, city }; };
