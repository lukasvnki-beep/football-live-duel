# Football Live Duel

A 1v1 football fantasy duel. You and a friend each pick 2 players from one real match and score points from what they do.

- `index.html`: the whole app (the screens people see).
- `api/football.js`: a small server function that talks to API-Football. The API key stays here, on the server, and never reaches the phone.

## Setup (Vercel)

1. Import this GitHub repository in Vercel. No build settings are needed.
2. In Vercel, go to Project › Settings › Environment Variables and add `API_FOOTBALL_KEY` with your key from dashboard.api-football.com.
3. Redeploy. Open the site on your iPhone in Safari, tap Share › Add to Home Screen.

## Scoring

Goal +10 · Assist +7 · Shot on target +2 · Tackle +1 · Every 10 completed passes +1 · Goalkeeper save +1 · Foul −1 · Yellow −3 · Red −8 (second yellow −5 on top of the first).

## Data

Live events and player stats come from API-Football. They poll about once a minute and are cached for 55 seconds, so several phones watching the same match share one request. The free API plan allows 100 requests a day.

## Accounts

Players sign in with a 6-digit code sent by email (`api/account.js`). Codes are sent from a Gmail account with an app password, set in Vercel as `GMAIL_USER` and `GMAIL_APP_PASSWORD` (spaces in the app password are ignored). After changing them, redeploy so the new values are used. Google sign-in turns on when `GOOGLE_CLIENT_ID` is set. The privacy policy is at `/privacy.html`; "Delete my account" on the Profile tab erases the account for good.

## Support (Dec 22)
Settings and the ☰ menu of a duel have "Report a bug": it opens the player's mail app, addressed to the support mailbox, with username, phone, app version and duel code already written (`bugMail()` in `index.html`). `support.html` (5 languages) answers the usual questions; use `/support.html` as the support URL in App Store Connect and Google Play.

## Settings, sound and languages

`settings.js` holds the Settings tab logic: language (English, French, Spanish), background music, sound effects and vibration, all saved on the phone. The music and sounds are generated in code (Web Audio), so there are no audio files. Translations are the `DICT` list at the top of `settings.js` (one line per text: English | French | Spanish). When you add new English text to the app, add a line there too.

## iPhone app (Capacitor)

The app in `ios/` shows the live website (`server.url` in `capacitor.config.json`), so every website update reaches the app without a new build. `www/index.html` is only the "No connection" screen. `native.js` adds the app-only parts (it does nothing on the website): sign-in kept in the phone's app storage, vibrations, the iPhone share sheet, Sign in with Apple / Google, and push notifications. `ios/App/App/NativeApp.swift` turns off the scroll bounce and holds the small Apple/Google sign-in plugin.

After pulling new code on the Mac: `npm install`, `npx cap sync ios`, then open `ios/App/App.xcodeproj` in Xcode and press ▶.

### Google sign-in in the app
Google's web button can't work inside an app, so the app opens Google's page in a secure system window. In Google Cloud > APIs & Services > Credentials > Create credentials > OAuth client ID > **iOS**, bundle ID `app.footballliveduel`. Copy the client ID into Vercel as `GOOGLE_IOS_CLIENT_ID` (Production) and redeploy. Works with the free Apple account.

### When the paid Apple Developer account is active (99 €/year)
1. Xcode > App target > Signing & Capabilities: pick the paid team, then **+ Capability** > **Push Notifications**, and **+ Capability** > **Sign in with Apple**.
2. developer.apple.com > Certificates, IDs & Profiles > **Keys** > + > tick **Apple Push Notifications service (APNs)** and **Sign in with Apple** (Configure > pick the app ID) > Continue > Register > Download the `.p8` file (only once!). Note the **Key ID** and your **Team ID** (top right).
3. Vercel > Settings > Environment Variables (Production):
   - `APNS_KEY` = the whole text of the .p8 file (open it with TextEdit, copy everything)
   - `APNS_KEY_ID` = the Key ID, `APNS_TEAM_ID` = the Team ID
   - `APPLE_SIGNIN` = `1` (shows the "Continue with Apple" button)
   - `PUSH_CRON_KEY` = a long random password you make up
   - `REVIEW_ACCOUNTS` = the two App Review demo accounts and their fixed 6-digit codes, like
     `review1@example.com:123456,review2@example.com:654321` (no email is sent to them, they have the season's premium pass). Give them to Apple
     only in App Store Connect > App Review Information.
   Then redeploy. The same key also lets the server revoke Sign in with Apple when someone deletes their account
   (Apple rule 5.1.1(v)). A separate Sign in with Apple key can be set instead as `APPLE_SIGNIN_KEY` + `APPLE_SIGNIN_KEY_ID`.
4. Free timer for live notifications: on cron-job.org (free account) create a job that opens
   `https://football-live-duel.vercel.app/api/push?job=tick&key=<PUSH_CRON_KEY>` **every minute**.

### Comparing API-Football with Sportmonks (Dec 22)
- `SPORTMONKS_KEY` in Vercel (Production). In admin.html > 🔬 Sources, choose a match: both sources are asked every 24 s from
  5 min before kickoff to 15 min after full time (`api/_rec.js`), then the page shows who was faster and if the numbers agree.
- The timer is `.github/workflows/record.yml` (starts by itself, twice an hour). Keeping the Sources tab open works too.
- Duels still use API-Football only. Sportmonks can be chosen per match once `SM_DUELS = true` in `api/_sm.js`.

### Stats collected with every phone closed (Dec 28)
- `relay/live.mjs` on the Hetzner server opens `/api/football?path=collect` every minute (`api/_collect.js`). Every match being played
  that has a duel, online or against the computer, is asked once: about 110 API-Football calls per match, however many duels are on it.
- After the merge, run `relay/install-live.sh` again on the server (same command as for the chat). Check it in admin.html > Santé, "Relevé des stats".
- Test: `node tools/sim/collect.mjs`.

### Live Activity, icon badge and quick actions (Dec 14)
- **Live Activity + Dynamic Island** for an online 1v1 duel in progress: both duel scores, the match minute and the score
  (club initials on coloured shields). Drawn by the widget extension `ios/App/LiveDuelWidget/` (Xcode target **LiveDuelWidget**,
  bundle ID `app.footballliveduel.LiveDuelWidget`); the shared data is `ios/App/Shared/DuelActivity.swift`. The app starts it
  when the live screen of an online duel opens, moves it while the app is open, and ends it at full time with the result.
  Tapping it opens the duel (`liveduel://duel/<code>`).
- With the paid account + Push Notifications capability, iOS gives each Live Activity a push address. The phone sends it to
  `/api/push` (`latoken`) and its scores to `/api/duel` (`la`, every 20 s while open). The server then moves the
  Live Activities of phones where the app is closed (`laPush` in `api/_push.js`), and the minute timer moves minute + score
  and ends them at full time. Duel points are worked out on the phones, so with both apps closed the points stay at the last
  ones reported (the minute and the match score still move). Free team: it only moves while the app is open.
- **Red badge on the icon**: friend requests + duel challenges not seen yet (set by the push, lowered when the player opens
  Play / My duels / Friends).
- **Quick actions** (long-press the icon): Find an opponent, My duels, in the app's language (`LiveDuel.swift`, `native.js`).
- In Xcode both targets (**App** and **LiveDuelWidget**) need the same Team in Signing & Capabilities.

What sends notifications: duel invites and friend requests (right away), "kick-off in 15 min", goals and assists of your players, the daily "big games today" at 10:00 Paris time (the timer, `api/push.js`), "you take the lead" (sent when a phone in the duel sees the lead change by 5+ pts, at most every 8 min), and the final result. Each player can turn them off in Settings > Notifications.

## Android app (Google Play, Dec 18)
Same app as iPhone (`android/`, Capacitor 8). Build: `git pull`, `npm install`, `npx cap sync android`, then open the `android` folder in Android Studio.
- Google sign-in: `NativeAuthPlugin.java` opens Google in a Chrome Custom Tab with the iOS OAuth client (PKCE), redirect `com.googleusercontent.apps.<id>:/oauth2redirect` (scheme set in `app/build.gradle`). If GOOGLE_IOS_CLIENT_ID ever changes, change it there too. Apple sign-in is iPhone only.
- Push: create a Firebase project, add an Android app `app.footballliveduel`, put `google-services.json` in `android/app/`, and put the service account JSON in Vercel as `FCM_SERVICE_ACCOUNT`. The app only asks for notifications on Android once the server has that key (`/api/push` answers `android: true`).
- Safe areas: Capacitor injects `--safe-area-inset-*`; the CSS uses `max(env(...), var(--safe-area-inset-...))` so old Android WebViews also get the right top/bottom space.
- Release: Build > Generate Signed App Bundle (.aab). Keep the upload keystore file and its passwords safe and private (never in git). Raise `versionCode` in `android/app/build.gradle` for every new upload.

## Avatar, coins and shop (Dec 5)
- Coins: `coins:<pid>` in Redis. Earned by playing online duels (+20, +30 win, +10 draw), daily bonus (+10), welcome gift (200). Other code gives coins with `addCoins(redis, pid, n, why)` from `api/_coins.js`.
- Coins only buy looks (kits, hair, frames, badges, celebrations, emotes), never points or power-ups.
- Two currencies (Dec 7): 🪙 coins are earned only and are the only way to open packs; 💎 gems (`gems:<pid>`, `addGems` in `api/_coins.js`) are the paid currency, plus a few from the season pass. Gems buy exclusive looks (catalog price `-2` + gem price) and the season pass premium track for the current season (`action:'passgems'`), never packs. Money never buys coins, so money can never pay for something random (Belgium etc.).
- Buying gems with money (Dec 20, store launch): Apple StoreKit 2 + Google Play Billing through the `@capgo/native-purchases` plugin (`NATIVE.buyGems` in `native.js`). 5 consumable products, same ids in both stores: `fld.gems.100` 0,99 €, `fld.gems.550` 4,99 €, `fld.gems.1200` 9,99 €, `fld.gems.2500` 19,99 €, `fld.gems.6500` 49,99 € (`GEM_OFFERS` in `api/shop.js`). The server checks every purchase (Apple's signature, or Google's Play Developer API), gives the gems once, then the app finishes / consumes it; a purchase interrupted before delivery is sent again on the next launch. Vercel: `APPLE_IAP=on` (+ `APPLE_BUNDLE_ID` if not `app.footballliveduel`) and `GOOGLE_IAP=on` + `GOOGLE_PLAY_SA` (service account JSON key) + `ANDROID_PACKAGE` if not `app.footballliveduel`. Turn them on only when the store build with the plugin is approved: builds without the plugin never show any purchase. Xcode: add the In-App Purchase capability. 5 one-time GEM- test codes (1,000 gems each) are listed on /admin.html (website only).
- The only premium is the season pass premium (Dec 21): 300 gems, or a one-time FLD- code typed in the Shop code field on the website (hash field `gp` of `sp:<pid>:<month>`). The old Premium plan is gone; accounts that still had some (`premium` / `premiumUntil`) get the premium pass of the season by themselves (`passState` in `api/_season.js`). Duel of the day pays coins + 30 / 20 / 10 gems.
- Packs with gems (paid loot boxes): off in production until `GEM_PACKS=on` in Vercel (always on for testers and preview deploys). Rules in `lootRule()` (`api/_coins.js`): 18+ only (birth year asked once, key `by:<pid>`), blocked countries from `LOOTBOX_BLOCK` (default `BE,BR,CN`; any of account / IP / phone language region / time zone country), odds per rarity and per item, duplicates paid back in coins. Under 18: max 1,200 gems bought per month (`gbm:<pid>:<YYYY-MM>`), checked by `iapok` before StoreKit. If `NATIVE.storeCountry` (App Store storefront) is added later, it joins the country check. Get a lawyer's OK before turning it on.
- Free store launch (Dec 7): `FLD_APP_PAYMENTS` at the top of `native.js` is the one switch for money in the iPhone / Android app. While `false` the app shows no Buy gems / coming soon button, no FLD-/COIN-/GEM- code fields. Set it to `true` in the build that ships in-app purchases. The website keeps everything, codes included.

## Packs, held objects, streak fire and rewarded ad (Dec 6)
- Packs (Locker > Packs): Bronze 100 coins or 10 gems (1 item), Silver 250 or 25 (3 items), Gold 500 or 50 (3 items). Each item is drawn on its own with the odds shown on the pack (`PACKS` in `api/_coins.js`, Apple asks for the odds to be shown). Duplicates are paid back in coins. Pack-only items have price `-1` in the catalog. Cosmetic only.
- Objects the full-body avatar holds (`ob` in the look): flag, scarf, trophy, flare, camera...
- `avatar3d-extra.js` (Dec 22, loaded right after `avatar3d.js`): the 22 celebrations, and the newer objects, costumes and emotes. A costume says which accessories can't be worn with it (`noHat`, `noEye`, `noNeck`...); the Changing room shows those greyed with 🚫 (`FLD3D.fits`).
- `avatar3d-jan.js` (January 2027, loaded right after `avatar3d-extra.js`): 9 costumes and 9 objects, each with its own small animation. It uses the drawing helpers that `avatar3d-extra.js` puts in `FLD3D.kit`. An object also needs its flat drawing in `holdArt` (avatar.js): it is the shop tile and the 2D fallback.
- `avatar3d-fem.js` (Dec 27, loaded right after `avatar3d-jan.js`): 8 female costumes. The female base character is `fm: 1` in the look (Changing room > Face, free for everyone); a costume with `fm: 1` always has the female face. Her silhouette comes from `femShape` in `avatar3d.js` and applies under every costume; put `noShape: 1` on a costume whose body is an object.
- `avatar3d-star.js` (Dec 27, loaded right after `avatar3d-fem.js`): 6 costumes of the premium season pass, a star look (end of the premium row) and a first look (the moment premium is open) for January, February and March 2027. Each is given in its own month only: `PASS_LOOKS` in `api/_season.js`, `PASS_MONTH` in `avatar.js`, price -5 in `api/_coins.js` (never in packs or the shop). April needs new ones. With premium, XP counts 25% more on the premium row only: the free row pays coins, and money must never bring coins.
- Win streak fire: 3 online wins in a row = red fire, 5 = blue, 10 = rainbow. Uses the profile `streak` (a draw or a loss resets it). Sent with the seat look as `st`.
- Optional videos (reward ads, Dec 27): built but OFF. Switch: Admin > Urgence > "Vidéos facultatives" (`+ads` in the `sw` key, `OPTIN` in `api/_control.js`). While off, no button shows and the server refuses the coins (`adx2`, `jad`, `adshop`). Three places, never imposed: after an online duel (its coins once more, 60 at most, `AD_DUEL_MAX` in `api/_tier.js`, once per duel), after keep-ups (that run's coins ×2), Shop > Packs (20 coins, 3 a day, `AD_SHOP` in `api/shop.js`, key `as:<pid>:<day>`). Only in the phone apps: AdMob has no videos for websites. Testers (`canTest`) get a test video.
  - Player: `native.js` part 5, plugin `@capacitor-community/admob` pinned to 8.2.1 (8.3 and later add a second 15 MB native library we don't use; 9 needs Capacitor 9). Google's code only starts at the player's first tap: consent window (Europe), then the video. Ads are non-personalised, and under 18 / unknown age is reported to Google.
  - The server can't see the video itself, it trusts the app and limits by count. If someone cheats, add AdMob's server-side verification.
  - `privacy.html` has both texts (`data-ads="off"` / `"on"`) and shows the one that matches the switch.
  - To turn on: 1. AdMob account, one app per store, one Rewarded ad unit each. 2. AdMob > Blocking controls: block gambling, dating, alcohol (13+ players). 3. AdMob > Privacy & messaging: publish the European message. 4. The two app ids (with `~`) in `ios/App/App/Info.plist` and `AndroidManifest.xml`, the two ad unit ids (with `/`) in `ADMOB` in `native.js`. 5. `npm install`, `npx cap sync`, new store build. 6. Update the App Store privacy answers and Google Play "Contains ads" + Data safety. 7. AdMob gives the content of `app-ads.txt`: put it at the root of the site. 8. Tell players (Admin > Message), change the date on privacy.html, then switch on.

## Stats, crash alerts, admin and guided first duel (Dec 5)
- `stats.js` + `api/ping.js`: anonymous usage stats (no cookie, no id on the phone): screens seen and duel steps (open → match → draft → live → result), counted per Paris day in Redis `st:<day>:*`, kept 120 days. Only the real site counts (set `localStorage fld.statsdev=1` to test elsewhere).
- Crash alerts: errors in the app go to `api/ping.js` (list `errs`, last 200) and send an email to `GMAIL_USER` the first time a kind of error appears in 24 h (max 12 emails a day).
- `/admin.html#key=…` (same key as the codes page, `api/_admin.js`): Stats, Bugs, chat reports, players with coins/Elo, season pass and coin codes. Data from `api/admin.js` (read-only).
- Admin tab Duels en direct (Dec 26): `admin-duels.js` + `api/_duels.js`. Matches with online duels going on, then the duels of a match (50 at a time, search by username), then one duel in detail, with points worked out by the server only for the page on screen. Duels against the computer are played on the phone: the app's "I'm here" message (`stats.js`, every 4 minutes) says on which match, so the tab shows how many people per match and their usernames, for 15 minutes. And a message signed "Live Duel · Admin" in the chat of one duel or of all duels of a match. The players' own messages are never sent to this page.
- `tutorial.js`: on the very first launch, a guided practice duel vs the computer (finger + ring, 2–3 words). Replay from Rules › Guided duel.
- Fonts are served from `/fonts` (no request to Google).
