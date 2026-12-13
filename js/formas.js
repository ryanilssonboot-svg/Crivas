"use strict";
/* =====================================================================
   formas.js — GeradorFormas: formas geométricas configuráveis
   (Estrela, Coração, Nuvem, Balão de Fala).
   Opções: tamanho, cor, contorno, espessura, preencher, opacidade,
           pontas (só estrela), rotacao (radianos).
   ===================================================================== */
class GeradorFormas {
 static TIPOS = {estrela:"⭐ Estrela", coracao:"❤️ Coração", nuvem:"☁️ Nuvem", balaofala:"💬 Balão de Fala"};

 static desenhar(ctx, tipo, x, y, o = {}) {
  const {tamanho=60, cor="#f5c518", contorno="#222222", espessura=3,
         preencher=true, opacidade=1, pontas=5, rotacao=0} = o;
  const T = tamanho;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = opacidade;
  ctx.translate(x, y); ctx.rotate(rotacao);
  ctx.fillStyle = cor; ctx.strokeStyle = contorno;
  ctx.lineWidth = espessura; ctx.lineJoin = ctx.lineCap = "round";
  const pintar = () => { if (preencher) ctx.fill(); if (espessura > 0) ctx.stroke(); };

  if (tipo === "estrela") {
   const n = Math.max(3, Math.round(pontas)), ri = T * (n > 5 ? .6 : .45);
   ctx.beginPath();
   for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : T;
    ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
   }
   ctx.closePath(); pintar();
  } else if (tipo === "coracao") {
   ctx.beginPath();
   ctx.moveTo(0, T * .85);
   ctx.bezierCurveTo(-T * 1.25, -T * .05, -T * .65, -T * .95, 0, -T * .35);
   ctx.bezierCurveTo(T * .65, -T * .95, T * 1.25, -T * .05, 0, T * .85);
   ctx.closePath(); pintar();
  } else if (tipo === "nuvem") {
   // Silhueta única para evitar as linhas internas dos círculos sobrepostos.
   ctx.beginPath();
   ctx.moveTo(-.92*T,.25*T);
   ctx.bezierCurveTo(-1.08*T,-.02*T,-.88*T,-.34*T,-.56*T,-.34*T);
   ctx.bezierCurveTo(-.48*T,-.78*T,.04*T,-.88*T,.28*T,-.55*T);
   ctx.bezierCurveTo(.62*T,-.72*T,1.02*T,-.45*T,.94*T,-.08*T);
   ctx.bezierCurveTo(1.28*T,.12*T,1.08*T,.58*T,.68*T,.58*T);
   ctx.lineTo(-.56*T,.58*T);
   ctx.bezierCurveTo(-.92*T,.58*T,-1.12*T,.40*T,-.92*T,.25*T);
   ctx.closePath(); pintar();
  } else if (tipo === "balaofala") {
   const w = T * 2, h = T * 1.3, r = Math.min(14, T * .3);
   ctx.beginPath();
   ctx.moveTo(-w/2 + r, -h/2);
   ctx.arcTo( w/2, -h/2,  w/2,  h/2, r); ctx.arcTo( w/2,  h/2, -w/2,  h/2, r);
   ctx.lineTo(-w * .12, h/2); ctx.lineTo(-w * .3, h/2 + T * .5); ctx.lineTo(-w * .28, h/2);
   ctx.arcTo(-w/2,  h/2, -w/2, -h/2, r); ctx.arcTo(-w/2, -h/2,  w/2, -h/2, r);
   ctx.closePath(); pintar();
  }
  ctx.restore();
 }
}
