"use strict";
/* Camadas avançadas — grupos lógicos e máscaras alfa não destrutivas. */
const CamadasAvancadas = (() => {
 const grupos = new Map();
 const mascaras = [];
 const cache = new Map();
 const revisoes = [];
 let editarMascara = false;
 const id = () => "g" + Math.random().toString(36).slice(2, 9);
 const invalidar = l => { revisoes[l]=(revisoes[l]||0)+1; for (const k of [...cache.keys()]) if (k.startsWith(l + ":")) cache.delete(k); F.forEach(f => { f.dirty = 1; f.t = {}; }); };
 function garantir(l) { while (mascaras.length <= l) mascaras.push(null); }
 function mascara(l, criar = false) {
  garantir(l);
  if (!mascaras[l] && criar) { const c = mk(), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0,0,W,H); mascaras[l] = c; invalidar(l); }
  return mascaras[l];
 }
 function aplicar(fi,l,base) {
  const m = mascara(l); if (!m) return base;
  const key = l + ":" + fi + ":" + (revisoes[l]||0);
  if (cache.has(key)) return cache.get(key);
  const c = mk(), g = c.getContext("2d"); g.drawImage(base,0,0);
  const md = m.getContext("2d").getImageData(0,0,W,H), img = g.getImageData(0,0,W,H);
  for (let i=0;i<img.data.length;i+=4) { const lum = (md.data[i]*.2126 + md.data[i+1]*.7152 + md.data[i+2]*.0722) / 255; img.data[i+3] = Math.round(img.data[i+3] * lum); }
  g.putImageData(img,0,0); cache.set(key,c); return c;
 }
 function criarGrupo() {
  const nome = prompt("Nome do grupo:", "Grupo de camadas"); if (!nome || !nome.trim()) return;
  const gid = id(); grupos.set(gid,{id:gid,n:nome.trim().slice(0,60),collapsed:false});
  LM[li].gid = gid; lays(); updateTimeline(); triggerAutoSave();
 }
 function moverParaGrupo(l,gid) { if (!LM[l]) return; LM[l].gid = gid || null; invalidar(l); lays(); updateTimeline(); triggerAutoSave(); }
 function renderControles() {
  const box = document.getElementById("layerAdvancedControls"); if (!box) return;
  box.innerHTML = "";
  const row = document.createElement("div"); row.className="la-actions";
  const group = document.createElement("button"); group.textContent="＋ Grupo"; group.title="Criar grupo para a camada ativa"; group.onclick=criarGrupo;
  const ungroup = document.createElement("button"); ungroup.textContent="↗ Soltar"; ungroup.title="Remover a camada ativa do grupo"; ungroup.onclick=()=>moverParaGrupo(li,null);
  const mask = document.createElement("button"); mask.textContent=mascara(li)?"Máscara ✓":"＋ Máscara"; mask.title="Adicionar máscara alfa (Shift+clique para remover)"; mask.onclick=(e)=>{if(e.shiftKey&&mascara(li)){if(!confirm("Remover a máscara desta camada? O desenho original será preservado."))return;mascaras[li]=null;invalidar(li);}else mascara(li,true);renderControles();lays();render();triggerAutoSave();};
  const edit = document.createElement("button"); edit.textContent=editarMascara?"Concluir máscara":"Editar máscara"; edit.disabled=!mascara(li); edit.classList.toggle("on",editarMascara); edit.onclick=()=>{editarMascara=!editarMascara; if(editarMascara){S.color="#000000"; if($("color"))$("color").value="#000000"; setStatus("● Máscara: pinte de preto para ocultar e branco para revelar","#e88c2a");}else setStatus("● Edição da máscara concluída","#7ec699");renderControles();render();};
  row.append(group,ungroup,mask,edit); box.append(row);
  if(LM[li]?.gid&&grupos.has(LM[li].gid)){
   const gr=grupos.get(LM[li].gid),manage=document.createElement("div");manage.className="la-actions";
   const rename=document.createElement("button");rename.textContent="Renomear grupo";rename.onclick=()=>{const n=prompt("Nome do grupo:",gr.n);if(n&&n.trim()){gr.n=n.trim().slice(0,60);lays();}};
   const remove=document.createElement("button");remove.textContent="Excluir grupo";remove.onclick=()=>{if(!confirm("Excluir o grupo? As camadas serão mantidas e ficarão sem grupo."))return;for(const m of LM)if(m.gid===gr.id)m.gid=null;grupos.delete(gr.id);lays();updateTimeline();triggerAutoSave();};
   manage.append(rename,remove);box.append(manage);
  }
  const select=document.createElement("select"); select.title="Atribuir camada ativa a um grupo"; select.innerHTML='<option value="">Sem grupo</option>';
  for(const [gid,g] of grupos){const o=document.createElement("option");o.value=gid;o.textContent=g.n;select.append(o);} select.value=LM[li]?.gid||""; select.onchange=()=>moverParaGrupo(li,select.value); box.append(select);
  if(editarMascara){const hint=document.createElement("small");hint.textContent="Preto oculta · branco revela. Use pincel/lápis e altere a cor para alternar.";box.append(hint);}
 }
 function prepararDados() { return {groups:[...grupos.values()], masks:mascaras.map((m)=>!!m),}; }
 async function salvarMascaras(blobs) { const refs=[]; for(let i=0;i<mascaras.length;i++){const m=mascaras[i];if(!m){refs.push(null);continue;}const b=await Memoria.paraBlob(m);if(!b){refs.push(null);continue;}const idb=await Memoria.idDeBlob(b);blobs.set(idb,b);refs.push(`img/${idb}.png`);}return refs; }
 async function carregarDados(r,resolver) { grupos.clear(); (r.groups||[]).forEach(g=>{if(g&&typeof g.id==="string")grupos.set(g.id,{id:g.id,n:String(g.n||"Grupo").slice(0,60),collapsed:!!g.collapsed});}); mascaras.length=0; for(const ref of (r.masks||[])){if(!ref){mascaras.push(null);continue;}const b=await Projeto.blobDe(ref,resolver);mascaras.push(b?await Memoria.daBlob(b):null);} cache.clear(); revisoes.length=0; }
 function canvasEdicao(l,base){return editarMascara?mascara(l,true)||base:base;}
 function marcarEdicao(l){invalidar(l);}
 function marcarTudo(){for(let i=0;i<LM.length;i++)invalidar(i);}
 function ocultarPorGrupo(l){const gid=LM[l]?.gid; if(!gid)return false; const g=grupos.get(gid);return !!(g&&g.collapsed&&LM.some((m,i)=>i!==l&&m.gid===gid&&i>l));}
 return {aplicar,mascara,canvasEdicao,marcarEdicao,marcarTudo,renderControles,prepararDados,salvarMascaras,carregarDados,ocultarPorGrupo,grupos,mascaras,get editarMascara(){return editarMascara;},isCollapsed(gid){return !!grupos.get(gid)?.collapsed;}};
})();
CamadasAvancadas.renderControles();
