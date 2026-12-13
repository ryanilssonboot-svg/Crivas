"use strict";
/* =====================================================================
   exportar.js — Janela "Exportar".
   Tudo é renderizado QUADRO A QUADRO (nada de gravar a tela em tempo real):
     · MP4 / WebM  → Video.gravar (WebCodecs): cada quadro no instante exato i/fps.
                      Sem WebCodecs, cai no plano B (MediaRecorder, tempo real) e avisa.
     · GIF         → GifEncoder (atrasos somam o tempo exato), com transparência opcional.
     · PNGs (.zip) → um PNG por quadro, com transparência opcional.
     · .crivas     → o projeto editável (zip com projeto.json + PNGs).
   Opções: FPS, trecho (do quadro … até o quadro …), resolução, fundo transparente, loop.
   Áudio: o Crivas ainda não tem som no projeto, então não há o que exportar.
   ===================================================================== */
(function () {
 const modal = $("export-modal"), fmtSel = $("expFormat"), fpsInput = $("expFps"), deIn = $("expDe"), ateIn = $("expAte"), resSel = $("expRes");
 const transp = $("expTransp"), loopCk = $("expLoop"), optsBox = $("expVideoOpts"), durHint = $("expDurationHint"), infoHint = $("expInfoHint");
 const progBox = $("expProgressBox"), progFill = $("expProgressFill"), statusTxt = $("expStatusText"), startBtn = $("startExport"), cancelBtn = $("cancelExport");
 let ocupado = false, cancelar = false;

 const ultimoQuadro = () => { let last = 0; F.forEach((f, idx) => { if (f.keys.some(Boolean)) last = idx; }); return last; };
 const inteiro = (el, min, max, pad) => { const v = parseInt(el.value); return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : pad; };
 const par = n => Math.max(2, Math.round(n / 2) * 2);

 function lerOpcoes() {
  const fmt = fmtSel.value, fps = inteiro(fpsInput, 1, 60, 12);
  let de = inteiro(deIn, 0, 9999, 0), ate = inteiro(ateIn, 0, 9999, ultimoQuadro());
  if (ate < de) [de, ate] = [ate, de];
  const estatico = fmt === "img-png" || fmt === "img-jpg" || fmt === "img-webp" || fmt === "camadas";
  if (estatico) { de = ate = Math.max(0, Math.min(cur, F.length - 1)); }          // imagem estática = o quadro que está na tela
  const esc = parseFloat(resSel.value) || 1, video = fmt === "mp4" || fmt === "webm";
  const w = video ? par(W * esc) : Math.max(1, Math.round(W * esc)), h = video ? par(H * esc) : Math.max(1, Math.round(H * esc));
  return { fmt, fps, de, ate, total: ate - de + 1, esc, w, h, video, permitido: Tela.exportacaoPermitida(W, H, esc), transparente: transp.checked && (fmt === "gif" || fmt === "png" || fmt === "img-png" || fmt === "img-webp" || fmt === "camadas"), loop: loopCk.checked,
   estatico, qualidade: inteiro($("expQual"), 40, 100, 92) / 100 };
 }

 function atualizarDicas() {
  const o = lerOpcoes(), proj = o.fmt === "crivas";
  optsBox.style.display = proj ? "none" : "flex";
  $("expTranspRow").style.display = (o.fmt === "gif" || o.fmt === "png" || o.fmt === "img-png" || o.fmt === "img-webp" || o.fmt === "camadas") ? "" : "none";
  $("expQualRow").style.display = (o.fmt === "img-jpg" || o.fmt === "img-webp") ? "" : "none";
  $("expQualV").textContent = Math.round(o.qualidade * 100) + "%";
  fpsInput.closest(".kr-field").style.display = deIn.closest(".exp-linha").style.display = o.estatico ? "none" : "";
  $("expLoopRow").style.display = o.fmt === "gif" ? "" : "none";
  if (proj) return;
  if (o.estatico) { durHint.textContent = `Quadro ${o.de} da linha do tempo.`; infoHint.textContent = `Tamanho final: ${o.w} × ${o.h} px.` + (o.fmt === "img-jpg" ? " JPG não guarda transparência (fundo branco)." : ""); return; }
  durHint.textContent = `Duração: ${(o.total / o.fps).toFixed(2)}s (${o.total} quadros a ${o.fps} FPS)`;
  let info = `Tamanho final: ${o.w} × ${o.h} px.`;
  if (!o.permitido) info += ` Resolução alta demais para uma tela de ${W} × ${H}: no máximo ${Math.floor(Tela.escalaMaxima(W, H) * 100)}%.`;
  if (o.fmt === "gif" && o.w * o.h * o.total > 3e8) info += " GIF deste tamanho consome muita memória e fica enorme: prefira MP4 ou WebM.";
  if (o.fmt === "gif" && o.fps > 50) info += " Navegadores tocam GIF a no máximo 50 FPS: será limitado.";
  if (o.video && o.esc * W * H * o.total > 6e8) info += " Atenção: vídeo grande, pode demorar.";
  infoHint.textContent = info;
 }

 $("openExport").onclick = () => {
  if (playing) $("stop").click();
  if (typeof commit === "function") commit();
  fpsInput.value = S.fps || 12; deIn.value = 0; ateIn.value = ultimoQuadro();
  progBox.style.display = "none"; startBtn.disabled = false; cancelBtn.textContent = "Cancelar";
  atualizarDicas(); modal.classList.add("open");
 };
 const fechar = () => { if (ocupado) return; modal.classList.remove("open"); };
 $("closeExport").onclick = fechar;
 cancelBtn.onclick = () => { if (ocupado) { cancelar = true; statusTxt.textContent = "Cancelando…"; } else fechar(); };
 $("expQual").oninput = () => atualizarDicas();
 [fmtSel, fpsInput, deIn, ateIn, resSel, transp].forEach(el => { el.oninput = atualizarDicas; el.onchange = atualizarDicas; });

 /* ---------- renderização de UM quadro (sem papel cebola, sem guias) ---------- */
 async function renderizar(ctx, i, o) {
  await Memoria.garantirQuadro(Math.min(i, F.length - 1));
  const idx = Math.min(i, F.length - 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, o.w, o.h);
  if (!o.transparente) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, o.w, o.h); }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.save(); ctx.scale(o.w / W, o.h / H);
  if (typeof Trilhas !== "undefined") Trilhas.aplicarCamera(ctx, idx);
  LM.forEach((m, l) => {
   if (!m.v || (o.transparente && l === 0)) return;
   ctx.globalAlpha = m.o; ctx.globalCompositeOperation = (l > 0 && m.bm) || "source-over";
   desenharCamada(ctx, idx, l);
   ctx.globalCompositeOperation = "source-over";
  });
  ctx.restore(); ctx.globalAlpha = 1;
 }

 const baixarBlob = (blob, nome) => baixar(blob, nome);
 const nomeBase = o => `${Projeto.nomeArquivo()}-${o.fps}fps`;
 const progresso = (n, total, rotulo) => { const p = Math.round(n / total * 100); progFill.style.width = p + "%"; statusTxt.textContent = `${rotulo} ${n} de ${total} (${p}%)…`; };
 const respirar = () => new Promise(r => setTimeout(r, 0));
 const checarCancel = () => { if (cancelar) throw new Error("Exportação cancelada."); };

 /* ---------- GIF ---------- */
 async function exportarGif(o) {
  const cv = document.createElement("canvas"); cv.width = o.w; cv.height = o.h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const fps = Math.min(50, o.fps), atrasos = GifEncoder.atrasos(fps, o.total);
  const g = new GifEncoder(o.w, o.h, { loop: o.loop ? 0 : 1 });
  for (let k = 0; k < o.total; k++) {
   checarCancel();
   await renderizar(ctx, o.de + k, o);
   g.adicionar(ctx.getImageData(0, 0, o.w, o.h).data, { atraso: atrasos[k], transparente: o.transparente });
   progresso(k + 1, o.total, "Quadro");
   if (k % 6 === 5) Memoria.limpar();
   await respirar();
  }
  baixarBlob(g.finalizar(), `${nomeBase(o)}.gif`);
 }

 /* ---------- PNGs em .zip ---------- */
 async function exportarPngs(o) {
  const cv = document.createElement("canvas"); cv.width = o.w; cv.height = o.h;
  const ctx = cv.getContext("2d"), zip = new Zip.Escritor(), dig = Math.max(4, String(o.ate).length);
  for (let k = 0; k < o.total; k++) {
   checarCancel();
   await renderizar(ctx, o.de + k, o);
   const blob = await Memoria.paraBlob(cv);
   if (!blob) throw new Error("O navegador não conseguiu gerar um dos PNGs.");
   await zip.adicionar(`quadro_${String(o.de + k).padStart(dig, "0")}.png`, blob);
   progresso(k + 1, o.total, "Quadro");
   if (k % 10 === 9) Memoria.limpar();
   await respirar();
  }
  baixarBlob(zip.finalizar(), `${nomeBase(o)}-pngs.zip`);
 }

 /* ---------- Imagem estática: PNG / JPG / WebP do quadro atual ---------- */
 const paraBlobTipo = (cv, tipo, q) => new Promise(r => { try { cv.toBlob(b => r(b), tipo, q); } catch (_) { r(null); } });
 async function exportarImagem(o) {
  const cv = document.createElement("canvas"); cv.width = o.w; cv.height = o.h;
  const ctx = cv.getContext("2d");
  const tipo = o.fmt === "img-jpg" ? "image/jpeg" : o.fmt === "img-webp" ? "image/webp" : "image/png", ext = o.fmt === "img-jpg" ? "jpg" : o.fmt === "img-webp" ? "webp" : "png";
  await renderizar(ctx, o.de, { ...o, transparente: o.transparente && o.fmt !== "img-jpg" });
  const blob = await paraBlobTipo(cv, tipo, o.qualidade);
  if (!blob || blob.type !== tipo) throw new Error(`Este navegador não consegue gerar ${ext.toUpperCase()}.`);
  baixarBlob(blob, `${Projeto.nomeArquivo()}-quadro${o.de}.${ext}`);
 }

 /* ---------- Camadas separadas: um PNG por camada visível + a composição ---------- */
 async function exportarCamadas(o) {
  const idx = Math.min(o.de, F.length - 1);
  await Memoria.garantirQuadro(idx);
  const zip = new Zip.Escritor(), cv = document.createElement("canvas"); cv.width = o.w; cv.height = o.h;
  const ctx = cv.getContext("2d");
  const slug = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "camada";
  const visiveis = LM.map((m, l) => [m, l]).filter(([m]) => m.v), total = visiveis.length + 1;
  await renderizar(ctx, o.de, o);
  await zip.adicionar("00_composicao.png", await Memoria.paraBlob(cv));
  let k = 1;
  for (const [m, l] of visiveis) {
   checarCancel();
   ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, o.w, o.h);
   ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
   ctx.save(); ctx.scale(o.w / W, o.h / H); ctx.globalAlpha = m.o;
   ctx.drawImage(getEffectiveCanvas(idx, l), 0, 0);
   if (typeof drawTextos === "function") drawTextos(ctx, idx, l);
   ctx.restore(); ctx.globalAlpha = 1;
   const blob = await Memoria.paraBlob(cv);
   if (!blob) throw new Error("O navegador não conseguiu gerar uma das camadas.");
   await zip.adicionar(`${String(l + 1).padStart(2, "0")}_${slug(m.n)}.png`, blob);
   progresso(++k, total, "Camada"); await respirar();
  }
  baixarBlob(zip.finalizar(), `${Projeto.nomeArquivo()}-quadro${o.de}-camadas.zip`);
 }

 /* ---------- Vídeo (quadro a quadro; plano B em tempo real) ---------- */
 async function exportarVideo(o) {
  const cv = document.createElement("canvas"); cv.width = o.w; cv.height = o.h;
  const ctx = cv.getContext("2d");
  let blob = null, ext = o.fmt, aviso = "";
  if (Video.disponivel) {
   try {
    blob = await Video.gravar({
     formato: o.fmt, w: o.w, h: o.h, fps: o.fps, total: o.total,
     quadro: async k => { await renderizar(ctx, o.de + k, o); if (k % 12 === 11) Memoria.limpar(); return cv; },
     progresso: n => progresso(n, o.total, "Quadro"), cancelado: () => cancelar
    });
   } catch (err) {
    if (cancelar || /cancelad/i.test(err.message)) throw err;
    if (o.fmt === "mp4") {                                      // sem H.264 no codificador: tenta WebM quadro a quadro
     try {
      statusTxt.textContent = "MP4 indisponível aqui; gerando WebM…";
      blob = await Video.gravar({ formato: "webm", w: o.w, h: o.h, fps: o.fps, total: o.total,
       quadro: async k => { await renderizar(ctx, o.de + k, o); return cv; }, progresso: n => progresso(n, o.total, "Quadro"), cancelado: () => cancelar });
      ext = "webm"; aviso = "Este navegador não codifica MP4; o vídeo foi gerado em WebM.";
     } catch (e2) { if (cancelar) throw e2; blob = null; }
    }
   }
  }
  if (!blob) {                                                   // plano B: MediaRecorder em tempo real
   ({ blob, ext } = await gravarTempoReal(o, cv, ctx));
   aviso = "Este navegador não tem gravação quadro a quadro: o vídeo foi gravado em tempo real e a velocidade pode oscilar um pouco.";
  }
  baixarBlob(blob, `${nomeBase(o)}.${ext}`);
  if (aviso) alert(aviso);
 }

 async function gravarTempoReal(o, cv, ctx) {
  if (!window.MediaRecorder || typeof cv.captureStream !== "function") throw new Error("Este navegador não consegue gravar vídeo.");
  const ok = t => { try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; } };
  let mime = "", ext = o.fmt;
  if (o.fmt === "mp4") mime = ["video/mp4;codecs=avc1.42E01E", "video/mp4"].find(ok) || "";
  if (!mime) { mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(ok) || ""; ext = "webm"; }
  const stream = cv.captureStream(o.fps), rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5e6 }) : new MediaRecorder(stream);
  const partes = []; rec.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
  const fim = new Promise((res, rej) => { rec.onstop = res; rec.onerror = e => rej(e.error || new Error("Falha na gravação.")); });
  rec.start();
  try {
   for (let k = 0; k < o.total; k++) {
    checarCancel();
    await renderizar(ctx, o.de + k, o);
    progresso(k + 1, o.total, "Quadro");
    await new Promise(r => setTimeout(r, 1000 / o.fps));
   }
  } finally { try { rec.stop(); } catch (_) {} stream.getTracks().forEach(t => t.stop()); }
  await fim;
  const blob = new Blob(partes, { type: mime || "video/webm" });
  if (!blob.size) throw new Error("O navegador não produziu dados de vídeo.");
  return { blob, ext };
 }

 /* ---------- botão Exportar ---------- */
 startBtn.onclick = async () => {
  const o = lerOpcoes();
  if (o.fmt !== "crivas" && !o.permitido) { Aviso.aviso(`Escolha uma resolução menor: para uma tela de ${W} × ${H} o máximo é ${Math.floor(Tela.escalaMaxima(W, H) * 100)}%.`); return; }
  if (o.fmt === "crivas") {
   startBtn.disabled = true;
   try { await Projeto.salvarArquivo(); modal.classList.remove("open"); } catch (e) { alert("Não foi possível salvar: " + e.message); }
   startBtn.disabled = false; return;
  }
  ocupado = true; cancelar = false; startBtn.disabled = true; cancelBtn.textContent = "Cancelar exportação";
  progBox.style.display = "block"; progFill.style.width = "0%"; statusTxt.textContent = "Preparando…";
  try {
   if (o.estatico) { if (o.fmt === "camadas") await exportarCamadas(o); else await exportarImagem(o); }
   else if (o.fmt === "gif") await exportarGif(o);
   else if (o.fmt === "png") await exportarPngs(o);
   else await exportarVideo(o);
   ocupado = false; modal.classList.remove("open");
  } catch (err) {
   statusTxt.textContent = /cancelad/i.test(err.message) ? "Exportação cancelada." : "Não foi possível exportar: " + (err.message || "erro desconhecido");
   if (!/cancelad/i.test(err.message)) alert("Falha na exportação: " + (err.message || err));
  } finally {
   ocupado = false; startBtn.disabled = false; cancelBtn.textContent = "Cancelar"; Memoria.agendarLimpeza(300);
   if (!modal.classList.contains("open")) progBox.style.display = "none";
  }
 };
 window.CrivasRenderizar = renderizar;   // usado por exportar-pro.js e biblioteca.js (miniaturas)
})();
