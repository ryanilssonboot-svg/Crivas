"use strict";
/* =====================================================================
   pinceis-pro.js — Curva de pressão, afinar pela velocidade, ponta por imagem e
   variação de ângulo. Complementa pinceis.js (não muda o pincel clássico).
   ===================================================================== */
class PinceisPro {
 static CHAVE = "crivas_pinceis_pro_v1";
 static cfg = { c: [.33, .33, .67, .67], vel: 0 };     // curva = 2 pontos de controle de uma Bézier; vel 0–100
 static tip = null;
 static _ci = new Map();

 static limpar(o) {
  const r = { c: [.33, .33, .67, .67], vel: 0 };
  if (o && Array.isArray(o.c) && o.c.length === 4 && o.c.every(v => Number.isFinite(Number(v)))) r.c = o.c.map(v => Math.min(1, Math.max(0, Number(v))));
  if (o && Number.isFinite(Number(o.vel))) r.vel = Math.min(100, Math.max(0, Number(o.vel)));
  return r;
 }
 // Pressão 0–1 → resposta 0–1 pela Bézier cúbica (0,0) (c0,c1) (c2,c3) (1,1).
 static curva(p, c = PinceisPro.cfg.c) {
  p = Math.min(1, Math.max(0, p));
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2, u = 1 - t, xx = 3 * u * u * t * c[0] + 3 * u * t * t * c[2] + t * t * t; if (xx < p) lo = t; else hi = t; }
  const t = (lo + hi) / 2, u = 1 - t;
  return Math.min(1, Math.max(0, 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t));
 }
 static fatorPressao(p) { return Math.max(.2, 1.8 * PinceisPro.curva(p)); }          // com a curva linear dá o mesmo que antes (p×1.8)
 static fatorVelocidade(ema, vel = PinceisPro.cfg.vel) { return 1 - (vel / 100) * .7 * Math.min(1, ema / 2.5); }

 static PADRAO_C = [.33, .33, .67, .67];
 static _interno = false; static _btn = null; static _ui = null;

 // Os ajustes do Pincel Pro valem só para o pincel atual: trocar de pincel volta tudo ao padrão.
 static alterado() {
  const c = PinceisPro.cfg;
  return c.vel > 0 || c.c.some((v, i) => Math.abs(v - PinceisPro.PADRAO_C[i]) > 1e-6) || (Pinceis.cfg.varAng || 0) > 0 || Pinceis.cfg.ponta === "imagem";
 }
 static salvar() { PinceisPro.atualizarBotao(); }
 static atualizarBotao() {
  const b = PinceisPro._btn; if (!b) return;
  const a = PinceisPro.alterado();
  b.textContent = a ? "⚙ Pincel Pro ●" : "⚙ Pincel Pro"; b.style.color = a ? "#ff9628" : "";
  b.title = a ? "Pincel Pro com ajustes ativos neste pincel (trocar de pincel volta ao padrão)" : "Curva de pressão, velocidade, ponta por imagem e variação de ângulo";
 }
 // soAjustes: só curva e velocidade (usado ao trocar de pincel). Completo: também ângulo e ponta por imagem.
 static restaurar(soAjustes) {
  PinceisPro.cfg = PinceisPro.limpar(null);
  if (!soAjustes) {
   PinceisPro._interno = true;
   try { Pinceis.cfg.varAng = 0; if (Pinceis.cfg.ponta === "imagem") { Pinceis.definir("redonda"); Pinceis.sincronizarUI(); } } finally { PinceisPro._interno = false; }
  }
  if (PinceisPro._ui) PinceisPro._ui();
  PinceisPro.atualizarBotao();
  if (typeof render === "function") render();
 }

 /* ---------- ponta por imagem ---------- */
 static async carregarImagem(arquivo) {
  const bmp = await createImageBitmap(arquivo), n = 128, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), k = Math.min(n / bmp.width, n / bmp.height);
  g.drawImage(bmp, (n - bmp.width * k) / 2, (n - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
  const d = g.getImageData(0, 0, n, n);
  for (let i = 0; i < d.data.length; i += 4) { const lum = (.2126 * d.data[i] + .7152 * d.data[i + 1] + .0722 * d.data[i + 2]) / 255; d.data[i + 3] = Math.round(d.data[i + 3] * (1 - lum)); d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; }
  g.putImageData(d, 0, 0);
  PinceisPro.tip = c; PinceisPro._ci.clear();
  try { localStorage.setItem(PinceisPro.CHAVE + "_tip", c.toDataURL("image/png")); } catch (_) {}
  PinceisPro._interno = true; try { Pinceis.definir("imagem"); } finally { PinceisPro._interno = false; }
  Pinceis.sincronizarUI(); PinceisPro.atualizarBotao();
 }
 static async lerImagem() {
  try {
   const u = localStorage.getItem(PinceisPro.CHAVE + "_tip"), b = u && Projeto.dataUrlParaBlob(u); if (!b) return;
   const bmp = await createImageBitmap(b), c = document.createElement("canvas"); c.width = c.height = 128; c.getContext("2d").drawImage(bmp, 0, 0); PinceisPro.tip = c;
  } catch (_) {}
 }
 static pontaImagem(tam, cor, v) {
  const c = Pinceis.cfg, d = Math.max(2, Math.ceil(tam)) + 2, chave = [d, Math.round(tam * 2), cor, c.achat, c.angulo].join("|");
  let t = PinceisPro._ci.get(chave); if (t) return t;
  if (PinceisPro._ci.size > 64) PinceisPro._ci.clear();
  t = document.createElement("canvas"); t.width = t.height = d;
  const g = t.getContext("2d"); g.translate(d / 2, d / 2); g.rotate(c.angulo * Math.PI / 180); g.scale(1, c.achat / 100);
  g.drawImage(PinceisPro.tip, -tam / 2, -tam / 2, tam, tam); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-in"; g.fillStyle = `rgb(${cor})`; g.fillRect(0, 0, d, d);
  PinceisPro._ci.set(chave, t); return t;
 }
 // Gira uma ponta pronta por um dos 8 "baldes" de ângulo (variação aleatória por carimbo).
 static girar(t, balde) {
  const va = Pinceis.cfg.varAng || 0; if (!va) return t;
  const ang = (balde / 7 - .5) * 2 * va, chave = ang.toFixed(1);
  let m = PinceisPro._rot.get(t); if (!m) { m = new Map(); PinceisPro._rot.set(t, m); }
  let r = m.get(chave); if (r) return r;
  r = document.createElement("canvas"); r.width = t.width; r.height = t.height;
  const g = r.getContext("2d"); g.translate(t.width / 2, t.height / 2); g.rotate(ang * Math.PI / 180); g.drawImage(t, -t.width / 2, -t.height / 2);
  m.set(chave, r); return r;
 }
 static _rot = new WeakMap();

 /* ---------- editor ---------- */
 static abrir() {
  let m = document.getElementById("pincelProModal");
  if (m) { m.classList.add("open"); if (PinceisPro._ui) PinceisPro._ui(); return; }
  m = document.createElement("div"); m.id = "pincelProModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:16px 18px;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:9px;max-width:92vw">
   <strong>⚙ Pincel Pro</strong>
   <div>Curva de pressão da caneta <small style="opacity:.7">(arraste os dois pontos)</small></div>
   <canvas id="ppCurva" width="180" height="180" style="background:var(--n-1b1b20,#1b1b20);border:1px solid var(--n-444444,#444444);border-radius:6px;touch-action:none;align-self:center"></canvas>
   <label>Afinar com a velocidade: <input type="range" id="ppVel" min="0" max="100"> <span id="ppVelV"></span></label>
   <label>Variação de ângulo (±°): <input type="range" id="ppAng" min="0" max="180"> <span id="ppAngV"></span></label>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="ppImg">Ponta por imagem…</button><button type="button" id="ppRedonda">Voltar à ponta redonda</button><button type="button" id="ppRest" title="Volta curva, velocidade, ângulo e ponta por imagem ao padrão">↺ Restaurar padrão</button><button type="button" id="ppFechar">Fechar</button></div>
   <input type="file" id="ppArq" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
   <small style="opacity:.7">Na imagem, as áreas escuras viram tinta. A curva só afeta caneta com sensor de pressão.</small></div>`;
  document.body.appendChild(m);
  const q = id => m.querySelector("#" + id), cvs = q("ppCurva"), g = cvs.getContext("2d"), P = () => PinceisPro.cfg.c;
  const pos = i => [P()[i * 2] * 160 + 10, 170 - P()[i * 2 + 1] * 160];
  const desenhar = () => {
   g.clearRect(0, 0, 180, 180); g.strokeStyle = "#333"; g.strokeRect(10, 10, 160, 160);
   g.strokeStyle = "#6a4dff"; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 40; i++) { const px = i / 40, py = PinceisPro.curva(px); i ? g.lineTo(10 + px * 160, 170 - py * 160) : g.moveTo(10, 170); } g.stroke();
   g.lineWidth = 1; g.strokeStyle = "#667"; [[0, [10, 170]], [1, [170, 10]]].forEach(([i, o]) => { const p = pos(i); g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(p[0], p[1]); g.stroke(); });
   g.fillStyle = "#fff"; [0, 1].forEach(i => { const p = pos(i); g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.fill(); });
  };
  let alvo = -1;
  cvs.onpointerdown = e => { const r = cvs.getBoundingClientRect(), u = e.clientX - r.left, v = e.clientY - r.top; alvo = [0, 1].find(i => Math.hypot(pos(i)[0] - u, pos(i)[1] - v) < 12) ?? -1; if (alvo >= 0) cvs.setPointerCapture(e.pointerId); };
  cvs.onpointermove = e => { if (alvo < 0) return; const r = cvs.getBoundingClientRect(); P()[alvo * 2] = Math.min(1, Math.max(0, (e.clientX - r.left - 10) / 160)); P()[alvo * 2 + 1] = Math.min(1, Math.max(0, (170 - (e.clientY - r.top)) / 160)); desenhar(); };
  cvs.onpointerup = cvs.onpointercancel = () => { if (alvo >= 0) { alvo = -1; PinceisPro.salvar(); } };
  q("ppVel").oninput = e => { PinceisPro.cfg.vel = Number(e.target.value); q("ppVelV").textContent = e.target.value; PinceisPro.salvar(); };
  q("ppAng").oninput = e => { Pinceis.ajustar("varAng", Number(e.target.value)); q("ppAngV").textContent = e.target.value; };
  q("ppImg").onclick = () => q("ppArq").click();
  q("ppArq").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { await PinceisPro.carregarImagem(f); setStatus("● Ponta por imagem ativa", "#7ec699"); } catch (_) { setStatus("● Não foi possível ler a imagem", "#e5484d"); } };
  q("ppRedonda").onclick = () => { PinceisPro._interno = true; try { Pinceis.definir("redonda"); } finally { PinceisPro._interno = false; } Pinceis.sincronizarUI(); PinceisPro.atualizarBotao(); };
  q("ppRest").onclick = () => { PinceisPro.restaurar(false); setStatus("● Pincel Pro restaurado ao padrão", "#7ec699"); };
  q("ppFechar").onclick = () => m.classList.remove("open");
  m.addEventListener("pointerdown", e => { if (e.target === m) m.classList.remove("open"); });
  PinceisPro._ui = () => {
   q("ppVel").value = PinceisPro.cfg.vel; q("ppVelV").textContent = PinceisPro.cfg.vel;
   q("ppAng").value = Pinceis.cfg.varAng || 0; q("ppAngV").textContent = Pinceis.cfg.varAng || 0;
   desenhar();
  };
  PinceisPro._ui();
 }

 static iniciar() {
  if (typeof document === "undefined" || typeof cv === "undefined" || typeof Pinceis === "undefined") return;
  PinceisPro.lerImagem();
  // campos novos aceitos pela validação do pincel (e salvos em "Meus pincéis")
  Pinceis.PADRAO.varAng = 0; Pinceis.LIMITES.varAng = [0, 180]; Pinceis.cfg.varAng = Pinceis.cfg.varAng || 0;
  Pinceis.PONTAS.imagem = { nome: "Imagem personalizada", dureza: 100, espaco: 12, fluxo: 100, grao: 0, achat: 100, angulo: 0, espalha: 0 };
  const sel = document.getElementById("pincelPonta");
  if (sel && ![...sel.options].some(o => o.value === "imagem")) { const o = document.createElement("option"); o.value = "imagem"; o.textContent = "Imagem personalizada"; sel.appendChild(o); }
  const _p = Pinceis._ponta;
  Pinceis._ponta = function (tam, cor, v) {
   const t = (Pinceis.cfg.ponta === "imagem" && PinceisPro.tip) ? PinceisPro.pontaImagem(tam, cor, v) : _p.call(Pinceis, tam, cor, v);
   return PinceisPro.girar(t, (v >> 2) & 7);
  };
  const _c = Pinceis._carimbo;
  Pinceis._carimbo = function (x0, y0, tam) { const r = _c.call(Pinceis, x0, y0, tam); if (Pinceis.cfg.varAng > 0) r[2] = (r[2] || 0) + 4 * ((Math.random() * 8) | 0); return r; };
  // pressão (curva) e velocidade: rodam depois dos ouvintes de extras.js e sobrescrevem window.PF
  let ult = null, ema = 0;
  const aplicar = e => {
   const pen = e.pointerType === "pen" && EX.pressure, vel = PinceisPro.cfg.vel > 0;
   if (!pen && !vel) return;
   let pf = pen ? PinceisPro.fatorPressao(e.pressure) : 1;
   if (vel) pf *= PinceisPro.fatorVelocidade(ema);
   window.PF = Math.max(.2, pf);
  };
  cv.addEventListener("pointerdown", e => { ult = { x: e.clientX, y: e.clientY, t: e.timeStamp }; ema = 0; aplicar(e); }, true);
  cv.addEventListener("pointermove", e => {
   if (!dr) return;
   if (ult) { const dt = Math.max(1, e.timeStamp - ult.t); ema = ema * .8 + .2 * Math.hypot(e.clientX - ult.x, e.clientY - ult.y) / dt; }
   ult = { x: e.clientX, y: e.clientY, t: e.timeStamp }; aplicar(e);
  }, true);
  // trocar de pincel (preset, "Meus pincéis" ou abrir projeto) devolve o Pincel Pro ao padrão
  const _def = Pinceis.definir.bind(Pinceis), _car = Pinceis.carregar.bind(Pinceis), _aj = Pinceis.ajustar.bind(Pinceis);
  Pinceis.definir = function (p, e) { const r = _def(p, e); if (!PinceisPro._interno) { PinceisPro.restaurar(true); Pinceis.cfg.varAng = 0; } PinceisPro.atualizarBotao(); return r; };
  Pinceis.carregar = function (o) { const r = _car(o); if (!PinceisPro._interno) PinceisPro.restaurar(true); PinceisPro.atualizarBotao(); return r; };
  Pinceis.ajustar = function (c, v) { const r = _aj(c, v); PinceisPro.atualizarBotao(); return r; };
  const row = Pinceis.linhaOpcoes();
  if (row) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "⚙ Pincel Pro"; b.title = "Curva de pressão, velocidade, ponta por imagem e variação de ângulo"; b.onclick = PinceisPro.abrir; row.appendChild(b); PinceisPro._btn = b; }
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") PinceisPro.iniciar();
