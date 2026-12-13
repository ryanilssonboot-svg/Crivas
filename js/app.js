"use strict";
/* =====================================================================
   app.js — Estúdio de Animação (Crivas v5 + Animador)
   Estado global, desenho, zoom/mão, formas, cebola, linha do tempo,
   bonecos articulados, persistência JSON e exportação.
   Seções (nesta ordem): 1 Estado · 2 Persistência/Biblioteca · 3 Desenho ·
   4 Mover/Ossos · 5 Linha do tempo · 6 Exportação · 7 Estúdio (UI nova)
   ===================================================================== */


/* ═══════════ 1 · ESTADO ═══════════ */
/* =====================================================================
   main.js — Estado global compartilhado, atalhos, controles e inicialização.
   Deve ser o PRIMEIRO script carregado (os outros dependem deste estado).
   ===================================================================== */

/* ---------- ESTADO GLOBAL ---------- */
let W=800,H=600;                       // tamanho da tela do projeto (px). Muda só via definirTela() — veja tela.js
const $=id=>document.getElementById(id);
const TOQUE=typeof matchMedia==="function"&&matchMedia("(pointer:coarse)").matches;
const mk=()=>{const c=document.createElement("canvas");c.width=W;c.height=H;return c};

const LM=[
 {n:"Plano de fundo",v:1,o:1,lock:0},
 {n:"Camada de pintura",v:1,o:1,lock:0}
];

// Só quadros-chave têm canvas (L). Fora da janela de edição o desenho vira PNG (Z) — veja memoria.js.
const newFrame=(isKey0=false,isKey1=true)=>{
 const keys=LM.map((_,i)=>i===0?isKey0:i===1?isKey1:false);
 const f={L:[],Z:[],K:[],M:[],H:[],A:[],keys,dirty:1,fl:null,t:{}};
 keys.forEach((k,l)=>{if(k){f.L[l]=mk();f.M[l]=true;}});
 return f;
};

const S={size:6,color:"#222222",stab:40,opacity:100,ob:2,oa:1,fps:12,scale:100,onion:true,hair:"none",hairColor:"#1b1b1b",
  obOp:20,oaOp:10,onionAll:false,stabModo:"lerp"};   // cebola: opacidade antes/depois (%) e escopo; estabilizador: modo
let F=Array.from({length:24},(_,idx)=>newFrame(idx===0,idx===0));
let cur=0,li=1,tool="brush",playing=0,sel=null,undo=[],redo=[],lib=[];
let hasUnsavedChanges=false;
let currentWorkspace="animation", currentProjectName="Projeto sem título";
const ld=u=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error("Não foi possível carregar uma imagem do projeto."));i.src=u});

F[0].L[0].getContext("2d").fillStyle="#ffffff";
F[0].L[0].getContext("2d").fillRect(0,0,W,H);


/* ---------- ATALHOS E CONTROLES ---------- */
function setTool(t){tool=t;document.querySelectorAll("[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t==t));}
document.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>setTool(b.dataset.t));

let spacePanActive=false, toolBeforeSpace="brush";
const isTextEntry=e=>{
 const el=e.target;
 return !!(el && ((el.tagName==="INPUT"&&!/^(range|checkbox|radio|button|color|submit)$/.test(el.type))||el.tagName==="TEXTAREA"||el.tagName==="SELECT"||el.isContentEditable));   // slider/checkbox focados NÃO bloqueiam os atalhos
};
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(isTextEntry(e))return;
 const k=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();if(e.shiftKey)doRedo();else doUndo();return;}
 if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();doRedo();return;}
 if(e.code==="Space"){
  e.preventDefault();
  if(!spacePanActive&&!e.repeat){spacePanActive=true;toolBeforeSpace=tool;setTool("hand");}
  return;
 }
 if(e.key==="Enter"){e.preventDefault();$("play").click();return;}
 if(e.target&&e.target.type==="range"&&e.key.startsWith("Arrow"))return;   // setas num slider ajustam o slider
 if(e.key==="ArrowLeft"){e.preventDefault();go(cur-1);return;}
 if(e.key==="ArrowRight"){e.preventDefault();go(cur+1);return;}
 const shortcuts={p:"brush",n:"pencil",e:"eraser",l:"line",r:"rectangle",c:"circle",b:"fill",s:"picker",z:"zoom",h:"hand",v:"move",j:"bone",g:"gradient"};
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&shortcuts[k])setTool(shortcuts[k]);   // Ctrl+S/P/B… não trocam de ferramenta
});
addEventListener("keyup",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(e.code==="Space"&&spacePanActive){e.preventDefault();spacePanActive=false;setTool(toolBeforeSpace);}
});
addEventListener("blur",()=>{
 if(spacePanActive){spacePanActive=false;setTool(toolBeforeSpace);}
});

$("undo").onclick=()=>doUndo();
$("redo").onclick=()=>doRedo();

const bind=(id,k,fn,suf="")=>$(id).oninput=e=>{S[k]=+e.target.value;$(id+"V").textContent=S[k]+suf;fn&&fn();triggerAutoSave();};
bind("size","size");bind("stab","stab");bind("opacity","opacity",null,"%");bind("scale","scale",null,"%");
$("color").oninput=e=>{S.color=e.target.value;document.querySelectorAll(".color-swatch").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.color.toLowerCase()===S.color.toLowerCase())));triggerAutoSave();};
document.querySelectorAll(".color-swatch").forEach(b=>{
 b.setAttribute("aria-pressed",String(b.dataset.color.toLowerCase()===S.color.toLowerCase()));
 b.onclick=()=>{$("color").value=b.dataset.color;$("color").dispatchEvent(new Event("input"));};
});
bind("ob","ob",()=>{if(S.ob+S.oa>10){S.oa=10-S.ob;$("oa").value=S.oa;$("oaV").textContent=S.oa}render();});
bind("oa","oa",()=>{if(S.ob+S.oa>10){S.ob=10-S.oa;$("ob").value=S.ob;$("obV").textContent=S.ob}render();});
bind("obOp","obOp",()=>render(),"%");bind("oaOp","oaOp",()=>render(),"%");
$("onionAll").onchange=e=>{S.onionAll=e.target.checked;render();triggerAutoSave();};
$("stabModo").onchange=e=>{S.stabModo=e.target.value;triggerAutoSave();};

function fit(){const r=$("stage").getBoundingClientRect();if(r.width<=0||r.height<=0)return;const pad=window.innerWidth<=820?6:16,s=Math.max(Math.min((r.width-pad)/W,(r.height-pad)/H),40/W,30/H);cv.style.width=(W*s)+"px";cv.style.height=(H*s)+"px";}
// Troca o tamanho da tela. Só ajusta os números e o que depende deles (canvas visível, limites de memória, vista);
// quem chama cria os quadros novos logo em seguida (sem await no meio) ou recarrega o projeto.
function definirTela(w,h){if(typeof SelPro!=="undefined")SelPro.limpar();
 const mudou=w!==W||h!==H;
 W=w;H=h;
 cv.width=W;cv.height=H;BRANCO.width=W;BRANCO.height=H;
 UNDO_MAX=Tela.limites(W,H,TOQUE).undo;
 Memoria.ajustar(W,H,TOQUE);
 if(mudou&&typeof VW!=="undefined"){Object.assign(VW,{z:1,px:0,py:0});if(typeof applyView==="function")applyView();}
 fit();
 return mudou;
}
new ResizeObserver(fit).observe($("stage"));

/* ---------- INICIALIZAÇÃO ---------- */
document.addEventListener("DOMContentLoaded",()=>{
 lays();updateTimeline();fit();render();loadLib();restoreAutoSave();
});

/* ═══════════ 2 · PERSISTÊNCIA E BIBLIOTECA ═══════════ */
/* =====================================================================
   storage.js — Persistência: cache automático (IndexedDB), salvar/abrir
   projeto e biblioteca de ativos.
   ===================================================================== */

/* ---------- SISTEMA DE CACHE LOCAL E PROTEÇÃO DE SAÍDA ---------- */
const db=new Promise(r=>{try{const q=indexedDB.open("crivas-v5",2);
 q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains("assets"))d.createObjectStore("assets",{keyPath:"id"});if(!d.objectStoreNames.contains("proj"))d.createObjectStore("proj");if(!d.objectStoreNames.contains("celulas"))d.createObjectStore("celulas")};
 q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(_){r(null)}});
const tx=(s,m,fn)=>db.then(d=>new Promise(res=>{if(!d)return res();try{const t=d.transaction(s,m),rq=fn(t.objectStore(s));t.oncomplete=()=>res(rq&&rq.result);t.onerror=()=>res()}catch(_){res()}}));

/* ---------- Ajustes salvos no projeto (o registro em si vive em projeto.js) ---------- */
const setStatus=(t,c)=>{const e=$("cacheStatus");e.textContent=t;e.style.color=c||"";};
function applySavedSettings(s){
 if(!s){if(typeof Guias!=="undefined")Guias.carregar(null);return;}Object.assign(S,s);if(typeof Guias!=="undefined")Guias.carregar(s.guias);
 const set=(id,v,suf="")=>{const e=$(id);if(e)e.value=v;const l=$(id+"V");if(l)l.textContent=v+suf;};
 set("size",S.size);set("stab",S.stab);set("opacity",S.opacity,"%");set("scale",S.scale,"%");set("ob",S.ob);set("oa",S.oa);set("obOp",S.obOp,"%");set("oaOp",S.oaOp,"%");
 $("onionAll").checked=!!S.onionAll;$("stabModo").value=S.stabModo;
 $("color").value=S.color;$("hairColor").value=S.hairColor;
 $("onionToggle").classList.toggle("active",!!S.onion);syncOnion();
 if(typeof Simetria!=="undefined")Simetria.sincronizarUI();
 if(typeof Pinceis!=="undefined")Pinceis.carregar(s.pincel);          // 1.1: ausente em projetos antigos → pincel clássico
 if(typeof Degrade!=="undefined")Degrade.carregar(s.degrade);
}

/* ---------- Cache automático (IndexedDB, só o que mudou) e proteção de saída ---------- */
let autoSaveTimer=null;
function triggerAutoSave(){
 hasUnsavedChanges=true;setStatus("● Salvando cache...","#e88c2a");
 clearTimeout(autoSaveTimer);
 autoSaveTimer=setTimeout(async()=>{
  try{await Projeto.autosalvar();setStatus("● Salvo automaticamente às "+(typeof horaCurta==="function"?horaCurta():""),"#7ec699");}
  catch(err){setStatus("● Cache automático falhou: "+(err&&err.message||"erro"),"#e5484d");if(typeof Aviso!=="undefined")Aviso.aviso("O salvamento automático falhou ("+(err&&err.message||"erro")+"). Use Salvar (Ctrl+S) para baixar uma cópia .crivas e não perder o trabalho.",{ms:9000});}
 },900);
}
window.addEventListener("beforeunload",e=>{
 if(hasUnsavedChanges){e.preventDefault();e.returnValue="Você possui alterações no seu projeto. Deseja realmente sair?";return e.returnValue;}
});
async function restoreAutoSave(){
 const nome=await Projeto.lerNomeAutosave();
 if(!nome)return;
 const btn=$("homeContinueProject");
 if(btn){btn.hidden=false;btn.textContent="↻ Continuar último projeto — "+nome.slice(0,42);}
}

/* ---------- Salvar / Abrir projeto (.crivas = zip; .json antigo também abre) ---------- */
function baixar(blob,nome){
 const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nome;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);
 if(typeof Aviso!=="undefined")Aviso.ok("Arquivo gerado: "+nome+" (veja a pasta de downloads)");
}
$("save").onclick=async()=>{
 try{if(currentWorkspace==="video"&&typeof CrivasVideo!=="undefined")await CrivasVideo.salvarArquivo();else await Projeto.salvarArquivo();}
 catch(err){setStatus("● Não foi possível salvar","#e5484d");alert("Não foi possível salvar o projeto: "+err.message);}
};
$("open").onclick=()=>$("fileOpen").click();
$("homeOpenProject").onclick=()=>$("fileOpen").click();
$("fileOpen").onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 if(f.size>LIM.arquivoMB*1e6){alert(`Arquivo grande demais (máximo ${LIM.arquivoMB} MB).`);return;}
 if(hasUnsavedChanges&&!await Aviso.confirmar("Há alterações que ainda não foram salvas em arquivo. Abrir outro projeto mesmo assim?",{titulo:"Abrir outro projeto",ok:"Abrir mesmo assim",perigo:true,detalhe:"O projeto atual continua guardado no cache do navegador, mas o ideal é salvar um .crivas antes."}))return;
 try{
  setStatus("● Abrindo o projeto…","#e88c2a");
  await Projeto.abrirArquivo(f);
  hasUnsavedChanges=false;
  await Projeto.autosalvar();
  showWorkspace(currentWorkspace);
  $("homeContinueProject").hidden=false;
  setStatus("● Projeto carregado","#7ec699");
 }catch(err){setStatus("● Falha ao abrir","#e5484d");alert("Não foi possível abrir o projeto: "+err.message);}
};

/* ---------- Página inicial, espaços de trabalho e projetos novos ---------- */
const WORKSPACE_LABELS={drawing:"Desenho",video:"Vídeo",animation:"Animação"};
function showWorkspace(workspace){
 currentWorkspace=WORKSPACE_LABELS[workspace]?workspace:"animation";
 document.body.dataset.workspace=currentWorkspace;
 document.body.classList.remove("home-active");
 $("workspaceBadge").textContent=WORKSPACE_LABELS[currentWorkspace];
 document.title=`Crivas — ${WORKSPACE_LABELS[currentWorkspace]}`;
 requestAnimationFrame(()=>{fit();if(typeof applyView==="function")applyView();});
}
function showHome(){
 if(playing&&$("stop"))$("stop").click();
 document.body.classList.add("home-active");
 $("new-project-modal").classList.remove("open");
 if($("export-modal"))$("export-modal").classList.remove("open");
 document.title="Crivas — Estúdio Criativo";
}
$("homeCreateProject").onclick=()=>{$("telaBox").hidden=false;$("new-project-modal").classList.add("open");};
$("closeNewProject").onclick=()=>$("new-project-modal").classList.remove("open");
$("new-project-modal").addEventListener("click",e=>{if(e.target.id==="new-project-modal")$("new-project-modal").classList.remove("open");});
$("backHomeBtn").onclick=async()=>{
 if(playing&&$("stop"))$("stop").click();
 if(currentWorkspace==="video"&&typeof CrivasVideo!=="undefined"){try{await CrivasVideo.autosalvar();}catch(_){}}else{commit();try{await Projeto.autosalvar();}catch(_){}}
 hasUnsavedChanges=false;
 const btn=$("homeContinueProject");btn.hidden=false;btn.textContent="↻ Continuar último projeto — "+currentProjectName.slice(0,42);
 showHome();
};
$("homeContinueProject").onclick=async()=>{
 try{setStatus("● Restaurando…","#e88c2a");await Projeto.restaurarAutosave();if(currentWorkspace==="video"&&typeof CrivasVideo!=="undefined")await CrivasVideo.restaurarAutosave();hasUnsavedChanges=false;showWorkspace(currentWorkspace);setStatus("● Último projeto restaurado","#7ec699");}
 catch(err){alert("Não foi possível recuperar o último projeto: "+err.message);}
};
async function createNewProject(workspace,tam){
 if(!WORKSPACE_LABELS[workspace])return;
 const dim=(()=>{const t=tam?Tela.validar(tam.w,tam.h):null;return t&&t.ok?{w:t.w,h:t.h}:{...Tela.PADRAO};})();
 if(hasUnsavedChanges&&!await Aviso.confirmar("Há alterações que ainda não foram salvas em arquivo. Criar um projeto novo mesmo assim?",{titulo:"Novo projeto",ok:"Criar mesmo assim",perigo:true,detalhe:"O projeto atual continua guardado no cache do navegador, mas o ideal é salvar um .crivas antes."}))return;
 if(playing&&$("stop"))$("stop").click();
 currentWorkspace=workspace;
 const tamMudou=definirTela(dim.w,dim.h);                      // antes de criar os quadros: mk() já usa o tamanho novo
 currentProjectName=workspace==="drawing"?"Meu desenho":workspace==="video"?"Meu vídeo":"Minha animação";
 LM.splice(0,LM.length,
  {n:"Plano de fundo",v:1,o:1,lock:0},
  {n:"Camada de pintura",v:1,o:1,lock:0}
 );
 const frameCount=workspace==="animation"?24:1;
 F=Array.from({length:frameCount},(_,idx)=>newFrame(idx===0,idx===0));
 const bg=F[0].L[0].getContext("2d");bg.fillStyle="#ffffff";bg.fillRect(0,0,W,H);
 cur=0;li=1;sel=null;undo=[];redo=[];tool="brush";playing=0;
 Object.keys(RG).forEach(k=>delete RG[k]);RD=null;if(typeof Guias!=="undefined")Guias.carregar(null);if(typeof SelPro!=="undefined")SelPro.limpar();if(typeof Vetor!=="undefined")Object.assign(Vetor.V,{cur:null,sel:null,drag:null,undo:[]});if(typeof Trilhas!=="undefined")Trilhas.carregar(null);if(typeof AudioProj!=="undefined")AudioProj.carregar(null);
 if(typeof CamadasAvancadas!=="undefined")CamadasAvancadas.carregarDados({},null);      // máscaras/grupos do projeto anterior não podem vazar (têm o tamanho antigo)
 if(typeof ReferenciasVisuais!=="undefined")ReferenciasVisuais.carregarDados([],null);
 if(tamMudou&&S.sim){S.sim.ax=W/2;S.sim.ay=H/2;}              // centro da simetria acompanha o tamanho novo
 if(typeof VW!=="undefined")Object.assign(VW,{z:1,px:0,py:0,fx:1,fy:1});
 $("frameNum").value=0;$("fpsInput").value=S.fps||12;
 setTool("brush");
 if($("onionPop"))$("onionPop").classList.add("hidden");
 lays();updateTimeline();rigUI();render();
 $("new-project-modal").classList.remove("open");
 if(workspace==="video"&&typeof CrivasVideo!=="undefined")await CrivasVideo.novo(currentProjectName);
 showWorkspace(workspace);
 hasUnsavedChanges=false;
 await Projeto.autosalvar();
 const btn=$("homeContinueProject");btn.hidden=false;btn.textContent="↻ Continuar último projeto — "+currentProjectName;
 setStatus("● Projeto novo criado","#7ec699");
}
document.querySelectorAll("[data-new-workspace]").forEach(btn=>btn.addEventListener("click",async()=>{
 const ehVideo=btn.dataset.newWorkspace==="video";$("telaBox").hidden=ehVideo;
 const t=ehVideo?undefined:(typeof TelaUI!=="undefined"?await TelaUI.escolhido():undefined);   // vídeo usa proporção própria, independente do tamanho do quadro de desenho
 if(t===false)return;
 createNewProject(btn.dataset.newWorkspace,t);
}));


/* ---------- BIBLIOTECA ---------- */
function preset(name,fn,extra={}){
 const c=document.createElement("canvas");c.width=c.height=120;
 const g=c.getContext("2d");g.lineWidth=4;g.lineJoin="round";fn(g);
 return Object.assign({id:"p-"+name,name,img:c,w:120,h:120,url:c.toDataURL(),preset:1}, extra);
}

function drawMiniStickman(g, opts={}){
 g.strokeStyle="#222222"; g.lineWidth=5; g.lineCap="round"; g.lineJoin="round";
 // Cabeça
 g.beginPath(); g.arc(60, 24, 12, 0, Math.PI*2); g.fillStyle="#ffffff"; g.fill(); g.stroke();
 if(opts.hair && typeof drawHairOnHead==="function"){
  drawHairOnHead(g, opts.hair, 60, 24, 12, 0, opts.hairColor || "#1b1b1b", 5);
 }
 // Tronco
 g.beginPath(); g.moveTo(60, 36); g.lineTo(60, 72); g.stroke();
 if(opts.pose === "run"){
  g.beginPath(); g.moveTo(60, 44); g.lineTo(38, 38); g.lineTo(30, 52); g.stroke();
  g.beginPath(); g.moveTo(60, 44); g.lineTo(82, 54); g.lineTo(92, 42); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(38, 86); g.lineTo(26, 104); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(82, 82); g.lineTo(94, 102); g.stroke();
 } else if(opts.pose === "jump"){
  g.beginPath(); g.moveTo(60, 42); g.lineTo(36, 22); g.stroke();
  g.beginPath(); g.moveTo(60, 42); g.lineTo(84, 22); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(40, 86); g.lineTo(34, 104); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(80, 86); g.lineTo(86, 104); g.stroke();
 } else if(opts.pose === "wave"){
  g.beginPath(); g.moveTo(60, 44); g.lineTo(42, 62); g.stroke();
  g.beginPath(); g.moveTo(60, 44); g.lineTo(82, 32); g.lineTo(94, 16); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(46, 108); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(74, 108); g.stroke();
 } else if(opts.pose === "kick"){
  g.beginPath(); g.moveTo(60, 44); g.lineTo(40, 36); g.stroke();
  g.beginPath(); g.moveTo(60, 44); g.lineTo(78, 38); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(48, 108); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(96, 62); g.stroke();
 } else {
  // Neutro / Andar
  g.beginPath(); g.moveTo(60, 44); g.lineTo(43, 56); g.lineTo(34, 68); g.stroke();
  g.beginPath(); g.moveTo(60, 44); g.lineTo(77, 56); g.lineTo(86, 68); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(46, 91); g.lineTo(42, 110); g.stroke();
  g.beginPath(); g.moveTo(60, 72); g.lineTo(74, 91); g.lineTo(78, 110); g.stroke();
 }
}

function drawMiniHairBadge(g, hairStyle, hairColor){
 // Desenha uma cabeça guia pontilhada e o cabelo em destaque na frente
 g.save();
 g.strokeStyle="#bbbbbb"; g.lineWidth=2; g.setLineDash([3,3]);
 g.beginPath(); g.arc(60, 66, 26, 0, Math.PI*2); g.stroke();
 g.setLineDash([]);
 if(typeof drawHairOnHead==="function"){
  drawHairOnHead(g, hairStyle, 60, 66, 26, 0, hairColor, 6);
 }
 g.restore();
}
function drawMiniEyeBadge(g, eyeStyle){
 // Miniatura com rosto-guia discreto; o ativo colocado no quadro contém somente os olhos.
 g.save();
 g.strokeStyle="#bbbbbb";g.lineWidth=2;g.setLineDash([3,3]);
 g.beginPath();g.arc(60,66,26,0,Math.PI*2);g.stroke();g.setLineDash([]);
 if(typeof drawEyesOnHead==="function")drawEyesOnHead(g,eyeStyle,60,66,26,0,"#202020",3);
 g.restore();
}

let P = [];
function buildPresets(){
 P = [
  // Personagem e Pacote de Animações
  preset("Boneco Articulado (Base)", g => drawMiniStickman(g), {pivotRig: true, category: "Ações & Boneco"}),
  preset("🚶 Ação: Andar", g => { drawMiniStickman(g, {pose:"walk"}); g.fillStyle="#e88c2a"; g.font="bold 13px sans-serif"; g.fillText("ANDAR", 36, 118); }, {pivotRig: true, animPreset: "walk", category: "Ações & Boneco"}),
  preset("🏃 Ação: Correr", g => { drawMiniStickman(g, {pose:"run"}); g.fillStyle="#e88c2a"; g.font="bold 13px sans-serif"; g.fillText("CORRER", 32, 118); }, {pivotRig: true, animPreset: "run", category: "Ações & Boneco"}),
  preset("🦘 Ação: Pular", g => { drawMiniStickman(g, {pose:"jump"}); g.fillStyle="#e88c2a"; g.font="bold 13px sans-serif"; g.fillText("PULAR", 38, 118); }, {pivotRig: true, animPreset: "jump", category: "Ações & Boneco"}),
  preset("👋 Ação: Acenar", g => { drawMiniStickman(g, {pose:"wave"}); g.fillStyle="#e88c2a"; g.font="bold 13px sans-serif"; g.fillText("ACENAR", 33, 118); }, {pivotRig: true, animPreset: "wave", category: "Ações & Boneco"}),
  preset("🥋 Ação: Chutar", g => { drawMiniStickman(g, {pose:"kick"}); g.fillStyle="#e88c2a"; g.font="bold 13px sans-serif"; g.fillText("CHUTAR", 33, 118); }, {pivotRig: true, animPreset: "kick", category: "Ações & Boneco"}),

  // Cabelos Predefinidos (gerados a partir do GeradorCabelos)
  ...Object.entries(HAIR_STYLES).filter(([k])=>k!=="none").map(([k,v],i)=>
   preset("Cabelo: "+v, g => drawMiniHairBadge(g, k, ["#1b1b1b","#3b2314","#c98a1e","#5c2c16","#7a3b1d"][i%5]), {hairPreset: k, category: "Cabelos (Frente)"})),

  // Olhos predefinidos: ativos independentes, assim como os cabelos da biblioteca.
  ...Object.entries(EYE_STYLES).map(([k,v])=>
   preset("Olhos: "+v, g => drawMiniEyeBadge(g, k), {eyePreset: k, category: "Olhos"})),

  // Formas
  preset("Estrela",g=>{g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?24:54;g[i?"lineTo":"moveTo"](60+r*Math.cos(a),62+r*Math.sin(a))}g.closePath();g.fillStyle="#f5c518";g.fill();g.stroke()}, {category: "Símbolos"}),
  preset("Coração",g=>{g.beginPath();g.moveTo(60,104);g.bezierCurveTo(8,64,18,14,60,40);g.bezierCurveTo(102,14,112,64,60,104);g.fillStyle="#e5484d";g.fill();g.stroke()}, {category: "Símbolos"}),
  preset("Seta",g=>{g.beginPath();g.moveTo(8,45);g.lineTo(70,45);g.lineTo(70,18);g.lineTo(112,60);g.lineTo(70,102);g.lineTo(70,75);g.lineTo(8,75);g.closePath();g.fillStyle="#12a150";g.fill();g.stroke()}, {category: "Símbolos"})
 ];
}

async function loadLib(){
 if(!P.length) buildPresets();
 const rows=(await tx("assets","readonly",s=>s.getAll()))||[];
 const us=await Promise.all(rows.map(async r=>({...r,img:await ld(r.url),category:"Meus Ativos"})));
 lib=[...P,...us];drawLib();
}
function drawLib(){if(typeof renderElementos==="function")renderElementos();}
$("sa").onclick=async()=>{
 const src=activeCanvas(),d=src.getContext("2d").getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;
 for(let y=0;y<H;y++)for(let i=0;i<W;i++)if(d[(y*W+i)*4+3]>8){if(i<x0)x0=i;if(i>x1)x1=i;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<0)return alert("Desenhe algo na camada antes de salvar.");
 const w=x1-x0+1,h=y1-y0+1,c=document.createElement("canvas");c.width=w;c.height=h;
 c.getContext("2d").drawImage(src,x0,y0,w,h,0,0,w,h);
 const rec={id:"u-"+Date.now(),name:"Ativo",url:c.toDataURL(),w,h};
 await tx("assets","readwrite",s=>s.put(rec));await loadLib();
};



/* ═══════════ 3 · DESENHO ═══════════ */
/* =====================================================================
   canvas.js — Desenho: renderização, pincel, estabilizador, borracha,
   balde de tinta, conta-gotas, carimbo e desfazer/refazer.
   ===================================================================== */

const cv=$("cv"),x=cv.getContext("2d");cv.width=W;cv.height=H;

/* ---------- RENDERIZAÇÃO E QUADROS ---------- */
const BRANCO=mk();   // mostrado no lugar de um desenho que ainda está sendo descomprimido (some em milissegundos)
function getEffectiveCanvas(fIdx, layerIdx){
 const o=getOwnerFrameIndex(fIdx,layerIdx),f=F[o],c=f.L[layerIdx];
 if(c){f.A[layerIdx]=Memoria.agora;return typeof CamadasAvancadas!=="undefined"?CamadasAvancadas.aplicar(fIdx,layerIdx,c):c;}
 Memoria.pedir(o,layerIdx);return BRANCO;
}
function getOwnerFrameIndex(fIdx, layerIdx){
 for(let i=fIdx; i>=0; i--){if(F[i].keys[layerIdx]) return i;}
 return 0;
}
function flat(fIdx){
 const f=F[fIdx];
 if(f.dirty){
  f.fl=f.fl||mk();const c=f.fl.getContext("2d");c.clearRect(0,0,W,H);
  LM.forEach((m,i)=>{if(m.v){c.globalAlpha=m.o;c.drawImage(getEffectiveCanvas(fIdx,i),0,0)}});
  c.globalAlpha=1;f.t={};f.dirty=0;
 }
 return f.fl;
}
// Dados que a CascaDeCebola (cebola.js) precisa — passados por parâmetro, sem globais escondidos.
const estadoCebola=()=>({quadros:F,camadas:LM,atual:cur,camadaAtiva:li,W,H,
 efetivo:getEffectiveCanvas,dono:getOwnerFrameIndex,criarCanvas:mk});

// Desenha a camada i do quadro fi em ctx (pixels + textos), aplicando a máscara de corte se houver.
function desenharCamada(ctx,fi,i){
 const j=CamadasCorte.baseDe(LM,i);
 const conteudo=(g,k)=>{
  const xf=typeof Trilhas!=="undefined"?Trilhas.valorCamada(k,fi):null,mov=xf&&!Trilhas.ehIdentidade(xf);
  if(mov){g.save();Trilhas.aplicar(g,xf,W,H);}
  g.drawImage(getEffectiveCanvas(fi,k),0,0);if(typeof drawTextos==="function")drawTextos(g,fi,k);
  if(mov)g.restore();};
 if(j<0){conteudo(ctx,i);return;}
 if(!LM[j].v)return;                                   // base oculta esconde as camadas recortadas
 CamadasCorte.desenharRecortada(ctx,i,j,W,H,conteudo);
}
let raf=0;
function draw(){
 raf=0;Memoria.agora=performance.now();x.fillStyle="#ffffff";x.fillRect(0,0,W,H);
 if(LM[0].v){x.globalAlpha=LM[0].o;x.drawImage(getEffectiveCanvas(cur,0),0,0);if(typeof drawTextos==="function")drawTextos(x,cur,0);x.globalAlpha=1;}
 if(typeof ReferenciasVisuais!=="undefined")ReferenciasVisuais.desenhar(x);
 if(!playing)CascaDeCebola.desenhar(x,estadoCebola(),CascaDeCebola.configDe(S));   // fantasmas: por cima do fundo, por baixo da arte ativa
 for(let i=1;i<LM.length;i++){if(LM[i].v){x.globalAlpha=LM[i].o;x.globalCompositeOperation=LM[i].bm||"source-over";desenharCamada(x,cur,i);}}
 x.globalCompositeOperation="source-over";
 x.globalAlpha=1;
}
const render=()=>{raf||(raf=requestAnimationFrame(draw))};
const activeCanvas=()=>{
 const o=getOwnerFrameIndex(cur,li),f=F[o];
 let base;if(f.L[li])base=f.L[li];
 else if(f.Z[li]){Memoria.pedir(o,li);setStatus("● Carregando o quadro…","#e88c2a");base=mk();}   // rascunho descartável: a guarda do ponteiro evita chegar aqui
 else base=Memoria.nova(f,li);
 return typeof CamadasAvancadas!=="undefined"?CamadasAvancadas.canvasEdicao(li,base):base;
};
const lc=()=>activeCanvas().getContext("2d");
const dirty=()=>{if(typeof CamadasAvancadas!=="undefined")CamadasAvancadas.marcarEdicao(li);Memoria.marcar(F[getOwnerFrameIndex(cur,li)],li);for(let i=cur;i<F.length;i++){F[i].dirty=1;F[i].t={};}render();triggerAutoSave();};

/* ---------- DESFAZER E REFAZER ---------- */
// Cada passo de desfazer guarda uma tela inteira (~1,9 MB): em telas de toque (menos memória) o limite é menor.
let UNDO_MAX=Tela.limites(W,H,TOQUE).undo;   // varia com o tamanho da tela (4K guarda menos passos)
function snap(){
 const target=activeCanvas(),c=mk();
 c.getContext("2d").drawImage(target,0,0);
 undo.push({target,c});while(undo.length>UNDO_MAX) undo.shift();redo=[];
}
function doUndo(){
 const u=undo.pop();if(!u)return;
 const r=mk();r.getContext("2d").drawImage(u.target,0,0);redo.push({target:u.target,c:r});
 const g=u.target.getContext("2d");g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);g.drawImage(u.c,0,0);
 if(typeof CamadasAvancadas!=="undefined")CamadasAvancadas.marcarTudo();Memoria.marcarTodos();F.forEach(f=>{f.dirty=1;f.t={};});render();triggerAutoSave();
}
function doRedo(){
 const r=redo.pop();if(!r)return;
 const u=mk();u.getContext("2d").drawImage(r.target,0,0);undo.push({target:r.target,c:u});
 const g=r.target.getContext("2d");g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);g.drawImage(r.c,0,0);
 if(typeof CamadasAvancadas!=="undefined")CamadasAvancadas.marcarTudo();Memoria.marcarTodos();F.forEach(f=>{f.dirty=1;f.t={};});render();triggerAutoSave();
}

/* ---------- BALDE DE TINTA ---------- */
function floodFill(startX, startY, fillColor) {
 const c=lc(),imgData=c.getImageData(0,0,W,H),data=imgData.data;
 const sx=Math.floor(startX),sy=Math.floor(startY);
 if(sx<0||sx>=W||sy<0||sy>=H)return;
 const idx=(sy*W+sx)*4,sr=data[idx],sg=data[idx+1],sb=data[idx+2],sa=data[idx+3];
 const hex=fillColor.replace("#","");
 const tr=parseInt(hex.substring(0,2),16),tg=parseInt(hex.substring(2,4),16),tb=parseInt(hex.substring(4,6),16);
 const tolerance=32;
 if(Math.abs(sr-tr)<=0&&Math.abs(sg-tg)<=0&&Math.abs(sb-tb)<=0&&sa===255)return;
 const total=W*H,queue=new Int32Array(total),visited=new Uint8Array(total);
 let head=0,tail=0;
 const seed=sy*W+sx;queue[tail++]=seed;visited[seed]=1;
 const matches=p=>Math.abs(data[p]-sr)<=tolerance&&Math.abs(data[p+1]-sg)<=tolerance&&Math.abs(data[p+2]-sb)<=tolerance&&Math.abs(data[p+3]-sa)<=tolerance;
 while(head<tail){
  const pixel=queue[head++],p=pixel*4;
  if(!matches(p))continue;
  data[p]=tr;data[p+1]=tg;data[p+2]=tb;data[p+3]=255;
  const xCoord=pixel%W,yCoord=(pixel/W)|0;
  const add=n=>{if(n<0||n>=total||visited[n])return;visited[n]=1;const q=n*4;if(matches(q))queue[tail++]=n;};
  if(xCoord>0)add(pixel-1);
  if(xCoord<W-1)add(pixel+1);
  if(yCoord>0)add(pixel-W);
  if(yCoord<H-1)add(pixel+W);
 }
 c.putImageData(imgData,0,0);
}

/* ---------- EVENTOS DO PINCEL ---------- */
// Se o desenho da camada ativa ainda está em PNG (acabou de pular para longe), espera ele chegar antes de aceitar o toque.
cv.addEventListener("pointerdown",e=>{
 const o=getOwnerFrameIndex(cur,li),f=F[o];
 if(!f.L[li]&&f.Z[li]){e.stopImmediatePropagation();e.preventDefault();Memoria.pedir(o,li);setStatus("● Carregando o quadro…","#e88c2a");}
},true);
const pt=e=>{const r=cv.getBoundingClientRect();let u=e.clientX-r.left,v=e.clientY-r.top;if(VW.fx<0)u=r.width-u;if(VW.fy<0)v=r.height-v;const _r=[u*W/r.width,v*H/r.height];return typeof Guias!=="undefined"?Guias.encaixar(_r[0],_r[1]):_r};
const sty=c=>{c.globalCompositeOperation=tool=="eraser"?"destination-out":"source-over";c.strokeStyle=c.fillStyle=S.color;c.lineWidth=(tool=="pencil"?Math.max(1,S.size/3):S.size)*(window.PF||1);c.lineCap=c.lineJoin="round"};
let dr=0,bx,by,lx,ly,mx,my,SC=null,SBASE=null,touchPinching=false;
const EST=new EstabilizadorTraco();   // suaviza as coordenadas brutas do ponteiro (estabilizador.js)
// Traça um trecho até o ponto suavizado (sx,sy): curva quadrática passando pelos pontos médios.
function segTraco(c,sx,sy){const nx=(lx+sx)/2,ny=(ly+sy)/2;
 if(Pinceis.usa()){const pts=Pinceis.pontos(mx,my,lx,ly,nx,ny,c.lineWidth),d=()=>Pinceis.carimbar(c,pts);d();Simetria.aplicar(c,d);}   // pontas novas (pinceis.js)
 else{const d=()=>{c.beginPath();c.moveTo(mx,my);c.quadraticCurveTo(lx,ly,nx,ny);c.stroke();};d();Simetria.aplicar(c,d);}
 mx=nx;my=ny;lx=sx;ly=sy;}
// Opacidade do traço: o traço é feito 100% opaco numa camada temporária e composto uma vez só (sem "manchas" nas sobreposições)
const strokeTarget=()=>SC?SC.getContext("2d"):lc();
function composeStroke(){if(!SC)return;const g=lc();g.save();g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);g.drawImage(SBASE,0,0);g.globalAlpha=S.opacity/100;if(LM[li].la)g.globalCompositeOperation="source-atop";g.drawImage(SC,0,0);g.restore();}

cv.addEventListener("pointerdown",e=>{
 if(touchPinching||playing||["move","bone","line","rectangle","circle","zoom","hand","select","text","lasso","wand","gradient","vpen","vsel"].includes(tool)||e.button===1)return;e.preventDefault();const[p,q]=pt(e);
 if(tool=="picker"){
  const comp=mk(),ctx=comp.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,W,H);
  LM.forEach((m,i)=>{if(m.v){ctx.globalAlpha=m.o;ctx.drawImage(getEffectiveCanvas(cur,i),0,0);}});ctx.globalAlpha=1;
  const pData=ctx.getImageData(Math.max(0,Math.min(W-1,Math.floor(p))),Math.max(0,Math.min(H-1,Math.floor(q))),1,1).data;
  const hex="#"+[pData[0],pData[1],pData[2]].map(v=>v.toString(16).padStart(2,'0')).join('');
  S.color=hex;$("color").value=hex;triggerAutoSave();return;
 }
 if(!LM[li].v||LM[li].lock)return;
 if(LM[li].la&&tool=="eraser"){setStatus("● Transparência bloqueada: a borracha não apaga nesta camada","#e88c2a");return;}
 ensureKey();
 if(tool=="fill"){snap();floodFill(p,q,S.color);if(LM[li].la)CamadasCorte.restaurarAlfa(lc(),undo[undo.length-1].c,W,H);dirty();return;}
 if(tool=="stamp"){if(sel)place(sel,p,q);return;}
 snap();dr=1;cv.setPointerCapture(e.pointerId);bx=lx=mx=p;by=ly=my=q;
 EST.configurar({modo:S.stabModo,forca:tool=="pencil"?0:S.stab/100});EST.iniciar(p,q);
 if(tool!=="eraser"&&(S.opacity<100||LM[li].la)){SBASE=undo[undo.length-1].c;SC=mk();}else SC=null;
 const c=strokeTarget();sty(c);const ponto=Pinceis.usa()?(pts=>()=>Pinceis.carimbar(c,pts))(Pinceis.inicio(p,q,c.lineWidth)):()=>{c.beginPath();c.arc(p,q,c.lineWidth/2,0,7);c.fill();};ponto();Simetria.aplicar(c,ponto);composeStroke();dirty();
});
cv.addEventListener("pointermove",e=>{
 if(!dr||(tool!=="brush"&&tool!=="eraser"&&tool!=="pencil"))return;const c=strokeTarget();sty(c);
 const ev=e.getCoalescedEvents?e.getCoalescedEvents():[e];
 for(const v of(ev.length?ev:[e])){
  const[p,q]=pt(v),[sx,sy]=EST.adicionar(p,q);          // ponto bruto -> ponto suavizado
  if(Math.hypot(sx-lx,sy-ly)>=.2)segTraco(c,sx,sy);}
 composeStroke();dirty();
});
const end=()=>{if(!dr)return;dr=0;const c=strokeTarget();sty(c);for(const[sx,sy]of EST.finalizar())segTraco(c,sx,sy);   // alcança onde o ponteiro foi solto
 const pf=Pinceis.usa()?Pinceis.pontos(mx,my,(mx+lx)/2,(my+ly)/2,lx,ly,c.lineWidth):null;
 const fim=pf?()=>Pinceis.carimbar(c,pf):()=>{c.beginPath();c.moveTo(mx,my);c.lineTo(lx,ly);c.stroke();};fim();Simetria.aplicar(c,fim);composeStroke();SC=null;dirty()};
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,end));

/* ---------- CARIMBO (coloca um ativo da biblioteca no quadro) ---------- */
function place(a,p,q){
 if(a.shape){snap();const g=lc(),d=()=>GeradorFormas.desenhar(g,a.shape,p,q,a.opts());d();Simetria.aplicar(g,d);dirty();return;}
 if(a.pivotRig && typeof createPivotStickman==="function"){
  const curHair = (typeof RG!=="undefined" && RG[li] && RG[li].hairStyle) ? RG[li].hairStyle : "none";
  const curHairColor = (typeof RG!=="undefined" && RG[li] && RG[li].hairColor) ? RG[li].hairColor : "#1b1b1b";
  createPivotStickman(p, q, S.scale/100, S.color, curHair, curHairColor);
  if(a.animPreset && typeof applyPresetAnimation==="function"){
   applyPresetAnimation(a.animPreset, true);
  }
  return;
 }
 if(a.hairPreset){
  // Cabelo da biblioteca é um elemento independente: nunca cria um boneco automaticamente.
  ensureKey();snap();const c=lc(),sc=S.scale/100;
  const d=()=>drawHairOnHead(c,a.hairPreset,p,q,Math.max(8,26*sc),0,S.color||"#1b1b1b",Math.max(2,S.size));
  d();Simetria.aplicar(c,d);dirty();return;
 }
 if(a.eyePreset){
  // Olhos da biblioteca também são carimbos independentes: não criam nem movem o boneco.
  ensureKey();snap();const c=lc(),sc=S.scale/100;
  const eyeColor=$("eyeColor")?.value||"#202020";
  const d=()=>drawEyesOnHead(c,a.eyePreset,p,q,Math.max(8,26*sc),0,eyeColor,Math.max(2,S.size));
  d();Simetria.aplicar(c,d);dirty();return;
 }
 snap();const s=S.scale/100,w=a.w*s,h=a.h*s,c=lc();
 c.globalCompositeOperation="source-over";const d=()=>c.drawImage(a.img,p-w/2,q-h/2,w,h);d();Simetria.aplicar(c,d);dirty();
}

$("clr").onclick=()=>{snap();lc().clearRect(0,0,W,H);dirty();};

/* ═══════════ 4 · MOVER E OSSOS ═══════════ */
/* =====================================================================
   tools.js — Ferramenta MOVER (estilo Canva) e OSSOS (estilo Pivot Animator)
   com Cabelos Predefinidos na frente da cabeça e Pacote de Animações Prontas.
   ===================================================================== */

const zoom=()=>W/cv.getBoundingClientRect().width;      // px do canvas por px da tela
cv.style.touchAction="none";
function ensureKey(){
 if(F[cur].keys[li])return;
 const prev=getEffectiveCanvas(cur-1,li);
 if(prev===BRANCO)return;   // o desenho de origem ainda não carregou: não cria chave em branco por cima (nada se perde)
 Memoria.nova(F[cur],li).getContext("2d").drawImage(prev,0,0);updateTimeline();
}

/* ================= 1) MOVER OBJETOS ================= */
const MV={f:null,guides:[],others:[]};   // f = objeto flutuante {cv,x,y,ox,oy,w,h,s,r,t}
let mvDrag=null;

function scanObjects(sx,sy){
 const R=4,c=lc(),id=c.getImageData(0,0,W,H),d=id.data,N=W*H;
 const m=new Uint8Array(N),t=new Uint8Array(N),D=new Uint8Array(N);
 for(let i=0;i<N;i++)m[i]=d[i*4+3]>8?1:0;
 const dil=(a,b,n,len,s1,s2)=>{const cs=new Int32Array(len+1);
  for(let l=0;l<n;l++){const o=l*s2;
   for(let i=0;i<len;i++)cs[i+1]=cs[i]+a[o+i*s1];
   for(let i=0;i<len;i++)b[o+i*s1]=cs[Math.min(len,i+R+1)]-cs[Math.max(0,i-R)]>0?1:0;}};
 dil(m,t,H,W,1,W);dil(t,D,W,H,W,1);
 const lab=new Uint16Array(N),st=new Int32Array(N),boxes=[];let n=0;
 for(let s=0;s<N;s++){
  if(!D[s]||lab[s]||n>=65000)continue;n++;let sp=0,x0=W,y0=H,x1=-1,y1=-1;st[sp++]=s;lab[s]=n;
  while(sp){const p=st[--sp],px=p%W,py=(p/W)|0;
   if(m[p]){if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;}
   if(px>0&&D[p-1]&&!lab[p-1]){lab[p-1]=n;st[sp++]=p-1}
   if(px<W-1&&D[p+1]&&!lab[p+1]){lab[p+1]=n;st[sp++]=p+1}
   if(py>0&&D[p-W]&&!lab[p-W]){lab[p-W]=n;st[sp++]=p-W}
   if(py<H-1&&D[p+W]&&!lab[p+W]){lab[p+W]=n;st[sp++]=p+W}}
  boxes[n]=x1<0?null:[x0,y0,x1+1,y1+1];
 }
 let pick=0,bd=1e9;
 for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){
  const px=Math.floor(sx)+dx,py=Math.floor(sy)+dy;if(px<0||py<0||px>=W||py>=H)continue;
  const l=lab[py*W+px],dd=dx*dx+dy*dy;if(l&&boxes[l]&&dd<bd){bd=dd;pick=l}}
 if(!pick)return null;
 const [x0,y0,x1,y1]=boxes[pick],bw=x1-x0,bh=y1-y0,out=new ImageData(bw,bh);
 snap();
 for(let y=y0;y<y1;y++)for(let x2=x0;x2<x1;x2++){
  const p=y*W+x2;
  if(lab[p]===pick&&d[p*4+3]>0){const o=((y-y0)*bw+(x2-x0))*4;
   out.data[o]=d[p*4];out.data[o+1]=d[p*4+1];out.data[o+2]=d[p*4+2];out.data[o+3]=d[p*4+3];d[p*4+3]=0;}}
 c.putImageData(id,0,0);
 const fc=document.createElement("canvas");fc.width=bw;fc.height=bh;fc.getContext("2d").putImageData(out,0,0);
 MV.others=boxes.filter((b,i)=>b&&i!==pick);
 return{cv:fc,x:x0+bw/2,y:y0+bh/2,ox:x0+bw/2,oy:y0+bh/2,w:bw,h:bh,s:1,r:0,t:activeCanvas()};
}
function lift(p,q){ensureKey();const f=scanObjects(p,q);if(f){MV.f=f;dirty();}}
function transformPoint(px, py, f){
 const dx = (px - f.ox) * f.s;
 const dy = (py - f.oy) * f.s;
 const c = Math.cos(f.r), s = Math.sin(f.r);
 return [f.x + dx * c - dy * s, f.y + dx * s + dy * c];
}

function commit(){
 const f=MV.f;if(!f)return;MV.f=null;MV.guides=[];
 const g=f.t.getContext("2d");g.globalCompositeOperation="source-over";drawFloat(g,f);
 const r = RG[li];
 if(r && r.J && r.J.length > 0 && (f.s !== 1 || f.r !== 0 || f.x !== f.ox || f.y !== f.oy)){
  r.J.forEach(J => {
   const [nx, ny] = transformPoint(J.x, J.y, f);
   J.x = nx;
   J.y = ny;
  });
  if(r.bb){
   const [bx, by, bw, bh] = r.bb;
   const [nbx, nby] = transformPoint(bx, by, f);
   r.bb = [nbx, nby, bw * f.s, bh * f.s];
  }
  if(r.vector){
   r.lineWidth = Math.max(2, (r.lineWidth || 7) * f.s);
   bake(r);
  }else if(Array.isArray(r.parts)){
   r.parts = r.parts.map(pCanvas => {
    if(!pCanvas) return null;
    const nc = mk();
    const ng = nc.getContext("2d");
    ng.save();
    ng.translate(f.x, f.y);
    ng.rotate(f.r);
    ng.scale(f.s, f.s);
    ng.drawImage(pCanvas, -f.ox, -f.oy);
    ng.restore();
    return nc;
   });
  }
 }
 dirty();
}
function drawFloat(g,f){g.save();g.translate(f.x,f.y);g.rotate(f.r);g.scale(f.s,f.s);g.drawImage(f.cv,-f.w/2,-f.h/2);g.restore();}
function corners(f){const hw=f.w*f.s/2,hh=f.h*f.s/2,c=Math.cos(f.r),s=Math.sin(f.r);
 return[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([a,b])=>[f.x+a*c-b*s,f.y+a*s+b*c]);}
function rotH(f){const d=f.h*f.s/2+28*zoom(),c=Math.cos(f.r),s=Math.sin(f.r);return[f.x+d*s,f.y-d*c];}
function inside(f,p,q){const dx=p-f.x,dy=q-f.y,c=Math.cos(f.r),s=Math.sin(f.r);
 return Math.abs(dx*c+dy*s)<=f.w*f.s/2&&Math.abs(-dx*s+dy*c)<=f.h*f.s/2;}

function snapMove(f){
 MV.guides=[];const th=6*zoom(),cs=corners(f),xs=cs.map(a=>a[0]),ys=cs.map(a=>a[1]);
 const bx=[Math.min(...xs),f.x,Math.max(...xs)],by=[Math.min(...ys),f.y,Math.max(...ys)];
 const tx=[0,W/2,W],ty=[0,H/2,H];
 MV.others.forEach(o=>{tx.push(o[0],(o[0]+o[2])/2,o[2]);ty.push(o[1],(o[1]+o[3])/2,o[3]);});
 const best=(b,t)=>{let r=null;for(const v of b)for(const g of t){const d=g-v;if(Math.abs(d)<=th&&(!r||Math.abs(d)<Math.abs(r.d)))r={d,g};}return r};
 const sx=best(bx,tx),sy=best(by,ty);
 if(sx){f.x+=sx.d;MV.guides.push(["v",sx.g]);}
 if(sy){f.y+=sy.d;MV.guides.push(["h",sy.g]);}
}

cv.addEventListener("pointerdown",e=>{
 if(tool!=="move"||playing||!LM[li].v||LM[li].lock)return;e.preventDefault();
 const[p,q]=pt(e),f=MV.f,hr=11*zoom();mvDrag=null;
 if(f){
  const rh=rotH(f);
  if(Math.hypot(p-rh[0],q-rh[1])<hr)mvDrag={m:"rot"};
  else if(corners(f).some(a=>Math.hypot(p-a[0],q-a[1])<hr))mvDrag={m:"sc",d0:Math.max(1,Math.hypot(p-f.x,q-f.y)),s0:f.s};
  else if(inside(f,p,q))mvDrag={m:"mv",ox:p-f.x,oy:q-f.y};
 }
 if(!mvDrag){commit();lift(p,q);if(MV.f)mvDrag={m:"mv",ox:p-MV.f.x,oy:q-MV.f.y};}
 if(mvDrag)cv.setPointerCapture(e.pointerId);
 render();
});
cv.addEventListener("pointermove",e=>{
 const f=MV.f;if(tool!=="move"||!mvDrag||!f)return;const[p,q]=pt(e);
 if(mvDrag.m==="mv"){f.x=p-mvDrag.ox;f.y=q-mvDrag.oy;snapMove(f);}
 else if(mvDrag.m==="rot"){let a=Math.atan2(p-f.x,-(q-f.y))*180/Math.PI;const st=e.shiftKey?15:45,n=Math.round(a/st)*st;if(e.shiftKey||Math.abs(a-n)<3)a=n;f.r=a*Math.PI/180;}
 else f.s=Math.max(.05,mvDrag.s0*Math.hypot(p-f.x,q-f.y)/mvDrag.d0);
 render();
});
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{mvDrag=null;MV.guides=[];render();}));

function overlayMove(){
 const f=MV.f,z=zoom(),pur="#8b3dff";x.save();
 MV.guides.forEach(([k,v])=>{x.strokeStyle="#ff2bd6";x.lineWidth=z;x.beginPath();
  if(k==="v"){x.moveTo(v,0);x.lineTo(v,H);}else{x.moveTo(0,v);x.lineTo(W,v);}x.stroke();});
 const cs=corners(f),rh=rotH(f);x.strokeStyle=pur;x.lineWidth=1.5*z;
 x.beginPath();cs.forEach((a,i)=>i?x.lineTo(a[0],a[1]):x.moveTo(a[0],a[1]));x.closePath();x.stroke();
 const top=[(cs[0][0]+cs[1][0])/2,(cs[0][1]+cs[1][1])/2];
 x.beginPath();x.moveTo(top[0],top[1]);x.lineTo(rh[0],rh[1]);x.stroke();
 x.fillStyle="#fff";cs.forEach(a=>{x.beginPath();x.arc(a[0],a[1],5*z,0,7);x.fill();x.stroke();});
 x.beginPath();x.arc(rh[0],rh[1],6*z,0,7);x.fill();x.stroke();
 if(mvDrag&&mvDrag.m==="rot"){
  const a=((Math.round(f.r*180/Math.PI)%360)+360)%360+"°",ty=Math.max(16*z,rh[1]-22*z);
  x.font=`bold ${13*z}px sans-serif`;const w=x.measureText(a).width+14*z;
  x.fillStyle=pur;x.fillRect(rh[0]-w/2,ty-10*z,w,20*z);x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.fillText(a,rh[0],ty);}
 x.restore();
}

/* (Cabelos → js/cabelos.js · Ações prontas → js/animacao.js) */

/* ================= 4) OSSOS (estilo Pivot Animator) ================= */
const RG={};let RD=null;
const BODY=[["Quadril",-1,.5,.55],["Pescoço",0,.5,.2],["Cabeça",1,.5,.04],["Ombro esq.",1,.38,.22],["Cotovelo esq.",3,.27,.4],["Mão esq.",4,.2,.58],
 ["Ombro dir.",1,.62,.22],["Cotovelo dir.",6,.73,.4],["Mão dir.",7,.8,.58],["Joelho esq.",0,.42,.78],["Pé esq.",9,.4,.98],["Joelho dir.",0,.58,.78],["Pé dir.",11,.6,.98]];
const rg=()=>RG[li]||(RG[li]={J:[],sel:-1,parts:null,guide:true,bb:null,skip:new Set()});
function nextSlot(r){const have=new Set(r.J.map(j=>j.s));
 return BODY.findIndex((b,i)=>!have.has(i)&&!r.skip.has(i)&&(b[1]<0||have.has(b[1])));}
function bodyBox(){
 const d=activeCanvas().getContext("2d").getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;
 for(let i=0;i<W*H;i++)if(d[i*4+3]>8){const px=i%W,py=(i/W)|0;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;}
 return x1<0?[W*.3,H*.1,W*.4,H*.8]:[x0,y0,x1-x0,y1-y0];}
function overlayGhost(r){
 const z=zoom(),[bx,by,bw,bh]=r.bb,nx=nextSlot(r),pos=BODY.map(b=>[bx+b[2]*bw,by+b[3]*bh]),have=new Set(r.J.map(j=>j.s));
 x.save();x.lineWidth=1.5*z;x.strokeStyle="rgba(31,111,209,.5)";x.setLineDash([5*z,4*z]);
 BODY.forEach((b,i)=>{if(b[1]<0)return;x.beginPath();x.moveTo(pos[b[1]][0],pos[b[1]][1]);x.lineTo(pos[i][0],pos[i][1]);x.stroke();});
 x.font=`${11*z}px sans-serif`;x.textBaseline="middle";
 BODY.forEach((b,i)=>{if(have.has(i)||r.skip.has(i))return;const on=i===nx;
  x.setLineDash(on?[]:[3*z,3*z]);x.lineWidth=(on?2.5:1.5)*z;x.strokeStyle=on?"#ff9a2e":"rgba(31,111,209,.7)";
  x.beginPath();x.arc(pos[i][0],pos[i][1],(on?9:6)*z,0,7);x.stroke();
  x.fillStyle=on?"#c25a00":"rgba(31,111,209,.9)";x.fillText(b[0],pos[i][0]+12*z,pos[i][1]);});
 x.restore();}
function getPose(f,l){for(let i=f;i>=0;i--){const p=F[i].pose&&F[i].pose[l];if(p)return p;}return null;}
function posed(r,pose){
 const P=[],A=[];
 r.J.forEach((J,j)=>{
  if(J.p<0){P[j]=[J.x+(pose?pose.t[0]:0),J.y+(pose?pose.t[1]:0)];A[j]=0;return;}
  A[j]=A[J.p]+(pose?pose.a[j]:0);const q=r.J[J.p],dx=J.x-q.x,dy=J.y-q.y,c=Math.cos(A[j]),s=Math.sin(A[j]);
  P[j]=[P[J.p][0]+dx*c-dy*s,P[J.p][1]+dx*s+dy*c];});
 return{P,A};
}
function skin(r){
 const d=activeCanvas().getContext("2d").getImageData(0,0,W,H).data;
 const outs=r.J.map(J=>J.p<0?null:new ImageData(W,H)),segs=r.J.map(J=>J.p<0?null:[r.J[J.p],J]);
 const ink=(a,b)=>{a|=0;b|=0;return a>=0&&b>=0&&a<W&&b<H&&d[(b*W+a)*4+3]>40;};
 const adj=(a,b)=>r.J[a].p===r.J[b].p||r.J[a].p===b||r.J[b].p===a;
 const cost=(px,py,s)=>{const a=s[0],b=s[1],vx=b.x-a.x,vy=b.y-a.y,t=Math.max(0,Math.min(1,((px-a.x)*vx+(py-a.y)*vy)/(vx*vx+vy*vy||1)));
  const cx=a.x+t*vx,cy=a.y+t*vy,dist=Math.hypot(px-cx,py-cy),n=Math.min(40,Math.ceil(dist/3));let cr=0,prev=true;
  for(let k=1;k<=n;k++){const u=k/n,on=ink(px+(cx-px)*u,py+(cy-py)*u);if(on&&!prev)cr++;prev=on;}
  return dist*(1+1.5*cr);};
 for(let i=0;i<W*H;i++){
  if(!d[i*4+3])continue;const px=i%W,py=(i/W)|0;let b=-1,b2=-1,c1=1e18,c2=1e18;
  segs.forEach((s,j)=>{if(!s)return;const c=cost(px,py,s);if(c<c1){c2=c1;b2=b;c1=c;b=j;}else if(c<c2){c2=c;b2=j;}});
  const put=j=>{const o=outs[j].data;o[i*4]=d[i*4];o[i*4+1]=d[i*4+1];o[i*4+2]=d[i*4+2];o[i*4+3]=d[i*4+3];};
  put(b);if(b2>=0&&c2-c1<4&&adj(b,b2))put(b2);
 }
 r.parts=outs.map(o=>{if(!o)return null;const c=mk();c.getContext("2d").putImageData(o,0,0);return c;});
}
function bake(r){
 const{P,A}=posed(r,getPose(cur,li)),c=activeCanvas().getContext("2d");
 c.globalCompositeOperation="source-over";c.clearRect(0,0,W,H);
 if(r.vector){
  c.save();
  c.strokeStyle = r.color || "#222222";
  c.fillStyle = "#ffffff";
  c.lineWidth = r.lineWidth || 7;
  c.lineCap = "round";
  c.lineJoin = "round";

  let headInfo = null;

  // 1) Desenha o corpo e a cabeça primeiro
  r.J.forEach((J,j)=>{
   if(J.p<0 || J.shape==="none") return;
   const p0 = P[J.p], p1 = P[j];
   if(J.shape==="head"){
    const rad = Math.hypot(p1[0]-p0[0], p1[1]-p0[1]) / 2;
    const hcx = (p0[0]+p1[0])/2, hcy = (p0[1]+p1[1])/2;
    const headAngle = Math.atan2(p1[1]-p0[1], p1[0]-p0[0]) + Math.PI/2;
    c.beginPath();
    c.arc(hcx, hcy, rad, 0, Math.PI*2);
    c.fill();
    c.stroke();
    headInfo = {hcx, hcy, rad, headAngle};
   }else{
    c.beginPath();
    c.moveTo(p0[0], p0[1]);
    c.lineTo(p1[0], p1[1]);
    c.stroke();
   }
  });

  // 2) Olhos acompanham a rotação da cabeça e ficam atrás da franja.
  if(headInfo && r.eyeStyle){
   drawEyesOnHead(c, r.eyeStyle, headInfo.hcx, headInfo.hcy, headInfo.rad, headInfo.headAngle, r.eyeColor || "#202020", r.lineWidth || 2);
  }
  // 3) Cabelo é desenhado por último, na frente do rosto.
  if(headInfo && r.hairStyle && r.hairStyle !== "none"){
   drawHairOnHead(c, r.hairStyle, headInfo.hcx, headInfo.hcy, headInfo.rad, headInfo.headAngle, r.hairColor || "#1b1b1b", r.lineWidth || 7);
  }

  // 4) Acessórios hierárquicos: filhos de uma junta (ou de outro acessório) herdam sua translação e rotação.
  if(r.cena&&!r.cena.vazia)r.cena.desenhar(c,resolverJunta(P,A));

  c.restore();
  return;
 }
 r.J.forEach((J,j)=>{if(J.p<0)return;const q=r.J[J.p];c.save();c.translate(P[J.p][0],P[J.p][1]);c.rotate(A[j]);c.translate(-q.x,-q.y);c.drawImage(r.parts[j],0,0);c.restore();});
}
const jointPos=r=>r.parts?posed(r,getPose(cur,li)).P:r.J.map(J=>[J.x,J.y]);

cv.addEventListener("pointerdown",e=>{
 if(tool!=="bone"||playing||!LM[li].v||LM[li].lock)return;e.preventDefault();
 const r=rg(),[p,q]=pt(e);let k=-1,kd=9*zoom();RD=null;
 jointPos(r).forEach((a,j)=>{const dd=Math.hypot(p-a[0],q-a[1]);if(dd<kd){kd=dd;k=j;}});
 if(r.parts){
  if(k<0)return;ensureKey();snap();
  const prev=getPose(cur,li),own=F[cur].pose&&F[cur].pose[li];
  undo[undo.length-1].pose={f:cur,l:li,prev:own?{a:own.a.slice(),t:own.t.slice()}:null};
  F[cur].pose=F[cur].pose||{};
  F[cur].pose[li]=own||{a:prev?prev.a.slice():r.J.map(()=>0),t:prev?prev.t.slice():[0,0]};
  RD={j:k};
 }else if(k>=0){r.sel=k;RD={j:k};}
 else{
  let par=r.sel>=0?r.sel:(r.J.length?0:-1),sl;
  if(r.guide){sl=nextSlot(r);if(sl<0)return;par=BODY[sl][1]<0?-1:r.J.findIndex(j=>j.s===BODY[sl][1]);}
  r.J.push({x:p,y:q,p:par,s:sl});r.sel=r.J.length-1;rigUI();}
 if(RD)cv.setPointerCapture(e.pointerId);render();
});
cv.addEventListener("pointermove",e=>{
 if(tool!=="bone"||!RD)return;const r=rg(),[p,q]=pt(e),J=r.J[RD.j];
 if(!r.parts){J.x=p;J.y=q;render();return;}
 const ps=F[cur].pose[li];
 if(J.p<0)ps.t=[p-J.x,q-J.y];
 else{const{P,A}=posed(r,ps),Q=r.J[J.p];
  ps.a[RD.j]=Math.atan2(q-P[J.p][1],p-P[J.p][0])-Math.atan2(J.y-Q.y,J.x-Q.x)-A[J.p];}
 bake(r);dirty();
});
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{RD=null;}));

function overlayRig(){
 const r=RG[li];if(!r)return;if(r.guide&&!r.parts&&r.bb)overlayGhost(r);if(!r.J.length)return;const z=zoom(),P=jointPos(r);x.save();
 x.strokeStyle="#4da3ff";x.lineWidth=3*z;x.lineCap="round";
 r.J.forEach((J,j)=>{if(J.p<0)return;x.beginPath();x.moveTo(P[J.p][0],P[J.p][1]);x.lineTo(P[j][0],P[j][1]);x.stroke();});
 P.forEach((a,j)=>{x.beginPath();x.arc(a[0],a[1],6*z,0,7);x.fillStyle=j===r.sel?"#ff9a2e":"#fff";x.fill();x.lineWidth=2*z;x.strokeStyle="#1f6fd1";x.stroke();
  const sl=r.J[j].s;if(sl!==undefined){x.font=`${11*z}px sans-serif`;x.textBaseline="middle";x.fillStyle="#1f6fd1";x.fillText(BODY[sl][0],a[0]+10*z,a[1]);}});
 x.restore();
}

/* ---------- Barra do Esqueleto, Cabelos e Animações Prontas ---------- */
const bar=document.createElement("div");
bar.id="rig-bar";
const hairOptions = Object.entries(HAIR_STYLES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("");
const accOptions = Object.entries(GeradorFormas.TIPOS).map(([k,v])=>`<option value="forma:${k}">${v}</option>`).join("")
 + Object.entries(HAIR_STYLES).filter(([k])=>k!=="none").map(([k,v])=>`<option value="cabelo:${k}">${v}</option>`).join("");
const animOptions = Object.entries(ANIM_PRESETS).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join("");

bar.innerHTML=`
 <span id="rigHint"></span>
 <button class="kr-btn accent-orange" id="rigPivot" title="Inserir boneco articulado vetorial pronto (estilo Pivot Animator)">🤸+ Boneco Pivot</button>
 <button class="kr-btn on" id="rigGuide" title="Mostra o corpo-modelo e pede os pontos na ordem certa">👤 Guia</button>
 <button class="kr-btn" id="rigSkip" title="Pular o ponto atual">⏭ Pular</button>
 <button class="kr-btn" id="rigFit" title="Reajustar o modelo ao desenho atual">↻ Reajustar</button>
 <button class="kr-btn on" id="rigFix">✔ Fixar</button>
 <span id="rigVectorCtrls" style="display:none;align-items:center;gap:4px;flex-wrap:wrap">
  <span class="kr-sep" style="height:16px"></span>
  <label style="display:inline-flex;align-items:center;gap:3px" title="Cabelo sempre na frente da cabeça">
   <span>💇 Cabelo:</span>
   <select id="rigHairSel">${hairOptions}</select>
   <input type="color" id="rigHairColor" value="#1b1b1b" title="Cor do cabelo">
  </label>
  <label style="display:inline-flex;align-items:center;gap:3px" title="Estilo dos olhos do boneco">
   <span>👁️ Olhos:</span><select id="rigEyeSel">${Object.entries(EYE_STYLES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
   <input type="color" id="rigEyeColor" value="#202020" title="Cor dos olhos">
  </label>
  <span class="kr-sep" style="height:16px"></span>
  <label style="display:inline-flex;align-items:center;gap:3px" title="Pacote de animações automáticas">
   <span>🎬 Ação:</span>
   <select id="rigAnimSel">${animOptions}</select>
   <button class="kr-btn accent-orange" id="rigApplyAnim" title="Gerar quadros-chave da animação escolhida">▶ Aplicar</button>
  </label>
  <span class="kr-sep" style="height:16px"></span>
  <span style="display:inline-flex;align-items:center;gap:3px" title="Forma ou cabelo preso a uma junta (ou a outro acessório): acompanha o movimento do pai">
   <span>🔗 Acessório:</span><select id="rigAccType">${accOptions}</select>
   <span>Pai:</span><select id="rigAccParent"></select>
   <button class="kr-btn accent-orange" id="rigAccAdd" title="Anexar ao pai escolhido">＋ Anexar</button>
  </span>
  <span id="rigAccEdit" style="display:none;align-items:center;gap:3px" title="Editar um acessório já anexado">
   <select id="rigAccSel"></select><span>↻</span>
   <input type="range" id="rigAccRot" min="-180" max="180" value="0" style="width:70px;accent-color:#e88c2a" title="Rotação local — os filhos dele acompanham">
   <button class="kr-btn" id="rigAccDel" title="Remover o acessório e seus filhos">🗑️</button>
  </span>
 </span>
 <button class="kr-btn" id="rigDel" title="Remover esqueleto">🗑️</button>
`;
$("stage").style.position="relative";$("stage").appendChild(bar);

function rigUI(){
 const r=tool==="bone"?rg():RG[li],on=r&&r.parts,isVec=!!(r&&r.vector);
 bar.style.display=tool==="bone"?"flex":"none";
 if(r&&r.guide&&!on&&!r.bb)r.bb=bodyBox();
 const nx=r&&r.guide&&!on?nextSlot(r):-1;
 $("rigFix").style.display=on?"none":"";
 $("rigDel").style.display=(r&&r.J.length)?"":"none";
 ["rigPivot","rigGuide","rigSkip","rigFit"].forEach(id=>$(id).style.display=on?"none":"");
 $("rigGuide").classList.toggle("on",!!(r&&r.guide));

 const vecBox = $("rigVectorCtrls");
 vecBox.style.display = (on && isVec) ? "inline-flex" : "none";
 if(on && isVec){
  $("rigHairSel").value = r.hairStyle || "none";
  $("rigHairColor").value = r.hairColor || "#1b1b1b";
  $("rigEyeSel").value = r.eyeStyle || "classico";
  $("rigEyeColor").value = r.eyeColor || "#202020";
  rigAccRefresh(r);
 }

 $("rigHint").textContent=on
  ? (isVec ? "Arraste as juntas ou aplique uma ação:" : "Arraste um ponto para dobrar o osso.")
  : (r&&r.guide?(nx>=0?`Clique: ${BODY[nx][0]}`:"Pronto! Clique em Fixar.")
  :"Clique para criar pontos.");
}

$("rigHairSel").onchange=(e)=>{
 const r = RG[li];
 if(r && r.vector){
  ensureKey(); snap();
  r.hairStyle = e.target.value;
  rebakeRig(r);
 }
};
$("rigHairColor").oninput=(e)=>{
 const r = RG[li];
 if(r && r.vector){r.hairColor = e.target.value;rebakeRig(r);}
};
$("rigEyeSel").onchange=e=>{const r=RG[li];if(r&&r.vector){ensureKey();snap();r.eyeStyle=e.target.value;rebakeRig(r);}};
$("rigEyeColor").oninput=e=>{const r=RG[li];if(r&&r.vector){r.eyeColor=e.target.value;rebakeRig(r);}};
$("rigApplyAnim").onclick=()=>{
 const animKey = $("rigAnimSel").value;
 applyPresetAnimation(animKey, true);
};

/* ---------- ACESSÓRIOS HIERÁRQUICOS (hierarquia.js) ----------
   Cada boneco vetorial tem r.cena (ArvoreCena). Raízes ficam ancoradas a uma junta; filhos ficam presos a
   outro acessório. bake() redesenha tudo a cada pose, então o acessório acompanha o movimento sozinho. */
const cenaDe=r=>r.cena||(r.cena=new ArvoreCena());
// Matriz da junta j na pose atual: translação P[j] + rotação acumulada A[j] (vindos de posed()).
const resolverJunta=(P,A)=>j=>P[j]?Matriz2D.daJunta(P[j][0],P[j][1],A[j]):Matriz2D.identidade();
const nomeJunta=(r,j)=>{const sl=r.J[j].s;return(sl!==undefined&&BODY[sl])?BODY[sl][0]:"Junta "+j;};
// Deslocamento inicial (no sistema de repouso da junta): cabelo no centro da cabeça; o resto, além da ponta do osso.
function offsetPadrao(r,j,tam,cabelo){
 const J=r.J[j],pj=r.J[J.p];
 if(!pj)return[0,-tam];
 if(cabelo&&J.shape==="head")return[(pj.x-J.x)/2,(pj.y-J.y)/2];
 const dx=J.x-pj.x,dy=J.y-pj.y,d=Math.hypot(dx,dy)||1;return[dx/d*tam*.9,dy/d*tam*.9];}
function rigAccRefresh(r){
 const pSel=$("rigAccParent"),aSel=$("rigAccSel"),pv=pSel.value,av=aSel.value,arv=cenaDe(r);
 pSel.innerHTML=r.J.map((J,j)=>`<option value="j:${j}">${esc(nomeJunta(r,j))}</option>`).join("")
  +[...arv.todos()].map(n=>`<option value="n:${n.id}">↳ ${n.nome}</option>`).join("");
 aSel.innerHTML=[...arv.todos()].map(n=>`<option value="${esc(n.id)}">${esc(n.nome)}</option>`).join("");
 if([...pSel.options].some(o=>o.value===pv))pSel.value=pv;else pSel.value="j:"+Math.min(2,r.J.length-1);
 if([...aSel.options].some(o=>o.value===av))aSel.value=av;
 const n=arv.buscar(aSel.value);
 $("rigAccEdit").style.display=n?"inline-flex":"none";
 if(n)$("rigAccRot").value=Math.round(n.rotacao*180/Math.PI);
}
$("rigAccAdd").onclick=()=>{
 const r=RG[li];if(!r||!r.vector)return;
 const[tipo,nome]=$("rigAccType").value.split(":"),[kp,idp]=$("rigAccParent").value.split(":"),arv=cenaDe(r);
 const tam=Math.round(+$("shapeSize").value*.5),rotulo=(tipo==="forma"?GeradorFormas.TIPOS:HAIR_STYLES)[nome];
 const no=tipo==="forma"
  ?NoCena.deForma(nome,{tamanho:tam,cor:S.color,espessura:Math.max(1,Math.round(S.size/2)),preencher:$("shapeFill").checked,opacidade:S.opacity/100,pontas:+$("shapePts").value})
  :NoCena.deCabelo(nome,S.hairColor,(r.lineWidth||7)*2.4);
 no.nome=`${rotulo.replace(/^\S+\s/,"")} #${[...arv.todos()].length+1}`;
 ensureKey();
 if(kp==="j"){const[ox,oy]=offsetPadrao(r,+idp,tam,tipo==="cabelo");no.x=ox;no.y=oy;arv.adicionar(no,{junta:+idp});}
 else{const pai=arv.buscar(idp);if(!pai)return;no.x=tam*1.4;arv.adicionar(no,{pai});}
 rebakeRig(r);rigAccRefresh(r);$("rigAccSel").value=no.id;rigAccRefresh(r);
};
$("rigAccSel").onchange=()=>{const r=RG[li];if(r)rigAccRefresh(r);};
$("rigAccRot").oninput=e=>{const r=RG[li],n=r&&cenaDe(r).buscar($("rigAccSel").value);if(!n)return;n.rotacao=e.target.value*Math.PI/180;rebakeRig(r);};
$("rigAccDel").onclick=()=>{const r=RG[li],arv=r&&cenaDe(r),n=arv&&arv.buscar($("rigAccSel").value);if(!n)return;arv.remover(n);rebakeRig(r);rigAccRefresh(r);};

$("rigFix").onclick=()=>{const r=rg();if(r.J.length<2){alert("Crie pelo menos 2 pontos.");return;}
 ensureKey();skin(r);r.sel=-1;rigUI();render();};
$("rigDel").onclick=()=>{delete RG[li];rigUI();render();};
$("rigGuide").onclick=()=>{const r=rg();r.guide=!r.guide;rigUI();render();};
$("rigSkip").onclick=()=>{const r=rg(),sl=nextSlot(r);if(sl>=0)r.skip.add(sl);rigUI();render();};
$("rigFit").onclick=()=>{rg().bb=bodyBox();render();};
$("rigPivot").onclick=()=>{createPivotStickman(W/2, H/2, S.scale/100, S.color);};

/* ---------- Integração com o restante do app ---------- */
const _draw=draw;draw=function(){_draw();
 if(MV.f&&!playing){x.globalAlpha=LM[li].o;drawFloat(x,MV.f);x.globalAlpha=1;overlayMove();}
 if(tool==="bone"&&!playing)overlayRig();};
const _setTool=setTool;setTool=function(t){if(t!=="move")commit();_setTool(t);rigUI();render();};
const _go=go;go=function(i){commit();_go(i);rigUI();};
const _undo=doUndo;doUndo=function(){
 if(MV.f){MV.f=null;MV.guides=[];}
 const u=undo[undo.length-1];
 if(u&&u.pose){const o=u.pose;F[o.f].pose=F[o.f].pose||{};if(o.prev)F[o.f].pose[o.l]=o.prev;else delete F[o.f].pose[o.l];}
 _undo();};
document.addEventListener("click",e=>{if(e.target.closest("#save,#openExport,#play"))commit();},true);
addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 if(isTextEntry(e)||e.ctrlKey||e.metaKey)return;const k=e.key.toLowerCase();
 if(k==="v")setTool("move");if(k==="j")setTool("bone");
 if(k==="escape")commit();
 if(k==="backspace"&&tool==="bone"){const r=RG[li];if(r&&!r.parts&&r.J.length){r.J.pop();r.sel=r.J.length-1;rigUI();render();}}
 if(MV.f&&k==="delete"){MV.f=null;MV.guides=[];dirty();}
});

/* ---------- BONECO ARTICULADO VETORIAL (ESTILO PIVOT ANIMATOR) ---------- */
function createPivotStickman(cx, cy, scale=1, color="#222222", hairStyle="none", hairColor="#1b1b1b"){
 ensureKey();
 snap();
 const s = scale * 1.4 * (H / 600);          // o boneco acompanha a altura da tela (600 = tamanho clássico: sem mudança)
 const J = [
  {x: cx,          y: cy + 16*s, p: -1, s: 0,  shape: "none"}, // 0: Quadril (raiz)
  {x: cx,          y: cy - 32*s, p: 0,  s: 1,  shape: "line"}, // 1: Pescoço (tronco)
  {x: cx,          y: cy - 66*s, p: 1,  s: 2,  shape: "head"}, // 2: Cabeça (círculo)
  {x: cx - 4*s,    y: cy - 28*s, p: 1,  s: 3,  shape: "line"}, // 3: Ombro esq.
  {x: cx - 26*s,   y: cy - 10*s, p: 3,  s: 4,  shape: "line"}, // 4: Cotovelo esq.
  {x: cx - 42*s,   y: cy + 12*s, p: 4,  s: 5,  shape: "line"}, // 5: Mão esq.
  {x: cx + 4*s,    y: cy - 28*s, p: 1,  s: 6,  shape: "line"}, // 6: Ombro dir.
  {x: cx + 26*s,   y: cy - 10*s, p: 6,  s: 7,  shape: "line"}, // 7: Cotovelo dir.
  {x: cx + 42*s,   y: cy + 12*s, p: 7,  s: 8,  shape: "line"}, // 8: Mão dir.
  {x: cx - 18*s,   y: cy + 44*s, p: 0,  s: 9,  shape: "line"}, // 9: Joelho esq.
  {x: cx - 22*s,   y: cy + 74*s, p: 9,  s: 10, shape: "line"}, // 10: Pé esq.
  {x: cx + 18*s,   y: cy + 44*s, p: 0,  s: 11, shape: "line"}, // 11: Joelho dir.
  {x: cx + 22*s,   y: cy + 74*s, p: 11, s: 12, shape: "line"}  // 12: Pé dir.
 ];
 RG[li] = {
  J,
  sel: -1,
  parts: true,
  vector: true,
  color: color || S.color || "#222222",
  lineWidth: Math.max(4, Math.round(7 * s)),
  hairStyle: hairStyle || "none",
  hairColor: hairColor || "#1b1b1b",
  eyeStyle: "classico",
  eyeColor: "#202020",
  guide: false,
  bb: null,
  skip: new Set()
 };
 if(F[cur].pose && F[cur].pose[li]) delete F[cur].pose[li];
 bake(RG[li]);
 dirty();
 setTool("bone");
}

/* ═══════════ 5 · LINHA DO TEMPO ═══════════ */
/* =====================================================================
   timeline.js — Linha do tempo, camadas, quadros-chave, navegação,
   play/pause e papel cebola.
   ===================================================================== */

/* ---------- TIMELINE E CAMADAS ---------- */
function updateTimeline(){
 const namesCol=$("kr-tl-layer-names"), ruler=$("kr-ruler"), tracks=$("kr-tracks");
 namesCol.innerHTML=""; ruler.innerHTML=""; tracks.innerHTML="";
 $("frameNum").value=cur;

 F.forEach((_, i)=>{
  const rc=document.createElement("div");rc.className="kr-r-cell"+(i===cur?" cur":"");rc.textContent=i;rc.onclick=()=>go(i);ruler.appendChild(rc);
 });

 for(let i=LM.length-1; i>=0; i--){
  const m=LM[i],lbl=document.createElement("div");
  lbl.className="kr-track-label"+(i===li?" selected":"");
  lbl.innerHTML=`<span>📌</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.n)}</span><div class="kr-icons"><span class="kr-icon-btn ${m.v?'':'off'}" title="Visibilidade">👁️</span><span class="kr-icon-btn ${m.lock?'':'off'}" title="Bloquear">🔒</span>${i===1?`<span class="kr-icon-btn ${S.onion?'':'off'}" title="Cebola">🧅</span>`:''}</div>`;
  lbl.onclick=(e)=>{
   if(e.target.title==="Visibilidade"){m.v=m.v?0:1;F.forEach(f=>{f.dirty=1;f.t={};});render();updateTimeline();lays();triggerAutoSave();return}
   if(e.target.title==="Bloquear"){m.lock=m.lock?0:1;updateTimeline();lays();triggerAutoSave();return}
   if(e.target.title==="Cebola"){S.onion=!S.onion;$("onionToggle").classList.toggle("active",S.onion);render();updateTimeline();triggerAutoSave();return}
   li=i;updateTimeline();lays();
  };
  namesCol.appendChild(lbl);

  const tr=document.createElement("div");tr.className="kr-t-row";let hasStarted=false;
  F.forEach((f, fIdx)=>{
   if(f.keys[i]) hasStarted=true;
   const cell=document.createElement("div");cell.className="kr-cell";
   if(hasStarted) cell.classList.add("held");
   if(f.keys[i]) cell.classList.add("keyframe");
   if(fIdx===cur) cell.classList.add("cur-col");
   if(fIdx===cur && i===li) cell.classList.add("cur-active");
   cell.onclick=()=>{li=i; go(fIdx)};
   cell.ondblclick=()=>{
    const fr=F[fIdx];
    if(fr.keys[i]){if(fIdx===0)fr.keys[i]=false;else Memoria.descartar(fr,i);}
    else Memoria.nova(fr,i).getContext("2d").clearRect(0,0,W,H);
    F.forEach(q=>{q.dirty=1;q.t={};});updateTimeline();render();triggerAutoSave();};
   tr.appendChild(cell);
  });
  tracks.appendChild(tr);
 }
}

function lays(){
 const B=$("lys");B.innerHTML="";
 const grupos=typeof CamadasAvancadas!=="undefined"?CamadasAvancadas.grupos:new Map();
 const adicionada=new Set();
 const criarItem=(i,indent=false)=>{
  const m=LM[i],d=document.createElement("div");d.className="ly-item"+(i===li?" sel":"");if(indent)d.style.marginLeft="12px";
  d.innerHTML=`<div class="ly-top"><input type="checkbox" ${m.v?"checked":""}><strong style="flex:1;font-size:11px">${esc(m.n)}</strong><span style="cursor:pointer;opacity:${m.lock?1:.3}" title="${m.lock?"Desbloquear":"Bloquear"} camada">🔒</span></div><div class="ly-bot"><span>Op:</span><input type="range" min="0" max="100" value="${Math.round(m.o*100)}" data-padrao="100" title="Opacidade da camada (duplo clique = 100%)" style="flex:1"><span>${Math.round(m.o*100)}%</span></div>`;
  const chk=d.querySelector("input[type=checkbox]"),lck=d.querySelector("span[style*=cursor]"),rng=d.querySelector("input[type=range]"),name=d.querySelector("strong");
  name.title="Duplo clique para renomear";name.ondblclick=e=>{e.stopPropagation();const novo=prompt("Nome da camada:",m.n);if(novo&&novo.trim()){m.n=novo.trim().slice(0,60);lays();updateTimeline();triggerAutoSave();}};
  chk.onchange=e=>{m.v=e.target.checked?1:0;F.forEach(f=>{f.dirty=1;f.t={};});render();updateTimeline();triggerAutoSave();};
  lck.onclick=e=>{e.stopPropagation();m.lock=m.lock?0:1;lays();updateTimeline();triggerAutoSave();};
  rng.oninput=e=>{m.o=e.target.value/100;F.forEach(f=>{f.dirty=1;f.t={};});render();rng.nextElementSibling.textContent=Math.round(m.o*100)+"%";triggerAutoSave();};
  d.onclick=e=>{if(e.target.tagName!=="INPUT"){li=i;lays();updateTimeline();}};
  B.appendChild(d);
 };
 for(const [gid,g] of grupos){
  const members=[];for(let i=LM.length-1;i>=0;i--)if(LM[i].gid===gid){members.push(i);adicionada.add(i);}
  if(!members.length)continue;
  const h=document.createElement("button");h.type="button";h.className="ly-group-head";h.textContent=(g.collapsed?"▸ ":"▾ ")+g.n;h.onclick=()=>{g.collapsed=!g.collapsed;lays();};B.appendChild(h);
  if(!g.collapsed)members.forEach(i=>criarItem(i,true));
 }
 for(let i=LM.length-1;i>=0;i--)if(!adicionada.has(i))criarItem(i,false);
 if(typeof CamadasAvancadas!=="undefined")CamadasAvancadas.renderControles();
}

/* ---------- NAVEGAÇÃO E CRIAÇÃO PROGRESSIVA DE QUADROS ---------- */
function go(i){
 if(i>=F.length){
  while(F.length<=i) F.push(newFrame(false,false));
 }
 cur=Math.max(0,i);
 Memoria.aoMudarQuadro();
 updateTimeline();
 render();
 const curRuler=$("kr-ruler").children[cur];
 if(curRuler) curRuler.scrollIntoView({block:"nearest",inline:"nearest"});
}

function isLayerFrameEmpty(fIdx, layerIdx){
 if(!F[fIdx].keys[layerIdx]) return true;
 const cel = F[fIdx].L[layerIdx];
 if(!cel) return !F[fIdx].Z[layerIdx];   // ainda em PNG: considera que tem desenho (jamais apaga sem ver)
 const d = cel.getContext("2d").getImageData(0,0,W,H).data;
 for(let i=3; i<d.length; i+=4){
  if(d[i] > 8) return false;
 }
 return true;
}

$("addKey").onclick=()=>{
 // Se o quadro atual na camada ativa não tem nada desenhado (ou ainda não é quadro-chave), cria ali mesmo!
 if(isLayerFrameEmpty(cur, li)){
  Memoria.nova(F[cur],li).getContext("2d").clearRect(0,0,W,H);
  F.forEach(f=>{f.dirty=1;f.t={};});
  updateTimeline();
  render();
  triggerAutoSave();
  return;
 }
 // Caso contrário, avança para o próximo quadro e cria um quadro-chave em branco
 const nextIdx = cur + 1;
 if(nextIdx >= F.length){
  for(let k=0; k<12; k++) F.push(newFrame(false,false));
 }
 Memoria.nova(F[nextIdx],li).getContext("2d").clearRect(0,0,W,H);
 F.forEach(f=>{f.dirty=1;f.t={};});
 go(nextIdx);
 triggerAutoSave();
};

$("dupKey").onclick=()=>{
 const nextIdx=cur+1;
 if(nextIdx>=F.length){
  for(let k=0; k<12; k++) F.push(newFrame(false,false));
 }
 const origem=activeCanvas(),destino=Memoria.nova(F[nextIdx],li).getContext("2d");
 destino.clearRect(0,0,W,H);destino.drawImage(origem,0,0);
 F.forEach(f=>{f.dirty=1;f.t={};});
 go(nextIdx);
 triggerAutoSave();
};

$("delKey").onclick=()=>{
 if(cur===0){
  snap();activeCanvas().getContext("2d").clearRect(0,0,W,H);
 }else{
  Memoria.descartar(F[cur],li);
 }
 F.forEach(f=>{f.dirty=1;f.t={};});
 updateTimeline();render();
 triggerAutoSave();
};

$("first").onclick=()=>go(0);
$("last").onclick=()=>{let lastKey=0;F.forEach((f,idx)=>{if(f.keys.some(Boolean))lastKey=idx});go(lastKey);};
$("prev").onclick=()=>go(cur-1);
$("next").onclick=()=>go(cur+1);
$("frameNum").onchange=(e)=>go(parseInt(e.target.value)||0);
$("fpsInput").onchange=(e)=>{S.fps=Math.max(1,Math.min(60,parseInt(e.target.value)||12));triggerAutoSave();};
$("onionToggle").onclick=()=>{S.onion=!S.onion;$("onionToggle").classList.toggle("active",S.onion);render();updateTimeline();triggerAutoSave();};

let lastTime=0;
function tick(t){
 if(!playing)return;
 if(t-lastTime>=1000/S.fps){
  let maxF=0;F.forEach((f,idx)=>{if(f.keys.some(Boolean))maxF=idx});
  const prox=typeof Trilhas!=="undefined"?Trilhas.proximo(cur,maxF):(cur+1)%(Math.max(maxF,1)+1);
  Memoria.prefetch(prox,0,Memoria.JANELA*2,true);
  if(!Memoria.prontoQuadro(prox)){requestAnimationFrame(tick);return;}   // espera o desenho chegar: nada de quadro em branco no meio
  lastTime=t;cur=prox;Memoria.agendarLimpeza(1500);updateTimeline();draw();
 }
 requestAnimationFrame(tick);
}
$("play").onclick=()=>{playing=!playing;$("play").textContent=playing?"⏸":"▶";$("play").classList.toggle("active",!!playing);if(playing)requestAnimationFrame(tick);else render();};
$("stop").onclick=()=>{playing=0;$("play").textContent="▶";$("play").classList.remove("active");go(0);};

/* ═══════════ 6 · EXPORTAÇÃO → js/exportar.js (GIF, PNGs, vídeo quadro a quadro) ═══════════ */

/* ═══════════ 7 · ESTÚDIO ═══════════ */
/* ---------- Vista: zoom, mão (panorâmica) e inversões do quadro ---------- */
const VW={z:1,px:0,py:0,fx:1,fy:1};            // zoom, deslocamento, flip H/V (só visualização)
const stageEl=$("stage");
function applyView(){
 cv.style.transform=`translate(${VW.px}px,${VW.py}px) scale(${VW.z*VW.fx},${VW.z*VW.fy})`;
 $("zoomLabel").textContent=Math.round(VW.z*100)+"%";
 $("flipH").classList.toggle("on",VW.fx<0);$("flipV").classList.toggle("on",VW.fy<0);
}
function zoomAt(cx,cy,f){                       // zoom ancorado no ponto sob o cursor
 const r=stageEl.getBoundingClientRect(),ox=r.left+r.width/2,oy=r.top+r.height/2;
 const base=cv.offsetWidth/W||1,nz=Math.min(Math.max(8,8/base),Math.max(.1,VW.z*f)),k=nz/VW.z;   // em telas grandes (4K) o teto acompanha: até 8 px de tela por px do desenho
 VW.px=(cx-ox)-(cx-ox-VW.px)*k;VW.py=(cy-oy)-(cy-oy-VW.py)*k;VW.z=nz;applyView();
}
function zoomStep(f){const r=stageEl.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,f);}
function fitView(){Object.assign(VW,{z:1,px:0,py:0});applyView();}
function centerView(){VW.px=0;VW.py=0;applyView();}
$("zoomInBtn").onclick=()=>zoomStep(1.25);
$("zoomOutBtn").onclick=()=>zoomStep(1/1.25);
$("fitViewBtn").onclick=fitView;
let pan=null;
stageEl.addEventListener("pointerdown",e=>{
 if(e.target.closest("#rig-bar"))return;
 if(tool==="hand"){pan={x:e.clientX-VW.px,y:e.clientY-VW.py};stageEl.setPointerCapture(e.pointerId);stageEl.classList.add("panning");}
 else if(tool==="zoom")zoomAt(e.clientX,e.clientY,(e.shiftKey||e.altKey)?1/1.25:1.25);
});
stageEl.addEventListener("pointermove",e=>{if(pan){VW.px=e.clientX-pan.x;VW.py=e.clientY-pan.y;applyView();}});
["pointerup","pointercancel"].forEach(n=>stageEl.addEventListener(n,()=>{pan=null;stageEl.classList.remove("panning");}));
stageEl.addEventListener("wheel",e=>{
 e.preventDefault();
 // Delta contínuo para mouse/trackpad; normaliza linhas e páginas sem saltos bruscos.
 const unit=e.deltaMode===1?16:e.deltaMode===2?Math.max( stageEl.clientHeight, 240):1;
 const delta=Math.max(-180,Math.min(180,e.deltaY*unit));
 zoomAt(e.clientX,e.clientY,Math.exp(-delta*.0022));
},{passive:false});
$("flipH").onclick=()=>{VW.fx*=-1;applyView();};
$("flipV").onclick=()=>{VW.fy*=-1;applyView();};
$("resetView").onclick=()=>{Object.assign(VW,{z:1,px:0,py:0,fx:1,fy:1});applyView();};
document.addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;
 const el=e.target,typing=el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
 if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==="+"||e.key==="="){e.preventDefault();zoomStep(1.25);}
 else if(e.key==="-"||e.key==="_"){e.preventDefault();zoomStep(1/1.25);}
 else if(e.key==="0"){e.preventDefault();fitView();}
});
const fullscreenBtn=$("fullscreenBtn");
function syncFullscreenButton(){
 const active=!!document.fullscreenElement;
 fullscreenBtn.textContent=active?"⛶ Sair Tela Cheia":"⛶ Tela Cheia";
 fullscreenBtn.classList.toggle("on",active);
}
fullscreenBtn.onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:"hide"});
  else throw new Error("A API de tela cheia não é compatível com este navegador.");
 }catch(err){setStatus("● Tela cheia indisponível neste navegador","#e8a85b");}
};
document.addEventListener("fullscreenchange",syncFullscreenButton);

const _setTool2=setTool;
setTool=function(t){_setTool2(t);stageEl.dataset.tool=t;};

/* ---------- Linha, retângulo e círculo (com pré-visualização) ---------- */
let SH=null;
function desenharForma2D(g,s){
 g.save();g.globalCompositeOperation=(g!==x&&LM[li].la)?"source-atop":"source-over";g.globalAlpha=S.opacity/100;
 g.strokeStyle=S.color;g.lineWidth=S.size;g.lineCap=g.lineJoin="round";
 const tracar=()=>{g.beginPath();
  if(tool==="line"){g.moveTo(s.x0,s.y0);g.lineTo(s.x1,s.y1);}
  else if(tool==="rectangle")g.rect(s.x0,s.y0,s.x1-s.x0,s.y1-s.y0);
  else g.ellipse((s.x0+s.x1)/2,(s.y0+s.y1)/2,Math.abs(s.x1-s.x0)/2,Math.abs(s.y1-s.y0)/2,0,0,7);
  g.stroke();};
 tracar();Simetria.aplicar(g,tracar);g.restore();
}
cv.addEventListener("pointerdown",e=>{
 if(playing||!["line","rectangle","circle"].includes(tool)||!LM[li].v||LM[li].lock)return;
 e.preventDefault();const[p,q]=pt(e);SH={x0:p,y0:q,x1:p,y1:q};cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove",e=>{if(!SH)return;[SH.x1,SH.y1]=pt(e);if(tool==="line"&&typeof Guias!=="undefined")Guias.ajustarLinha(SH);render();});
["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{
 if(!SH)return;const s=SH;SH=null;
 if(Math.hypot(s.x1-s.x0,s.y1-s.y0)>=2){ensureKey();snap();desenharForma2D(lc(),s);dirty();}else render();
}));
const _draw2=draw;
draw=function(){_draw2();if(SH&&!playing)desenharForma2D(x,SH);};

/* ---------- Camadas extras (um boneco independente por camada) ---------- */
function addLayer(nome){
 LM.push({n:nome||"Camada "+LM.length,v:1,o:1,lock:0});
 const n=LM.length-1;
 F.forEach(f=>{f.L[n]=null;f.Z[n]=null;f.K[n]=null;f.M[n]=false;f.H[n]=0;f.keys[n]=false;f.dirty=1;f.t={};});
 Memoria.nova(F[0],n);li=n;
 lays();updateTimeline();render();triggerAutoSave();
}
$("addLayer").onclick=()=>addLayer();

/* ---------- Re-renderiza todos os quadros-chave de um boneco (cabelo/cor mudam em toda a animação) ---------- */
async function rebakeRig(r){
 const c0=cur,camada=li;
 for(let i=0;i<F.length;i++){
  const f=F[i];if(!f.keys[camada])continue;
  await Memoria.garantir(i,camada);                    // traz o desenho do PNG, se preciso
  if(!f.L[camada])continue;
  Memoria.emUso.add(f.L[camada]);cur=i;li=camada;bake(r);Memoria.marcar(f,camada);
  if(i%12===11){await Memoria.limpar();}              // devolve memória durante processamentos longos
 }
 Memoria.emUso.clear();cur=c0;li=camada;F.forEach(f=>{f.dirty=1;f.t={};});render();triggerAutoSave();Memoria.agendarLimpeza();
}

/* ---------- Painel lateral: acordeões ---------- */
document.querySelectorAll(".acc-h").forEach(h=>h.onclick=()=>{
 h.classList.toggle("open",$(h.dataset.target).classList.toggle("open"));
});
// Boneco & Ações
document.querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>MotorAnimacao.aplicar(b.dataset.action));
$("novoBoneco").onclick=()=>MotorAnimacao.novoBoneco(true);
// Cabelos (10 estilos)
function aplicarCabelo(tipo){
 S.hair=tipo;const r=RG[li];
 if(MotorAnimacao.temBoneco()){ensureKey();snap();r.hairStyle=tipo;r.hairColor=S.hairColor;rebakeRig(r);rigUI();
  $("hairHint").textContent="Aplicado ao boneco da camada ativa.";}
 else $("hairHint").textContent="Sem boneco na camada ativa — será usado no próximo boneco.";
 triggerAutoSave();
 document.querySelectorAll("#hairList .asset-btn").forEach(b=>b.classList.toggle("on",b.dataset.hair===tipo));
}
Object.entries(GeradorCabelos.ESTILOS).forEach(([k,v])=>{
 const b=document.createElement("button");b.className="asset-btn";b.dataset.hair=k;b.textContent=v;
 b.onclick=()=>aplicarCabelo(k);$("hairList").appendChild(b);
});
function aplicarOlhos(tipo){
 const r=RG[li];if(!MotorAnimacao.temBoneco()){ $("eyeHint").textContent="Crie ou selecione um boneco para aplicar os olhos.";return; }
 ensureKey();snap();r.eyeStyle=tipo;r.eyeColor=$("eyeColor").value||"#202020";rebakeRig(r);rigUI();
 $("eyeHint").textContent="Estilo aplicado: "+EYE_STYLES[tipo];
 document.querySelectorAll("#eyeList .asset-btn").forEach(b=>b.classList.toggle("on",b.dataset.eye===tipo));triggerAutoSave();
}
Object.entries(EYE_STYLES).forEach(([k,v])=>{const b=document.createElement("button");b.className="asset-btn";b.dataset.eye=k;b.textContent=v;b.onclick=()=>aplicarOlhos(k);$("eyeList").appendChild(b);});
$("eyeColor").oninput=e=>{const r=RG[li];if(r&&r.vector){r.eyeColor=e.target.value;rebakeRig(r);triggerAutoSave();}};
$("hairColor").oninput=e=>{
 S.hairColor=e.target.value;
 if(MotorAnimacao.temBoneco()){ensureKey();RG[li].hairColor=S.hairColor;rebakeRig(RG[li]);}
 else triggerAutoSave();
};
// Formas geométricas configuráveis (clique no botão e depois no quadro)
["shapeSize","shapePts"].forEach(id=>$(id).oninput=e=>$(id+"V").textContent=e.target.value);

/* ---------- Cebola: popover de configuração (Antes / Depois) ---------- */
const pop=$("onionPop");
function syncOnion(){$("obN").value=S.ob;$("oaN").value=S.oa;}
$("onionGear").onclick=e=>{e.stopPropagation();pop.classList.toggle("hidden");};
$("onionClose").onclick=()=>pop.classList.add("hidden");
document.addEventListener("click",e=>{if(!pop.classList.contains("hidden")&&!e.target.closest("#onionPop,#onionGear"))pop.classList.add("hidden");});
[["ob","obN"],["oa","oaN"]].forEach(([r,n])=>{
 $(r).addEventListener("input",syncOnion);
 $(n).oninput=e=>{$(r).value=Math.max(0,Math.min(10,+e.target.value||0));$(r).dispatchEvent(new Event("input"));};
});

/* Atalhos consolidados no controlador principal. */
document.addEventListener("DOMContentLoaded",()=>{applyView();syncOnion();stageEl.dataset.tool=tool;});


/* ---------- REDIMENSIONAMENTO DE PAINÉIS, MODO FOCO E PINÇA (MOBILE + PC) ---------- */
(function initResponsiveUI(){
 const leftPanel = $("left-panel");
 const tlBody = $("kr-tl-body");
 const resLeft = $("resizer-left");
 const resTl = $("resizer-tl");
 const btnLeft = $("toggleLeftBtn");
 const btnTl = $("toggleTlBtn");
 const btnFocus = $("focusModeBtn");
 const rail = $("rail");
 const resetWorkspaceBtn = $("resetWorkspaceBtn");
 const LAYOUT_KEYS = ["crivas_left_w", "crivas_tl_h", "crivas_panel_order", "crivas_ui", "crivas_aba"];
 const safeGet = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
 const safeSet = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
 const safeRemove = key => { try { localStorage.removeItem(key); } catch (_) {} };

 const isMobile = () => window.innerWidth <= 820;

 // Restaura tamanhos salvos ou aplica padrões confortáveis
 const savedLeftW = Number(safeGet("crivas_left_w"));
 const savedTlH = Number(safeGet("crivas_tl_h"));
 if (savedLeftW >= 220 && savedLeftW <= 460 && !isMobile()) leftPanel.style.width = savedLeftW + "px";
 if (savedTlH >= 76 && savedTlH <= 360) tlBody.style.height = savedTlH + "px";

 // A ordem das abas é independente da aba ativa e permanece salva entre sessões.
 function restorePanelOrder() {
  let order = []; try { order = JSON.parse(safeGet("crivas_panel_order") || "[]"); } catch (_) {}
  const buttons = [...rail.querySelectorAll(".rail-btn[data-pane]")];
  const byId = new Map(buttons.map(b => [b.dataset.pane, b]));
  order.filter(id => byId.has(id)).forEach(id => rail.insertBefore(byId.get(id), resetWorkspaceBtn));
 }
 restorePanelOrder();

 function syncLayoutButtons(){
  const leftClosed = leftPanel.classList.contains("collapsed");
  const tlClosed = tlBody.classList.contains("collapsed");
  btnLeft.classList.toggle("on", !leftClosed);
  btnTl.classList.toggle("on", !tlClosed);
  btnFocus.classList.toggle("on", leftClosed && tlClosed);
  fit();
 }

 btnLeft.onclick = () => {
  leftPanel.classList.toggle("collapsed");
  syncLayoutButtons();
 };

 btnTl.onclick = () => {
  tlBody.classList.toggle("collapsed");
  syncLayoutButtons();
 };

 btnFocus.onclick = () => {
  const enterFocus = !(leftPanel.classList.contains("collapsed") && tlBody.classList.contains("collapsed"));
  leftPanel.classList.toggle("collapsed", enterFocus);
  tlBody.classList.toggle("collapsed", enterFocus);
  syncLayoutButtons();
 };

 // Arrastar para redimensionar Painel Esquerdo
 let dragLeft = false;
 resLeft.addEventListener("pointerdown", e => {
  e.preventDefault();
  dragLeft = true;
  resLeft.classList.add("dragging");
  resLeft.setPointerCapture(e.pointerId);
  leftPanel.classList.remove("collapsed");
 });
 resLeft.addEventListener("pointermove", e => {
  if (!dragLeft) return;
  const maxW = Math.max(220, Math.min(460, window.innerWidth - 300));
  const newW = Math.max(0, Math.min(maxW, e.clientX));
  if (newW < 55) {
   leftPanel.classList.add("collapsed");
  } else {
   leftPanel.classList.remove("collapsed");
   const width = Math.max(220, newW);
   leftPanel.style.width = width + "px";
   safeSet("crivas_left_w", Math.round(width));
  }
  syncLayoutButtons();
 });
 ["pointerup", "pointercancel"].forEach(ev => resLeft.addEventListener(ev, () => {
  if (dragLeft) { dragLeft = false; resLeft.classList.remove("dragging"); }
 }));

 // Arrastar para redimensionar Linha do Tempo
 let dragTl = false;
 resTl.addEventListener("pointerdown", e => {
  e.preventDefault();
  dragTl = true;
  resTl.classList.add("dragging");
  resTl.setPointerCapture(e.pointerId);
  tlBody.classList.remove("collapsed");
 });
 resTl.addEventListener("pointermove", e => {
  if (!dragTl) return;
  const headerH = $("kr-tl-header").getBoundingClientRect().height || 34;
  const fromBottom = window.innerHeight - e.clientY - headerH;
  const maxH = Math.max(76, Math.min(360, window.innerHeight * 0.55));
  const newH = Math.max(0, Math.min(maxH, fromBottom));
  if (newH < 36) {
   tlBody.classList.add("collapsed");
  } else {
   tlBody.classList.remove("collapsed");
   const height = Math.max(76, newH);
   tlBody.style.height = height + "px";
   safeSet("crivas_tl_h", Math.round(height));
  }
  syncLayoutButtons();
 });
 ["pointerup", "pointercancel"].forEach(ev => resTl.addEventListener(ev, () => {
  if (dragTl) { dragTl = false; resTl.classList.remove("dragging"); }
 }));

 // Reorganização das abas: arraste os painéis no trilho para mudar a ordem.
 let draggedTab = null;
 rail.querySelectorAll(".rail-btn[data-pane]").forEach(tab => {
  tab.draggable = true;
  tab.title = (tab.title || tab.textContent.trim()) + " · Arraste para reorganizar (Alt + ↑/↓ também funciona)";
  tab.setAttribute("aria-keyshortcuts", "Alt+ArrowUp Alt+ArrowDown");
  tab.addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
   if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
   e.preventDefault();
   const peers = [...rail.querySelectorAll(".rail-btn[data-pane]")];
   const i = peers.indexOf(tab), target = peers[i + (e.key === "ArrowUp" ? -1 : 1)];
   if (!target) return;
   rail.insertBefore(tab, e.key === "ArrowUp" ? target : target.nextSibling);
   safeSet("crivas_panel_order", JSON.stringify([...rail.querySelectorAll(".rail-btn[data-pane]")].map(b => b.dataset.pane)));
   tab.focus();
  });
  tab.addEventListener("dragstart", e => {
   draggedTab = tab;
   tab.classList.add("panel-dragging");
   e.dataTransfer.effectAllowed = "move";
   e.dataTransfer.setData("text/plain", tab.dataset.pane);
  });
  tab.addEventListener("dragend", () => {
   tab.classList.remove("panel-dragging");
   rail.querySelectorAll(".rail-btn").forEach(b => b.classList.remove("panel-drop-target"));
   draggedTab = null;
  });
  tab.addEventListener("dragover", e => {
   if (!draggedTab || draggedTab === tab) return;
   e.preventDefault();
   e.dataTransfer.dropEffect = "move";
   tab.classList.add("panel-drop-target");
  });
  tab.addEventListener("dragleave", () => tab.classList.remove("panel-drop-target"));
  tab.addEventListener("drop", e => {
   e.preventDefault();
   tab.classList.remove("panel-drop-target");
   if (!draggedTab || draggedTab === tab) return;
   const r = tab.getBoundingClientRect();
   const before = e.clientY < r.top + r.height / 2;
   rail.insertBefore(draggedTab, before ? tab : tab.nextSibling);
   const order = [...rail.querySelectorAll(".rail-btn[data-pane]")].map(b => b.dataset.pane);
   safeSet("crivas_panel_order", JSON.stringify(order));
  });
 });

 // Restaura um layout previsível sem alterar documentos, camadas ou preferências de desenho.
 resetWorkspaceBtn.addEventListener("click", () => {
  LAYOUT_KEYS.forEach(safeRemove);
  leftPanel.classList.remove("collapsed");
  tlBody.classList.remove("collapsed");
  leftPanel.style.width = isMobile() ? "210px" : "310px";
  tlBody.style.height = "134px";
  const defaults = ["elementos", "texto", "animacao", "camadas"];
  const tabs = new Map([...rail.querySelectorAll(".rail-btn[data-pane]")].map(b => [b.dataset.pane, b]));
  defaults.forEach(id => { if (tabs.has(id)) rail.insertBefore(tabs.get(id), resetWorkspaceBtn); });
  safeSet("crivas_ui", JSON.stringify({ left: false, tl: false }));
  safeSet("crivas_aba", "elementos");
  abrirAba("elementos");
  syncLayoutButtons();
  Aviso.ok("Espaço de trabalho restaurado");
 });

 // Gestos de pinça com 2 dedos no palco para Zoom e Panorâmica no celular/tablet
 const activeTouches = new Map();
 let pinchStartDist = 0, pinchStartZoom = 1, pinchMid = null;
 stageEl.addEventListener("pointerdown", e => {
  if (e.pointerType === "touch") {
   activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
   if (activeTouches.size >= 2) {
    touchPinching = true;
    // Cancela o primeiro toque como traço quando o segundo dedo inicia uma pinça.
    if (dr) {
     dr = 0;
     if (SC && SBASE) {const g=lc();g.clearRect(0,0,W,H);g.drawImage(SBASE,0,0);}
     SC = null;SBASE = null;render();
    }
    if (typeof SH !== "undefined") SH = null;
    const pts = Array.from(activeTouches.values());
    pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    pinchStartZoom = VW.z;
    pinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
   }
  }
 }, true);

 stageEl.addEventListener("pointermove", e => {
  if (e.pointerType === "touch" && activeTouches.has(e.pointerId)) {
   activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
   if (activeTouches.size >= 2 && pinchMid) {
    e.preventDefault();
    const pts = Array.from(activeTouches.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    const targetZoom = Math.min(8, Math.max(0.25, pinchStartZoom * (dist / pinchStartDist)));
    const factor = targetZoom / VW.z;
    zoomAt(mid.x, mid.y, factor);
    VW.px += (mid.x - pinchMid.x);
    VW.py += (mid.y - pinchMid.y);
    pinchMid = mid;
    applyView();
   }
  }
 }, true);

 ["pointerup", "pointercancel"].forEach(ev => stageEl.addEventListener(ev, e => {
  if (e.pointerType === "touch") {
   activeTouches.delete(e.pointerId);
   if (activeTouches.size < 2) {pinchMid = null;touchPinching = false;}
  }
 }, true));

 // No celular, inicia com o painel esquerdo recolhido se a tela for muito estreita (< 600px) para o quadro ficar bem grande
 if (window.innerWidth < 600 && !localStorage.getItem("crivas_init_mobile")) {
  leftPanel.classList.add("collapsed");
  localStorage.setItem("crivas_init_mobile", "1");
 }
 syncLayoutButtons();
})();
