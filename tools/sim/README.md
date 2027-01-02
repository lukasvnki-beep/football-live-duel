# Duel simulator (local only, costs nothing)

Plays thousands of online duels between bots on this computer to find bugs. Nothing here touches the live site,
Vercel, Upstash or API-Football: it starts its own Redis, runs the real `api/*.js` code and the real `index.html`.

Matches are **real finished matches** (World Cup 2022, Euro 2024, Bundesliga 2023/24) from
[StatsBomb open data](https://github.com/statsbomb/open-data) (free, non-commercial, credit StatsBomb). They are
replayed minute by minute like API-Football sends them: running totals that arrive late and in chunks, events a
minute or two late, subs sometimes listed the other way round, 45+x / 90+x, extra time, full time back at 90′.

Needs: Node 20+, `redis-server`, and Playwright with Chromium for the browser run.

```
node tools/sim/fetch-real.mjs            # once: downloads the 149 matches into tools/sim/data (not committed)
node tools/sim/sim-server.mjs 2000 40    # 2000 duels against the server code (about 4 min)
node tools/sim/sim-browser.mjs 12 4      # 12 duels with the real app on 2 headless phones each (about 2-3 min per duel; SIM_MOVE=1 = always switch phone, SIM_LATE_TRADE=1 = trades in the last minutes)
node tools/sim/compare.mjs 200 2 1        # is the server's final score exactly the one the phones show? Runs the page's own code without a browser (about 2 min; several seeds can run at once). Add origin/main at the end to compare with the page that is live now
node tools/sim/crowd.mjs spam             # crowd and abuse tests, under a minute each: spam, cheat, access, keepups, sameip, finish 500, seek 300, feed 2000
node tools/sim/live.mjs                   # instant chat and emotes on 2 phones: speed, server cut, spam, block, report, wrong tickets (about 1.5 min)
node tools/sim/live-load.mjs 9000 max     # 9000 phones writing as fast as the spam limit allows, chat server behind Caddy (needs caddy; see the top of the file)
node tools/sim/sources.mjs                # API-Football / Sportmonks comparison and translation, with two fake servers (under a minute)
node tools/sim/matchscreen.mjs               # the online match screen at half-time in 5 languages: added-time minutes, two power-ups on a player, chat button, with screenshots (under a minute)
node tools/sim/resume.mjs                 # duel against the computer reopened after a trade, also from an older save, and every avatar move from just before its start (a few seconds)
node tools/sim/matchstats.mjs /tmp/ms fr   # match stats without a duel: live minute, players, player sheet, match ending on screen, same sheet in a duel
node tools/sim/matchlist.mjs                 # which matches the home list shows, big clubs first
PART=1 node tools/sim/duelbatch.mjs /tmp/db   # coin challenge, power-up pop-up, two power-ups at once, friend button, trade button, final 10 minutes, Champions League bonus; PART=2 = a duel started during the match (about a minute each, can run together)
node tools/sim/monkey.mjs 10 60           # random taps on 10 phones, in the 5 languages
node tools/sim/screens.mjs /tmp/screens   # a new player's first visit, then every screen, in the 5 languages: screenshots, errors, cut texts, texts left in English (about 3 min)
APP=ios STORE=on node tools/sim/screens.mjs /tmp/ios en,fr   # the same in the app version (fake phone plugins): also lists the texts a store reviewer would refuse. Without STORE=on, purchases are off
node tools/sim/app-batch.mjs              # creator codes (one a month, never twice, double taps), chat warning and 24 h mute, online counter (a few seconds)
node tools/sim/kpi.mjs                    # the admin page's key numbers with days going by (who comes back, weekends), live map by country, no IP kept (a few seconds)
node tools/sim/control.mjs                # tracking links, match health alerts, emergency switches the message to players, coins and gems given by hand (admin tabs Liens, Santé, Urgence, Message, Joueurs; a few seconds)
node tools/sim/collect.mjs                # stats collected every minute with every phone closed: which matches are asked, how many calls, timeline, full time (a few seconds)
node tools/sim/duels.mjs                  # admin tab Duels en direct: 2 phones and the admin page, points, messages from the admin, then 3,000 people at once, and people against the computer (about a minute)
node tools/sim/history-names.mjs        # My duels after a full online duel: the other player's name, own score first, wrong names repaired, accepted challenge gone (under a minute)
node tools/sim/packs.mjs                  # pack opening: swipe, tap, skip, x5, "Wear", refusal, welcome pack, with screenshots (under a minute)
node tools/sim/daily-pack.mjs             # free daily pack (bronze, silver or gold by tapping) and the record on My duels, with screenshots (under a minute)
node tools/sim/economy.mjs                # the coin economy over 6 months: duels per pack, coins a month, collection. Add ads (with the videos) or origin/main (what is live now)
node tools/sim/pass.mjs                   # premium season pass month by month: first look, star look, XP boost, never in packs or the shop, then the Pass tab with screenshots (under a minute)
node tools/sim/shop-art.mjs               # every item as a card of the day in the Shop at iPhone sharpness: nothing sticks out of its card or is cut, with screenshots (under a minute)
node tools/check-filter.mjs               # the chat filter in 5 languages: what is refused, what gets stars, what must stay as it is
node tools/check-lang.mjs                 # texts missing in German or Italian
```

Each run ends with `BUGS FOUND:` and the rules that broke, with examples.

What the bots do: create / accept / double-tap Accept while a stranger opens the link, coin flip and draft (out of
turn, already taken, double taps), start, power-ups (double taps, a 3rd one at the same time, final 10′), trades
(3 max, one at a time, both phones sending the start stats), half-time penalties (both play, one never plays,
late kick), chat, refreshes and a second phone on the same account (no duel key), the same email on two profiles,
a second duel on the same match (refused), cancelling before the start, giving up (once, not after 80′), full time asked by both phones with invented scores (the server works out the score itself), Elo / wins / coins paid once, "My duels", and "Find an
opponent" with 3-10 players searching the same match at once.

After full time the simulator also changes some player stats, like API-Football does, and often opens the duel on the
second phone only then: both phones, "My duels" and the server must still show the one score saved at full time
(`api/_final.js`). `SIM_LATE_FT=1` = in every duel, `SIM_STEP=5` = jump 5 minutes at a time (about 1 min for 8 duels).

The points of a duel are in one file, `score.js`, used by the app and by the server (`api/_score.js`). After any change
to the points, power-ups, trades or ×2 rules, run `compare.mjs`: it must end with `BUGS FOUND: none`.

Instant chat, measured Dec 22 (chat server and Caddy held on 2 processors, like the Hetzner CX23 but probably faster ones):
9000 phones at the spam limit (3000 messages/s): all arrived, 95% under 8 ms, 57% of the processors, 1.9 GB of memory.
9900 phones writing every 30 s: 15% of the processors, 1.6 GB; after a restart all were back in 15 s. Above 9900, this
computer's limit of 20,000 open files is reached (Caddy needs 2 per phone), so 9900 at the spam limit lost 1.6%.
relay/live.mjs refuses more than 12,000 lines (4 GB of memory on the server): the other phones ask every few seconds.
The next limit is the database: Upstash accepts 10,000 commands/s. A message costs 4 (13 before), a look at the duel 3.

`node tools/sim/penalty-lock.mjs [folder] [language] [width]`: the shootout winner can't use a power-up while the ×2 runs (46′ to 50′), checked on the phones and on the server, plus pictures of the match screen (half-time, trade list, ×2, emotes, menu).
