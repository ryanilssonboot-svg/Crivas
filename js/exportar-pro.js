"use strict";
/* =====================================================================
   exportar-pro.js — Exportações para produção.
   · Spritesheet PNG (grade) + JSON: "grade uniforme" ou "quadros com posições" (estilo Phaser/TexturePacker).
   · Lote: várias escalas e tipos de uma vez, com modelo de nome, num único .zip.
   · Lottie (.json) das camadas VETORIAIS, quadro a quadro. Não leva: pixels, mistura, corte,
     movimento de camada e câmera (use vídeo/GIF/spritesheet para isso).
   ===================================================================== */
class LottieExport {
 static cor(hex) { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ""); return m ? [1, 2, 3].map(i => +(parseInt(m[i], 16) / 255).toFixed(4)).concat(1) : [0, 0, 0, 1]; }
 static caminho(p) {
  const f = v => +Number(v).toFixed(2);
  return { ty: "sh", nm: "Caminho", ks: { a: 0, k: { c: !!(p.closed && p.pts.length > 2), v: p.pts.map(q => [f(q.x), f(q.y)]), i: p.pts.map(q => [f(q.ix), f(q.iy)]), o: p.pts.map(q => [f(q.ox), f(q.oy)]) } } };
 }
 static grupo(p) {
  const it = [LottieExport.caminho(p)];
  if (p.w > 0) it.push({ ty: "st", nm: "Traço", c: { a: 0, k: LottieExport.cor(p.c) }, o: { a: 0, k: 100 }, w: { a: 0, k: +p.w }, lc: 2, lj: 2 });
  if (p.f) it.push({ ty: "fl", nm: "Preenchimento", c: { a: 0, k: LottieExport.cor(p.f) }, o: { a: 0, k: 100 }, r: 1 });
  it.push({ ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } });
  return { ty: "gr", nm: "Forma", it };
 }
 // dados: { nome, w, h, fps, total, camadas:[{ nome, o, segmentos:[{ q, fim, paths }] }] } (camadas de baixo para cima)
 static paraJson(d) {
  const layers = []; let ind = 1;
  [...d.camadas].reverse().forEach(c => c.segmentos.forEach(s => {
   if (!s.paths.length || s.fim <= s.q) return;
   layers.push({ ddd: 0, ind: ind++, ty: 4, nm: `${c.nome} @${s.q}`, sr: 1, ao: 0, bm: 0, ip: s.q, op: s.fim, st: 0,
    ks: { o: { a: 0, k: Math.round(Math.min(1, Math.max(0, c.o)) * 100) }, r: { a: 0, k: 0 }, p: { a: 0, k: [0, 0, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
    shapes: s.paths.map(LottieExport.grupo) });
  }));
  return { v: "5.7.0", fr: d.fps, ip: 0, op: Math.max(1, d.total), w: d.w, h: d.h, nm: d.nome || "Crivas", ddd: 0, assets: [], layers };
 }
}

class ExportarPro {
 static cancelar = false;

 /* ---------- puras ---------- */
 static grade(total, colunas, w, h, pad) {
  const cols = colunas > 0 ? Math.min(colunas, total) : Math.ceil(Math.sqrt(total)), rows = Math.ceil(total / cols), pos = [];
  for (let i = 0; i < total; i++) pos.push({ x: (i % cols) * (w + pad), y: Math.floor(i / cols) * (h + pad) });
  return { cols, rows, largura: cols * w + (cols - 1) * pad, altura: rows * h + (rows - 1) * pad, pos };
 }
 static limiteOk(l, a) { return l > 0 && a > 0 && l <= 16384 && a <= 16384 && l * a <= 1.2e8; }
 static metaGrade(o) { return { formato: "grade-uniforme", imagem: o.imagem, larguraQuadro: o.w, alturaQuadro: o.h, colunas: o.cols, linhas: o.rows, espacamento: o.pad, total: o.pos.length, fps: o.fps, quadros: o.pos.map((p, i) => ({ indice: o.de + i, x: p.x, y: p.y })) }; }
 static metaQuadros(o) {
  return { frames: o.pos.map((p, i) => ({ filename: `${o.base}_${String(o.de + i).padStart(4, "0")}`, frame: { x: p.x, y: p.y, w: o.w, h: o.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: o.w, h: o.h }, sourceSize: { w: o.w, h: o.h } })),
   meta: { app: "Crivas", version: "1.0", image: o.imagem, format: "RGBA8888", size: { w: o.largura, h: o.altura }, scale: String(o.escala), fps: o.fps } };
 }
 // {nome}_{tipo}_{w}x{h}_{escala}  → nome de arquivo seguro
 static nome(modelo, v) {
  const t = String(modelo || "{nome}_{tipo}_{w}x{h}").replace(/\{(\w+)\}/g, (_, k) => (v[k] !== undefined ? String(v[k]) : ""));
  const s = t.replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\.{2,}/g, ".").replace(/^[.\s]+|[\s.]+$/g, "").slice(0, 120);
  return s || "exportacao";
 }
 static escalas(texto) { return [...new Set(String(texto).split(/[,\s;]+/).map(Number).filter(n => Number.isFinite(n) && n >= 5 && n <= 400).map(Math.round))].slice(0, 6); }

 /* ---------- geração ---------- */
 static _ultimo() { let u = 0; F.forEach((f, i) => { if (f.keys.some(Boolean)) u = i; }); return u; }
 static _resp() { return new Promise(r => setTimeout(r, 0)); }
 static _canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
 static _png(c) { return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("Não foi possível gerar o PNG.")), "image/png")); }
 static async quadroPng(esc, transp) {
  const w = Math.max(1, Math.round(W * esc / 100)), h = Math.max(1, Math.round(H * esc / 100)), c = ExportarPro._canvas(w, h);
  await CrivasRenderizar(c.getContext("2d"), cur, { w, h, transparente: transp });
  const b = await ExportarPro._png(c); c.width = c.height = 0; return { blob: b, w, h };
 }
 static async spritesheet(o, prog) {
  const w = Math.max(1, Math.round(W * o.esc / 100)), h = Math.max(1, Math.round(H * o.esc / 100)), total = o.ate - o.de + 1;
  if (total < 1 || total > 4000) throw new Error("Trecho inválido (1 a 4000 quadros).");
  const g = ExportarPro.grade(total, o.cols, w, h, o.pad);
  if (!ExportarPro.limiteOk(g.largura, g.altura)) throw new Error(`A folha ficaria grande demais (${g.largura}×${g.altura}). Reduza a escala ou o trecho.`);
  const folha = ExportarPro._canvas(g.largura, g.altura), sg = folha.getContext("2d"), tmp = ExportarPro._canvas(w, h), tg = tmp.getContext("2d");
  for (let k = 0; k < total; k++) {
   if (ExportarPro.cancelar) throw new Error("Exportação cancelada.");
   await CrivasRenderizar(tg, o.de + k, { w, h, transparente: o.transp }); sg.drawImage(tmp, g.pos[k].x, g.pos[k].y);
   if (prog) prog(k + 1, total); await ExportarPro._resp();
  }
  const png = await ExportarPro._png(folha); folha.width = folha.height = tmp.width = tmp.height = 0;
  const base = Projeto.nomeArquivo(), imagem = `${o.nomeArq}.png`;
  const meta = o.formato === "quadros" ? ExportarPro.metaQuadros({ imagem, base, w, h, largura: g.largura, altura: g.altura, pos: g.pos, de: o.de, fps: S.fps, escala: o.esc / 100 })
   : ExportarPro.metaGrade({ imagem, w, h, cols: g.cols, rows: g.rows, pad: o.pad, pos: g.pos, de: o.de, fps: S.fps });
  return { png, json: JSON.stringify(meta, null, 1), w, h };
 }
 static svgQuadro() {
  const cams = []; LM.forEach((m, l) => { if (m.v && m.vec) { const paths = Vetor.lista(cur, l); if (paths.length) cams.push({ o: m.o, paths }); } });
  return cams.length ? Vetor.paraSvg(cams, W, H) : null;
 }
 static lottie() {
  const total = ExportarPro._ultimo() + 1, camadas = [];
  LM.forEach((m, l) => {
   if (!m.v || !m.vec) return;
   const qs = []; F.forEach((f, q) => { if (f.vx && f.vx[l]) qs.push(q); });
   if (!qs.length) return;
   camadas.push({ nome: m.n, o: m.o, segmentos: qs.map((q, i) => ({ q, fim: i + 1 < qs.length ? qs[i + 1] : total, paths: F[q].vx[l] })) });
  });
  return camadas.length ? JSON.stringify(LottieExport.paraJson({ nome: Projeto.nomeArquivo(), w: W, h: H, fps: S.fps, total, camadas })) : null;
 }

 /* ---------- interface ---------- */
 static abrir() {
  let m = document.getElementById("exportProModal");
  if (m) { m.classList.add("open"); ExportarPro._padroes(); return; }
  m = document.createElement("div"); m.id = "exportProModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:14px 16px;border-radius:10px;width:min(520px,94vw);max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:8px;font-size:13px">
   <strong>📦 Exportar para produção</strong>
   <fieldset style="border:1px solid var(--n-444444,#444444);border-radius:8px;padding:8px"><legend>Spritesheet</legend>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <label>De <input id="epDe" type="number" min="0" style="width:56px"></label><label>até <input id="epAte" type="number" min="0" style="width:56px"></label>
     <label>Escala % <input id="epEsc" type="number" min="5" max="400" value="100" style="width:56px"></label>
     <label>Colunas <input id="epCols" type="number" min="0" max="200" value="0" style="width:52px" title="0 = automático"></label>
     <label>Espaço px <input id="epPad" type="number" min="0" max="32" value="0" style="width:48px"></label>
     <label><input id="epTransp" type="checkbox" checked> Fundo transparente</label>
     <label>JSON <select id="epFmt"><option value="grade">Grade uniforme</option><option value="quadros">Quadros com posições (Phaser/TexturePacker)</option></select></label></div>
    <button type="button" id="epSheet" style="margin-top:6px">Gerar spritesheet (.zip)</button></fieldset>
   <fieldset style="border:1px solid var(--n-444444,#444444);border-radius:8px;padding:8px"><legend>Lote (tudo num único .zip)</legend>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <label>Escalas % <input id="elEsc" type="text" value="100, 50" style="width:110px" title="Ex.: 100, 50, 25"></label>
     <label>Nome <input id="elNome" type="text" value="{nome}_{tipo}_{w}x{h}" style="width:190px" title="Use {nome} {tipo} {w} {h} {escala}"></label></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px"><label><input id="elQuadro" type="checkbox" checked> PNG do quadro atual</label><label><input id="elSheet" type="checkbox"> Spritesheet (trecho acima)</label>
     <label><input id="elSvg" type="checkbox"> SVG (vetores)</label><label><input id="elLottie" type="checkbox"> Lottie (vetores)</label><label><input id="elWav" type="checkbox"> Áudio WAV</label></div>
    <button type="button" id="epLote" style="margin-top:6px">Exportar lote</button></fieldset>
   <fieldset style="border:1px solid var(--n-444444,#444444);border-radius:8px;padding:8px"><legend>Lottie</legend><button type="button" id="epLottie">Exportar Lottie (.json)</button>
    <small style="display:block;opacity:.75;margin-top:4px">Só camadas vetoriais, quadro a quadro. Não inclui pixels, modos de mistura, corte, movimento de camada nem câmera.</small></fieldset>
   <div id="epStatus" style="min-height:16px;color:#9fd"></div>
   <div style="display:flex;gap:6px"><button type="button" id="epCancel" disabled>Cancelar</button><button type="button" id="epFechar">Fechar</button></div></div>`;
  document.body.appendChild(m);
  const q = id => m.querySelector("#" + id), st = t => { q("epStatus").textContent = t; };
  const lerSheet = () => {
   const n = (id, a, b, d) => Math.max(a, Math.min(b, Math.round(Number(q(id).value) || d)));
   let de = n("epDe", 0, 9999, 0), ate = n("epAte", 0, 9999, ExportarPro._ultimo()); if (ate < de) [de, ate] = [ate, de];
   return { de, ate, esc: n("epEsc", 5, 400, 100), cols: n("epCols", 0, 200, 0), pad: n("epPad", 0, 32, 0), transp: q("epTransp").checked, formato: q("epFmt").value === "quadros" ? "quadros" : "grade" };
  };
  const ocupado = b => { ["epSheet", "epLote", "epLottie"].forEach(id => q(id).disabled = b); q("epCancel").disabled = !b; };
  const rodar = async fn => { ExportarPro.cancelar = false; ocupado(true); try { await fn(); } catch (e) { st("● " + (e.message || "Falhou")); } finally { ocupado(false); } };
  const prog = (n, t) => st(`Quadro ${n} de ${t} (${Math.round(n / t * 100)}%)…`);
  q("epSheet").onclick = () => rodar(async () => {
   const o = lerSheet(); o.nomeArq = ExportarPro.nome("{nome}_spritesheet", { nome: Projeto.nomeArquivo() });
   const r = await ExportarPro.spritesheet(o, prog), z = new Zip.Escritor();
   await z.adicionar(o.nomeArq + ".png", r.png); await z.adicionar(o.nomeArq + ".json", r.json, { comprimir: true });
   baixar(await z.finalizar(), o.nomeArq + ".zip"); st(`✔ Spritesheet pronto (${r.w}×${r.h} por quadro)`);
  });
  q("epLottie").onclick = () => rodar(async () => {
   const j = ExportarPro.lottie(); if (!j) throw new Error("Não há camadas vetoriais com desenho para exportar.");
   baixar(new Blob([j], { type: "application/json" }), Projeto.nomeArquivo() + ".lottie.json"); st("✔ Lottie exportado");
  });
  q("epLote").onclick = () => rodar(async () => {
   const esc = ExportarPro.escalas(q("elEsc").value); if (!esc.length) throw new Error("Informe ao menos uma escala (5 a 400).");
   const modelo = q("elNome").value, base = Projeto.nomeArquivo(), z = new Zip.Escritor(), usados = new Set(); let n = 0;
   const nomeUnico = (v, ext) => { let b = ExportarPro.nome(modelo, v), c = b, i = 2; while (usados.has(c + ext)) c = `${b}_${i++}`; usados.add(c + ext); return c + ext; };
   const dim = e => ({ w: Math.max(1, Math.round(W * e / 100)), h: Math.max(1, Math.round(H * e / 100)) });
   for (const e of esc) {
    if (q("elQuadro").checked) { const r = await ExportarPro.quadroPng(e, q("epTransp").checked); await z.adicionar(nomeUnico({ nome: base, tipo: "quadro", w: r.w, h: r.h, escala: e }, ".png"), r.blob); n++; }
    if (q("elSheet").checked) { const o = lerSheet(); o.esc = e; const d = dim(e); o.nomeArq = nomeUnico({ nome: base, tipo: "sheet", ...d, escala: e }, "").replace(/\.$/, ""); const r = await ExportarPro.spritesheet(o, prog); await z.adicionar(o.nomeArq + ".png", r.png); await z.adicionar(o.nomeArq + ".json", r.json, { comprimir: true }); n += 2; }
    st(`Escala ${e}% pronta`); await ExportarPro._resp(); if (ExportarPro.cancelar) throw new Error("Exportação cancelada.");
   }
   if (q("elSvg").checked) { const s = ExportarPro.svgQuadro(); if (s) { await z.adicionar(nomeUnico({ nome: base, tipo: "vetor", w: W, h: H, escala: 100 }, ".svg"), s, { comprimir: true }); n++; } }
   if (q("elLottie").checked) { const j = ExportarPro.lottie(); if (j) { await z.adicionar(nomeUnico({ nome: base, tipo: "lottie", w: W, h: H, escala: 100 }, ".json"), j, { comprimir: true }); n++; } }
   if (q("elWav").checked && typeof AudioProj !== "undefined") { const b = AudioProj.wavBlob(); if (b) { await z.adicionar(nomeUnico({ nome: base, tipo: "audio", w: "", h: "", escala: "" }, ".wav"), b); n++; } }
   if (!n) throw new Error("Nada para exportar com as opções escolhidas.");
   baixar(await z.finalizar(), base + "-lote.zip"); st(`✔ Lote pronto (${n} arquivos)`);
  });
  q("epCancel").onclick = () => { ExportarPro.cancelar = true; };
  q("epFechar").onclick = () => m.classList.remove("open");
  m.addEventListener("pointerdown", e => { if (e.target === m) m.classList.remove("open"); });
  ExportarPro._padroes();
 }
 static _padroes() { const m = document.getElementById("exportProModal"); if (!m) return; m.querySelector("#epDe").value = 0; m.querySelector("#epAte").value = ExportarPro._ultimo(); }

 static iniciar() {
  if (typeof document === "undefined") return;
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "📦"; b.title = "Exportar para produção: spritesheet, lote e Lottie"; b.onclick = ExportarPro.abrir; alvo.appendChild(b); }
 }
}
if (typeof document !== "undefined") ExportarPro.iniciar();
