"use strict";
/* =====================================================================
   cores.js — Editor de cores no estilo do Paint: cores básicas, cores
   personalizadas (inclui as antigas favoritas), mais usadas, seletor
   matiz/saturação/luminosidade e valores RGB.
   API: abrirCores(corInicial, aoConfirmar)
   ===================================================================== */
const CORES_BASICAS=["FF8080","FFFF80","80FF80","00FF80","80FFFF","0080FF","FF80C0","FF80FF",
 "FF0000","FFFF00","80FF00","00FF40","00FFFF","0080C0","8080C0","FF00FF",
 "804040","FF8040","00FF00","008080","004080","8080FF","800040","FF0080",
 "800000","FF8000","008000","008040","0000FF","0000A0","800080","8000FF",
 "400000","804000","004000","004040","000080","000040","400040","400080",
 "000000","808000","808040","808080","408080","C0C0C0","400040","FFFFFF"].map(c=>"#"+c.toLowerCase());
const ANTIGAS_FAVORITAS=["#111827","#f8fafc","#ef4444","#f97316","#facc15","#22c55e","#38bdf8","#8b5cf6","#ec4899"];

const LS={
 get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(_){return d;}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}
};
const hex2rgb=h=>{h=h.replace("#","");if(h.length===3)h=[...h].map(c=>c+c).join("");const n=parseInt(h,16);return[(n>>16)&255,(n>>8)&255,n&255];};
const rgb2hex=(r,g,b)=>"#"+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;
 if(d){s=d/(1-Math.abs(2*l-1));h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360;}
 return[h,s*100,l*100];}
function hsl2rgb(h,s,l){s/=100;l/=100;const c=(1-Math.abs(2*l-1))*s,x1=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const[r,g,b]=h<60?[c,x1,0]:h<120?[x1,c,0]:h<180?[0,c,x1]:h<240?[0,x1,c]:h<300?[x1,0,c]:[c,0,x1];
 return[(r+m)*255,(g+m)*255,(b+m)*255];}

/* ---------- Estatística: cores mais usadas (conta cada traço/forma desenhado) ---------- */
const usoCores=()=>LS.get("crivas_cores_uso",{});
function contarCor(hex){const u=usoCores();hex=hex.toLowerCase();u[hex]=(u[hex]||0)+1;LS.set("crivas_cores_uso",u);}
const maisUsadas=(n=8)=>Object.entries(usoCores()).sort((a,b)=>b[1]-a[1]).slice(0,n).map(e=>e[0]);
document.getElementById("cv").addEventListener("pointerdown",e=>{
 if(e.button===0&&["brush","pencil","line","rectangle","circle","fill","stamp"].includes(tool))contarCor(S.color);
},true);

/* ---------- Cores personalizadas (16 posições; começam com as antigas favoritas) ---------- */
const customCores=()=>{const c=LS.get("crivas_cores_custom",null)||[...ANTIGAS_FAVORITAS];while(c.length<16)c.push(null);return c.slice(0,16);};

/* ---------- Diálogo ---------- */
let CM=null;
function construirCores(){
 const m=document.createElement("div");m.id="color-modal";m.className="kr-modal-overlay";
 m.innerHTML=`<div class="kr-modal-box"><div class="kr-modal-header"><span>Editar Cores</span><button class="kr-btn" id="cmX" aria-label="Fechar">✕</button></div>
 <div class="cm-body">
  <div class="cm-left">
   <span class="cm-title">Cores básicas:</span><div class="cm-grid" id="cmBasic"></div>
   <span class="cm-title">Cores personalizadas:</span><div class="cm-grid" id="cmCustom"></div>
   <span class="cm-title">Mais usadas:</span><div class="cm-grid" id="cmTop"></div>
  </div>
  <div class="cm-right">
   <div class="cm-pick"><div class="cm-sat" id="cmSat"><canvas width="240" height="190"></canvas><i></i></div><div class="cm-lum" id="cmLum"><canvas width="18" height="190"></canvas><i></i></div></div>
   <div class="cm-vals">
    <div class="cm-prev" id="cmPrev"></div>
    <label>Matiz:</label><input id="cmH" type="number" min="0" max="360"><label>Vermelho:</label><input id="cmR" type="number" min="0" max="255">
    <label>Sat:</label><input id="cmS" type="number" min="0" max="100"><label>Verde:</label><input id="cmG" type="number" min="0" max="255">
    <label>Lum:</label><input id="cmL" type="number" min="0" max="100"><label>Azul:</label><input id="cmB" type="number" min="0" max="255">
    <label>Hex:</label><input id="cmHex" class="cm-hex" type="text" maxlength="7">
   </div>
   <button class="kr-btn" id="cmAdd">Adicionar às Cores Personalizadas</button>
  </div>
  <div class="cm-foot"><button class="kr-btn ok" id="cmOk">OK</button><button class="kr-btn" id="cmCancel">Cancelar</button></div>
 </div></div>`;
 document.body.appendChild(m);
 const q=id=>m.querySelector("#"+id),satC=q("cmSat").querySelector("canvas"),lumC=q("cmLum").querySelector("canvas");
 CM={m,q,h:0,s:0,l:0,cb:null,orig:"#000000",custom:[]};
 const paintSat=()=>{const g=satC.getContext("2d"),id=g.createImageData(240,190);
  for(let y=0;y<190;y++)for(let x=0;x<240;x++){const[r,gg,b]=hsl2rgb(x/240*360,100-y/190*100,CM.l),o=(y*240+x)*4;id.data[o]=r;id.data[o+1]=gg;id.data[o+2]=b;id.data[o+3]=255;}
  g.putImageData(id,0,0);};
 const paintLum=()=>{const g=lumC.getContext("2d"),id=g.createImageData(18,190);
  for(let y=0;y<190;y++){const[r,gg,b]=hsl2rgb(CM.h,CM.s,100-y/190*100);for(let x=0;x<18;x++){const o=(y*18+x)*4;id.data[o]=r;id.data[o+1]=gg;id.data[o+2]=b;id.data[o+3]=255;}}
  g.putImageData(id,0,0);};
 CM.sync=(skipFields)=>{
  const[r,g,b]=hsl2rgb(CM.h,CM.s,CM.l),hex=rgb2hex(r,g,b);CM.hex=hex;
  q("cmPrev").style.setProperty("--c",hex);
  q("cmSat").querySelector("i").style.cssText=`left:${CM.h/360*100}%;top:${100-CM.s}%`;
  q("cmLum").querySelector("i").style.top=(100-CM.l)+"%";
  if(!skipFields){q("cmH").value=Math.round(CM.h);q("cmS").value=Math.round(CM.s);q("cmL").value=Math.round(CM.l);
   q("cmR").value=Math.round(r);q("cmG").value=Math.round(g);q("cmB").value=Math.round(b);q("cmHex").value=hex;}
  paintLum();
  m.querySelectorAll(".cm-sw").forEach(s=>s.classList.toggle("sel",s.dataset.c===hex));
 };
 CM.setHex=hex=>{const[r,g,b]=hex2rgb(hex),[h,s,l]=rgb2hsl(r,g,b);CM.h=h;CM.s=s;CM.l=l;paintSat();CM.sync();};
 const drag=(el,fn)=>{el.addEventListener("pointerdown",e=>{el.setPointerCapture(e.pointerId);fn(e);
  const mv=ev=>fn(ev),up=()=>{el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up);};
  el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up);});};
 drag(q("cmSat"),e=>{const r=q("cmSat").getBoundingClientRect();CM.h=Math.max(0,Math.min(359.9,(e.clientX-r.left)/r.width*360));CM.s=Math.max(0,Math.min(100,100-(e.clientY-r.top)/r.height*100));CM.sync();});
 drag(q("cmLum"),e=>{const r=q("cmLum").getBoundingClientRect();CM.l=Math.max(0,Math.min(100,100-(e.clientY-r.top)/r.height*100));paintSat();CM.sync();});
 const fromHSL=()=>{CM.h=+q("cmH").value||0;CM.s=+q("cmS").value||0;CM.l=+q("cmL").value||0;paintSat();CM.sync();};
 ["cmH","cmS","cmL"].forEach(id=>q(id).onchange=fromHSL);
 const fromRGB=()=>CM.setHex(rgb2hex(+q("cmR").value||0,+q("cmG").value||0,+q("cmB").value||0));
 ["cmR","cmG","cmB"].forEach(id=>q(id).onchange=fromRGB);
 q("cmHex").onchange=()=>{const v=q("cmHex").value.trim();if(/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v))CM.setHex(v[0]==="#"?v:"#"+v);};
 const fechar=()=>m.classList.remove("open");
 q("cmX").onclick=q("cmCancel").onclick=fechar;
 m.addEventListener("pointerdown",e=>{if(e.target===m)fechar();});
 q("cmOk").onclick=()=>{const cb=CM.cb;fechar();if(cb)cb(CM.hex);};
 q("cmAdd").onclick=()=>{const c=customCores(),i=c.findIndex(v=>!v);if(i>=0)c[i]=CM.hex;else{c.shift();c.push(CM.hex);}LS.set("crivas_cores_custom",c);preencher();CM.sync(true);};
 addEventListener("keydown",e=>{
 if(document.body && document.body.dataset.workspace==="video")return;if(m.classList.contains("open")){if(e.key==="Escape")fechar();if(e.key==="Enter"&&e.target.tagName!=="BUTTON")q("cmOk").click();}});
}
function swatch(cor,onPick){const b=document.createElement("button");b.type="button";b.className="cm-sw"+(cor?"":" empty");b.dataset.c=cor||"";
 if(cor){b.style.setProperty("--c",cor);b.title=cor;b.onclick=()=>CM.setHex(cor);b.ondblclick=()=>{CM.setHex(cor);CM.q("cmOk").click();};}
 return b;}
function preencher(){
 const grid=(id,list)=>{const el=CM.q(id);el.innerHTML="";list.forEach(c=>el.appendChild(swatch(c)));};
 grid("cmBasic",CORES_BASICAS);grid("cmCustom",customCores());
 const top=maisUsadas(8);while(top.length<8)top.push(null);grid("cmTop",top);
}
function abrirCores(inicial,aoConfirmar){
 if(!CM)construirCores();
 CM.cb=aoConfirmar;CM.orig=inicial||"#000000";preencher();CM.setHex(CM.orig);CM.m.classList.add("open");
}

/* ---------- Botão "Cor" da barra superior ---------- */
const corBtn=document.getElementById("colorBtn"),corInput=document.getElementById("color");
corBtn.onclick=()=>abrirCores(S.color,hex=>{corInput.value=hex;corInput.dispatchEvent(new Event("input"));});
let _corMostrada="";
function syncCorBtn(){if(_corMostrada!==S.color){_corMostrada=S.color;corBtn.style.setProperty("--cur",S.color);}}
const _drawCor=draw;draw=function(){_drawCor();syncCorBtn();};
document.addEventListener("DOMContentLoaded",syncCorBtn);
corInput.addEventListener("input",syncCorBtn);
setInterval(syncCorBtn,400);
