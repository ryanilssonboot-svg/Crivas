"use strict";
/* =====================================================================
   degrade.js — Ferramenta Degradê (Crivas 1.1), tecla G.
   Arraste no quadro: do ponto de início ao ponto final.
     · Linear ou Radial (o raio é a distância arrastada)
     · Cor → Cor (cor principal → cor secundária) ou Cor → Transparente
     · "Preservar transparência": pinta só onde a camada já tem desenho
   Usa a Opacidade da barra superior. Vale na camada ativa (respeita camada oculta/bloqueada),
   entra no Desfazer e é rasterizado: não muda o formato do projeto.
   ===================================================================== */
class Degrade {
 static cfg = { forma: "linear", modo: "cor-cor", preservar: false, cor2: "#ffffff" };
 static a = null; static b = null;

 static _limpar(o) {
  const r = { forma: "linear", modo: "cor-cor", preservar: false, cor2: "#ffffff" };
  if (o && typeof o === "object") {
   if (o.forma === "radial") r.forma = "radial";
   if (o.modo === "cor-transparente") r.modo = "cor-transparente";
   r.preservar = !!o.preservar;
   if (typeof o.cor2 === "string" && /^#[0-9a-f]{6}$/i.test(o.cor2)) r.cor2 = o.cor2.toLowerCase();
  }
  return r;
 }
 static carregar(o) { Degrade.cfg = Degrade._limpar(o); S.degrade = { ...Degrade.cfg }; Degrade.sincronizarUI(); }
 static _salvar() { S.degrade = { ...Degrade.cfg }; triggerAutoSave(); }

 // Desenha o degradê num canvas do tamanho do quadro. `alvo` (canvas da camada) só é usado em "preservar transparência".
 static gerar(p0, q0, p1, q1, alvo) {
  const c = Degrade.cfg, t = mk(), g = t.getContext("2d");
  const [r, gg, b] = hex2rgb(S.color), fim = c.modo === "cor-transparente" ? `rgba(${r},${gg},${b},0)` : c.cor2;
  const raio = Math.max(1, Math.hypot(p1 - p0, q1 - q0));
  const gr = c.forma === "radial" ? g.createRadialGradient(p0, q0, 0, p0, q0, raio) : g.createLinearGradient(p0, q0, p1, q1);
  gr.addColorStop(0, S.color); gr.addColorStop(1, fim);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (c.preservar && alvo) { g.globalCompositeOperation = "destination-in"; g.drawImage(alvo, 0, 0); }
  return t;
 }

 static aplicar(p0, q0, p1, q1) {
  if (Math.hypot(p1 - p0, q1 - q0) < 2) return false;           // clique sem arrastar: não faz nada (e não polui o desfazer)
  if (!LM[li].v || LM[li].lock) { setStatus("● Camada oculta ou bloqueada", "#e5484d"); return false; }
  ensureKey();
  const alvo = activeCanvas();
  snap();
  const t = Degrade.gerar(p0, q0, p1, q1, Degrade.cfg.preservar ? alvo : null), c = lc();
  c.save(); c.globalCompositeOperation = LM[li].la ? "source-atop" : "source-over"; c.globalAlpha = S.opacity / 100; c.drawImage(t, 0, 0); c.restore();
  dirty();
  return true;
 }

 /* ---------- interface ---------- */
 static sincronizarUI() {
  const c = Degrade.cfg, box = document.getElementById("degradeBox");
  if (!box) return;
  document.getElementById("degForma").value = c.forma; document.getElementById("degModo").value = c.modo;
  document.getElementById("degCor2").value = c.cor2; document.getElementById("degPreservar").checked = c.preservar;
  Pinceis.atualizarOpcoes();
 }
 static montarUI() {
  const row = Pinceis.linhaOpcoes();
  const g = document.createElement("div"); g.className = "tb-group"; g.id = "degradeBox"; g.innerHTML = `<span class="tb-label">Degradê</span>
   <select id="degForma" title="Forma do degradê"><option value="linear">Linear</option><option value="radial">Radial</option></select>
   <select id="degModo" title="Como termina o degradê"><option value="cor-cor">Cor → Cor 2</option><option value="cor-transparente">Cor → Transparente</option></select>
   <label class="kr-opt" title="Cor final do degradê"><span>Cor 2</span><input type="color" id="degCor2" value="#ffffff"></label>
   <button type="button" class="kr-btn" id="degTroca" title="Trocar cor principal e cor 2">⇄</button>
   <label class="exp-check" title="Pinta só onde a camada já tem desenho"><input type="checkbox" id="degPreservar"> <span>Preservar transparência</span></label>`;
  row.appendChild(g);
  const ler = () => { Degrade.cfg = Degrade._limpar({ forma: $("degForma").value, modo: $("degModo").value, preservar: $("degPreservar").checked, cor2: $("degCor2").value }); Degrade._salvar(); };
  ["degForma", "degModo", "degCor2", "degPreservar"].forEach(id => { $(id).onchange = ler; $(id).oninput = ler; });
  $("degTroca").onclick = () => {
   const c1 = S.color; S.color = Degrade.cfg.cor2; $("color").value = S.color; $("color").dispatchEvent(new Event("input", { bubbles: true }));
   Degrade.cfg.cor2 = c1; $("degCor2").value = c1; Degrade._salvar();
  };
  // mostrar o painel só com a ferramenta ativa
  const _setTool = setTool;
  setTool = function (t) { _setTool(t); Pinceis.atualizarOpcoes(); if (tool !== "gradient") { Degrade.a = Degrade.b = null; } render(); };
  // botão da ferramenta e atalho (G)
  const fill = document.querySelector('[data-t="fill"]');
  if (fill && !document.querySelector('[data-t="gradient"]')) {
   const bt = document.createElement("button"); bt.className = "kr-tool-btn"; bt.dataset.t = "gradient"; bt.title = "Degradê (G) — arraste no quadro"; bt.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><defs><linearGradient id="dgIc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a3c"/><stop offset="1" stop-color="#6a4dff"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="3" fill="url(#dgIc)"/></svg>';
   bt.onclick = () => setTool("gradient"); fill.after(bt);
  }
  S.degrade = { ...Degrade.cfg };
  Degrade.sincronizarUI();
 }
}
Degrade.montarUI();

/* ---------- arrastar no quadro ---------- */
cv.addEventListener("pointerdown", e => {
 if (tool !== "gradient" || e.button !== 0 || playing || touchPinching) return;
 e.preventDefault();
 const [p, q] = pt(e);
 if (!LM[li].v || LM[li].lock) { setStatus("● Camada oculta ou bloqueada", "#e5484d"); return; }
 Degrade.a = [p, q]; Degrade.b = [p, q]; cv.setPointerCapture(e.pointerId); render();
});
cv.addEventListener("pointermove", e => { if (tool === "gradient" && Degrade.a) { Degrade.b = pt(e); render(); } });
["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, e => {
 if (tool !== "gradient" || !Degrade.a) return;
 const a = Degrade.a, b = n === "pointerup" ? pt(e) : Degrade.b; Degrade.a = Degrade.b = null;
 if (n === "pointerup") Degrade.aplicar(a[0], a[1], b[0], b[1]);
 render();
}));

/* ---------- pré-visualização enquanto arrasta ---------- */
const _drawDeg = draw;
draw = function () {
 _drawDeg();
 if (playing || tool !== "gradient" || !Degrade.a) return;
 const [p0, q0] = Degrade.a, [p1, q1] = Degrade.b;
 if (Math.hypot(p1 - p0, q1 - q0) < 2) return;
 const prev = Degrade.gerar(p0, q0, p1, q1, Degrade.cfg.preservar ? activeCanvas() : null), z = zoom();
 x.save(); x.globalAlpha = .75 * S.opacity / 100; x.drawImage(prev, 0, 0);
 x.globalAlpha = 1; x.strokeStyle = "#ffffff"; x.lineWidth = 3 * z; x.beginPath(); x.moveTo(p0, q0); x.lineTo(p1, q1); x.stroke();
 x.strokeStyle = "#111111"; x.lineWidth = 1.2 * z; x.stroke();
 if (Degrade.cfg.forma === "radial") { x.setLineDash([5 * z, 4 * z]); x.beginPath(); x.arc(p0, q0, Math.hypot(p1 - p0, q1 - q0), 0, 7); x.stroke(); }
 [[p0, q0], [p1, q1]].forEach(([a, b]) => { x.setLineDash([]); x.beginPath(); x.arc(a, b, 5 * z, 0, 7); x.fillStyle = "#fff"; x.fill(); x.stroke(); });
 x.restore();
};
