// Football Live Duel: extras that only run inside the iPhone / Android app (Capacitor).
// On the website this file does nothing (window.NATIVE stays null), so the site works exactly as before.
// What it adds in the app:
// - Stay signed in for good: the sign-in and important settings are also saved in the phone's own app storage
//   (Capacitor Preferences). iOS can clear a web page's storage; if that happens they are put back on the next launch.
// - Native vibrations (Haptics), the iPhone share sheet, the native splash screen hand-off.
// - Sign in with Apple and Google in a secure system window (Google's web button can't work inside an app).
// - Push notifications: ask permission after sign-in, send this phone's token to /api/push, open the duel on tap.
// - Live Activity of an online duel (Lock Screen + Dynamic Island), the red number on the app icon,
//   and the quick actions when you long-press the icon (Dec 14, iPhone only, needs the new app build).
// PAYMENTS (Dec 7): the ONE switch for everything about money in the iPhone / Android app. While false, the app shows
// no purchase screen at all: no Buy gems, no "coming soon" button, no FLD-/COIN-/GEM- code fields, no test ad
// (Apple 3.1.1 + 2.1, Google Play billing). Earned coins, packs with coins and the free season pass keep working.
// Dec 20 (store launch with gem purchases): true. Payments still only show in an app build that has the in-app purchase
// plugin (@capgo/native-purchases) AND when the server has turned that store on (APPLE_IAP / GOOGLE_IAP in Vercel), so
// builds already on phones (no plugin) keep showing nothing. Codes never show in the app (website only).
var FLD_APP_PAYMENTS = true;
window.FLDPayUI = function () { return !window.NATIVE || !!window.NATIVE.payments; };
(function () {
  var C = window.Capacitor;
  window.NATIVE = null;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var plat = C.getPlatform();
  // The app loads the live website, which doesn't bundle @capacitor/core, so window.Capacitor has no registerPlugin there.
  // Talk to the native plugins directly through the bridge (nativePromise / nativeCallback), like @capacitor/core does.
  var P = function (n) {
    if (typeof C.registerPlugin === 'function') { try { return C.registerPlugin(n); } catch (e) {} }
    if (typeof C.nativePromise !== 'function') return null;
    return new Proxy({}, { get: function (_, m) {
      if (m === 'then' || typeof m !== 'string') return undefined;
      if (m === 'addListener') return function (ev, cb) {
        C.nativeCallback(n, 'addListener', { eventName: ev }, function (data, err) { if (!err) cb(data); });
        return Promise.resolve({ remove: function () {} });
      };
      return function (o) { return C.nativePromise(n, m, o || {}); };
    } });
  };
  var Prefs = P('Preferences'), Splash = P('SplashScreen'), Hap = P('Haptics'), Share = P('Share'), Push = P('PushNotifications'),
      Auth = P('NativeAuth'), FS = P('Filesystem');
  var root = document.documentElement;
  root.classList.add('native', 'native-' + plat);
  // No zoom when tapping a text field, no pinch zoom: the app should feel like an app, not a web page
  var vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.setAttribute('content', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');

  // ---------- 1. Keep the sign-in and settings safe ----------
  var KEEP = /^fld\.(me|acct|names|history|online|active|duels|pjoin|onboarded|blocked|vib|lang|sound|music|muteAll|mode|np|push|pushAsk|tutDone|wpk)$/;
  var LS = window.localStorage, SP = Storage.prototype, set0 = SP.setItem, rm0 = SP.removeItem;
  var safe = function (p) { if (p && p.catch) p.catch(function () {}); };
  if (Prefs) {
    SP.setItem = function (k, v) { set0.call(this, k, v); if (this === LS && KEEP.test(k)) safe(Prefs.set({ key: k, value: String(v) })); };
    SP.removeItem = function (k) { rm0.call(this, k); if (this === LS && KEEP.test(k)) safe(Prefs.remove({ key: k })); };
    Prefs.keys().then(function (r) {
      var keys = (r.keys || []).filter(function (k) { return KEEP.test(k); }), lost = false, acct0 = LS.getItem('fld.acct');
      return Promise.all(keys.map(function (k) {
        return Prefs.get({ key: k }).then(function (v) {
          if (v && v.value != null && LS.getItem(k) == null) { set0.call(LS, k, v.value); if (k === 'fld.me' || k === 'fld.acct') lost = true; }
          // Dec 10: the page may have started signed out and written something else before this backup was read.
          // A saved account sign-in always wins over a page that is not signed in.
          else if (k === 'fld.me' && v && v.value != null && LS.getItem(k) !== v.value && acct0 == null && keys.indexOf('fld.acct') >= 0) { set0.call(LS, k, v.value); lost = true; }
        });
      })).then(function () {
        // Back up what this phone already has (first launch of this version)
        for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (KEEP.test(k) && keys.indexOf(k) < 0) safe(Prefs.set({ key: k, value: LS.getItem(k) })); }
        // The page started without its sign-in (iOS had cleared it): reload once with everything back
        if (lost && !sessionStorage.getItem('fld.restored')) { sessionStorage.setItem('fld.restored', '1'); location.reload(); }
      });
    }).catch(function () {});
  }
  var get = function (k) { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } };

  // ---------- 2. Splash, vibrations, share sheet ----------
  function hideSplash() { if (Splash) safe(Splash.hide({ fadeOutDuration: 250 })); }
  addEventListener('load', function () { setTimeout(hideSplash, 150); });
  // ms is what the web version passes to navigator.vibrate: a number or a pattern
  function buzz(ms) {
    if (!Hap) return;
    var total = Array.isArray(ms) ? ms.reduce(function (a, b) { return a + b; }, 0) : Number(ms) || 0;
    if (Array.isArray(ms) && ms.length >= 3 && total >= 250) return safe(Hap.notification({ type: 'SUCCESS' }));
    if (Array.isArray(ms) && ms.length >= 3) return safe(Hap.notification({ type: 'WARNING' }));
    safe(Hap.impact({ style: total >= 100 ? 'HEAVY' : total >= 35 ? 'MEDIUM' : 'LIGHT' }));
  }
  // o = {text, url, title} or {file: Blob, name}
  function share(o) {
    if (!Share) return Promise.reject(new Error('no share'));
    if (o.file && FS) {
      return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = ko; r.readAsDataURL(o.file); })
        .then(function (b64) { return FS.writeFile({ path: o.name || 'football-live-duel.png', data: b64, directory: 'CACHE' }); })
        .then(function (w) { return Share.share({ files: [w.uri] }); });
    }
    return Share.share({ title: o.title, text: o.text, url: o.url, dialogTitle: o.title });
  }
  var cancelled = function (e) { return !!e && (e.code === 'CANCELED' || /cancel/i.test(String(e.message || e))); };

  // ---------- 3. Sign in with Apple / Google ----------
  var b64u = function (bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var rnd = function (n) { return b64u(crypto.getRandomValues(new Uint8Array(n))); };
  // Returns what /api/account needs to finish the sign-in, or null if the person closed the window
  function google(cid) {
    var rev = cid.split('.').reverse().join('.'), redirect = rev + ':/oauth2redirect', ver = rnd(32), state = rnd(16);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)).then(function (h) {
      var url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cid, redirect_uri: redirect, response_type: 'code',
        scope: 'openid email profile', code_challenge: b64u(new Uint8Array(h)), code_challenge_method: 'S256', state: state, prompt: 'select_account' });
      return Auth.web({ url: url, scheme: rev });
    }).then(function (r) {
      var q = new URL(r.url).searchParams;
      if (q.get('error') || q.get('state') !== state || !q.get('code')) throw new Error('Google sign-in did not work. Try again.');
      return { action: 'googlecode', code: q.get('code'), verifier: ver, redirect: redirect };
    }).catch(function (e) { if (cancelled(e)) return null; throw e; });
  }
  function apple() {
    return Auth.apple().then(function (r) { return { action: 'apple', identityToken: r.identityToken, authorizationCode: r.authorizationCode || '', name: r.name || '' }; })
      .catch(function (e) { if (cancelled(e) || /1001/.test(String(e.message))) return null; throw new Error('Apple sign-in did not work. Try again.'); });
  }

  // ---------- 4. Push notifications ----------
  var post = function (body) { return fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); };
  var lang = function () { var ok = ['fr', 'en', 'es', 'de', 'it'], l = get('fld.lang'); if (ok.indexOf(l) < 0) l = (navigator.language || 'en').slice(0, 2); return ok.indexOf(l) >= 0 ? l : 'en'; };
  var pushCfg = null;
  // on = notifications work on THIS phone: iPhone needs the APNs keys on the server, Android needs Firebase (FCM).
  // Never register on Android without it: the app was built without Firebase then and would crash.
  function pushOn() { return pushCfg ? Promise.resolve(pushCfg) : fetch('/api/push').then(function (r) { return r.json(); }).then(function (c) {
    if (plat === 'android') c.on = !!c.android; else if (c.ios != null) c.on = !!c.ios;
    pushCfg = c; return c; }).catch(function () { return { on: false }; }); }
  // ask = show Apple's "Allow notifications?" window if the person hasn't answered yet
  function pushSetup(ask) {
    if (!Push || !get('fld.me') || !get('fld.acct')) return Promise.resolve(false);
    return pushOn().then(function (c) {
      if (!c.on) return false;
      return Push.checkPermissions().then(function (p) {
        if (p.receive === 'granted') return p;
        if (ask && /prompt/.test(p.receive)) return Push.requestPermissions();
        return p;
      }).then(function (p) { if (p.receive !== 'granted') return false; return Push.register().then(function () { return true; }); });
    }).catch(function () { return false; });
  }
  // true = the person has never answered the phone's own "Allow notifications?" window, so we can still ask
  function pushAskable() {
    if (!Push || !get('fld.me') || !get('fld.acct')) return Promise.resolve(false);
    return pushOn().then(function (c) { return c.on ? Push.checkPermissions().then(function (p) { return /prompt/.test(p.receive); }) : false; }).catch(function () { return false; });
  }
  if (Push) {
    Push.addListener('registration', function (t) {
      var me = get('fld.me'); if (!me || !t || !t.value) return;
      set0.call(LS, 'fld.push', JSON.stringify(t.value));
      safe(post({ action: 'register', id: me.id, token: me.token, dev: t.value, lang: lang() }));
    });
    // Tapped a notification: open what it is about (a duel, the friends page, the match list)
    Push.addListener('pushNotificationActionPerformed', function (a) {
      var d = (a && a.notification && a.notification.data) || {}, h = String(d.h || '');
      var go2 = function () {
        if (/^#duel-[a-z0-9]{8}$/.test(h)) { if (location.hash === h) history.replaceState(null, '', location.pathname); location.hash = h; }
        else if (h === '#friends' && window.FLDApp) window.FLDApp.go('friends');
        else if (window.FLDApp) window.FLDApp.go('home');
      };
      if (document.readyState === 'complete') setTimeout(go2, 300); else addEventListener('load', function () { setTimeout(go2, 600); });
    });
    // Already signed in and allowed before: refresh this phone's token (it can change)
    addEventListener('load', function () { setTimeout(function () { pushSetup(false); }, 2500); });
  }
  function pushSignOut(me) {
    var dev = get('fld.push');
    if (me && dev) safe(post({ action: 'unregister', id: me.id, dev: dev }));
    if (Push) safe(Push.unregister());
    badge(0);
  }

  // ---------- 5. Optional videos (reward ads): Google AdMob via @capacitor-community/admob ----------
  // Nothing here runs until the videos are switched on (Admin > Urgence) AND the player taps a "Watch an ad" button: before that
  // Google's code is asleep in the app and sends nothing. Ads are never personalised (npa), so no iPhone tracking question.
  // Put the two "rewarded" ad unit ids here (AdMob > Apps > Ad units). Empty = no video, except Google's test video for testers.
  var ADMOB = { ios: '', android: '' };
  var AD_TEST = { ios: 'ca-app-pub-3940256099942544/1712485313', android: 'ca-app-pub-3940256099942544/5224354917' };
  var hasAdMob = !!(C.isPluginAvailable && C.isPluginAvailable('AdMob')), Ad = hasAdMob ? P('AdMob') : null, adReady = null, adEnd = null, adWon = false;
  // The consent window Google asks for in Europe (only shown there, and only once), then the start of the ad service.
  // minor = under 18 or age unknown: no consent window, and Google only sends ads made for that age.
  function adStart(minor) {
    if (adReady) return adReady;
    adReady = Ad.requestConsentInfo({ tagForUnderAgeOfConsent: !!minor }).then(function (i) {
      return i.status === 'REQUIRED' && i.isConsentFormAvailable ? Ad.showConsentForm() : i;
    }).then(function (i) {
      LS.setItem('fld.adpriv', JSON.stringify(i.privacyOptionsRequirementStatus === 'REQUIRED'));
      if (!i.canRequestAds) throw new Error('no consent');
      Ad.addListener('onRewardedVideoAdReward', function () { adWon = true; });
      Ad.addListener('onRewardedVideoAdDismissed', function () { if (adEnd) adEnd(adWon); });
      Ad.addListener('onRewardedVideoAdFailedToShow', function () { if (adEnd) adEnd(null); });
      return Ad.initialize({ initializeForTesting: !ADMOB[plat], tagForUnderAgeOfConsent: !!minor, maxAdContentRating: 'ParentalGuidance' });
    });
    adReady.catch(function () { adReady = null; }); // no network, or no choice made: asked again at the next tap
    return adReady;
  }
  // Resolves true (watched to the end), false (closed before the end) or null (no video to show).
  // The plugin only answers showRewardVideoAd when the reward is won, never when the player closes early: the events tell the end.
  function rewardedAd(minor) {
    return adStart(minor).then(function () { return Ad.prepareRewardVideoAd({ adId: ADMOB[plat] || AD_TEST[plat], isTesting: !ADMOB[plat], npa: true }); })
      .then(function () {
        return new Promise(function (done) {
          adWon = false; adEnd = function (r) { adEnd = null; done(r); };
          Ad.showRewardVideoAd().catch(function () { if (adEnd) adEnd(null); });
        });
      }).catch(function () { return null; });
  }
  // Settings > Ad choices: opens Google's consent window again (it must stay reachable where it was shown)
  function adPrivacy() { return Ad.requestConsentInfo({}).then(function () { return Ad.showPrivacyOptionsForm(); }).catch(function () {}); }

  // ---------- 6. Buying gems (Dec 20): Apple StoreKit 2 / Google Play Billing via @capgo/native-purchases ----------
  // Purchases stay unfinished until our server has checked them and given the gems; then the app finishes them.
  // If the app is closed in between, pendingGems() finds them on the next launch and they are sent again (given once).
  var IAP = C.isPluginAvailable && C.isPluginAvailable('NativePurchases') ? P('NativePurchases') : null, iapReady = null;
  function iapInit() { if (!iapReady) iapReady = IAP.configure({ autoFinishTransactions: false }).catch(function () {}); return iapReady; }
  // Apple wants a UUID for the buyer's account: made from the player id, so a purchase is tied to one account
  function uuidOf(pid) {
    if (!pid || !window.crypto || !crypto.subtle) return Promise.resolve(undefined);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('fld:' + pid)).then(function (h) {
      var x = Array.from(new Uint8Array(h)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      return x.slice(0, 8) + '-' + x.slice(8, 12) + '-4' + x.slice(13, 16) + '-a' + x.slice(17, 20) + '-' + x.slice(20, 32);
    }).catch(function () { return undefined; });
  }
  function proof(t) {
    return plat === 'ios' ? { product: t.productIdentifier, jws: t.jwsRepresentation, tx: t.transactionId }
      : { product: t.productIdentifier, ptoken: t.purchaseToken || t.transactionId };
  }
  // Resolves the proof to send to /api/shop {action:'iap'}, or null if the player cancelled
  function buyGems(product, pid) {
    return iapInit().then(function () { return uuidOf(pid); }).then(function (u) {
      var o = { productIdentifier: product, productType: 'inapp', quantity: 1, isConsumable: false, autoAcknowledgePurchases: false };
      if (u) o.appAccountToken = u;
      return IAP.purchaseProduct(o);
    }).then(function (t) { return t && (t.jwsRepresentation || t.purchaseToken || t.transactionId) ? proof(t) : null; },
      function (e) { if (cancelled(e)) return null; throw e; });
  }
  // After the server said OK: Apple finish (else it comes back every launch). Google: the server consumed it; this is a backup.
  function doneGems(p) {
    if (!p) return Promise.resolve();
    return (plat === 'ios' ? IAP.finishTransaction({ transactionId: p.tx }) : IAP.consumePurchase({ purchaseToken: p.ptoken })).catch(function () {});
  }
  function pendingGems() {
    return iapInit().then(function () { return IAP.getUnfinishedTransactions(); }).then(function (r) {
      return ((r && r.transactions) || []).filter(function (t) { return /^fld\.gems\./.test(t.productIdentifier || ''); }).map(proof);
    }).catch(function () { return []; });
  }
  // The store's own price text for each bundle, in the player's currency ({ 'fld.gems.100': '0,99 €' })
  function gemPrices(ids) {
    return iapInit().then(function () { return IAP.getProducts({ productIdentifiers: ids, productType: 'inapp' }); }).then(function (r) {
      var o = {}; ((r && r.products) || []).forEach(function (p) { if (p.identifier) o[p.identifier] = p.priceString; }); return o;
    }).catch(function () { return {}; });
  }

  // Store country (App Store storefront / Play country) joins the paid-pack country check (it can only add a block)
  var A3 = { BEL: 'BE', BRA: 'BR', CHN: 'CN', NLD: 'NL' };
  if (IAP) iapInit().then(function () { return IAP.getStorefront(); }).then(function (r) {
    var c = String((r && r.countryCode) || '').toUpperCase(); c = A3[c] || (c.length === 2 ? c : '');
    if (c && window.NATIVE) window.NATIVE.storeCountry = c;
  }).catch(function () {});

  // ---------- 7. Live Activity, icon badge, quick actions (Dec 14) ----------
  // Our "LiveDuel" plugin (ios/App/App/LiveDuel.swift). An older app build doesn't have it: every call just fails quietly.
  var LD = plat === 'ios' ? P('LiveDuel') : null;
  var tr = function (s) { return window.FLDSettings ? window.FLDSettings.t(s) : s; };
  var badgeN = -1;
  function badge(n) { n = Math.max(0, n | 0); if (!LD || n === badgeN) return; badgeN = n; safe(LD.setBadge({ n: n })); }
  // Long-press on the icon: labels in the app's language, set again each time the app comes back
  function shortcuts() {
    if (!LD) return;
    safe(LD.setShortcuts({ items: [
      { type: 'find', title: tr('Find an opponent'), icon: 'person.2.fill' },
      { type: 'duels', title: tr('My duels'), icon: 'list.bullet.rectangle' }
    ] }));
  }
  // A quick action or a tap on the Live Activity: index.html opens the right screen ('find', 'duels', 'duel:<code>')
  function takeLink() {
    if (!LD) return;
    LD.takeLink().then(function (r) {
      var a = r && r.a; if (!a) return;
      var fire = function () { dispatchEvent(new CustomEvent('fld-link', { detail: a })); };
      if (document.readyState === 'complete') setTimeout(fire, 300); else addEventListener('load', function () { setTimeout(fire, 700); });
    }).catch(function () {});
  }
  if (LD) {
    safe(LD.addListener('link', takeLink));
    // With the paid Apple account, iOS gives each Live Activity its own push address: the server uses it
    // to move the scores on the Lock Screen while the app is closed (api/push.js 'latoken')
    safe(LD.addListener('laToken', function (t) {
      var me = get('fld.me'); if (!me || !t || !t.token || !t.code) return;
      safe(post({ action: 'latoken', id: me.id, token: me.token, code: t.code, lat: t.token, lang: lang() }));
    }));
    addEventListener('load', function () { setTimeout(function () { shortcuts(); takeLink(); }, 400); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { shortcuts(); takeLink(); } });
  }
  var la = LD ? {
    start: function (o) { return LD.laStart(o).catch(function () { return { ok: false }; }); },
    update: function (code, state) { return LD.laUpdate({ code: code, state: state }).catch(function () { return { ok: false }; }); },
    end: function (code, state) { safe(LD.laEnd({ code: code || '', state: state })); }
  } : null;

  window.NATIVE = { platform: plat, buzz: buzz, share: share, hideSplash: hideSplash, google: google, apple: apple,
    pushOn: pushOn, pushSetup: pushSetup, pushAskable: pushAskable, pushSignOut: pushSignOut, pushPost: post, rewardedAd: Ad ? rewardedAd : null, adReal: !!ADMOB[plat], adPrivacy: Ad ? adPrivacy : null,
    payments: FLD_APP_PAYMENTS && !!IAP,
    buyGems: IAP ? buyGems : null, doneGems: doneGems, pendingGems: IAP ? pendingGems : null, gemPrices: IAP ? gemPrices : null,
    badge: badge, la: la };
})();
