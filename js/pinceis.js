"use strict";
/* =====================================================================
   pinceis.js — Motor de pincéis por carimbo (Crivas 1.1).

   O pincel "Clássico" (traço vetorial do canvas) continua exatamente como era e é o
   padrão: projetos e hábitos antigos não mudam. As pontas novas (redonda, macia,
   chata, giz) carimbam uma "ponta" ao longo do traço, como o Krita faz:
     · dureza    0–100  (0 = aerógrafo, 100 = borda firme)
     · espaço    1–100  % do diâmetro entre carimbos
     · fluxo     1–100  tinta por carimbo (acumula dentro do traço; a Opacidade limita o traço todo)
     · grão      0–100  textura de giz/papel
     · achatamento / ângulo (ponta caligráfica) · espalhamento (giz)
   A cor, o tamanho (com pressão da caneta), o estabilizador, a simetria e a borracha
   continuam vindo do app.js. Configuração salva em S.pincel (campo opcional no projeto).
   ===================================================================== */
class Pinceis {
 static PADRAO = { ponta: "classico", dureza: 100, espaco: 10, fluxo: 100, grao: 0, achat: 100, angulo: 0, espalha: 0 };
 static PONTAS = {
  classico: { nome: "Clássico (vetor)" },
  redonda:  { nome: "Redonda",   dureza: 100, espaco: 8,  fluxo: 100, grao: 0,  achat: 100, angulo: 0,  espalha: 0 },
  macia:    { nome: "Macia (aerógrafo)", dureza: 0, espaco: 6, fluxo: 30, grao: 0, achat: 100, angulo: 0, espalha: 0 },
  chata:    { nome: "Chata (caligráfica)", dureza: 100, espaco: 5, fluxo: 100, grao: 0, achat: 28, angulo: 40, espalha: 0 },
  giz:      { nome: "Giz / carvão", dureza: 75, espaco: 14, fluxo: 85, grao: 55, achat: 100, angulo: 0, espalha: 18 }
 };
 static LIMITES = { dureza: [0, 100], espaco: [1, 100], fluxo: [1, 100], grao: [0, 100], achat: [10, 100], angulo: [-180, 180], espalha: [0, 100] };
 static cfg = { ...Pinceis.PADRAO };
 static _cache = new Map();
 static _dist = 0;
 static biblioteca = [];
 static chaveBiblioteca = "crivas_pinceis_personalizados_v1";

 /* ---------- configuração ---------- */
 static _limpar(o) {                                  // valida qualquer objeto vindo de arquivo/UI
  const r = { ...Pinceis.PADRAO };
  if (o && typeof o === "object") {
   if (Object.prototype.hasOwnProperty.call(Pinceis.PONTAS, o.ponta)) r.ponta = o.ponta;
   for (const k of Object.keys(Pinceis.LIMITES)) {
    const v = Number(o[k]);
    if (Number.isFinite(v)) r[k] = Math.min(Pinceis.LIMITES[k][1], Math.max(Pinceis.LIMITES[k][0], v));
   }
  }
  return r;
 }
 // definir("giz") aplica a ponta pronta; definir("giz", {fluxo: 50}) ajusta por cima; definir(null) volta ao clássico.
 static definir(ponta, extra) {
  const base = ponta && Pinceis.PONTAS[ponta] ? { ...Pinceis.PADRAO, ...Pinceis.PONTAS[ponta], ponta } : { ...Pinceis.PADRAO };
  delete base.nome;
  Pinceis.cfg = Pinceis._limpar({ ...base, ...(extra || {}), ponta: base.ponta });
  Pinceis._cache.clear();
  if (typeof S !== "undefined") S.pincel = { ...Pinceis.cfg };
  Pinceis.sincronizarUI();
 }
 static ajustar(campo, valor) {
  Pinceis.cfg = Pinceis._limpar({ ...Pinceis.cfg, [campo]: valor });
  Pinceis._cache.clear();
  if (typeof S !== "undefined") S.pincel = { ...Pinceis.cfg };
  if (typeof triggerAutoSave === "function") triggerAutoSave();
 }
 static carregar(o) { Pinceis.cfg = Pinceis._limpar(o); Pinceis._cache.clear(); if (typeof S !== "undefined") S.pincel = { ...Pinceis.cfg }; Pinceis.sincronizarUI(); }

 /* ---------- biblioteca de pincéis personalizados ---------- */
 static lerBiblioteca() {
  try {
   const v = JSON.parse(localStorage.getItem(Pinceis.chaveBiblioteca) || "[]");
   Pinceis.biblioteca = Array.isArray(v) ? v.filter(x => x && typeof x.nome === "string" && x.cfg && typeof x.cfg === "object").slice(0, 100).map(x => ({ nome: x.nome.slice(0, 40), cfg: Pinceis._limpar(x.cfg) })) : [];
  } catch (_) { Pinceis.biblioteca = []; }
 }
 static salvarBiblioteca() {
  try { localStorage.setItem(Pinceis.chaveBiblioteca, JSON.stringify(Pinceis.biblioteca)); return true; }
  catch (_) { if (typeof Aviso !== "undefined" && Aviso.erro) Aviso.erro("Não foi possível salvar a biblioteca de pincéis neste navegador."); return false; }
 }
 static atualizarBiblioteca(selecionar = -1) {
  const sel = document.getElementById("pincelSalvos"); if (!sel) return;
  const anterior = selecionar >= 0 ? String(selecionar) : sel.value;
  sel.replaceChildren();
  const vazio = document.createElement("option"); vazio.value = ""; vazio.textContent = "— Meus pincéis —"; sel.appendChild(vazio);
  Pinceis.biblioteca.forEach((b, i) => { const op = document.createElement("option"); op.value = String(i); op.textContent = b.nome; sel.appendChild(op); });
  if (anterior !== "" && Number.isInteger(+anterior) && Pinceis.biblioteca[+anterior]) sel.value = anterior;
  Pinceis.atualizarAcoesBiblioteca();
 }
 static atualizarAcoesBiblioteca() {
  const sel = document.getElementById("pincelSalvos"), ok = !!(sel && sel.value !== "" && Pinceis.biblioteca[+sel.value]);
  ["pincelDuplicar", "pincelRenomear", "pincelExcluir", "pincelSubir", "pincelDescer"].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = !ok; });
 }
 static nomeDisponivel(nome, ignorar = -1) {
  const base = nome.trim().slice(0, 40); if (!base) return "";
  let n = base, i = 2;
  while (Pinceis.biblioteca.some((b, k) => k !== ignorar && b.nome.toLocaleLowerCase() === n.toLocaleLowerCase())) n = `${base.slice(0, 35)} (${i++})`;
  return n;
 }
 static salvarPersonalizado() {
  const inp = document.getElementById("pincelNome"), nome = Pinceis.nomeDisponivel(inp ? inp.value : "");
  if (!nome) { if (inp) { inp.focus(); inp.placeholder = "Digite um nome primeiro"; } return; }
  if (Pinceis.biblioteca.length >= 100) { if (typeof Aviso !== "undefined" && Aviso.erro) Aviso.erro("A biblioteca aceita até 100 pincéis."); return; }
  Pinceis.biblioteca.push({ nome, cfg: { ...Pinceis.cfg } }); Pinceis.salvarBiblioteca(); Pinceis.atualizarBiblioteca(Pinceis.biblioteca.length - 1);
  if (inp) inp.value = nome;
  if (typeof Aviso !== "undefined" && Aviso.ok) Aviso.ok(`Pincel “${nome}” salvo.`);
 }
 static duplicarPersonalizado() {
  const sel = document.getElementById("pincelSalvos"), i = sel ? +sel.value : -1, b = Pinceis.biblioteca[i]; if (!b) return;
  const nome = Pinceis.nomeDisponivel(`${b.nome} cópia`); if (Pinceis.biblioteca.length >= 100) return;
  Pinceis.biblioteca.splice(i + 1, 0, { nome, cfg: { ...b.cfg } }); Pinceis.salvarBiblioteca(); Pinceis.atualizarBiblioteca(i + 1);
  const inp = document.getElementById("pincelNome"); if (inp) inp.value = nome;
 }
 static renomearPersonalizado() {
  const sel = document.getElementById("pincelSalvos"), i = sel ? +sel.value : -1, b = Pinceis.biblioteca[i], inp = document.getElementById("pincelNome"); if (!b || !inp) return;
  const nome = Pinceis.nomeDisponivel(inp.value, i); if (!nome) return;
  b.nome = nome; Pinceis.salvarBiblioteca(); Pinceis.atualizarBiblioteca(i); inp.value = nome;
 }
 static excluirPersonalizado() {
  const sel = document.getElementById("pincelSalvos"), i = sel ? +sel.value : -1; if (!Pinceis.biblioteca[i]) return;
  Pinceis.biblioteca.splice(i, 1); Pinceis.salvarBiblioteca(); Pinceis.atualizarBiblioteca();
  const inp = document.getElementById("pincelNome"); if (inp) inp.value = "";
 }
 static moverPersonalizado(delta) {
  const sel = document.getElementById("pincelSalvos"), i = sel ? +sel.value : -1, j = i + delta; if (!Pinceis.biblioteca[i] || j < 0 || j >= Pinceis.biblioteca.length) return;
  [Pinceis.biblioteca[i], Pinceis.biblioteca[j]] = [Pinceis.biblioteca[j], Pinceis.biblioteca[i]]; Pinceis.salvarBiblioteca(); Pinceis.atualizarBiblioteca(j);
 }
 static aplicarPersonalizado(i) {
  const b = Pinceis.biblioteca[i]; if (!b) return;
  Pinceis.cfg = Pinceis._limpar(b.cfg); Pinceis._cache.clear(); if (typeof S !== "undefined") S.pincel = { ...Pinceis.cfg };
  Pinceis.sincronizarUI(); if (typeof triggerAutoSave === "function") triggerAutoSave();
  const inp = document.getElementById("pincelNome"); if (inp) inp.value = b.nome;
 }

 /* ---------- integração com o traço (chamado de app.js) ---------- */
 static usa() { return Pinceis.cfg.ponta !== "classico" && (tool === "brush" || tool === "eraser"); }
 static iniciar() { Pinceis._dist = 0; }
 static _rgb() { return tool === "eraser" ? "0,0,0" : hex2rgb(S.color).join(","); }

 static _ponta(tam, cor, variante) {
  const c = Pinceis.cfg, d = Math.max(2, Math.ceil(tam)) + 2;
  const chave = [d, Math.round(tam * 2), cor, c.dureza, c.achat, c.angulo, c.grao, variante].join("|");
  let t = Pinceis._cache.get(chave);
  if (t) return t;
  if (Pinceis._cache.size > 96) Pinceis._cache.clear();
  t = document.createElement("canvas"); t.width = t.height = d;
  const g = t.getContext("2d"), r = Math.max(.5, tam / 2), h = c.dureza / 100;
  g.translate(d / 2, d / 2); g.rotate(c.angulo * Math.PI / 180); g.scale(1, c.achat / 100);
  const gr = g.createRadialGradient(0, 0, r * Math.min(h, .98), 0, 0, r);
  gr.addColorStop(0, `rgba(${cor},1)`);
  if (h < 1) gr.addColorStop(.55, `rgba(${cor},.45)`);
  gr.addColorStop(1, `rgba(${cor},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  if (c.grao > 0) {                                  // textura: ruído que "fura" a ponta (4 variações, sorteadas por carimbo)
   g.setTransform(1, 0, 0, 1, 0, 0);
   const n = document.createElement("canvas"); n.width = n.height = d;
   const ng = n.getContext("2d"), id = ng.createImageData(d, d), k = c.grao / 100;
   for (let i = 0; i < id.data.length; i += 4) id.data[i + 3] = Math.random() < k ? 40 + Math.random() * 215 : 0;
   ng.putImageData(id, 0, 0);
   g.globalCompositeOperation = "destination-out"; g.drawImage(n, 0, 0);
  }
  Pinceis._cache.set(chave, t);
  return t;
 }

 // Posições dos carimbos ao longo da curva (mx,my)→controle(lx,ly)→(nx,ny). Mantém a distância restante entre chamadas.
 static pontos(ax, ay, cx, cy, bx, by, tam) {
  const c = Pinceis.cfg, sp = Math.max(.5, tam * c.espaco / 100), out = [];
  const len = Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy);
  const n = Math.max(1, Math.min(2000, Math.ceil(len / Math.max(.5, sp / 2))));
  let px = ax, py = ay;
  for (let i = 1; i <= n; i++) {
   const t = i / n, u = 1 - t, x = u * u * ax + 2 * u * t * cx + t * t * bx, y = u * u * ay + 2 * u * t * cy + t * t * by;
   const d = Math.hypot(x - px, y - py);
   if (d > 0) {
    Pinceis._dist += d;
    while (Pinceis._dist >= sp) { Pinceis._dist -= sp; const f = 1 - Pinceis._dist / d; out.push(Pinceis._carimbo(px + (x - px) * f, py + (y - py) * f, tam)); }
   }
   px = x; py = y;
  }
  return out;
 }
 static _carimbo(x, y, tam) {                         // sorteios feitos UMA vez, para a simetria repetir o mesmo carimbo
  const c = Pinceis.cfg, e = c.espalha / 100 * tam;
  return [x + (e ? (Math.random() - .5) * 2 * e : 0), y + (e ? (Math.random() - .5) * 2 * e : 0), c.grao > 0 ? (Math.random() * 4) | 0 : 0];
 }
 static inicio(x, y, tam) { Pinceis.iniciar(); return [Pinceis._carimbo(x, y, tam)]; }

 static carimbar(c, pts) {
  if (!pts.length) return;
  const tam = c.lineWidth, cor = Pinceis._rgb(), ga = c.globalAlpha;
  c.globalAlpha = ga * Pinceis.cfg.fluxo / 100;
  for (const [x, y, v] of pts) { const t = Pinceis._ponta(tam, cor, v); c.drawImage(t, x - t.width / 2, y - t.height / 2); }
  c.globalAlpha = ga;
 }

 /* ---------- interface ---------- */
 static sincronizarUI() {
  const c = Pinceis.cfg, set = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; const l = document.getElementById(id + "V"); if (l) l.textContent = v; } };
  set("pincelPonta", c.ponta); set("pincelDureza", c.dureza); set("pincelEspaco", c.espaco); set("pincelFluxo", c.fluxo); set("pincelGrao", c.grao);
  const box = document.getElementById("pincelBox");
  if (box) box.classList.toggle("pincel-classico", c.ponta === "classico");
  Pinceis.atualizarOpcoes();
 }
 // Faixa de opções da ferramenta (abaixo das ferramentas): só aparece quando a ferramenta ativa tem opções.
 static linhaOpcoes() {
  let row = document.getElementById("row-options");
  if (!row) {                                          // fica SEMPRE visível (altura fixa): o quadro não pula de lugar ao trocar de ferramenta
   row = document.createElement("div"); row.className = "tb-row"; row.id = "row-options";
   row.innerHTML = '<span class="tb-label" id="optDica" style="opacity:.6">Opções da ferramenta: esta ferramenta não tem ajustes extras.</span>';
   document.getElementById("top-toolbars").appendChild(row);
  }
  return row;
 }
 static atualizarOpcoes() {
  const row = document.getElementById("row-options"); if (!row) return;
  const pin = document.getElementById("pincelBox"), deg = document.getElementById("degradeBox");
  const mostraPin = typeof tool !== "undefined" && (tool === "brush" || tool === "eraser"), mostraDeg = typeof tool !== "undefined" && tool === "gradient";
  if (pin) pin.style.display = mostraPin ? "" : "none";
  if (deg) deg.style.display = mostraDeg ? "" : "none";
  const dica = document.getElementById("optDica"); if (dica) dica.style.display = (mostraPin || mostraDeg) ? "none" : "";
 }
 static montarUI() {
  const row = Pinceis.linhaOpcoes();
  if (document.getElementById("pincelBox")) return;
  const g = document.createElement("div"); g.className = "tb-group"; g.id = "pincelBox";
  const slider = (id, rot, min, max, dica) => `<label class="kr-opt" title="${dica}"><span>${rot}</span><input type="range" id="${id}" min="${min}" max="${max}" value="${Pinceis.cfg[id.replace("pincel", "").toLowerCase()] ?? 0}"><span id="${id}V"></span></label>`;
  g.innerHTML = `<span class="tb-label">🖌 Ponta</span>
   <select id="pincelPonta" title="Tipo de ponta do pincel">${Object.entries(Pinceis.PONTAS).map(([k, v]) => `<option value="${k}">${v.nome}</option>`).join("")}</select>
   ${slider("pincelDureza", "Dureza", 0, 100, "0 = macio como aerógrafo · 100 = borda firme")}
   ${slider("pincelEspaco", "Espaço", 1, 100, "Distância entre carimbos (% do tamanho)")}
   ${slider("pincelFluxo", "Fluxo", 1, 100, "Quanta tinta cada carimbo deposita")}
   ${slider("pincelGrao", "Grão", 0, 100, "Textura de giz/papel")}
   <span class="pincel-sep"></span><span class="tb-label">Meus pincéis</span>
   <input id="pincelNome" class="pincel-nome" maxlength="40" placeholder="Nome do pincel" aria-label="Nome do pincel personalizado">
   <button type="button" id="pincelSalvar" title="Salvar configuração atual">＋ Salvar</button>
   <select id="pincelSalvos" title="Selecionar um pincel salvo"><option value="">— Meus pincéis —</option></select>
   <button type="button" id="pincelDuplicar" title="Duplicar pincel selecionado" disabled>⧉</button>
   <button type="button" id="pincelRenomear" title="Renomear pincel selecionado" disabled>✎</button>
   <button type="button" id="pincelExcluir" title="Excluir pincel selecionado" disabled>×</button>
   <button type="button" id="pincelSubir" title="Mover para cima" disabled>↑</button>
   <button type="button" id="pincelDescer" title="Mover para baixo" disabled>↓</button>`;
  row.appendChild(g);
  Pinceis.lerBiblioteca();
  document.getElementById("pincelSalvar").onclick = () => Pinceis.salvarPersonalizado();
  document.getElementById("pincelSalvos").onchange = e => { Pinceis.atualizarAcoesBiblioteca(); if (e.target.value !== "") Pinceis.aplicarPersonalizado(+e.target.value); };
  document.getElementById("pincelDuplicar").onclick = () => Pinceis.duplicarPersonalizado();
  document.getElementById("pincelRenomear").onclick = () => Pinceis.renomearPersonalizado();
  document.getElementById("pincelExcluir").onclick = () => Pinceis.excluirPersonalizado();
  document.getElementById("pincelSubir").onclick = () => Pinceis.moverPersonalizado(-1);
  document.getElementById("pincelDescer").onclick = () => Pinceis.moverPersonalizado(1);
  Pinceis.atualizarBiblioteca();
  document.getElementById("pincelPonta").onchange = e => { Pinceis.definir(e.target.value); if (typeof triggerAutoSave === "function") triggerAutoSave(); };
  [["pincelDureza", "dureza"], ["pincelEspaco", "espaco"], ["pincelFluxo", "fluxo"], ["pincelGrao", "grao"]].forEach(([id, campo]) => {
   document.getElementById(id).oninput = e => { Pinceis.ajustar(campo, +e.target.value); document.getElementById(id + "V").textContent = Pinceis.cfg[campo]; };
  });
  Pinceis.sincronizarUI();
 }
}
Pinceis.montarUI();
