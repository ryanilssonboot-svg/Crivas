"use strict";
/* =====================================================================
   estabilizador.js — EstabilizadorTraco: suavização do traço do pincel.

   Recebe as coordenadas BRUTAS do ponteiro (mouse, toque ou caneta — tudo
   chega via Pointer Events) e devolve coordenadas suavizadas, sem tremor.

   Modos:
   • "lerp"  — interpolação exponencial: s += (bruto - s) * alfa.
               Barato, sem buffer; ótimo para traços longos e fluidos.
   • "media" — média móvel simples sobre as últimas N amostras.
               Remove tremor sem "arredondar" tanto as curvas rápidas.

   `forca` vai de 0 (sem suavização, ponto passa direto) a 1 (máxima) —
   é o slider "Estab." (0–100) dividido por 100.

   Fluxo:  iniciar(x,y)  →  adicionar(x,y)* → finalizar()
   `finalizar()` devolve os pontos de "alcance" para o traço terminar
   exatamente onde o dedo/mouse foi solto (senão ele ficaria atrasado).
   ===================================================================== */
class EstabilizadorTraco {
 static MODOS = { lerp: "Lerp (fluido)", media: "Média móvel" };

 constructor({ modo = "lerp", forca = 0.4, janelaMax = 16, alfaMin = 0.04 } = {}) {
  this.modo = modo; this.forca = forca;
  this.janelaMax = janelaMax;   // tamanho da janela da média na força 1
  this.alfaMin = alfaMin;       // alfa do lerp na força 1 (menor = mais lento)
  this.sx = 0; this.sy = 0; this.ultimo = [0, 0]; this.buf = [];
 }

 configurar({ modo, forca }) {
  if (modo && EstabilizadorTraco.MODOS[modo]) this.modo = modo;
  if (forca !== undefined) this.forca = Math.max(0, Math.min(1, forca));
  return this;
 }

 // Fator do lerp: 1 (força 0) → alfaMin (força 1), com curva quadrática
 // para que os valores baixos do slider já sejam sentidos com delicadeza.
 get alfa() {
  const k = 1 - this.forca;
  return this.alfaMin + (1 - this.alfaMin) * k * k;
 }
 get janela() { return 1 + Math.round(this.forca * (this.janelaMax - 1)); }

 iniciar(x, y) {
  this.sx = x; this.sy = y; this.ultimo = [x, y]; this.buf = [[x, y]];
  return [x, y];
 }

 // Entra um ponto bruto, sai o ponto suavizado.
 adicionar(x, y) {
  this.ultimo = [x, y];
  if (this.modo === "media") {
   this.buf.push([x, y]);
   const n = this.janela;
   while (this.buf.length > n) this.buf.shift();
   let sx = 0, sy = 0;
   for (const p of this.buf) { sx += p[0]; sy += p[1]; }
   this.sx = sx / this.buf.length; this.sy = sy / this.buf.length;
  } else {
   const a = this.alfa;
   this.sx += (x - this.sx) * a; this.sy += (y - this.sy) * a;
  }
  return [this.sx, this.sy];
 }

 // Fecha o traço: continua "puxando" até alcançar o último ponto bruto.
 finalizar() {
  const [ux, uy] = this.ultimo, saida = [];
  for (let i = 0; i < 80 && Math.hypot(ux - this.sx, uy - this.sy) > 0.4; i++) {
   saida.push(this.adicionar(ux, uy).slice());
  }
  saida.push([ux, uy]);
  this.sx = ux; this.sy = uy;
  return saida;
 }
}
