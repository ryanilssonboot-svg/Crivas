"use strict";
/* =====================================================================
   tela.js — Tamanho de tela do projeto (lógica pura, sem DOM).

   · Predefinições, limites seguros (64 a 4096 px por lado) e validação.
   · Estimativa de memória e orçamentos (quantas células, janela e passos de
     desfazer cabem sem derrubar o navegador).
   · Âncora e deslocamento para cortar/expandir uma tela existente.
   · Deslocamento das coordenadas guardadas no registro do projeto
     (bonecos, textos, referências, centro da simetria).

   A largura e a altura já viam no projeto.json (campos opcionais "w" e "h").
   Projetos antigos nunca tiveram outro tamanho, então abrem como 800×600.
   A interface fica em tela-ui.js; o redimensionamento em Projeto.redimensionar.
   ===================================================================== */
class Tela {
 static PADRAO = { w: 800, h: 600 };
 static MIN = 64;
 static MAX = 4096;                                   // 4096×4096 = 16.777.216 px: o teto de canvas do Safari/iOS
 static PREDEFINIDAS = [
  { id: "padrao", nome: "Clássico 800×600 (4:3)", w: 800, h: 600 },
  { id: "hd", nome: "HD 1280×720 (16:9)", w: 1280, h: 720 },
  { id: "fhd", nome: "Full HD 1920×1080 (16:9)", w: 1920, h: 1080 },
  { id: "4k", nome: "4K 3840×2160 (16:9)", w: 3840, h: 2160 },
  { id: "quadrado", nome: "Quadrado 1080×1080 (1:1)", w: 1080, h: 1080 },
  { id: "vertical", nome: "Vertical 1080×1920 (9:16)", w: 1080, h: 1920 }
 ];
 static ANCORAS = ["nw", "n", "ne", "w", "c", "e", "sw", "s", "se"];

 /* ---------- validação ---------- */
 static _lado(v) {
  if (typeof v === "string") v = v.trim().replace(",", ".");
  if (v === "" || v === null || v === undefined) return NaN;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
 }
 // Valor digitado → { ok, w, h, erro }. Nunca lança: a interface mostra `erro` num aviso discreto.
 static validar(w, h) {
  const a = Tela._lado(w), b = Tela._lado(h);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { ok: false, w: a, h: b, erro: "Digite a largura e a altura em pixels." };
  if (a < Tela.MIN || b < Tela.MIN || a > Tela.MAX || b > Tela.MAX) {
   return { ok: false, w: a, h: b, erro: `Cada lado precisa ficar entre ${Tela.MIN} e ${Tela.MAX} px.` };
  }
  return { ok: true, w: a, h: b, erro: "" };
 }
 static limitar(v) { v = Tela._lado(v); return Number.isFinite(v) ? Math.min(Tela.MAX, Math.max(Tela.MIN, v)) : NaN; }

 // Tamanho gravado num projeto (campos opcionais w/h). Ausente ou inválido → 800×600; fora dos limites → ajustado.
 static doRegistro(r) {
  const a = Tela.limitar(r && r.w), b = Tela.limitar(r && r.h);
  return Number.isFinite(a) && Number.isFinite(b) ? { w: a, h: b } : { ...Tela.PADRAO };
 }
 static predefinicaoDe(w, h) { const p = Tela.PREDEFINIDAS.find(x => x.w === w && x.h === h); return p ? p.id : "custom"; }

 /* ---------- memória ---------- */
 static bytesCelula(w, h) { return w * h * 4; }
 // Orçamentos (bytes) para células residentes e para o histórico de desfazer. `toque` = tela de toque (menos memória).
 static ORCAMENTO = { celulas: 480e6, celulasToque: 160e6, desfazer: 300e6, desfazerToque: 120e6 };
 static limites(w, h, toque = false) {
  const cel = Tela.bytesCelula(w, h), O = Tela.ORCAMENTO;
  const tetoMax = toque ? 48 : 120, undoMax = toque ? 20 : 35;
  const teto = Math.max(6, Math.min(tetoMax, Math.floor((toque ? O.celulasToque : O.celulas) / cel)));
  const janela = teto >= 100 ? 8 : teto >= 60 ? 6 : teto >= 30 ? 4 : teto >= 12 ? 3 : 2;
  const undo = Math.max(3, Math.min(undoMax, Math.floor((toque ? O.desfazerToque : O.desfazer) / cel)));
  return { teto, janela, undo };
 }
 // Pior caso aproximado em memória durante a edição (células da janela + desfazer + quadros compostos da janela).
 static estimarMemoria(w, h, camadas = 2, toque = false) {
  const cel = Tela.bytesCelula(w, h), L = Tela.limites(w, h, toque);
  const residentes = Math.min(L.teto, (2 * L.janela + 1) * Math.max(1, camadas));
  const compostos = 2 * L.janela + 1;
  const total = (residentes + compostos + L.undo) * cel;
  const ref = toque ? 0.5 : 1;                                       // em tela de toque os limites caem pela metade
  const nivel = total <= 450e6 * ref ? "ok" : total <= 900e6 * ref ? "atencao" : "alto";
  return { celulaMB: cel / 1048576, totalMB: total / 1048576, residentes, undo: L.undo, janela: L.janela, nivel };
 }
 static textoMemoria(w, h, camadas = 2, toque = false) {
  const m = Tela.estimarMemoria(w, h, camadas, toque), n = x => x < 10 ? x.toFixed(1).replace(".", ",") : String(Math.round(x));
  let t = `${w} × ${h} px (${(w * h / 1e6).toFixed(1).replace(".", ",")} MP). Cada camada de um quadro-chave ocupa cerca de ${n(m.celulaMB)} MB na memória enquanto está aberta; uso estimado ao editar: ${n(m.totalMB)} MB.`;
  if (m.undo < (toque ? 20 : 35)) t += ` O histórico de desfazer guarda ${m.undo} passos neste tamanho.`;
  if (m.nivel === "atencao") t += " Atenção: em computadores modestos pode ficar pesado.";
  if (m.nivel === "alto") t += " Atenção: tamanho muito pesado — a edição e a reprodução podem ficar lentas e o navegador pode fechar a aba por falta de memória.";
  return { texto: t, nivel: m.nivel, ...m };
 }

 /* ---------- limites de exportação ---------- */
 static EXPORT_LADO_MAX = 8192;                      // acima disso muitos navegadores recusam criar o canvas
 static EXPORT_AREA_MAX = 8192 * 4608;               // ≈ 37,7 MP
 // Menor fator de resolução permitido (<= esc pedido) para uma exportação de w×h px base.
 static escalaMaxima(w, h) { return Math.min(Tela.EXPORT_LADO_MAX / w, Tela.EXPORT_LADO_MAX / h, Math.sqrt(Tela.EXPORT_AREA_MAX / (w * h))); }
 static exportacaoPermitida(w, h, esc) { return esc <= Tela.escalaMaxima(w, h) + 1e-9; }

 /* ---------- âncora e deslocamento ---------- */
 // Quanto o conteúdo antigo anda dentro da tela nova (negativo = corta pela esquerda/topo).
 static deslocamento(velhaW, velhaH, novaW, novaH, ancora = "c") {
  const a = Tela.ANCORAS.includes(ancora) ? ancora : "c";
  const fx = a.includes("w") ? 0 : a.includes("e") ? 1 : 0.5, fy = a.includes("n") ? 0 : a.includes("s") ? 1 : 0.5;
  return { dx: Math.round((novaW - velhaW) * fx), dy: Math.round((novaH - velhaH) * fy) };
 }

 /* ---------- coordenadas no registro (puro: devolve cópia) ---------- */
 static deslocarRegistro(reg, dx, dy) {
  const r = JSON.parse(JSON.stringify(reg));
  if (!dx && !dy) return r;
  const num = v => (typeof v === "number" && Number.isFinite(v));
  const mover = (o, kx = "x", ky = "y") => { if (o && typeof o === "object") { if (num(o[kx])) o[kx] += dx; if (num(o[ky])) o[ky] += dy; } };
  Object.values(r.rigs || {}).forEach(rig => {
   (rig.J || []).forEach(j => mover(j));                                         // posição de repouso das juntas (a pose guarda só deslocamentos)
   const raiz = no => { if (no && !no.ancora) mover(no); };                      // raiz ancorada numa junta já acompanha o boneco
   if (rig.cena && Array.isArray(rig.cena.raizes)) rig.cena.raizes.forEach(raiz);
  });
  (r.frames || []).forEach(f => Object.values(f.tx || {}).forEach(lista => Array.isArray(lista) && lista.forEach(t => mover(t))));
  (r.frames || []).forEach(f => Object.values(f.vx || {}).forEach(lista => Array.isArray(lista) && lista.forEach(p => (p.pts || []).forEach(q => mover(q)))));
  (r.references || []).forEach(ref => mover(ref));
  if (r.settings && r.settings.sim) mover(r.settings.sim, "ax", "ay");
  return r;
 }
}
