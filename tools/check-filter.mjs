// Chat filter check: node tools/check-filter.mjs   (what must be refused, what gets stars, what must stay as it is)
import { filterText, isHate, hasContact } from '../api/_filter.js';
import { guardChat } from '../api/_chatguard.js';
let bad = 0; const no = (k, t) => { bad++; console.log(k + ': ' + t + '  ->  ' + filterText(t)); };
const L = s => s.trim().split('\n').map(x => x.trim());
// Refused (hate, threats)
L(`sale noir
SALE ARABE !!
espèce de nègre
n1gger
n i g g e r
f.d.p
t'es un p.d
sale pédé
fils de pute
nique ta mère
je vais te tuer
va mourir
rentre dans ton pays
kill yourself
I know where you live
faggot
hijo de puta
negro de mierda
maricón
te voy a matar
Schwuchtel
du Hurensohn, geh sterben
Ich weiß wo du wohnst
Scheiß Ausländer
sporco negro
negro di merda
ti ammazzo
frocio
heil hitler`).forEach(t => isHate(t) || no('should be refused', t));
// Stars, but sent
L(`putain le but
quel connard
c.o.n.n.a.r.d
p u t e
t'es con
gros con
fuuuuck
sh1t
what a dickhead
you dick
joder que mierda
gilipollas
so ein Arschloch
Scheiße
che cazzo fai
vaffanculo
merde alors`).forEach(t => (filterText(t) === t || isHate(t)) && no('should get stars and be sent', t));
// Untouched
L(`je vais te battre 3-0
t'es nul mon pote, tu vas perdre
je t'ai tué sur ce but
ton joueur dort, réveille-le
concert à Scunthorpe
estoy con mi hermano
con chi giochi?
das ist dick verdient
il sale sul tetto
camiseta negro y azul
Negredo marque encore
la troisième place
Montenegro
a b c
3-0 2-1 4-3 5-2 1-0
0-0 1-0 2-0 3-0 4-0
rdv 21:00 le 26-12-2026
455 1055
Dickson passe à Cocker
GG bien joué
the pros and cons
Bamba tire
bitte pass auf
Messi e Kaká
ok.on joue
c'est bon.it was good
Va te coucher
j'ai 12 500 pièces
you got lucky
Mongolia
passe la balle !!!
ha ha ha
x D x D
j a d o r e`).forEach(t => (filterText(t) !== t || isHate(t) || hasContact(t)) && no('should stay as it is', t));
// Contacts
L(`06 12 34 56 78
0612345678
+33 6 12 34 56 78
+41 79 123 45 67
612 345 678
0151 23456789
https://x.y
www.site
insta.com/moi
discord.gg/abc
wa.me/33612
moi@gmail.com
moi (at) gmail.com
moi arobase gmail point com`).forEach(t => hasContact(t) || no('contact should be refused', t));
// Warning, then 24 h mute
const db = new Map(), redis = async c => c.map(([op, k, v, ...o]) => op === 'GET' ? db.get(k) ?? null : o.includes('NX') && db.has(k) ? null : (db.set(k, v), 'OK'));
const a = await guardChat(redis, 'p1', 'fdp'), b = await guardChat(redis, 'p1', 'salut'), c = await guardChat(redis, 'p1', 'sale noir'), d = await guardChat(redis, 'p1', 'salut'), e = await guardChat(redis, 'p2', 'salut');
if (!a.warned || b.text !== 'salut' || !c.muted || !d.muted || e.text !== 'salut') no('warning then mute', JSON.stringify([a, b, c, d, e]));
console.log(bad ? bad + ' problem(s)' : 'Chat filter: all good.'); process.exit(bad ? 1 : 0);
