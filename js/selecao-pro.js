"use strict";
/* =====================================================================
   selecao-pro.js — Somar/subtrair seleções e operações sobre elas.
   · Laço ou varinha com Shift  → SOMA à seleção acumulada;  com Alt (ou Ctrl) → SUBTRAI.
   · Sem tecla, a seleção funciona como antes (levanta na hora e substitui a acumulada).
   · Botões: Inverter, Expandir, Contrair, Suavizar, Levantar (Enter) e Limpar (Esc).
   · Espelhar H/V o objeto flutuante. Para escala livre e distorção use Perspectiva/Deformar.
   ===================================================================== */
class SelPro {
 static acc = null;
 static tint = null;
 static mod = { soma: false, sub: false };
 static raio = 4;
 static _lev = null;

 static nova() { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; }
 static limpar() { SelPro.acc = null; SelPro.tint = null; if (typeof render === "function") render(); }
 static temPixels(c) { const d = c.getContext("2d").getImageData(0, 0, W, H).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return true; return false; }

 static combinar(m, modo) {
  if (!SelPro.acc) { if (modo === "sub") { setStatus("● Some uma seleção (Shift) antes de subtrair", "#e8a85b"); return; } SelPro.acc = SelPro.nova(); }
  const g = SelPro.acc.getContext("2d");
  g.globalCompositeOperation = modo === "sub" ? "destination-out" : "source-over"; g.drawImage(m, 0, 0); g.globalCompositeOperation = "source-over";
  SelPro.atualizar();
 }
 static atualizar() {
  if (SelPro.acc && !SelPro.temPixels(SelPro.acc)) SelPro.acc = null;
  if (!SelPro.acc) { SelPro.tint = null; render(); return; }
  const t = SelPro.nova(), g = t.getContext("2d"); g.drawImage(SelPro.acc, 0, 0);
  g.globalCompositeOperation = "source-in"; g.fillStyle = "rgba(139,61,255,.45)"; g.fillRect(0, 0, W, H);
  SelPro.tint = t; render();
 }
 static _exige() { if (SelPro.acc) return true; setStatus("● Faça uma seleção com Shift (somar) primeiro", "#e8a85b"); return false; }

 static _inverso(src) { const o = SelPro.nova(), g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out"; g.drawImage(src, 0, 0); return o; }
 static _dilatar(src, r) {
  const o = SelPro.nova(), g = o.getContext("2d"); g.drawImage(src, 0, 0);
  const N = Math.min(48, Math.max(12, Math.ceil(r * 3)));
  for (const rr of [r, r / 2]) for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI; g.drawImage(src, Math.cos(a) * rr, Math.sin(a) * rr); }
  return o;
 }
 static inverter() { if (!SelPro._exige()) return; SelPro.acc = SelPro._inverso(SelPro.acc); SelPro.atualizar(); }
 static expandir() { if (!SelPro._exige()) return; SelPro.acc = SelPro._dilatar(SelPro.acc, SelPro.raio); SelPro.atualizar(); }
 static contrair() { if (!SelPro._exige()) return; SelPro.acc = SelPro._inverso(SelPro._dilatar(SelPro._inverso(SelPro.acc), SelPro.raio)); SelPro.atualizar(); }
 static suavizar() {
  if (!SelPro._exige()) return;
  const o = SelPro.nova(), g = o.getContext("2d");
  if (typeof g.filter !== "string") { setStatus("● Este navegador não suporta suavizar a seleção", "#e5484d"); return; }
  g.filter = `blur(${SelPro.raio}px)`; g.drawImage(SelPro.acc, 0, 0); g.filter = "none";
  const id = g.getImageData(0, 0, W, H), d = id.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 128 ? 255 : 0;
  g.putImageData(id, 0, 0); SelPro.acc = o; SelPro.atualizar();
 }
 static levantar() { if (!SelPro._exige()) return; const m = SelPro.acc; SelPro.limpar(); SelPro._lev(m); }

 static espelhar(horizontal) {
  const f = MV.f;
  if (!f || !f.cv) { setStatus("● Selecione algo primeiro (Laço, Varinha ou Mover)", "#e8a85b"); return; }
  if (f.mesh) { setStatus("● Aplique a deformação antes de espelhar", "#e8a85b"); return; }
  const c = f.cv, t = document.createElement("canvas"); t.width = c.width; t.height = c.height; t.getContext("2d").drawImage(c, 0, 0);
  const g = c.getContext("2d"); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  if (horizontal) { g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); }
  g.drawImage(t, 0, 0); g.restore(); render();
 }

 static iniciar() {
  if (typeof document === "undefined" || typeof levantarMascara !== "function") return;
  SelPro._lev = levantarMascara;
  levantarMascara = function (m) {
   const modo = SelPro.mod.sub ? "sub" : SelPro.mod.soma ? "add" : null;
   if (modo) { SelPro.combinar(m, modo); return true; }
   SelPro.limpar();
   return SelPro._lev(m);
  };
  const ler = e => { SelPro.mod.soma = e.shiftKey && !(e.altKey || e.ctrlKey); SelPro.mod.sub = e.altKey || e.ctrlKey; };
  ["pointerdown", "pointerup"].forEach(n => cv.addEventListener(n, ler, true));
  window.addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
   ler(e);
   if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
   if (tool !== "lasso" && tool !== "wand") return;
   if (e.key === "Enter" && SelPro.acc) { e.preventDefault(); SelPro.levantar(); }
   else if (e.key === "Escape" && SelPro.acc) { e.preventDefault(); SelPro.limpar(); }
  });
  window.addEventListener("keyup", ler); window.addEventListener("blur", () => { SelPro.mod.soma = SelPro.mod.sub = false; });
  const _d = draw;
  draw = function () { _d(); if (SelPro.tint && !playing) { x.save(); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.drawImage(SelPro.tint, 0, 0); x.restore(); } };
  const alvo = document.getElementById("transfGroup") || document.getElementById("objectToolsGroup");
  if (!alvo) return;
  const g = document.createElement("div"); g.className = "kr-group"; g.id = "selProGroup";
  const btn = (t, tit, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = t; b.title = tit; b.onclick = fn; return b; };
  const raio = document.createElement("input"); raio.type = "number"; raio.min = 1; raio.max = 64; raio.value = SelPro.raio; raio.style.width = "46px"; raio.title = "Raio (px) de Expandir, Contrair e Suavizar";
  raio.onchange = () => { SelPro.raio = Math.min(64, Math.max(1, Math.round(Number(raio.value) || 4))); raio.value = SelPro.raio; };
  g.append(btn("⇆", "Espelhar horizontalmente o objeto flutuante", () => SelPro.espelhar(true)), btn("⇅", "Espelhar verticalmente o objeto flutuante", () => SelPro.espelhar(false)),
   btn("◐ Inverter", "Inverter a seleção acumulada (Shift soma, Alt subtrai)", SelPro.inverter), btn("⊕ Expandir", "Expandir a seleção", SelPro.expandir),
   btn("⊖ Contrair", "Contrair a seleção", SelPro.contrair), btn("≋ Suavizar", "Suavizar as bordas da seleção", SelPro.suavizar), raio,
   btn("⬆ Levantar", "Levantar a seleção acumulada para mover (Enter)", SelPro.levantar), btn("✖", "Descartar a seleção acumulada (Esc)", SelPro.limpar));
  alvo.after(g);
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") SelPro.iniciar();
