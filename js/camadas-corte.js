"use strict";
/* =====================================================================
   camadas-corte.js — Máscara de corte (clipping) e bloqueio de transparência.

   · Corte: uma camada marcada com `clip` só aparece onde a camada-base tem
     pixels. A base é a camada mais próxima abaixo que não é de corte; várias
     camadas de corte seguidas compartilham a mesma base. O Plano de fundo
     (camada 0) nunca serve de base, e a camada 1 nunca é de corte.
   · Bloqueio de transparência (`la`): pintar só altera a cor dos pixels que
     já existem; o alfa original da camada é preservado.

   Os campos `clip` e `la` são opcionais em cada item de `meta` do projeto
   (formato continua na versão 6; projetos antigos abrem sem eles).
   ===================================================================== */
class CamadasCorte {
 static _rasc = [null, null];

 // Índice da camada-base de `i`, ou -1 se `i` não é (ou não pode ser) camada de corte.
 static baseDe(LM, i) {
  if (!Array.isArray(LM) || i < 2 || !LM[i] || !LM[i].clip) return -1;
  let j = i - 1;
  while (j > 1 && LM[j].clip) j--;
  return j >= 1 ? j : -1;
 }

 // Pode esta camada ser marcada como de corte? (a 0 e a 1 não)
 static podeCortar(i) { return i >= 2; }

 // Canvas de rascunho reaproveitado (n = 0 ou 1) com o tamanho atual da tela.
 static rascunho(n, w, h) {
  let c = CamadasCorte._rasc[n];
  if (!c || c.width !== w || c.height !== h) {
   c = document.createElement("canvas"); c.width = w; c.height = h;
   CamadasCorte._rasc[n] = c;
  }
  const g = c.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, w, h);
  return c;
 }

 // Libera os rascunhos (ao trocar o tamanho da tela).
 static liberar() {
  CamadasCorte._rasc.forEach(c => { if (c) c.width = c.height = 0; });
  CamadasCorte._rasc = [null, null];
 }

 // Desenha em `ctx` o conteúdo da camada `i` recortado pela camada-base `j`.
 // `conteudo(g, k)` deve desenhar a camada k (pixels + textos) em g.
 static desenharRecortada(ctx, i, j, w, h, conteudo) {
  const A = CamadasCorte.rascunho(0, w, h), B = CamadasCorte.rascunho(1, w, h);
  const a = A.getContext("2d");
  conteudo(a, i);
  conteudo(B.getContext("2d"), j);
  a.globalCompositeOperation = "destination-in"; a.drawImage(B, 0, 0); a.globalCompositeOperation = "source-over";
  ctx.drawImage(A, 0, 0);
 }

 // Bloqueio de transparência: devolve o alfa de `g` ao que era em `base` (canvas anterior à edição).
 static restaurarAlfa(g, base, w, h) {
  const atual = g.getImageData(0, 0, w, h), orig = base.getContext("2d").getImageData(0, 0, w, h);
  const d = atual.data, o = orig.data;
  for (let i = 3; i < d.length; i += 4) { d[i] = o[i]; }
  g.putImageData(atual, 0, 0);
 }

 // Normaliza os campos novos de um item de meta (usado ao carregar/sanear).
 static campos(m, i) {
  m = (m && typeof m === "object") ? m : {};
  return { clip: (m.clip && i >= 2) ? 1 : 0, la: m.la ? 1 : 0, vec: m.vec ? 1 : 0 };
 }
}
