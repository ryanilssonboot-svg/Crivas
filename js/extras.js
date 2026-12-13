"use strict";
/* =====================================================================
   extras.js — Recursos novos do Crivas (carregado depois do app.js)
   · Apagar camadas (exceto as 2 principais)   · Arrastar o quadro (botão do meio / espaço / mão)
   · Krita: modos de mistura, seleção retangular + transformar, presets de pincel, pressão da caneta
   · Canva: ferramenta de texto, importar imagem, guias de alinhamento
   · Pivot: interpolação automática entre poses do boneco
   ===================================================================== */

const EX={guides:false,pressure:true,selRect:null,tweenEase:true};
const mkBtn=(html,title,fn,cls="kr-btn",id)=>{const b=document.createElement("button");b.className=cls;b.innerHTML=html;b.title=title;if(id)b.id=id;b.onclick=fn;return b;};
const markDirty=()=>{Memoria.marcarTodos();F.forEach(f=>{f.dirty=1;f.t={};});render();triggerAutoSave();};

/* ---------- 1 · APAGAR CAMADAS (as duas primeiras são protegidas) ---------- */
async function deleteLayer(i){
 if(i<2||i>=LM.length){alert("As duas camadas principais não podem ser apagadas.");return;}
 if(!await Aviso.confirmar(`Apagar a camada "${LM[i].n}" e todos os seus quadros?`,{titulo:"Apagar camada",ok:"Apagar camada",perigo:true,detalhe:"Esta ação não pode ser desfeita: o histórico de desfazer é reiniciado."}))return;
 if(typeof commit==="function")commit();
 LM.splice(i,1);
 const shift=o=>{const n={};Object.keys(o).forEach(k=>{k=+k;if(k<i)n[k]=o[k];else if(k>i)n[k-1]=o[k];});return n;};
 if(typeof Trilhas!=="undefined")Trilhas.apagarCamada(i);
 F.forEach(f=>{const c=f.L[i];if(c)c.width=c.height=0;["L","Z","K","M","H","A"].forEach(k=>f[k].splice(i,1));f.keys.splice(i,1);f.fl=null;if(f.pose)f.pose=shift(f.pose);if(f.tx)f.tx=shift(f.tx);if(f.vx)f.vx=shift(f.vx);if(f.grp)f.grp=shift(f.grp);});
 const nr=shift(RG);Object.keys(RG).forEach(k=>delete RG[k]);Object.assign(RG,nr);
 if(li===i)li=Math.max(1,i-1);else if(li>i)li--;
 undo=[];redo=[];lays();updateTimeline();rigUI();markDirty();
}
const BLENDS=[["source-over","Normal"],["multiply","Multiplicar"],["screen","Tela"],["overlay","Sobrepor"],["darken","Escurecer"],["lighten","Clarear"],["color","Cor"]];
const trashBtn=i=>{const s=document.createElement("span");s.className="kr-icon-btn";s.title="Apagar camada";s.textContent="🗑️";s.style.cursor="pointer";
 s.onclick=e=>{e.stopPropagation();deleteLayer(i);};return s;};
const _lays=lays;lays=function(){
 _lays();
 [...$("lys").children].forEach((d,k)=>{
  const i=LM.length-1-k,m=LM[i];
  const nome=d.querySelector("strong");nome.classList.add("lname");nome.title=i>=2?"Clique duas vezes para renomear":"Camada fixa";
  if(i>=2)d.querySelector(".ly-top").appendChild(trashBtn(i));
  if(i>=1){
   const sel=document.createElement("select");sel.title="Modo de mistura";sel.style.cssText="font-size:10px;max-width:84px";
   sel.innerHTML=BLENDS.map(([v,n])=>`<option value="${v}"${(m.bm||"source-over")===v?" selected":""}>${n}</option>`).join("");
   sel.onclick=e=>e.stopPropagation();sel.onchange=()=>{m.bm=sel.value;markDirty();};
   d.querySelector(".ly-bot").appendChild(sel);
   const bot=d.querySelector(".ly-bot");
   const tg=(txt,tit,on,fn)=>{const b=document.createElement("span");b.textContent=txt;b.title=tit;b.style.cssText="cursor:pointer;font-size:11px;padding:0 4px;border-radius:4px;border:1px solid #555;"+(on?"background:#6a4dff;color:#fff;border-color:#6a4dff":"opacity:.6");b.onclick=e=>{e.stopPropagation();fn();};return b;};
   bot.appendChild(tg("α",m.la?"Bloqueio de transparência ligado: só pinta onde já há pixels (clique para desligar)":"Bloquear transparência (só pinta onde já há pixels)",!!m.la,()=>{m.la=m.la?0:1;lays();markDirty();}));
   if(CamadasCorte.podeCortar(i))bot.appendChild(tg("⤵",m.clip?"Máscara de corte ligada: aparece só onde a camada abaixo tem pixels (clique para desligar)":"Máscara de corte: mostrar só onde a camada abaixo tem pixels",!!m.clip,()=>{m.clip=m.clip?0:1;lays();markDirty();}));
  }
 });
};
const _upd=updateTimeline;updateTimeline=function(){
 _upd();
 [...$("kr-tl-layer-names").children].forEach((l,k)=>{const i=LM.length-1-k,nome=l.children[1];nome.classList.add("lname");nome.title=i>=2?"Clique duas vezes para renomear":"Camada fixa";if(i>=2)l.querySelector(".kr-icons").appendChild(trashBtn(i));});
};

/* ---------- 2 · ARRASTAR O QUADRO (botão do meio, como no Krita; Espaço e Mão já existiam) ---------- */
let midPan=null;
stageEl.addEventListener("mousedown",e=>{if(e.button===1)e.preventDefault();});
stageEl.addEventListener("pointerdown",e=>{
 if(e.button!==1||e.target.closest("#rig-bar"))return;
 e.preventDefault();e.stopPropagation();midPan={x:e.clientX-VW.px,y:e.clientY-VW.py};
 stageEl.setPointerCapture(e.pointerId);stageEl.classList.add("panning");
},true);
stageEl.addEventListener("pointermove",e=>{if(midPan){VW.px=e.clientX-midPan.x;VW.py=e.clientY-midPan.y;applyView();}});
["pointerup","pointercancel"].forEach(n=>stageEl.addEventListener(n,()=>{if(midPan){midPan=null;stageEl.classList.remove("panning");}}));
// Shift + roda = move para os lados; Alt + roda = move para cima/baixo (o zoom segue na roda normal)
stageEl.addEventListener("wheel",e=>{
 if(!e.shiftKey&&!e.altKey)return;e.preventDefault();e.stopImmediatePropagation();
 const d=-(e.deltaY||e.deltaX)*.8;if(e.shiftKey)VW.px+=d;else VW.py+=d;applyView();
},{capture:true,passive:false});

/* ---------- 3 · PRESETS DE PINCEL E PRESSÃO DA CANETA ---------- */
const PRESETS=[["Padrão",null],["Caneta fina",{size:3,opacity:100,stab:55}],["Nanquim",{size:8,opacity:100,stab:70}],["Marcador",{size:16,opacity:80,stab:30}],["Aquarela",{size:28,opacity:35,stab:40}],["Rascunho",{size:4,opacity:55,stab:10}],
 // 1.1 — pontas por carimbo (pinceis.js)
 ["Aerógrafo",{size:34,opacity:100,stab:30,ponta:"macia"}],["Pincel redondo",{size:12,opacity:100,stab:45,ponta:"redonda"}],["Caligrafia",{size:14,opacity:100,stab:50,ponta:"chata"}],["Giz",{size:20,opacity:100,stab:10,ponta:"giz"}],["Carvão",{size:26,opacity:90,stab:15,ponta:"giz",extra:{grao:80,fluxo:70,espalha:25}}]];
function aplicarPreset(p){
 if(!p){if(typeof Pinceis!=="undefined")Pinceis.definir(null);return;}
 if(typeof Pinceis!=="undefined")Pinceis.definir(p.ponta||null,p.extra);
 [["size",p.size],["opacity",p.opacity],["stab",p.stab]].forEach(([id,v])=>{$(id).value=v;$(id).dispatchEvent(new Event("input"));});
}
cv.addEventListener("pointerdown",e=>{window.PF=(EX.pressure&&e.pointerType==="pen")?Math.max(.2,e.pressure*1.8):1;},true);
cv.addEventListener("pointermove",e=>{if(e.pointerType==="pen"&&EX.pressure&&dr)window.PF=Math.max(.2,e.pressure*1.8);},true);
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{window.PF=1;},true));

/* ---------- 4 · SELEÇÃO RETANGULAR (vira objeto flutuante: mover, girar, escalar) ---------- */
function liftRect(r){
 const x0=Math.max(0,Math.floor(Math.min(r.x0,r.x1))),y0=Math.max(0,Math.floor(Math.min(r.y0,r.y1)));
 const x1=Math.min(W,Math.ceil(Math.max(r.x0,r.x1))),y1=Math.min(H,Math.ceil(Math.max(r.y0,r.y1))),w=x1-x0,h=y1-y0;
 if(w<3||h<3)return;
 ensureKey();const c=lc(),id=c.getImageData(x0,y0,w,h);let any=false;
 for(let i=3;i<id.data.length;i+=4)if(id.data[i]>8){any=true;break;}
 if(!any)return;
 snap();const fc=document.createElement("canvas");fc.width=w;fc.height=h;fc.getContext("2d").putImageData(id,0,0);
 c.clearRect(x0,y0,w,h);
 MV.f={cv:fc,x:x0+w/2,y:y0+h/2,ox:x0+w/2,oy:y0+h/2,w,h,s:1,r:0,t:activeCanvas()};MV.others=[];MV.guides=[];
 dirty();setTool("move");
}
cv.addEventListener("pointerdown",e=>{
 if(tool!=="select"||playing||e.button!==0||!LM[li].v||LM[li].lock)return;
 e.preventDefault();const[p,q]=pt(e);EX.selRect={x0:p,y0:q,x1:p,y1:q};cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove",e=>{if(!EX.selRect)return;[EX.selRect.x1,EX.selRect.y1]=pt(e);render();});
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{if(!EX.selRect)return;const r=EX.selRect;EX.selRect=null;render();liftRect(r);}));

/* ---------- 5 · IMPORTAR IMAGEM (Canva) — o texto está em texto.js ---------- */
const imgInput=document.createElement("input");imgInput.type="file";imgInput.accept="image/*";imgInput.hidden=true;document.body.appendChild(imgInput);
imgInput.onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 if(!/^image\/(png|jpeg|webp|gif|bmp)$/.test(f.type)){alert("Formato de imagem não aceito. Use PNG, JPG, WEBP ou GIF.");return;}
 if(f.size>LIM.imagemMB*1e6){alert(`Imagem grande demais (máximo ${LIM.imagemMB} MB).`);return;}
 if(!LM[li].v||LM[li].lock){alert("A camada ativa está oculta ou bloqueada.");return;}
 const url=URL.createObjectURL(f);
 try{
  const img=await ld(url),k=Math.min(1,W*.8/img.width,H*.8/img.height);
  ensureKey();place({img,w:img.width*k,h:img.height*k},W/2,H/2);setTool("move");
 }catch(err){alert(err.message);}
 finally{URL.revokeObjectURL(url);}
};

/* ---------- 6 · INTERPOLAR POSES DO BONECO (Pivot Animator) ---------- */
async function interpolarPoses(){
 const r=RG[li];
 if(!r||!r.parts){alert("Selecione uma camada que tenha um boneco articulado.");return;}
 const idx=[];F.forEach((f,i)=>{if(f.pose&&f.pose[li])idx.push(i);});
 if(idx.length<2){alert("Crie pelo menos 2 poses em quadros diferentes para interpolar.");return;}
 const c0=cur,ease=u=>EX.tweenEase?u*u*(3-2*u):u;let n=0;
 for(let k=0;k<idx.length-1;k++){
  const a=idx[k],b=idx[k+1],A=F[a].pose[li],B=F[b].pose[li];
  for(let f=a+1;f<b;f++){
   const u=ease((f-a)/(b-a));
   const ang=A.a.map((v,j)=>{const d=Math.atan2(Math.sin(B.a[j]-v),Math.cos(B.a[j]-v));return v+d*u;});
   F[f].pose=F[f].pose||{};F[f].pose[li]={a:ang,t:[A.t[0]+(B.t[0]-A.t[0])*u,A.t[1]+(B.t[1]-A.t[1])*u]};
   const cel=Memoria.nova(F[f],li);Memoria.emUso.add(cel);cur=f;bake(r);n++;
   if(n%10===0){await Memoria.limpar();Memoria.emUso.clear();}
  }
 }
 Memoria.emUso.clear();cur=c0;updateTimeline();markDirty();Memoria.agendarLimpeza();setStatus(n?`● ${n} quadros interpolados`:"● Nada a interpolar (poses já são vizinhas)","#7ec699");
}

/* ---------- 7 · GUIAS + DESENHO DOS OVERLAYS ---------- */
const _draw3=draw;draw=function(){
 _draw3();
 if(playing)return;
 const z=zoom();
 if(EX.guides){x.save();x.strokeStyle="rgba(255,43,214,.55)";x.lineWidth=z;x.setLineDash([6*z,5*z]);x.beginPath();
  [1/3,.5,2/3].forEach(f=>{x.moveTo(W*f,0);x.lineTo(W*f,H);x.moveTo(0,H*f);x.lineTo(W,H*f);});x.stroke();x.restore();}
 const r=EX.selRect;
 if(r){x.save();x.strokeStyle="#8b3dff";x.lineWidth=1.5*z;x.setLineDash([6*z,4*z]);x.strokeRect(r.x0,r.y0,r.x1-r.x0,r.y1-r.y0);x.restore();}
};

/* ---------- 8 · INTERFACE ---------- */
(function ui(){
 const toolsRow=$("objectToolsGroup");
 [["select","⬚","Seleção retangular (M) — recorta uma área para mover, girar e escalar"],["text","T","Texto (T)"]].forEach(([t,ic,ti])=>{
  const b=mkBtn(ic,ti,()=>setTool(t),"kr-tool-btn");b.dataset.t=t;toolsRow.appendChild(b);
 });
 const grp=document.createElement("div");grp.className="kr-group";
 grp.append(
  mkBtn("🖼️ Importar","Importar imagem para a camada ativa",()=>imgInput.click()),
  mkBtn("▦ Guias","Guias de terços e centro (não saem na exportação)",function(){EX.guides=!EX.guides;this.classList.toggle("on",EX.guides);render();},"kr-btn")
 );
 toolsRow.parentNode.insertBefore(grp,toolsRow.nextSibling);
 // presets de pincel + pressão
 const sz=$("size").closest(".tb-group")||$("row-config"),box=document.createElement("span");
 box.className="kr-opt";box.innerHTML=`<span>Pincel</span><select id="brushPreset" title="Presets de pincel">${PRESETS.map(([n],i)=>`<option value="${i}">${n}</option>`).join("")}</select>
  <label title="Espessura segue a pressão da caneta"><input type="checkbox" id="pressToggle" checked> Pressão</label>`;
 sz.appendChild(box);
 $("brushPreset").onchange=e=>aplicarPreset(PRESETS[+e.target.value][1]);
 $("pressToggle").onchange=e=>{EX.pressure=e.target.checked;};
 // interpolar na linha do tempo
 const tw=mkBtn("🔀 Interpolar","Gera os quadros entre as poses do boneco da camada ativa",interpolarPoses,"kr-btn","tweenBtn");
 const ease=document.createElement("label");ease.className="kr-btn";ease.title="Movimento suave (começa e termina devagar)";
 ease.innerHTML=`<input type="checkbox" id="tweenEase" checked> suave`;ease.querySelector("input").onchange=e=>{EX.tweenEase=e.target.checked;};
 $("delKey").after(tw,ease);
 // atalhos
 addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
  if(isTextEntry(e)||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key.toLowerCase();if(k==="m")setTool("select");else if(k==="t")setTool("text");
 });
 lays();updateTimeline();
})();

/* ---------- 9 · RENOMEAR CAMADAS (as 2 primeiras são fixas) ---------- */
function renomearCamada(i,el){
 if(i<2||i>=LM.length)return;
 const inp=document.createElement("input");inp.type="text";inp.value=LM[i].n;inp.maxLength=40;inp.className="lname-edit";
 el.replaceChildren(inp);inp.focus();inp.select();let feito=false;
 const fim=ok=>{if(feito)return;feito=true;const v=inp.value.trim().slice(0,40);if(ok&&v)LM[i].n=v;lays();updateTimeline();triggerAutoSave();};
 inp.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter")fim(true);else if(e.key==="Escape")fim(false);};
 inp.onblur=()=>fim(true);
 ["click","dblclick","mousedown","pointerdown"].forEach(ev=>inp.addEventListener(ev,e=>e.stopPropagation()));
}
// o 2º clique é detectado na fase de captura, antes de os cliques reconstruírem a lista
let cliqueNome={t:0,i:-1};
function duploCliqueNome(box,seletor){
 box.addEventListener("click",e=>{
  const n=e.target.closest(".lname");if(!n)return;
  const i=LM.length-1-[...box.children].indexOf(n.closest(seletor)),agora=Date.now();
  if(i===cliqueNome.i&&agora-cliqueNome.t<450){cliqueNome={t:0,i:-1};e.stopPropagation();renomearCamada(i,n);return;}
  cliqueNome={t:agora,i};
 },true);
}
duploCliqueNome($("lys"),".ly-item");duploCliqueNome($("kr-tl-layer-names"),".kr-track-label");

/* ---------- 10 · APAGAR E MOVER QUADROS (com desfazer) ---------- */
function capQuadro(f,l){
 const fr=F[f];let img=null,blob=null;if(fr.keys[l]){if(fr.L[l]){img=mk();img.getContext("2d").drawImage(fr.L[l],0,0);}else if(fr.Z[l])blob=fr.Z[l];}
 return{key:!!fr.keys[l],img,blob,pose:fr.pose&&fr.pose[l]?JSON.stringify(fr.pose[l]):null,tx:fr.tx&&fr.tx[l]?JSON.stringify(fr.tx[l]):null};
}
function aplicarQuadro(f,l,st){
 const fr=F[f];fr.keys[l]=st.key;
 if(st.key&&st.blob&&!st.img){const c=fr.L[l];if(c)c.width=c.height=0;fr.L[l]=null;fr.Z[l]=st.blob;fr.K[l]=null;fr.M[l]=false;fr.H[l]=0;Memoria.pedir(f,l);}
 else if(!st.key&&f>0){Memoria.descartar(fr,l);fr.keys[l]=false;}
 else{const c=Memoria.nova(fr,l),g=c.getContext("2d");g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);if(st.img)g.drawImage(st.img,0,0);fr.keys[l]=st.key;}
 fr.pose=fr.pose||{};if(st.pose)fr.pose[l]=JSON.parse(st.pose);else delete fr.pose[l];
 fr.tx=fr.tx||{};if(st.tx)fr.tx[l]=JSON.parse(st.tx);else delete fr.tx[l];
}
const guardarQuadros=(l,frames)=>{undo.push({fr:1,l,items:frames.map(f=>({f,st:capQuadro(f,l)}))});if(undo.length>35)undo.shift();redo=[];};
function refrescarQuadros(){F.forEach(fr=>{fr.dirty=1;fr.t={};});updateTimeline();lays();render();triggerAutoSave();}
function apagarQuadro(){
 const f=cur,l=li;
 if(f!==0&&!F[f].keys[l]){setStatus("● Este quadro não é um quadro-chave nesta camada","#e8a85b");return;}
 guardarQuadros(l,[f]);aplicarQuadro(f,l,{key:f===0,img:null,pose:null,tx:null});refrescarQuadros();
}
function moverQuadro(l,a,b){
 if(a===b)return;guardarQuadros(l,[a,b]);
 const sa=capQuadro(a,l),sb=capQuadro(b,l);aplicarQuadro(a,l,sb);aplicarQuadro(b,l,sa);
 if(a===0)F[0].keys[l]=true;   // o quadro 0 sempre continua sendo chave
 li=l;refrescarQuadros();go(b);
}
function trocarQuadros(u){const itens=u.items.map(it=>({f:it.f,st:capQuadro(it.f,u.l)}));u.items.forEach(it=>aplicarQuadro(it.f,u.l,it.st));refrescarQuadros();return{fr:1,l:u.l,items:itens};}
const _undoQ=doUndo;doUndo=function(){const u=undo[undo.length-1];if(u&&u.fr){undo.pop();redo.push(trocarQuadros(u));return;}_undoQ();};
const _redoQ=doRedo;doRedo=function(){const r=redo[redo.length-1];if(r&&r.fr){redo.pop();undo.push(trocarQuadros(r));return;}_redoQ();};
$("delKey").onclick=()=>apagarQuadro();
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(e.key!=="Delete"&&e.key!=="Backspace")return;
 if(e.defaultPrevented||isTextEntry(e)||e.ctrlKey||e.metaKey||e.altKey||playing)return;
 if(document.body.classList.contains("home-active")||document.querySelector(".kr-modal-overlay.open"))return;
 if(MV.f||(tool==="text"&&TX.sel)||(tool==="bone"&&e.key==="Backspace"))return;
 e.preventDefault();apagarQuadro();
});
// arrastar um quadro-chave para o lado: troca de posição com o quadro de destino (como no Krita)
(function arrastarQuadros(){
 const tracks=$("kr-tracks");let d=null,moveu=false;
 tracks.addEventListener("pointerdown",e=>{
  if(e.button!==0)return;const cell=e.target.closest(".kr-cell.keyframe");if(!cell)return;
  const row=cell.parentNode;d={row,cell,l:LM.length-1-[...tracks.children].indexOf(row),a:[...row.children].indexOf(cell),x:e.clientX,ativo:false,alvo:-1};d.alvo=d.a;
 });
 addEventListener("pointermove",e=>{
  if(!d)return;
  if(!d.ativo){if(Math.abs(e.clientX-d.x)<6)return;d.ativo=true;d.cell.classList.add("drag-src");document.body.style.cursor="grabbing";}
  const r=d.row.getBoundingClientRect(),el=document.elementFromPoint(e.clientX,r.top+r.height/2),c=el&&el.closest(".kr-cell");
  tracks.querySelectorAll(".drag-tgt").forEach(n=>n.classList.remove("drag-tgt"));
  if(c&&c.parentNode===d.row){d.alvo=[...d.row.children].indexOf(c);if(d.alvo!==d.a)c.classList.add("drag-tgt");}
 });
 addEventListener("pointerup",()=>{
  if(!d)return;const s=d;d=null;document.body.style.cursor="";
  tracks.querySelectorAll(".drag-tgt,.drag-src").forEach(n=>n.classList.remove("drag-tgt","drag-src"));
  if(s.ativo){moveu=true;setTimeout(()=>{moveu=false;},0);if(s.alvo!==s.a)moverQuadro(s.l,s.a,s.alvo);}
 });
 tracks.addEventListener("click",e=>{if(moveu){e.stopPropagation();e.preventDefault();}},true);
})();

/* ---------- 11 · BOTÕES: DUPLICAR / ESPELHAR OBJETO (funções em texto.js) ---------- */
(function(){
 const g=document.createElement("div");g.className="kr-group";
 g.append(
  mkBtn("⧉ Duplicar","Duplicar o objeto selecionado (Ctrl+D)",()=>duplicarObjeto(false)),
  mkBtn("⇋ Espelhar","Espelhar na horizontal o objeto selecionado (ex.: olho direito → esquerdo)",()=>espelharObjeto(false)),
  mkBtn("⇅","Espelhar na vertical o objeto selecionado",()=>espelharObjeto(true))
 );
 const alvo=$("objectToolsGroup").nextSibling;$("objectToolsGroup").parentNode.insertBefore(g,alvo.nextSibling);
})();
