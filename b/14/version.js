// Kleine Marke oben rechts: welche Version läuft, wie viele Bilder pro Sekunde, und ein Knopf zum sicheren Neuladen.
//
// Die Versionsnummer vergibt der Publish-Workflow: jede veröffentlichte Fassung liegt in einem eigenen Ordner b/<Nummer>/,
// und index.html zeigt genau auf einen davon. Alte Dateien im Zwischenspeicher des Browsers können so nie zu einer
// neuen Seite geladen werden. Die Nummer liest dieses Skript aus seiner eigenen Adresse; build.json im Hauptordner
// nennt die neuste veröffentlichte Nummer.
// Lokal (npm start) gibt es keine Nummer, die Marke zeigt «lokal». Mit ?still=1 (Testbilder) erscheint sie nicht.
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  if (q.has('still')) return;

  // Nach einem Neuladen über den Knopf die Zusätze v und t wieder aus der Adresse nehmen.
  if (q.has('t') && q.has('v')) {
    q.delete('t'); q.delete('v');
    var rest = q.toString();
    try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) { /* ohne Belang */ }
  }

  var src = (document.currentScript && document.currentScript.src) || '';
  var m = src.match(/\/b\/(\d+)\//);
  var eigen = m ? +m[1] : 0;                                   // 0 = nicht veröffentlicht
  var wurzel = m ? src.slice(0, m.index + 1) : '';             // Ordner der Seite, mit Schrägstrich am Ende
  var neuste = 0, fps = 0;
  var meldung = '', meldungBis = 0;                            // «lädt …» oder «kein Netz» stehen kurz anstelle von Nummer und Bildrate

  // Klein und am Rand: Die Trefferfläche (44 px hoch) reicht unsichtbar über das Feld hinaus und endet, wo der grosse Grundriss beginnt.
  var css = document.createElement('style');
  css.textContent =
    '#version{position:fixed;z-index:30;right:max(4px,env(safe-area-inset-right));top:calc(max(12px,env(safe-area-inset-top)) + 28px);margin:0;padding:12.5px 8px;border:0;background:none;' +
    'font:600 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.03em;color:#e8ebf2;cursor:pointer;' +
    '-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
    '#version span{display:block;padding:4px 7px;border-radius:9px;background:rgba(7,11,22,.75);white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '#version.neu span{color:#ffb454;box-shadow:0 0 0 1px rgba(255,180,84,.55)}' +
    '#version:focus-visible span{outline:2px solid #ffb454;outline-offset:1px}';
  document.head.appendChild(css);

  var knopf = document.createElement('button');
  knopf.id = 'version'; knopf.type = 'button';
  var text = document.createElement('span');
  knopf.appendChild(text);
  (document.body || document.documentElement).appendChild(knopf);

  function melde(t, ms) {
    meldung = t; meldungBis = Date.now() + ms;
    zeige();
    setTimeout(zeige, ms + 20);
  }
  function zeige() {
    if (meldung && Date.now() < meldungBis) {
      if (text.textContent !== meldung) { text.textContent = meldung; knopf.setAttribute('aria-label', meldung); }
      return;
    }
    meldung = '';
    var neu = eigen && neuste > eigen;
    var v = !eigen ? 'lokal' : neu ? 'V' + eigen + ' → V' + neuste : 'V' + eigen;
    var t = v + (fps ? ' · ' + fps + ' fps' : '') + ' ↻';
    if (text.textContent !== t) text.textContent = t;
    knopf.classList.toggle('neu', !!neu);
    knopf.setAttribute('aria-label', (neu ? 'Neue Version ' + neuste + ' laden' : 'Seite neu laden, ohne Zwischenspeicher') +
      '. Es läuft ' + (eigen ? 'Version ' + eigen : 'die lokale Fassung') + (fps ? ' mit ' + fps + ' Bildern pro Sekunde' : '') + '.');
  }

  // Fragt die neuste veröffentlichte Nummer ab, am Zwischenspeicher vorbei.
  function frage() {
    if (!eigen) return Promise.resolve(null);
    return fetch(wurzel + 'build.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (b) { if (b && b.nr > 0) { neuste = b.nr; zeige(); } return b; })
      .catch(function () { return null; });
  }

  // Lädt die Seite unter einer neuen Adresse: so kommt index.html sicher frisch vom Server. Veröffentlicht zuerst nachsehen, ob der Server
  // antwortet: Ohne Netz stünde sonst die Fehlerseite des Browsers an der Stelle der laufenden App. Jede Antwort genügt, auch eine 404.
  function neuLaden(nr) {
    var u = new URL(location.href);
    u.searchParams.set('v', String(nr || eigen || 'lokal'));
    u.searchParams.set('t', Date.now().toString(36));
    location.replace(u.href);
  }
  var wartet = false;
  knopf.addEventListener('click', function () {
    if (wartet) return;
    melde('lädt …', 10000);
    if (!eigen) { neuLaden(0); return; }
    wartet = true;
    var abbruch = new AbortController(), frist = setTimeout(function () { abbruch.abort(); }, 5000);
    fetch(wurzel + 'build.json?t=' + Date.now(), { cache: 'no-store', signal: abbruch.signal })
      .then(function (r) { return r.json().then(function (b) { return b && b.nr; }, function () { return 0; }); })
      .then(neuLaden, function () { melde('kein Netz', 2500); })
      .then(function () { clearTimeout(frist); wartet = false; });
  });

  // Bilder pro Sekunde: gezählt werden die Bildwechsel des Browsers, gemittelt über eine halbe Sekunde.
  var n = 0, seit = 0;
  function bild(jetzt) {
    if (!seit) seit = jetzt;
    n++;
    if (jetzt - seit >= 500) {
      var neuFps = Math.round(n * 1000 / (jetzt - seit));
      n = 0; seit = jetzt;
      if (neuFps !== fps) { fps = neuFps; zeige(); }
    }
    requestAnimationFrame(bild);
  }
  requestAnimationFrame(bild);

  zeige();
  frage();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { n = 0; seit = 0; frage(); }
  });
  setInterval(function () { if (document.visibilityState === 'visible') frage(); }, 120000);
})();
