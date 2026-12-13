"use strict";
/* Referências visuais: imagens-guia independentes da arte e das exportações. */
const ReferenciasVisuais = (() => {
 const itens=[]; let ativa=null;
 const uid=()=>"ref"+Math.random().toString(36).slice(2,10);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function desenhar(ctx){
  for(const r of itens){if(!r.visible||!r.img)continue;ctx.save();ctx.globalAlpha=clamp(Number(r.opacity)||.5,0,1);ctx.drawImage(r.img,r.x,r.y,r.w,r.h);ctx.restore();}
 }
 function renderPanel(){
  const box=$("referenceControls");if(!box)return;box.innerHTML="";
  const head=document.createElement("div");head.className="rv-head";
  const add=document.createElement("button");add.type="button";add.textContent="＋ Adicionar imagem";add.onclick=()=>$("referenceFile").click();
  const tip=document.createElement("small");tip.textContent="Imagens-guia ficam fora da arte e das exportações.";head.append(add,tip);box.append(head);
  if(!itens.length){const empty=document.createElement("p");empty.className="rv-empty";empty.textContent="Nenhuma referência adicionada. Importe uma imagem para usar como modelo.";box.append(empty);return;}
  for(const r of itens){
   const card=document.createElement("div");card.className="rv-item"+(r.id===ativa?" selected":"");
   const thumb=document.createElement("img");thumb.src=r.img.src;thumb.alt="";
   const info=document.createElement("button");info.type="button";info.className="rv-name";info.textContent=r.name;info.title="Selecionar referência";info.onclick=()=>{ativa=r.id;renderPanel();};
   const vis=document.createElement("button");vis.type="button";vis.textContent=r.visible?"◉":"○";vis.title=r.visible?"Ocultar":"Mostrar";vis.onclick=()=>{r.visible=!r.visible;renderPanel();renderCanvas();save();};
   const lock=document.createElement("button");lock.type="button";lock.textContent=r.locked?"🔒":"🔓";lock.title=r.locked?"Desbloquear":"Bloquear";lock.onclick=()=>{r.locked=!r.locked;renderPanel();};
   const del=document.createElement("button");del.type="button";del.textContent="×";del.title="Remover referência";del.onclick=()=>{if(!confirm(`Remover a referência “${r.name}”?`))return;const i=itens.indexOf(r);if(i>=0)itens.splice(i,1);if(ativa===r.id)ativa=itens[0]?.id||null;renderPanel();renderCanvas();save();};
   card.append(thumb,info,vis,lock,del);box.append(card);
  }
  const r=itens.find(v=>v.id===ativa);if(!r)return;
  const controls=document.createElement("div");controls.className="rv-edit";
  const field=(label,key,min,max,step=1)=>{const wrap=document.createElement("label");wrap.textContent=label;const input=document.createElement("input");input.type="number";input.disabled=r.locked;input.min=min;input.max=max;input.step=step;input.value=Math.round(r[key]*100)/100;input.onchange=()=>{const oldW=r.w;r[key]=clamp(Number(input.value)||0,min,max);if(key==="w")r.h*=r.w/oldW;renderCanvas();save();};wrap.append(input);controls.append(wrap);};
  field("X", "x",-W*4,W*4);field("Y","y",-H*4,H*4);field("Largura","w",10,W*8);
  const op=document.createElement("label");op.className="rv-opacity";op.textContent=`Transparência ${Math.round(r.opacity*100)}%`;const range=document.createElement("input");range.type="range";range.disabled=r.locked;range.min=5;range.max=100;range.value=Math.round(r.opacity*100);range.oninput=()=>{r.opacity=range.value/100;op.firstChild.textContent=`Transparência ${range.value}%`;renderCanvas();};range.onchange=save;op.append(range);controls.append(op);
  const fit=document.createElement("button");fit.type="button";fit.disabled=r.locked;fit.textContent="Centralizar";fit.onclick=()=>{r.x=(W-r.w)/2;r.y=(H-r.h)/2;renderPanel();renderCanvas();save();};
  const front=document.createElement("button");front.type="button";front.disabled=r.locked;front.textContent="Trazer para frente";front.onclick=()=>{const i=itens.indexOf(r);if(i>=0){itens.splice(i,1);itens.push(r);renderCanvas();save();renderPanel();}};
  controls.append(fit,front);box.append(controls);
 }
 function renderCanvas(){if(typeof render==="function")render();}
 function save(){if(typeof triggerAutoSave==="function")triggerAutoSave();}
 async function adicionar(file){
  if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type))return;
  if(file.size>20*1024*1024){alert("A imagem deve ter no máximo 20 MB.");return;}
  try{const url=URL.createObjectURL(file),img=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=url;});
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>60000000){URL.revokeObjectURL(url);alert("A imagem tem dimensões muito grandes para ser usada como referência.");return;}
   const scale=Math.min(1,W/img.naturalWidth,H/img.naturalHeight),w=Math.max(10,img.naturalWidth*scale),h=Math.max(10,img.naturalHeight*scale);
   const r={id:uid(),name:String(file.name||"Referência").slice(0,80),x:(W-w)/2,y:(H-h)/2,w,h,opacity:.45,visible:true,locked:false,img,blob:null};
   // Normaliza todos os formatos para PNG, garantindo portabilidade no .crivas.
   const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext("2d").drawImage(img,0,0);r.blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));
   URL.revokeObjectURL(url);itens.push(r);ativa=r.id;renderPanel();renderCanvas();save();
  }catch(_){alert("Não foi possível importar essa imagem.");}
 }
 function prepararDados(blobs){return Promise.all(itens.map(async r=>{let blob=r.blob;if(!blob&&r.img){const c=document.createElement("canvas");c.width=r.img.naturalWidth;c.height=r.img.naturalHeight;c.getContext("2d").drawImage(r.img,0,0);blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));}if(!blob)return null;const id=await Memoria.idDeBlob(blob);blobs.set(id,blob);return{id:r.id,name:r.name,image:`img/${id}.png`,x:r.x,y:r.y,w:r.w,opacity:r.opacity,visible:r.visible,locked:r.locked};})).then(a=>a.filter(Boolean));}
 async function carregarDados(data,resolver){itens.length=0;ativa=null;for(const d of Array.isArray(data)?data:[]){try{const b=await Projeto.blobDe(d.image,resolver);if(!b)continue;const url=URL.createObjectURL(b),img=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=url;});URL.revokeObjectURL(url);itens.push({id:String(d.id||uid()),name:String(d.name||"Referência").slice(0,80),x:clamp(Number(d.x)||0,-W*4,W*4),y:clamp(Number(d.y)||0,-H*4,H*4),w:clamp(Number(d.w)||img.naturalWidth,10,W*8),h:0,opacity:clamp(Number(d.opacity??.45),0,1),visible:d.visible!==false,locked:!!d.locked,img,blob:b});}catch(_){}}
  itens.forEach(r=>r.h=r.w*r.img.naturalHeight/r.img.naturalWidth);ativa=itens[0]?.id||null;renderPanel();}
 const file=$("referenceFile");if(file)file.addEventListener("change",()=>{const f=file.files?.[0];if(f)adicionar(f);file.value="";});
 renderPanel();
 return{desenhar,prepararDados,carregarDados,render:renderPanel,get itens(){return itens;}};
})();
