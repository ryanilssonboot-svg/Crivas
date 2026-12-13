"use strict";
/* =====================================================================
   jsdom-harness.js — roda o app REAL (index.html + js/*.js) dentro do jsdom, com um canvas 2D de verdade
   (@napi-rs/canvas) e IndexedDB falso. Não é um navegador: não tem layout, WebCodecs, MediaRecorder nem
   eventos de ponteiro reais. Serve para testar lógica e pixels do app sem instalar Chromium.
   Os testes de interface em navegador de verdade ficam em testes/e2e (Playwright).
   ===================================================================== */
const fs = require("fs"), path = require("path");
const { JSDOM, ResourceLoader, VirtualConsole } = require("jsdom");
const napi = require("@napi-rs/canvas");
const { indexedDB, IDBKeyRange } = require("fake-indexeddb");
const nodeCrypto = require("crypto"), util = require("util");

const RAIZ = process.env.CRIVAS_ROOT || path.join(__dirname, "..");
const MIME_OK = new Set([".html", ".js", ".css", ".json", ".png", ".svg"]);

function instalarCanvas(window) {
 const HC = window.HTMLCanvasElement.prototype, fundo = new WeakMap();
 const lado = (el, p) => { const d = Object.getOwnPropertyDescriptor(HC, p); return d.get.call(el); };
 const atras = el => { let b = fundo.get(el); if (!b) { b = napi.createCanvas(Math.max(1, lado(el, "width")), Math.max(1, lado(el, "height"))); fundo.set(el, b); } return b; };
 for (const p of ["width", "height"]) {
  const d = Object.getOwnPropertyDescriptor(HC, p);
  Object.defineProperty(HC, p, { configurable: true, get() { return d.get.call(this); },
   set(v) { d.set.call(this, v); const b = fundo.get(this); if (b) b[p] = Math.max(1, d.get.call(this)); } });   // como no navegador: mudar o tamanho limpa o canvas, mas o contexto continua valendo
 }
 const desembrulhar = a => (a && a._napi) ? a._napi : (a && a.tagName === "CANVAS") ? atras(a) : a;
 HC.getContext = function (tipo) {
  if (tipo !== "2d") return null;
  const b = atras(this); if (!this._ctx) {
   const real = b.getContext("2d");
   this._ctx = new Proxy(real, {
    get(t, k) { if (k === "canvas") return b._el || (b._el = this); const v = t[k]; if (k === "drawImage") return (...a) => { a[0] = desembrulhar(a[0]); return t.drawImage(...a); }; if (k === "createPattern") return (i, r) => t.createPattern(desembrulhar(i), r); return typeof v === "function" ? v.bind(t) : v; },
    set(t, k, v) { t[k] = v; return true; }
   });
  }
  return this._ctx;
 };
 HC.toBlob = function (cb, tipo = "image/png", q) { const b = atras(this); const t = /jpeg|webp/.test(tipo) ? tipo : "image/png"; const buf = b.toBuffer(t, q ? Math.round(q * 100) : undefined); setTimeout(() => cb(new window.Blob([buf], { type: t })), 0); };
 HC.toDataURL = function (tipo = "image/png") { return atras(this).toDataURL(tipo); };
 window.ImageData = napi.ImageData;
 window.createImageBitmap = async blob => { const buf = Buffer.from(await blob.arrayBuffer()); const img = await napi.loadImage(buf); return { width: img.width, height: img.height, _napi: img, close() {} }; };
 window._atras = atras;
}

async function abrir(opts = {}) {
 const baixados = [], erros = [];
 const vc = new VirtualConsole();
 vc.on("jsdomError", e => { if (!/Not implemented: (navigation|HTMLCanvasElement|window\.(scrollTo|alert|confirm))/.test(String(e.message))) erros.push("jsdom: " + e.message); });
 vc.on("error", (...a) => erros.push("console.error: " + a.join(" ")));
 const carregador = new (class extends ResourceLoader {
  fetch(url) {
   const p = new URL(url); let f = decodeURIComponent(p.pathname); if (f === "/") f = "/index.html";
   const caminho = path.join(RAIZ, f);
   if (!caminho.startsWith(RAIZ) || !fs.existsSync(caminho) || !MIME_OK.has(path.extname(caminho))) return Promise.reject(new Error("404 " + f));
   return Promise.resolve(fs.readFileSync(caminho));
  }
 })();
 const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
 const dom = new JSDOM(html, {
  url: "http://localhost/index.html", runScripts: "dangerously", resources: carregador, pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
   instalarCanvas(w);
   w.Blob = Blob; w.File = File; w.Response = Response; w.TextEncoder = util.TextEncoder; w.TextDecoder = util.TextDecoder;
   w.CompressionStream = CompressionStream; w.DecompressionStream = DecompressionStream;
   w.crypto = nodeCrypto.webcrypto; w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange; w.structuredClone = structuredClone;
   w.URL.createObjectURL = b => "blob:crivas/" + baixados.push({ blob: b, nome: null }); w.URL.revokeObjectURL = () => {};
   w.HTMLAnchorElement.prototype.click = function () { if (this.download) { const m = /blob:crivas\/(\d+)/.exec(this.href); if (m) baixados[+m[1] - 1].nome = this.download; } };
   w.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
   w.matchMedia = q => ({ matches: !!(opts.toque && /coarse/.test(q)), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
   w.Element.prototype.scrollIntoView = function () {};
   w.Element.prototype.setPointerCapture = function () {}; w.Element.prototype.releasePointerCapture = function () {}; w.Element.prototype.hasPointerCapture = () => false;
   const rect = w.Element.prototype.getBoundingClientRect;
   w.Element.prototype.getBoundingClientRect = function () {   // sem layout: palco 1100×650 e canvas com o tamanho do estilo (ou do próprio canvas)
    if (this.id === "stage") return { left: 0, top: 0, width: 1100, height: 650, right: 1100, bottom: 650, x: 0, y: 0 };
    if (this.id === "cv") { const pw = parseFloat(this.style.width) || this.width, ph = parseFloat(this.style.height) || this.height; return { left: 100, top: 50, width: pw, height: ph, right: 100 + pw, bottom: 50 + ph, x: 100, y: 50 }; }
    return rect.call(this);
   };
   Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return this.id === "cv" ? (parseFloat(this.style.width) || this.width) : 0; } });
   w.localStorage.setItem("crivas_init_mobile", "1");
   if (opts.antes) opts.antes(w);
  }
 });
 const w = dom.window;
 await new Promise(r => { if (w.document.readyState === "complete") r(); else w.addEventListener("load", r); });
 await esperar(60);
 const api = {
  window: w, document: w.document, baixados, erros,
  eval: c => w.eval(c),                                               // roda no escopo global do app (enxerga W, H, F, Projeto…)
  esperar,
  clicar: sel => { const e = w.document.querySelector(sel); if (!e) throw new Error("sem elemento " + sel); e.click(); },
  novoProjeto: async (espaco = "animation", tam) => {
   if (tam) await w.eval(`createNewProject(${JSON.stringify(espaco)}, ${JSON.stringify(tam)})`); else await w.eval(`createNewProject(${JSON.stringify(espaco)})`);
   await esperar(40);
  },
  // pixels opacos na célula (L) da camada l do quadro dono de i (0 se ainda está em PNG)
  opacos: (i, l) => w.eval(`(()=>{const c=getEffectiveCanvas(${i},${l});const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let n=0;for(let k=3;k<d.length;k+=4)if(d[k]>0)n++;return n;})()`),
  pintar: (x, y, lw, lh, cor = "#ff0000", camada = 1) => w.eval(`(()=>{li=${camada};ensureKey();const g=lc();g.fillStyle=${JSON.stringify(cor)};g.fillRect(${x},${y},${lw},${lh});dirty();})()`),
  // clica no botão de confirmação do Aviso.confirmar (a janela própria do Crivas, que substitui o confirm() nativo)
  autoConfirmar: () => { const t = w.setInterval(() => { const b = w.document.querySelector(".ux-confirm-box .kr-btn:last-child"); if (b) b.click(); }, 20); return () => w.clearInterval(t); },
  fechar: () => w.close()
 };
 return api;
}
const esperar = ms => new Promise(r => setTimeout(r, ms));
const png = async buf => { const i = await napi.loadImage(Buffer.from(buf)); return { w: i.width, h: i.height, img: i }; };
const lerBlob = async b => Buffer.from(await b.arrayBuffer());
module.exports = { abrir, esperar, png, lerBlob, napi, RAIZ };
