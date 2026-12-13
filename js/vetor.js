"use strict";
/* =====================================================================
   vetor.js — Camadas vetoriais (caminhos Bézier editáveis).
   · Camada vetorial: LM[i].vec = 1. Os caminhos ficam por quadro-chave em F[q].vx[camada].
   · Caneta (clique = ponto; arrastar = alças; clique no 1º ponto fecha; Enter/duplo clique termina).
   · Editar: clique escolhe o caminho, arraste move pontos, alças ou o caminho; Delete apaga.
   · Espessura, cor e preenchimento são propriedades do caminho (não destrutivas).
   · Converter em pixels, exportar SVG. Ctrl+Z desfaz edições vetoriais.
   Caminho: { id, pts:[{x,y,ix,iy,ox,oy}], closed, w, c:"#rrggbb", f:"#rrggbb"|"" } (alças relativas).
   ===================================================================== */
class Vetor {
 static V = { cur: null, sel: null, drag: null, undo: [], preencher: false };

 /* ---------- geometria (pura) ---------- */
 static ponto(a, b, t) {
  const u = 1 - t, c1x = a.x + a.ox, c1y = a.y + a.oy, c2x = b.x + b.ix, c2y = b.y + b.iy;
  return [u * u * u * a.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * b.x, u * u * u * a.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * b.y];
 }
 static poli(p, n = 16) {
  const P = p.pts, out = []; if (!P.length) return out;
  out.push([P[0].x, P[0].y]);
  const m = p.closed && P.length > 2 ? P.length : P.length - 1;
  for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (let k = 1; k <= n; k++) out.push(Vetor.ponto(a, b, k / n)); }
  return out;
 }
 static distancia(px, py, poli) {
  let min = Infinity;
  for (let i = 1; i < poli.length; i++) {
   const [x0, y0] = poli[i - 1], [x1, y1] = poli[i], dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
   const t = L ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L)) : 0;
   min = Math.min(min, Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)));
  }
  return poli.length === 1 ? Math.hypot(px - poli[0][0], py - poli[0][1]) : min;
 }
 static dentro(px, py, poli) {
  let r = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
   const [xi, yi] = poli[i], [xj, yj] = poli[j];
   if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
 }
 static acerta(p, x, y, tol) {
  const poli = Vetor.poli(p);
  if (p.f && p.closed && Vetor.dentro(x, y, poli)) return true;
  return Vetor.distancia(x, y, poli) <= tol + (p.w || 0) / 2;
 }

 /* ---------- validação e SVG (puros) ---------- */
 static cor(c, padrao) { return /^#[0-9a-fA-F]{6}$/.test(c) ? c : padrao; }
 static limparPath(p) { return limparVetorPath(p); }
 static d(p) {
  const P = p.pts; if (!P.length) return "";
  const f = v => +v.toFixed(2), seg = (a, b) => ` C${f(a.x + a.ox)} ${f(a.y + a.oy)} ${f(b.x + b.ix)} ${f(b.y + b.iy)} ${f(b.x)} ${f(b.y)}`;
  let s = `M${f(P[0].x)} ${f(P[0].y)}`;
  for (let i = 1; i < P.length; i++) s += seg(P[i - 1], P[i]);
  if (p.closed && P.length > 2) s += seg(P[P.length - 1], P[0]) + "Z";
  return s;
 }
 // camadas: [{ o: opacidade 0–1, paths: [...] }]
 static paraSvg(camadas, w, h) {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n`;
  camadas.forEach(c => {
   s += ` <g opacity="${Math.min(1, Math.max(0, +c.o || 0)).toFixed(3)}">\n`;
   c.paths.forEach(p => { s += `  <path d="${Vetor.d(p)}" fill="${p.f ? Vetor.cor(p.f, "none") : "none"}" stroke="${p.w > 0 ? Vetor.cor(p.c, "#000000") : "none"}" stroke-width="${+p.w || 0}" stroke-linecap="round" stroke-linejoin="round"/>\n`; });
   s += " </g>\n";
  });
  return s + "</svg>\n";
 }

 /* ---------- dados no projeto ---------- */
 static lista(fi, l) { const f = F[getOwnerFrameIndex(fi, l)]; return (f && f.vx && f.vx[l]) || []; }
 static editavel(l) {
  const antes = getOwnerFrameIndex(cur, l);
  ensureKey();
  const f = F[cur]; f.vx = f.vx || {};
  if (!f.vx[l]) { const src = F[antes]; f.vx[l] = (src && src.vx && src.vx[l]) ? JSON.parse(JSON.stringify(src.vx[l])) : []; }
  return f.vx[l];
 }
 static desenharPath(g, p) {
  const P = p.pts; if (!P.length) return;
  g.beginPath(); g.moveTo(P[0].x, P[0].y);
  const seg = (a, b) => g.bezierCurveTo(a.x + a.ox, a.y + a.oy, b.x + b.ix, b.y + b.iy, b.x, b.y);
  for (let i = 1; i < P.length; i++) seg(P[i - 1], P[i]);
  if (p.closed && P.length > 2) { seg(P[P.length - 1], P[0]); g.closePath(); }
  if (p.f) { g.fillStyle = p.f; g.fill(); }
  if (p.w > 0) { g.strokeStyle = p.c; g.lineWidth = p.w; g.lineCap = g.lineJoin = "round"; g.stroke(); }
 }
 static desenhar(g, fi, l) { const L = Vetor.lista(fi, l); if (L.length) { g.save(); L.forEach(p => Vetor.desenharPath(g, p)); g.restore(); } }
 static mudou() { F.forEach(f => { f.dirty = 1; f.t = {}; }); render(); if (typeof triggerAutoSave === "function") triggerAutoSave(); }
 static guardar() { const l = Vetor.lista(cur, li); Vetor.V.undo.push({ cur, li, d: JSON.stringify(l) }); if (Vetor.V.undo.length > 50) Vetor.V.undo.shift(); }
 static desfazer() {
  const u = Vetor.V.undo.pop(); if (!u) return false;
  const f = F[getOwnerFrameIndex(u.cur, u.li)]; if (f) { f.vx = f.vx || {}; f.vx[u.li] = JSON.parse(u.d); }
  Vetor.V.cur = null; Vetor.V.sel = null; Vetor.mudou(); return true;
 }
 static ativa() { return tool === "vpen" || tool === "vsel"; }
 static path(id) { return Vetor.lista(cur, li).find(p => p.id === id) || null; }

 static novaCamada() {
  const n = LM.filter(m => m.vec).length + 1;
  addLayer("Vetor " + n); LM[li].vec = 1; lays(); updateTimeline(); triggerAutoSave();
 }
 static garantirCamada() { if (!LM[li].vec) Vetor.novaCamada(); }
 static terminar() {
  const v = Vetor.V; if (!v.cur) return;
  if (v.cur.pts.length < 2) { const L = Vetor.editavel(li), i = L.indexOf(v.cur); if (i >= 0) L.splice(i, 1); v.sel = null; }
  v.cur = null; Vetor.mudou();
 }
 static converter() {
  const L = Vetor.lista(cur, li);
  if (!LM[li].vec || !L.length) { setStatus("● Nada vetorial nesta camada", "#e8a85b"); return; }
  snap(); const g = lc(); L.forEach(p => Vetor.desenharPath(g, p));
  const f = F[getOwnerFrameIndex(cur, li)]; delete f.vx[li]; LM[li].vec = 0;
  Vetor.V.sel = null; Vetor.V.cur = null; dirty(); lays(); setStatus("● Vetores convertidos em pixels", "#7ec699");
 }
 static exportarSvg() {
  const cams = []; LM.forEach((m, l) => { if (m.v && m.vec) { const paths = Vetor.lista(cur, l); if (paths.length) cams.push({ o: m.o, paths }); } });
  if (!cams.length) { setStatus("● Não há vetores neste quadro para exportar", "#e8a85b"); return; }
  baixar(new Blob([Vetor.paraSvg(cams, W, H)], { type: "image/svg+xml" }), `${Projeto.nomeArquivo()}-quadro${cur + 1}.svg`);
  setStatus("● SVG exportado", "#7ec699");
 }

 /* ---------- interação ---------- */
 static _hitAlca(p, x0, y0, tol) {
  let melhor = null, d0 = tol;
  p.pts.forEach((q, i) => [["pt", q.x, q.y], ["in", q.x + q.ix, q.y + q.iy], ["out", q.x + q.ox, q.y + q.oy]].forEach(([m, hx, hy]) => {
   if (m !== "pt" && !(q[m === "in" ? "ix" : "ox"] || q[m === "in" ? "iy" : "oy"])) return;
   const d = Math.hypot(hx - x0, hy - y0); if (d < d0) { d0 = d; melhor = { m, i }; }
  }));
  return melhor;
 }
 static _barra() {
  let b = document.getElementById("vetorBarra");
  if (!b) {
   const st = document.getElementById("stage"); if (!st) return null;
   b = document.createElement("div"); b.id = "vetorBarra";
   b.style.cssText = "position:absolute;z-index:6;right:8px;top:22px;background:rgba(var(--rgb-s,30,30,36),.94);color:var(--n-eeeeee,#eeeeee);padding:6px 8px;border-radius:8px;font-size:11px;display:none;gap:6px;align-items:center;flex-wrap:wrap;max-width:60%";
   b.innerHTML = `<label>Espessura <input type="range" id="vtW" min="0" max="60" style="width:80px"></label><label><input type="checkbox" id="vtF"> Preencher</label>
    <button type="button" id="vtCor" title="Aplicar a cor atual ao traço (e ao preenchimento) do caminho escolhido">Aplicar cor</button>
    <button type="button" id="vtNova" title="Criar uma camada vetorial">＋ Camada</button><button type="button" id="vtPix" title="Converter os vetores desta camada em pixels">Em pixels</button><button type="button" id="vtSvg" title="Exportar o quadro atual como SVG">SVG</button>`;
   st.appendChild(b);
   const q = id => b.querySelector("#" + id);
   q("vtW").oninput = e => { const p = Vetor.path(Vetor.V.sel); if (p) { p.w = Number(e.target.value); Vetor.mudou(); } };
   q("vtF").onchange = e => { Vetor.V.preencher = e.target.checked; const p = Vetor.path(Vetor.V.sel); if (p) { Vetor.guardar(); p.f = e.target.checked ? S.color : ""; Vetor.mudou(); } };
   q("vtCor").onclick = () => { const p = Vetor.path(Vetor.V.sel); if (p) { Vetor.guardar(); p.c = S.color; if (p.f) p.f = S.color; Vetor.mudou(); } };
   q("vtNova").onclick = Vetor.novaCamada; q("vtPix").onclick = Vetor.converter; q("vtSvg").onclick = Vetor.exportarSvg;
  }
  return b;
 }
 static atualizarBarra() {
  const b = Vetor._barra(); if (!b) return;
  b.style.display = Vetor.ativa() && !playing ? "flex" : "none";
  const p = Vetor.path(Vetor.V.sel);
  if (p && Vetor.ativa()) { b.querySelector("#vtW").value = p.w; b.querySelector("#vtF").checked = !!p.f; }
 }

 static iniciar() {
  if (typeof document === "undefined" || typeof cv === "undefined") return;
  const V = Vetor.V, ok = () => Vetor.ativa() && !playing && LM[li].v && !LM[li].lock;
  const _dt = drawTextos; drawTextos = function (g, fi, l) { _dt(g, fi, l); Vetor.desenhar(g, fi, l); };
  const _d = draw;
  draw = function () {
   _d(); Vetor.atualizarBarra();
   if (!Vetor.ativa() || playing || !LM[li].vec) return;
   const z = zoom(), p = Vetor.path(V.sel); if (!p) return;
   x.save(); x.lineWidth = z; x.strokeStyle = "#8b3dff"; Vetor.poli(p).forEach(([a, b], i) => i ? x.lineTo(a, b) : (x.beginPath(), x.moveTo(a, b))); x.stroke();
   p.pts.forEach(q => {
    [["ix", "iy"], ["ox", "oy"]].forEach(([a, b]) => { if (q[a] || q[b]) { x.strokeStyle = "#8b3dff"; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x + q[a], q.y + q[b]); x.stroke(); x.fillStyle = "#8b3dff"; x.beginPath(); x.arc(q.x + q[a], q.y + q[b], 3.5 * z, 0, 7); x.fill(); } });
    x.fillStyle = "#fff"; x.strokeStyle = "#8b3dff"; x.beginPath(); x.rect(q.x - 4 * z, q.y - 4 * z, 8 * z, 8 * z); x.fill(); x.stroke();
   });
   x.restore();
  };
  cv.addEventListener("pointerdown", e => {
   if (!ok()) return;
   e.preventDefault(); e.stopImmediatePropagation();
   Vetor.garantirCamada();
   const [p, q] = pt(e), z = zoom();
   if (tool === "vpen") {
    const L = Vetor.editavel(li);
    if (!V.cur) { Vetor.guardar(); V.cur = { id: "v" + Math.random().toString(36).slice(2, 9), pts: [], closed: false, w: S.size, c: S.color, f: V.preencher ? S.color : "" }; L.push(V.cur); V.sel = V.cur.id; }
    const P = V.cur.pts;
    if (P.length >= 2 && Math.hypot(p - P[0].x, q - P[0].y) < 10 * z) { V.cur.closed = true; Vetor.terminar(); return; }
    if (P.length && Math.hypot(p - P[P.length - 1].x, q - P[P.length - 1].y) < 3 * z) { Vetor.terminar(); return; }
    const n = { x: p, y: q, ix: 0, iy: 0, ox: 0, oy: 0 }; P.push(n); V.drag = { m: "alca", pt: n }; cv.setPointerCapture(e.pointerId); Vetor.mudou(); return;
   }
   const L = Vetor.editavel(li), sel = Vetor.path(V.sel);
   const a = sel ? Vetor._hitAlca(sel, p, q, 9 * z) : null;
   if (a) { Vetor.guardar(); V.drag = { m: a.m, pt: sel.pts[a.i] }; cv.setPointerCapture(e.pointerId); return; }
   const alvo = [...L].reverse().find(c => Vetor.acerta(c, p, q, 6 * z));
   V.sel = alvo ? alvo.id : null;
   if (alvo) { Vetor.guardar(); V.drag = { m: "path", p0: [p, q], orig: alvo.pts.map(o => [o.x, o.y]), path: alvo }; cv.setPointerCapture(e.pointerId); }
   Vetor.mudou();
  }, true);
  cv.addEventListener("pointermove", e => {
   const d = V.drag; if (!d) return;
   const [p, q] = pt(e);
   if (d.m === "alca" || d.m === "out") { d.pt.ox = p - d.pt.x; d.pt.oy = q - d.pt.y; if (d.m === "alca" || !e.altKey) { d.pt.ix = -d.pt.ox; d.pt.iy = -d.pt.oy; } }
   else if (d.m === "in") { d.pt.ix = p - d.pt.x; d.pt.iy = q - d.pt.y; if (!e.altKey) { d.pt.ox = -d.pt.ix; d.pt.oy = -d.pt.iy; } }
   else if (d.m === "pt") { d.pt.x = p; d.pt.y = q; }
   else if (d.m === "path") d.path.pts.forEach((o, i) => { o.x = d.orig[i][0] + p - d.p0[0]; o.y = d.orig[i][1] + q - d.p0[1]; });
   Vetor.mudou();
  }, true);
  ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { V.drag = null; }, true));
  cv.addEventListener("dblclick", () => { if (tool === "vpen") Vetor.terminar(); });
  window.addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
   if (!Vetor.ativa() || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) return;
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey && V.undo.length) { e.preventDefault(); e.stopImmediatePropagation(); Vetor.desfazer(); return; }
   if (e.key === "Enter" || e.key === "Escape") { if (V.cur) { e.preventDefault(); Vetor.terminar(); } else if (e.key === "Escape") { V.sel = null; render(); } }
   else if ((e.key === "Delete" || e.key === "Backspace") && V.sel && !V.cur) {
    e.preventDefault(); Vetor.guardar(); const L = Vetor.editavel(li), i = L.findIndex(c => c.id === V.sel); if (i >= 0) L.splice(i, 1); V.sel = null; Vetor.mudou();
   }
  }, true);
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) [["vpen", "✒", "Caneta vetorial — clique para pontos, arraste para curvas; Enter termina"], ["vsel", "⬚", "Editar vetores — mover pontos, alças e caminhos"]].forEach(([t, ic, ti]) => {
   const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.dataset.t = t; b.textContent = ic; b.title = ti; b.onclick = () => setTool(t); alvo.appendChild(b);
  });
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") Vetor.iniciar();
