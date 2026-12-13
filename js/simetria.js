"use strict";
/* =====================================================================
   simetria.js — Desenho simétrico (espelho).
   Você desenha de um lado e o(s) outro(s) aparece(m) junto, em tempo real.
     · Vertical   |  espelha esquerda ↔ direita (eixo vertical arrastável)
     · Horizontal —  espelha em cima ↔ embaixo   (eixo horizontal arrastável)
     · 4 lados    +  os dois eixos juntos
     · Radial     ✺  N repetições girando em volta do centro (2 a 24), com opção "com espelho" (caleidoscópio)
   Vale para pincel, lápis, borracha, linha, retângulo, círculo e carimbos de forma/imagem.
   Como funciona: o traço original é desenhado e depois repetido com transformações
   do canvas (espelho/rotação) — o mesmo código de desenho, sem duplicar a lógica.
   ===================================================================== */
class Simetria {
 static MODOS = [["off", "Desligada"], ["v", "Vertical  |"], ["h", "Horizontal  —"], ["vh", "4 lados  +"], ["radial", "Radial  ✺"]];

 static get cfg() {
  const c = S.sim = S.sim || {};
  if (!Simetria.MODOS.some(m => m[0] === c.modo)) c.modo = "off";
  c.n = Math.max(2, Math.min(24, Math.round(Number(c.n)) || 6));
  c.ax = Number.isFinite(c.ax) ? Math.max(0, Math.min(W, c.ax)) : W / 2;
  c.ay = Number.isFinite(c.ay) ? Math.max(0, Math.min(H, c.ay)) : H / 2;
  c.espelho = !!c.espelho;
  return c;
 }
 static get ativa() { return Simetria.cfg.modo !== "off"; }

 // produto de matrizes afins no formato do canvas [a,b,c,d,e,f]: aplica B primeiro, depois A
 static mul(A, B) {
  return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
   A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
 }
 static rotacao(ang, cx, cy) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
 }

 // Transformações EXTRAS (a identidade — o traço original — não entra)
 static matrizes() {
  const { modo, n, ax, ay, espelho } = Simetria.cfg, V = [-1, 0, 0, 1, 2 * ax, 0], Hh = [1, 0, 0, -1, 0, 2 * ay];
  if (modo === "v") return [V];
  if (modo === "h") return [Hh];
  if (modo === "vh") return [V, Hh, [-1, 0, 0, -1, 2 * ax, 2 * ay]];
  if (modo === "radial") {
   const r = [];
   for (let k = 0; k < n; k++) {
    const R = Simetria.rotacao(2 * Math.PI * k / n, ax, ay);
    if (k) r.push(R);
    if (espelho) r.push(Simetria.mul(R, V));
   }
   return r;
  }
  return [];
 }

 // Executa fn() uma vez para cada cópia simétrica, com o contexto transformado
 static aplicar(g, fn) {
  if (!Simetria.ativa) return;
  for (const m of Simetria.matrizes()) { g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); fn(); g.restore(); }
 }

 /* ---------- guias na tela (não saem na exportação) ---------- */
 static alca() {
  const { modo, ax, ay } = Simetria.cfg, z = zoom();
  if (modo === "v") return [ax, 16 * z];
  if (modo === "h") return [16 * z, ay];
  return [ax, ay];
 }
 static desenharGuias() {
  if (!Simetria.ativa || playing) return;
  const { modo, n, ax, ay } = Simetria.cfg, z = zoom();
  x.save(); x.strokeStyle = "rgba(0,190,230,.85)"; x.fillStyle = "rgba(0,190,230,.18)"; x.lineWidth = 1.5 * z; x.setLineDash([7 * z, 5 * z]);
  x.beginPath();
  if (modo === "v" || modo === "vh") { x.moveTo(ax, 0); x.lineTo(ax, H); }
  if (modo === "h" || modo === "vh") { x.moveTo(0, ay); x.lineTo(W, ay); }
  if (modo === "radial") for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n - Math.PI / 2; x.moveTo(ax, ay); x.lineTo(ax + Math.cos(a) * 2000, ay + Math.sin(a) * 2000); }
  x.stroke(); x.setLineDash([]);
  const [hx, hy] = Simetria.alca();
  x.fillStyle = "#fff"; x.strokeStyle = "#00bee6"; x.lineWidth = 2 * z;
  x.beginPath(); x.arc(hx, hy, 7 * z, 0, 7); x.fill(); x.stroke();
  x.restore();
 }

 /* ---------- interface ---------- */
 static sincronizarUI() {
  const c = Simetria.cfg, m = $("simModo");
  if (!m) return;
  m.value = c.modo; $("simN").value = c.n; $("simEsp").checked = c.espelho;
  $("simRadialBox").style.display = c.modo === "radial" ? "inline-flex" : "none";
  $("simCentro").style.display = c.modo === "off" ? "none" : "";
  $("simBtn").classList.toggle("on", c.modo !== "off");
  render();
 }
 static definir(campo, valor) { Simetria.cfg[campo] = valor; Simetria.sincronizarUI(); triggerAutoSave(); }
 static ciclar() { const i = Simetria.MODOS.findIndex(m => m[0] === Simetria.cfg.modo); Simetria.definir("modo", Simetria.MODOS[(i + 1) % Simetria.MODOS.length][0]); }
}

(function iniciarSimetria() {
 S.sim = S.sim || { modo: "off", n: 6, ax: W / 2, ay: H / 2, espelho: false };

 // grupo na barra de ferramentas
 const grupo = document.createElement("div"); grupo.className = "kr-group"; grupo.id = "simGroup";
 grupo.innerHTML = `<button class="kr-btn" id="simBtn" title="Desenho simétrico (Y alterna os modos): desenhe de um lado e o outro aparece junto">⧫ Simetria</button>
  <select id="simModo" title="Tipo de simetria">${Simetria.MODOS.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select>
  <span id="simRadialBox" style="display:none;align-items:center;gap:4px;font-size:11px"><span>×</span><input type="number" id="simN" min="2" max="24" value="6" style="width:38px" title="Quantidade de repetições">
   <label title="Com espelho (caleidoscópio)"><input type="checkbox" id="simEsp"> espelho</label></span>
  <button class="kr-btn" id="simCentro" title="Voltar o eixo para o centro do quadro" style="display:none">⌖</button>`;
 const alvo = $("boneToolsGroup"); alvo.parentNode.insertBefore(grupo, alvo);

 $("simBtn").onclick = () => Simetria.ciclar();
 $("simModo").onchange = e => Simetria.definir("modo", e.target.value);
 $("simN").oninput = e => Simetria.definir("n", +e.target.value);
 $("simEsp").onchange = e => Simetria.definir("espelho", e.target.checked);
 $("simCentro").onclick = () => { Simetria.cfg.ax = W / 2; Simetria.cfg.ay = H / 2; render(); triggerAutoSave(); };
 addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return; if (isTextEntry(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key.toLowerCase() === "y") Simetria.ciclar(); });

 // arrastar o eixo pela alça (só com ferramentas de desenho, para não atrapalhar o traço)
 const FERRAMENTAS = ["brush", "pencil", "eraser", "line", "rectangle", "circle", "stamp"];
 let arrasto = false;
 cv.addEventListener("pointerdown", e => {
  if (!Simetria.ativa || playing || e.button !== 0 || !FERRAMENTAS.includes(tool)) return;
  const [p, q] = pt(e), [hx, hy] = Simetria.alca();
  if (Math.hypot(p - hx, q - hy) > 14 * zoom()) return;
  e.stopImmediatePropagation(); e.preventDefault(); arrasto = true; cv.setPointerCapture(e.pointerId);
 }, true);
 cv.addEventListener("pointermove", e => {
  if (!arrasto) return;
  const [p, q] = pt(e), c = Simetria.cfg;
  if (c.modo !== "h") c.ax = Math.max(0, Math.min(W, p));
  if (c.modo !== "v") c.ay = Math.max(0, Math.min(H, q));
  render();
 }, true);
 ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { if (arrasto) { arrasto = false; triggerAutoSave(); } }, true));

 const _drawSim = draw; draw = function () { _drawSim(); Simetria.desenharGuias(); };
 Simetria.sincronizarUI();
})();
