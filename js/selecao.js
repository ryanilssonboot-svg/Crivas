"use strict";
/* =====================================================================
   selecao.js — Seleção e transformação livre.
   · Laço (Q)       desenhe ao redor do que quer pegar; ao soltar, vira objeto flutuante.
   · Varinha (W)    clique num traço/área pintada: seleciona as cores parecidas (tolerância ajustável,
                    "contíguo" liga/desliga) e levanta como objeto flutuante.
   · Perspectiva / Deformar   para o objeto flutuante (qualquer seleção, retângulo, laço, varinha ou
                    o que a ferramenta Mover pegou):
                      - Perspectiva: 4 cantos livres (projeção real, como um "corner pin").
                      - Deformar: malha 3×3 de pontos que dobra a imagem suavemente.
                    "Aplicar" assenta o resultado como imagem normal para continuar editando.
   Tudo usa o mesmo objeto flutuante (MV.f) do Mover, então mover/desfazer/Delete continuam iguais.
   ===================================================================== */
const SEL = { lasso: null, tol: 25, contiguo: true };

/* ---------- levantar uma máscara como objeto flutuante ---------- */
// mascara: canvas W×H cujo alfa marca a área escolhida
function levantarMascara(mascara) {
 const o = getOwnerFrameIndex(cur, li);
 if (!F[o].L[li] && F[o].Z[li]) { Memoria.pedir(o, li); setStatus("● Carregando o quadro…", "#e88c2a"); return false; }
 ensureKey();
 const origem = activeCanvas(), t = mk(), g = t.getContext("2d", { willReadFrequently: true });
 g.drawImage(origem, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(mascara, 0, 0);
 const d = g.getImageData(0, 0, W, H).data;
 let x0 = W, y0 = H, x1 = -1, y1 = -1;
 for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 8) { const px = i % W, py = (i / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
 if (x1 < 0) { setStatus("● A seleção não pegou nenhum desenho nesta camada", "#e8a85b"); return false; }
 snap();
 const c = lc(); c.save(); c.globalCompositeOperation = "destination-out"; c.drawImage(mascara, 0, 0); c.restore();   // tira da camada o que foi pego
 const w = x1 - x0 + 1, h = y1 - y0 + 1, fc = document.createElement("canvas"); fc.width = w; fc.height = h;
 fc.getContext("2d").drawImage(t, x0, y0, w, h, 0, 0, w, h);
 MV.f = { cv: fc, x: x0 + w / 2, y: y0 + h / 2, ox: x0 + w / 2, oy: y0 + h / 2, w, h, s: 1, r: 0, t: activeCanvas() };
 MV.others = []; MV.guides = [];
 dirty(); setTool("move");
 return true;
}

/* ---------- laço ---------- */
cv.addEventListener("pointerdown", e => {
 if (tool !== "lasso" || playing || e.button !== 0 || !LM[li].v || LM[li].lock) return;
 e.preventDefault(); const [p, q] = pt(e); SEL.lasso = [[p, q]]; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove", e => {
 if (!SEL.lasso) return;
 const [p, q] = pt(e), u = SEL.lasso[SEL.lasso.length - 1];
 if (Math.hypot(p - u[0], q - u[1]) >= 2) { SEL.lasso.push([p, q]); render(); }
});
["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => {
 if (!SEL.lasso) return;
 const pts = SEL.lasso; SEL.lasso = null; render();
 if (pts.length < 3) return;
 const m = mk(), g = m.getContext("2d"); g.fillStyle = "#000"; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill();
 levantarMascara(m);
}));

/* ---------- varinha mágica ---------- */
function varinha(p, q) {
 const o = getOwnerFrameIndex(cur, li);
 if (!F[o].L[li]) { if (F[o].Z[li]) { Memoria.pedir(o, li); setStatus("● Carregando o quadro…", "#e88c2a"); } else setStatus("● Esta camada está vazia aqui", "#e8a85b"); return; }
 const id = F[o].L[li].getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H), d = id.data;
 const sx = Math.floor(p), sy = Math.floor(q);
 if (sx < 0 || sy < 0 || sx >= W || sy >= H) return;
 const si = (sy * W + sx) * 4;
 if (d[si + 3] < 8) { setStatus("● Clique sobre um traço ou área pintada (região vazia não tem o que mover)", "#e8a85b"); return; }
 const sr = d[si], sg = d[si + 1], sb = d[si + 2], tol = SEL.tol * 2.55;
 const parecido = i => d[i + 3] >= 8 && Math.abs(d[i] - sr) <= tol && Math.abs(d[i + 1] - sg) <= tol && Math.abs(d[i + 2] - sb) <= tol;
 const N = W * H, marca = new Uint8Array(N);
 if (SEL.contiguo) {
  const fila = new Int32Array(N); let a = 0, b = 0; fila[b++] = sy * W + sx; marca[sy * W + sx] = 1;
  while (a < b) {
   const px = fila[a++], x0 = px % W, y0 = (px / W) | 0;
   const viz = [x0 > 0 ? px - 1 : -1, x0 < W - 1 ? px + 1 : -1, y0 > 0 ? px - W : -1, y0 < H - 1 ? px + W : -1];
   for (const n of viz) if (n >= 0 && !marca[n] && parecido(n * 4)) { marca[n] = 1; fila[b++] = n; }
  }
 } else for (let i = 0; i < N; i++) if (parecido(i * 4)) marca[i] = 1;
 const md = new ImageData(W, H);
 for (let i = 0; i < N; i++) if (marca[i]) md.data[i * 4 + 3] = 255;
 const m = mk(); m.getContext("2d").putImageData(md, 0, 0);
 levantarMascara(m);
}
cv.addEventListener("pointerdown", e => {
 if (tool !== "wand" || playing || e.button !== 0 || !LM[li].v || LM[li].lock) return;
 e.preventDefault(); const [p, q] = pt(e); varinha(p, q);
});

/* =====================================================================
   TRANSFORMAÇÃO LIVRE — malha de pontos sobre o objeto flutuante
   f.mesh = { modo:"persp"|"warp", pts:[[x,y],…] }  (4 pontos: TL,TR,BR,BL | 9 pontos em linhas 3×3)
   ===================================================================== */
class Malha {
 static SUB = 14;                                          // subdivisões por lado (quanto maior, mais suave)

 // Posição (u,v ∈ 0..1) na superfície definida pelos pontos
 static posicao(m, u, v) {
  const P = m.pts;
  if (m.modo === "persp") {                                // homografia do quadrado unitário para o quadrilátero
   const H = m.h || (m.h = Malha.homografia(P));
   const k = H[6] * u + H[7] * v + 1;
   return [(H[0] * u + H[1] * v + H[2]) / k, (H[3] * u + H[4] * v + H[5]) / k];
  }
  const L = t => [(t - .5) * (t - 1) * 2, -t * (t - 1) * 4, t * (t - .5) * 2];   // base de Lagrange (nós 0, ½, 1)
  const lu = L(u), lv = L(v); let X = 0, Y = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const w = lv[i] * lu[j], p = P[i * 3 + j]; X += w * p[0]; Y += w * p[1]; }
  return [X, Y];
 }
 static homografia(P) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) return [x1 - x0, x2 - x1, x0, y1 - y0, y2 - y1, y0, 0, 0];
  const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
 }

 // Triângulo da imagem (coordenadas de origem s0..s2) para o destino d0..d2, por transformação afim
 static triangulo(g, img, s, d) {
  const [x0, y0] = s[0], [x1, y1] = s[1], [x2, y2] = s[2], [u0, v0] = d[0], [u1, v1] = d[1], [u2, v2] = d[2];
  const den = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
  if (Math.abs(den) < 1e-9) return;
  const a = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / den, b = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / den;
  const c = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / den, dd = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / den;
  const e = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / den;
  const f = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / den;
  const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3;
  g.save(); g.beginPath();                                  // dilata 0,7 px para não aparecerem frestas entre triângulos
  d.forEach(([px, py], i) => { const dx = px - cx, dy = py - cy, n = Math.hypot(dx, dy) || 1, X = px + dx / n * .7, Y = py + dy / n * .7; i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
  g.closePath(); g.clip(); g.transform(a, b, c, dd, e, f);
  const sx = Math.max(0, Math.floor(Math.min(x0, x1, x2)) - 1), sy = Math.max(0, Math.floor(Math.min(y0, y1, y2)) - 1);
  const sw = Math.min(img.width - sx, Math.ceil(Math.max(x0, x1, x2)) - sx + 2), sh = Math.min(img.height - sy, Math.ceil(Math.max(y0, y1, y2)) - sy + 2);
  if (sw > 0 && sh > 0) g.drawImage(img, sx, sy, sw, sh, sx, sy, sw, sh);
  g.restore();
 }

 static desenhar(g, f) {
  const m = f.mesh, n = Malha.SUB, w = f.w, h = f.h; m.h = null;
  const grade = []; for (let i = 0; i <= n; i++) { grade[i] = []; for (let j = 0; j <= n; j++) grade[i][j] = Malha.posicao(m, j / n, i / n); }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
   const s00 = [j / n * w, i / n * h], s10 = [(j + 1) / n * w, i / n * h], s11 = [(j + 1) / n * w, (i + 1) / n * h], s01 = [j / n * w, (i + 1) / n * h];
   const d00 = grade[i][j], d10 = grade[i][j + 1], d11 = grade[i + 1][j + 1], d01 = grade[i + 1][j];
   Malha.triangulo(g, f.cv, [s00, s10, s11], [d00, d10, d11]);
   Malha.triangulo(g, f.cv, [s00, s11, s01], [d00, d11, d01]);
  }
 }

 // Pontos iniciais a partir da posição/escala/rotação atuais do objeto
 static criar(f, modo) {
  const c = corners(f), tl = c[0], tr = c[1], br = c[2], bl = c[3], pts = [];
  const bil = (u, v) => [(1 - v) * ((1 - u) * tl[0] + u * tr[0]) + v * ((1 - u) * bl[0] + u * br[0]), (1 - v) * ((1 - u) * tl[1] + u * tr[1]) + v * ((1 - u) * bl[1] + u * br[1])];
  if (modo === "persp") pts.push(tl, tr, br, bl);
  else for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pts.push(bil(j / 2, i / 2));
  return { modo, pts: pts.map(p => p.slice()) };
 }
 // Troca de modo mantendo a forma que já está na tela
 static converter(f, modo) {
  const m = f.mesh;
  if (!m) { f.mesh = Malha.criar(f, modo); return; }
  m.h = null;
  if (m.modo === modo) return;
  if (modo === "warp") { const pts = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pts.push(Malha.posicao(m, j / 2, i / 2)); f.mesh = { modo, pts }; }
  else { const P = m.pts; f.mesh = { modo, pts: [P[0], P[2], P[8], P[6]].map(p => p.slice()) }; }
 }
 // Assenta a malha numa imagem normal (caixa envolvente) para seguir editando/movendo
 static aplicar(f) {
  if (!f.mesh) return;
  const t = mk(); Malha.desenhar(t.getContext("2d"), f);
  const d = t.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 4) { const px = i % W, py = (i / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
  f.mesh = null;
  if (x1 < 0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, fc = document.createElement("canvas"); fc.width = w; fc.height = h;
  fc.getContext("2d").drawImage(t, x0, y0, w, h, 0, 0, w, h);
  Object.assign(f, { cv: fc, w, h, x: x0 + w / 2, y: y0 + h / 2, ox: x0 + w / 2, oy: y0 + h / 2, s: 1, r: 0 });
 }

 /* ---- interação ---- */
 static alvo(f, p, q) {                                   // ponto de controle sob o cursor
  const r = 12 * zoom(); let k = -1, melhor = r;
  f.mesh.pts.forEach((a, i) => { const dd = Math.hypot(p - a[0], q - a[1]); if (dd < melhor) { melhor = dd; k = i; } });
  return k;
 }
 static dentro(f, p, q) {                                 // dentro do contorno (pontos de borda em ordem)
  const P = f.mesh.pts, borda = f.mesh.modo === "persp" ? P : [P[0], P[1], P[2], P[5], P[8], P[7], P[6], P[3]];
  let c = false;
  for (let i = 0, j = borda.length - 1; i < borda.length; j = i++) {
   const [xi, yi] = borda[i], [xj, yj] = borda[j];
   if ((yi > q) !== (yj > q) && p < (xj - xi) * (q - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
 }
 static overlay() {
  const f = MV.f, m = f.mesh, z = zoom(), P = m.pts; x.save();
  x.strokeStyle = "#8b3dff"; x.lineWidth = 1.5 * z;
  const linha = (a, b) => { x.beginPath(); x.moveTo(P[a][0], P[a][1]); x.lineTo(P[b][0], P[b][1]); x.stroke(); };
  if (m.modo === "persp") { [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([a, b]) => linha(a, b)); }
  else { x.setLineDash([4 * z, 3 * z]); for (let i = 0; i < 3; i++) { linha(i * 3, i * 3 + 1); linha(i * 3 + 1, i * 3 + 2); linha(i, i + 3); linha(i + 3, i + 6); } x.setLineDash([]); }
  x.fillStyle = "#fff"; P.forEach(a => { x.beginPath(); x.arc(a[0], a[1], 6 * z, 0, 7); x.fill(); x.stroke(); });
  x.restore();
 }
}

// desenho do flutuante: com malha usa a deformação
const _drawFloat = drawFloat;
drawFloat = function (g, f) { if (f.mesh) Malha.desenhar(g, f); else _drawFloat(g, f); };
const _overlayMove = overlayMove;
overlayMove = function () { if (MV.f && MV.f.mesh) Malha.overlay(); else _overlayMove(); };

let malhaArrasto = null;
cv.addEventListener("pointerdown", e => {
 const f = MV.f;
 if (tool !== "move" || playing || e.button !== 0 || !f || !f.mesh) return;
 const [p, q] = pt(e), k = Malha.alvo(f, p, q);
 if (k >= 0) malhaArrasto = { k };
 else if (Malha.dentro(f, p, q)) malhaArrasto = { todos: true, p, q, base: f.mesh.pts.map(a => a.slice()) };
 else { commit(); return; }                                // fora: assenta a deformação; o Mover normal pega outro objeto
 e.preventDefault(); e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId);
}, true);
cv.addEventListener("pointermove", e => {
 if (!malhaArrasto || !MV.f || !MV.f.mesh) return;
 const [p, q] = pt(e), m = MV.f.mesh;
 if (malhaArrasto.todos) m.pts.forEach((a, i) => { a[0] = malhaArrasto.base[i][0] + p - malhaArrasto.p; a[1] = malhaArrasto.base[i][1] + q - malhaArrasto.q; });
 else { m.pts[malhaArrasto.k][0] = p; m.pts[malhaArrasto.k][1] = q; }
 render();
}, true);
["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { malhaArrasto = null; }, true));

/* ---------- barra de opções e botões ---------- */
(function interfaceSelecao() {
 const barra = document.createElement("div"); barra.id = "sel-bar";
 barra.innerHTML = `<span id="selDica"></span>
  <span id="selVarinha" style="display:none;align-items:center;gap:6px">Tolerância <input type="range" id="selTol" min="0" max="100" value="25" style="width:110px"><b id="selTolV">25</b>
   <label><input type="checkbox" id="selContig" checked> contíguo</label></span>`;
 $("stage").appendChild(barra);
 $("selTol").oninput = e => { SEL.tol = +e.target.value; $("selTolV").textContent = e.target.value; };
 $("selContig").onchange = e => { SEL.contiguo = e.target.checked; };
 const dicas = { lasso: "Laço: desenhe ao redor do que quer pegar", wand: "Varinha: clique num traço ou área pintada" };
 const _setTool = setTool;
 setTool = function (t) {
  _setTool(t);
  barra.style.display = dicas[t] ? "flex" : "none";
  $("selDica").textContent = dicas[t] || ""; $("selVarinha").style.display = t === "wand" ? "inline-flex" : "none";
 };

 const alvo = $("objectToolsGroup");
 [["lasso", "➰", "Laço (Q) — seleciona à mão livre e levanta para mover, girar, escalar ou deformar"],
  ["wand", "🪄", "Varinha mágica (W) — seleciona por cor"]].forEach(([t, ic, ti]) => {
  const b = mkBtn(ic, ti, () => setTool(t), "kr-tool-btn"); b.dataset.t = t; alvo.appendChild(b);
 });

 const g = document.createElement("div"); g.className = "kr-group"; g.id = "transfGroup";
 const exige = fn => () => { if (!MV.f) { setStatus("● Selecione algo primeiro (Seleção, Laço, Varinha ou Mover)", "#e8a85b"); return; } setTool("move"); fn(MV.f); render(); };
 g.append(
  mkBtn("◇ Perspectiva", "Transformação livre: 4 cantos soltos, com perspectiva", exige(f => Malha.converter(f, "persp"))),
  mkBtn("≈ Deformar", "Transformação livre: malha 3×3 que dobra a imagem", exige(f => Malha.converter(f, "warp"))),
  mkBtn("✔ Aplicar", "Assentar a deformação como imagem normal", exige(f => Malha.aplicar(f)))
 );
 alvo.after(g);

 // desenho do laço enquanto arrasta
 const _draw = draw;
 draw = function () {
  _draw();
  if (SEL.lasso && !playing) {
   const z = zoom(); x.save(); x.strokeStyle = "#8b3dff"; x.lineWidth = 1.5 * z; x.setLineDash([6 * z, 4 * z]);
   x.beginPath(); SEL.lasso.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.stroke(); x.restore();
  }
 };
 addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
  if (isTextEntry(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(); if (k === "q") setTool("lasso"); else if (k === "w") setTool("wand");
 });
})();
