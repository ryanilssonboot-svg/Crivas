"use strict";
/* =====================================================================
   video.js — Exportação de vídeo QUADRO A QUADRO (tempo exato).
   Em vez de gravar a tela em tempo real (MediaRecorder, que oscila de
   velocidade), cada quadro é entregue ao VideoEncoder (WebCodecs) com o
   instante exato  i / fps  e os pacotes são empacotados por muxers próprios:
     · WebM (VP9 ou VP8)   — MuxWebM
     · MP4  (H.264)        — MuxMP4  (índice no início do arquivo: toca já ao abrir)
   Se o navegador não tiver WebCodecs, quem chama usa o plano B (MediaRecorder).
   ===================================================================== */

/* ---------- utilidades binárias ---------- */
const _u8 = (...a) => new Uint8Array(a);
function _concat(partes) {
 let n = 0; for (const p of partes) n += p.length;
 const o = new Uint8Array(n); let k = 0;
 for (const p of partes) { o.set(p, k); k += p.length; }
 return o;
}

/* ---------- WebM (Matroska) ---------- */
class MuxWebM {
 static ESCALA_NS = 10000;                              // 1 unidade de tempo = 10 µs (bem mais fino que o padrão de 1 ms)

 constructor({ w, h, fps, codec }) { this.w = w; this.h = h; this.fps = fps; this.codec = codec; this.blocos = []; }
 adicionar(dados, tempoUs, chave) { this.blocos.push({ dados, t: Math.round(tempoUs * 1000 / MuxWebM.ESCALA_NS), chave }); }

 static _tam(n) {                                       // tamanho EBML (vint) na menor forma
  for (let b = 1; b <= 8; b++) if (n < Math.pow(2, 7 * b) - 1) { const o = new Uint8Array(b); let v = n; for (let i = b - 1; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); } o[0] |= 1 << (8 - b); return o; }
  throw new Error("Elemento WebM grande demais.");
 }
 static _uint(n) { const b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n > 0); return new Uint8Array(b); }
 static _el(id, ...corpo) { const c = _concat(corpo.map(x => typeof x === "string" ? new TextEncoder().encode(x) : x)); return _concat([new Uint8Array(id), MuxWebM._tam(c.length), c]); }
 static _n(id, n) { return MuxWebM._el(id, MuxWebM._uint(n)); }
 static _f64(id, v) { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return MuxWebM._el(id, b); }

 finalizar() {
  const E = MuxWebM._el, N = MuxWebM._n, nb = this.blocos.length;
  const durUnid = Math.round(nb * 1e6 / this.fps * 1000 / MuxWebM.ESCALA_NS);
  const ebml = E([0x1A, 0x45, 0xDF, 0xA3], N([0x42, 0x86], 1), N([0x42, 0xF7], 1), N([0x42, 0xF2], 4), N([0x42, 0xF3], 8), E([0x42, 0x82], "webm"), N([0x42, 0x87], 4), N([0x42, 0x85], 2));
  const info = E([0x15, 0x49, 0xA9, 0x66], N([0x2A, 0xD7, 0xB1], MuxWebM.ESCALA_NS), MuxWebM._f64([0x44, 0x89], durUnid), E([0x4D, 0x80], "Crivas"), E([0x57, 0x41], "Crivas"));
  const trilha = E([0x16, 0x54, 0xAE, 0x6B], E([0xAE], N([0xD7], 1), N([0x73, 0xC5], 1), N([0x83], 1), N([0x9C], 0), E([0x86], this.codec),
   N([0x23, 0xE3, 0x83], Math.round(1e9 / this.fps)), E([0xE0], N([0xB0], this.w), N([0xBA], this.h))));
  // clusters: um novo a cada quadro-chave (para os Cues) ou quando o tempo relativo ficaria grande demais
  const clusters = [], cues = []; let atual = null, pos = info.length + trilha.length;
  const fecha = () => { if (!atual) return; const c = E([0x1F, 0x43, 0xB6, 0x75], N([0xE7], atual.t0), ...atual.itens); if (atual.chave) cues.push({ t: atual.t0, pos }); clusters.push(c); pos += c.length; atual = null; };
  for (const b of this.blocos) {
   if (!atual || b.chave || b.t - atual.t0 > 30000) { fecha(); atual = { t0: b.t, itens: [], chave: b.chave }; }
   const rel = b.t - atual.t0, cab = _u8(0x81, (rel >> 8) & 255, rel & 255, b.chave ? 0x80 : 0);
   atual.itens.push(E([0xA3], cab, b.dados));
  }
  fecha();
  const cuesEl = E([0x1C, 0x53, 0xBB, 0x6B], ...cues.map(c => E([0xBB], N([0xB3], c.t), E([0xB7], N([0xF7], 1), N([0xF1], c.pos)))));
  const segmento = E([0x18, 0x53, 0x80, 0x67], info, trilha, ...clusters, cuesEl);
  return new Blob([ebml, segmento], { type: "video/webm" });
 }
}

/* ---------- MP4 (H.264) ---------- */
class MuxMP4 {
 constructor({ w, h, fps, descricao }) { this.w = w; this.h = h; this.fps = fps; this.desc = new Uint8Array(descricao); this.amostras = []; }
 adicionar(dados, chave) { this.amostras.push({ dados, chave }); }

 static _u32(n) { return _u8((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); }
 static _u16(n) { return _u8((n >> 8) & 255, n & 255); }
 static _box(tipo, ...corpo) {
  const c = _concat(corpo), o = new Uint8Array(8 + c.length);
  o.set(MuxMP4._u32(8 + c.length), 0); o.set(new TextEncoder().encode(tipo), 4); o.set(c, 8); return o;
 }
 static _z(n) { return new Uint8Array(n); }

 finalizar() {
  const B = MuxMP4._box, u32 = MuxMP4._u32, u16 = MuxMP4._u16, z = MuxMP4._z, n = this.amostras.length;
  const escala = this.fps * 1000, dur = n * 1000;           // cada quadro dura exatamente 1000 unidades (fps inteiro)
  const matriz = _concat([u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000)]);
  const ftyp = B("ftyp", new TextEncoder().encode("isom"), u32(0x200), new TextEncoder().encode("isomiso2avc1mp41"));
  const tamMdat = 8 + this.amostras.reduce((s, a) => s + a.dados.length, 0);

  const montar = (offsetDados) => {
   const mvhd = B("mvhd", z(4), u32(0), u32(0), u32(escala), u32(dur), u32(0x10000), u16(0x100), z(10), matriz, z(24), u32(2));
   const tkhd = B("tkhd", u32(3), u32(0), u32(0), u32(1), z(4), u32(dur), z(8), u16(0), u16(0), u16(0), z(2), matriz, u32(this.w * 65536), u32(this.h * 65536));
   const mdhd = B("mdhd", z(4), u32(0), u32(0), u32(escala), u32(dur), u16(0x55C4), z(2));
   const hdlr = B("hdlr", z(4), z(4), new TextEncoder().encode("vide"), z(12), new TextEncoder().encode("Crivas\0"));
   const vmhd = B("vmhd", u32(1), z(8));
   const dinf = B("dinf", B("dref", z(4), u32(1), B("url ", u32(1))));
   const avc1 = B("avc1", z(6), u16(1), z(16), u16(this.w), u16(this.h), u32(0x480000), u32(0x480000), z(4), u16(1), z(32), u16(0x18), u16(0xFFFF), B("avcC", this.desc));
   const stsd = B("stsd", z(4), u32(1), avc1);
   const stts = B("stts", z(4), u32(1), u32(n), u32(1000));
   const chaves = []; this.amostras.forEach((a, i) => { if (a.chave) chaves.push(i + 1); });
   const stss = B("stss", z(4), u32(chaves.length), ...chaves.map(u32));
   const stsc = B("stsc", z(4), u32(1), u32(1), u32(n), u32(1));
   const stsz = B("stsz", z(4), u32(0), u32(n), ...this.amostras.map(a => u32(a.dados.length)));
   const stco = B("stco", z(4), u32(1), u32(offsetDados));
   const stbl = B("stbl", stsd, stts, stss, stsc, stsz, stco);
   const minf = B("minf", vmhd, dinf, stbl);
   const mdia = B("mdia", mdhd, hdlr, minf);
   return B("moov", mvhd, B("trak", tkhd, mdia));
  };
  const moovTam = montar(0).length, moov = montar(ftyp.length + moovTam + 8);
  const cabMdat = _concat([u32(tamMdat), new TextEncoder().encode("mdat")]);
  return new Blob([ftyp, moov, cabMdat, ...this.amostras.map(a => a.dados)], { type: "video/mp4" });
 }
}

/* ---------- Orquestrador ---------- */
class Video {
 static get disponivel() { return typeof VideoEncoder === "function" && typeof VideoFrame === "function"; }

 // Perfis/níveis H.264 a tentar, por tamanho. Cada nível limita o nº de macroblocos 16×16 (4K precisa do nível 5.1; acima de ~9 MP, do 6.0).
 static candidatosH264(w, h) {
  const mb = Math.ceil(w / 16) * Math.ceil(h / 16), px = w * h;
  if (mb <= 8192) return px > 921600 ? ["avc1.640028", "avc1.420028", "avc1.420032"] : ["avc1.640028", "avc1.42001f", "avc1.420028", "avc1.420032"];   // até ≈2 MP: como sempre foi
  if (mb <= 36864) return ["avc1.640033", "avc1.640034", "avc1.4d0033", "avc1.420033"];                                                            // até 4096×2304
  return ["avc1.64003c", "avc1.64003d", "avc1.64003e", "avc1.4d003c"];                                                                             // telas maiores
 }
 // Nível do VP9 pelo nº de pixels (3.1 ≤0,9 MP · 4.1 ≤2,2 MP · 5.0 ≤8,9 MP · 6.0 acima)
 static codecVp9(px) { return px <= 921600 ? "vp09.00.31.08" : px <= 2228224 ? "vp09.00.41.08" : px <= 8912896 ? "vp09.00.50.08" : "vp09.00.60.08"; }

 // Escolhe o melhor codec que este navegador realmente codifica nesse tamanho. formato: "mp4" | "webm"
 static async escolherCodec(formato, w, h, fps) {
  const px = w * h, base = { width: w, height: h, framerate: fps, bitrate: Math.round(Math.min(8e7, Math.max(2.5e6, px * fps * 0.25))) };
  const opcoes = formato === "mp4"
   ? Video.candidatosH264(w, h).map(c => [c, "h264"])
   : [[Video.codecVp9(px), "V_VP9"], ["vp8", "V_VP8"]];
  for (const [codec, tipo] of opcoes) {
   try {
    const cfg = { codec, ...base, ...(tipo === "h264" ? { avc: { format: "avc" } } : {}) };
    const s = await VideoEncoder.isConfigSupported(cfg);
    if (s.supported) return { cfg: s.config || cfg, tipo };
   } catch (_) {}
  }
  return null;
 }

 /* Grava. opts: { formato, w, h, fps, total, quadro(i)→canvas|Promise<canvas>, progresso(i), cancelado()→bool }
    Retorna Blob. Lança erro se algo falhar (quem chama decide o plano B). */
 static async gravar({ formato, w, h, fps, total, quadro, progresso, cancelado }) {
  if (!Video.disponivel) throw new Error("Este navegador não tem WebCodecs.");
  if (w % 2 || h % 2) throw new Error("Largura e altura do vídeo precisam ser pares.");
  const esc = await Video.escolherCodec(formato, w, h, fps);
  if (!esc) throw new Error(formato === "mp4" ? "Este navegador não codifica H.264 (MP4)." : "Este navegador não codifica WebM.");
  const pacotes = []; let descricao = null, erro = null;
  const enc = new VideoEncoder({
   output: (chunk, meta) => {
    const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
    if (meta && meta.decoderConfig && meta.decoderConfig.description && !descricao) descricao = meta.decoderConfig.description;
    pacotes.push({ d, chave: chunk.type === "key" });
   },
   error: e => { erro = e; }
  });
  enc.configure(esc.cfg);
  const gop = Math.max(1, Math.round(fps * 2)), us = 1e6 / fps;
  try {
   for (let i = 0; i < total; i++) {
    if (cancelado && cancelado()) throw new Error("Exportação cancelada.");
    if (erro) throw erro;
    const cv = await quadro(i);
    const vf = new VideoFrame(cv, { timestamp: Math.round(i * us), duration: Math.round(us) });
    enc.encode(vf, { keyFrame: i % gop === 0 });
    vf.close();
    while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 2));   // não deixa a fila crescer sem fim
    if (progresso) progresso(i + 1);
   }
   await enc.flush();
   if (erro) throw erro;
  } finally { try { enc.close(); } catch (_) {} }
  if (!pacotes.length) throw new Error("O codificador não produziu nenhum quadro.");
  if (esc.tipo === "h264") {
   if (!descricao) throw new Error("O codificador H.264 não informou a configuração (avcC).");
   const m = new MuxMP4({ w, h, fps, descricao });
   pacotes.forEach(p => m.adicionar(p.d, p.chave));
   return m.finalizar();
  }
  const m = new MuxWebM({ w, h, fps, codec: esc.tipo });
  pacotes.forEach((p, i) => m.adicionar(p.d, i * us, p.chave));
  return m.finalizar();
 }
}
