"use strict";
/* =====================================================================
   trilhas.js — Movimento: quadros-chave de transformação com curvas de easing,
   câmera animável e intervalo de reprodução (loop).
   · Cada camada pode ter uma trilha: chaves {q, x, y, s%, r°, o%, e} em quadros.
     Entre duas chaves, os valores são interpolados com a curva `e` da chave de saída.
   · A câmera usa o mesmo motor (x,y = centro; s = zoom %; r = rotação) e define o
     enquadramento da reprodução e da exportação.
   · O pivô das camadas é o centro do quadro. Guardado em `xf` no projeto.
   · Segurar um desenho por vários quadros já era possível: é só não criar quadro-chave.
   ===================================================================== */
class Trilhas {
 static ID = { x: 0, y: 0, s: 100, r: 0, o: 100 };
 static EASES = [["linear", "Linear"], ["in", "Entrada (acelera)"], ["out", "Saída (freia)"], ["inout", "Suave"], ["custom", "Personalizada"]];
 static dados = { cam: {}, camera: [], laco: { on: false, de: 0, ate: 0 } };

 /* ---------- matemática (pura) ---------- */
 // Curva de easing: nome ou [x1,y1,x2,y2] (Bézier cúbica de (0,0) a (1,1)); u 0–1 → 0–1.
 static ease(e, u) {
  u = Math.min(1, Math.max(0, u));
  if (Array.isArray(e) && e.length === 4) {
   let lo = 0, hi = 1;
   for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2, v = 1 - t, xx = 3 * v * v * t * e[0] + 3 * v * t * t * e[2] + t * t * t; if (xx < u) lo = t; else hi = t; }
   const t = (lo + hi) / 2, v = 1 - t;
   return 3 * v * v * t * e[1] + 3 * v * t * t * e[3] + t * t * t;
  }
  if (e === "in") return u * u;
  if (e === "out") return 1 - (1 - u) * (1 - u);
  if (e === "inout") return u * u * (3 - 2 * u);
  return u;
 }
 static ehIdentidade(v) { return !v || (v.x === 0 && v.y === 0 && v.s === 100 && v.r === 0 && v.o === 100); }
 // Valor da trilha no quadro q (lista ordenada por q). Sem chaves: identidade.
 static valor(lista, q) {
  const cp = k => ({ x: k.x, y: k.y, s: k.s, r: k.r, o: k.o });
  if (!lista || !lista.length) return { ...Trilhas.ID };
  if (q <= lista[0].q) return cp(lista[0]);
  const ult = lista[lista.length - 1];
  if (q >= ult.q) return cp(ult);
  let i = 0; while (i < lista.length - 2 && lista[i + 1].q <= q) i++;
  const a = lista[i], b = lista[i + 1], u = Trilhas.ease(a.e, (q - a.q) / (b.q - a.q)), L = (p, z) => p + (z - p) * u;
  return { x: L(a.x, b.x), y: L(a.y, b.y), s: L(a.s, b.s), r: L(a.r, b.r), o: L(a.o, b.o) };
 }
 static valorCamada(l, q) { return Trilhas.valor(Trilhas.dados.cam[l], q); }
 static inserir(lista, chave) {
  const i = lista.findIndex(k => k.q === chave.q);
  if (i >= 0) lista[i] = chave; else { lista.push(chave); lista.sort((a, b) => a.q - b.q); }
  return lista;
 }
 static remover(lista, q) { const i = lista.findIndex(k => k.q === q); if (i >= 0) lista.splice(i, 1); return lista; }
 // Ao apagar a camada i, as trilhas das seguintes descem um índice.
 static apagarCamada(i) {
  const cam = Trilhas.dados.cam, novo = {};
  Object.keys(cam).forEach(k => { const n = Number(k); if (n < i) novo[n] = cam[k]; else if (n > i) novo[n - 1] = cam[k]; });
  Trilhas.dados.cam = novo;
 }
 // Próximo quadro da reprodução, respeitando o intervalo de loop (se ligado).
 static proximo(cur, maxF) {
  const l = Trilhas.dados.laco;
  if (l && l.on && l.ate > l.de) return cur >= l.ate || cur < l.de ? l.de : cur + 1;
  return (cur + 1) % (Math.max(maxF, 1) + 1);
 }

 /* ---------- validação (arquivo → memória) ---------- */
 static limparChave(k) {
  if (!k || typeof k !== "object") return null;
  const n = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  let e = k.e;
  if (Array.isArray(e) && e.length === 4 && e.every(v => Number.isFinite(Number(v)))) e = [n(e[0], 0, 1, .33), n(e[1], -1, 2, .33), n(e[2], 0, 1, .67), n(e[3], -1, 2, .67)];
  else e = ["linear", "in", "out", "inout"].includes(e) ? e : "linear";
  return { q: Math.round(n(k.q, 0, 9999, 0)), x: n(k.x, -1e5, 1e5, 0), y: n(k.y, -1e5, 1e5, 0), s: n(k.s, 1, 5000, 100), r: n(k.r, -36000, 36000, 0), o: n(k.o, 0, 100, 100), e };
 }
 static limpar(d) {
  const r = { cam: {}, camera: [], laco: { on: false, de: 0, ate: 0 } };
  if (!d || typeof d !== "object") return r;
  const lista = a => { const o = []; (Array.isArray(a) ? a.slice(0, 600) : []).forEach(k => { const c = Trilhas.limparChave(k); if (c) Trilhas.inserir(o, c); }); return o; };
  Object.keys(d.cam && typeof d.cam === "object" ? d.cam : {}).slice(0, 80).forEach(k => { const n = Number(k); if (Number.isInteger(n) && n >= 0 && n < 200) { const l = lista(d.cam[k]); if (l.length) r.cam[n] = l; } });
  r.camera = lista(d.camera);
  if (d.laco && typeof d.laco === "object") {
   const de = Math.max(0, Math.min(9999, Math.round(Number(d.laco.de) || 0))), ate = Math.max(0, Math.min(9999, Math.round(Number(d.laco.ate) || 0)));
   r.laco = { on: !!d.laco.on && ate > de, de, ate };
  }
  return r;
 }
 static carregar(d) { Trilhas.dados = Trilhas.limpar(d); if (typeof render === "function") render(); Trilhas.sync(); }
 static paraProjeto() { return { xf: Trilhas.dados }; }
 static temAlgo() { const d = Trilhas.dados; return d.camera.length > 0 || Object.keys(d.cam).length > 0; }

 /* ---------- aplicação no desenho ---------- */
 static aplicar(g, v, w, h) {
  g.translate(w / 2 + v.x, h / 2 + v.y); g.rotate(v.r * Math.PI / 180); g.scale(v.s / 100, v.s / 100); g.translate(-w / 2, -h / 2);
  g.globalAlpha *= v.o / 100;
 }
 static aplicarCamera(g, q) {
  const v = Trilhas.valor(Trilhas.dados.camera, q);
  if (Trilhas.ehIdentidade(v)) return;
  g.translate(W / 2, H / 2); g.scale(v.s / 100, v.s / 100); g.rotate(-v.r * Math.PI / 180); g.translate(-(W / 2 + v.x), -(H / 2 + v.y));
 }

 /* ---------- interface ---------- */
 static _alvo() { const s = document.getElementById("trAlvo"); return s ? s.value : "camada"; }
 static _lista(criar) {
  if (Trilhas._alvo() === "camera") return Trilhas.dados.camera;
  if (!Trilhas.dados.cam[li] && criar) Trilhas.dados.cam[li] = [];
  return Trilhas.dados.cam[li] || [];
 }
 static _mudou() { F.forEach(f => { f.dirty = 1; f.t = {}; }); render(); if (typeof triggerAutoSave === "function") triggerAutoSave(); Trilhas.sync(); }
 static sync() {
  const p = document.getElementById("trilhasPainel"); if (!p || p.style.display === "none") return;
  const q = id => p.querySelector("#" + id), cam = Trilhas._alvo() === "camera";
  q("trRotS").textContent = cam ? "Zoom %" : "Escala %"; q("trRotO").style.display = cam ? "none" : "";
  const lista = Trilhas._lista(false), v = Trilhas.valor(lista, cur);
  [["trX", "x"], ["trY", "y"], ["trS", "s"], ["trR", "r"], ["trO", "o"]].forEach(([id, k]) => { const e = q(id); if (document.activeElement !== e) e.value = +v[k].toFixed(2); });
  const k0 = lista.find(k => k.q === cur);
  if (k0 && document.activeElement !== q("trEase")) { q("trEase").value = Array.isArray(k0.e) ? "custom" : k0.e; (Array.isArray(k0.e) ? k0.e : [.33, .33, .67, .67]).forEach((n, i) => q("trB" + i).value = n); }
  q("trBez").style.display = q("trEase").value === "custom" ? "" : "none";
  const ch = q("trChaves"); ch.innerHTML = "";
  lista.forEach(k => { const b = document.createElement("button"); b.type = "button"; b.textContent = (k.q === cur ? "◆" : "◇") + k.q; b.title = "Ir para o quadro " + k.q; b.onclick = () => go(k.q); ch.appendChild(b); });
  const l = Trilhas.dados.laco; q("trLaco").checked = l.on; q("trDe").value = l.de; q("trAte").value = l.ate;
 }
 static _montar() {
  let p = document.getElementById("trilhasPainel"); if (p) return p;
  p = document.createElement("div"); p.id = "trilhasPainel";
  p.style.cssText = "position:fixed;right:10px;bottom:130px;z-index:40;background:rgba(var(--rgb-s,30,30,36),.96);color:var(--n-eeeeee,#eeeeee);padding:8px 10px;border-radius:10px;font-size:11px;display:none;flex-direction:column;gap:5px;max-width:270px;box-shadow:0 4px 18px rgba(0,0,0,.5)";
  const num = (id, st) => `<input type="number" id="${id}" step="${st}" style="width:58px">`;
  p.innerHTML = `<strong>🎞 Movimento <button type="button" id="trFechar" style="float:right">✕</button></strong>
   <label>Alvo <select id="trAlvo"><option value="camada">Camada ativa</option><option value="camera">Câmera</option></select></label>
   <div style="display:grid;grid-template-columns:auto auto auto auto;gap:3px 6px;align-items:center"><span>X</span>${num("trX", 1)}<span>Y</span>${num("trY", 1)}
    <span id="trRotS">Escala %</span>${num("trS", 1)}<span>Rot °</span>${num("trR", 1)}<span id="trRotO">Opac. %</span>${num("trO", 1)}</div>
   <label>Curva <select id="trEase">${Trilhas.EASES.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
   <div id="trBez" style="display:none">${[0, 1, 2, 3].map(i => `<input type="number" id="trB${i}" step=".05" style="width:46px">`).join(" ")}</div>
   <div style="display:flex;gap:5px"><button type="button" id="trKey">◆ Quadro-chave aqui</button><button type="button" id="trDel">✖ Remover</button></div>
   <div id="trChaves" style="display:flex;gap:3px;flex-wrap:wrap"></div>
   <label><input type="checkbox" id="trLaco"> Repetir só o intervalo ${num("trDe", 1)} a ${num("trAte", 1)}</label>
   <small style="opacity:.7">A curva vale do quadro-chave até o próximo. Pivô = centro do quadro.</small>`;
  document.body.appendChild(p);
  const q = id => p.querySelector("#" + id);
  q("trFechar").onclick = () => { p.style.display = "none"; render(); };
  q("trAlvo").onchange = () => { Trilhas.sync(); render(); };
  q("trEase").onchange = () => { q("trBez").style.display = q("trEase").value === "custom" ? "" : "none"; };
  q("trKey").onclick = () => {
   const n = id => Number(q(id).value) || 0, e = q("trEase").value === "custom" ? [0, 1, 2, 3].map(i => Number(q("trB" + i).value)) : q("trEase").value;
   const k = Trilhas.limparChave({ q: cur, x: n("trX"), y: n("trY"), s: q("trS").value === "" ? 100 : n("trS"), r: n("trR"), o: q("trO").value === "" ? 100 : n("trO"), e });
   if (Trilhas._alvo() === "camera") k.o = 100;
   Trilhas.inserir(Trilhas._lista(true), k); Trilhas._mudou();
  };
  q("trDel").onclick = () => { const l = Trilhas._lista(false); if (!l.some(k => k.q === cur)) { setStatus("● Não há quadro-chave de movimento neste quadro", "#e8a85b"); return; } Trilhas.remover(l, cur); if (!l.length && Trilhas._alvo() === "camada") delete Trilhas.dados.cam[li]; Trilhas._mudou(); };
  const laco = () => { const l = Trilhas.dados.laco; l.de = Math.max(0, Math.round(Number(q("trDe").value) || 0)); l.ate = Math.max(0, Math.round(Number(q("trAte").value) || 0)); l.on = q("trLaco").checked && l.ate > l.de; q("trLaco").checked = l.on; if (typeof triggerAutoSave === "function") triggerAutoSave(); };
  ["trLaco", "trDe", "trAte"].forEach(id => q(id).onchange = laco);
  return p;
 }
 static abrir() { const p = Trilhas._montar(); p.style.display = p.style.display === "none" ? "flex" : "none"; Trilhas.sync(); render(); }

 static iniciar() {
  if (typeof document === "undefined" || typeof cv === "undefined") return;
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "🎞"; b.title = "Movimento: quadros-chave de transformação, curvas, câmera e loop"; b.onclick = Trilhas.abrir; alvo.appendChild(b); }
  const medidor = document.createElement("div"); medidor.id = "fpsMeter";
  medidor.style.cssText = "position:absolute;left:22px;top:22px;z-index:6;background:rgba(0,0,0,.6);color:#9f9;font:10px monospace;padding:2px 6px;border-radius:5px;display:none;pointer-events:none";
  const st = document.getElementById("stage"); if (st) st.appendChild(medidor);
  let ult = 0, ema = 0, atrasos = 0, estava = false, n = 0;
  const _d = draw;
  draw = function () {
   if (playing && Trilhas.dados.camera.length) { x.save(); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); Trilhas.aplicarCamera(x, cur); _d(); x.restore(); }
   else _d();
   if (playing) {
    const agora = performance.now();
    if (!estava) { estava = true; ult = 0; ema = 0; atrasos = 0; n = 0; }
    if (ult) { const dt = agora - ult, esp = 1000 / S.fps; ema = n++ ? ema * .85 + (1000 / dt) * .15 : 1000 / dt; if (dt > esp * 1.5) atrasos++; }
    ult = agora; medidor.style.display = "block"; medidor.textContent = `${Math.min(ema, 999).toFixed(1)}/${S.fps} fps · ${atrasos} atrasos`;
   } else {
    estava = false; medidor.style.display = "none";
    const p = document.getElementById("trilhasPainel");
    if (p && p.style.display !== "none") {
     Trilhas.sync();
     const c = Trilhas.dados.camera;
     if (Trilhas._alvo() === "camera" && c.length) {
      const v = Trilhas.valor(c, cur), z = v.s / 100, a = v.r * Math.PI / 180, cx = W / 2 + v.x, cy = H / 2 + v.y, hw = W / z / 2, hh = H / z / 2;
      const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, w]) => [cx + u * Math.cos(a) - w * Math.sin(a), cy + u * Math.sin(a) + w * Math.cos(a)]);
      x.save(); x.strokeStyle = "#ff9628"; x.lineWidth = zoom(); x.setLineDash([8 * zoom(), 5 * zoom()]); x.beginPath(); pts.forEach(([a1, b1], i) => i ? x.lineTo(a1, b1) : x.moveTo(a1, b1)); x.closePath(); x.stroke(); x.restore();
     }
    }
   }
  };
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") Trilhas.iniciar();
