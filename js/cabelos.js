"use strict";
/* =====================================================================
   cabelos.js — GeradorCabelos: 10 estilos de cabelo vetoriais.
   Desenhados SEMPRE por último (na frente da cabeça) pelo motor de bonecos.
   Estilos: curto, longo_liso, cachos, anime, moicano, tranca,
            topete, rabo_cavalo, afro, coque.
   ===================================================================== */
class GeradorCabelos {
 static ESTILOS = {
  none:"Sem Cabelo", curto:"✂️ Curto Despojado", longo_liso:"👱 Longo Liso", cachos:"🌀 Cachos Volumosos",
  anime:"⚡ Anime Espetado", moicano:"🦅 Moicano", tranca:"🎀 Trança Lateral",
  topete:"💇 Topete Clássico", rabo_cavalo:"🐴 Rabo de Cavalo", afro:"🌟 Black Power / Afro", coque:"🍥 Coque"
 };
 // nomes antigos aceitos para compatibilidade
 static ALIAS = {quiff:"topete", long:"longo_liso", ponytail:"rabo_cavalo", londo_liso:"longo_liso"};

 // (ctx, estilo, centro da cabeça, raio, ângulo da cabeça, cor, espessura da linha)
 static desenhar(c, style, hcx, hcy, rad, angle, color, lineWidth){
  if(!style || style === "none") return;
  c.save();
  c.translate(hcx, hcy);
  c.rotate(angle);
  c.fillStyle = color || "#1b1b1b";
  c.strokeStyle = "#111111";
  c.lineWidth = Math.max(2, lineWidth * 0.45);
  c.lineJoin = "round";
  c.lineCap = "round";

  const R = rad * 1.08;

  if(style === "anime"){
   // Cabelo estilo Shonen / Anime com pontas dinâmicas cobrindo o topo e a testa (na frente!)
   c.beginPath();
   c.moveTo(-R * 1.02, -R * 0.1);
   c.lineTo(-R * 1.38, -R * 0.55);
   c.lineTo(-R * 0.85, -R * 0.65);
   c.lineTo(-R * 1.05, -R * 1.25);
   c.lineTo(-R * 0.45, -R * 0.95);
   c.lineTo(0,          -R * 1.52);
   c.lineTo(R * 0.45,   -R * 0.95);
   c.lineTo(R * 1.05,   -R * 1.25);
   c.lineTo(R * 0.85,   -R * 0.65);
   c.lineTo(R * 1.38,   -R * 0.55);
   c.lineTo(R * 1.02,   -R * 0.1);
   // Franja na frente da testa
   c.lineTo(R * 0.55,   -R * 0.42);
   c.lineTo(R * 0.25,   -R * 0.15);
   c.lineTo(0,          -R * 0.45);
   c.lineTo(-R * 0.25,  -R * 0.15);
   c.lineTo(-R * 0.55,  -R * 0.42);
   c.closePath();
   c.fill();
   c.stroke();
  } else if(style === "topete"){
   // Topete volumoso e moderno
   c.beginPath();
   c.moveTo(-R * 0.98, -R * 0.15);
   c.quadraticCurveTo(-R * 1.15, -R * 1.15, -R * 0.2, -R * 1.25);
   c.quadraticCurveTo(R * 0.75, -R * 1.48, R * 1.18, -R * 0.72);
   c.quadraticCurveTo(R * 1.12, -R * 0.35, R * 0.95, -R * 0.18);
   c.quadraticCurveTo(R * 0.35, -R * 0.55, -R * 0.35, -R * 0.45);
   c.quadraticCurveTo(-R * 0.75, -R * 0.38, -R * 0.98, -R * 0.15);
   c.closePath();
   c.fill();
   c.stroke();
  } else if(style === "longo_liso"){
   // Cabelo longo liso caindo nas laterais e franja na frente do rosto
   c.beginPath();
   c.moveTo(-R * 0.95, -R * 0.25);
   c.bezierCurveTo(-R * 1.35, -R * 0.3, -R * 1.35, R * 1.15, -R * 0.95, R * 1.45);
   c.lineTo(-R * 0.68, R * 1.25);
   c.quadraticCurveTo(-R * 0.85, R * 0.35, -R * 0.78, -R * 0.25);
   // Franja frontal
   c.lineTo(-R * 0.35, -R * 0.18);
   c.lineTo(0,         -R * 0.36);
   c.lineTo(R * 0.35,  -R * 0.18);
   c.lineTo(R * 0.78,  -R * 0.25);
   // Lado direito longo
   c.quadraticCurveTo(R * 0.85, R * 0.35, R * 0.68, R * 1.25);
   c.lineTo(R * 0.95, R * 1.45);
   c.bezierCurveTo(R * 1.35, R * 1.15, R * 1.35, -R * 0.3, R * 0.95, -R * 0.25);
   c.arc(0, -R * 0.25, R * 1.05, 0, Math.PI, true);
   c.closePath();
   c.fill();
   c.stroke();
  } else if(style === "rabo_cavalo"){
   // Rabo de cavalo preso atrás + franja na frente
   // Rabo de cavalo lateral/traseiro
   c.beginPath();
   c.moveTo(-R * 0.75, -R * 0.65);
   c.bezierCurveTo(-R * 1.65, -R * 0.95, -R * 1.75, R * 0.15, -R * 1.25, R * 0.65);
   c.quadraticCurveTo(-R * 1.05, R * 0.1, -R * 0.85, -R * 0.35);
   c.closePath();
   c.fill();
   c.stroke();
   // Touca + franja frontal
   c.beginPath();
   c.arc(0, -R * 0.15, R * 1.02, Math.PI, 0, false);
   c.quadraticCurveTo(R * 0.45, -R * 0.45, 0, -R * 0.22);
   c.quadraticCurveTo(-R * 0.45, -R * 0.45, -R * 1.02, -R * 0.15);
   c.closePath();
   c.fill();
   c.stroke();
  } else if(style === "afro"){
   // Black Power / Afro volumoso emoldurando o topo da cabeça (sempre na frente do contorno superior)
   c.beginPath();
   const bumps = 11;
   for(let i = 0; i <= bumps; i++){
    const t = Math.PI + (Math.PI * i / bumps); // de PI (esquerda) até 2*PI (direita)
    const bx = Math.cos(t) * R * 1.22;
    const by = Math.sin(t) * R * 1.22 - R * 0.18;
    if(i === 0) c.moveTo(bx, by);
    else {
     const prevT = Math.PI + (Math.PI * (i - 0.5) / bumps);
     const cx = Math.cos(prevT) * R * 1.48;
     const cy = Math.sin(prevT) * R * 1.48 - R * 0.18;
     c.quadraticCurveTo(cx, cy, bx, by);
    }
   }
   c.quadraticCurveTo(0, -R * 0.62, -R * 1.22, -R * 0.18);
   c.closePath();
   c.fill();
   c.stroke();
  }

  if(style === "curto"){
   // Curto despojado: calota + franja irregular
   c.beginPath(); c.arc(0, -R*.12, R*1.06, Math.PI, 0);
   c.lineTo(R*.96, -R*.38); c.lineTo(R*.62, -R*.52); c.lineTo(R*.36, -R*.3); c.lineTo(R*.05, -R*.58);
   c.lineTo(-R*.28, -R*.32); c.lineTo(-R*.62, -R*.52); c.lineTo(-R*.96, -R*.36);
   c.closePath(); c.fill(); c.stroke();
  }
  if(style === "cachos"){
   // Cachos volumosos: coroa de cachos + caracóis laterais
   for(let i = 0; i < 9; i++){
    const t = Math.PI + Math.PI*i/8, rr = R*(.34 + (i%2)*.07);
    c.beginPath(); c.arc(Math.cos(t)*R*.98, Math.sin(t)*R*.98 - R*.12, rr, 0, 7); c.fill(); c.stroke();
   }
   [-1, 1].forEach(s => { c.beginPath(); c.arc(s*R*1.08, R*.22, R*.3, 0, 7); c.fill(); c.stroke(); });
   c.beginPath(); c.arc(0, -R*.2, R*.9, Math.PI, 0); c.fill();
  }
  if(style === "moicano"){
   // Moicano: crista central com pontas
   c.beginPath(); c.moveTo(-R*.28, -R*.9);
   [[-.4,-1.55],[-.15,-1.2],[0,-1.78],[.15,-1.2],[.4,-1.55],[.28,-.9]].forEach(p => c.lineTo(R*p[0], R*p[1]));
   c.closePath(); c.fill(); c.stroke();
  }
  if(style === "tranca"){
   // Trança lateral: calota + gomos de trança caindo do lado direito
   c.beginPath(); c.arc(0, -R*.12, R*1.05, Math.PI, 0); c.lineTo(R*.6, -R*.45);
   c.quadraticCurveTo(0, -R*.2, -R*.6, -R*.45); c.closePath(); c.fill(); c.stroke();
   for(let i = 0; i < 5; i++){
    c.beginPath(); c.ellipse(R*(1.0 + .06*Math.sin(i*1.7)), R*(.05 + i*.38), R*.2, R*.25, 0, 0, 7); c.fill(); c.stroke();
   }
  }
  if(style === "coque"){
   // Coque no alto da cabeça
   c.beginPath(); c.arc(0, -R*1.28, R*.42, 0, 7); c.fill(); c.stroke();
   c.beginPath(); c.arc(0, -R*.12, R*1.05, Math.PI, 0); c.lineTo(R*.55, -R*.42);
   c.quadraticCurveTo(0, -R*.18, -R*.55, -R*.42); c.closePath(); c.fill(); c.stroke();
  }

  c.restore();
 }

 // Assinatura simples: cabelo centrado em (x,y), escala 1 = cabeça de raio 22
 static desenharCabelo(ctx, tipo, x, y, escala = 1, cor = "#2c160b") {
  GeradorCabelos.desenhar(ctx, tipo, x, y, 22*escala, 0, cor, 4*escala);
 }
}
const HAIR_STYLES = GeradorCabelos.ESTILOS;
function drawHairOnHead(c, style, hcx, hcy, rad, angle, color, lw){
 GeradorCabelos.desenhar(c, GeradorCabelos.ALIAS[style] || style, hcx, hcy, rad, angle, color, lw);
}
