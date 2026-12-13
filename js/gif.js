"use strict";
/* =====================================================================
   gif.js — Codificador de GIF animado (GIF89a), sem bibliotecas externas.
   · Paleta própria por quadro: exata quando o quadro tem ≤ 255 cores (desenho
     de traço/chapado quase sempre tem); senão, corte mediano em 15 bits.
   · Transparência de 1 bit (alpha ≥ 128 vira opaco), com descarte "restaurar fundo".
   · Atrasos em centésimos de segundo distribuídos para a soma bater com o FPS
     (12 FPS não é 8 cs fixos: alterna 8 e 9 e fecha no tempo exato).
   Uso:  const g=new GifEncoder(w,h,{loop:0}); g.adicionar(rgba,{atraso:8,transparente:true}); const blob=g.finalizar();
   ===================================================================== */
class GifEncoder {
 constructor(w, h, { loop = 0 } = {}) {
  this.w = w; this.h = h; this.partes = []; this.n = 0;
  const cab = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, w & 255, w >> 8, h & 255, h >> 8, 0x70, 0, 0];
  this.partes.push(new Uint8Array(cab));
  // extensão NETSCAPE2.0: número de repetições (0 = infinito)
  this.partes.push(new Uint8Array([0x21, 0xFF, 0x0B, 0x4E, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2E, 0x30, 0x03, 0x01, loop & 255, loop >> 8, 0x00]));
 }

 // Atrasos (cs) que somam o tempo exato: acumulado(k) = round(k*100/fps)
 static atrasos(fps, total) {
  const r = []; let ant = 0;
  for (let k = 1; k <= total; k++) { const a = Math.round(k * 100 / fps); r.push(Math.max(1, a - ant)); ant = a; }
  return r;
 }

 // Reduz o quadro a índices de paleta. Retorna { indices, paleta:Uint8Array(3*n), n, transp }
 static quantizar(rgba, w, h, transparente) {
  const N = w * h, idx = new Uint8Array(N), u32 = new Uint32Array(rgba.buffer, rgba.byteOffset, N);
  const maxCores = transparente ? 255 : 256, mapa = new Map(), lista = [];
  let estourou = false, temTransp = false;
  for (let i = 0; i < N; i++) {
   const p = u32[i], a = p >>> 24;
   if (transparente && a < 128) { temTransp = true; continue; }
   const k = p & 0xFFFFFF;                        // (little-endian) = B<<16|G<<8|R
   if (!mapa.has(k)) { if (lista.length >= maxCores) { estourou = true; break; } mapa.set(k, lista.length); lista.push(k); }
  }
  let paleta, transp = -1, tr = null;
  if (!estourou) {
   paleta = new Uint8Array(3 * (lista.length + (temTransp ? 1 : 0)));
   lista.forEach((k, j) => { paleta[j * 3] = k & 255; paleta[j * 3 + 1] = (k >> 8) & 255; paleta[j * 3 + 2] = (k >> 16) & 255; });
   if (temTransp) transp = lista.length;
   for (let i = 0; i < N; i++) { const p = u32[i]; idx[i] = (transparente && (p >>> 24) < 128) ? transp : mapa.get(p & 0xFFFFFF); }
   return { indices: idx, paleta, n: lista.length + (temTransp ? 1 : 0), transp };
  }
  // Muitas cores: histograma em 15 bits + corte mediano
  const cont = new Uint32Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
  for (let i = 0; i < N; i++) {
   const p = u32[i]; if (transparente && (p >>> 24) < 128) { temTransp = true; continue; }
   const r = p & 255, g = (p >> 8) & 255, b = (p >> 16) & 255, k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
   cont[k]++; sr[k] += r; sg[k] += g; sb[k] += b;
  }
  const bins = []; for (let k = 0; k < 32768; k++) if (cont[k]) bins.push(k);
  const alvo = transparente ? 255 : 256, caixas = [{ bins, min: [0, 0, 0], max: [31, 31, 31] }];
  const faixa = (c) => {                           // limites reais e canal de maior amplitude
   let rmin = 31, rmax = 0, gmin = 31, gmax = 0, bmin = 31, bmax = 0;
   for (const k of c.bins) { const r = k >> 10, g = (k >> 5) & 31, b = k & 31;
    if (r < rmin) rmin = r; if (r > rmax) rmax = r; if (g < gmin) gmin = g; if (g > gmax) gmax = g; if (b < bmin) bmin = b; if (b > bmax) bmax = b; }
   c.ext = [rmax - rmin, gmax - gmin, bmax - bmin]; return c;
  };
  faixa(caixas[0]);
  while (caixas.length < alvo) {
   let ci = -1, melhor = 0;
   caixas.forEach((c, j) => { if (c.bins.length < 2) return; const m = Math.max(...c.ext) * Math.log2(1 + c.bins.length); if (m > melhor) { melhor = m; ci = j; } });
   if (ci < 0) break;
   const c = caixas[ci], canal = c.ext.indexOf(Math.max(...c.ext)), sh = canal === 0 ? 10 : canal === 1 ? 5 : 0;
   c.bins.sort((a, b) => ((a >> sh) & 31) - ((b >> sh) & 31));
   let tot = 0; for (const k of c.bins) tot += cont[k];
   let acum = 0, corte = 1;
   for (let j = 0; j < c.bins.length - 1; j++) { acum += cont[c.bins[j]]; if (acum >= tot / 2) { corte = j + 1; break; } corte = j + 1; }
   const a = { bins: c.bins.slice(0, corte) }, b = { bins: c.bins.slice(corte) };
   caixas.splice(ci, 1, faixa(a), faixa(b));
  }
  const lut = new Uint16Array(32768), np = caixas.length + (temTransp ? 1 : 0);
  paleta = new Uint8Array(3 * np);
  caixas.forEach((c, j) => {
   let n = 0, r = 0, g = 0, b = 0;
   for (const k of c.bins) { n += cont[k]; r += sr[k]; g += sg[k]; b += sb[k]; lut[k] = j; }
   paleta[j * 3] = Math.round(r / n); paleta[j * 3 + 1] = Math.round(g / n); paleta[j * 3 + 2] = Math.round(b / n);
  });
  if (temTransp) transp = caixas.length;
  for (let i = 0; i < N; i++) {
   const p = u32[i];
   if (transparente && (p >>> 24) < 128) { idx[i] = transp; continue; }
   idx[i] = lut[(((p & 255) >> 3) << 10) | ((((p >> 8) & 255) >> 3) << 5) | (((p >> 16) & 255) >> 3)];
  }
  return { indices: idx, paleta, n: np, transp };
 }

 // LZW do GIF (códigos de tamanho variável, bits LSB primeiro) — mesmo esquema do omggif
 static lzw(indices, minCode) {
  const out = []; let buf = 0, nb = 0;
  const A = 1 << minCode, clear = A, eoi = A + 1;
  const trie = new Int32Array(4096 * A);
  let tam = minCode + 1, prox = eoi + 1;
  const emitir = (cod) => { buf |= cod << nb; nb += tam; while (nb >= 8) { out.push(buf & 255); buf >>>= 8; nb -= 8; } };
  emitir(clear);
  let pre = indices[0];
  for (let i = 1; i < indices.length; i++) {
   const k = indices[i], pos = pre * A + k, filho = trie[pos];
   if (filho) { pre = filho; continue; }
   emitir(pre);
   if (prox === 4096) { emitir(clear); trie.fill(0); prox = eoi + 1; tam = minCode + 1; }
   else { if (prox >= (1 << tam)) tam++; trie[pos] = prox++; }
   pre = k;
  }
  emitir(pre); emitir(eoi);
  if (nb > 0) out.push(buf & 255);
  return out;
 }

 // rgba: Uint8ClampedArray (w*h*4). atraso em centésimos de segundo.
 adicionar(rgba, { atraso = 8, transparente = false } = {}) {
  const { w, h } = this, q = GifEncoder.quantizar(rgba, w, h, transparente);
  let bits = 2; while ((1 << bits) < q.n) bits++;            // tamanho da tabela local: 2^bits cores (mín. 4)
  const tam = 1 << bits, tabela = new Uint8Array(tam * 3); tabela.set(q.paleta);
  const gce = [0x21, 0xF9, 0x04, ((transparente ? 2 : 1) << 2) | (q.transp >= 0 ? 1 : 0), atraso & 255, (atraso >> 8) & 255, q.transp >= 0 ? q.transp : 0, 0];
  const desc = [0x2C, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0x80 | (bits - 1)];
  const codigo = GifEncoder.lzw(q.indices, bits), blocos = [];
  for (let i = 0; i < codigo.length; i += 255) { const n = Math.min(255, codigo.length - i); blocos.push(n, ...codigo.slice(i, i + n)); }
  this.partes.push(new Uint8Array(gce), new Uint8Array(desc), tabela, new Uint8Array([bits]), new Uint8Array(blocos), new Uint8Array([0]));
  this.n++;
 }

 finalizar() { this.partes.push(new Uint8Array([0x3B])); const b = new Blob(this.partes, { type: "image/gif" }); this.partes = []; return b; }
}
