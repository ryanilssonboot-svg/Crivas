"use strict";
/* =====================================================================
   grupos.js — Seleção múltipla e "Unir" (estilo Canva) na ferramenta Mover
   · Ctrl/Shift + clique em outro objeto soma à seleção (eles se movem juntos).
   · O botão que aparece embaixo da seleção une os objetos num grupo permanente:
     depois, clicar em qualquer parte do grupo seleciona tudo. "Separar" desfaz.
   · Delete/Backspace com um objeto selecionado apaga só o objeto (não o quadro).
   ===================================================================== */

/* ---------- registro de grupos: F[quadro].grp[camada] = [{id, mask}] (máscara = silhueta do grupo) ---------- */
const novoGid=()=>"g"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
function gruposDe(fi,l){for(let i=Math.min(fi,F.length-1);i>=0;i--)if(F[i].grp&&F[i].grp[l])return{i,list:F[i].grp[l]};return{i:-1,list:[]};}
const clonarMask=c=>{const n=mk();n.getContext("2d").drawImage(c,0,0);return n;};
function gruposEditaveis(fi,l){
 const fr=F[fi];fr.grp=fr.grp||{};
 if(!fr.grp[l])fr.grp[l]=gruposDe(fi,l).list.map(g=>({id:g.id,mask:clonarMask(g.mask)}));
 return fr.grp[l];
}
function quitarGrupo(id){if(!id)return;F.forEach(fr=>{if(!fr.grp)return;Object.keys(fr.grp).forEach(l=>{fr.grp[l]=fr.grp[l].filter(g=>g.id!==id);});});}
function ondeEsta(canvas){for(let fi=0;fi<F.length;fi++)for(let l=0;l<F[fi].L.length;l++)if(F[fi].L[l]===canvas)return[fi,l];return null;}

// grava (ou atualiza) a silhueta do grupo na posição final do objeto
function registrarGrupo(f){
 if(!f||!f.grp||!f.gid)return;const pos=ondeEsta(f.t);if(!pos)return;
 const m=mk(),g=m.getContext("2d"),t=mk();drawFloat(t.getContext("2d"),f);
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)g.drawImage(t,dx,dy);   // engrossa 1px para não deixar bordas soltas
 const lista=gruposEditaveis(pos[0],pos[1]),i=lista.findIndex(a=>a.id===f.gid);
 if(i>=0)lista[i].mask=m;else lista.push({id:f.gid,mask:m});
}
const _commitG=commit;commit=function(){const f=MV.f;_commitG();if(f&&f.grp)registrarGrupo(f);};

// procura um grupo sob o clique e levanta todos os pixels dele como um único objeto
function extrairGrupo(p,q){
 ensureKey();const lista=gruposDe(cur,li).list;if(!lista.length)return null;
 const px=Math.floor(p),py=Math.floor(q),R=12,x0=Math.max(0,px-R),y0=Math.max(0,py-R),w=Math.min(W,px+R+1)-x0,h=Math.min(H,py+R+1)-y0;
 if(w<=0||h<=0)return null;
 const gr=lista.find(g=>{const d=g.mask.getContext("2d").getImageData(x0,y0,w,h).data;for(let i=3;i<d.length;i+=4)if(d[i]>8)return true;return false;});
 if(!gr)return null;
 const c=lc(),id=c.getImageData(0,0,W,H),d=id.data,md=gr.mask.getContext("2d").getImageData(0,0,W,H).data;
 let bx0=W,by0=H,bx1=-1,by1=-1;
 for(let y=0;y<H;y++)for(let x2=0;x2<W;x2++){const o=(y*W+x2)*4;if(md[o+3]>8&&d[o+3]>0){if(x2<bx0)bx0=x2;if(x2>bx1)bx1=x2;if(y<by0)by0=y;if(y>by1)by1=y;}}
 if(bx1<0){quitarGrupo(gr.id);return null;}   // grupo antigo, sem pixels: esquece
 const bw=bx1-bx0+1,bh=by1-by0+1,out=new ImageData(bw,bh);snap();
 for(let y=by0;y<=by1;y++)for(let x2=bx0;x2<=bx1;x2++){const o=(y*W+x2)*4;
  if(md[o+3]>8&&d[o+3]>0){const k=((y-by0)*bw+(x2-bx0))*4;out.data[k]=d[o];out.data[k+1]=d[o+1];out.data[k+2]=d[o+2];out.data[k+3]=d[o+3];d[o+3]=0;}}
 c.putImageData(id,0,0);
 const fc=document.createElement("canvas");fc.width=bw;fc.height=bh;fc.getContext("2d").putImageData(out,0,0);
 MV.others=[];
 return{cv:fc,x:bx0+bw/2,y:by0+bh/2,ox:bx0+bw/2,oy:by0+bh/2,w:bw,h:bh,s:1,r:0,t:activeCanvas(),grp:true,gid:gr.id};
}
const _liftG=lift;lift=function(p,q){const g=extrairGrupo(p,q);if(g){MV.f=g;dirty();return;}_liftG(p,q);};

/* ---------- Ctrl/Shift + clique: soma outro objeto à seleção ---------- */
function somarSelecao(p,q){
 const f=MV.f;ensureKey();
 const g2=extrairGrupo(p,q)||scanObjects(p,q);if(!g2)return false;
 const a=corners(f),b=corners(g2),xs=[...a,...b].map(c=>c[0]),ys=[...a,...b].map(c=>c[1]);
 const ux=Math.floor(Math.min(...xs)),uy=Math.floor(Math.min(...ys)),uw=Math.ceil(Math.max(...xs))-ux,uh=Math.ceil(Math.max(...ys))-uy;
 const uc=document.createElement("canvas");uc.width=Math.max(1,uw);uc.height=Math.max(1,uh);const g=uc.getContext("2d");
 [f,g2].forEach(o=>drawFloat(g,{...o,x:o.x-ux,y:o.y-uy}));
 quitarGrupo(f.gid);quitarGrupo(g2.gid);
 MV.f={cv:uc,x:ux+uw/2,y:uy+uh/2,ox:ux+uw/2,oy:uy+uh/2,w:uc.width,h:uc.height,s:1,r:0,t:f.t,multi:true,grp:false,gid:null};
 dirty();return true;
}
cv.addEventListener("pointerdown",e=>{
 if(tool!=="move"||playing||e.button!==0||!MV.f||!(e.ctrlKey||e.shiftKey||e.metaKey)||!LM[li].v||LM[li].lock)return;
 const[p,q]=pt(e),f=MV.f,hr=11*zoom(),rh=rotH(f);
 if(Math.hypot(p-rh[0],q-rh[1])<hr||corners(f).some(c=>Math.hypot(p-c[0],q-c[1])<hr)||inside(f,p,q))return;   // alças e corpo: Mover normal
 e.preventDefault();e.stopImmediatePropagation();
 if(somarSelecao(p,q)){mvDrag={m:"mv",ox:p-MV.f.x,oy:q-MV.f.y};cv.setPointerCapture(e.pointerId);}
 render();
},true);

/* ---------- botão flutuante "Unir / Separar" embaixo da seleção ---------- */
const grpBtn=document.createElement("button");grpBtn.id="grpBtn";grpBtn.type="button";$("stage").appendChild(grpBtn);
grpBtn.addEventListener("pointerdown",e=>e.stopPropagation());
grpBtn.onclick=()=>{
 const f=MV.f;if(!f)return;
 if(f.grp){quitarGrupo(f.gid);f.grp=false;f.gid=null;f.multi=false;setStatus("● Objetos separados","#7ec699");}
 else if(f.multi){f.grp=true;f.multi=false;f.gid=novoGid();registrarGrupo(f);setStatus("● Objetos unidos — agora se movem juntos","#7ec699");}
 render();
};
function posicionarBotaoGrupo(){
 const f=MV.f,mostrar=tool==="move"&&!playing&&f&&(f.multi||f.grp);
 grpBtn.classList.toggle("show",!!mostrar);if(!mostrar)return;
 grpBtn.textContent=f.grp?"🔓 Separar":"🔗 Unir";
 const r=cv.getBoundingClientRect(),sr=$("stage").getBoundingClientRect(),k=r.width/W;
 const pts=corners(f).map(([a,b])=>[VW.fx<0?r.left+(W-a)*k:r.left+a*k,VW.fy<0?r.top+(H-b)*k:r.top+b*k]);
 const cx=(Math.min(...pts.map(c=>c[0]))+Math.max(...pts.map(c=>c[0])))/2,by=Math.max(...pts.map(c=>c[1]));
 grpBtn.style.left=Math.max(60,Math.min(sr.width-60,cx-sr.left))+"px";
 grpBtn.style.top=Math.min(sr.height-44,by-sr.top+16)+"px";
}
const _drawGr=draw;draw=function(){_drawGr();posicionarBotaoGrupo();};
const _applyGr=applyView;applyView=function(){_applyGr();posicionarBotaoGrupo();};

/* ---------- Delete / Backspace com objeto selecionado: apaga só o objeto ---------- */
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if((e.key!=="Delete"&&e.key!=="Backspace")||isTextEntry(e)||e.ctrlKey||e.metaKey||e.altKey||playing||!MV.f)return;
 if(document.querySelector(".kr-modal-overlay.open"))return;
 e.preventDefault();e.stopImmediatePropagation();   // impede que o atalho de apagar quadro também dispare
 MV.f=null;MV.guides=[];mvDrag=null;dirty();render();setStatus("● Objeto apagado","#7ec699");   // o registro do grupo fica: se desfazer, o grupo volta
},true);

/* ---------- salvar / abrir ---------- */
// (a gravação das máscaras está em projeto.js)
async function lerGrp(o,resolver){const r={};for(const l of Object.keys(o||{})){r[l]=[];for(const g of o[l]){const b=await Projeto.blobDe(g.m,resolver),c=b?await Memoria.daBlob(b):null;r[l].push({id:g.id,mask:c||mk()});}}return r;}
