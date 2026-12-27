// Shows privacy.html / terms.html in the app's language (Settings), or the one picked on the page.
(function(){
  var ok={fr:1,en:1,es:1,de:1,it:1},h=location.hash.slice(1),l=null;
  var titles=JSON.parse(document.body.dataset.titles||'{}');
  try{l=JSON.parse(localStorage.getItem('fld.lang'))}catch(e){}
  if(!ok[l])l=(navigator.language||'en').slice(0,2).toLowerCase();
  function show(x){if(!ok[x])x='en';['fr','en','es','de','it'].forEach(function(k){document.getElementById(k).hidden=k!==x});
    document.documentElement.lang=x;document.querySelectorAll('.lang a').forEach(function(a){a.setAttribute('aria-current',a.dataset.l===x?'true':'false')});
    document.querySelectorAll('.other a').forEach(function(a){a.href=a.getAttribute('href').split('#')[0]+'#'+x});
    if(titles[x])document.title=titles[x]+' · Football Live Duel'}
  // The page always says what is true now: the optional ad videos are off until switched on (Admin > Urgence)
  if(document.querySelector('[data-ads]'))fetch('/api/ping',{cache:'no-store'}).then(function(r){return r.json()}).then(function(b){
    if((b.on||[]).indexOf('ads')<0)return;
    document.querySelectorAll('[data-ads]').forEach(function(e){e.hidden=e.dataset.ads!=='on'})}).catch(function(){});
  // #fr-rights style anchors open the right language and jump to the section
  var lh=h.split('-')[0];
  show(ok[lh]?lh:l);
  addEventListener('load',function(){var t=h.length>2&&document.getElementById(h);setTimeout(function(){if(t)t.scrollIntoView();else scrollTo(0,0)},50)});
  addEventListener('hashchange',function(){var x=location.hash.slice(1),y=x.split('-')[0];if(ok[y]){show(y);if(x.length<=2)scrollTo(0,0)}});
})();
