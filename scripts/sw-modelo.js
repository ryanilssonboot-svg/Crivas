/* Crivas — service worker (uso offline). Gerado por scripts/gerar-sw.js: não edite sw.js à mão. */
const VERSAO = "__VERSAO__";
const CACHE = "crivas-" + VERSAO;
const ARQUIVOS = [
  __ARQUIVOS__
];
// Sem skipWaiting automático: a versão nova só entra quando a pessoa escolhe "Atualizar".
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS))); });
self.addEventListener("message", e => { if (e.data === "pular-espera") self.skipWaiting(); });
self.addEventListener("activate", e => {
 e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("crivas-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
 const r = e.request;
 if (r.method !== "GET") return;
 const u = new URL(r.url);
 if (u.origin !== location.origin) return;
 if (r.mode === "navigate") { e.respondWith(caches.match("index.html").then(h => h || fetch(r))); return; }
 e.respondWith(caches.match(r, { ignoreSearch: true }).then(h => h || fetch(r)));
});
