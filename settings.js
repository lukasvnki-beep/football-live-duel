// Settings: language (English / French / Spanish / German / Italian), background music and sound effects.
// Everything is saved on this device (localStorage). All sounds and music are made in code
// with the Web Audio API, so there are no audio files and no licences to worry about.
// Translation works on the page itself: every English text that appears on screen is swapped
// for the chosen language, so the rest of the app can keep writing English.
(function () {
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // ================= Languages =================
  // One line per text: English | French | Spanish. German and Italian are in lang/de.js and lang/it.js (loaded only when
  // needed): a new text needs a line there too. tools/check-lang.mjs finds what is missing.
  const DICT = `
point|point|punto
points|points|puntos
Stats|Stats|Stats
Ended|Fini|Final
Match stats|Stats du match|Stats del partido
Goals|Buts|Goles
Assists|Passes décisives|Asistencias
Key pass|Passe clé|Pase clave
Key passes|Passes clés|Pases clave
Blocks|Contres|Bloqueos
Tackles and interceptions|Tacles et interceptions|Entradas e intercepciones
Fouls won|Fautes obtenues|Faltas recibidas
Mistake|Erreur|Error
Card|Carton|Tarjeta
Cards|Cartons|Tarjetas
Penalty saved|Penalty arrêté|Penalti parado
Penalties saved|Penaltys arrêtés|Penaltis parados
Goal conceded|But encaissé|Gol encajado
Last 10 minutes|10 dernières minutes|Últimos 10 minutos
Points through the match|Points au fil du match|Puntos durante el partido
Passes|Passes|Pases
Duels won|Duels gagnés|Duelos ganados
Shots on target|Tirs cadrés|Tiros a puerta
Dribbles|Dribbles|Regates
Saves|Arrêts|Paradas
Goals conceded|Buts encaissés|Goles encajados
All details|Tous les détails|Todos los detalles
Minute by minute|Minute par minute|Minuto a minuto
Goals and cards|Buts et cartons|Goles y tarjetas
Stats received at|Stats reçues à|Stats recibidas en el
Until|Jusqu'au|Hasta el
A gift for you|Un cadeau pour toi|Un regalo para ti
Gift from Live Duel|Cadeau de Live Duel|Regalo de Live Duel
Correction|Correction|Corrección
This is paused for a moment. Try again a little later.|C'est en pause pour le moment. Réessaie un peu plus tard.|Está en pausa por el momento. Inténtalo un poco más tarde.
Paused for a moment. Back soon.|En pause pour le moment. Bientôt de retour.|En pausa por el momento. Vuelve pronto.
Duel me on this match:|Affronte-moi en duel sur ce match :|Rétame en este partido:
Join here and we draft our players:|Rejoins-moi ici et on choisit nos joueurs :|Únete aquí y elegimos nuestros jugadores:
Add me on Football Live Duel and let's duel on the next match|Ajoute-moi sur Football Live Duel et affrontons-nous au prochain match|Añádeme en Football Live Duel y hagamos un duelo en el próximo partido
Plus 1 coin every 15 points (every 60 after 40 coins that day)|Et 1 pièce tous les 15 points (tous les 60 après 40 pièces dans la journée)|Y 1 moneda cada 15 puntos (cada 60 tras 40 monedas ese día)
Nothing received? Check your spam folder.|Rien reçu ? Regarde dans tes spams.|¿No ha llegado nada? Mira en tu carpeta de spam.
Pick a match to find an opponent|Choisis un match pour trouver un adversaire|Elige un partido para buscar un rival
You lead|Tu mènes|Vas ganando
Behind|Derrière|Vas perdiendo
All square|À égalité|Empatados
You won!|Tu as gagné !|¡Has ganado!
You lost|Tu as perdu|Has perdido
Guest|Invité|Invitado
Back to the shop|Retour à la boutique|Volver a la tienda
You already have a duel on this match.|Tu as déjà un duel sur ce match.|Ya tienes un duelo en este partido.
You already play the computer on this match. Give up that duel first.|Tu joues déjà contre l'ordinateur sur ce match. Abandonne d'abord ce duel.|Ya juegas contra el ordenador en este partido. Abandona antes ese duelo.
Cancel this duel|Annuler ce duel|Cancelar este duelo
Cancel this duel?|Annuler ce duel ?|¿Cancelar este duelo?
Duel cancelled|Duel annulé|Duelo cancelado
This duel was cancelled.|Ce duel a été annulé.|Este duelo se ha cancelado.
Waiting for the official lineups|En attente des compos officielles|Esperando las alineaciones oficiales
Notify me|Me prévenir|Avísame
Alert on|Alerte activée|Alerta activada
We tell you here as soon as they are out. Keep Live Duel open.|On te prévient ici dès qu'elles sortent. Garde Live Duel ouvert.|Te avisamos aquí en cuanto salgan. Deja Live Duel abierto.
You pick your 2 players as soon as they are out, usually about an hour before kickoff.|Tu choisis tes 2 joueurs dès qu'elles sortent, en général environ une heure avant le coup d'envoi.|Eliges a tus 2 jugadores en cuanto salgan, normalmente una hora antes del inicio.
⚔ Invite a friend now|⚔ Inviter un ami maintenant|⚔ Invitar a un amigo ahora
The official lineups are not out yet. They usually come about an hour before kickoff.|Les compos officielles ne sont pas encore sorties. Elles arrivent en général environ une heure avant le coup d'envoi.|Las alineaciones oficiales aún no han salido. Suelen salir una hora antes del inicio.
They usually come out about an hour before kickoff. The draft opens here by itself. You can close the app, your duel is saved.|Elles sortent en général environ une heure avant le coup d'envoi. Le choix des joueurs s'ouvre ici tout seul. Tu peux fermer l'app, ton duel est gardé.|Suelen salir una hora antes del inicio. El draft se abre aquí solo. Puedes cerrar la app, tu duelo queda guardado.
picks first.|choisit en premier.|elige primero.
You both choose your players when the official lineups are out. We tell you both.|Vous choisissez vos joueurs quand les compos officielles sortent. On vous prévient tous les deux.|Elegís a vuestros jugadores cuando salgan las alineaciones oficiales. Os avisamos a los dos.
Withdraw this invite|Retirer cette invitation|Retirar esta invitación
Withdraw this invite?|Retirer cette invitation ?|¿Retirar esta invitación?
The link stops working and you can start another duel on this match.|Le lien ne marchera plus et tu pourras lancer un autre duel sur ce match.|El enlace dejará de funcionar y podrás empezar otro duelo en este partido.
It will be deleted for both of you. No result, no points lost.|Il sera supprimé pour vous deux. Aucun résultat, aucun point perdu.|Se borrará para los dos. Sin resultado y sin perder puntos.
Invite withdrawn|Invitation retirée|Invitación retirada
cancelled the duel|a annulé le duel|ha cancelado el duelo
No points lost.|Aucun point perdu.|No pierdes puntos.
Invite someone else|Inviter quelqu'un d'autre|Invitar a otra persona
Possible until kickoff|Possible jusqu'au coup d'envoi|Posible hasta el inicio
The match has started: you can no longer cancel.|Le match a commencé : tu ne peux plus annuler.|El partido ha empezado: ya no puedes cancelar.
This invite is over: the match has started.|Cette invitation est terminée : le match a commencé.|Esta invitación ha terminado: el partido ha empezado.
This duel opens when the official lineups are out.|Ce duel ouvre quand les compos officielles sont sorties.|Este duelo se abre cuando salen las alineaciones oficiales.
You can invite a friend from 2 days before kickoff.|Tu peux inviter un ami à partir de 2 jours avant le coup d'envoi.|Puedes invitar a un amigo desde 2 días antes del inicio.
Back|Retour|Volver
Give up|Abandonner|Abandonar
Give up this duel?|Abandonner ce duel ?|¿Abandonar este duelo?
The duel against the computer stops here. It doesn't count.|Le duel contre l'ordinateur s'arrête ici. Il ne compte pas.|El duelo contra el ordenador termina aquí. No cuenta.
Your opponent wins with a bonus of 50 points. You lose the duel and ranking points.|Ton adversaire gagne avec un bonus de 50 points. Tu perds le duel et des points au classement.|Tu rival gana con un bonus de 50 puntos. Pierdes el duelo y puntos de clasificación.
Not possible in the last 10 minutes|Impossible dans les 10 dernières minutes|No es posible en los últimos 10 minutos
You can't give up in the last 10 minutes.|Tu ne peux pas abandonner dans les 10 dernières minutes.|No puedes abandonar en los últimos 10 minutos.
This duel is over.|Ce duel est terminé.|Este duelo ha terminado.
Slow down a little.|Doucement, attends quelques secondes.|Más despacio, espera unos segundos.
Too many new duels. Try again later.|Trop de nouveaux duels. Réessaie plus tard.|Demasiados duelos nuevos. Inténtalo más tarde.
The match is not over yet.|Le match n'est pas encore fini.|El partido aún no ha terminado.
The duel has already started.|Le duel a déjà commencé.|El duelo ya ha empezado.
You gave up|Tu as abandonné|Has abandonado
Bonus for you: +50 points|Bonus pour toi : +50 points|Bonus para ti: +50 puntos
wins with a bonus of 50 points|gagne avec un bonus de 50 points|gana con un bonus de 50 puntos
Turn sound on|Activer le son|Activar el sonido
Turn sound off|Couper le son|Silenciar
Points table|Barème des points|Tabla de puntos
Back to the matches|Retour aux matchs|Volver a los partidos
The duel goes on|Le duel continue|El duelo sigue
Trade possible at half-time|Échange possible à la mi-temps|Cambio posible en el descanso
Supersub between 75′ and 80′|Supersub entre 75′ et 80′|Supersub entre el 75′ y el 80′
Paused for 3 min after a card or VAR|En pause 3 min après un carton ou la VAR|En pausa 3 min tras una tarjeta o el VAR
You already used your supersub|Tu as déjà utilisé ton supersub|Ya has usado tu supersub
Trades are closed after 80′|Plus d'échange après la 80′|No hay cambios después del 80′
Shootout won|Tirs au but gagnés|Penaltis ganados
d|j|d
Claim|Récupérer|Reclamar
h|h|h
Ends in|Se termine dans|Termina en
Leaves in|Disparaît dans|Se va en
Next one in|Prochain dans|El próximo en
Worn|Porté|Puesto
Owned|Possédé|Tuyo
Weekend|Week-end|Fin de semana
Weekend boost|Boost du week-end|Bonus de fin de semana
Costume of the week|Costume de la semaine|Disfraz de la semana
Then only in packs|Ensuite, seulement dans les packs|Después, solo en sobres
My collection|Ma collection|Mi colección
First purchase: double gems|Premier achat : gemmes ×2|Primera compra: gemas ×2
Earn coins and gems|Gagner des pièces et des gemmes|Gana monedas y gemas
1 point = 1 coin|1 point = 1 pièce|1 punto = 1 moneda
1 item every day|1 objet chaque jour|1 objeto cada día
Up to +220 XP a week|Jusqu'à +220 XP par semaine|Hasta +220 XP por semana
Coins, gems and items|Pièces, gemmes et objets|Monedas, gemas y objetos
Level up|Niveau supérieur|Subir de nivel
+50 🪙 · 💎 every 5 levels|+50 🪙 · 💎 tous les 5 niveaux|+50 🪙 · 💎 cada 5 niveles
Rank promotion|Promotion de rang|Ascenso de rango
Up to +1,000 🪙 +25 💎|Jusqu'à +1 000 🪙 +25 💎|Hasta +1.000 🪙 +25 💎
Coins at 10, 25, 50, 100, 150|Des pièces à 10, 25, 50, 100, 150|Monedas a 10, 25, 50, 100, 150
+500 🪙 each|+500 🪙 chacun|+500 🪙 cada uno
Saturday's duel of the day: coins ×2|Le duel du jour du samedi : pièces ×2|El duelo del día del sábado: monedas ×2
Shop tab|onglet Boutique|pestaña Tienda
Packs, gems and looks|Packs, gemmes et looks|Sobres, gemas y looks
Lv.|Niv.|Nv.
Each level up (gems every 5 levels, an item every 10)|Chaque niveau gagné (gemmes tous les 5 niveaux, un objet tous les 10)|Cada subida de nivel (gemas cada 5 niveles, un objeto cada 10)
Level up!|Niveau supérieur !|¡Subes de nivel!
to level|avant le niveau|para el nivel
Free daily pack|Pack gratuit du jour|Sobre gratis del día
Tap the pack!|Tape sur le pack !|¡Toca el sobre!
of wins|de victoires|de victorias
Last results|Derniers résultats|Últimos resultados
Wins in a row|Victoires de suite|Victorias seguidas
Best streak|Meilleure série|Mejor racha
Points per duel|Points par duel|Puntos por duelo
Play your first online duel to start your record.|Joue ton premier duel en ligne pour lancer ton bilan.|Juega tu primer duelo online para empezar tu balance.
Come back tomorrow|Reviens demain|Vuelve mañana
Come back tomorrow for your next free pack.|Reviens demain pour ton prochain pack gratuit.|Vuelve mañana para tu próximo sobre gratis.
Welcome back|Bon retour|Bienvenido de nuevo
days away|jours d'absence|días fuera
Promotion|Promotion|Ascenso
Only {n} points to {t}|Plus que {n} points avant {t}|Solo {n} puntos para {t}
You are at the top rank|Tu es au plus haut rang|Estás en el rango más alto
You reach {t}|Tu passes {t}|Subes a {t}
Refreshing…|Actualisation…|Actualizando…
Match finished|Match terminé|Partido terminado
Result|Résultat|Resultado
Promotion gift|Cadeau de promotion|Regalo de ascenso
Promoted|Promu|Ascendido
Relegated|Rétrogradé|Descendido
Rewards|Récompenses|Recompensas
You won|Tu as gagné|Has ganado
Well played|Bien joué|Bien jugado
Draw|Match nul|Empate
next|suivant|siguiente
per duel|par duel|por duelo
Points scored|Points marqués|Puntos marcados
Tier bonus|Bonus de rang|Bonus de rango
Match of the week|Match de la semaine|Partido de la semana
Match of the week: Saturday's duel of the day|Match de la semaine : le duel du jour du samedi|Partido de la semana: el duelo del día del sábado
Gems per online duel (win 2, otherwise 1, max 6 a day)|Gemmes par duel en ligne (victoire 2, sinon 1, max 6 par jour)|Gemas por duelo online (victoria 2, si no 1, máx. 6 al día)
Mint|Menthe|Menta
Coral|Corail|Coral
Lilac|Lilas|Lila
Navy|Marine|Marino
Copper|Cuivre|Cobre
Lime|Citron vert|Lima
Sky blue|Bleu ciel|Azul cielo
Peach|Pêche|Melocotón
Sky|Ciel|Cielo
Rose|Rose|Rosa
Bench warmer|Chauffe-banc|Calientabanquillos
Early bird|Lève-tôt|Madrugador
Night owl|Oiseau de nuit|Búho nocturno
Pundit|Consultant|Comentarista
Ultra|Ultra|Ultra
Stat nerd|Fou de stats|Friki de las estadísticas
Lucky|Chanceux|Suertudo
Grinder|Bosseur|Currante
Keep-ups|Jongles|Toques
Tap the ball|Touche le ballon|Toca el balón
Level|Niveau|Nivel
Wind|Vent|Viento
Best score|Record|Récord
Next step|Prochain palier|Siguiente nivel
Perfect!|Parfait !|¡Perfecto!
No coins to double.|Pas de pièces à doubler.|No hay monedas que duplicar.
Star|Étoile|Estrella
Best combo|Meilleur combo|Mejor combo
Tap the middle for combos|Touche le centre pour enchaîner les combos|Toca el centro para hacer combos
New record!|Nouveau record !|¡Nuevo récord!
Sign in to win coins|Connecte-toi pour gagner des pièces|Inicia sesión para ganar monedas
Daily coin limit reached. Come back tomorrow.|Limite de pièces du jour atteinte. Reviens demain.|Límite diario de monedas alcanzado. Vuelve mañana.
This run could not be checked.|Cette partie n'a pas pu être vérifiée.|No se pudo comprobar esta partida.
No records yet.|Pas encore de records.|Aún no hay récords.
Add friends to compare your records.|Ajoute des amis pour comparer vos records.|Añade amigos para comparar vuestros récords.
Duel code|Code du duel|Código del duelo
Guest. Sign in to play online, open packs and dress your player, and keep your stats on every phone.|Invité. Connecte-toi pour jouer en ligne, ouvrir des packs, habiller ton joueur et garder tes stats sur tous tes téléphones.|Invitado. Inicia sesión para jugar online, abrir sobres, vestir a tu jugador y guardar tus estadísticas en todos tus teléfonos.
Choose your username|Choisis ton pseudo|Elige tu nombre de usuario
Change your username|Change ton pseudo|Cambia tu nombre de usuario
Username|Pseudo|Nombre de usuario
4 to 14 letters, numbers or _ (no spaces).|4 à 14 lettres, chiffres ou _ (sans espace).|De 4 a 14 letras, números o _ (sin espacios).
Available|Disponible|Disponible
This username is already taken. Pick another one.|Ce pseudo est déjà pris. Choisis-en un autre.|Este nombre ya está en uso. Elige otro.
This username is not allowed. Pick another one.|Ce pseudo n'est pas autorisé. Choisis-en un autre.|Este nombre no está permitido. Elige otro.
Your username needs 4 to 14 letters, numbers or _ (no spaces).|Ton pseudo doit faire 4 à 14 lettres, chiffres ou _ (sans espace).|Tu nombre debe tener de 4 a 14 letras, números o _ (sin espacios).
Username saved|Pseudo enregistré|Nombre guardado
A duel code has 6 characters.|Un code de duel fait 6 caractères.|Un código de duelo tiene 6 caracteres.
No duel with this code. Check it and try again.|Aucun duel avec ce code. Vérifie-le et réessaie.|No hay ningún duelo con este código. Revísalo e inténtalo de nuevo.
Too many tries. Try again later.|Trop d'essais. Réessaie plus tard.|Demasiados intentos. Inténtalo más tarde.
Sign in first.|Connecte-toi d'abord.|Inicia sesión primero.
Gems|Gemmes|Gemas
gems|gemmes|gemas
Best value|Meilleure offre|Mejor oferta
Show all|Tout révéler|Mostrar todo
Popular|Populaire|Popular
Thank you!|Merci !|¡Gracias!
Buy gems|Acheter des gemmes|Comprar gemas
Gems bought|Gemmes achetées|Gemas compradas
Not enough gems yet.|Pas encore assez de gemmes.|Aún no tienes suficientes gemas.
Gems never open packs and never buy points or power-ups.|Les gemmes n'ouvrent jamais de packs et n'achètent jamais de points ni de bonus.|Las gemas nunca abren sobres y nunca compran puntos ni poderes.
Packs open with coins you win by playing. They can never be bought with money or gems.|Les packs s'ouvrent avec les pièces gagnées en jouant. Jamais avec de l'argent ni des gemmes.|Los sobres se abren con monedas ganadas jugando. Nunca con dinero ni gemas.
Gems never buy points or power-ups.|Les gemmes n'achètent jamais de points ni de bonus.|Las gemas nunca compran puntos ni poderes.
Packs open with coins won by playing, or with gems (18+).|Les packs s'ouvrent avec les pièces gagnées en jouant, ou avec des gemmes (18 ans et plus).|Los sobres se abren con monedas ganadas jugando, o con gemas (mayores de 18).
Packs with gems are for players aged 18 and over. Use coins.|Les packs avec gemmes sont réservés aux 18 ans et plus. Utilise tes pièces.|Los sobres con gemas son solo para mayores de 18. Usa tus monedas.
Packs with gems are not available in your country. Use coins.|Les packs avec gemmes ne sont pas disponibles dans ton pays. Utilise tes pièces.|Los sobres con gemas no están disponibles en tu país. Usa tus monedas.
Packs with gems are coming soon.|Les packs avec gemmes arrivent bientôt.|Los sobres con gemas llegarán pronto.
Nothing from a pack can be sold, traded or turned into money.|Rien de ce qui sort d'un pack ne peut être vendu, échangé ou transformé en argent.|Nada de un sobre se puede vender, intercambiar ni convertir en dinero.
Chance of each item|Chance de chaque objet|Probabilidad de cada objeto
Each item is drawn on its own, never the same one twice in a pack.|Chaque objet est tiré séparément, jamais deux fois le même dans un pack.|Cada objeto se sortea por separado, nunca dos veces el mismo en un sobre.
One draw.|Un seul tirage.|Un solo sorteo.
Your birth year|Ton année de naissance|Tu año de nacimiento
Asked once to protect younger players. You cannot change it later.|Demandée une seule fois pour protéger les plus jeunes. Tu ne pourras plus la modifier.|Se pide una sola vez para proteger a los más jóvenes. No podrás cambiarlo después.
Confirm|Confirmer|Confirmar
Online duels|Duels en ligne|Duelos online
Tell us your birth year first.|Indique d'abord ton année de naissance.|Indica primero tu año de nacimiento.
Check your birth year.|Vérifie ton année de naissance.|Revisa tu año de nacimiento.
Under 18: monthly gem limit reached. Ask a parent, and try again next month.|Moins de 18 ans : limite mensuelle de gemmes atteinte. Demande à un parent, et réessaie le mois prochain.|Menor de 18: límite mensual de gemas alcanzado. Pregunta a un padre o madre y vuelve a intentarlo el mes que viene.
Gems are for looks only, have no money value and cannot be refunded in money, sold or traded.|Les gemmes servent uniquement au look, n'ont aucune valeur en argent et ne peuvent être ni remboursées en argent, ni vendues, ni échangées.|Las gemas son solo para el aspecto, no tienen valor en dinero y no se pueden reembolsar en dinero, vender ni intercambiar.
I ask for the gems to be delivered now and I accept that I lose my 14-day right of withdrawal once they are delivered.|Je demande la livraison immédiate des gemmes et je reconnais perdre mon droit de rétractation de 14 jours une fois qu'elles sont livrées.|Solicito la entrega inmediata de las gemas y acepto que pierdo mi derecho de desistimiento de 14 días una vez entregadas.
Coins are only won by playing, never bought.|Les pièces se gagnent uniquement en jouant, elles ne s'achètent pas.|Las monedas solo se ganan jugando, no se compran.
Season pass premium|Pass de saison premium|Pase de temporada premium
All premium rewards this season|Toutes les récompenses premium de cette saison|Todas las recompensas premium de esta temporada
Tap again to unlock the premium track for this season|Touche encore pour débloquer le premium de cette saison|Toca otra vez para desbloquear el premium de esta temporada
Premium track unlocked|Premium de la saison débloqué|Premium de la temporada desbloqueado
Unlock this season|Débloquer la saison|Desbloquear temporada
Tap again to confirm|Touche encore pour confirmer|Toca otra vez para confirmar
Bronze|Bronze|Bronce
See|Voir|Ver
Code|Code|Código
Test|Test|Prueba
Royal|Royal|Real
Prism|Prisme|Prisma
Gem|Gemme|Gema
Jewel|Joyau|Joya
Starstruck|Ébloui|Deslumbrado
Mind blown|Choqué|Alucinado
One more player|Encore un joueur|Un jugador más
Start the match|Lance le match|Empieza el partido
Lock in|Valider|Confirmar
One more|Encore un|Uno más
Power-up|Bonus|Poder
×2 points|Points ×2|Puntos ×2
Guided duel|Duel guidé|Duelo guiado
Season pass|Pass de saison|Pase de temporada
Invite friends|Inviter des amis|Invitar amigos
days left|jours restants|días restantes
Tier|Palier|Nivel
Win|Victoire|Victoria
Free|Gratuit|Gratis
Premium|Premium|Premium
Collect|Récupérer|Recoger
coins|pièces|monedas
new looks|nouveaux looks|looks nuevos
Gold frame|Cadre or|Marco dorado
Share|Partager|Compartir
Invited|Invités|Invitados
Coins won|Pièces gagnées|Monedas ganadas
For you and your friend, after their first online duel.|Pour toi et ton ami, après son premier duel en ligne.|Para ti y tu amigo, después de su primer duelo online.
Join me on Football Live Duel: we both get 500 coins after your first online duel ⚽|Rejoins-moi sur Football Live Duel : on gagne 500 pièces chacun après ton premier duel en ligne ⚽|Únete a Football Live Duel: ganamos 500 monedas cada uno tras tu primer duelo online ⚽
Lineup alert on|Alerte compos activée|Alerta de alineaciones activada
Alert me when lineups are out|Préviens-moi quand les compos sortent|Avísame cuando salgan las alineaciones
Play your first online duel: you and your friend get 500 coins|Joue ton premier duel en ligne : toi et ton ami gagnez 500 pièces|Juega tu primer duelo online: tú y tu amigo ganáis 500 monedas
Coin code|Code pièces|Código de monedas
Duel of the day|Duel du jour|Duelo del día
Leaderboard and prizes|Classement et prix|Clasificación y premios
Nobody yet. Play an online duel on this match to be first.|Personne pour l'instant. Joue un duel en ligne sur ce match pour être premier.|Nadie todavía. Juega un duelo online en este partido para ser el primero.
Your best online duel on this match counts. Prizes are given after the match.|Ton meilleur duel en ligne sur ce match compte. Les prix sont donnés après le match.|Cuenta tu mejor duelo online en este partido. Los premios se dan después del partido.
You:|Toi :|Tú:
Watch|Regarder|Ver
Watch their duel|Regarder son duel|Ver su duelo
Head to head|Face à face|Cara a cara
Record|Bilan|Balance
Won|Gagnés|Ganados
Drawn|Nuls|Empates
Lost|Perdus|Perdidos
Streak|Série|Racha
Opening the duel…|Ouverture du duel…|Abriendo el duelo…
Their duel has not started yet.|Son duel n'a pas encore commencé.|Su duelo aún no ha empezado.
👀 Watching|👀 En spectateur|👀 Viendo
Watching|Spectateur|Viendo
World|Monde|Mundo
Country|Pays|País
City|Ville|Ciudad
Your city|Ta ville|Tu ciudad
Your country|Ton pays|Tu país
Save|Enregistrer|Guardar
Change|Modifier|Cambiar
Pick your country|Choisis ton pays|Elige tu país
No ranked players here yet. Play an online duel to be first.|Pas encore de joueurs classés ici. Joue un duel en ligne pour être premier.|Aún no hay jugadores clasificados aquí. Juega un duelo online para ser el primero.
Tournaments|Tournois|Torneos
Tournament|Tournoi|Torneo
Weekend cups|Coupes du week-end|Copas del fin de semana
Create a tournament|Créer un tournoi|Crear un torneo
Your tournaments|Tes tournois|Tus torneos
Join one|En rejoindre un|Únete a uno
invites you|t'invite|te invita
Open to everyone|Ouvert à tous|Abierto a todos
Private|Privé|Privado
Live|En direct|En directo
Cancelled|Annulé|Cancelado
No open tournament right now. Create one and invite your friends.|Aucun tournoi ouvert pour l'instant. Crée-en un et invite tes amis.|No hay torneos abiertos ahora. Crea uno e invita a tus amigos.
New tournament|Nouveau tournoi|Nuevo torneo
Name|Nom|Nombre
Quarter-final|Quart de finale|Cuartos de final
Semi-final|Demi-finale|Semifinal
Final|Finale|Final
8 players, knockout. Each round starts at least 2 h 30 after the one before. Winner: 150 🪙 and a trophy. Finalist: 50 🪙.|8 joueurs, élimination directe. Chaque tour commence au moins 2 h 30 après le précédent. Vainqueur : 150 🪙 et un trophée. Finaliste : 50 🪙.|8 jugadores, eliminatoria. Cada ronda empieza al menos 2 h 30 después de la anterior. Ganador: 150 🪙 y un trofeo. Finalista: 50 🪙.
Not enough big matches left this weekend for 3 rounds. Try again next week.|Pas assez de gros matchs ce week-end pour 3 tours. Réessaie la semaine prochaine.|No quedan suficientes grandes partidos este fin de semana para 3 rondas. Inténtalo la semana que viene.
Each round needs a match that starts at least 2 h 30 after the one before.|Chaque tour doit avoir un match qui commence au moins 2 h 30 après le précédent.|Cada ronda necesita un partido que empiece al menos 2 h 30 después del anterior.
Create|Créer|Crear
Play|Jouer|Jugar
Bye|Exempt|Exento
Draw by Elo at|Tirage par Elo à|Sorteo por Elo a las
Waiting for the round before|En attente du tour précédent|Esperando la ronda anterior
wins the tournament|gagne le tournoi|gana el torneo
Not enough players joined. The tournament was cancelled.|Pas assez de joueurs. Le tournoi a été annulé.|No se unieron suficientes jugadores. El torneo se canceló.
Players|Joueurs|Jugadores
Leave|Quitter|Salir
Tap again to leave|Touche encore pour quitter|Toca otra vez para salir
Share link|Partager le lien|Compartir enlace
Join|Rejoindre|Unirse
You are in!|Tu es inscrit !|¡Estás dentro!
Link copied|Lien copié|Enlace copiado
Tournament winner|Vainqueur de tournoi|Ganador de torneo
Finalist|Finaliste|Finalista
Avatar & shop|Avatar & boutique|Avatar y tienda
Locker|Vestiaire|Vestuario
Changing room|Vestiaire|Vestuario
Outfit|Tenue|Equipación
Characters|Personnages|Personajes
Boots|Crampons|Botas
Victory|Victoire|Victoria
Winner|Vainqueur|Ganador
Tap to continue|Touche pour continuer|Toca para continuar
Yours|À toi|Tuyos
To unlock|À débloquer|Por desbloquear
Swipe for the next card|Glisse pour la carte suivante|Desliza para ver la siguiente
Costume|Costume|Disfraz
Haircut|Coiffure|Peinado
Accessory|Accessoire|Accesorio
Frame|Cadre|Marco
Badge|Badge|Insignia
Celebration|Célébration|Celebración
Object|Objet|Objeto
Emote|Emote|Emote
Swipe here to open|Glisse ici pour ouvrir|Desliza aquí para abrir
or tap the pack|ou touche le pack|o toca el sobre
Not enough coins|Pas assez de pièces|Faltan monedas
Not enough gems|Pas assez de gemmes|Faltan gemas
You need {n} more|Il te manque {n}|Te faltan {n}
1 point = 1 coin in online duels|1 point = 1 pièce en duel en ligne|1 punto = 1 moneda en duelos en línea
Each point you score in an online duel|Chaque point marqué en duel en ligne|Cada punto que marcas en un duelo en línea
Welcome|Bienvenue|Bienvenido
Pick 2 players from a real match|Choisis 2 joueurs d'un vrai match|Elige 2 jugadores de un partido real
Search|Rechercher|Buscar
Choose|Choisir|Elegir
Let's go|C'est parti|¡Vamos!
No coins to double in this duel.|Pas de pièces à doubler pour ce duel.|No hay monedas que doblar en este duelo.
Packs|Packs|Sobres
Objects|Objets|Objetos
Bronze pack|Pack bronze|Sobre de bronce
Silver pack|Pack argent|Sobre de plata
Gold pack|Pack or|Sobre de oro
item|objet|objeto
items|objets|objetos
chance per item|chances par objet|probabilidad por objeto
Common|Commun|Común
Rare|Rare|Raro
Epic|Épique|Épico
Legendary|Légendaire|Legendario
Legendary!|Légendaire !|¡Legendario!
Epic!|Épique !|¡Épico!
Tap again to open|Touche encore pour ouvrir|Toca otra vez para abrir
Collection|Collection|Colección
Duplicates give coins back|Les doublons rendent des pièces|Los repetidos devuelven monedas
Looks only. No advantage in duels.|Que du style. Aucun avantage en duel.|Solo estilo. Ninguna ventaja en los duelos.
Only in packs|Seulement dans les packs|Solo en sobres
New|Nouveau|Nuevo
Duplicate|Doublon|Repetido
Duplicates|Doublons|Repetidos
Wear|Porter|Poner
Continue|Continuer|Continuar
wins in a row|victoires d'affilée|victorias seguidas
Watch an ad|Regarder une pub|Ver un anuncio
left today|restantes aujourd'hui|restantes hoy
No video available right now. Try again later.|Pas de vidéo disponible pour le moment. Réessaie plus tard.|No hay vídeos disponibles ahora. Inténtalo más tarde.
Ad choices|Choix publicitaires|Opciones de anuncios
Test ad|Pub de test|Anuncio de prueba
The real ad will play here once the app is on the App Store.|La vraie pub passera ici quand l'app sera sur l'App Store.|El anuncio real se verá aquí cuando la app esté en la App Store.
Reward in|Récompense dans|Recompensa en
Reward ready|Récompense prête|Recompensa lista
Ad watched|Pub regardée|Anuncio visto
Pack|Pack|Sobre
Checkers|Damier|Cuadros
Retro|Rétro|Retro
Polka dots|Pois|Lunares
Sunset|Coucher de soleil|Atardecer
Ocean|Océan|Océano
Zebra|Zèbre|Cebra
Toxic|Toxique|Tóxico
Carbon|Carbone|Carbono
Tiger|Tigre|Tigre
Marble|Marbre|Mármol
Hologram|Hologramme|Holograma
Aurora|Aurore boréale|Aurora
Flat top|Brosse plate|Flat top
Quiff|Banane|Tupé
Purple|Violet|Morado
Red|Rouge|Rojo
Teal|Turquoise|Turquesa
White|Blanc|Blanco
Golden|Doré|Dorado
Cap|Casquette|Gorra
Sport visor|Lunettes sport|Gafas deportivas
Horns|Cornes|Cuernos
Halo|Auréole|Aureola
Empty hands|Mains vides|Manos vacías
Flag|Drapeau|Bandera
Scarf|Écharpe|Bufanda
Foam hand|Main en mousse|Mano de espuma
Balloon|Ballon de baudruche|Globo
Whistle|Sifflet|Silbato
Water bottle|Gourde|Botella de agua
Megaphone|Mégaphone|Megáfono
Drum|Tambour|Tambor
Camera|Caméra|Cámara
Horn|Trompette|Corneta
Pizza|Pizza|Pizza
Guitar|Guitare|Guitarra
Rubber duck|Canard en plastique|Patito de goma
Flare|Fumigène|Bengala
Golden boot|Soulier d'or|Bota de oro
Sparkler|Cierge magique|Bengala de chispas
Crystal ball|Boule de cristal|Bola de cristal
Trophy|Trophée|Trofeo
Golden ball|Ballon d'or|Balón dorado
Magic wand|Baguette magique|Varita mágica
Comet ball|Ballon comète|Balón cometa
Emerald|Émeraude|Esmeralda
Ruby|Rubis|Rubí
Shadow|Ombre|Sombra
Plasma|Plasma|Plasma
Rainbow|Arc-en-ciel|Arcoíris
Rising star|Étoile montante|Estrella emergente
Rocket|Fusée|Cohete
Ghost|Fantôme|Fantasma
Beast|Bête|Bestia
G.O.A.T.|G.O.A.T.|G.O.A.T.
Giant heart|Cœur géant|Corazón gigante
Tornado|Tornade|Tornado
Lift-off|Décollage|Despegue
Dragon|Dragon|Dragón
Dead|Mort de rire|Muerto
Alien|Alien|Alien
Prophecy|Prophétie|Profecía
Face|Visage|Cara
Kit|Maillot|Camiseta
Frames|Cadres|Marcos
Badges|Badges|Insignias
Celebrations|Célébrations|Celebraciones
Emotes|Emotes|Emotes
Coins|Pièces|Monedas
Skin|Peau|Piel
Hair|Cheveux|Pelo
Hair colour|Couleur des cheveux|Color de pelo
Ponytail|Queue de cheval|Coleta
Pigtails|Couettes|Coletas
Dreads|Dreads|Rastas
Curtains|Raie au milieu|Raya al medio
Top knot|Chignon haut|Moño alto
Slicked back|Plaqués en arrière|Engominado
Puffs|Macarons|Pompones
Mullet|Mulet|Mullet
Bowl cut|Coupe au bol|Corte de tazón
Wild|Sauvage|Salvaje
Space buns|Double chignon|Moños dobles
Emo fringe|Frange emo|Flequillo emo
Pompadour|Banane|Tupé
Punk spikes|Piques punk|Pinchos punk
Beehive|Choucroute|Colmena
Beanie|Bonnet|Gorro
Backwards cap|Casquette à l'envers|Gorra al revés
Bucket hat|Bob|Gorro de pescador
Santa hat|Bonnet de Noël|Gorro de Papá Noel
Headphones|Casque audio|Auriculares
Top hat|Haut-de-forme|Sombrero de copa
Chef hat|Toque de chef|Gorro de chef
Party hat|Chapeau de fête|Gorro de fiesta
Cat ears|Oreilles de chat|Orejas de gato
Flower crown|Couronne de fleurs|Corona de flores
Cowboy hat|Chapeau de cowboy|Sombrero vaquero
Viking helmet|Casque viking|Casco vikingo
Pirate hat|Chapeau de pirate|Sombrero pirata
Bunny ears|Oreilles de lapin|Orejas de conejo
Propeller cap|Casquette hélice|Gorra con hélice
Antennae|Antennes|Antenas
Wizard hat|Chapeau de sorcier|Sombrero de mago
Traffic cone|Cône de chantier|Cono de tráfico
Pet chicken|Poule de compagnie|Gallina mascota
Unicorn horn|Corne de licorne|Cuerno de unicornio
Round glasses|Lunettes rondes|Gafas redondas
Nerd glasses|Lunettes de geek|Gafas de empollón
Ski goggles|Masque de ski|Gafas de esquí
3D glasses|Lunettes 3D|Gafas 3D
Eye patch|Cache-œil|Parche
Hero mask|Masque de héros|Antifaz de héroe
Heart glasses|Lunettes cœur|Gafas de corazón
Star glasses|Lunettes étoile|Gafas de estrella
Monocle|Monocle|Monóculo
Pixel shades|Lunettes pixel|Gafas pixeladas
Cyber visor|Visière cyber|Visor cíber
Googly eyes|Yeux rigolos|Ojos locos
Laser eyes|Yeux laser|Ojos láser
Pearls|Perles|Perlas
Bow tie|Nœud papillon|Pajarita
Big gold chain|Grosse chaîne en or|Cadena de oro gorda
Dog tag|Plaque militaire|Placa militar
Shell necklace|Collier de coquillages|Collar de conchas
Hoop earrings|Créoles|Aros
Medal|Médaille|Medalla
Gold grills|Grillz en or|Grillz de oro
Gold watch|Montre en or|Reloj de oro
Diamond studs|Clous diamant|Pendientes de diamante
Iced chain|Chaîne glacée|Cadena helada
Dollar chain|Chaîne dollar|Cadena dólar
My kit|Mon maillot|Mi equipación
Tracksuit|Survêtement|Chándal
Holiday shirt|Chemise de vacances|Camisa de vacaciones
Pyjamas|Pyjama|Pijama
Tuxedo|Smoking|Esmoquin
Ninja|Ninja|Ninja
Santa suit|Costume de Père Noël|Traje de Papá Noel
Astronaut|Astronaute|Astronauta
Ghost sheet|Drap de fantôme|Sábana de fantasma
Dungarees|Salopette|Peto
Racing suit|Combi de pilote|Mono de piloto
Ball gown|Robe de bal|Vestido de gala
Tutu|Tutu|Tutú
Mummy|Momie|Momia
Pirate captain|Capitaine pirate|Capitán pirata
Bunny suit|Costume de lapin|Disfraz de conejo
Shark suit|Costume de requin|Disfraz de tiburón
Hot dog|Hot-dog|Perrito caliente
Superhero|Super-héros|Superhéroe
Disco suit|Costume disco|Traje disco
Knight|Chevalier|Caballero
The General|Le Général|El General
Super Warrior|Super Guerrier|Súper Guerrero
Pop Superstar|Superstar de la pop|Superestrella del pop
Dark Overlord|Seigneur Noir|Señor Oscuro
Genie|Génie|Genio
Samurai|Samouraï|Samurái
Ghost pirate|Pirate fantôme|Pirata fantasma
Viking chief|Chef viking|Jefe vikingo
Alien in a UFO|Alien en soucoupe|Alien en platillo
Neon cyborg|Cyborg néon|Cíborg neón
Cactus|Cactus|Cactus
Snowman|Bonhomme de neige|Muñeco de nieve
Lava golem|Golem de lave|Gólem de lava
Jellyfish|Méduse|Medusa
Phoenix|Phénix|Fénix
Surfboard|Planche de surf|Tabla de surf
Match ball|Ballon de match|Balón de partido
Water pistol|Pistolet à eau|Pistola de agua
Spinning pizza|Pizza qui tourne|Pizza giratoria
Slapping fish|Poisson gifleur|Pez abofeteador
Flying umbrella|Parapluie volant|Paraguas volador
Skateboard|Skateboard|Monopatín
Yo-yo|Yo-yo|Yoyó
Bubble wand|Bulles de savon|Pompero de burbujas
Ice cream|Glace|Helado
Boomerang|Boomerang|Bumerán
Lasso|Lasso|Lazo
Juggling balls|Balles de jonglage|Bolas de malabares
Magic cards|Cartes magiques|Cartas mágicas
Drone|Drone|Dron
Boombox|Radio géante|Radiocasete
Pet cloud|Petit nuage|Nubecita
Flying carpet|Tapis volant|Alfombra voladora
Baby dragon|Bébé dragon|Bebé dragón
Pocket black hole|Trou noir de poche|Agujero negro de bolsillo
Joke snake can|Boîte à serpents|Lata de serpientes
Rubber chicken|Poulet qui crie|Pollo de goma
Moonwalk|Moonwalk|Moonwalk
Dino suit|Costume de dino|Disfraz de dino
Banana|Banane|Plátano
Hearts|Cœurs|Corazones
Bubbles|Bulles|Burbujas
Stars|Étoiles|Estrellas
Laurel|Laurier|Laurel
Thunder|Tonnerre|Trueno
Cash|Billets|Billetes
No cap|Sans mentir|Sin mentir
Cooked|Cuit|Frito
Lag king|Roi du lag|Rey del lag
Glazer|Fayot|Pelota
Rizz king|Roi du charme|Rey del ligoteo
Main character|Personnage principal|Protagonista
Pizza keeper|Gardien pizza|Portero pizza
Rock the baby|Bercer le bébé|Mecer al bebé
Boxer|Boxeur|Boxeador
Call me|Appelle-moi|Llámame
Airplane|Avion|Avión
Guitar solo|Solo de guitare|Solo de guitarra
Crowd surf|Porté par la foule|Llevado por el público
Windmill|Moulinet|Molinillo
Salute|Salut militaire|Saludo militar
Whatever|Bof|Me da igual
Facepalm|Désespoir|Facepalm
Bow|Révérence|Reverencia
Kiss|Bisou|Beso
Flex|Muscles|Músculos
Scared|Peur|Miedo
Rage|Rage|Rabia
Swing it|Déhanché|Menéalo
Let him cook|Laisse-le cuisiner|Déjalo cocinar
Make it rain|Pluie de billets|Lluvia de billetes
Mic drop|Lâcher de micro|Soltar el micro
67 sign|Pancarte 67|Cartel 67
Accessories|Accessoires|Accesorios
Today's items|Objets du jour|Artículos de hoy
Exclusive|Exclusif|Exclusivo
See it on your avatar|Voir sur ton avatar|Verlo en tu avatar
Play it again|Rejouer|Repetir
Get gems|Obtenir des gemmes|Conseguir gemas
How to earn coins and gems|Comment gagner des pièces et des gemmes|Cómo ganar monedas y gemas
How to earn XP|Comment gagner de l'XP|Cómo ganar XP
How many packs|Combien de packs|Cuántos sobres
Unlock premium|Débloquer le premium|Desbloquear premium
Gets you the whole premium row this season, including the tiers you already passed.|Toute la ligne premium de cette saison, y compris les paliers déjà passés.|Toda la fila premium de esta temporada, incluidos los niveles que ya superaste.
Pass complete|Pass terminé|Pase completado
to tier|avant le palier|para el nivel
Ready to claim|À récupérer|Para recoger
By playing|En jouant|Jugando
And also|Et aussi|Y también
Nothing here yet.|Rien pour l'instant.|Nada por ahora.
rewards|récompenses|recompensas
reward|récompense|recompensa
packs|packs|sobres
pack|pack|sobre
Pass|Pass|Pase
Today's shop|Boutique du jour|Tienda del día
New items in|Nouveautés dans|Novedades en
Everything else comes from packs. Win gems by playing: duels, levels and ranks.|Tout le reste se gagne dans les packs. Gagne des gemmes en jouant : duels, niveaux et rangs.|Todo lo demás sale en sobres. Gana gemas jugando: duelos, niveles y rangos.
Gem exclusives|Exclusivités gemmes|Exclusivas de gemas
Headwear|Chapeaux|Sombreros
Glasses|Lunettes|Gafas
Jewellery|Bijoux|Joyas
Costumes|Costumes|Disfraces
Preview|Aperçu|Vista previa
Tap to preview|Touche pour essayer|Toca para probar
Tap again to buy|Touche encore pour acheter|Toca otra vez para comprar
Kits|Maillots|Equipaciones
Main colour|Couleur principale|Color principal
Second colour|Deuxième couleur|Segundo color
Number|Numéro|Número
Buy|Acheter|Comprar
History|Historique|Historial
Not enough coins yet.|Pas encore assez de pièces.|Aún no tienes suficientes monedas.
welcome coins|pièces de bienvenue|monedas de bienvenida
per online duel|par duel en ligne|por duelo en línea
for a win|pour une victoire|por una victoria
daily bonus|bonus du jour|bono diario
Daily bonus|Bonus du jour|Bono diario
Welcome gift|Cadeau de bienvenue|Regalo de bienvenida
Celebrate|Célébrer|Celebrar
Change my emotes|Changer mes emotes|Cambiar mis emotes
My emotes in duels|Mes emotes en duel|Mis emotes en duelo
My celebration|Ma célébration|Mi celebración
Plays by itself when your players score or assist.|Elle se joue toute seule quand tes joueurs marquent ou font une passe décisive.|Se reproduce sola cuando tus jugadores marcan o dan una asistencia.
5 emotes at most. Take one off first.|5 emotes maximum. Enlève-en une d’abord.|5 emotes como máximo. Quita uno primero.
Keep at least one emote.|Garde au moins une emote.|Deja al menos un emote.
Opponent|Adversaire|Rival
Shop|Boutique|Tienda
Plain|Uni|Lisa
Stripes|Rayures|Rayas
Hoops|Cerceaux|Aros
Halves|Moitiés|Mitades
Sash|Écharpe|Banda
Pinstripes|Fines rayures|Rayas finas
Chevron|Chevron|Chevrón
Fade|Dégradé|Degradado
Camo|Camouflage|Camuflaje
Neon|Néon|Neón
Lava|Lave|Lava
Ice|Glace|Hielo
Gold|Or|Oro
Galaxy|Galaxie|Galaxia
Short|Court|Corto
Buzz cut|Rasé|Rapado
Curly|Bouclés|Rizado
Bald|Chauve|Calvo
Long|Longs|Largo
Afro|Afro|Afro
Mohawk|Crête|Cresta
Bun|Chignon|Moño
Spiky|Hérissés|De punta
Braids|Tresses|Trenzas
Black|Noir|Negro
Brown|Brun|Castaño
Blonde|Blond|Rubio
Ginger|Roux|Pelirrojo
Grey|Gris|Gris
Platinum|Platine|Platino
Pink|Rose|Rosa
Blue|Bleu|Azul
Green|Vert|Verde
Nothing|Rien|Nada
Headband|Bandeau|Cinta
Earring|Boucle d’oreille|Pendiente
Shades|Lunettes de soleil|Gafas de sol
Gold chain|Chaîne en or|Cadena de oro
Crown|Couronne|Corona
No frame|Sans cadre|Sin marco
Silver|Argent|Plata
Fire|Feu|Fuego
Diamond|Diamant|Diamante
Rookie|Débutant|Novato
Playmaker|Meneur de jeu|Organizador
Clutch|Décisif|Decisivo
Tactician|Tacticien|Táctico
Maestro|Maestro|Maestro
Legend|Légende|Leyenda
Fist pump|Poing levé|Puño en alto
Shush|Chut|Silencio
Knee slide|Glissade à genoux|Rodillazo
Robot|Robot|Robot
Backflip|Salto arrière|Mortal atrás
Fireworks|Feu d’artifice|Fuegos artificiales
Lightning|Éclair|Rayo
Hi|Salut|Hola
On fire|En feu|En llamas
Cool|Cool|Guay
Ice cold|Glacial|Frío como el hielo
Shh|Chut|Shh
Boring|Ennuyeux|Aburrido
Tears|Larmes|Lágrimas
Called it|Je l’avais dit|Lo dije
Brick wall|Mur|Muro
Popcorn|Pop-corn|Palomitas
Clown|Clown|Payaso
Too easy|Trop facile|Demasiado fácil
Can't hear you|J'entends rien|No te oigo
Chicken|Poule mouillée|Gallina
Ptooey|Crachat|Escupitajo
Cry baby|Pleurnichard|Llorón
Loser|Loser|Perdedor
Splits|Grand écart|Spagat
Shake it|Ça bouge|Menéalo
King|Roi|Rey
GOAT|GOAT|GOAT
Sign in to use the shop.|Connecte-toi pour utiliser la boutique.|Inicia sesión para usar la tienda.
Come back tomorrow for your next bonus.|Reviens demain pour ton prochain bonus.|Vuelve mañana para tu próximo bono.
Get this emote in the shop first.|Achète d’abord cette emote dans la boutique.|Consigue primero este emote en la tienda.
Accept|Accepter|Aceptar
Decline|Refuser|Rechazar
Friend request|Demande d’ami|Solicitud de amistad
+ Friend|+ Ami|+ Amigo
✓ Friend|✓ Ami|✓ Amigo
Invite a friend|Inviter un ami|Invitar a un amigo
✓ Invited|✓ Invité|✓ Invitado
Invite sent|Invitation envoyée|Invitación enviada
Friend request sent|Demande d’ami envoyée|Solicitud de amistad enviada
Already friends|Déjà amis|Ya sois amigos
challenges you|te défie|te reta
Sign in to add friends.|Connecte-toi pour ajouter des amis.|Inicia sesión para añadir amigos.
You can only invite your friends.|Tu ne peux inviter que tes amis.|Solo puedes invitar a tus amigos.
Only the player who made the duel can invite.|Seul le joueur qui a créé le duel peut inviter.|Solo quien creó el duelo puede invitar.
Your friend already joined.|Ton ami a déjà rejoint.|Tu amigo ya se ha unido.
This player has too many friend requests waiting.|Ce joueur a trop de demandes d’ami en attente.|Este jugador tiene demasiadas solicitudes pendientes.
Invalid invite.|Invitation invalide.|Invitación no válida.
Invalid request.|Demande invalide.|Solicitud no válida.
Invalid duel.|Duel invalide.|Duelo no válido.
Challenge|Défier|Retar
My duels|Mes duels|Mis duelos
Duels played|Duels joués|Duelos jugados
Pick a day|Choisir un jour|Elegir un día
Menu|Menu|Menú
More|Plus|Más
Privacy|Confidentialité|Privacidad
Your duels|Tes duels|Tus duelos
Ongoing|En cours|En curso
Finished|Terminés|Terminados
Vs computer|Contre l’ordi|Contra la máquina
CPU|Ordi|Máquina
fake match, runs fast|faux match, va vite|partido ficticio, va rápido
No duel in progress. Pick a match on the Play tab.|Aucun duel en cours. Choisis un match dans l’onglet Jouer.|Ningún duelo en curso. Elige un partido en la pestaña Jugar.
VAR check|Vérification VAR|Revisión VAR
Penalty goal|But sur penalty|Gol de penalti
Paused until|En pause jusqu’à|En pausa hasta
After a card, penalty or VAR check, power-ups and trades are paused for 3 minutes, because the data arrives late.|Après un carton, un penalty ou une VAR, les bonus et les échanges sont en pause 3 minutes, car les données arrivent en retard.|Tras una tarjeta, un penalti o el VAR, los poderes y los cambios se pausan 3 minutos, porque los datos llegan con retraso.
Whole match, before power-ups and ×2 bonuses. ≤ means everything up to that minute (before you opened the duel).|Tout le match, avant bonus et ×2. ≤ veut dire tout ce qui s’est passé jusqu’à cette minute (avant que tu ouvres le duel).|Todo el partido, antes de poderes y ×2. ≤ significa todo lo ocurrido hasta ese minuto (antes de abrir el duelo).
⚽ Half time: the penalty shootout is open|⚽ Mi-temps : les tirs au but sont ouverts|⚽ Descanso: los penaltis están abiertos
↓ Pull to refresh|↓ Tire pour actualiser|↓ Desliza para actualizar
↻ Release to refresh|↻ Relâche pour actualiser|↻ Suelta para actualizar
↻ Refreshing…|↻ Actualisation…|↻ Actualizando…
Match feed|Fil du match|Directo
Came on|Entré en jeu|Entró
Accounts in this duel:|Comptes dans ce duel :|Cuentas en este duelo:
Match in progress: only players on the pitch right now can be picked.|Match en cours : seuls les joueurs sur le terrain en ce moment peuvent être choisis.|Partido en curso: solo se pueden elegir los jugadores que están en el campo ahora.
📺 Sync with my stream|📺 Caler sur mon streaming|📺 Sincronizar con mi stream
Is your TV or stream behind the app? Enter the minute your stream shows. On this phone, the feed, the score and the points then wait for your stream. Points don't change, only when you see them.|Ta télé ou ton streaming est en retard sur l’appli ? Entre la minute affichée sur ton streaming. Sur ce téléphone, le fil, le score et les points attendent alors ton streaming. Les points ne changent pas, seulement le moment où tu les vois.|¿Tu tele o tu stream va por detrás de la app? Escribe el minuto que muestra tu stream. En este móvil, el directo, el marcador y los puntos esperan a tu stream. Los puntos no cambian, solo cuándo los ves.
Live data|Données en direct|Datos en directo
Your delay|Ton retard|Tu retraso
Minute on my stream|Minute sur mon streaming|Minuto en mi stream
Sync|Caler|Sincronizar
No delay|Pas de retard|Sin retraso
Paused for a few minutes. Try again soon.|En pause quelques minutes. Réessaie bientôt.|En pausa unos minutos. Vuelve a intentarlo pronto.
📺 Waiting for your stream delay…|📺 On attend ton streaming…|📺 Esperando a tu stream…
All players|Tous les joueurs|Todos los jugadores
Points|Points|Puntos
All players of the match, ranked by live points. Tap one to see the details.|Tous les joueurs du match, classés par points en direct. Touche un joueur pour voir le détail.|Todos los jugadores del partido, ordenados por puntos en directo. Toca uno para ver el detalle.
Players show up here once the match has started.|Les joueurs apparaissent ici dès que le match a commencé.|Los jugadores aparecen aquí cuando empieza el partido.
held by|joué par|de
No actions yet|Aucune action pour l’instant|Aún no hay acciones
Total|Total|Total
Match points before power-ups and ×2 bonuses.|Points du match avant bonus et ×2.|Puntos del partido antes de poderes y ×2.
new actions since the last update|nouvelles actions depuis la dernière mise à jour|nuevas acciones desde la última actualización
each|chacune|cada una
Counted in the duel|Compté dans le duel|Cuenta en el duelo
Active power-ups are added on the player's card.|Les bonus actifs s’ajoutent sur la carte du joueur.|Los poderes activos se suman en la tarjeta del jugador.
The new player scores from|Le nouveau joueur marque des points à partir de|El nuevo jugador puntúa desde
comes in at|entre à|entra en el
Play|Jouer|Jugar
⚽ Penalty shootout|⚽ Tirs au but|⚽ Penaltis
⚽ Half-time penalty shootout|⚽ Tirs au but de la mi-temps|⚽ Penaltis del descanso
Take the penalties|Tirer les penalties|Tirar los penaltis
5 kicks against the keeper. Whoever scores more gets ×2 for 5 min at the start of the 2nd half.|5 tirs contre le gardien. Celui qui marque le plus gagne ×2 pendant 5 min au début de la 2e mi-temps.|5 tiros contra el portero. Quien marque más gana ×2 durante 5 min al inicio de la 2ª parte.
Your opponent has played. You have 2 minutes.|Ton adversaire a joué. Tu as 2 minutes.|Tu rival ya ha jugado. Tienes 2 minutos.
Your goals:|Tes buts :|Tus goles:
Waiting for your opponent…|On attend ton adversaire…|Esperando a tu rival…
Draw: no ×2 this time.|Égalité : pas de ×2 cette fois.|Empate: esta vez no hay ×2.
No shootout this time.|Pas de tirs au but cette fois.|Esta vez no hay penaltis.
wins ×2 for 5 min at the start of the 2nd half|gagne ×2 pendant 5 min au début de la 2e mi-temps|gana ×2 durante 5 min al inicio de la 2ª parte
won the penalty shootout: ×2 for 5 min|a gagné les tirs au but : ×2 pendant 5 min|ha ganado los penaltis: ×2 durante 5 min
Beat the computer to get ×2 for 5 min at the start of the 2nd half. If you don't play within 2 minutes, the computer wins.|Bats l’ordi pour gagner ×2 pendant 5 min au début de la 2e mi-temps. Si tu ne joues pas dans les 2 minutes, l’ordi gagne.|Gana a la máquina para tener ×2 durante 5 min al inicio de la 2ª parte. Si no juegas en 2 minutos, gana la máquina.
Both players, on this phone. The winner gets ×2 for 5 min at the start of the 2nd half.|Les deux joueurs, sur ce téléphone. Le gagnant a ×2 pendant 5 min au début de la 2e mi-temps.|Los dos jugadores, en este móvil. El ganador tiene ×2 durante 5 min al inicio de la 2ª parte.
⏱ Too late: the computer wins the penalty shootout|⏱ Trop tard : l’ordi gagne les tirs au but|⏱ Demasiado tarde: la máquina gana los penaltis
⚽ Penalty shootout (×2)|⚽ Tirs au but (×2)|⚽ Penaltis (×2)
Won the half-time shootout: points from 46′ to 50′ count double|Tirs au but gagnés : les points de la 46′ à la 50′ comptent double|Penaltis ganados: los puntos del 46′ al 50′ cuentan doble
⚽ Half-time penalties.|⚽ Tirs au but à la mi-temps.|⚽ Penaltis en el descanso.
At half-time, take a penalty shootout. The winner scores ×2 for 5 minutes at the start of the 2nd half. If you don't play within 2 minutes, your opponent wins.|À la mi-temps, joue les tirs au but. Le gagnant marque ×2 pendant 5 minutes au début de la 2e mi-temps. Si tu ne joues pas dans les 2 minutes, ton adversaire gagne.|En el descanso, juega los penaltis. El ganador suma ×2 durante 5 minutos al inicio de la 2ª parte. Si no juegas en 2 minutos, gana tu rival.
Penalty shootout|Tirs au but|Penaltis
You already took your penalties.|Tu as déjà tiré tes penalties.|Ya has tirado tus penaltis.
Too late: the 2 minutes are over.|Trop tard : les 2 minutes sont passées.|Demasiado tarde: los 2 minutos han pasado.
Friends|Amis|Amigos
Ranking|Classement|Ranking
Profile|Profil|Perfil
Rules|Règles|Reglas
Settings|Réglages|Ajustes
Language|Langue|Idioma
⇄ SWAP|⇄ ÉCHANGE|⇄ CAMBIO
🧊 Freeze|🧊 Gel|🧊 Congelar
⚡ Double Points|⚡ Points doublés|⚡ Puntos dobles
Power-ups|Bonus|Poderes
Flipping…|Pile ou face…|Lanzando la moneda…
vs|contre|contra
Sound|Son|Sonido
Mute everything|Tout couper|Silenciar todo
Music|Musique|Música
Sound effects|Effets sonores|Efectos de sonido
Vibration|Vibration|Vibración
Unknown player|Joueur inconnu|Jugador desconocido
No connection to the app server. Check your internet and try again.|Pas de connexion au serveur. Vérifie ta connexion internet et réessaie.|Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.
Live football data is unavailable right now. Practice matches still work.|Les données foot en direct sont indisponibles pour le moment. Les matchs d'entraînement marchent toujours.|Los datos de fútbol en directo no están disponibles ahora. Los partidos de práctica siguen funcionando.
The football data service answered with an error (|Le service de données foot a renvoyé une erreur (|El servicio de datos de fútbol respondió con un error (
World|Monde|Mundo
Postponed|Reporté|Aplazado
Cancelled|Annulé|Cancelado
Abandoned|Abandonné|Suspendido
You|Toi|Tú
Friend|Ami|Amigo
Computer|Ordinateur|Ordenador
your friend|ton ami|tu amigo
Back to matches|Retour aux matchs|Volver a los partidos
Yesterday|Hier|Ayer
Today|Aujourd'hui|Hoy
Tomorrow|Demain|Mañana
⏸ Real matches are taking a short break.|⏸ Les vrais matchs font une petite pause.|⏸ Los partidos reales están en una breve pausa.
Our live football data isn't available right now. Practice matches below still work, so you can play a duel anyway.|Nos données foot en direct ne sont pas disponibles pour le moment. Les matchs d'entraînement ci-dessous marchent toujours, tu peux donc jouer un duel quand même.|Nuestros datos de fútbol en directo no están disponibles ahora. Los partidos de práctica de abajo siguen funcionando, así que puedes jugar un duelo igualmente.
Try again|Réessayer|Reintentar
Couldn't load matches.|Impossible de charger les matchs.|No se pudieron cargar los partidos.
Duel in progress|Duel en cours|Duelo en curso
Open|Ouvrir|Abrir
Your duel|Ton duel|Tu duelo
Online duel|Duel en ligne|Duelo en línea
🧪 Preview version: these are fake matches, so no API requests are used.|🧪 Version test : ce sont de faux matchs, aucune requête API n'est utilisée.|🧪 Versión de prueba: son partidos falsos, no se usan peticiones a la API.
Practice|Entraînement|Práctica
Other|Autres|Otros
⭐ Top matches ·|⭐ Grands matchs ·|⭐ Grandes partidos ·
Day|Jour|Día
How do you want to play?|Comment veux-tu jouer ?|¿Cómo quieres jugar?
Friend online|Ami en ligne|Amigo en línea
Find an opponent|Trouver un adversaire|Buscar un rival
Play someone online who picked this match.|Joue en ligne contre quelqu'un qui a choisi ce match.|Juega en línea contra alguien que eligió este partido.
Finding an opponent|Recherche d'un adversaire|Buscando un rival
No opponent yet|Pas encore d'adversaire|Aún no hay rival
Nobody else is looking for this match right now.|Personne d'autre ne cherche ce match pour l'instant.|Nadie más busca este partido ahora mismo.
Searching…|Recherche…|Buscando…
Play the computer|Jouer contre l'ordi|Jugar contra el ordenador
Search again|Chercher encore|Buscar otra vez
Opponent found!|Adversaire trouvé !|¡Rival encontrado!
You each play on your own phone. Send them a link.|Chacun joue sur son téléphone. Envoie-lui un lien.|Cada uno juega en su móvil. Envíale un enlace.
Only for real matches.|Seulement pour les vrais matchs.|Solo para partidos reales.
Only before or during the match.|Seulement avant ou pendant le match.|Solo antes o durante el partido.
Same phone|Même téléphone|Mismo móvil
Pass the phone to pick players, then watch together.|Passez-vous le téléphone pour choisir les joueurs, puis regardez ensemble.|Pasaos el móvil para elegir jugadores y luego mirad juntos.
Play solo against the computer.|Joue seul contre l'ordinateur.|Juega solo contra el ordenador.
Your name|Ton nom|Tu nombre
Player 1|Joueur 1|Jugador 1
Player 2|Joueur 2|Jugador 2
Player 3|Joueur 3|Jugador 3
Send this link to your friends|Envoie ce lien à tes amis|Envía este enlace a tus amigos
Waiting for players|En attente des joueurs|Esperando a los jugadores
When everyone has joined, the draft order is drawn at random. Then you pick in a snake: 1-2-3-4, then 4-3-2-1.|Quand tout le monde est là, l'ordre de choix est tiré au sort. Puis on choisit en serpent : 1-2-3-4, puis 4-3-2-1.|Cuando todos se hayan unido, el orden se sortea. Luego se elige en serpiente: 1-2-3-4 y después 4-3-2-1.
You pick first!|Tu choisis en premier !|¡Eliges primero!
This game is full.|Cette partie est complète.|Esta partida está completa.
All players have already joined.|Tous les joueurs sont déjà là.|Todos los jugadores ya se han unido.
(you)|(toi)|(tú)
Player 4|Joueur 4|Jugador 4
Players|Joueurs|Jugadores
Draft order|Ordre de choix|Orden de elección
Drawing…|Tirage au sort…|Sorteo…
picks first!|choisit en premier !|¡elige primero!
Order:|Ordre :|Orden:
picks again!|rechoisit tout de suite !|¡vuelve a elegir!
Everyone has 2 players. Forfeits are only for 2-player duels.|Tout le monde a 2 joueurs. Les gages, c'est seulement pour les duels à 2.|Todos tienen 2 jugadores. Las prendas son solo para duelos de 2.
It's a tie|Égalité|Empate
Play again|Rejouer|Jugar otra vez
3 players|3 joueurs|3 jugadores
4 players|4 joueurs|4 jugadores
Create duel & invite|Créer le duel et inviter|Crear duelo e invitar
Start duel|Lancer le duel|Empezar duelo
Close|Fermer|Cerrar
Replay as a duel|Rejouer en duel|Repetir como duelo
Play live now|Jouer en direct|Jugar en directo
Play this match|Jouer ce match|Jugar este partido
No player list is available for this match yet.|Aucune liste de joueurs n'est encore disponible pour ce match.|Aún no hay lista de jugadores para este partido.
Couldn't load players.|Impossible de charger les joueurs.|No se pudieron cargar los jugadores.
Taken by|Pris par|Elegido por
Starting|Titulaire|Titular
Bench|Remplaçant|Suplente
Squad|Effectif|Plantilla
Forwards score more often, defenders pick up more cards. Stars show current form.|Les attaquants marquent plus souvent, les défenseurs prennent plus de cartons. Les étoiles montrent la forme du moment.|Los delanteros marcan más, los defensas ven más tarjetas. Las estrellas muestran la forma actual.
Official lineups are out. Starters are listed first.|Les compos officielles sont sorties. Les titulaires sont en premier.|Ya están las alineaciones oficiales. Los titulares aparecen primero.
Lineups usually appear about an hour before kickoff. Until then you see the whole squad, so a pick might not play.|Les compos sortent en général une heure avant le coup d'envoi. D'ici là tu vois tout l'effectif, donc un joueur choisi peut ne pas jouer.|Las alineaciones suelen salir una hora antes del inicio. Hasta entonces ves toda la plantilla, así que un elegido podría no jugar.
Captain|Capitaine|Capitán
scores ×1.5, good and bad|marque ×1,5, en bien comme en mal|puntúa ×1,5, para bien y para mal
🔒 Propose a forfeit for|🔒 Propose un gage pour|🔒 Propón una prenda para
if they lose|s'il perd|si pierde
has to accept it before kickoff)|doit l'accepter avant le coup d'envoi)|tiene que aceptarla antes del inicio)
(optional. They have to accept it before kickoff)|(facultatif. Il doit l'accepter avant le coup d'envoi)|(opcional. Tiene que aceptarla antes del inicio)
(optional.|(facultatif.|(opcional.
(optional,|(facultatif,|(opcional,
has to accept it)|doit l'accepter)|tiene que aceptarla)
Leave empty to play just for fun|Laisse vide pour jouer juste pour le plaisir|Déjalo vacío para jugar solo por diversión
Pick|Choisir|Elegir
Lock in picks|Valider les choix|Confirmar elección
· Draft|· Draft|· Draft
Pick 2 players|Choisis 2 joueurs|Elige 2 jugadores
Now picking|Au tour de|Ahora elige
Both|Les deux|Ambos
of 2 picked|sur 2 choisis|de 2 elegidos
Filter by team|Filtrer par équipe|Filtrar por equipo
Your friend|Ton ami|Tu amigo
EVERY POINT ×2|CHAQUE POINT ×2|CADA PUNTO ×2
Pick before kickoff.|Choisis avant le coup d'envoi.|Elige antes del inicio.
Your pick|Ton choix|Tu elección
Picked by|Choisi par|Elegido por
Draft complete|Draft terminé|Draft completo
Picking…|Choisit…|Eligiendo…
is picking…|choisit…|está eligiendo…
Your turn|À toi|Tu turno
· Same phone|· Même téléphone|· Mismo móvil
Coin toss|Pile ou face|Cara o cruz
Start the draft|Lancer le draft|Empezar el draft
won the toss!|a gagné le pile ou face !|¡ha ganado el sorteo!
picks first, then you take turns.|choisit en premier, puis chacun son tour.|elige primero y luego os turnáis.
, start picking|, commence à choisir|, empieza a elegir
, your pick|, à toi de choisir|, te toca elegir
↶ Undo last pick|↶ Annuler le dernier choix|↶ Deshacer la última elección
: forfeit for|: gage pour|: prenda para
Lock in & go to kickoff|Valider et aller au coup d'envoi|Confirmar e ir al inicio
Pick locked|Choix validé|Elección confirmada
Pass the phone to|Passe le téléphone à|Pasa el móvil a
, my turn|, à moi|, me toca
has locked in|a validé|ha confirmado
No peeking. Both lineups are revealed at kickoff.|Pas de triche. Les deux équipes sont révélées au coup d'envoi.|Sin mirar. Las dos alineaciones se revelan al inicio.
, show players|, voir les joueurs|, ver jugadores
Kickoff|Coup d'envoi|Inicio
Swapped|Échangé|Cambiado
Subbed|Remplacé|Sustituido
Captain ×1.5|Capitaine ×1,5|Capitán ×1,5
· sent off|· expulsé|· expulsado
Locked|Bloqué|Bloqueado
Active ·|Actif ·|Activo ·
′ left|′ restantes|′ restantes
Used|Utilisé|Usado
Locked in the final 10′|Bloqué dans les 10 dernières minutes|Bloqueado en los 10′ finales
Tap to use|Touche pour utiliser|Toca para usar
Wait for play|Attends que le jeu reprenne|Espera a que se juegue
Flip the points of which of their players?|Inverser les points de quel joueur adverse ?|¿Invertir los puntos de cuál de sus jugadores?
Cancel|Annuler|Cancelar
No players available.|Aucun joueur disponible.|No hay jugadores disponibles.
Take|Sortir|Saca a
out. Points already earned stay. Half-time trade: the new player scores from the start of the 2nd half. 2 trades per match: 1 at half-time, 1 supersub between 75′ and 80′. You keep seeing what|. Les points déjà gagnés restent. Échange de la mi-temps : le nouveau joueur marque à partir du début de la 2e mi-temps. 2 échanges par match : 1 à la mi-temps, 1 supersub entre la 75′ et la 80′. Tu continues de voir ce que|. Los puntos ya ganados se quedan. Cambio del descanso: el nuevo jugador puntúa desde el inicio de la 2.ª parte. 2 cambios por partido: 1 en el descanso, 1 supersub entre el 75′ y el 80′. Sigues viendo lo que
out. Points already earned stay. Supersub: the new player scores from now. 2 trades per match: 1 at half-time, 1 supersub between 75′ and 80′. You keep seeing what|. Les points déjà gagnés restent. Supersub : le nouveau joueur marque à partir de maintenant. 2 échanges par match : 1 à la mi-temps, 1 supersub entre la 75′ et la 80′. Tu continues de voir ce que|. Los puntos ya ganados se quedan. Supersub: el nuevo jugador puntúa desde ahora. 2 cambios por partido: 1 en el descanso, 1 supersub entre el 75′ y el 80′. Sigues viendo lo que
Trades: 1 at half-time, 1 supersub between 75′ and 80′.|Échanges : 1 à la mi-temps, 1 supersub entre la 75′ et la 80′.|Cambios: 1 en el descanso, 1 supersub entre el 75′ y el 80′.
Supersub|Supersub|Supersub
Trades are only at half-time or between 75′ and 80′.|Les échanges se font seulement à la mi-temps ou entre la 75′ et la 80′.|Los cambios solo se hacen en el descanso o entre el 75′ y el 80′.
You already used this trade.|Tu as déjà utilisé cet échange.|Ya usaste este cambio.
scores after.|marque ensuite.|puntúa después.
⇄ Trade a player|⇄ Échanger un joueur|⇄ Cambiar un jugador
Trade|Échanger|Cambiar
Trade used|Échange utilisé|Cambio usado
No trades left|Plus d’échange|No quedan cambios
No trades left.|Plus d’échange disponible.|No te quedan cambios.
Wait until your last trade has started.|Attends que ton dernier échange ait commencé.|Espera a que tu último cambio haya empezado.
🔗 Re-invite|🔗 Réinviter|🔗 Reinvitar
Send your opponent a link to get back into the duel|Envoie à ton adversaire un lien pour revenir dans le duel|Envía a tu rival un enlace para volver al duelo
Tap to get back into our duel:|Appuie pour revenir dans notre duel :|Toca para volver a nuestro duelo:
Link copied: send it to your opponent|Lien copié : envoie-le à ton adversaire|Enlace copiado: envíaselo a tu rival
Send this link to your opponent|Envoie ce lien à ton adversaire|Envía este enlace a tu rival
Can't get back in?|Tu n’arrives pas à revenir ?|¿No puedes volver a entrar?
Ask your opponent to tap 💬 then 🔗 Re-invite in the duel, and open the link they send you.|Demande à ton adversaire d’appuyer sur 💬 puis 🔗 Réinviter dans le duel, et ouvre le lien qu’il t’envoie.|Pide a tu rival que toque 💬 y luego 🔗 Reinvitar en el duelo, y abre el enlace que te envíe.
This link was already used or has expired. Ask your opponent for a new one.|Ce lien a déjà servi ou a expiré. Demande-en un nouveau à ton adversaire.|Este enlace ya se usó o ha caducado. Pide uno nuevo a tu rival.
You are already the other player in this duel. Open it with the account you joined with.|Tu es déjà l’autre joueur de ce duel. Ouvre-le avec le compte avec lequel tu as rejoint.|Ya eres el otro jugador de este duelo. Ábrelo con la cuenta con la que te uniste.
Your opponent has not joined yet.|Ton adversaire n’a pas encore rejoint.|Tu rival aún no se ha unido.
Traded|Échangé|Cambiado
⇄ Trade|⇄ Échange|⇄ Cambio
since|depuis|desde
since the trade|depuis l’échange|desde el cambio
Feed|Direct|Directo
Select|Choisir|Elegir
⚡ Power-ups|⚡ Bonus|⚡ Poderes
Buys the next kebab|Paie le prochain kebab|Paga el próximo kebab
Wears my team's shirt tomorrow|Porte le maillot de mon équipe demain|Lleva la camiseta de mi equipo mañana
Posts the result on their story|Poste le résultat en story|Sube el resultado a su historia
Uses a profile photo I choose for 3 days|Met la photo de profil que je choisis pendant 3 jours|Usa la foto de perfil que yo elija durante 3 días
Buys the drinks next match night|Paie les verres au prochain soir de match|Paga las bebidas la próxima noche de partido
Sings the winner's club anthem on video|Chante l'hymne du club du gagnant en vidéo|Canta el himno del club del ganador en vídeo
Double Points|Points doublés|Puntos dobles
One of your players scores ×2 for 5 min|Un de tes joueurs marque ×2 pendant 5 min|Uno de tus jugadores puntúa ×2 durante 5 min
Freeze|Gel|Congelar
Block a rival player|Bloque un joueur adverse|Bloquea a un jugador rival
Freeze which of their players?|Quel joueur adverse veux-tu geler ?|¿Qué jugador rival quieres congelar?
one of your opponent's players earns them no points (minus points still count)|un joueur de ton adversaire ne lui rapporte aucun point (les points négatifs comptent quand même)|un jugador de tu rival no le da puntos (los puntos negativos sí cuentan)
Each of you chooses 2 power-ups per match. A power-up starts 3 minutes after you tap it, and you can't tap one within 3 minutes of a card or VAR check, so nobody can use one just before a penalty. You also get 2 ⇄ Trades: one at half-time (the new player scores from the 2nd half) and one supersub between 75′ and 80′ (he scores at once). Take one of your players out and bring in anyone on the pitch. Points already earned stay. If your player is subbed off, the player coming on takes his place automatically. Timing is in match minutes.|Chacun choisit 2 bonus par match. Un bonus démarre 3 minutes après avoir appuyé, et tu ne peux pas en lancer un dans les 3 minutes après un carton ou une VAR, donc personne ne peut l’utiliser juste avant un penalty. Tu as aussi 2 ⇄ Échanges : un à la mi-temps (le nouveau joueur marque à partir de la 2e mi-temps) et un supersub entre la 75′ et la 80′ (il marque tout de suite). Sors un de tes joueurs et fais entrer n’importe qui sur le terrain. Les points déjà gagnés restent. Si ton joueur est remplacé, celui qui entre prend sa place automatiquement. Le temps est en minutes de match.|Cada uno elige 2 poderes por partido. Un poder empieza 3 minutos después de pulsarlo, y no puedes usar uno en los 3 minutos después de una tarjeta o del VAR, así nadie puede usarlo justo antes de un penalti. También tienes 2 ⇄ Cambios: uno en el descanso (el nuevo jugador puntúa desde la 2.ª parte) y un supersub entre el 75′ y el 80′ (puntúa al momento). Saca a uno de tus jugadores y mete a cualquiera que esté en el campo. Los puntos ya ganados se quedan. Si cambian a tu jugador, el que entra ocupa su lugar automáticamente. El tiempo va en minutos de partido.
Choose 2 power-ups per match. Each one starts 3 minutes after you tap it, so nobody can use one just before a penalty. Not from the 80th minute.|Choisis 2 bonus par match. Chacun démarre 3 minutes après avoir appuyé, donc personne ne peut l’utiliser juste avant un penalty. Pas à partir de la 80e minute.|Elige 2 poderes por partido. Cada uno empieza 3 minutos después de pulsarlo, así nadie puede usarlo justo antes de un penalti. No desde el minuto 80.
×2 on one player|×2 sur un joueur|×2 en un jugador
×3 on passing|×3 sur les passes|×3 en pases
×3 on defending|×3 en défense|×3 en defensa
×3 on shots and goals|×3 sur les tirs et les buts|×3 en tiros y goles
⚡ Double Points: everything your chosen player earns counts double|⚡ Points doublés : tout ce que gagne ton joueur choisi compte double|⚡ Puntos dobles: todo lo que gana tu jugador elegido cuenta doble
🎯 Metronome: ×3 on passes, key passes and assists|🎯 Métronome : ×3 sur les passes, passes clés et passes décisives|🎯 Metrónomo: ×3 en pases, pases clave y asistencias
🧱 The Wall: ×3 on tackles, interceptions, blocks, duels won and saves|🧱 Le Mur : ×3 sur les tacles, interceptions, contres, duels gagnés et arrêts|🧱 El Muro: ×3 en entradas, intercepciones, bloqueos, duelos ganados y paradas
💥 Sniper: ×3 on shots and goals|💥 Sniper : ×3 sur les tirs et les buts|💥 Francotirador: ×3 en tiros y goles
starts in|démarre dans|empieza en
Paused: card or VAR just now|En pause : carton ou VAR à l’instant|En pausa: tarjeta o VAR ahora mismo
You used your 2 power-ups|Tu as utilisé tes 2 bonus|Ya usaste tus 2 poderes
Practice match|Match d’entraînement|Partido de práctica
🎯 Metronome|🎯 Métronome|🎯 Metrónomo
🧱 The Wall|🧱 Le Mur|🧱 El Muro
💥 Sniper|💥 Sniper|💥 Francotirador
Metronome|Métronome|Metrónomo
The Wall|Le Mur|El Muro
Sniper|Sniper|Francotirador
×3 on passes, key passes and assists for 5 min|×3 sur les passes, passes clés et passes décisives pendant 5 min|×3 en pases, pases clave y asistencias durante 5 min
×3 on tackles, interceptions, blocks, duels won and saves for 5 min|×3 sur les tacles, interceptions, contres, duels gagnés et arrêts pendant 5 min|×3 en entradas, intercepciones, bloqueos, duelos ganados y paradas durante 5 min
×3 on shots and goals for 3 min|×3 sur les tirs et les buts pendant 3 min|×3 en tiros y goles durante 3 min
⚡ Double Points: One of your players scores ×2 for 5 min|⚡ Points doublés : un de tes joueurs marque ×2 pendant 5 min|⚡ Puntos dobles: uno de tus jugadores puntúa ×2 durante 5 min
🧊 Freeze: One of your opponent's players earns them no points for 3 min|🧊 Gel : un joueur de ton adversaire ne lui rapporte aucun point pendant 3 min|🧊 Congelar: un jugador de tu rival no le da puntos durante 3 min
🎯 Metronome: ×3 on passes, key passes and assists for 5 min|🎯 Métronome : ×3 sur les passes, passes clés et passes décisives pendant 5 min|🎯 Metrónomo: ×3 en pases, pases clave y asistencias durante 5 min
🧱 The Wall: ×3 on tackles, interceptions, blocks, duels won and saves for 5 min|🧱 Le Mur : ×3 sur les tacles, interceptions, contres, duels gagnés et arrêts pendant 5 min|🧱 El Muro: ×3 en entradas, intercepciones, bloqueos, duelos ganados y paradas durante 5 min
💥 Sniper: ×3 on shots and goals for 3 min|💥 Sniper : ×3 sur les tirs et les buts pendant 3 min|💥 Francotirador: ×3 en tiros y goles durante 3 min
Use it on which of your players?|Sur lequel de tes joueurs ?|¿En cuál de tus jugadores?
📋 Points table|📋 Barème des points|📋 Tabla de puntos
Attack|Attaque|Ataque
Passing|Passes|Pases
Defending|Défense|Defensa
Goalkeeper|Gardien|Portero
Mistakes|Erreurs|Errores
Block (shot or pass blocked)|Contre (tir ou passe bloqué)|Bloqueo (tiro o pase bloqueado)
Goal conceded (goalkeeper)|But encaissé (gardien)|Gol encajado (portero)
Failed dribble|Dribble raté|Regate fallido
Offside|Hors-jeu|Fuera de juego
Dribbled past by an opponent|Dribblé par un adversaire|Regateado por un rival
Penalty conceded|Penalty concédé|Penalti cometido
One of your opponent's players earns them no points for 3 min|Un joueur de ton adversaire ne lui rapporte aucun point pendant 3 min|Un jugador de tu rival no le da puntos durante 3 min
⚽ +1 ×2 from the penalties: both your players, 46′–50′|⚽ +1 ×2 grâce aux tirs au but : tes deux joueurs, de 46′ à 50′|⚽ +1 ×2 por los penaltis: tus dos jugadores, del 46′ al 50′
Half time|Mi-temps|Descanso
The 90 minutes play out in about a minute and a half. You can speed it up.|Les 90 minutes se jouent en une minute et demie environ. Tu peux accélérer.|Los 90 minutos se juegan en un minuto y medio más o menos. Puedes acelerarlo.
This match has finished, so it replays minute by minute. Passes, tackles and other stats are added at full time.|Ce match est terminé, il est donc rejoué minute par minute. Les passes, tacles et autres stats sont ajoutés à la fin.|Este partido ha terminado, así que se repite minuto a minuto. Pases, entradas y otras estadísticas se suman al final.
Scores update about once a minute while the match is live. You can close the app and come back; the duel is saved on this phone.|Les scores se mettent à jour environ une fois par minute pendant le match. Tu peux fermer l'appli et revenir ; le duel est sauvegardé sur ce téléphone.|Los puntos se actualizan más o menos cada minuto durante el partido. Puedes cerrar la app y volver; el duelo se guarda en este móvil.
✓ Accepted by|✓ Accepté par|✓ Aceptado por
Waiting for|En attente de|Esperando a
to accept or refuse…|pour accepter ou refuser…|para aceptar o rechazar…
: accept|: accepter|: aceptar
Refuse|Refuser|Rechazar
Forfeit from|Gage de|Prenda de
, if they lose:|, s'il perd :|, si pierde:
Only accepted forfeits count. Anything not accepted at kickoff is dropped.|Seuls les gages acceptés comptent. Ce qui n'est pas accepté au coup d'envoi est annulé.|Solo cuentan las prendas aceptadas. Lo no aceptado al inicio se descarta.
Kick off|Coup d'envoi|Empezar
Start replay|Lancer le replay|Empezar repetición
Follow live|Suivre en direct|Seguir en directo
Picks locked|Choix validés|Elecciones confirmadas
Lineups revealed|Équipes révélées|Alineaciones reveladas
Face to face|Face-à-face|Cara a cara
No connection. Check your internet and try again.|Pas de connexion. Vérifie ta connexion internet et réessaie.|Sin conexión. Revisa tu internet e inténtalo de nuevo.
Something went wrong.|Un problème est survenu.|Algo ha salido mal.
Creating your duel…|Création de ton duel…|Creando tu duelo…
Player|Joueur|Jugador
· Online duel|· Duel en ligne|· Duelo en línea
You won the toss!|Tu as gagné le pile ou face !|¡Has ganado el sorteo!
You pick first.|Tu choisis en premier.|Eliges primero.
won the toss.|a gagné le pile ou face.|ha ganado el sorteo.
They pick first, you pick second.|Il choisit en premier, toi en second.|Elige primero, tú en segundo lugar.
⚽ Duel me on|⚽ Affronte-moi sur|⚽ Rétame en
! Join here and we draft our players:|! Rejoins ici et on choisit nos joueurs :|! Únete aquí y elegimos nuestros jugadores:
Your picks are locked|Tes choix sont validés|Tus elecciones están confirmadas
Invite your friend|Invite ton ami|Invita a tu amigo
Send this link to your friend|Envoie ce lien à ton ami|Envía este enlace a tu amigo
💬 Send on WhatsApp|💬 Envoyer sur WhatsApp|💬 Enviar por WhatsApp
WhatsApp did not open. Tap Copy link and paste it in your chat.|WhatsApp ne s’est pas ouvert. Touche Copier le lien et colle-le dans ta discussion.|WhatsApp no se ha abierto. Pulsa Copiar enlace y pégalo en tu chat.
Other apps|Autres applis|Otras apps
Copy link|Copier le lien|Copiar enlace
When they join, a coin flip decides who picks first. Then you take turns: one player each, twice. No one can pick the same player.|Quand il arrive, un pile ou face décide qui choisit en premier. Puis chacun son tour : un joueur chacun, deux fois. Personne ne peut prendre le même joueur.|Cuando se una, una moneda decide quién elige primero. Luego os turnáis: un jugador cada uno, dos veces. Nadie puede elegir el mismo jugador.
joined and is picking players…|est arrivé et choisit ses joueurs…|se ha unido y está eligiendo jugadores…
Waiting for your friend to join…|En attente de ton ami…|Esperando a que tu amigo se una…
Invite copied. Paste it in WhatsApp|Invitation copiée. Colle-la dans WhatsApp|Invitación copiada. Pégala en WhatsApp
Link copied|Lien copié|Enlace copiado
Can't open this duel.|Impossible d'ouvrir ce duel.|No se puede abrir este duelo.
This duel is full.|Ce duel est complet.|Este duelo está completo.
Two players have already joined.|Deux joueurs ont déjà rejoint.|Ya se han unido dos jugadores.
Sign in to play online|Connecte-toi pour jouer en ligne|Inicia sesión para jugar online
Sign in to play online.|Connecte-toi pour jouer en ligne.|Inicia sesión para jugar online.
Welcome back: this is your seat|Re-bonjour : tu as retrouvé ta place|Bienvenido de nuevo: has recuperado tu sitio
Already in this duel?|Tu es déjà dans ce duel ?|¿Ya estás en este duelo?
Sign in with the same account to get your seat back.|Connecte-toi avec le même compte pour retrouver ta place.|Inicia sesión con la misma cuenta para recuperar tu sitio.
You are not a player in this duel.|Tu ne joues pas dans ce duel.|No juegas en este duelo.
Two players are already in this duel.|Deux joueurs sont déjà dans ce duel.|Ya hay dos jugadores en este duelo.
challenged you to a duel on this match.|t'a défié en duel sur ce match.|te ha retado a un duelo en este partido.
Not now|Pas maintenant|Ahora no
Accept the duel|Accepter le duel|Aceptar el duelo
Go to the app|Aller sur l'appli|Ir a la app
You've been challenged|Tu as été défié|Te han retado
Pick 2 players from a real match and beat your friend on goals, assists, tackles and more.|Choisis 2 joueurs d'un vrai match et bats ton ami sur les buts, passes décisives, tacles et plus.|Elige 2 jugadores de un partido real y gana a tu amigo con goles, asistencias, entradas y más.
Every point ×2 · power-ups locked|Chaque point ×2 · bonus bloqués|Cada punto ×2 · poderes bloqueados
Chat with your friend|Discuter avec ton ami|Chatea con tu amigo
Chat|Chat|Chat
Send|Envoyer|Enviar
Report|Signaler|Denunciar
Report this player|Signaler ce joueur|Denunciar a este jugador
Close chat|Fermer le chat|Cerrar chat
Say something…|Dis quelque chose…|Di algo…
Chat with|Discuter avec|Chatear con
Mute|Masquer|Silenciar
Talk trash, celebrate goals. Only you and|Chambre, fête les buts. Seuls toi et|Pica, celebra los goles. Solo tú y
see this.|voyez ceci.|veis esto.
Tap to confirm|Touche pour confirmer|Toca para confirmar
Paused|En pause|En pausa
1st half|1re mi-temps|1.ª parte
2nd half|2e mi-temps|2.ª parte
VAR cancel|VAR annulé|VAR anulado
2nd yellow|2e jaune|2.ª amarilla
This match was not found.|Ce match est introuvable.|No se encontró este partido.
This match is over. Pick another one.|Ce match est terminé. Choisis-en un autre.|Este partido ha terminado. Elige otro.
red card|carton rouge|tarjeta roja
yellow card|carton jaune|tarjeta amarilla
Did not play|N'a pas joué|No jugó
Replay|Replay|Repetición
Extra time|Prolongations|Prórroga
Penalties|Tirs au but|Penaltis
Full time|Fin du match|Final
Not started|Pas commencé|No empezado
Full-match stats:|Stats du match complet :|Estadísticas del partido:
, assist|, passe décisive|, asistencia
Own goal|But contre son camp|Gol en propia
Missed penalty,|Penalty raté,|Penalti fallado,
Yellow card,|Carton jaune,|Tarjeta amarilla,
Second yellow|Deuxième jaune|Segunda amarilla
is sent off|est expulsé|es expulsado
Straight red|Rouge direct|Roja directa
VAR: goal ruled out.|VAR : but refusé.|VAR: gol anulado.
's goal at|: son but à|: su gol en el
is cancelled and the points are taken back.|est annulé et les points sont retirés.|se anula y se retiran los puntos.
Substitution|Remplacement|Sustitución
Practice match|Match d'entraînement|Partido de práctica
· preview (fake match)|· test (faux match)|· prueba (partido falso)
Pause|Pause|Pausa
Speed|Vitesse|Velocidad
Simulated|Simulé|Simulado
Live data|Données en direct|Datos en directo
Match feed|Fil du match|Directo
Assist|Passe décisive|Asistencia
Goal|But|Gol
GOAL!|BUT !|¡GOL!
🔥 FINAL 10′|🔥 10 DERNIÈRES′|🔥 10′ FINALES
Penalty missed|Penalty raté|Penalti fallado
Yellow card|Carton jaune|Tarjeta amarilla
Red card|Carton rouge|Tarjeta roja
VAR: goal cancelled|VAR : but annulé|VAR: gol anulado
⇄ Swap|⇄ Échange|⇄ Cambio
🔥 Final 10 minutes: every point counts ×2, power-ups are locked|🔥 10 dernières minutes : chaque point compte ×2, les bonus sont bloqués|🔥 10 minutos finales: cada punto cuenta ×2, los poderes están bloqueados
Update failed.|La mise à jour a échoué.|Falló la actualización.
The score shown is from the last good update.|Le score affiché vient de la dernière mise à jour réussie.|La puntuación mostrada es de la última actualización correcta.
Loading the match…|Chargement du match…|Cargando el partido…
Waiting for kickoff. Your players' actions will show up here.|En attente du coup d'envoi. Les actions de tes joueurs apparaîtront ici.|Esperando el inicio. Las acciones de tus jugadores aparecerán aquí.
Goals, assists and cards will show up here as they happen.|Les buts, passes décisives et cartons apparaîtront ici en direct.|Goles, asistencias y tarjetas aparecerán aquí al momento.
came on|entré|entró
swapped in at|échangé à|cambiado en el
subbed off|remplacé|sustituido
swapped out at|sorti par échange à|sacado por cambio en el
No scoring events|Aucune action qui rapporte des points|Sin acciones con puntos
🔥 Final 10′ (×2)|🔥 10 dernières min (×2)|🔥 10′ finales (×2)
Points scored from the 80th minute count double|Les points marqués à partir de la 80e minute comptent double|Los puntos desde el minuto 80 cuentan doble
Ⓒ Captain bonus (×1.5)|Ⓒ Bonus capitaine (×1,5)|Ⓒ Bonus de capitán (×1,5)
Half of the captain's points added on top|La moitié des points du capitaine en plus|La mitad de los puntos del capitán, de extra
Used at|Utilisé à|Usado en el
It's a draw|Match nul|Es un empate
You win|Tu gagnes|Ganas
You lose|Tu perds|Pierdes
Correction after full time|Correction après la fin du match|Corrección tras el final
The score saved at full time is the official one|Le score enregistré à la fin du match est le score officiel|La puntuación guardada al final del partido es la oficial
Your opponent wins with a bonus of 50 points|Ton adversaire gagne avec un bonus de 50 points|Tu rival gana con un bonus de 50 puntos
Your opponent gave up. Bonus for you: +50 points|Ton adversaire a abandonné. Bonus pour toi : +50 points|Tu rival abandonó. Bonus para ti: +50 puntos
The point-by-point details of this duel were not kept.|Le détail des points de ce duel n'a pas été gardé.|Los detalles de puntos de este duelo no se guardaron.
🤝 Draw.|🤝 Match nul.|🤝 Empate.
Both forfeits stay locked.|Les deux gages restent verrouillés.|Las dos prendas siguen bloqueadas.
🔓 Forfeit unlocked|🔓 Gage débloqué|🔓 Prenda desbloqueada
Chosen by|Choisi par|Elegida por
must:|doit :|tiene que:
won but didn't set a forfeit.|a gagné mais n'avait pas mis de gage.|ganó pero no puso prenda.
got lucky.|a eu de la chance.|ha tenido suerte.
Full time ·|Fin du match ·|Final ·
📸 Share result card|📸 Partager la carte du résultat|📸 Compartir tarjeta del resultado
Copy result as text|Copier le résultat en texte|Copiar resultado como texto
New match|Nouveau match|Nuevo partido
Rematch|Revanche|Revancha
Draw!|Match nul !|¡Empate!
Forfeit for|Gage pour|Prenda para
Copied|Copié|Copiado
How to play|Comment jouer|Cómo se juega
Pick a real match and choose 2 players. Your friend picks theirs.|Prends un vrai match et choisis 2 joueurs. Ton ami choisit les siens.|Elige un partido real y escoge 2 jugadores. Tu amigo elige los suyos.
Follow the match live. Every pass, shot, tackle and goal scores points.|Suis le match en direct. Chaque passe, tir, tacle et but rapporte des points.|Sigue el partido en directo. Cada pase, tiro, entrada y gol da puntos.
Use power-ups and your swap at the right moment. Highest score wins.|Utilise tes bonus et ton échange au bon moment. Le meilleur score gagne.|Usa tus poderes y tu cambio en el momento justo. Gana la puntuación más alta.
🔥 Final 10′.|🔥 10 dernières minutes.|🔥 10′ finales.
From the 80th minute every point counts double, and power-ups can no longer be used. Your swap still works.|À partir de la 80e minute chaque point compte double, et les bonus ne sont plus utilisables. Ton échange marche toujours.|Desde el minuto 80 cada punto cuenta doble y ya no se pueden usar poderes. Tu cambio sigue funcionando.
How points work|Comment marchent les points|Cómo funcionan los puntos
Penalty saved (goalkeeper)|Penalty arrêté (gardien)|Penalti parado (portero)
Penalty won|Penalty obtenu|Penalti provocado
Shot on target|Tir cadré|Tiro a puerta
Goalkeeper save|Arrêt du gardien|Parada del portero
Key pass (a pass that leads to a shot)|Passe clé (une passe qui mène à un tir)|Pase clave (un pase que acaba en tiro)
Successful dribble|Dribble réussi|Regate exitoso
Tackle|Tacle|Entrada
Interception|Interception|Intercepción
Shot off target|Tir non cadré|Tiro fuera
Duel won|Duel gagné|Duelo ganado
Foul won|Faute obtenue|Falta recibida
Completed pass|Passe réussie|Pase completado
Missed pass|Passe ratée|Pase fallado
Foul committed|Faute commise|Falta cometida
Red card (second yellow: −25 in total)|Carton rouge (deuxième jaune : −25 au total)|Tarjeta roja (segunda amarilla: −25 en total)
⚡ Double Points: everything your chosen player earns counts double|⚡ Points doublés : tout ce que gagne ton joueur choisi compte double|⚡ Puntos dobles: todo lo que gana tu jugador elegido cuenta doble
🧊 Freeze: one of your opponent's players earns them no points (minus points still count)|🧊 Gel : un joueur de ton adversaire ne lui rapporte aucun point (les points négatifs comptent quand même)|🧊 Congelar: un jugador de tu rival no le da puntos (los puntos negativos sí cuentan)
⚽ Half-time penalties: the winner scores ×2 on both players|⚽ Tirs au but de la mi-temps : le gagnant marque ×2 sur ses deux joueurs|⚽ Penaltis del descanso: el ganador puntúa ×2 con sus dos jugadores
Your league|Ta ligue|Tu liga
Top players|Meilleurs joueurs|Mejores jugadores
🏆 Friends league|🏆 Ligue entre amis|🏆 Liga de amigos
Make your player card to add friends, see win streaks and climb the rankings. Only online duels count, so every win is against a real friend.|Crée ta carte de joueur pour ajouter des amis, voir les séries de victoires et grimper au classement. Seuls les duels en ligne comptent, donc chaque victoire est contre un vrai ami.|Crea tu tarjeta de jugador para añadir amigos, ver rachas y subir en el ranking. Solo cuentan los duelos en línea, así que cada victoria es contra un amigo de verdad.
Create|Créer|Crear
Already have an account? Sign in on the Profile tab|Déjà un compte ? Connecte-toi dans l'onglet Profil|¿Ya tienes cuenta? Inicia sesión en la pestaña Perfil
Your player name|Ton nom de joueur|Tu nombre de jugador
in a row|d'affilée|seguidas
Your player card|Ta carte de joueur|Tu tarjeta de jugador
Friend code|Code ami|Código de amigo
Wins|Victoires|Victorias
Streak|Série|Racha
Best|Record|Récord
Elo|Elo|Elo
Rank|Rang|Puesto
Last duel|Dernier duel|Último duelo
You:|Toi :|Tú:
No ranked players yet. Play an online duel to be first.|Personne au classement pour l'instant. Joue un duel en ligne pour être le premier.|Aún no hay nadie en el ranking. Juega un duelo en línea para ser el primero.
Add a friend or play an online duel to start your league.|Ajoute un ami ou joue un duel en ligne pour lancer ta ligue.|Añade un amigo o juega un duelo en línea para empezar tu liga.
Add|Ajouter|Añadir
Invite|Inviter|Invitar
Friends ranking|Classement des amis|Ranking de amigos
Pick a name first|Choisis d'abord un nom|Elige primero un nombre
Friend added|Ami ajouté|Amigo añadido
Add me on Football Live Duel and let's duel on the next match ⚽|Ajoute-moi sur Football Live Duel et affrontons-nous sur le prochain match ⚽|Añádeme en Football Live Duel y nos retamos en el próximo partido ⚽
Invite copied|Invitation copiée|Invitación copiada
Friend added to your league|Ami ajouté à ta ligue|Amigo añadido a tu liga
One match. Two players each.|Un match. Deux joueurs chacun.|Un partido. Dos jugadores cada uno.
Pick a real football match and choose 2 players. Your friend does the same, on their own phone.|Prends un vrai match de foot et choisis 2 joueurs. Ton ami fait pareil, sur son téléphone.|Elige un partido de fútbol real y escoge 2 jugadores. Tu amigo hace lo mismo en su móvil.
Every touch counts.|Chaque ballon compte.|Cada toque cuenta.
Passes, shots, tackles, goals and assists score live points. Cards and fouls cost you.|Passes, tirs, tacles, buts et passes décisives rapportent des points en direct. Les cartons et les fautes te coûtent.|Pases, tiros, entradas, goles y asistencias dan puntos en directo. Tarjetas y faltas te restan.
Play your power-ups.|Joue tes bonus.|Usa tus poderes.
Double your player, freeze one of theirs, or swap a player who's having a bad day.|Double ton joueur, gèle un des siens, ou échange un joueur qui passe une mauvaise journée.|Dobla a tu jugador, congela a uno de los suyos, o cambia a un jugador que tiene un mal día.
Pick your player name|Choisis ton nom de joueur|Elige tu nombre de jugador
It's how friends find you and how you show up in the rankings.|C'est comme ça que tes amis te trouvent et que tu apparais au classement.|Así te encuentran tus amigos y así apareces en el ranking.
e.g. Lukas|ex. Lukas|p. ej. Lukas
Skip|Passer|Saltar
Let's play|C'est parti|A jugar
Next|Suivant|Siguiente
Setting up…|Préparation…|Preparando…
pts · top scorer|pts · meilleur marqueur|pts · máximo anotador
Pick 2 players. Watch live. Beat your friends.|Choisis 2 joueurs. Regarde en direct. Bats tes amis.|Elige 2 jugadores. Mira en directo. Gana a tus amigos.
Making your card…|Création de ta carte…|Creando tu tarjeta…
Image saved|Image enregistrée|Imagen guardada
Could not make the image|Impossible de créer l'image|No se pudo crear la imagen
First win|Première victoire|Primera victoria
On fire|En feu|En racha
Online|En ligne|En línea
Badges|Badges|Insignias
with Google|avec Google|con Google
Delete my account|Supprimer mon compte|Borrar mi cuenta
Your birth year|Ton année de naissance|Tu año de nacimiento
Birth year|Année de naissance|Año de nacimiento
Asked once. It is never shown to other players.|Demandée une seule fois. Elle n'est jamais montrée aux autres joueurs.|Se pregunta una sola vez. Nunca se muestra a otros jugadores.
A parent or guardian agrees that I use Live Duel|Un parent ou tuteur est d'accord pour que j'utilise Live Duel|Un padre, madre o tutor está de acuerdo en que use Live Duel
Send me news and offers by email (optional, you can stop at any time)|M'envoyer les news et offres par email (facultatif, tu peux arrêter à tout moment)|Enviarme novedades y ofertas por email (opcional, puedes parar cuando quieras)
You need to be 13 or older to have an account. You can still play vs the computer and on one phone without an account.|Il faut avoir 13 ans ou plus pour avoir un compte. Tu peux quand même jouer contre l'ordinateur et à deux sur un téléphone, sans compte.|Necesitas tener 13 años o más para tener una cuenta. Puedes seguir jugando contra el ordenador y en un solo móvil sin cuenta.
Choose your birth year|Choisis ton année de naissance|Elige tu año de nacimiento
Under 15, a parent or guardian must agree. Tick the box.|En dessous de 15 ans, un parent ou tuteur doit être d'accord. Coche la case.|Con menos de 15 años, un padre, madre o tutor debe estar de acuerdo. Marca la casilla.
News and offers by email|News et offres par email|Novedades y ofertas por email
You will get news by email|Tu recevras les news par email|Recibirás las novedades por email
No more news emails|Plus d'emails de news|No más emails de novedades
News emails are for players aged 15 and over.|Les emails de news sont réservés aux 15 ans et plus.|Los emails de novedades son para mayores de 15 años.
Download my data|Télécharger mes données|Descargar mis datos
Your data was sent to|Tes données ont été envoyées à|Tus datos se han enviado a
Your data is downloaded|Tes données sont téléchargées|Tus datos se han descargado
No email on this account.|Pas d'email sur ce compte.|No hay email en esta cuenta.
Report this username|Signaler ce pseudo|Denunciar este nombre
Tap again to report|Touche encore pour signaler|Toca otra vez para denunciar
Reported. Thanks, we check every report.|Signalé. Merci, nous vérifions chaque signalement.|Denunciado. Gracias, revisamos cada denuncia.
Unknown player.|Joueur inconnu.|Jugador desconocido.
Account|Compte|Cuenta
Signed in|Connecté|Sesión iniciada
Sign out|Se déconnecter|Cerrar sesión
Not signed in|Pas connecté|Sin sesión
This duel was made before accounts, so a lost seat can't be given back. Start a new duel.|Ce duel a été créé avant les comptes, on ne peut pas rendre une place perdue. Lance un nouveau duel.|Este duelo se creó antes de las cuentas, no se puede devolver un sitio perdido. Empieza un duelo nuevo.
You're signed in as|Tu es connecté avec|Has iniciado sesión con
but this account is not in this duel. Sign in with the account you joined with.|mais ce compte ne joue pas dans ce duel. Connecte-toi avec le compte que tu as utilisé pour rejoindre.|pero esta cuenta no juega en este duelo. Inicia sesión con la cuenta con la que te uniste.
Use another account|Utiliser un autre compte|Usar otra cuenta
No connection.|Pas de connexion.|Sin conexión.
Sign in to see this|Connecte-toi pour voir ça|Inicia sesión para ver esto
Your profile|Ton profil|Tu perfil
Preview test code:|Code de test :|Código de prueba:
Sign in|Se connecter|Iniciar sesión
Use another email|Utiliser un autre e-mail|Usar otro correo
Your email|Ton e-mail|Tu correo
privacy policy|politique de confidentialité|política de privacidad
Signed in. Your stats were added to your account|Connecté. Tes stats ont été ajoutées à ton compte|Sesión iniciada. Tus estadísticas se han añadido a tu cuenta
Enter your email|Entre ton e-mail|Escribe tu correo
Enter the 6-digit code|Entre le code à 6 chiffres|Escribe el código de 6 cifras
Signed out|Déconnecté|Sesión cerrada
Your account and data are deleted|Ton compte et tes données sont supprimés|Tu cuenta y tus datos se han borrado
Saved on this phone|Sauvegardé sur ce téléphone|Guardado en este móvil
Won|Gagnés|Ganados
Drawn|Nuls|Empates
Lost|Perdus|Perdidos
No duels yet. Pick a match on the Play tab to play your first one.|Pas encore de duel. Choisis un match dans l'onglet Jouer pour jouer ton premier.|Aún no hay duelos. Elige un partido en la pestaña Jugar para jugar el primero.
Privacy policy|Politique de confidentialité|Política de privacidad
Terms of use|Conditions d’utilisation|Condiciones de uso
terms of use|conditions d’utilisation|condiciones de uso
By signing in you accept our|En te connectant tu acceptes nos|Al iniciar sesión aceptas nuestras
and our|et notre|y nuestra
Main|Principal|Principal
Use|Valider|Usar
Your welcome pack|Ton pack de bienvenue|Tu pack de bienvenida
Create my account to keep it|Créer mon compte pour le garder|Crear mi cuenta para guardarlo
Later|Plus tard|Más tarde
Your player scored: you win points!|Ton joueur a marqué : tu gagnes des points !|Tu jugador marcó: ¡ganas puntos!
You can also use power-ups|Tu peux aussi utiliser des bonus|También puedes usar poderes
Saved|Enregistré|Guardado
Get it|Obtenir|Conseguir
Take off|Retirer|Quitar
You do not own this item yet|Tu n'as pas encore cet objet|Aún no tienes este objeto
Promo code|Code promo|Código promocional
Everything is unlocked|Tout est débloqué|Todo está desbloqueado
Code sent to|Code envoyé à|Código enviado a
Get my code|Recevoir mon code|Recibir mi código
Other ways to sign in|Autres façons de se connecter|Otras formas de entrar
Continue with email|Continuer avec un e-mail|Continuar con email
6-digit code|Code à 6 chiffres|Código de 6 cifras
Email|E-mail|Email
Signed in with|Connecté avec|Conectado con
App|Application|Aplicación
Help and legal|Aide et infos légales|Ayuda e información legal
Contact us|Nous contacter|Contacto
Allow notifications|Autoriser les notifications|Permitir notificaciones
Duel invites and kick-off|Invitations et coup d'envoi|Invitaciones y saque inicial
Goals of your players|Buts de tes joueurs|Goles de tus jugadores
Final results|Résultats finaux|Resultados finales
Friend requests|Demandes d'amis|Solicitudes de amistad
Notifications are off in your phone settings. Turn them on there for Live Duel.|Les notifications sont coupées dans les réglages de ton téléphone. Active-les pour Live Duel.|Las notificaciones están desactivadas en los ajustes de tu teléfono. Actívalas para Live Duel.
Get told when your player scores?|Être prévenu quand ton joueur marque ?|¿Avisarte cuando marque tu jugador?
Yes|Oui|Sí
This code does not exist.|Ce code n'existe pas.|Este código no existe.
You already have the premium pass this season. Keep this code for next season.|Tu as déjà le pass premium de cette saison. Garde ce code pour la saison prochaine.|Ya tienes el pase premium de esta temporada. Guarda este código para la próxima.
This code has already been used.|Ce code a déjà été utilisé.|Este código ya se ha usado.
Block|Bloquer|Bloquear
Unblock|Débloquer|Desbloquear
Block this player|Bloquer ce joueur|Bloquear a este jugador
Unblock this player|Débloquer ce joueur|Desbloquear a este jugador
Unblocked|Débloqué|Desbloqueado
You blocked|Tu as bloqué|Has bloqueado a
You won't see their messages, in this duel or later ones.|Tu ne verras plus ses messages, dans ce duel ni dans les suivants.|No verás sus mensajes, ni en este duelo ni en los siguientes.
You won't see their messages.|Tu ne verras plus ses messages.|No verás sus mensajes.
Thanks. We got your report and blocked|Merci. On a reçu ton signalement et bloqué|Gracias. Hemos recibido tu denuncia y bloqueado a
Blocked players|Joueurs bloqués|Jugadores bloqueados
Delete your account?|Supprimer ton compte ?|¿Borrar tu cuenta?
This erases your account, email, friends, stats, ranking and duel history, on every phone. It can't be undone.|Cela efface ton compte, ton email, tes amis, tes stats, ton classement et ton historique de duels, sur tous tes téléphones. C'est définitif.|Esto borra tu cuenta, tu email, tus amigos, tus estadísticas, tu ranking y tu historial de duelos, en todos tus móviles. No se puede deshacer.
Delete for good|Supprimer définitivement|Borrar para siempre
Deleting…|Suppression…|Borrando…
Not affiliated with any club or player.|Sans lien avec aucun club ni joueur.|Sin relación con ningún club ni jugador.
No big match on this day. Try another day, or play a practice match below.|Aucun gros match ce jour-là. Essaie un autre jour, ou joue le match d'entraînement ci-dessous.|No hay partidos grandes este día. Prueba otro día o juega el partido de práctica abajo.
Duel not open yet|Duel pas encore ouvert|Duelo aún no abierto
OK|OK|OK
Waiting for the official starting XI.|En attente du 11 de départ officiel.|Esperando el once inicial oficial.
Official starting XI. Only players who start the match can be picked.|Le 11 de départ officiel. Seuls les titulaires peuvent être choisis.|El once inicial oficial. Solo se pueden elegir titulares.
Continue with Apple|Continuer avec Apple|Continuar con Apple
Continue with Google|Continuer avec Google|Continuar con Google
Your account|Ton compte|Tu cuenta
No connection|Pas de connexion|Sin conexión
Apple sign-in did not work. Try again.|La connexion avec Apple n'a pas marché. Réessaie.|El inicio de sesión con Apple no ha funcionado. Inténtalo de nuevo.
Google sign-in did not work. Try again.|La connexion avec Google n'a pas marché. Réessaie.|El inicio de sesión con Google no ha funcionado. Inténtalo de nuevo.
Notifications|Notifications|Notificaciones
Big games every day|Gros matchs chaque jour|Grandes partidos cada día
First win of the day|1re victoire du jour|1.ª victoria del día
Weekly missions|Missions de la semaine|Misiones de la semana
Play 3 online duels|Joue 3 duels en ligne|Juega 3 duelos online
Win 2 online duels|Gagne 2 duels en ligne|Gana 2 duelos online
Do 25 keep-ups in one run|Fais 25 jongles d'affilée|Haz 25 toques seguidos
Free pack ready|Pack gratuit prêt|Pack gratis listo
Next free pack|Prochain pack gratuit|Próximo pack gratis
Last day|Dernier jour|Último día
The Diver|Le Plongeur|El Piscinero
Mister VAR|Monsieur VAR|Señor VAR
The Furious Coach|Le Coach furieux|El Míster furioso
The Cyborg Striker|Le Buteur cyborg|El Goleador cíborg
The Sandpit King|Le Roi du bac à sable|El Rey del arenero
Grandpa Golden Ball|Papy Ballon Doré|El Abuelo Balón Dorado
Candyfloss|Barbe à papa|Algodón de azúcar
Claw machine|Machine à pince|Máquina de gancho
Juggling octopus|Pieuvre jongleuse|Pulpo malabarista
Toaster|Grille-pain|Tostadora
Disco ball|Boule à facettes|Bola de discoteca
Dancing cactus|Cactus danseur|Cactus bailarín
Mini stadium|Mini-stade|Miniestadio
Mini galaxy|Mini-galaxie|Minigalaxia
The Turf Master|Le Jardinier du stade|El Jardinero del estadio
Snow Globe|Boule à neige|Bola de nieve
Vending Machine|Distributeur|Máquina expendedora
Captain Bumble|Capitaine Bourdon|Capitán Abejorro
Wind-up Toy|Jouet mécanique|Juguete de cuerda
The Lighthouse|Le Phare|El Faro
Stadium Statue|Statue du stade|Estatua del estadio
Six-Armed Keeper|Gardien à six bras|Portero de seis brazos
Runaway Maki|Maki en fuite|Maki a la fuga
Lava lamp|Lampe à lave|Lámpara de lava
Stunt kite|Cerf-volant|Cometa acrobática
Goldfish bowl|Bocal à poisson rouge|Pecera
Cuckoo clock|Horloge à coucou|Reloj de cuco
Chameleon|Caméléon|Camaleón
Gumball machine|Machine à chewing-gums|Máquina de chicles
Pocket volcano|Volcan de poche|Volcán de bolsillo
Jar of fireflies|Bocal de lucioles|Tarro de luciérnagas
Flying toy train|Petit train volant|Trenecito volador
ACHOO!|ATCHOUM !|¡ACHÍS!
CUCKOO!|COUCOU !|¡CUCÚ!
CLICK|CLIC|CLIC
SNAP!|CLAC !|¡CLAC!
YUM!|MIAM !|¡ÑAM!
CHOO CHOO!|TCHOU TCHOU !|¡CHU CHU!
Too late: a duel can start until the 60th minute.|Trop tard : un duel peut commencer jusqu'à la 60e minute.|Demasiado tarde: un duelo puede empezar hasta el minuto 60.
This match has already started. Try again in a moment.|Ce match a déjà commencé. Réessaie dans un instant.|Este partido ya ha empezado. Inténtalo de nuevo en un momento.
Your free late start of the month is used. With the premium pass, start whenever you like.|Ton essai gratuit du mois en retard est utilisé. Avec le pass premium, tu commences quand tu veux.|Ya usaste tu entrada tardía gratis del mes. Con el pase premium, empiezas cuando quieras.
Your free late start of the month is used.|Ton essai gratuit du mois est utilisé.|Ya usaste tu prueba gratis del mes.
1 free late start a month, then with the premium pass.|1 essai gratuit par mois, ensuite avec le pass premium.|1 prueba gratis al mes, después con el pase premium.
Points start from zero for both of you. Your ranking doesn't move.|Les points partent de zéro pour vous deux. Ton classement ne bouge pas.|Los puntos empiezan de cero para los dos. Tu clasificación no cambia.
Get the premium pass|Prendre le pass premium|Conseguir el pase premium
for each of you|pour chacun de vous|para cada uno
For the winner, tonight only|Pour le gagnant, ce soir seulement|Para el ganador, solo esta noche
On which of your players?|Sur lequel de tes joueurs ?|¿En cuál de tus jugadores?
Half-time trade|Échange de la mi⁠-⁠temps|Cambio del descanso
Trade used ✓|Échange utilisé ✓|Cambio usado ✓
Supersub used ✓|Supersub utilisé ✓|Supersub usado ✓
everything counts ×2|tout compte ×2|todo cuenta ×2
Coin challenge|Défi à enjeu|Reto de monedas
Propose a coin challenge|Proposer un défi à enjeu|Proponer un reto de monedas
proposes a coin challenge|propose un défi à enjeu|propone un reto de monedas
· waiting for an answer|· en attente de réponse|· esperando respuesta
· answer|· répondre|· responder
The winner gets the coins from the game. The loser loses nothing.|Le gagnant reçoit les pièces du jeu. Le perdant ne perd rien.|El ganador recibe las monedas del juego. El perdedor no pierde nada.
Propose less|Proposer moins|Proponer menos
Coin challenge refused|Défi à enjeu refusé|Reto de monedas rechazado
Only between friends.|Seulement entre amis.|Solo entre amigos.
Too late: this is agreed in the first 10 minutes of the duel.|Trop tard : ça se décide dans les 10 premières minutes du duel.|Demasiado tarde: se acuerda en los primeros 10 minutos del duelo.
The offer has changed. Look again.|La proposition a changé. Regarde à nouveau.|La propuesta ha cambiado. Vuelve a mirar.
Who goes out?|Qui sort ?|¿Quién sale?
Your ×2 from the penalties comes first.|Ton ×2 des penaltys passe d'abord.|Primero va tu ×2 de los penaltis.
Sniper is no longer in the game. Choose another power-up.|Le Sniper n’est plus dans le jeu. Choisis un autre bonus.|El Francotirador ya no está en el juego. Elige otro poder.
This player already has a power-up.|Ce joueur a déjà un bonus.|Este jugador ya tiene un poder.
Add as a friend|Ajouter en ami|Añadir como amigo
✓ Request sent|✓ Demande envoyée|✓ Solicitud enviada
Big match|Gros match|Gran partido
Coin challenge won|Défi à enjeu gagné|Reto de monedas ganado
Tonight's object|Objet du soir|Objeto de la noche
Stadium owl|Chouette du stade|Lechuza del estadio
Floodlight|Projecteur de stade|Foco de estadio
Moon on a string|Lune au bout d'un fil|Luna con cuerda
Failed flip|Salto raté|Voltereta fallida
Pitch nap|Sieste sur la pelouse|Siesta en el césped
Photo with the crowd|Photo avec le public|Foto con el público
Done already?|Déjà fini ?|¿Ya está?
Slow clap|Applaudissements lents|Aplauso lento
So boring…|Quel ennui…|Qué aburrido…
Need a tissue?|Un mouchoir ?|¿Un pañuelo?
What a movie|Quel cinéma|Vaya película
Bench groove|Groove du banc|Ritmo de banquillo
Where's your score?|Il est où ton score ?|¿Dónde está tu puntuación?
This doesn't go with your costume.|Ça ne va pas avec ton costume.|Esto no pega con tu disfraz.
Hidden by this costume|Caché par ce costume|Oculto por este disfraz
Report a bug|Signaler un bug|Informar de un error
Help and contact|Aide et contact|Ayuda y contacto
By email, with the details already filled in|Par e-mail, avec les détails déjà remplis|Por correo, con los datos ya rellenados
Phone|Téléphone|Teléfono
App version|Version de l'app|Versión de la app
Bug in Live Duel|Bug dans Live Duel|Error en Live Duel
What happened? One sentence is enough, and a screenshot helps a lot.|Que s'est-il passé ? Une phrase suffit, et une capture d'écran aide beaucoup.|¿Qué ha pasado? Una frase basta, y una captura ayuda mucho.
Please keep these lines, they help us find the problem:|Garde ces lignes, elles nous aident à trouver le problème :|Deja estas líneas, nos ayudan a encontrar el problema:
Nothing opens? Write to liveduelfootball@gmail.com|Rien ne s'ouvre ? Écris à liveduelfootball@gmail.com|¿No se abre nada? Escribe a liveduelfootball@gmail.com
Match|Match|Partido
The Grand Maestro|Le Grand Maestro|El Gran Maestro
Date|Date|Fecha
Clear sky|Ciel dégagé|Cielo despejado
Some clouds|Quelques nuages|Algunas nubes
Cloudy|Nuageux|Nublado
Fog|Brouillard|Niebla
Rain|Pluie|Lluvia
Sleet|Neige fondue|Aguanieve
Snow|Neige|Nieve
Storm|Orage|Tormenta
Weather:|Météo :|El tiempo:
Last player stats received at|Dernières stats des joueurs reçues à la|Últimas estadísticas recibidas en el
Goals and cards come faster.|Les buts et les cartons arrivent plus vite.|Los goles y las tarjetas llegan antes.
Promo or creator code|Code promo ou créateur|Código promocional o de creador
Your code|Ton code|Tu código
Creator code|Code créateur|Código de creador
Exclusive skin, only with this code|Skin exclusif, seulement avec ce code|Skin exclusivo, solo con este código
You already had this skin|Tu avais déjà ce skin|Ya tenías este skin
Wear it|Le porter|Ponérmelo
Code already used|Code déjà utilisé|Código ya usado
You have already used this creator's code. Each code works once per player.|Tu as déjà utilisé le code de ce créateur. Chaque code marche une seule fois par joueur.|Ya has usado el código de este creador. Cada código funciona una vez por jugador.
One creator code per month|Un code créateur par mois|Un código de creador al mes
You can use another creator's code soon.|Tu pourras bientôt utiliser le code d'un autre créateur.|Pronto podrás usar el código de otro creador.
Next code in|Prochain code dans|Próximo código en
days|jours|días
day|jour|día
Use this code? You get coins and an exclusive skin. One creator code per month.|Utiliser ce code ? Tu reçois des pièces et un skin exclusif. Un seul code créateur par mois.|¿Usar este código? Recibes monedas y un skin exclusivo. Un código de creador al mes.
Use the code|Utiliser le code|Usar el código
The Streamer|Le Streameur|El Streamer
The Vlogger|Le Vlogueur|El Vlogger
The Commentator|Le Commentateur|El Comentarista
You can't write in the chat for 24 hours. Emotes still work.|Tu ne peux plus écrire dans le chat pendant 24 heures. Les emotes marchent toujours.|No puedes escribir en el chat durante 24 horas. Los emotes siguen funcionando.
Message not sent. Insults, hate and threats are not allowed. Next time: no chat for 24 hours.|Message pas envoyé. Les insultes graves, la haine et les menaces sont interdites. La prochaine fois : 24 heures sans chat.|Mensaje no enviado. Los insultos graves, el odio y las amenazas están prohibidos. La próxima vez: 24 horas sin chat.
Links, phone numbers and emails can't be sent in the chat.|Les liens, numéros de téléphone et e-mails ne peuvent pas être envoyés dans le chat.|No se pueden enviar enlaces, teléfonos ni correos en el chat.
Character|Personnage|Personaje
Male character|Personnage masculin|Personaje masculino
Female character|Personnage féminin|Personaje femenino
High ponytail|Queue de cheval haute|Coleta alta
Bob with fringe|Carré à frange|Melena con flequillo
Wavy|Ondulés|Ondulado
Bathtub Mermaid|Sirène en baignoire|Sirena en bañera
The Gorgon|La Gorgone|La Gorgona
Russian Doll|Poupée russe|Muñeca rusa
Turbo Granny|Mamie Turbo|Abuela Turbo
The Corner Witch|La Sorcière du corner|La Bruja del córner
Miss Weather|Miss Météo|Miss Tiempo
Lady Moon|Dame Lune|Dama Luna
The Chess Queen|La Reine d'échecs|La Reina del ajedrez
CHECK!|ÉCHEC !|¡JAQUE!
CHECKMATE!|ÉCHEC ET MAT !|¡JAQUE MATE!
POP!|POP !|¡POP!
The Aurora Fox|Le Renard des aurores|El Zorro de la aurora
Walking Igloo|Igloo sur pattes|Iglú con patas
Four-Faced Harlequin|L'Arlequin aux quatre visages|Arlequín de cuatro caras
The Piñata|La Piñata|La Piñata
The Spring Colossus|Le Colosse du printemps|El Coloso de la primavera
The Flower Pot|Le Pot de fleurs|La Maceta
Only this month, only in this pass|Seulement ce mois-ci, seulement dans ce pass|Solo este mes, solo en este pase
Never again after|Jamais après|Nunca más después
Yours right away|À toi tout de suite|Tuyo al instante
Pass XP|XP du pass|XP del pase
On the premium row|Sur la ligne premium|En la fila premium
Late start|Match déjà commencé|Partido ya empezado
As often as you like|Autant que tu veux|Todas las veces que quieras
to free tier|avant le palier gratuit|para el nivel gratis
`;

  // Texts with numbers or names inside: [pattern, French, Spanish]
  const PATTERNS = [
    [/^📋 Lineups are out: (.+)$/g, '📋 Compos officielles : $1', '📋 Alineaciones oficiales: $1', '📋 Aufstellungen da: $1', '📋 Formazioni ufficiali: $1'],
    [/^Used at (\d+)′ for (\d+) min$/g, 'Utilisé à $1′ pendant $2 min', 'Usado en el $1′ durante $2 min', 'Eingesetzt bei $1′ für $2 Min.', 'Usato al $1′ per $2 min'],
    ...[['Double', 'Double', 'Doble', 'Doppelt', 'Doppi'], ['Metronome', 'Métronome', 'Metrónomo', 'Metronom', 'Metronomo'], ['The Wall', 'Le Mur', 'El Muro', 'Die Mauer', 'Il Muro'], ['Sniper', 'Sniper', 'Francotirador', 'Scharfschütze', 'Cecchino'], ['Freeze', 'Gel', 'Congelar', 'Frost', 'Gelo']]
      .map(([en, fr, es, de, it]) => [new RegExp('^(\\S+) ' + en + ' on (.+)$', 'g'), '$1 ' + fr + ' sur $2', '$1 ' + es + ' en $2', '$1 ' + de + ' bei $2', '$1 ' + it + ' su $2']),
    [/^Penalty ×2 first · from (.+)$/g, 'Le ×2 des penaltys d\'abord · dès $1', 'Primero el ×2 de penaltis · desde el $1', 'Erst das Elfmeter-×2 · ab $1', 'Prima il ×2 dei rigori · dal $1'],
    [/^Already has one · from (.+)$/g, 'Déjà un bonus · dès $1', 'Ya tiene uno · desde el $1', 'Hat schon eins · ab $1', 'Ne ha già uno · dal $1'],
    [/^🪙 Coin challenge accepted: (\d+) coins for the winner$/g, '🪙 Défi accepté : $1 pièces pour le gagnant', '🪙 Reto aceptado: $1 monedas para el ganador', '🪙 Herausforderung angenommen: $1 Münzen für den Sieger', '🪙 Sfida accettata: $1 monete per il vincitore'],
    [/^gave up at (\d+)′$/g, 'a abandonné à la $1′', 'abandonó en el $1′', 'hat bei $1′ aufgegeben', 'ha abbandonato al $1′'],
    [/^Your trade starts at (\d+)′$/g, 'Ton échange démarre à la $1′', 'Tu cambio empieza en el $1′', 'Dein Tausch startet bei $1′', 'Il tuo scambio inizia al $1′'],
    [/Form (\d) of 3/g, 'Forme $1 sur 3', 'Forma $1 de 3', 'Form $1 von 3', 'Forma $1 su 3'],
    [/Goal, ([^!]+)!/g, 'But, $1 !', '¡Gol, $1!', 'Tor, $1!', 'Gol, $1!'],
    [/^Used (.+) on (.+) for (\d+) min$/g, 'A utilisé $1 sur $2 pendant $3 min', 'Usó $1 en $2 durante $3 min', 'Hat $1 bei $2 für $3 Min. eingesetzt', 'Ha usato $1 su $2 per $3 min'],
    [/ used $/g, ' a utilisé ', ' usó ', ' setzt ein: ', ' ha usato '],
    [/^ on (.+) for (\d+) min$/g, ' sur $1 pendant $2 min', ' en $1 durante $2 min', ' bei $1 für $2 Min.', ' su $1 per $2 min'],
    [/^(?!.*shots? on target)(.+) · (.+) on (.+)$/g, '$1 · $2 sur $3', '$1 · $2 en $3', '$1 · $2 bei $3', '$1 · $2 su $3'],
    [/^⭐ Top matches · (.+)$/g, '⭐ Grands matchs · $1', '⭐ Grandes partidos · $1', '⭐ Topspiele · $1', '⭐ Grandi partite · $1'],
    [/^(\d+) h (\d+)$/g, '$1 h $2', '$1 h $2', '$1 Std. $2', '$1 h $2'],
    [/^Used at (\d+)′ for (\d+) min, taken off your score$/g, 'Utilisé à $1′ pendant $2 min, retiré de ton score', 'Usado en el $1′ durante $2 min, restado de tu puntuación', 'Eingesetzt bei $1′ für $2 Min., von deinem Stand abgezogen', 'Usato al $1′ per $2 min, tolto dal tuo punteggio'],
    [/^Used at (\d+)′ for (\d+) min, taken off (.+)'s score$/g, 'Utilisé à $1′ pendant $2 min, retiré du score de $3', 'Usado en el $1′ durante $2 min, restado de la puntuación de $3', 'Eingesetzt bei $1′ für $2 Min., vom Stand von $3 abgezogen', 'Usato al $1′ per $2 min, tolto dal punteggio di $3'],
    [/^Used at (\d+)′, taken off (.+)'s score$/g, 'Utilisé à $1′, retiré du score de $2', 'Usado en el $1′, restado de la puntuación de $2', 'Eingesetzt bei $1′, vom Stand von $2 abgezogen', 'Usato al $1′, tolto dal punteggio di $2'],
    [/^FLIP (\d+)′$/g, 'INVERSÉ $1′', 'INVERTIDO $1′', 'UMGEKEHRT $1′', 'INVERTITO $1′'],
    [/^(\d)\/(\d) used$/g, '$1/$2 utilisés', '$1/$2 usados', '$1/$2 genutzt', '$1/$2 usati'],
    [/^vs (.+)$/g, 'contre $1', 'contra $1', 'gegen $1', 'contro $1'],
    [/ · \+(\d+) for you$/g, ' · +$1 pour toi', ' · +$1 para ti', ' · +$1 für dich', ' · +$1 per te'],
    [/ · \+(\d+) for (.+)$/g, ' · +$1 pour $2', ' · +$1 para $2', ' · +$1 für $2', ' · +$1 per $2'],
    [/ (\d+) of (\d+)$/g, ' $1 sur $2', ' $1 de $2', ' $1 von $2', ' $1 di $2'],
    [/(\d+)W (\d+)D (\d+)L/g, '$1V $2N $3D', '$1G $2E $3P', '$1S $2U $3N', '$1V $2N $3P'],
    [/ \(you\)$/g, ' (toi)', ' (tú)', ' (du)', ' (tu)'],
    [/^(.+) wins!?$/g, '$1 gagne', '$1 gana', '$1 gewinnt', '$1 vince'],
    [/^(.+) vs (.+)$/g, '$1 contre $2', '$1 contra $2', '$1 gegen $2', '$1 contro $2'],
    [/(\d+)′ (goal|assist|yellow|red|own goal|stats|VAR cancel|2nd yellow) /g, (l, m, w) => ({ fr: { goal: 'but', assist: 'passe déc.', yellow: 'jaune', red: 'rouge', 'own goal': 'csc', stats: 'stats', 'VAR cancel': 'VAR annulé', '2nd yellow': '2e jaune' }, es: { goal: 'gol', assist: 'asist.', yellow: 'amarilla', red: 'roja', 'own goal': 'p. propia', stats: 'stats', 'VAR cancel': 'VAR anulado', '2nd yellow': '2.ª amarilla' }, de: { goal: 'Tor', assist: 'Vorlage', yellow: 'Gelb', red: 'Rot', 'own goal': 'Eigentor', stats: 'Stats', 'VAR cancel': 'VAR: aberkannt', '2nd yellow': 'Gelb-Rot' }, it: { goal: 'gol', assist: 'assist', yellow: 'giallo', red: 'rosso', 'own goal': 'autogol', stats: 'stat.', 'VAR cancel': 'annullato VAR', '2nd yellow': '2º giallo' } })[l][w]],
    [/^Tap to use · (\d+) min$/g, 'Appuie pour utiliser · $1 min', 'Pulsa para usar · $1 min', 'Tippen zum Einsetzen · $1 Min.', 'Tocca per usare · $1 min'],
    [/^Starts in (\d+)′$/g, 'Démarre dans $1′', 'Empieza en $1′', 'Startet in $1′', 'Inizia tra $1′'],
    [/^Pick (\d) more$/g, 'Encore $1 à choisir', 'Elige $1 más', 'Noch $1 wählen', 'Scegline ancora $1'],
    [/^(\d+)\/(\d+) unlocked$/g, '$1/$2 débloqués', '$1/$2 desbloqueadas', '$1/$2 freigeschaltet', '$1/$2 sbloccati']
  ];

  // Player stat lines ("+2 completed passes, 1 tackle +4")
  const STATW = {"completed pass": ["passe réussie", "pase completado", "angekommener Pass", "passaggio riuscito"], "completed passes": ["passes réussies", "pases completados", "angekommene Pässe", "passaggi riusciti"], "missed pass": ["passe ratée", "pase fallado", "Fehlpass", "passaggio sbagliato"], "missed passes": ["passes ratées", "pases fallados", "Fehlpässe", "passaggi sbagliati"], "key pass": ["passe clé", "pase clave", "Schlüsselpass", "passaggio chiave"], "key passes": ["passes clés", "pases clave", "Schlüsselpässe", "passaggi chiave"], "shot on target": ["tir cadré", "tiro a puerta", "Schuss aufs Tor", "tiro in porta"], "shots on target": ["tirs cadrés", "tiros a puerta", "Schüsse aufs Tor", "tiri in porta"], "shot off target": ["tir non cadré", "tiro fuera", "Schuss vorbei", "tiro fuori"], "shots off target": ["tirs non cadrés", "tiros fuera", "Schüsse vorbei", "tiri fuori"], "successful dribble": ["dribble réussi", "regate exitoso", "gelungenes Dribbling", "dribbling riuscito"], "successful dribbles": ["dribbles réussis", "regates exitosos", "gelungene Dribblings", "dribbling riusciti"], "failed dribble": ["dribble raté", "regate fallido", "misslungenes Dribbling", "dribbling fallito"], "failed dribbles": ["dribbles ratés", "regates fallidos", "misslungene Dribblings", "dribbling falliti"], "tackle": ["tacle", "entrada", "Tackling", "contrasto"], "tackles": ["tacles", "entradas", "Tacklings", "contrasti"], "interception": ["interception", "intercepción", "abgefangener Ball", "intercetto"], "interceptions": ["interceptions", "intercepciones", "abgefangene Bälle", "intercetti"], "block": ["contre", "bloqueo", "Block", "blocco"], "blocks": ["contres", "bloqueos", "Blocks", "blocchi"], "duel won": ["duel gagné", "duelo ganado", "gewonnener Zweikampf", "duello vinto"], "duels won": ["duels gagnés", "duelos ganados", "gewonnene Zweikämpfe", "duelli vinti"], "time dribbled past": ["fois dribblé", "vez regateado", "Mal ausgedribbelt", "volta saltato"], "times dribbled past": ["fois dribblé", "veces regateado", "Mal ausgedribbelt", "volte saltato"], "foul won": ["faute obtenue", "falta recibida", "herausgeholtes Foul", "fallo subito"], "fouls won": ["fautes obtenues", "faltas recibidas", "herausgeholte Fouls", "falli subiti"], "foul committed": ["faute commise", "falta cometida", "begangenes Foul", "fallo commesso"], "fouls committed": ["fautes commises", "faltas cometidas", "begangene Fouls", "falli commessi"], "offside": ["hors-jeu", "fuera de juego", "Abseits", "fuorigioco"], "offsides": ["hors-jeu", "fueras de juego", "Mal Abseits", "fuorigioco"], "save": ["arrêt", "parada", "Parade", "parata"], "saves": ["arrêts", "paradas", "Paraden", "parate"], "goal conceded (keeper)": ["but encaissé (gardien)", "gol encajado (portero)", "Gegentor (Torwart)", "gol subito (portiere)"], "goals conceded (keeper)": ["buts encaissés (gardien)", "goles encajados (portero)", "Gegentore (Torwart)", "gol subiti (portiere)"], "penalty won": ["penalty obtenu", "penalti provocado", "herausgeholter Elfmeter", "rigore ottenuto"], "penalties won": ["penaltys obtenus", "penaltis provocados", "herausgeholte Elfmeter", "rigori ottenuti"], "penalty conceded": ["penalty concédé", "penalti cometido", "verursachter Elfmeter", "rigore causato"], "penalties conceded": ["penaltys concédés", "penaltis cometidos", "verursachte Elfmeter", "rigori causati"], "penalty missed": ["penalty raté", "penalti fallado", "verschossener Elfmeter", "rigore sbagliato"], "penalties missed": ["penaltys ratés", "penaltis fallados", "verschossene Elfmeter", "rigori sbagliati"], "penalty saved": ["penalty arrêté", "penalti parado", "gehaltener Elfmeter", "rigore parato"], "penalties saved": ["penaltys arrêtés", "penaltis parados", "gehaltene Elfmeter", "rigori parati"], "goal": ["but", "gol", "Tor", "gol"], "goals": ["buts", "goles", "Tore", "gol"], "assist": ["passe décisive", "asistencia", "Vorlage", "assist"], "assists": ["passes décisives", "asistencias", "Vorlagen", "assist"], "own goal": ["csc", "gol en propia", "Eigentor", "autogol"], "power-ups": ["bonus", "poderes", "Power-ups", "power-up"]};
  const STATRX = new RegExp('(^|, | · |[+−-]?\\d+ )(' + ["goals conceded (keeper)", "goal conceded (keeper)", "successful dribbles", "times dribbled past", "successful dribble", "time dribbled past", "penalties conceded", "completed passes", "shots off target", "penalty conceded", "penalties missed", "shots on target", "shot off target", "failed dribbles", "fouls committed", "penalties saved", "completed pass", "shot on target", "failed dribble", "foul committed", "penalty missed", "missed passes", "interceptions", "penalties won", "penalty saved", "interception", "missed pass", "penalty won", "key passes", "duels won", "fouls won", "power-ups", "key pass", "duel won", "foul won", "offsides", "own goal", "tackles", "offside", "assists", "tackle", "blocks", "assist", "block", "saves", "goals", "save", "goal"].map(w => w.replace(/[()]/g, '\\$&')).join('|') + ')(?=$|,| [+−]| ·)', 'g');
  const SUP = ['en', 'fr', 'es', 'de', 'it'];
  const COL = { fr: 1, es: 2, de: 3, it: 4 };
  const EXACT = {}; // language -> Map English text -> translation
  const FRAGS = {}; // language -> multi-word texts that can sit inside a longer line, longest first
  const norm = s => s.replace(/\s+/g, ' ').trim();
  // text: one line per text, with the English first; cols: which column belongs to which language
  function addTexts(text, cols) {
    const L = Object.keys(cols);
    L.forEach(l => { EXACT[l] = new Map(); FRAGS[l] = []; });
    text.split('\n').forEach(line => {
      if (!line.includes('|')) return;
      const p = line.split('|'), en = norm(p[0]);
      if (!en) return;
      L.forEach(l => {
        const x = p[cols[l]];
        EXACT[l].set(en, x);
        if (/\s/.test(en) && en.length > 4 && x) FRAGS[l].push([p[0], x]);
      });
    });
    L.forEach(l => FRAGS[l].sort((a, b) => b[0].length - a[0].length));
  }
  addTexts(DICT, { fr: 1, es: 2 });

  // German and Italian come from their own file, so the other players don't download them.
  const ready = l => l === 'en' || !!EXACT[l];
  function take(l) { const t = window.FLD_LANG && FLD_LANG[l]; if (t && !EXACT[l]) addTexts(t, { [l]: 1 }); return ready(l); }
  function loadLang(l) {
    return new Promise(done => {
      if (take(l)) return done(true);
      const el = document.createElement('script');
      el.src = '/lang/' + l + '.js';
      el.onload = () => done(take(l));
      el.onerror = () => { el.remove(); done(false); };
      document.head.appendChild(el);
    });
  }

  function detect() {
    const l = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').slice(0, 2).toLowerCase();
    return SUP.includes(l) ? l : 'en';
  }
  let lang = LS.get('fld.lang', null);
  if (!SUP.includes(lang)) lang = detect();
  // At start the file is written right after this one, so its texts are there before the first screen is drawn
  if (!ready(lang)) {
    if (document.readyState === 'loading') document.write('<script src="/lang/' + lang + '.js"><\/script><script>FLDSettings.refresh()<\/script>');
    else loadLang(lang).then(ok => { if (ok) refresh(); });
  }

  // Remember translations: the live screen shows the same texts again and again
  const memo = new Map();
  function tr(s) {
    if (lang === 'en' || !s || !/[A-Za-z]/.test(s) || !take(lang)) return s;
    const hit = memo.get(s);
    if (hit !== undefined) return hit;
    const out = tr0(s);
    if (memo.size > 3000) memo.clear();
    memo.set(s, out);
    return out;
  }
  function tr0(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = norm(m[2]);
    const map = EXACT[lang], c = COL[lang];
    let out = map.get(core);
    if (out == null) {
      const keep = [];
      const hold = v => '\u0002' + (keep.push(v) - 1) + '\u0003';
      out = m[2];
      PATTERNS.forEach(p => { p[0].lastIndex = 0; if (p[0].test(out)) { p[0].lastIndex = 0; out = out.replace(p[0], (...a) => typeof p[1] === 'function' ? hold(a[0].replace(/(\d+′ )(.+?)( )$/, (_, x, w, y) => x + p[1](lang, a[1], a[2]) + y)) : hold(p[c].replace(/\$(\d)/g, (_, i) => { const g = a[+i]; const x = map.get(norm(g)); return x == null ? g : x; }))); } });
      out = out.replace(STATRX, (x, pre, w) => /\d/.test(pre) ? pre + hold(STATW[w][c - 1]) : x);
      for (const f of FRAGS[lang]) if (out.includes(f[0])) out = out.split(f[0]).join(hold(f[1]));
      if (out.includes(' · ')) out = out.split(' · ').map(x => { const y = map.get(norm(x)); return y == null ? x : y; }).join(' · ');
      out = out.replace(/\u0002(\d+)\u0003/g, (_, i) => keep[+i]);
      if (out === m[2]) return s;
    }
    return m[1] + out + m[3];
  }

  // Watch the page and translate every text as it appears
  const seen = new WeakMap(); // text node -> {src, out}
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  function doText(n) {
    const p = n.parentNode;
    if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-noi18n]'))) return;
    const cur = n.data, rec = seen.get(n);
    const src = rec && rec.out === cur ? rec.src : cur;
    const out = tr(src);
    seen.set(n, { src, out });
    if (out !== cur) n.data = out;
  }
  function doAttrs(el) {
    if (!el.getAttribute || (el.closest && el.closest('[data-noi18n]'))) return;
    const store = el.__i18n || (el.__i18n = {});
    ATTRS.forEach(a => {
      const cur = el.getAttribute(a);
      if (cur == null) return;
      const rec = store[a];
      const src = rec && rec.out === cur ? rec.src : cur;
      const out = tr(src);
      store[a] = { src, out };
      if (out !== cur) el.setAttribute(a, out);
    });
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  const mo = new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
      else r.addedNodes.forEach(walk);
    }
  });
  function startI18n() {
    document.documentElement.lang = lang;
    walk(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) startI18n(); else document.addEventListener('DOMContentLoaded', startI18n);

  // Pop-up boxes and the share image are not part of the page, so translate them on the way in
  const _prompt = window.prompt, _confirm = window.confirm, _alert = window.alert;
  window.prompt = (m, d) => _prompt.call(window, tr(String(m == null ? '' : m)), d);
  window.confirm = m => _confirm.call(window, tr(String(m == null ? '' : m)));
  window.alert = m => _alert.call(window, tr(String(m == null ? '' : m)));
  try {
    const _fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { return _fill.call(this, tr(String(t)), ...r); };
    const _meas = CanvasRenderingContext2D.prototype.measureText;
    CanvasRenderingContext2D.prototype.measureText = function (t) { return _meas.call(this, tr(String(t))); };
  } catch (e) {}

  function refresh() {
    memo.clear();
    document.documentElement.lang = lang;
    if (document.body) walk(document.body);
  }
  // Answers when the texts are there (at once for English, French and Spanish), so the caller can draw its screen again
  let asked = null;
  function setLang(l) {
    if (!SUP.includes(l)) return Promise.resolve(false);
    asked = l;
    const go = () => { lang = l; LS.set('fld.lang', l); refresh(); return true; };
    if (take(l)) { go(); return Promise.resolve(true); }
    return loadLang(l).then(ok => ok && asked === l ? go() : false);
  }

  // ================= Sound =================
  const opt = () => ({
    all: LS.get('fld.muteAll', false),
    music: LS.get('fld.music', true),
    sfx: LS.get('fld.sound', true)
  });
  let ctx = null, master, musicBus, sfxBus, delay, unlocked = false;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.connect(master);
      // soft echo for the music melody
      delay = ctx.createDelay(1); delay.delayTime.value = 0.47;
      const fb = ctx.createGain(); fb.gain.value = 0.28;
      const dl = ctx.createGain(); dl.gain.value = 0.35;
      delay.connect(fb).connect(delay); delay.connect(dl).connect(musicBus);
    }
    if (ctx.state === 'suspended' && document.visibilityState === 'visible') ctx.resume().catch(() => {});
    return ctx;
  }
  function applyGains() {
    if (!ctx) return;
    const o = opt(), t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(!o.all && o.music ? 0.55 : 0, t, 0.15);
    sfxBus.gain.setTargetAtTime(!o.all && o.sfx ? 1 : 0, t, 0.02);
    if (!o.all && o.music) startMusic(); else stopMusic();
  }

  // --- tiny synth helpers ---
  function tone(dest, f, t, dur, { type = 'triangle', vol = 0.2, a = 0.01, f2 = null, q = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (q) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = q; o.connect(fl); last = fl; }
    last.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(dest, t, dur, { vol = 0.1, type = 'bandpass', freq = 1000, q = 1, a = 0.005 } = {}) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12); // MIDI note -> frequency

  // --- background music: a calm, upbeat menu loop (original, made here) ---
  // 4 chords, 2 bars each, 100 beats per minute, notes in 8ths
  const BPM = 100, STEP = 60 / BPM / 2;
  const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  const ARP = [0, 1, 2, 1, 2, 3, 2, 1];
  const MEL = [76, -1, 74, 72, -1, 72, 74, -1, 72, -1, 69, -1, 67, -1, -1, -1, 72, -1, 71, 69, -1, 67, 69, -1, 71, -1, 74, -1, 71, -1, -1, -1];
  let mTimer = null, mNext = 0, mStep = 0;
  function musicStep(i, t) {
    const bar = Math.floor(i / 8), ch = CHORDS[Math.floor(bar / 2) % 4], s8 = i % 8, round = Math.floor(i / 64) % 2;
    // soft kick on beats 1 and 3, hat on the off-beats
    if (s8 === 0 || s8 === 4) tone(musicBus, 120, t, 0.25, { type: 'sine', vol: 0.32, f2: 45, a: 0.003 });
    if (s8 % 2 === 1) noise(musicBus, t, 0.05, { vol: 0.05, type: 'highpass', freq: 7000 });
    if (s8 === 4) noise(musicBus, t, 0.14, { vol: 0.06, type: 'bandpass', freq: 1800, q: 0.8 });
    // bass
    if (s8 === 0 || s8 === 3 || s8 === 6) tone(musicBus, hz(ch[0] - 12), t, STEP * 1.8, { type: 'sine', vol: 0.22, a: 0.01 });
    // pad at the start of each bar
    if (s8 === 0) ch.forEach(n => { tone(musicBus, hz(n), t, STEP * 8, { type: 'triangle', vol: 0.035, a: 0.25, q: 1100 }); tone(musicBus, hz(n) * 1.004, t, STEP * 8, { type: 'sawtooth', vol: 0.012, a: 0.3, q: 900 }); });
    // pluck arpeggio
    const n = ARP[s8] === 3 ? ch[0] + 12 : ch[ARP[s8]] + 12;
    tone(musicBus, hz(n), t, 0.22, { type: 'square', vol: 0.022, a: 0.004, q: 2400 });
    // little melody on the second time round, with echo
    if (round === 1) { const mn = MEL[i % 32]; if (mn > 0) { tone(musicBus, hz(mn), t, STEP * 1.6, { type: 'triangle', vol: 0.06, a: 0.01 }); tone(delay, hz(mn), t, STEP * 1.6, { type: 'triangle', vol: 0.05, a: 0.01 }); } }
  }
  function startMusic() {
    if (mTimer || !ctx || !unlocked) return;
    mNext = ctx.currentTime + 0.1;
    mTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (mNext < ctx.currentTime) mNext = ctx.currentTime + 0.05;
      while (mNext < ctx.currentTime + 0.25) { musicStep(mStep, mNext); mStep = (mStep + 1) % 128; mNext += STEP; }
    }, 60);
  }
  function stopMusic() { if (mTimer) { clearInterval(mTimer); mTimer = null; } }
  function duck(sec) {
    if (!ctx) return; const o = opt(); if (o.all || !o.music) return;
    const t = ctx.currentTime, g = musicBus.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.15, t, 0.05); g.setTargetAtTime(0.55, t + sec, 0.4);
  }

  // --- sound effects ---
  const SFX = {
    tap(t) { tone(sfxBus, 1250, t, 0.05, { type: 'sine', vol: 0.06, a: 0.002, f2: 900 }); },
    pick(t) { tone(sfxBus, 660, t, 0.12, { type: 'triangle', vol: 0.16 }); tone(sfxBus, 990, t + 0.07, 0.18, { type: 'triangle', vol: 0.16 }); },
    flip(t) { noise(sfxBus, t, 0.5, { vol: 0.12, freq: 1500, q: 0.6, a: 0.2 }); [0, 0.12, 0.22, 0.3].forEach((d, i) => tone(sfxBus, 1800 + i * 300, t + d, 0.06, { type: 'sine', vol: 0.06 })); tone(sfxBus, 1568, t + 0.55, 0.6, { type: 'sine', vol: 0.15 }); },
    power(t) { tone(sfxBus, 180, t, 0.4, { type: 'sawtooth', vol: 0.12, f2: 1400, q: 3000 }); tone(sfxBus, 880, t + 0.28, 0.3, { type: 'triangle', vol: 0.14 }); tone(sfxBus, 1320, t + 0.36, 0.35, { type: 'triangle', vol: 0.12 }); duck(1); },
    whistle(t) {
      [[0, 0.18], [0.26, 0.18], [0.52, 0.7]].forEach(([d, len]) => {
        const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
        o.frequency.value = 2900; l.frequency.value = 28; lg.gain.value = 120; l.connect(lg).connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.09, t + d + 0.02); g.gain.setValueAtTime(0.09, t + d + len - 0.04); g.gain.linearRampToValueAtTime(0.0001, t + d + len);
        o.connect(g).connect(sfxBus); o.start(t + d); l.start(t + d); o.stop(t + d + len + 0.02); l.stop(t + d + len + 0.02);
      });
      duck(1.6);
    },
    goal(t) {
      [523.25, 659.25, 783.99].forEach((f, i) => tone(sfxBus, f, t + i * 0.09, 0.5, { vol: 0.18, a: 0.02 }));
      noise(sfxBus, t + 0.05, 1.6, { vol: 0.1, freq: 900, q: 0.7, a: 0.15 });
      duck(2.4);
    },
    win(t) { [60, 64, 67, 72].forEach((m, i) => tone(sfxBus, hz(m + 12), t + i * 0.12, 0.3, { vol: 0.16 })); [72, 76, 79].forEach(m => tone(sfxBus, hz(m), t + 0.5, 1.2, { vol: 0.1, a: 0.02 })); noise(sfxBus, t + 0.4, 1.8, { vol: 0.08, freq: 900, q: 0.7, a: 0.2 }); duck(3); },
    lose(t) { tone(sfxBus, hz(67), t, 0.35, { vol: 0.14 }); tone(sfxBus, hz(63), t + 0.3, 0.35, { vol: 0.14 }); tone(sfxBus, hz(60), t + 0.6, 0.9, { vol: 0.13, f2: hz(58) }); duck(2); },
    draw(t) { tone(sfxBus, hz(67), t, 0.3, { vol: 0.14 }); tone(sfxBus, hz(67), t + 0.28, 0.5, { vol: 0.14 }); duck(1.5); },
    msg(t) { tone(sfxBus, 880, t, 0.09, { type: 'sine', vol: 0.12 }); tone(sfxBus, 1320, t + 0.06, 0.12, { type: 'sine', vol: 0.1 }); },
    kick(t) { tone(sfxBus, 150, t, 0.12, { type: 'sine', vol: 0.22, a: 0.002, f2: 60 }); noise(sfxBus, t, 0.05, { vol: 0.06, freq: 2500, q: 0.8 }); },
    bad(t) { tone(sfxBus, 300, t, 0.35, { type: 'sawtooth', vol: 0.08, f2: 120, q: 1200 }); },
    // a locked button: short "brrr"
    nope(t) { for (let i = 0; i < 7; i++) tone(sfxBus, 115, t + i * 0.045, 0.04, { type: 'sawtooth', vol: 0.2, a: 0.003, f2: 95, q: 900 }); },
    // keep-ups: a perfect touch rings a note that climbs with the combo (n = 1..5), a star is a quick sparkle
    jhit(t, n) { const m = [72, 74, 76, 79, 81, 84][Math.max(0, Math.min(5, (n || 1) - 1))]; tone(sfxBus, 150, t, 0.1, { type: 'sine', vol: 0.2, a: 0.002, f2: 60 }); tone(sfxBus, hz(m), t, 0.16, { type: 'triangle', vol: 0.12, a: 0.003 }); },
    jstar(t) { [88, 91, 96].forEach((m, i) => tone(sfxBus, hz(m), t + i * 0.05, 0.14, { type: 'sine', vol: 0.09, a: 0.002 })); },
    // Pack opening (Dec 27): foil tearing bit by bit, the top coming off, a card leaving, the build-up and the sparks (v = rarity 0-3)
    rip(t) { noise(sfxBus, t, 0.06, { vol: 0.1, type: 'highpass', freq: 3400, a: 0.002 }); },
    tear(t) { noise(sfxBus, t, 0.32, { vol: 0.2, freq: 3800, q: 0.7, a: 0.01 }); tone(sfxBus, 240, t, 0.3, { type: 'sine', vol: 0.14, f2: 900 }); },
    swish(t) { noise(sfxBus, t, 0.16, { vol: 0.07, freq: 1700, q: 0.8, a: 0.04 }); },
    hit(t, v = 1) { tone(sfxBus, 150 + v * 26, t, 0.13, { type: 'triangle', vol: 0.3, a: 0.003, f2: 70 + v * 12 }); tone(sfxBus, 620 + v * 90, t, 0.05, { type: 'square', vol: 0.05, a: 0.002 }); },
    charge(t, v) { const d = v === 3 ? 1 : 0.5; tone(sfxBus, 110, t, d, { type: 'sawtooth', vol: 0.09, a: d * 0.7, f2: v === 3 ? 520 : 330, q: 1500 }); duck(d); },
    spark(t, v) {
      const N = [[79], [79, 84], [76, 81, 85, 88], [72, 76, 79, 84, 88, 91]][v || 0]; N.forEach((m, i) => tone(sfxBus, hz(m), t + i * 0.07, 0.3 + 0.15 * (v || 0), { type: 'triangle', vol: 0.1 + 0.015 * (v || 0) }));
      if (v > 1) { noise(sfxBus, t, 0.5 + v * 0.3, { vol: 0.07, type: 'highpass', freq: 5000, a: 0.02 }); tone(sfxBus, 90, t, 0.4, { type: 'sine', vol: 0.24, a: 0.003, f2: 42 }); }
      if (v === 3) { [60, 64, 67].forEach(m => tone(sfxBus, hz(m), t + 0.42, 1.4, { type: 'triangle', vol: 0.08, a: 0.03 })); duck(2); }
    },
    // Dec 16: emote sounds (original, made here). Timed to the avatar's move. Any emote without its own sound pops.
    em_pop(t) { tone(sfxBus, 520, t, 0.1, { type: 'sine', vol: 0.12, a: 0.003, f2: 1100 }); },
    em_clown(t) { [0, 0.22].forEach(d => { tone(sfxBus, 360, t + d, 0.16, { type: 'square', vol: 0.07, f2: 330, q: 1400 }); tone(sfxBus, 452, t + d, 0.16, { type: 'square', vol: 0.05, f2: 415, q: 1400 }); }); duck(1); },
    em_baby(t) { [[0, 0.28, 0.07], [0.38, 0.9, 0.08]].forEach(([d, len, v]) => wobble(t + d, len, 470, 640, 420, v)); duck(1.5); },
    em_shake(t) { for (let i = 0; i < 6; i++) { const b = t + 0.25 + i * 0.36; tone(sfxBus, 110, b, 0.18, { type: 'sine', vol: 0.2, a: 0.003, f2: 50 }); noise(sfxBus, b + 0.18, 0.05, { vol: 0.05, type: 'highpass', freq: 6000 }); if (i % 2) tone(sfxBus, hz(i === 5 ? 76 : 72), b + 0.18, 0.14, { type: 'square', vol: 0.03, q: 1800 }); } duck(2.6); },
    em_splits(t) { tone(sfxBus, 1500, t + 0.15, 0.45, { type: 'sine', vol: 0.09, f2: 260 }); noise(sfxBus, t + 0.62, 0.22, { vol: 0.12, freq: 2600, q: 2.5 }); tone(sfxBus, 90, t + 0.62, 0.18, { type: 'sine', vol: 0.2, f2: 50 }); duck(1.2); },
    em_spit(t) { noise(sfxBus, t + 0.6, 0.09, { vol: 0.14, freq: 1900, q: 1.2, a: 0.002 }); tone(sfxBus, 700, t + 0.6, 0.08, { type: 'sine', vol: 0.08, f2: 220 }); noise(sfxBus, t + 1.15, 0.12, { vol: 0.08, type: 'lowpass', freq: 700 }); },
    em_loser(t) { [62, 61, 60].forEach((m, i) => tone(sfxBus, hz(m), t + i * 0.32, 0.3, { type: 'sawtooth', vol: 0.07, q: 1100, a: 0.03 })); wobble(t + 0.96, 0.9, hz(59), hz(59), hz(58), 0.07, 1100); duck(2.2); },
    em_easy(t) { tone(sfxBus, 250, t + 0.1, 0.45, { type: 'triangle', vol: 0.09, f2: 420, a: 0.12 }); tone(sfxBus, 420, t + 0.55, 0.7, { type: 'triangle', vol: 0.08, f2: 170, a: 0.02 }); noise(sfxBus, t + 0.1, 1, { vol: 0.025, type: 'lowpass', freq: 900, a: 0.3 }); duck(1.2); },
    em_chicken(t) { [0, 0.16, 0.32].forEach(d => tone(sfxBus, 720, t + d, 0.07, { type: 'square', vol: 0.05, f2: 480, q: 2200 })); tone(sfxBus, 980, t + 0.52, 0.32, { type: 'square', vol: 0.06, f2: 560, q: 2400 }); duck(1); },
    em_moonwalk(t) { const B = [40, 40, 43, 45, 40, 40, 47, 45]; for (let i = 0; i < 15; i++) { const b = t + 0.1 + i * 0.21; tone(sfxBus, hz(B[i % 8]), b, 0.16, { type: 'sawtooth', vol: 0.08, q: 700, a: 0.004 }); if (i % 2) noise(sfxBus, b, 0.05, { vol: 0.07, type: 'highpass', freq: 5000 }); else tone(sfxBus, 120, b, 0.12, { type: 'sine', vol: 0.18, a: 0.003, f2: 48 }); } tone(sfxBus, 900, t + 3.2, 0.5, { type: 'sine', vol: 0.07, f2: 1800 }); duck(3.4); },
    // Dec 22: teasing emotes
    em_donewt(t) { for (let i = 0; i < 7; i++) tone(sfxBus, i % 2 ? 1500 : 1900, t + 0.1 + i * 0.25, 0.03, { type: 'square', vol: 0.05, a: 0.001, q: 3000 }); [0, 0.14].forEach(d => tone(sfxBus, 2100, t + 1.95 + d, 0.09, { type: 'square', vol: 0.05, a: 0.002 })); },
    em_slowclap(t) { for (let i = 0; i < 4; i++) { const b = t + 0.2 + i * 0.95; noise(sfxBus, b, 0.09, { vol: 0.2, freq: 1300, q: 0.9, a: 0.001 }); noise(sfxBus, b + 0.02, 0.28, { vol: 0.03, freq: 900, q: 0.6 }); } },
    em_snooze(t) { tone(sfxBus, 260, t + 0.1, 0.8, { type: 'triangle', vol: 0.08, f2: 180, a: 0.2 }); [1.4, 2.3].forEach(b => { noise(sfxBus, t + b, 0.5, { vol: 0.06, type: 'lowpass', freq: 420, a: 0.2 }); tone(sfxBus, 900, t + b + 0.5, 0.35, { type: 'sine', vol: 0.03, f2: 1300, a: 0.05 }); }); tone(sfxBus, 420, t + 3.15, 0.1, { type: 'sine', vol: 0.13, a: 0.002, f2: 1300 }); },
    em_tissue(t) { noise(sfxBus, t + 0.5, 0.3, { vol: 0.07, type: 'highpass', freq: 3200, a: 0.08 }); [69, 66, 62].forEach((m, i) => tone(sfxBus, hz(m), t + 1.1 + i * 0.32, 0.42, { type: 'triangle', vol: 0.08, a: 0.04 })); duck(2); },
    em_cinema(t) { [60, 64, 67, 72].forEach((m, i) => tone(sfxBus, hz(m), t + 0.05 + i * 0.09, 0.5, { type: 'sawtooth', vol: 0.045, q: 1500, a: 0.01 })); for (let i = 0; i < 6; i++) noise(sfxBus, t + 0.8 + i * 0.24, 0.05, { vol: 0.06, freq: 2600 + (i % 3) * 500, q: 1.4 }); [0, 0.17, 0.34, 0.51].forEach((d, i) => tone(sfxBus, 420 - i * 25, t + 2.35 + d, 0.11, { type: 'triangle', vol: 0.1, f2: 300 })); duck(1.5); },
    em_tomorrow(t) { [0.2, 0.5, 0.8].forEach((b, i) => tone(sfxBus, hz(76 - i * 4), t + b, 0.22, { type: 'sine', vol: 0.09, a: 0.01 })); noise(sfxBus, t + 1.6, 0.34, { vol: 0.04, freq: 500, a: 0.2 }); noise(sfxBus, t + 1.94, 0.22, { vol: 0.24, type: 'lowpass', freq: 700, a: 0.001 }); tone(sfxBus, 90, t + 1.94, 0.25, { type: 'sine', vol: 0.25, a: 0.002, f2: 45 }); },
    em_magnify(t) { for (let i = 0; i < 5; i++) tone(sfxBus, hz([57, 60, 63, 60, 57][i]), t + 0.15 + i * 0.4, 0.16, { type: 'triangle', vol: 0.09, a: 0.01 }); tone(sfxBus, 620, t + 2.35, 0.12, { type: 'sine', vol: 0.12, f2: 1200, a: 0.003 }); [70, 69, 68, 64].forEach((m, i) => tone(sfxBus, hz(m - 12), t + 2.6 + i * 0.22, 0.24, { type: 'sawtooth', vol: 0.05, q: 900, a: 0.02 })); duck(2); },
    em_groove(t) { const G = 0.38, B = [45, 45, 48, 43, 45, 50, 48, 43, 45, 45, 52]; for (let i = 0; i < 11; i++) { const b = t + i * G; tone(sfxBus, 130, b, 0.14, { type: 'sine', vol: 0.22, a: 0.002, f2: 46 }); noise(sfxBus, b + G / 2, 0.04, { vol: 0.05, type: 'highpass', freq: 7000 }); if (i % 2) noise(sfxBus, b, 0.1, { vol: 0.1, freq: 1700, q: 0.8, a: 0.001 }); tone(sfxBus, hz(B[i]), b + G / 2, 0.17, { type: 'sawtooth', vol: 0.09, q: 650, a: 0.004 }); if (i > 2) tone(sfxBus, hz([69, 72, 76, 74][i % 4]), b + (i % 3 ? 0 : G / 2), 0.13, { type: 'square', vol: 0.03, q: 2000, a: 0.004 }); } [69, 72, 76, 81].forEach(m => tone(sfxBus, hz(m), t + 11 * G, 0.45, { type: 'sawtooth', vol: 0.035, q: 1800, a: 0.004 })); tone(sfxBus, 120, t + 11 * G, 0.3, { type: 'sine', vol: 0.26, a: 0.002, f2: 42 }); duck(4.8); },
    em_hear(t) { tone(sfxBus, 280, t + 0.2, 0.3, { type: 'triangle', vol: 0.1, f2: 560, a: 0.04 }); tone(sfxBus, 320, t + 0.75, 0.35, { type: 'triangle', vol: 0.1, f2: 720, a: 0.04 }); }
  };
  // A voice-like note that rises then falls, with vibrato (crying, sad trombone)
  function wobble(t, len, f0, f1, f2, vol, cut) {
    const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len * 0.3); o.frequency.linearRampToValueAtTime(f2, t + len);
    l.frequency.value = 6; lg.gain.value = f0 * 0.03; l.connect(lg).connect(o.frequency);
    fl.type = 'lowpass'; fl.frequency.value = cut || 1700;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(fl).connect(g).connect(sfxBus); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05);
  }
  function sfx(name, v) {
    if (!SFX[name] && /^em_/.test(name)) name = 'em_pop';
    const o = opt(); if (o.all || !o.sfx || !SFX[name]) return;
    if (!ensure() || ctx.state !== 'running') return;
    try { SFX[name](ctx.currentTime + 0.01, v); } catch (e) {}
  }

  // Phones only allow sound after a tap: unlock on the first one
  function unlock() {
    if (!ensure()) return;
    unlocked = true; applyGains();
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  // Small click on every button
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button,.btn,[role="button"]'); if (b && !b.disabled && !b.hasAttribute('data-nosfx')) sfx('tap'); }, true);
  // Pause the music when the app is in the background
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend().catch(() => {});
    else if (unlocked) ctx.resume().then(applyGains).catch(() => {});
  });

  function setOpt(k, v) {
    LS.set({ all: 'fld.muteAll', music: 'fld.music', sfx: 'fld.sound' }[k], !!v);
    if (unlocked) applyGains();
  }

  window.FLDSettings = { refresh, t: tr, lang: () => lang, setLang, sfx, opt, setOpt };
})();
