"use strict";
/* =====================================================================
   painel.js — Painel lateral com trilho de abas e "Elementos" (estilo Canva):
   busca, usados recentemente e categorias. Substitui a antiga biblioteca flutuante.
   ===================================================================== */

/* ---------- Trilho de abas ---------- */
const abas=[...document.querySelectorAll(".rail-btn")];
function abrirAba(id){
 abas.forEach(b=>b.classList.toggle("on",b.dataset.pane===id));
 document.querySelectorAll(".pane").forEach(p=>p.classList.toggle("on",p.id==="pane-"+id));
 const lp=$("left-panel");if(lp.classList.contains("collapsed")){lp.classList.remove("collapsed");fit();}
}
abas.forEach(b=>b.onclick=()=>abrirAba(b.dataset.pane));
const _showWs=showWorkspace;showWorkspace=function(w){
 _showWs(w);
 if(w!=="animation"&&$("pane-animacao").classList.contains("on"))abrirAba("elementos");
};

/* ---------- Elementos ---------- */
const EL={cat:null,q:""};
const CATS=[
 {id:"formas",n:"Formas",ic:"⬟",c:"#14b8a6,#7c3aed"},
 {id:"Símbolos",n:"Símbolos",ic:"❤️",c:"#fb923c,#ef4444"},
 {id:"Ações & Boneco",n:"Bonecos",ic:"🤸",c:"#22c55e,#0ea5e9",anim:1},
 {id:"Cabelos (Frente)",n:"Cabelos",ic:"💇",c:"#a855f7,#ec4899",anim:1},
 {id:"Olhos",n:"Olhos",ic:"👁️",c:"#38bdf8,#6366f1",anim:1},
 {id:"Meus Ativos",n:"Meus ativos",ic:"📁",c:"#3b82f6,#6366f1"},
 {id:"img",n:"Imagens",ic:"🖼️",c:"#f43f5e,#fb923c",acao:()=>imgInput.click()}
];
const recentes=()=>LS.get("crivas_recentes",[]);
const addRecente=id=>LS.set("crivas_recentes",[id,...recentes().filter(i=>i!==id)].slice(0,12));

const miniaturas={};
function thumbForma(k){
 if(miniaturas[k])return miniaturas[k];
 const c=document.createElement("canvas");c.width=c.height=80;
 GeradorFormas.desenhar(c.getContext("2d"),k,40,40,{tamanho:30,cor:"#7c5cff",contorno:"#2b2160",espessura:2,preencher:true,opacidade:1,pontas:5});
 return miniaturas[k]=c.toDataURL();
}
function usarForma(k,rotulo){
 sel={id:"shape-"+k,shape:k,opts:()=>({tamanho:+$("shapeSize").value,cor:S.color,espessura:Math.max(1,Math.round(S.size/2)),
  preencher:$("shapeFill").checked,opacidade:S.opacity/100,pontas:+$("shapePts").value})};
 setTool("stamp");$("shapeHint").textContent="Clique no quadro para posicionar: "+rotulo;
}
function usarAtivo(a){
 // Cabelos da biblioteca são carimbos independentes; não alteram nem criam o boneco.
 sel=a;setTool("stamp");
}
function catalogo(){
 const formas=Object.entries(GeradorFormas.TIPOS).map(([k,v])=>{const nome=v.replace(/^\S+\s/,"");
  return{id:"shape-"+k,name:nome,cat:"formas",thumb:thumbForma(k),use:()=>usarForma(k,nome)};});
 const ativos=lib.map(a=>({id:a.id,name:a.name.replace(/^\S+\s(?=Ação)/,""),cat:a.category,thumb:a.url,del:a.preset?null:a,use:()=>usarAtivo(a)}));
 return[...formas,...ativos];
}
function tile(it){
 const d=document.createElement("div");d.className="as"+(sel&&sel.id===it.id?" sel":"");d.title=it.name;
 const im=document.createElement("img");im.alt="";if(IMG_DATA.test(it.thumb||""))im.src=it.thumb;d.appendChild(im);
 if(it.del){const b=document.createElement("b");b.textContent="×";b.title="Apagar ativo";
  b.onclick=ev=>{ev.stopPropagation();tx("assets","readwrite",s=>s.delete(it.del.id)).then(loadLib);};d.appendChild(b);}
 d.onclick=()=>{addRecente(it.id);it.use();renderElementos();};
 return d;
}
function renderElementos(){
 if(!$("elGrid"))return;
 const cat=CATS.find(c=>c.id===EL.cat),busca=EL.q.trim().toLowerCase(),itens=catalogo();
 const home=!cat&&!busca;
 $("el-home").hidden=!home;$("el-view").hidden=home;
 if(home){
  const rc=$("elRecent");rc.innerHTML="";
  const lista=recentes().map(id=>itens.find(i=>i.id===id)).filter(Boolean);
  lista.forEach(i=>rc.appendChild(tile(i)));
  if(!lista.length)rc.innerHTML='<span class="hint">Os elementos que você usar aparecem aqui.</span>';
  const cs=$("elCats");cs.innerHTML="";
  CATS.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="el-cat"+(c.anim?" animation-only":"");
   b.innerHTML=`<span style="background:linear-gradient(135deg,${c.c})">${c.ic}</span>${c.n}`;
   b.onclick=()=>c.acao?c.acao():(EL.cat=c.id,renderElementos());cs.appendChild(b);});
  return;
 }
 $("elViewTitle").textContent=busca?`Resultados para “${EL.q.trim()}”`:cat.n;
 $("sa").hidden=!(cat&&cat.id==="Meus Ativos");
 $("el-shape-cfg").hidden=!(cat&&cat.id==="formas");
 const g=$("elGrid");g.innerHTML="";
 const sel_=busca?itens.filter(i=>i.name.toLowerCase().includes(busca)||(i.cat||"").toLowerCase().includes(busca)):itens.filter(i=>i.cat===cat.id);
 sel_.forEach(i=>g.appendChild(tile(i)));
 const vazio=$("elEmpty");vazio.hidden=sel_.length>0;
 vazio.textContent=busca?"Nada encontrado.":"Nada aqui ainda. Desenhe algo e use “Salvar camada atual como ativo”.";
}
$("elBack").onclick=()=>{EL.cat=null;EL.q="";$("elSearch").value="";renderElementos();};
$("elSearch").oninput=e=>{EL.q=e.target.value;renderElementos();};
renderElementos();

/* ---------- Painel de exportação flutuante: clicar fora fecha ---------- */
$("export-modal").addEventListener("pointerdown",e=>{if(e.target.id==="export-modal")$("closeExport").click();});
