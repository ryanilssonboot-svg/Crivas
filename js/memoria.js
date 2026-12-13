"use strict";
/* =====================================================================
   memoria.js — Memória dos quadros (projetos longos sem travar o navegador).

   Modelo: cada "célula" é o desenho de UMA camada em UM quadro-chave.
     · Só quadros-chave têm célula (quadro sem chave herda o desenho anterior).
     · Uma célula está em um destes estados:
         RESIDENTE   fr.L[l] = <canvas>          (pronta para desenhar)
         COMPRIMIDA  fr.L[l] = null, fr.Z[l] = <Blob PNG>   (quase não ocupa memória)
       (residente pode ter também um Z antigo; fr.M[l] diz se o canvas mudou desde então)
     · Perto do quadro atual (janela) as células ficam residentes; as demais vão para PNG.
   Campos por quadro (arrays indexados por camada): L canvas · Z Blob PNG · K id do Z ·
   M "modificada desde o Z" · H hash dos pixels quando o Z foi gerado · A último acesso.

   Segurança contra perda: antes de soltar um canvas, o hash dos pixels é conferido;
   se mudou sem ninguém avisar (M falso), ele é recodificado — nada se perde.
   ===================================================================== */
class Memoria {
 static JANELA = 8;                                                    // quadros de cada lado do atual
 static TETO = (typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches) ? 48 : 120;   // máx. de canvases residentes
 static agora = 0;
 // Telas grandes pesam mais por célula: o teto e a janela encolhem para caber no orçamento de memória (veja Tela.limites).
 static ajustar(w, h, toque = false) {
  const L = Tela.limites(w, h, toque);
  Memoria.TETO = L.teto; Memoria.JANELA = L.janela;
  Memoria.agendarLimpeza(300);
 }
 static emUso = new Set();                                             // canvases fixados por operações longas
 static _limpezaTimer = 0; static _limpando = false; static _refazer = false;
 static _avisou = false;

 /* ---------- hash de pixels (64 bits em dois FNV) ---------- */
 static hash(c) {
  if (!c || !c.width) return "0";
  const d = new Uint32Array(c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data.buffer);
  let a = 0x811C9DC5, b = 0x9E3779B1;
  for (let i = 0; i < d.length; i++) { const v = d[i]; a = Math.imul(a ^ v, 16777619); b = Math.imul(b + v, 0x85EBCA6B) ^ (b >>> 13); }
  return (a >>> 0).toString(16) + "-" + (b >>> 0).toString(16);
 }

 // Identificador de conteúdo de um Blob (SHA-256 truncado; sem crypto.subtle usa um hash simples)
 static async idDeBlob(blob) {
  const buf = await blob.arrayBuffer();
  if (typeof crypto !== "undefined" && crypto.subtle && crypto.subtle.digest) {
   const h = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
   return Array.from(h.subarray(0, 12), x => x.toString(16).padStart(2, "0")).join("");
  }
  const u = new Uint8Array(buf); let a = 0x811C9DC5, b = 0x9E3779B1;
  for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 16777619); b = Math.imul(b + u[i], 0x85EBCA6B) ^ (b >>> 13); }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0") + u.length.toString(16);
 }

 static paraBlob(c) { return new Promise(r => { try { c.toBlob(b => r(b), "image/png"); } catch (_) { r(null); } }); }
 static async daBlob(blob) {                                           // Blob PNG → canvas novo (ou null se ilegível)
  let bmp = null;
  try { bmp = await createImageBitmap(blob); } catch (_) { return null; }
  const c = mk(); c.getContext("2d").drawImage(bmp, 0, 0); if (bmp.close) bmp.close(); return c;
 }

 /* ---------- células ---------- */
 static iniciarQuadro(f) {                                             // garante os arrays auxiliares (quadros antigos/novos)
  for (const k of ["L", "Z", "K", "M", "H", "A"]) if (!f[k]) f[k] = [];
  return f;
 }
 static nova(f, l) {                                                   // cria célula em branco, residente, num quadro que vira chave
  f.keys[l] = true; f.Z[l] = null; f.K[l] = null; f.H[l] = 0; f.M[l] = true;
  return f.L[l] || (f.L[l] = mk());
 }
 static descartar(f, l) {                                              // quadro deixa de ser chave
  f.keys[l] = false; const c = f.L[l]; if (c) c.width = c.height = 0;
  f.L[l] = null; f.Z[l] = null; f.K[l] = null; f.M[l] = false; f.H[l] = 0;
 }
 static marcar(f, l) { if (f && l >= 0) f.M[l] = true; }
 static marcarTodos() { F.forEach(f => f.L.forEach((c, l) => { if (c) f.M[l] = true; })); }
 static dono(i, l) { for (let j = Math.min(i, F.length - 1); j >= 0; j--) if (F[j].keys[l]) return j; return 0; }
 static residente(i, l) { const f = F[Memoria.dono(i, l)]; return !!f.L[l]; }

 /* ---------- carga ---------- */
 static pedir(i, l) {                                                  // dispara a carga (não espera)
  const f = F[i]; if (!f || f.L[l] || !f.Z[l]) return null;
  f.P = f.P || {};
  if (f.P[l]) return f.P[l];
  const z = f.Z[l];
  const p = (async () => {
   const c = await Memoria.daBlob(z) || mk();
   if (!f.L[l] && f.Z[l] === z) {                                     // ainda é a mesma célula (nada mudou no meio-tempo)
    f.L[l] = c; f.M[l] = false; f.H[l] = Memoria.hash(c);
    const ini = F.indexOf(f);
    if (ini >= 0) for (let j = ini; j < F.length && (j === ini || !F[j].keys[l]); j++) { F[j].dirty = 1; F[j].t = {}; }
    render();
   }
  })().finally(() => { if (f.P) delete f.P[l]; });
  f.P[l] = p; return p;
 }
 static async garantir(i, l) { const o = Memoria.dono(i, l); const p = Memoria.pedir(o, l); if (p) await p; return F[o].L[l] || null; }
 static async garantirQuadro(i) {                                       // todas as camadas do quadro i prontas
  const ps = []; for (let l = 0; l < LM.length; l++) { const p = Memoria.pedir(Memoria.dono(i, l), l); if (p) ps.push(p); }
  if (ps.length) await Promise.all(ps);
 }
 static prontoQuadro(i) { for (let l = 0; l < LM.length; l++) if (LM[l].v && !Memoria.residente(i, l)) return false; return true; }

 // Pré-carrega a janela em volta do quadro (do mais perto ao mais longe)
 static prefetch(centro = cur, antes = Memoria.JANELA, depois = Memoria.JANELA, circular = false) {
  Memoria.agora = performance.now();
  const n = F.length, vistos = new Set();
  const ordem = []; for (let d = 0; d <= Math.max(antes, depois); d++) { if (d <= depois) ordem.push(centro + d); if (d && d <= antes) ordem.push(centro - d); }
  for (let j of ordem) {
   if (circular) j = ((j % n) + n) % n; else if (j < 0 || j >= n) continue;
   for (let l = 0; l < LM.length; l++) { const o = Memoria.dono(j, l), k = o * 1000 + l; if (vistos.has(k)) continue; vistos.add(k); const f = F[o]; if (f.L[l]) f.A[l] = Memoria.agora; else Memoria.pedir(o, l); }
  }
 }
 static aoMudarQuadro() { Memoria.prefetch(cur); Memoria.agendarLimpeza(); }

 /* ---------- codificação (para salvar e para liberar) ---------- */
 // Garante que fr.Z[l] represente os pixels atuais. verificar=true confere o hash (mais seguro, mais lento).
 static async codificar(f, l, verificar = false) {
  const c = f.L[l]; if (!c) return f.Z[l] || null;
  let h = null;
  if (verificar || !f.Z[l] || f.M[l]) h = Memoria.hash(c);
  if (f.Z[l] && !f.M[l] && (!verificar || f.H[l] === h)) return f.Z[l];
  const z = await Memoria.paraBlob(c);                                  // o PNG é tirado do estado de AGORA
  if (!z) return f.Z[l] || null;
  if (f.L[l] === c) { f.Z[l] = z; f.K[l] = null; f.H[l] = h; if (Memoria.hash(c) === h) f.M[l] = false; else f.M[l] = true; }
  return z;
 }
 static async chaveDe(f, l) { if (!f.K[l] && f.Z[l]) f.K[l] = await Memoria.idDeBlob(f.Z[l]); return f.K[l]; }

 // Põe todas as células residentes em dia (usado antes de salvar). Retorna quantas foram recodificadas.
 static async sincronizar(verificar = false) {
  let n = 0; const tarefas = [];
  F.forEach(f => f.L.forEach((c, l) => { if (c) tarefas.push([f, l]); }));
  const lote = 3;
  for (let i = 0; i < tarefas.length; i += lote) {
   await Promise.all(tarefas.slice(i, i + lote).map(async ([f, l]) => { const antes = f.Z[l]; await Memoria.codificar(f, l, verificar); if (f.Z[l] !== antes) n++; }));
  }
  return n;
 }

 /* ---------- liberar memória ---------- */
 static async liberar(f, l) {
  const c = f.L[l]; if (!c) return;
  if (!f.keys[l] && !f.Z[l]) return;
  const h = Memoria.hash(c);
  if (!f.Z[l] || f.M[l] || f.H[l] !== h) {
   const z = await Memoria.paraBlob(c);
   if (!z) return;                                                      // não conseguiu codificar: mantém na memória
   if (f.L[l] !== c || Memoria.hash(c) !== h) { f.M[l] = true; return; }   // mudou durante a codificação: não solta
   f.Z[l] = z; f.K[l] = null;
  }
  if (f.L[l] !== c) return;
  f.L[l] = null; f.M[l] = false; f.H[l] = 0; c.width = c.height = 0;
 }

 static _fixado(c) {
  if (Memoria.emUso.has(c)) return true;
  if (typeof MV !== "undefined" && MV.f && MV.f.t === c) return true;
  for (const u of undo) if (u.target === c) return true;
  for (const u of redo) if (u.target === c) return true;
  return false;
 }

 static agendarLimpeza(ms = 800) { clearTimeout(Memoria._limpezaTimer); Memoria._limpezaTimer = setTimeout(() => Memoria.limpar(), ms); }

 static async limpar() {
  if (Memoria._limpando) { Memoria._refazer = true; return; }
  Memoria._limpando = true;
  try {
   do {
    Memoria._refazer = false;
    const agora = performance.now(), J = Memoria.JANELA, ate = Math.min(F.length - 1, cur + J * (playing ? 3 : 1));
    const mantem = new Set();
    for (let j = Math.max(0, cur - J); j <= ate; j++) for (let l = 0; l < LM.length; l++) { const c = F[Memoria.dono(j, l)].L[l]; if (c) mantem.add(c); }
    const res = [];
    F.forEach((f, i) => f.L.forEach((c, l) => { if (c && !Memoria._fixado(c)) res.push({ f, i, l, c, dist: Math.abs(i - cur) }); }));
    const recente = x => agora - (x.f.A[x.l] || 0) < 4000;
    let alvo = res.filter(x => !mantem.has(x.c) && !recente(x));
    if (res.some(x => !mantem.has(x.c) && recente(x))) Memoria.agendarLimpeza(4200);   // sobraram só por serem recentes: tenta de novo quando "esfriarem"
    const total = F.reduce((s, f) => s + f.L.filter(Boolean).length, 0);
    if (total - alvo.length > Memoria.TETO) {                           // ainda acima do teto: solta também as mais distantes
     const resto = res.filter(x => !alvo.includes(x)).sort((a, b) => b.dist - a.dist);
     alvo = alvo.concat(resto.slice(0, total - alvo.length - Memoria.TETO));
    }
    for (const x of alvo) { if (x.f.L[x.l] === x.c) await Memoria.liberar(x.f, x.l); }
    F.forEach((f, i) => { if (Math.abs(i - cur) > J * 2) { f.t = {}; f.fl = null; } });   // caches de composição longe do quadro atual
   } while (Memoria._refazer);
  } finally { Memoria._limpando = false; }
 }

 static estatisticas() {
  let res = 0, comp = 0, chaves = 0, bytes = 0;
  F.forEach(f => f.keys.forEach((k, l) => { if (!k) return; chaves++; if (f.L[l]) res++; else if (f.Z[l]) comp++; if (f.Z[l]) bytes += f.Z[l].size; }));
  return { quadros: F.length, chaves, residentes: res, comprimidas: comp, bytesPng: bytes };
 }
}
