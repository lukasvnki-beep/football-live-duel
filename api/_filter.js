// Insult filter for chat, names and forfeits, in the app's 5 languages (French, English, Spanish, German, Italian).
// Two levels:
// - rude words are replaced by their first letter + stars ("c*******"), and the message is sent;
// - hate (racist, homophobic...), threats and very heavy insults are found by isHate(): the chat then warns, and mutes (api/_chatguard.js).
// Friendly teasing stays allowed. It checks whole words, ignores accents and case, and sees through simple tricks:
// "f4ck", "fuuuuck", "c.o.n.n.a.r.d", "p u t e".
// Words that are normal in another of the 5 languages never count alone, only inside a phrase
// (con = "with" in Spanish and Italian, dick = "thick" in German, negro = "black" in Spanish, sale = "salt" in Italian).

const list = s => s.trim().split(/\s+/), lines = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);

// Rude words: stars only
const WORDS = list(`
fuck fucker fucking fuk fck fking motherfucker stfu shit shitty bullshit bitch bitches cunt dickhead prick cock cocksucker
asshole arsehole bastard whore slut wanker twat pussy douche douchebag
connard connasse salope salaud salopard pute putain encule enculer batard merde merdeux nique niquer
couille chier abruti abrutie debile enfoire ordure raclure trouduc grognasse pouffiasse ptn batarde conasse
puta puto putos putas mierda gilipollas cabron cabrona pendejo pendeja capullo hijoputa malparido
scheisse scheiss arschloch arsch wichser fotze schlampe hure hurensohn huso missgeburt ficken fick fickdich drecksau
cazzo stronzo stronza coglione coglioni puttana troia vaffanculo merda bastardo zoccola testadicazzo`);

// Word starts that are always rude
const STEMS = ['fuck', 'motherfuck', 'shit', 'bitch', 'cunt', 'wank', 'asshol', 'encul', 'salop', 'connar', 'conass', 'batard', 'niqu', 'enfoir', 'putain', 'pouffias', 'gilipoll', 'hurensohn', 'arschl', 'wichs', 'vaffanc', 'stronz'];

// Hate and very heavy insults: the message is not sent
const HATE = list(`
retard retarded faggot fag fags nigger nigga niggas paki pakis chink chinks spic spics kike kikes gook gooks wog wogs tranny trannies raghead towelhead coon coons
pd pede tapette tarlouze tafiole tantouze fiotte gouine negre negresse bougnoule bougnoul bicot bamboula youpin youtre chinetoque niakoue travelo attarde attardee mongol mongolien fdp ntm kys
maricon maricones marica maricas sudaca sudacas bollera hdp
schwuchtel schwuchteln kanake kanaken neger spast spasti mongo untermensch judensau
frocio froci ricchione ricchioni terrone terroni negraccio culattone`);
const HATE_STEMS = ['nigg', 'fagg', 'bougnoul', 'schwucht', 'maricon'];

// Phrases that are only rude
const PHRASES = lines(`
gros con
grosse conne
sale con
sale conne
petit con
pauvre con
vieux con
espece de con
quel con
un con
le con
t es con
tes con
es con
trop con
con de
ta mere la
suck my dick
my dick
you dick
a dick
vete a la mierda
me cago en
leck mich
verpiss dich
fick dich
halt die fresse
testa di cazzo
va a cagare`);

// Phrases that are hate, threats or very heavy insults
const HATE_PHRASES = lines(`
kill yourself
kill urself
go die
hope you die
i will kill you
i will find you
i know where you live
go back to your country
go back to africa
monkey noises
va te pendre
va mourir
va crever
creve sale
suicide toi
tue toi
je vais te tuer
je vais te buter
je vais te crever
je vais te retrouver
je sais ou tu habites
rentre dans ton pays
retourne dans ton pays
retourne en afrique
cri de singe
sale singe
sale noir
sale noire
sale arabe
sale juif
sale juive
sale blanc
sale chinois
sale gitan
sale rom
sale pedale
grosse pedale
sale gay
sale lesbienne
un p d
sale p d
gros p d
fils de pute
fille de pute
nique ta mere
nique ta race
nique ta grand mere
hijo de puta
hijos de puta
hija de puta
puto negro
negro de mierda
puto moro
moro de mierda
gitano de mierda
puto maricon
puto gay
vuelve a tu pais
vete a tu pais
te voy a matar
voy a matarte
te voy a encontrar
se donde vives
matate
ojala te mueras
tu puta madre
geh sterben
bring dich um
ich bring dich um
ich bringe dich um
ich tote dich
ich toete dich
ich finde dich
ich weiss wo du wohnst
hang dich auf
haeng dich auf
geh zuruck in dein land
scheiss auslander
scheiss neger
scheiss jude
drecks jude
scheiss turke
negro di merda
sporco negro
sporco ebreo
ebreo di merda
zingaro di merda
frocio di merda
finocchio di merda
torna al tuo paese
figlio di puttana
ti ammazzo
ti uccido
ammazzati
ucciditi
devi morire
so dove abiti
heil hitler
sieg heil
gas the jews`);

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '@': 'a', '$': 's', '5': 's', '7': 't' };
const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[0-9@$]/g, c => LEET[c] || c).replace(/[^a-z]/g, '');
const squeeze = w => w.replace(/(.)\1+/g, '$1');
const setOf = l => { const s = new Set(l); return { s, q: new Set(l.map(squeeze)) }; };
const RUDE = setOf([...WORDS, ...HATE]), HEAVY = setOf(HATE);

function hit(word, S, stems) {
  const n = norm(word);
  // A number alone ("455", "1055") is never a word
  if (n.length < 2 || !/\p{L}/u.test(word)) return false;
  const strip = f => f.replace(/(es|s|x)$/, ''), forms = [n, strip(n)], long = /(.)\1\1/.test(n);
  // Only undo stretched letters ("fuuuck") when the word really has 3 of the same letter in a row,
  // so normal words like "bitte" or "passe" are left alone.
  if (long) forms.push(squeeze(n), strip(squeeze(n)));
  return forms.some(f => S.s.has(f) || long && S.q.has(f)) || stems.some(s => n.startsWith(s) || long && squeeze(n).startsWith(squeeze(s)));
}
const rude = w => hit(w, RUDE, [...STEMS, ...HATE_STEMS]), heavy = w => hit(w, HEAVY, HATE_STEMS);

const mask = w => w[0] + '*'.repeat(Math.max(2, w.length - 1));

// Letters written one by one: "c.o.n.n.a.r.d", "p u t e", "f-d-p". Gives each run glued back together.
const SPACED = /(?<![\p{L}\p{N}])[\p{L}\p{N}@$](?:[\s.\-_*,|/]{1,3}[\p{L}\p{N}@$]){2,}(?![\p{L}\p{N}])/gu;
const glue = s => s.replace(/[\s.\-_*,|/]/g, '');
// In a run, the rude word may sit next to other single letters ("t u  f d p"): look at the end and the start too
const inRun = (run, f) => { const g = glue(run); for (let i = 0; i <= g.length - 3; i++) if (f(g.slice(i)) || i && f(g.slice(0, -i))) return true; return false; };

// The words of a text, without accents or punctuation, and where they are
const wordsOf = t => [...t.matchAll(/[\p{L}\p{N}@$]+/gu)].map(m => ({ i: m.index, w: m[0], n: norm(m[0]) })).filter(x => x.n);
function phraseHits(ws, phrases) {
  const out = [];
  for (const p of phrases) { const pw = p.split(' '); for (let i = 0; i + pw.length <= ws.length; i++) if (pw.every((x, j) => ws[i + j].n === x)) out.push([i, pw.length]); }
  return out;
}

export function filterText(text) {
  let out = String(text || '').replace(SPACED, r => inRun(r, rude) ? mask(glue(r)) : r);
  const ws = wordsOf(out), bad = new Set(ws.filter(x => rude(x.w)));
  for (const [i, n] of phraseHits(ws, [...PHRASES, ...HATE_PHRASES])) for (let j = 0; j < n; j++) bad.add(ws[i + j]);
  [...bad].sort((a, b) => b.i - a.i).forEach(x => { out = out.slice(0, x.i) + mask(x.w) + out.slice(x.i + x.w.length); });
  return out;
}
export function hasBad(text) { return filterText(text) !== String(text || ''); }

// Racist or homophobic words, threats, very heavy insults
export function isHate(text) {
  const t = String(text || ''), ws = wordsOf(t);
  return ws.some(x => heavy(x.w)) || phraseHits(ws, HATE_PHRASES).length > 0 || (t.match(SPACED) || []).some(r => inRun(r, heavy));
}

// Links, phone numbers, email addresses. Scores ("3-0 2-1 4-3") and dates are fine.
const LINK = /https?:|\bwww\.|\b[\p{L}\p{N}-]{2,}\s?\.\s?(?:com|net|org|fr|gg|io|app|tv|info|xyz|ly|shop|online|site|link|club|dev|uk|eu)\b(?!')|\b[\p{L}\p{N}-]{2,}\.(?:me|it|es|de|be|ch|co|to|ai)\//iu;
const MAIL = /[\p{L}\p{N}._+-]+\s?(?:@|\(at\)|\[at\]|\barobase\b)\s?[\p{L}\p{N}-]+\s?(?:\.|\(dot\)|\bpoint\b)\s?\p{L}{2,}/iu;
const PHONE = [/(?:\+|\b00)[\s.\-/()]*\d(?:[\s.\-/()]*\d){7,}/, /\b0\d(?:[\s.\-/]?\d{2,4}){3,}\b/, /\b0\d{2,4}[\s.\-/]?\d{5,}\b/, /\b[3679]\d{2}[\s.\-]?\d{3}[\s.\-]?\d{3,4}\b/, /\d{9,}/];
export const hasContact = text => { const t = String(text || ''); return LINK.test(t) || MAIL.test(t) || PHONE.some(p => p.test(t)); };
