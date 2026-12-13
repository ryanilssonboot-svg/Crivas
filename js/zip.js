"use strict";
/* =====================================================================
   zip.js — Leitor e escritor de arquivos .zip, sem bibliotecas externas.
   · Escrita: Zip.Escritor  → adicionar(nome, dados, {comprimir}) … finalizar() → Blob
   · Leitura: Zip.abrir(blob) → { entradas:Map(nome → entrada) } ; entrada.bytes() / entrada.blob()
   · Usa CompressionStream/DecompressionStream ("deflate-raw") quando o navegador tem;
     sem eles, grava sem compressão (PNG já vem comprimido, então quase não faz diferença).
   · Leitura defensiva: limites de tamanho (anti "zip bomb"), nomes suspeitos ignorados,
     CRC conferido nos arquivos lidos para memória.
   ===================================================================== */
class Zip {
 static TABELA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
 })();

 static crc32(bytes, crc = 0) {
  let c = (crc ^ 0xFFFFFFFF) >>> 0;
  const T = Zip.TABELA;
  for (let i = 0; i < bytes.length; i++) c = T[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
 }

 static get temCompressao() { return typeof CompressionStream === "function" && typeof DecompressionStream === "function"; }

 // Nome seguro dentro do zip: sem "..", sem barra inicial, sem contrabarra, sem caracteres de controle
 static nomeSeguro(n) {
  return typeof n === "string" && n.length > 0 && n.length < 200 && !/^\/|\\|(^|\/)\.\.(\/|$)|[\x00-\x1f]/.test(n);
 }

 static async _deflate(bytes) {
  const cs = new CompressionStream("deflate-raw");
  const w = cs.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
 }

 // Descomprime com teto de saída: aborta se passar do limite (zip bomb)
 static async _inflate(blob, limite) {
  const rs = blob.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const partes = []; let total = 0;
  for (;;) {
   const { done, value } = await rs.read();
   if (done) break;
   total += value.length;
   if (total > limite) { try { await rs.cancel(); } catch (_) {} throw new Error("Arquivo dentro do .zip é grande demais."); }
   partes.push(value);
  }
  const out = new Uint8Array(total); let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
 }

 static _dosDataHora(d = new Date()) {
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const data = (((d.getFullYear() - 1980) & 127) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return [hora & 0xFFFF, data & 0xFFFF];
 }

 /* ---------------- ESCRITA ---------------- */
 static Escritor = class {
  constructor() { this.partes = []; this.central = []; this.pos = 0; this.agora = Zip._dosDataHora(); this.nomes = new Set(); }

  // dados: Uint8Array | Blob | string. comprimir: tenta deflate (usa só se ficar menor).
  async adicionar(nome, dados, { comprimir = false } = {}) {
   if (!Zip.nomeSeguro(nome)) throw new Error("Nome de arquivo inválido no zip: " + nome);
   if (this.nomes.has(nome)) return;             // mesmo nome duas vezes: ignora (conteúdo idêntico por construção)
   this.nomes.add(nome);
   if (this.central.length >= 65000) throw new Error("Projeto com arquivos demais para um .zip (máx. 65.000).");
   let bytes = typeof dados === "string" ? new TextEncoder().encode(dados)
    : (dados instanceof Blob ? new Uint8Array(await dados.arrayBuffer()) : dados);
   const crc = Zip.crc32(bytes), usize = bytes.length;
   let metodo = 0, corpo = bytes;
   if (comprimir && Zip.temCompressao && usize > 64) {
    const d = await Zip._deflate(bytes);
    if (d.length < usize) { metodo = 8; corpo = d; }
   }
   const nomeB = new TextEncoder().encode(nome), [hora, data] = this.agora;
   const cab = new DataView(new ArrayBuffer(30));
   cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true); cab.setUint16(8, metodo, true);
   cab.setUint16(10, hora, true); cab.setUint16(12, data, true); cab.setUint32(14, crc, true);
   cab.setUint32(18, corpo.length, true); cab.setUint32(22, usize, true); cab.setUint16(26, nomeB.length, true); cab.setUint16(28, 0, true);
   const offset = this.pos;
   this.partes.push(cab.buffer, nomeB, corpo);
   this.pos += 30 + nomeB.length + corpo.length;
   if (this.pos > 0xFFFFFFF0) throw new Error("Projeto grande demais para um .zip (máx. 4 GB).");
   this.central.push({ nomeB, metodo, crc, csize: corpo.length, usize, offset, hora, data });
  }

  finalizar() {
   const inicioCD = this.pos; let tamCD = 0;
   for (const e of this.central) {
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, e.metodo, true);
    c.setUint16(12, e.hora, true); c.setUint16(14, e.data, true); c.setUint32(16, e.crc, true); c.setUint32(20, e.csize, true); c.setUint32(24, e.usize, true);
    c.setUint16(28, e.nomeB.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
    c.setUint32(38, 0, true); c.setUint32(42, e.offset, true);
    this.partes.push(c.buffer, e.nomeB); tamCD += 46 + e.nomeB.length;
   }
   const f = new DataView(new ArrayBuffer(22));
   f.setUint32(0, 0x06054b50, true); f.setUint16(8, this.central.length, true); f.setUint16(10, this.central.length, true);
   f.setUint32(12, tamCD, true); f.setUint32(16, inicioCD, true); f.setUint16(20, 0, true);
   this.partes.push(f.buffer);
   const blob = new Blob(this.partes, { type: "application/zip" });
   this.partes = [];                              // libera referências
   return blob;
  }
 };

 /* ---------------- LEITURA ---------------- */
 // Retorna { entradas: Map<nome, entrada> }. Cada entrada: { nome, tamanho, bytes(limite), blob(tipo, limite) }
 static async abrir(arquivo, { maxEntradas = 70000 } = {}) {
  const tam = arquivo.size;
  if (tam < 22) throw new Error("Arquivo .zip inválido ou vazio.");
  const cauda = new Uint8Array(await arquivo.slice(Math.max(0, tam - 65557), tam).arrayBuffer());
  const dv0 = new DataView(cauda.buffer);
  let e = -1;
  for (let i = cauda.length - 22; i >= 0; i--) if (dv0.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("Não encontrei o índice do .zip — o arquivo pode estar corrompido.");
  const total = dv0.getUint16(e + 10, true), tamCD = dv0.getUint32(e + 12, true), offCD = dv0.getUint32(e + 16, true);
  if (total > maxEntradas) throw new Error("Arquivos demais dentro do .zip.");
  if (offCD + tamCD > tam || tamCD > 64e6) throw new Error("Índice do .zip inválido.");
  const cd = new Uint8Array(await arquivo.slice(offCD, offCD + tamCD).arrayBuffer());
  const dv = new DataView(cd.buffer), entradas = new Map();
  let p = 0;
  for (let k = 0; k < total; k++) {
   if (p + 46 > cd.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error("Índice do .zip corrompido.");
   const metodo = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
   const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
   const nome = new TextDecoder().decode(cd.subarray(p + 46, p + 46 + nl));
   p += 46 + nl + el + cl;
   if (!Zip.nomeSeguro(nome) || nome.endsWith("/")) continue;        // pastas e nomes suspeitos são ignorados
   if (metodo !== 0 && metodo !== 8) continue;
   if (off + 30 + csize > tam) throw new Error("Arquivo .zip incompleto.");
   entradas.set(nome, Zip._entrada(arquivo, { nome, metodo, crc, csize, usize, off }));
  }
  return { entradas };
 }

 static _entrada(arquivo, m) {
  const inicio = async () => {
   const h = new DataView(await arquivo.slice(m.off, m.off + 30).arrayBuffer());
   if (h.getUint32(0, true) !== 0x04034b50) throw new Error("Entrada do .zip corrompida: " + m.nome);
   return m.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  };
  return {
   nome: m.nome, tamanho: m.usize, comprimido: m.metodo === 8,
   // Blob sem carregar tudo na memória quando o arquivo está só armazenado (caso dos PNGs)
   async blob(tipo = "application/octet-stream", limite = 64e6) {
    if (m.usize > limite) throw new Error("Arquivo dentro do .zip é grande demais: " + m.nome);
    const ini = await inicio(), cru = arquivo.slice(ini, ini + m.csize, tipo);
    if (m.metodo === 0) return cru;
    if (typeof DecompressionStream !== "function") throw new Error("Este navegador é antigo demais para abrir arquivos compactados. Atualize o navegador.");
    return new Blob([await Zip._inflate(cru, Math.min(limite, m.usize + 16))], { type: tipo });
   },
   async bytes(limite = 64e6) {
    const b = await this.blob("application/octet-stream", limite), u = new Uint8Array(await b.arrayBuffer());
    if (Zip.crc32(u) !== m.crc) throw new Error("Falha de integridade (CRC) em " + m.nome);
    return u;
   }
  };
 }
}
