"use strict";
/* =====================================================================
   guias.js — Réguas, guias arrastáveis, grade, encaixe (snap) e ponto de fuga.
   · Réguas nas bordas do quadro; arraste de uma régua para criar uma guia.
   · Shift+Alt+arrastar perto de uma guia a move; soltar fora do quadro a apaga.
   · Grade configurável, encaixe do ponteiro em guias e grade.
   · Ponto de fuga (perspectiva de 1 ponto): a ferramenta Linha prende a direção.
   · Ctrl+; mostra/oculta tudo. Nada disso é exportado. Guardado em settings.guias.
   ===================================================================== */
class Guias {
 static PADRAO = { mostrar: true, grade: false, passo: 50, snap: true, v: [], h: [], vp: null, vpOn: false };
 static cfg = { ...Guias.PADRAO, v: [], h: [] };
 static aguardaVP = false;

 static limpar(o) {
  const r = { ...Guias.PADRAO, v: [], h: [] };
  if (!o || typeof o !== "object") return r;
  const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
  r.mostrar = o.mostrar !== false; r.grade = !!o.grade; r.snap = o.snap !== false; r.vpOn = !!o.vpOn;
  r.passo = Math.round(num(o.passo, 4, 2000, 50));
  const lista = a => Array.isArray(a) ? a.slice(0, 200).map(Number).filter(Number.isFinite).map(v => Math.min(20000, Math.max(-20000, v))) : [];
  r.v = lista(o.v); r.h = lista(o.h);
  if (o.vp && Number.isFinite(Number(o.vp.x)) && Number.isFinite(Number(o.vp.y))) r.vp = { x: num(o.vp.x, -50000, 50000, 0), y: num(o.vp.y, -50000, 50000, 0) };
  if (!r.vp) r.vpOn = false;
  return r;
 }
 static carregar(o) { Guias.cfg = Guias.limpar(o); if (typeof S !== "undefined") S.guias = Guias.cfg; Guias.sync(); }

 // Encaixa (x,y) em guias e grade dentro de `th` px do desenho.
 static encaixar(x, y, th) {
  const c = Guias.cfg;
  if (!c.snap || !c.mostrar) return [x, y];
  if (th === undefined) th = (typeof zoom === "function" ? zoom() : 1) * 8;
  let rx = x, ry = y, bx = th, by = th;
  for (const g of c.v) { const d = Math.abs(x - g); if (d < bx) { bx = d; rx = g; } }
  for (const g of c.h) { const d = Math.abs(y - g); if (d < by) { by = d; ry = g; } }
  if (c.grade && c.passo > 0) {
   const gx = Math.round(x / c.passo) * c.passo, gy = Math.round(y / c.passo) * c.passo;
   if (Math.abs(x - gx) < bx) { bx = Math.abs(x - gx); rx = gx; }
   if (Math.abs(y - gy) < by) { by = Math.abs(y - gy); ry = gy; }
  }
  return [rx, ry];
 }

 // Passo "redondo" das réguas para que os números fiquem ≥ 48 px de tela afastados.
 static passoRegua(k) {
  for (const p of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if (p * k >= 48) return p;
  return 10000;
 }

 // Ponto de fuga: prende a direção da linha s={x0,y0,x1,y1} ao ponto de fuga quando está a menos de ~12°.
 static ajustarLinha(s) {
  const c = Guias.cfg;
  if (!c.vpOn || !c.vp) return false;
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0, vx = c.vp.x - s.x0, vy = c.vp.y - s.y0;
  const L = Math.hypot(dx, dy), V = Math.hypot(vx, vy);
  if (L < 1 || V < 1) return false;
  const dot = dx * vx + dy * vy;
  if (Math.abs(dot) / (L * V) < Math.cos(12 * Math.PI / 180)) return false;
  const t = dot / (V * V);
  s.x1 = s.x0 + vx * t; s.y1 = s.y0 + vy * t;
  return true;
 }

 /* ---------- coordenadas imagem ⇄ stage ---------- */
 static _k() { return cv.getBoundingClientRect().width / W; }
 static paraStage(v, eixo) {
  const r = cv.getBoundingClientRect(), s = document.getElementById("stage").getBoundingClientRect(), k = Guias._k();
  return eixo === "x" ? r.left - s.left + (VW.fx < 0 ? W - v : v) * k : r.top - s.top + (VW.fy < 0 ? H - v : v) * k;
 }
 static deStage(px, eixo) {
  const r = cv.getBoundingClientRect(), s = document.getElementById("stage").getBoundingClientRect(), k = Guias._k();
  const u = (px - (eixo === "x" ? r.left - s.left : r.top - s.top)) / k;
  return eixo === "x" ? (VW.fx < 0 ? W - u : u) : (VW.fy < 0 ? H - u : u);
 }

 /* ---------- desenho no quadro (só visual, nunca exportado) ---------- */
 static desenharNoQuadro(g) {
  const c = Guias.cfg;
  if (!c.mostrar) return;
  const z = typeof zoom === "function" ? zoom() : 1;
  g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.lineWidth = z;
  if (c.grade && c.passo / z >= 6) {
   g.strokeStyle = "rgba(120,160,255,.28)"; g.beginPath();
   for (let p = c.passo; p < W; p += c.passo) { g.moveTo(p, 0); g.lineTo(p, H); }
   for (let p = c.passo; p < H; p += c.passo) { g.moveTo(0, p); g.lineTo(W, p); }
   g.stroke();
  }
  g.strokeStyle = "#19c7d6"; g.beginPath();
  c.v.forEach(v => { g.moveTo(v, 0); g.lineTo(v, H); });
  c.h.forEach(v => { g.moveTo(0, v); g.lineTo(W, v); });
  g.stroke();
  if (c.vp) {
   if (c.vpOn) {
    g.strokeStyle = "rgba(255,150,40,.45)"; g.beginPath();
    const R = W + H + Math.hypot(c.vp.x, c.vp.y) + 100;
    for (let a = 0; a < 360; a += 10) { const r = a * Math.PI / 180; g.moveTo(c.vp.x, c.vp.y); g.lineTo(c.vp.x + Math.cos(r) * R, c.vp.y + Math.sin(r) * R); }
    g.stroke();
   }
   g.fillStyle = "#ff9628"; g.beginPath(); g.arc(c.vp.x, c.vp.y, 5 * z, 0, 7); g.fill();
  }
  g.restore();
 }

 /* ---------- réguas (DOM sobre o stage) ---------- */
 static _montarReguas() {
  const st = document.getElementById("stage");
  if (!st || Guias._rt) return;
  if (getComputedStyle(st).position === "static") st.style.position = "relative";
  const mk = (id, css) => { const c = document.createElement("canvas"); c.id = id; c.style.cssText = "position:absolute;z-index:5;background:rgba(var(--rgb-s,30,30,36),.9);touch-action:none;" + css; st.appendChild(c); return c; };
  Guias._rt = mk("regTopo", "left:16px;top:0;height:16px;right:0;width:calc(100% - 16px);cursor:s-resize");
  Guias._rl = mk("regEsq", "left:0;top:16px;width:16px;bottom:0;height:calc(100% - 16px);cursor:e-resize");
  const ligar = (reg, eixo) => {
   reg.addEventListener("pointerdown", e => {
    e.preventDefault(); reg.setPointerCapture(e.pointerId);
    const lista = eixo === "h" ? Guias.cfg.h : Guias.cfg.v;
    const val = Guias.deStage(eixo === "h" ? e.clientY - st.getBoundingClientRect().top : e.clientX - st.getBoundingClientRect().left, eixo === "h" ? "y" : "x");
    Guias._arrasto = { lista, i: lista.push(val) - 1, eixo }; render();
   });
   reg.addEventListener("pointermove", e => {
    const a = Guias._arrasto; if (!a) return;
    const sr = st.getBoundingClientRect();
    a.lista[a.i] = Guias.deStage(a.eixo === "h" ? e.clientY - sr.top : e.clientX - sr.left, a.eixo === "h" ? "y" : "x"); render();
   });
   const fim = () => { Guias._fimArrasto(); };
   reg.addEventListener("pointerup", fim); reg.addEventListener("pointercancel", fim);
  };
  ligar(Guias._rt, "h"); ligar(Guias._rl, "v");
 }
 static _fimArrasto() {
  const a = Guias._arrasto; if (!a) return; Guias._arrasto = null;
  const lim = a.eixo === "h" ? H : W;
  if (!(a.lista[a.i] >= 0 && a.lista[a.i] <= lim)) a.lista.splice(a.i, 1);
  render(); if (typeof triggerAutoSave === "function") triggerAutoSave();
 }
 static desenharReguas() {
  const c = Guias.cfg, t = Guias._rt, l = Guias._rl;
  if (!t || !l) return;
  t.style.display = l.style.display = c.mostrar ? "" : "none";
  if (!c.mostrar) return;
  const st = document.getElementById("stage");
  t.width = Math.max(1, st.clientWidth - 16); l.height = Math.max(1, st.clientHeight - 16);
  const k = Guias._k(), passo = Guias.passoRegua(k);
  const g = t.getContext("2d"), q = l.getContext("2d");
  [g, q].forEach(a => { a.fillStyle = "#aab"; a.strokeStyle = "#667"; a.font = "9px sans-serif"; a.textBaseline = "top"; });
  for (let v = 0; v <= W; v += passo) { const px = Guias.paraStage(v, "x") - 16; g.beginPath(); g.moveTo(px + .5, 8); g.lineTo(px + .5, 16); g.stroke(); g.fillText(String(v), px + 2, 1); }
  for (let v = 0; v <= H; v += passo) { const py = Guias.paraStage(v, "y") - 16; q.beginPath(); q.moveTo(8, py + .5); q.lineTo(16, py + .5); q.stroke(); q.save(); q.translate(1, py + 2); q.rotate(-Math.PI / 2); q.fillText(String(v), -14, 0); q.restore(); }
 }

 /* ---------- interface ---------- */
 static sync() {
  const m = document.getElementById("guiasModal"); if (!m) return;
  const c = Guias.cfg, set = (id, v) => { const e = m.querySelector("#" + id); if (e) { if (e.type === "checkbox") e.checked = !!v; else e.value = v; } };
  set("gMostrar", c.mostrar); set("gGrade", c.grade); set("gSnap", c.snap); set("gVp", c.vpOn); set("gPasso", c.passo);
 }
 static abrir() {
  let m = document.getElementById("guiasModal");
  if (m) { m.classList.add("open"); Guias.sync(); return; }
  m = document.createElement("div"); m.id = "guiasModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:16px 18px;border-radius:10px;min-width:280px;max-width:92vw;font-size:13px;display:flex;flex-direction:column;gap:9px">
   <strong>📐 Réguas, guias e grade</strong>
   <label><input type="checkbox" id="gMostrar"> Mostrar réguas, guias e grade (Ctrl+;)</label>
   <label><input type="checkbox" id="gGrade"> Grade — passo <input type="number" id="gPasso" min="4" max="2000" style="width:64px"> px</label>
   <label><input type="checkbox" id="gSnap"> Encaixar o ponteiro nas guias e na grade</label>
   <label><input type="checkbox" id="gVp"> Ponto de fuga (a ferramenta Linha prende a direção)</label>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="gDefVp">Definir ponto de fuga</button><button type="button" id="gLimpar">Limpar guias</button><button type="button" id="gFechar">Fechar</button></div>
   <small style="opacity:.7">Arraste de uma régua para criar uma guia. Shift+Alt+arrastar perto de uma guia a move; soltar fora do quadro a apaga.</small></div>`;
  document.body.appendChild(m);
  const $m = id => m.querySelector("#" + id), c = () => Guias.cfg, mudou = () => { render(); if (typeof triggerAutoSave === "function") triggerAutoSave(); };
  $m("gMostrar").onchange = e => { c().mostrar = e.target.checked; mudou(); };
  $m("gGrade").onchange = e => { c().grade = e.target.checked; mudou(); };
  $m("gSnap").onchange = e => { c().snap = e.target.checked; mudou(); };
  $m("gVp").onchange = e => { c().vpOn = e.target.checked && !!c().vp; e.target.checked = c().vpOn; mudou(); };
  $m("gPasso").onchange = e => { c().passo = Math.min(2000, Math.max(4, Math.round(Number(e.target.value) || 50))); e.target.value = c().passo; mudou(); };
  $m("gLimpar").onclick = () => { c().v.length = 0; c().h.length = 0; c().vp = null; c().vpOn = false; Guias.sync(); mudou(); };
  $m("gDefVp").onclick = () => { Guias.aguardaVP = true; m.classList.remove("open"); setStatus("● Clique no quadro para colocar o ponto de fuga", "#e88c2a"); };
  $m("gFechar").onclick = () => m.classList.remove("open");
  m.addEventListener("pointerdown", e => { if (e.target === m) m.classList.remove("open"); });
  Guias.sync();
 }

 static iniciar() {
  if (typeof document === "undefined" || typeof cv === "undefined") return;
  if (typeof S !== "undefined") S.guias = Guias.cfg;
  Guias._montarReguas();
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "📐"; b.title = "Réguas, guias, grade e ponto de fuga"; b.onclick = Guias.abrir; alvo.appendChild(b); }
  const _d = draw;
  draw = function () { _d(); if (!playing) { Guias.desenharNoQuadro(x); Guias.desenharReguas(); } };
  cv.addEventListener("pointerdown", e => {
   if (Guias.aguardaVP) { e.preventDefault(); e.stopImmediatePropagation(); const [p, q] = pt(e); Guias.aguardaVP = false; Guias.cfg.vp = { x: p, y: q }; Guias.cfg.vpOn = true; Guias.sync(); render(); if (typeof triggerAutoSave === "function") triggerAutoSave(); setStatus("● Ponto de fuga definido", "#7ec699"); return; }
   if (e.shiftKey && e.altKey && Guias.cfg.mostrar) {
    const r = cv.getBoundingClientRect(), k = Guias._k(), z = 8 / k;
    const u = (e.clientX - r.left) / k, v = (e.clientY - r.top) / k, px = VW.fx < 0 ? W - u : u, py = VW.fy < 0 ? H - v : v;
    const ev = Guias.cfg.v.findIndex(g => Math.abs(g - px) < z), eh = Guias.cfg.h.findIndex(g => Math.abs(g - py) < z);
    if (ev >= 0 || eh >= 0) { e.preventDefault(); e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId); Guias._mov = ev >= 0 ? { lista: Guias.cfg.v, i: ev, eixo: "v" } : { lista: Guias.cfg.h, i: eh, eixo: "h" }; }
   }
  }, true);
  cv.addEventListener("pointermove", e => {
   const a = Guias._mov; if (!a) return;
   const r = cv.getBoundingClientRect(), k = Guias._k(), u = (e.clientX - r.left) / k, v = (e.clientY - r.top) / k;
   a.lista[a.i] = a.eixo === "v" ? (VW.fx < 0 ? W - u : u) : (VW.fy < 0 ? H - v : v); render();
  }, true);
  ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { if (Guias._mov) { Guias._arrasto = Guias._mov; Guias._mov = null; Guias._fimArrasto(); } }, true));
  window.addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return; if ((e.ctrlKey || e.metaKey) && e.key === ";") { e.preventDefault(); Guias.cfg.mostrar = !Guias.cfg.mostrar; Guias.sync(); render(); } });
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") Guias.iniciar();
