// Entschlüsselt, was die Seite lädt. Ohne Schlüssel lässt er jede Anfrage durch, dann erscheint das Tor (index.html).
//
// Der Schlüssel liegt in IndexedDB und lässt sich nicht auslesen (nicht extrahierbar). Entschlüsseltes geht nur als Antwort an die Seite,
// nie in einen Speicher: Was der Browser zwischenspeichert, ist die verschlüsselte Datei aus dem Netz.
// Aufbau der Dateien: 12 Byte IV, Geheimtext, 16 Byte Prüfsumme (AES-256-GCM); mit beglaubigt ist der Name: der Pfad im Ordner des Builds,
// für die App-Seite «/app.html», für die Probe «/probe» (tools/schutz.js, name()).
'use strict';
const WURZEL = new URL('./', self.location.href), MARKE = 'schutz-1:', PROBE = 'schutz-probe';
const ARTEN = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', webmanifest: 'application/manifest+json', wasm: 'application/wasm', md: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8',
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif',
  woff2: 'font/woff2', woff: 'font/woff', glb: 'model/gltf-binary', ktx2: 'image/ktx2', mp3: 'audio/mpeg', ogg: 'audio/ogg', mp4: 'video/mp4'
};

/* ---------- Ablage: ein Eintrag «schluessel», dazu «hinweis», wenn der Schlüssel nicht mehr passt ---------- */
const warte = r => new Promise((gut, schlecht) => { r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); });
async function ablage(tu, art) {
  const o = indexedDB.open('schutz:' + WURZEL.pathname, 1);
  o.onupgradeneeded = () => o.result.createObjectStore('ablage');
  const db = await warte(o);
  try { return await warte(tu(db.transaction('ablage', art || 'readonly').objectStore('ablage'))); } finally { db.close(); }
}
const schluessel = () => ablage(a => a.get('schluessel')).catch(() => null);
const vergiss = () => ablage(a => a.delete('schluessel'), 'readwrite');

async function oeffne(s, ort, puffer) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: puffer.slice(0, 12), additionalData: new TextEncoder().encode(MARKE + ort), tagLength: 128 }, s, puffer.slice(12));
}

// Frisch vom Server, an jedem Zwischenspeicher vorbei: Der Zusatz t gilt den Rechnern unterwegs, no-store dem Browser.
const frisch = datei => fetch(new URL(datei + '?t=' + Date.now(), WURZEL), { cache: 'no-store' });

// Warum liess sich die App nicht öffnen? 'passt': Der Schlüssel stimmt, es liegt an etwas anderem. 'fremd': Das Passwort hat gewechselt.
// 'aus': Die Seite ist nicht mehr geschützt. 'unklar': keine brauchbare Antwort; dann bleibt der Schlüssel.
async function lage(s) {
  let p;
  try {
    const r = await frisch('schutz.json');
    if (r.status === 404) return 'aus';
    p = await r.json();
    if (p.version !== 1) return 'fremd';
    p = Uint8Array.from(atob(p.probe), z => z.charCodeAt(0)).buffer;
  } catch (e) { return 'unklar'; }
  try { return new TextDecoder().decode(await oeffne(s, '/probe', p)) === PROBE ? 'passt' : 'fremd'; } catch (e) { return 'fremd'; }
}

/* ---------- Antworten ---------- */
const tor = adresse => fetch(adresse, { cache: 'no-store' });

async function seite(adresse) {
  if (adresse.searchParams.has('abmelden')) { await vergiss(); return tor(adresse.href); }
  const s = await schluessel();
  if (!s) return tor(adresse.href);
  const r = await frisch('app.html');            // ohne Netz scheitert das, und der Browser zeigt seine eigene Fehlerseite
  if (r.ok) {
    try { return new Response(await oeffne(s, '/app.html', await r.arrayBuffer()), { headers: { 'Content-Type': ARTEN.html } }); } catch (e) { /* unten steht, warum */ }
  }
  const l = await lage(s);
  if (l === 'fremd') { await vergiss(); await ablage(a => a.put('passwort', 'hinweis'), 'readwrite'); }
  if (l === 'aus') { await vergiss(); await self.registration.unregister(); }
  return tor(adresse.href);
}

// Eine Datei unter b/<Nummer>/ ändert sich nie: Neuer Inhalt oder ein neues Passwort bekommt eine neue Nummer. Was der Browser davon hat, gilt darum
// ohne Rückfrage beim Server, auch nach dessen Frist von zehn Minuten; was er nicht hat, holt er wie sonst. Verlangt die Seite ausdrücklich etwas
// anderes (cache: 'reload'), gilt das. Eine gespeicherte Absage (404) bliebe so für immer: Nach jeder Absage deshalb einmal frisch fragen.
async function hole(anfrage) {
  if (anfrage.cache !== 'default') return fetch(anfrage);
  const r = await fetch(anfrage, { cache: 'force-cache' });
  return r.ok ? r : fetch(anfrage.url, { cache: 'reload' }).catch(() => r);
}

async function datei(anfrage, ort) {
  const s = await schluessel(), r = await hole(anfrage);
  if (!s || !r.ok) return r;
  let klar;
  try { klar = await oeffne(s, ort, await r.arrayBuffer()); } catch (e) {
    // Vielleicht liegt nur im Zwischenspeicher etwas Falsches: einmal frisch holen. Sonst ist die Datei verändert oder vertauscht: lieber nichts als Unsinn.
    try { klar = await oeffne(s, ort, await (await fetch(anfrage.url, { cache: 'reload' })).arrayBuffer()); } catch (f) { return Response.error(); }
  }
  const art = ARTEN[(ort.match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase()] || 'application/octet-stream';
  return new Response(klar, { headers: { 'Content-Type': art } });
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== WURZEL.origin || !u.pathname.startsWith(WURZEL.pathname)) return;
  let ort;
  try { ort = decodeURIComponent(u.pathname.slice(WURZEL.pathname.length)); } catch (f) { return; }
  const imBuild = ort.match(/^b\/[^/]+\/([^/].*)$/);
  if (imBuild) e.respondWith(datei(e.request, imBuild[1]));
  else if (e.request.mode === 'navigate' && (ort === '' || ort === 'index.html')) e.respondWith(seite(u));
});
