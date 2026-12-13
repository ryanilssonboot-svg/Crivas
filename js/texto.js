"use strict";
/* =====================================================================
   texto.js — Caixas de texto editáveis (estilo Canva)
   · Cada caixa é um objeto vetorial da camada ativa (continua editável; vale
     a partir do quadro em que foi criada/alterada, até outro quadro alterá-la).
   · Clique cria; duplo clique edita; alças: cantos = tamanho, lados = largura,
     bolinha de cima = girar. Barra flutuante: fonte, tamanho, cor, B/I/U/S, aA,
     alinhamento, duplicar e apagar.
   ===================================================================== */
const TX={sel:null,l:-1,edit:null,drag:null,ta:null,font:"Arial",guias:[]};
const FONTES={"Arial":"Arial, Helvetica, sans-serif","Verdana":"Verdana, Geneva, sans-serif","Trebuchet MS":"'Trebuchet MS', sans-serif",
 "Georgia":"Georgia, serif","Times New Roman":"'Times New Roman', Times, serif","Courier New":"'Courier New', monospace",
 "Impact":"Impact, Charcoal, sans-serif","Comic Sans MS":"'Comic Sans MS', cursive","Brush Script":"'Brush Script MT', cursive"};
const ALINHA=["left","center","right"],ALINHA_IC={left:"⇤",center:"↔",right:"⇥"};

/* ---------- dados: o texto de um quadro/camada é herdado do quadro anterior que o definiu ---------- */
function resolverTextos(fi,l){
 for(let i=Math.min(fi,F.length-1);i>=0;i--)if(F[i].tx&&F[i].tx[l])return{i,list:F[i].tx[l]};
 return{i:-1,list:[]};
}
const objAtual=()=>TX.sel?resolverTextos(cur,li).list.find(o=>o.id===TX.sel)||null:null;
// Garante que o quadro atual tenha sua própria cópia da lista (bifurca só quando algo muda) e devolve o objeto selecionado.
function tocar(){
 const f=F[cur];f.tx=f.tx||{};
 if(!f.tx[li])f.tx[li]=JSON.parse(JSON.stringify(resolverTextos(cur,li).list));
 return f.tx[li].find(o=>o.id===TX.sel)||null;
}
function txSnap(){
 const u=undo[undo.length-1],agora=Date.now();
 if(u&&u.tx&&u.f===cur&&u.l===li&&agora-u.t<900)return;
 const own=F[cur].tx&&F[cur].tx[li];
 undo.push({tx:1,f:cur,l:li,t:agora,prev:own?JSON.stringify(own):null});if(undo.length>35)undo.shift();redo=[];
}
function aplicarTx(u){
 const f=F[u.f];f.tx=f.tx||{};const atual=f.tx[u.l]?JSON.stringify(f.tx[u.l]):null;
 if(u.prev===null)delete f.tx[u.l];else f.tx[u.l]=JSON.parse(u.prev);
 return{tx:1,f:u.f,l:u.l,t:0,prev:atual};
}
const _undoT=doUndo;doUndo=function(){
 const u=undo[undo.length-1];if(u&&u.tx){undo.pop();redo.push(aplicarTx(u));deselecionar();render();triggerAutoSave();return;}
 _undoT();
};
const _redoT=doRedo;doRedo=function(){
 const r=redo[redo.length-1];if(r&&r.tx){redo.pop();undo.push(aplicarTx(r));deselecionar();render();triggerAutoSave();return;}
 _redoT();
};

/* ---------- layout e desenho ---------- */
const fonteCss=o=>`${o.i?"italic ":""}${o.b?"bold ":""}${o.size}px ${FONTES[o.font]||FONTES.Arial}`;
function layoutTexto(o){
 x.save();x.font=fonteCss(o);const linhas=[];
 (o.up?o.text.toUpperCase():o.text).split("\n").forEach(par=>{
  let atual="";
  par.split(" ").forEach(w=>{const t=atual?atual+" "+w:w;if(!atual||x.measureText(t).width<=o.w)atual=t;else{linhas.push(atual);atual=w;}});
  linhas.push(atual);
 });
 x.restore();const lh=o.size*1.2;return{linhas,lh,h:Math.max(lh,linhas.length*lh)};
}
function desenharTexto(g,o){
 const L=layoutTexto(o);g.save();g.translate(o.x,o.y);g.rotate(o.rot||0);g.scale(o.fx?-1:1,o.fy?-1:1);
 g.font=fonteCss(o);g.fillStyle=g.strokeStyle=o.color;g.textBaseline="top";g.globalAlpha*=(o.op==null?1:o.op);
 L.linhas.forEach((t,k)=>{
  const w=g.measureText(t).width;let px=-o.w/2;if(o.al==="center")px=-w/2;else if(o.al==="right")px=o.w/2-w;
  const py=-L.h/2+k*L.lh;g.fillText(t,px,py);g.lineWidth=Math.max(1,o.size/14);
  if(o.u){g.beginPath();g.moveTo(px,py+o.size*1.04);g.lineTo(px+w,py+o.size*1.04);g.stroke();}
  if(o.s){g.beginPath();g.moveTo(px,py+o.size*.58);g.lineTo(px+w,py+o.size*.58);g.stroke();}
 });
 g.restore();
}
// chamada por app.js ao compor cada camada (tela e exportação)
function drawTextos(g,fi,l){
 resolverTextos(fi,l).list.forEach(o=>{if(TX.edit===o.id&&g===x&&fi===cur&&l===li)return;desenharTexto(g,o);});
}

/* ---------- geometria: corpo, alças e hit-test ---------- */
const mundo=(o,a,b)=>{const c=Math.cos(o.rot||0),s=Math.sin(o.rot||0);return[o.x+a*c-b*s,o.y+a*s+b*c];};
const local=(o,p,q)=>{const c=Math.cos(-(o.rot||0)),s=Math.sin(-(o.rot||0)),dx=p-o.x,dy=q-o.y;return[dx*c-dy*s,dx*s+dy*c];};
function alcas(o){
 const L=layoutTexto(o),hw=o.w/2,hh=L.h/2,z=zoom();
 return[{m:"sc",pos:[-hw,-hh]},{m:"sc",pos:[hw,-hh]},{m:"sc",pos:[hw,hh]},{m:"sc",pos:[-hw,hh]},
  {m:"w",lado:-1,pos:[-hw,0]},{m:"w",lado:1,pos:[hw,0]},{m:"rot",pos:[0,-hh-30*z]}].map(a=>({...a,p:mundo(o,...a.pos)}));
}
const acertouCorpo=(o,p,q)=>{const L=layoutTexto(o),[a,b]=local(o,p,q);return Math.abs(a)<=o.w/2+6&&Math.abs(b)<=L.h/2+6;};
const acertouAlca=(o,p,q)=>alcas(o).find(a=>Math.hypot(p-a.p[0],q-a.p[1])<=11*zoom())||null;

/* ---------- encaixe nas guias (meio e bordas do quadro + outras caixas), como na ferramenta Mover ---------- */
const caixaEixos=o=>{const L=layoutTexto(o),cs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>mundo(o,a*o.w/2,b*L.h/2)),xs=cs.map(c=>c[0]),ys=cs.map(c=>c[1]);
 return{bx:[Math.min(...xs),o.x,Math.max(...xs)],by:[Math.min(...ys),o.y,Math.max(...ys)]};};
function encaixarTexto(o){
 TX.guias=[];const lim=6*zoom(),{bx,by}=caixaEixos(o),alvoX=[0,W/2,W],alvoY=[0,H/2,H];
 resolverTextos(cur,li).list.forEach(t=>{if(t.id===o.id)return;const c=caixaEixos(t);alvoX.push(...c.bx);alvoY.push(...c.by);});
 const melhor=(b,al)=>{let r=null;for(const v of b)for(const g of al){const d=g-v;if(Math.abs(d)<=lim&&(!r||Math.abs(d)<Math.abs(r.d)))r={d,g};}return r;};
 const sx=melhor(bx,alvoX),sy=melhor(by,alvoY);
 if(sx){o.x+=sx.d;TX.guias.push(["v",sx.g]);}
 if(sy){o.y+=sy.d;TX.guias.push(["h",sy.g]);}
}

/* ---------- seleção, criação, edição ---------- */
const camadaOk=()=>LM[li].v&&!LM[li].lock;
function selecionar(id){TX.sel=id;TX.l=li;atualizarBarra();render();}
function deselecionar(){finalizarEdicao();TX.sel=null;TX.l=-1;TX.drag=null;atualizarBarra();render();}
function novoTexto(p,q,ov={}){
 txSnap();const f=F[cur];f.tx=f.tx||{};
 if(!f.tx[li])f.tx[li]=JSON.parse(JSON.stringify(resolverTextos(cur,li).list));
 const o={id:"t"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),x:p,y:q,w:320,text:"Texto",font:TX.font,size:48,
  color:S.color,b:0,i:0,u:0,s:0,up:0,al:"center",rot:0,op:1,...ov};
 f.tx[li].push(o);selecionar(o.id);triggerAutoSave();return o;
}
function removerTexto(){
 if(!TX.sel)return;txSnap();const o=tocar();if(!o)return;
 const arr=F[cur].tx[li];arr.splice(arr.indexOf(o),1);
 TX.sel=null;atualizarBarra();render();triggerAutoSave();
}
function posicionarEditor(){
 const ta=TX.ta,o=objAtual();if(!ta||!o)return;
 const r=cv.getBoundingClientRect(),sr=$("stage").getBoundingClientRect(),k=r.width/W;
 const cx=VW.fx<0?r.left+(W-o.x)*k:r.left+o.x*k,cy=VW.fy<0?r.top+(H-o.y)*k:r.top+o.y*k,w=o.w*k;
 ta.style.font=fonteCss({...o,size:o.size*k});ta.style.lineHeight="1.2";
 ta.style.width=w+"px";ta.style.height="auto";ta.style.height=Math.max(ta.scrollHeight,o.size*1.2*k)+"px";
 ta.style.left=(cx-sr.left-w/2)+"px";ta.style.top=(cy-sr.top-ta.offsetHeight/2)+"px";
 ta.style.transform=`rotate(${(o.rot||0)*(VW.fx*VW.fy<0?-1:1)}rad)`;
 ta.style.color=o.color;ta.style.textAlign=o.al;ta.style.textTransform=o.up?"uppercase":"none";
 ta.style.textDecoration=[o.u?"underline":"",o.s?"line-through":""].join(" ").trim()||"none";
}
function iniciarEdicao(id){
 if(!camadaOk())return;finalizarEdicao();TX.sel=id;TX.l=li;txSnap();const o=tocar();if(!o)return;
 TX.edit=id;const ta=document.createElement("textarea");ta.id="txEditor";ta.value=o.text;ta.spellcheck=false;
 $("stage").appendChild(ta);TX.ta=ta;
 ta.oninput=()=>{const ob=tocar();if(!ob)return;ob.text=ta.value;posicionarEditor();render();triggerAutoSave();};
 ta.onkeydown=e=>{if(e.key==="Escape"){e.preventDefault();finalizarEdicao();}};
 ta.onblur=()=>setTimeout(()=>{if(TX.ta===ta)finalizarEdicao();},0);
 posicionarEditor();ta.focus();ta.select();render();atualizarBarra();
}
function finalizarEdicao(){
 if(!TX.ta)return;const ta=TX.ta;TX.ta=null;TX.edit=null;ta.onblur=null;ta.remove();
 const o=objAtual();if(o&&!o.text.trim())removerTexto();render();triggerAutoSave();atualizarBarra();
}
function adicionarNoCentro(ov){
 if(!camadaOk()){alert("A camada ativa está oculta ou bloqueada.");return;}
 setTool("text");const o=novoTexto(W/2,H/2,ov);iniciarEdicao(o.id);
}

/* ---------- ponteiro ---------- */
cv.addEventListener("pointerdown",e=>{
 if(tool!=="text"||playing||e.button!==0||!camadaOk())return;
 e.preventDefault();const[p,q]=pt(e),o=TX.edit?null:objAtual();
 if(o){const a=acertouAlca(o,p,q);
  if(a){TX.drag={m:a.m,lado:a.lado,p0:p,q0:q,ini:{...o},ok:0};cv.setPointerCapture(e.pointerId);return;}}
 const lista=resolverTextos(cur,li).list;
 for(let k=lista.length-1;k>=0;k--)if(acertouCorpo(lista[k],p,q)){
  finalizarEdicao();selecionar(lista[k].id);TX.drag={m:"mv",p0:p,q0:q,ini:{...lista[k]},ok:0};cv.setPointerCapture(e.pointerId);return;}
 finalizarEdicao();TX.sel=null;
 const n=novoTexto(p,q);iniciarEdicao(n.id);
});
cv.addEventListener("pointermove",e=>{
 const d=TX.drag;if(!d)return;const[p,q]=pt(e);
 if(!d.ok){if(Math.hypot(p-d.p0,q-d.q0)<2*zoom())return;d.ok=1;txSnap();tocar();}
 const o=tocar();if(!o)return;const i=d.ini;
 if(d.m==="mv"){o.x=i.x+(p-d.p0);o.y=i.y+(q-d.q0);if(e.altKey)TX.guias=[];else encaixarTexto(o);}
 else if(d.m==="rot"){let a=Math.atan2(p-o.x,-(q-o.y))*180/Math.PI;const n=Math.round(a/45)*45;if(e.shiftKey||Math.abs(a-n)<3)a=n;o.rot=a*Math.PI/180;}
 else if(d.m==="sc"){const f=Math.max(.1,Math.hypot(p-i.x,q-i.y)/Math.max(1,Math.hypot(d.p0-i.x,d.q0-i.y)));
  o.size=Math.round(Math.max(6,Math.min(500,i.size*f)));o.w=Math.max(30,i.w*f);}
 else if(d.m==="w"){const[lx]=local(i,p,q),nw=Math.max(40,d.lado>0?lx+i.w/2:i.w/2-lx),dx=d.lado*(nw-i.w)/2;
  o.w=nw;o.x=i.x+dx*Math.cos(i.rot||0);o.y=i.y+dx*Math.sin(i.rot||0);}
 render();triggerAutoSave();atualizarBarra();
});
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{TX.drag=null;if(TX.guias.length){TX.guias=[];render();}}));
cv.addEventListener("dblclick",e=>{
 if(tool!=="text"||!camadaOk())return;const[p,q]=pt(e),lista=resolverTextos(cur,li).list;
 for(let k=lista.length-1;k>=0;k--)if(acertouCorpo(lista[k],p,q)){iniciarEdicao(lista[k].id);return;}
});
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(tool!=="text"||isTextEntry(e)||!TX.sel||e.ctrlKey||e.metaKey)return;
 if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();removerTexto();}
 else if(e.key==="Enter"){e.preventDefault();e.stopImmediatePropagation();iniciarEdicao(TX.sel);}
 else if(e.key==="Escape")deselecionar();
},true);

/* ---------- integração: troca de ferramenta, de quadro, zoom, overlay ---------- */
const _setToolT=setTool;setTool=function(t){if(t!=="text"&&(TX.sel||TX.ta))deselecionar();_setToolT(t);};
const _goT=go;go=function(i){if(TX.sel||TX.ta)deselecionar();_goT(i);};
const _applyViewT=applyView;applyView=function(){_applyViewT();posicionarEditor();};
const _drawT=draw;draw=function(){
 _drawT();
 if(TX.sel&&TX.l!==li){deselecionar();return;}
 if(tool==="text"&&!playing&&TX.guias.length){x.save();x.strokeStyle="#ff2bd6";x.lineWidth=zoom();x.beginPath();
  TX.guias.forEach(([k,v])=>{if(k==="v"){x.moveTo(v,0);x.lineTo(v,H);}else{x.moveTo(0,v);x.lineTo(W,v);}});x.stroke();x.restore();}
 const o=tool==="text"&&!playing?objAtual():null;if(!o)return;
 // Durante a digitação, o textarea é a própria superfície de edição. Não desenhar
 // também a moldura/alças no canvas: isso sobrepunha duas caixas roxas e parecia
 // deslocar/esticar a seleção a cada caractere digitado.
 if(TX.edit===o.id)return;
 const z=zoom(),L=layoutTexto(o),cs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>mundo(o,a*o.w/2,b*L.h/2));
 x.save();x.strokeStyle="#8b3dff";x.lineWidth=1.6*z;x.beginPath();cs.forEach((c,k)=>k?x.lineTo(c[0],c[1]):x.moveTo(c[0],c[1]));x.closePath();x.stroke();
 const a=alcas(o),rot=a[6];
 x.beginPath();x.moveTo(...mundo(o,0,-L.h/2));x.lineTo(...rot.p);x.stroke();x.fillStyle="#fff";
 a.forEach(h=>{x.beginPath();
  if(h.m==="w"){x.save();x.translate(h.p[0],h.p[1]);x.rotate(o.rot||0);x.roundRect(-3.5*z,-9*z,7*z,18*z,3.5*z);x.restore();}
  else x.arc(h.p[0],h.p[1],(h.m==="rot"?7:5.5)*z,0,7);
  x.fill();x.stroke();});

 if(TX.drag&&TX.drag.m==="rot"&&TX.drag.ok){const ang=((Math.round((o.rot||0)*180/Math.PI)%360)+360)%360+"°",ty=Math.max(16*z,rot.p[1]-22*z);
  x.font=`bold ${13*z}px sans-serif`;const w=x.measureText(ang).width+14*z;x.fillStyle="#8b3dff";x.fillRect(rot.p[0]-w/2,ty-10*z,w,20*z);
  x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.fillText(ang,rot.p[0],ty);}
 x.restore();
};

/* ---------- barra flutuante ---------- */
const barra=document.createElement("div");barra.id="txbar";
barra.innerHTML=`<select id="txFont" title="Fonte">${Object.keys(FONTES).map(f=>`<option value="${f}">${f}</option>`).join("")}</select><span class="sep"></span>
<button id="txMenos" title="Diminuir">−</button><input id="txSize" type="number" min="6" max="500" title="Tamanho da fonte"><button id="txMais" title="Aumentar">+</button><span class="sep"></span>
<button id="txCor" class="tx-clr" title="Cor do texto">A</button><span class="sep"></span>
<button id="txB" title="Negrito"><b>B</b></button><button id="txI" title="Itálico"><i>I</i></button><button id="txU" title="Sublinhado"><u>U</u></button><button id="txS" title="Tachado"><s>S</s></button>
<button id="txUp" title="MAIÚSCULAS">aA</button><button id="txAl" title="Alinhamento (esquerda, centro, direita)">↔</button><span class="sep"></span>
<button id="txFlip" title="Espelhar na horizontal">⇋</button><button id="txDup" title="Duplicar (Ctrl+D)">⧉</button><button id="txDel" title="Apagar">🗑️</button>`;
$("stage").appendChild(barra);
barra.addEventListener("pointerdown",e=>e.stopPropagation());
// botões não roubam o foco do editor (selects e campos precisam dele)
barra.querySelectorAll("button").forEach(b=>b.addEventListener("mousedown",e=>e.preventDefault()));
function mudar(fn){const o=objAtual();if(!o)return;txSnap();const ob=tocar();fn(ob);render();triggerAutoSave();atualizarBarra();posicionarEditor();}
function atualizarBarra(){
 const o=tool==="text"?objAtual():null;barra.classList.toggle("show",!!o);if(!o)return;
 $("txFont").value=FONTES[o.font]?o.font:"Arial";if(document.activeElement!==$("txSize"))$("txSize").value=Math.round(o.size);
 $("txCor").style.setProperty("--c",o.color);
 [["txB","b"],["txI","i"],["txU","u"],["txS","s"],["txUp","up"]].forEach(([id,k])=>$(id).classList.toggle("on",!!o[k]));
 $("txAl").textContent=ALINHA_IC[o.al]||"↔";
}
$("txFont").onchange=e=>{TX.font=e.target.value;mudar(o=>{o.font=e.target.value;});};
$("txSize").onchange=e=>mudar(o=>{o.size=Math.max(6,Math.min(500,+e.target.value||o.size));});
$("txMenos").onclick=()=>mudar(o=>{o.size=Math.max(6,Math.round(o.size)-2);});
$("txMais").onclick=()=>mudar(o=>{o.size=Math.min(500,Math.round(o.size)+2);});
[["txB","b"],["txI","i"],["txU","u"],["txS","s"],["txUp","up"]].forEach(([id,k])=>$(id).onclick=()=>mudar(o=>{o[k]=o[k]?0:1;}));
$("txAl").onclick=()=>mudar(o=>{o.al=ALINHA[(ALINHA.indexOf(o.al)+1)%3];});
$("txCor").onclick=()=>{const o=objAtual();if(o)abrirCores(o.color,hex=>mudar(ob=>{ob.color=hex;}));};
$("txDel").onclick=()=>removerTexto();
function duplicarTexto(){
 const o=objAtual();if(!o)return;finalizarEdicao();txSnap();tocar();
 const c={...o,id:"t"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),x:o.x+24,y:o.y+24};F[cur].tx[li].push(c);selecionar(c.id);triggerAutoSave();
}
$("txDup").onclick=()=>duplicarTexto();
$("txFlip").onclick=()=>espelharObjeto(false);

/* ---------- Ctrl+D (duplicar) e Espelhar: valem para texto e para objetos levantados (Mover / Seleção) ---------- */
function duplicarObjeto(teclado){
 if(tool==="text"&&TX.sel){duplicarTexto();setStatus("● Texto duplicado","#7ec699");return;}
 if(MV.f&&!playing){   // grava o objeto onde está e deixa uma cópia solta, deslocada, para você posicionar
  const f=MV.f,g=f.t.getContext("2d");g.save();g.globalCompositeOperation="source-over";drawFloat(g,f);g.restore();
  if(f.grp&&typeof registrarGrupo==="function"){registrarGrupo(f);f.gid=novoGid();}   // o original continua um grupo; a cópia vira outro
  f.x+=24;f.y+=24;MV.guides=[];dirty();setStatus("● Objeto duplicado — arraste a cópia","#7ec699");return;
 }
 if(teclado){$("dupKey").click();return;}
 setStatus("● Selecione um objeto (Mover ou Seleção) para duplicar","#e8a85b");
}
function espelharObjeto(vertical){
 if(tool==="text"&&TX.sel){mudar(o=>{if(vertical)o.fy=o.fy?0:1;else o.fx=o.fx?0:1;o.rot=-(o.rot||0);});return;}
 const f=MV.f;
 if(f&&!playing){   // espelha em relação ao eixo da tela, mantendo posição e escala
  const c=document.createElement("canvas");c.width=f.cv.width;c.height=f.cv.height;const g=c.getContext("2d");
  if(vertical){g.translate(0,c.height);g.scale(1,-1);}else{g.translate(c.width,0);g.scale(-1,1);}
  g.drawImage(f.cv,0,0);f.cv=c;f.r=-f.r;render();return;
 }
 setStatus("● Selecione um objeto (Mover ou Seleção) para espelhar","#e8a85b");
}
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=="d"||isTextEntry(e))return;
 e.preventDefault();e.stopImmediatePropagation();duplicarObjeto(true);
},true);

/* ---------- aba Texto do painel lateral ---------- */
const fontesBox=$("txFonts");
Object.keys(FONTES).forEach(f=>{const b=document.createElement("button");b.textContent=f;b.style.fontFamily=FONTES[f];
 b.onclick=()=>{TX.font=f;fontesBox.querySelectorAll("button").forEach(x2=>x2.classList.toggle("on",x2===b));if(objAtual())mudar(o=>{o.font=f;});};fontesBox.appendChild(b);});
fontesBox.firstChild.classList.add("on");
$("txAddBox").onclick=()=>adicionarNoCentro({});
document.querySelectorAll(".tx-style").forEach(b=>b.onclick=()=>{
 const s=+b.dataset.ts;adicionarNoCentro({size:s,b:s>=40?1:0,text:s>=64?"Título":s>=40?"Subtítulo":"Corpo de texto"});
});
