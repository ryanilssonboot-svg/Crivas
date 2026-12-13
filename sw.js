/* Crivas — service worker (uso offline). Gerado por scripts/gerar-sw.js: não edite sw.js à mão. */
const VERSAO = "1.3.1-bfaaad0f";
const CACHE = "crivas-" + VERSAO;
const ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/acabamento.css",
  "css/biblioteca.css",
  "css/componentes.css",
  "css/desenho.css",
  "css/estilo.css",
  "css/tela.css",
  "css/tema.css",
  "css/ux.css",
  "css/video-editor.css",
  "js/animacao.js",
  "js/app.js",
  "js/audio-proj.js",
  "js/biblioteca.js",
  "js/cabelos.js",
  "js/camadas-avancadas.js",
  "js/camadas-corte.js",
  "js/cebola.js",
  "js/comandos.js",
  "js/cores.js",
  "js/degrade.js",
  "js/desenho-ui.js",
  "js/estabilizador.js",
  "js/exportar-pro.js",
  "js/exportar.js",
  "js/extras.js",
  "js/formas.js",
  "js/gif.js",
  "js/grupos.js",
  "js/guias.js",
  "js/hierarquia.js",
  "js/inicio.js",
  "js/memoria.js",
  "js/olhos.js",
  "js/painel.js",
  "js/pinceis-pro.js",
  "js/pinceis.js",
  "js/projeto.js",
  "js/pwa.js",
  "js/referencias.js",
  "js/seguranca.js",
  "js/selecao-pro.js",
  "js/selecao.js",
  "js/simetria.js",
  "js/tela-ui.js",
  "js/tela.js",
  "js/tema-paleta.js",
  "js/tema.js",
  "js/texto.js",
  "js/trilhas.js",
  "js/ux.js",
  "js/vetor.js",
  "js/video-editor.js",
  "js/video.js",
  "js/zip.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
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
