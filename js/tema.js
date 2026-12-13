"use strict";
/* =====================================================================
   tema.js — Temas (claro, escuro, personalizado) e janela de Configurações.
   · Todo o CSS usa variáveis: --bg --pn --tx --mt --bd --bd2 --ac --ac2 --on … e os tons
     neutros --n-xxxxxx (derivados do tema; no escuro valem o hex original).
   · Personalizado: cor de cada elemento, "cor das superfícies" (tinge a interface toda),
     contraste, CSS próprio, cantos arredondados e reduzir animações.
   · Guardado em localStorage (crivas_tema_v1); exportar/importar em JSON.
   ===================================================================== */
class Tema {
 static CHAVE = "crivas_tema_v1";
 static CAMPOS = [["bg", "Fundo do app"], ["pn", "Painéis"], ["tx", "Texto"], ["mt", "Texto suave"], ["bd", "Bordas"], ["bd2", "Bordas fortes"], ["ac", "Destaque"], ["ac2", "Destaque 2"], ["on", "Texto sobre destaque"],
  ["kr-orange", "Atenção (laranja)"], ["kr-blue", "Seleção (azul)"], ["kr-blue-dark", "Seleção escura"], ["canvas", "Área de trabalho"], ["barra1", "Barra superior — início"], ["barra2", "Barra superior — fim"]];
 static BASE = {
  escuro: { bg: "#2b2b2b", pn: "#333333", tx: "#e6e6e6", mt: "#9e9e9e", bd: "#1e1e1e", bd2: "#454545", ac: "#6a4dff", ac2: "#19c7d6", on: "#ffffff", "kr-orange": "#ff9a3c", "kr-blue": "#5a4bd6", "kr-blue-dark": "#3f35a3", canvas: "#1f1f23", barra1: "#6a4dff", barra2: "#19c7d6" },
  claro: { bg: "#f1f2f6", pn: "#ffffff", tx: "#1f2330", mt: "#5b6074", bd: "#dfe2ec", bd2: "#c9cddb", ac: "#5b4dff", ac2: "#0e9fb0", on: "#ffffff", "kr-orange": "#c26a00", "kr-blue": "#4b5fd6", "kr-blue-dark": "#3a2fb8", canvas: "#e4e6ee", barra1: "#5b4dff", barra2: "#0e9fb0" } };
 static cfg = Tema.padrao();

 static padrao() { return { tema: "escuro", custom: { base: "escuro", cores: {}, superficie: "", contraste: 0, css: "" }, ui: { raio: -1, semMovimento: false } }; }

 /* ---------- cores (puras) ---------- */
 static ehHex(v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v); }
 static hex2hsl(h) {
  const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh = (hh * 60 + 360) % 360; }
  return [hh, s, l];
 }
 static hsl2hex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map(v => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, "0")).join("");
 }
 static luminancia(h) { const f = i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(1) + .7152 * f(3) + .0722 * f(5); }
 static contraste(a, b) { const x = Tema.luminancia(a), y = Tema.luminancia(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
 static rgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(","); }

 static modo(cfg) { return cfg.tema === "claro" ? "claro" : cfg.tema === "escuro" ? "escuro" : cfg.custom.base; }
 static tokens(cfg) {
  const t = { ...Tema.BASE[Tema.modo(cfg)] };
  if (cfg.tema === "personalizado") Object.keys(cfg.custom.cores).forEach(k => { if (k in t && Tema.ehHex(cfg.custom.cores[k])) t[k] = cfg.custom.cores[k]; });
  return t;
 }
 // Tom neutro original (do tema escuro) → tom do tema atual.
 static neutro(hex, cfg) {
  let [h, s, l] = Tema.hex2hsl(hex); const superficie = l < .5;
  if (Tema.modo(cfg) === "claro") { l = superficie ? .99 - .55 * l : (1 - l) * .6; s *= .6; }
  if (cfg.tema === "personalizado") {
   const sup = cfg.custom.superficie;
   if (sup && Tema.ehHex(sup) && superficie) { const [hs, ss] = Tema.hex2hsl(sup); h = hs; s = Math.min(ss, .5); }
   if (cfg.custom.contraste) l = Math.min(1, Math.max(0, .5 + (l - .5) * (1 + cfg.custom.contraste / 100)));
  }
  return Tema.hsl2hex(h, s, l);
 }
 static css(cfg, neutros) {
  const t = Tema.tokens(cfg), modo = Tema.modo(cfg), per = cfg.tema === "personalizado", o = [];
  Object.keys(t).forEach(k => o.push(`--${k}:${t[k]}`));
  if (modo === "claro" || (per && (cfg.custom.superficie || cfg.custom.contraste))) (neutros || []).forEach(n => o.push(`--n-${n}:${Tema.neutro("#" + n, cfg)}`));
  o.push(`--rgb-w:${per ? Tema.rgb(t.tx) : modo === "claro" ? "20,24,40" : "255,255,255"}`, `--rgb-s:${per ? Tema.rgb(t.bg) : modo === "claro" ? "245,246,250" : "30,30,36"}`);
  let s = `:root:root{${o.join(";")}}`;
  if (cfg.ui.raio >= 0) s += `\nbutton,input,select,textarea,.kr-btn,.ve-btn,.kr-tool-btn{border-radius:${cfg.ui.raio}px}`;
  if (cfg.ui.semMovimento) s += `\n*,*::before,*::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}`;
  return s;
 }

 /* ---------- validação / armazenamento ---------- */
 static limpar(o) {
  const r = Tema.padrao(); if (!o || typeof o !== "object") return r;
  if (["claro", "escuro", "personalizado"].includes(o.tema)) r.tema = o.tema;
  const c = o.custom && typeof o.custom === "object" ? o.custom : {};
  if (["claro", "escuro"].includes(c.base)) r.custom.base = c.base;
  if (c.cores && typeof c.cores === "object") Object.keys(c.cores).forEach(k => { if (Tema.CAMPOS.some(p => p[0] === k) && Tema.ehHex(c.cores[k])) r.custom.cores[k] = c.cores[k].toLowerCase(); });
  if (Tema.ehHex(c.superficie)) r.custom.superficie = c.superficie.toLowerCase();
  const ct = Number(c.contraste); r.custom.contraste = Number.isFinite(ct) ? Math.max(-40, Math.min(60, Math.round(ct))) : 0;
  r.custom.css = typeof c.css === "string" ? c.css.replace(/<\/?style/gi, "").slice(0, 20000) : "";
  const u = o.ui && typeof o.ui === "object" ? o.ui : {}, ra = Math.round(Number(u.raio));
  r.ui.raio = Number.isFinite(ra) ? Math.max(-1, Math.min(16, ra)) : -1; r.ui.semMovimento = !!u.semMovimento;
  return r;
 }
 static salvar() { try { localStorage.setItem(Tema.CHAVE, JSON.stringify(Tema.cfg)); } catch (_) {} }
 static ler() { try { Tema.cfg = Tema.limpar(JSON.parse(localStorage.getItem(Tema.CHAVE) || "null")); } catch (_) { Tema.cfg = Tema.padrao(); } }

 static aplicar() {
  const d = document, raiz = d.documentElement, cfg = Tema.cfg;
  const est = (id, txt) => { let e = d.getElementById(id); if (!e) { e = d.createElement("style"); e.id = id; d.head.appendChild(e); } e.textContent = txt; };
  est("temaVars", Tema.css(cfg, typeof TEMA_NEUTROS !== "undefined" ? TEMA_NEUTROS : []));
  est("temaCss", cfg.tema === "personalizado" ? cfg.custom.css : "");
  raiz.dataset.tema = cfg.tema; raiz.dataset.modo = Tema.modo(cfg); raiz.style.colorScheme = Tema.modo(cfg) === "claro" ? "light" : "dark";
  const m = d.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", Tema.tokens(cfg).bg);
 }
 static mudou(salvar = true) { Tema.aplicar(); if (salvar) Tema.salvar(); if (typeof render === "function" && typeof F !== "undefined") try { render(); } catch (_) {} }

 /* ---------- janela de configurações ---------- */
 static abrir() {
  let m = document.getElementById("temaModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "temaModal"; m.className = "tm-overlay"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Configurações");
  m.innerHTML = `<div class="tm-box"><div class="tm-head"><strong>⚙ Configurações</strong><button type="button" id="tmFechar" aria-label="Fechar">✕</button></div>
   <section><h3>Tema</h3><div class="tm-cards" id="tmCards"></div></section>
   <section id="tmPers"><h3>Personalizar</h3>
    <label class="tm-linha">Partir do tema <select id="tmBase"><option value="escuro">Escuro</option><option value="claro">Claro</option></select></label>
    <div class="tm-grade" id="tmCores"></div>
    <label class="tm-linha">Cor das superfícies <input type="color" id="tmSup"> <button type="button" id="tmSupLimpar">Remover</button> <small>tinge a interface inteira</small></label>
    <label class="tm-linha">Contraste <input type="range" id="tmContraste" min="-40" max="60"> <span id="tmCtV"></span></label>
    <div id="tmAviso" class="tm-aviso"></div>
    <label class="tm-linha" style="align-items:flex-start;flex-direction:column;gap:4px">CSS próprio (avançado)<textarea id="tmCss" rows="4" spellcheck="false" placeholder="Ex.: .ve-clip { border-radius: 2px }"></textarea></label></section>
   <section><h3>Interface</h3>
    <label class="tm-linha">Cantos arredondados <input type="range" id="tmRaio" min="-1" max="16"> <span id="tmRaioV"></span></label>
    <label class="tm-linha"><input type="checkbox" id="tmMov"> Reduzir animações</label></section>
   <section><h3>Mais</h3><div class="tm-acoes"><button type="button" id="tmAtalhos">⌨ Atalhos de teclado…</button><button type="button" id="tmInstalar">⤓ Instalar app</button><button type="button" id="tmExp">Exportar preferências</button><button type="button" id="tmImp">Importar…</button><button type="button" id="tmRest">↺ Restaurar padrão</button></div>
   <input type="file" id="tmArq" accept="application/json,.json" hidden><small class="tm-nota">Tudo fica salvo neste navegador. Ctrl+, abre esta janela; Ctrl+K busca comandos.</small></section></div>`;
  document.body.appendChild(m);
  const q = id => m.querySelector("#" + id), fechar = () => { m.remove(); document.removeEventListener("keydown", esc, true); }, esc = e => { if (e.key === "Escape") { e.stopPropagation(); fechar(); } };
  document.addEventListener("keydown", esc, true); q("tmFechar").onclick = fechar; m.addEventListener("pointerdown", e => { if (e.target === m) fechar(); });
  const cfg = () => Tema.cfg, mu = () => { Tema.mudou(); atualizar(); };
  const cartas = [["claro", "Claro"], ["escuro", "Escuro"], ["personalizado", "Personalizado"]];
  const atualizar = () => {
   const c = cfg(), t = Tema.tokens(c);
   q("tmCards").innerHTML = ""; cartas.forEach(([id, nome]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "tm-card" + (c.tema === id ? " on" : ""); b.setAttribute("aria-pressed", c.tema === id);
    const tk = id === "personalizado" ? Tema.tokens({ ...c, tema: "personalizado" }) : Tema.BASE[id];
    b.innerHTML = `<span class="tm-prev" style="background:${tk.bg}"><i style="background:${tk.pn}"></i><i style="background:${tk.ac}"></i><i style="background:${tk.tx}"></i></span><span>${nome}</span>`;
    b.onclick = () => { c.tema = id; mu(); }; q("tmCards").appendChild(b);
   });
   q("tmPers").style.display = c.tema === "personalizado" ? "" : "none";
   q("tmBase").value = c.custom.base; q("tmSup").value = c.custom.superficie || t.bg; q("tmContraste").value = c.custom.contraste; q("tmCtV").textContent = c.custom.contraste; q("tmCss").value = c.custom.css;
   q("tmRaio").value = c.ui.raio; q("tmRaioV").textContent = c.ui.raio < 0 ? "padrão" : c.ui.raio + " px"; q("tmMov").checked = c.ui.semMovimento;
   const grade = q("tmCores"); if (!grade.children.length) Tema.CAMPOS.forEach(([k, nome]) => {
    const l = document.createElement("label"); l.innerHTML = `<input type="color" data-k="${k}"><span>${nome}</span>`; grade.appendChild(l);
    l.firstChild.oninput = e => { cfg().custom.cores[k] = e.target.value; Tema.mudou(); aviso(); };
   });
   grade.querySelectorAll("input").forEach(i => { i.value = t[i.dataset.k]; });
   aviso(); q("tmInstalar").style.display = typeof CrivasPWA !== "undefined" && CrivasPWA.podeInstalar() ? "" : "none"; q("tmAtalhos").style.display = typeof Comandos !== "undefined" ? "" : "none";
  };
  const aviso = () => { const t = Tema.tokens(cfg()), a = [], r1 = Tema.contraste(t.tx, t.bg), r2 = Tema.contraste(t.tx, t.pn), r3 = Tema.contraste(t.on, t.ac); if (r1 < 4.5 || r2 < 4.5) a.push(`Texto com pouco contraste sobre fundo/painéis (${Math.min(r1, r2).toFixed(1)}:1; o ideal é 4,5:1)`); if (r3 < 3) a.push(`Texto sobre o destaque difícil de ler (${r3.toFixed(1)}:1)`); q("tmAviso").textContent = a.length ? "⚠ " + a.join(" · ") : ""; };
  q("tmBase").onchange = e => { cfg().custom.base = e.target.value; cfg().custom.cores = {}; mu(); };
  q("tmSup").oninput = e => { cfg().custom.superficie = e.target.value; Tema.mudou(); };
  q("tmSupLimpar").onclick = () => { cfg().custom.superficie = ""; mu(); };
  q("tmContraste").oninput = e => { cfg().custom.contraste = Number(e.target.value); q("tmCtV").textContent = e.target.value; Tema.mudou(); };
  q("tmCss").oninput = e => { cfg().custom.css = e.target.value.replace(/<\/?style/gi, "").slice(0, 20000); Tema.mudou(); };
  q("tmRaio").oninput = e => { cfg().ui.raio = Number(e.target.value); q("tmRaioV").textContent = cfg().ui.raio < 0 ? "padrão" : cfg().ui.raio + " px"; Tema.mudou(); };
  q("tmMov").onchange = e => { cfg().ui.semMovimento = e.target.checked; Tema.mudou(); };
  q("tmAtalhos").onclick = () => { fechar(); Comandos.abrirAtalhos(); };
  q("tmInstalar").onclick = () => { CrivasPWA.instalar(); };
  q("tmExp").onclick = () => baixar(new Blob([JSON.stringify({ crivasTema: 1, ...Tema.cfg }, null, 1)], { type: "application/json" }), "crivas-preferencias.json");
  q("tmImp").onclick = () => q("tmArq").click();
  q("tmArq").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { Tema.cfg = Tema.limpar(JSON.parse(await f.text())); Tema.mudou(); q("tmCores").innerHTML = ""; atualizar(); } catch (_) { q("tmAviso").textContent = "⚠ Arquivo inválido."; } };
  q("tmRest").onclick = () => { Tema.cfg = Tema.padrao(); Tema.mudou(); q("tmCores").innerHTML = ""; atualizar(); };
  atualizar(); q("tmCards").firstChild.focus();
 }
 static botao() {
  const b = document.createElement("button"); b.type = "button"; b.className = "tema-btn"; b.title = "Configurações e temas (Ctrl+,)"; b.setAttribute("aria-label", "Configurações");
  b.innerHTML = '⚙ <span>Configurações</span>'; b.onclick = Tema.abrir; return b;
 }
 static montarBotoes() {
  const alvos = [[".home-header", "append"], ["#backHomeBtn", "after"], [".ve-top-spacer", "after"]];
  alvos.forEach(([sel, modo]) => { const e = document.querySelector(sel); if (e && !e.parentElement.querySelector(".tema-btn")) { const b = Tema.botao(); if (modo === "append") e.appendChild(b); else e.insertAdjacentElement("afterend", b); } });
 }
 static iniciar() {
  if (typeof document === "undefined") return;
  Tema.ler(); Tema.aplicar();
  const pronto = () => {
   Tema.montarBotoes();
   window.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === ",") { e.preventDefault(); e.stopImmediatePropagation(); Tema.abrir(); } }, true);
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", pronto) : pronto();
 }
}
if (typeof document !== "undefined") Tema.iniciar();
