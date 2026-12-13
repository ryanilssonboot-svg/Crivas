"use strict";
/* Olhos vetoriais para bonecos articulados do Crivas. */
class GeradorOlhos {
 static ESTILOS = {
  classico: "👀 Clássicos", anime: "✨ Anime", fofos: "🥺 Fofos", sonolentos: "😴 Sonolentos",
  bravos: "😠 Bravos", felizes: "😊 Felizes", surpresos: "😮 Surpresos", fechados: "😌 Fechados",
  robo: "🤖 Robóticos", elegantes: "🧐 Elegantes"
 };
 static desenhar(ctx, estilo, cx, cy, raio, angulo=0, cor="#202020", lw=2) {
  const R=Math.max(5,raio), s=R/22;
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(angulo); ctx.scale(s,s);
  ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle=cor;ctx.fillStyle=cor;ctx.lineWidth=Math.max(1,lw/(5*s));
  const eye=(x,y,rx,ry,fill=true)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill)ctx.fill();ctx.stroke();};
  const pupil=(x,y,r=2.2)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
  if(estilo==="fechados"){
   [-1,1].forEach(k=>{ctx.beginPath();ctx.moveTo(k*-7-3,0);ctx.quadraticCurveTo(k*-7,4,k*-7+3,0);ctx.stroke();});
  } else if(estilo==="bravos"){
   [-1,1].forEach(k=>{ctx.save();ctx.translate(k*7,0);ctx.rotate(k*-.28);eye(0,0,4,2.5,false);pupil(0,0,2);ctx.restore();});
  } else if(estilo==="sonolentos"){
   [-1,1].forEach(k=>{ctx.beginPath();ctx.ellipse(k*7,1,4,2.5,0,Math.PI,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(k*7-4,1);ctx.lineTo(k*7+4,1);ctx.stroke();});
  } else if(estilo==="felizes"){
   [-1,1].forEach(k=>{ctx.beginPath();ctx.arc(k*7,1,4,Math.PI,Math.PI*2);ctx.stroke();});
  } else if(estilo==="surpresos"){
   [-1,1].forEach(k=>{eye(k*7,0,4,5,false);pupil(k*7,0,2);});
  } else if(estilo==="anime"){
   [-1,1].forEach(k=>{eye(k*7,0,4.2,6,false);ctx.fillStyle="#4c8dff";ctx.beginPath();ctx.ellipse(k*7,1,2.7,4,0,0,7);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(k*7-1,-1,1.2,0,7);ctx.fill();ctx.fillStyle=cor;});
  } else if(estilo==="fofos"){
   [-1,1].forEach(k=>{eye(k*7,0,3.6,4.2,false);pupil(k*7,0,2.4);ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(k*7-1,-1,1,0,7);ctx.fill();ctx.fillStyle=cor;});
  } else if(estilo==="robo"){
   [-1,1].forEach(k=>{ctx.strokeRect(k*7-3,-3,6,6);ctx.fillStyle="#22b8cf";ctx.fillRect(k*7-1.5,-1.5,3,3);ctx.fillStyle=cor;});
  } else if(estilo==="elegantes"){
   [-1,1].forEach(k=>{eye(k*7,0,4,2.5,false);pupil(k*7,0,1.8);ctx.beginPath();ctx.moveTo(k*7-4,-4);ctx.lineTo(k*7+4,-4);ctx.stroke();});
  } else {
   [-1,1].forEach(k=>{eye(k*7,0,3.5,3,false);pupil(k*7,0,2);});
  }
  ctx.restore();
 }
}
function drawEyesOnHead(ctx, style, cx, cy, radius, angle, color, lw){
 GeradorOlhos.desenhar(ctx,style||"classico",cx,cy-radius*.08,radius,angle,color||"#202020",lw||2);
}
const EYE_STYLES=GeradorOlhos.ESTILOS;
