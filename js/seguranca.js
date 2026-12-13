"use strict";
/* =====================================================================
   seguranca.js — carregado ANTES de todo o app.
   · esc(): escapa texto antes de ir para innerHTML (evita injeção de HTML/JS).
   · sanitizarProjeto(): valida e limpa QUALQUER projeto .json (aberto de arquivo ou
     restaurado do navegador) — limites de tamanho, tipos, chaves perigosas,
     URLs suspeitas e imagens que não sejam data:image.
   ===================================================================== */
const esc=s=>String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));

const LIM={frames:2000,camadas:60,texto:2000,nome:40,profundidade:14,lista:6000,arquivoMB:200,imagemMB:30,dataUrlMB:40};
const IMG_DATA=/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const CHAVES_PERIGOSAS=new Set(["__proto__","constructor","prototype"]);
const ESQUEMA_PERIGOSO=/^\s*(javascript|vbscript|file|ftp|https?):/i;
const MODOS_MISTURA=["source-over","multiply","screen","overlay","darken","lighten","color"];
const FONTES_OK=["Arial","Verdana","Trebuchet MS","Georgia","Times New Roman","Courier New","Impact","Comic Sans MS","Brush Script"];

// copia recursivamente descartando o que não é dado simples
function limpar(v,d=0){
 if(d>LIM.profundidade)return null;
 if(typeof v==="string"){
  if(/^\s*data:/i.test(v))return(v.length<=LIM.dataUrlMB*1e6&&IMG_DATA.test(v))?v:"";   // só imagens em base64
  if(ESQUEMA_PERIGOSO.test(v))return"";                                                 // nada de javascript:, http:, file:
  return v.length>LIM.texto?v.slice(0,LIM.texto):v;
 }
 if(typeof v==="number")return Number.isFinite(v)?v:0;
 if(typeof v==="boolean"||v===null)return v;
 if(Array.isArray(v))return v.slice(0,LIM.lista).map(x=>limpar(x,d+1));
 if(v&&typeof v==="object"){const o={};for(const k of Object.keys(v)){if(!CHAVES_PERIGOSAS.has(k))o[k]=limpar(v[k],d+1);}return o;}
 return null;
}
const num=(v,min,max,pad)=>{v=Number(v);return Number.isFinite(v)?Math.min(max,Math.max(min,v)):pad;};
const soInteiros=o=>{const r={};if(o&&typeof o==="object"&&!Array.isArray(o))Object.keys(o).forEach(k=>{if(/^\d{1,3}$/.test(k))r[k]=o[k];});return r;};

function limparTexto(t){
 if(!t||typeof t!=="object")return null;
 return{id:String(t.id||"t"+Math.random().toString(36).slice(2,8)).slice(0,40),x:num(t.x,-1e5,1e5,0),y:num(t.y,-1e5,1e5,0),w:num(t.w,20,5000,300),
  text:String(t.text==null?"":t.text).slice(0,LIM.texto),font:FONTES_OK.includes(t.font)?t.font:"Arial",size:num(t.size,6,500,48),
  color:/^#[0-9a-f]{3,8}$/i.test(t.color)?t.color:"#000000",b:t.b?1:0,i:t.i?1:0,u:t.u?1:0,s:t.s?1:0,up:t.up?1:0,
  al:["left","center","right"].includes(t.al)?t.al:"center",rot:num(t.rot,-100,100,0),op:num(t.op,0,1,1),fx:t.fx?1:0,fy:t.fy?1:0};
}

function limparVetorPath(p){
 if(!p||typeof p!=="object"||!Array.isArray(p.pts))return null;
 const n=(v,a=-1e5,b=1e5)=>{v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):0;};
 const cor=(c,d)=>/^#[0-9a-fA-F]{6}$/.test(c)?c:d;
 const pts=p.pts.slice(0,2000).map(q=>(q&&typeof q==="object")?{x:n(q.x),y:n(q.y),ix:n(q.ix),iy:n(q.iy),ox:n(q.ox),oy:n(q.oy)}:null).filter(Boolean);
 if(!pts.length)return null;
 return{id:String(p.id||"v"+Math.random().toString(36).slice(2,9)).replace(/[^A-Za-z0-9_-]/g,"").slice(0,24)||"v0",pts,closed:!!p.closed,w:n(p.w,0,500),c:cor(p.c,"#000000"),f:p.f?cor(p.f,""):""};
}
function sanitizarProjeto(r){
 if(!r||typeof r!=="object"||Array.isArray(r)||!Array.isArray(r.frames)||!r.frames.length)throw new Error("Arquivo de projeto inválido ou sem quadros.");
 if(r.frames.length>LIM.frames)throw new Error(`Projeto com quadros demais (máximo ${LIM.frames}).`);
 if(Array.isArray(r.meta)&&r.meta.length>LIM.camadas)throw new Error(`Projeto com camadas demais (máximo ${LIM.camadas}).`);
 const c=limpar(r);
 c.projectName=String(c.projectName||"Projeto importado").slice(0,100);
 if(Array.isArray(c.meta)&&c.meta.length){
  c.meta=c.meta.map((m,i)=>{m=(m&&typeof m==="object")?m:{};
   return{n:String(m.n||`Camada ${i+1}`).slice(0,LIM.nome),v:m.v===undefined?1:(m.v?1:0),o:num(m.o===undefined?1:m.o,0,1,1),lock:m.lock?1:0,bm:MODOS_MISTURA.includes(m.bm)?m.bm:"source-over",clip:(m.clip&&i>=2)?1:0,la:m.la?1:0,vec:m.vec?1:0};});
 }else delete c.meta;
 c.frames=c.frames.map(fr=>{fr=(fr&&typeof fr==="object")?fr:{};
  const out={keys:Array.isArray(fr.keys)?fr.keys.slice(0,LIM.camadas).map(Boolean):[],L:Array.isArray(fr.L)?fr.L.slice(0,LIM.camadas).map(u=>(typeof u==="string"&&u)?u:null):[],
   pose:soInteiros(fr.pose),grp:{},tx:{},vx:{}};
  const tx=soInteiros(fr.tx);Object.keys(tx).forEach(l=>{if(Array.isArray(tx[l]))out.tx[l]=tx[l].slice(0,500).map(limparTexto).filter(Boolean);});
  const vx=soInteiros(fr.vx);Object.keys(vx).forEach(l=>{if(Array.isArray(vx[l]))out.vx[l]=vx[l].slice(0,500).map(limparVetorPath).filter(Boolean);});
  const gp=soInteiros(fr.grp);Object.keys(gp).forEach(l=>{if(Array.isArray(gp[l]))out.grp[l]=gp[l].slice(0,200).filter(g=>g&&typeof g.m==="string"&&g.m).map(g=>({id:String(g.id||"g").slice(0,40),m:g.m}));});
  return out;});
 c.rigs=soInteiros(c.rigs);
 c.cur=num(c.cur,0,LIM.frames,0);c.activeLayer=num(c.activeLayer,0,LIM.camadas,1);c.fps=num(c.fps,1,120,12);
 return c;
}
