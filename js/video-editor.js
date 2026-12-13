"use strict";
/* =====================================================================
   video-editor.js — Crivas Video Editor
   Editor audiovisual independente: mídia, timeline multifaixa, prévia,
   propriedades, autosave local, pacote de projeto e exportação WebM.
   Não reutiliza o motor de quadros da animação.
   ===================================================================== */
(() => {
 const $ = id => document.getElementById(id);
 const VIDEO_PROJECT_VERSION = 1;
 const DB_NAME = "crivas-video-v1";
 const DB_VERSION = 1;
 const SCALE_DEFAULT = 70;
 const MAX_IMPORT_MB = 1024;
 const MAX_PROJECT_MEDIA = 1800 * 1024 * 1024;
 const TYPES = new Set(["video", "image", "audio"]);
 const makeId = prefix => `${prefix}-${(crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2))}`;
 const clone = value => JSON.parse(JSON.stringify(value));
 const clamp = (n, min, max) => Math.max(min, Math.min(max, Number.isFinite(+n) ? +n : min));
 const fmt = seconds => {
  const s = Math.max(0, Number(seconds) || 0), m = Math.floor(s / 60), sec = s - m * 60;
  return `${String(m).padStart(2,"0")}:${sec.toFixed(2).padStart(5,"0")}`;
 };
 const fmtShort = seconds => {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
 };
 const safeName = name => String(name || "Projeto de vídeo").replace(/[\\/:*?"<>|\x00-\x1f]/g,"-").slice(0,80) || "Projeto-de-video";
 const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

 const dbPromise = new Promise((resolve, reject) => {
  if (!("indexedDB" in window)) { reject(new Error("Este navegador não disponibiliza armazenamento local.")); return; }
  const req = indexedDB.open(DB_NAME, DB_VERSION);
  req.onupgradeneeded = () => {
   const db = req.result;
   if (!db.objectStoreNames.contains("media")) db.createObjectStore("media", { keyPath: "id" });
   if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "key" });
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error || new Error("Não foi possível abrir o banco do editor de vídeo."));
 });
 const dbAction = async (store, mode, action) => {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
   const tx = db.transaction(store, mode), obj = tx.objectStore(store);
   let result;
   try { result = action(obj); } catch (err) { reject(err); return; }
   tx.oncomplete = () => resolve(result && result.result !== undefined ? result.result : result);
   tx.onerror = () => reject(tx.error || new Error("Falha ao acessar o armazenamento do editor."));
   tx.onabort = () => reject(tx.error || new Error("Operação de armazenamento cancelada."));
  });
 };
 const getMedia = id => dbAction("media", "readonly", s => s.get(id));
 const putMedia = record => dbAction("media", "readwrite", s => s.put(record));
 const putProject = record => dbAction("projects", "readwrite", s => s.put(record));
 const getProject = key => dbAction("projects", "readonly", s => s.get(key));

 const defaultTracks = () => [
  { id:"V1", name:"Vídeo principal", type:"visual" },
  { id:"V2", name:"Sobreposição", type:"visual" },
  { id:"T1", name:"Texto", type:"text" },
  { id:"A1", name:"Áudio", type:"audio" }
 ];
 const defaultState = name => ({
  version: VIDEO_PROJECT_VERSION, name: name || "Meu vídeo", width:1920, height:1080, fps:30,
  currentTime:0, zoom:SCALE_DEFAULT, tracks:defaultTracks(), assets:[], clips:[], selectedId:null
 });
 let state = defaultState();
 let initialized = false;
 let urls = new Map();
 let mediaElements = new Map();
 let audioNodes = new Map();
const FONTES = {"Padrão":"'Segoe UI', Arial, sans-serif","Arial":"Arial, Helvetica, sans-serif","Verdana":"Verdana, Geneva, sans-serif","Trebuchet MS":"'Trebuchet MS', sans-serif",
  "Georgia":"Georgia, serif","Times New Roman":"'Times New Roman', Times, serif","Courier New":"'Courier New', monospace",
  "Impact":"Impact, Charcoal, sans-serif","Comic Sans MS":"'Comic Sans MS', cursive","Brush Script":"'Brush Script MT', cursive"};
 const ALINHA = ["left","center","right"], ALINHA_IC = {left:"⇤",center:"↔",right:"⇥"};
 let audioContext = null;
 let captureDestination = null;
 let raf = 0, playAnchor = 0, playStart = 0;
 let exporting = false, recorder = null, exportCancelled = false, exportTimer = 0;
 let saveTimer = 0, dragContext = null, lastSavedAt = 0;
 let dirty = false;
 let textEdit = null, lastTap = null;
 let originalOpenHandler = null;
 let originalSaveHandler = null;

 const allDuration = () => state.clips.reduce((max, c) => Math.max(max, c.start + c.duration), 0);
 const trackById = id => state.tracks.find(t => t.id === id);
 const clipById = id => state.clips.find(c => c.id === id);
 const assetById = id => state.assets.find(a => a.id === id);
 const selectedClip = () => clipById(state.selectedId);
 const pxPerSecond = () => clamp(state.zoom, 30, 140);
 const setStatus = (text, status="ok") => {
  const el = $("veSaveStatus"); if (!el) return;
  el.textContent = text;
  el.classList.toggle("busy", status === "busy");
  el.classList.toggle("error", status === "error");
 };

 function normalizeState(raw) {
  if (!raw || typeof raw !== "object") throw new Error("O projeto de vídeo está vazio ou inválido.");
  const out = defaultState(String(raw.name || "Projeto de vídeo").slice(0,80));
  out.width = clamp(raw.width, 320, 3840); out.height = clamp(raw.height, 320, 3840);
  out.fps = clamp(raw.fps, 12, 60); out.currentTime = Math.max(0, Number(raw.currentTime) || 0);
  out.zoom = clamp(raw.zoom || SCALE_DEFAULT, 30, 140);
  if (Array.isArray(raw.tracks) && raw.tracks.length) {
   out.tracks = raw.tracks.slice(0,16).map((t,i) => ({
    id: String(t.id || `T${i+1}`).slice(0,30), name: String(t.name || `Faixa ${i+1}`).slice(0,50),
    type: ["visual","text","audio"].includes(t.type) ? t.type : "visual"
   }));
  }
  if (Array.isArray(raw.assets)) out.assets = raw.assets.slice(0,1000).filter(a => a && TYPES.has(a.type) && /^[a-zA-Z0-9_-]{4,100}$/.test(String(a.id))).map(a => ({
   id:String(a.id), name:String(a.name || "Mídia").slice(0,180), type:a.type,
   mime:String(a.mime || "application/octet-stream").slice(0,100), size:clamp(a.size,0,MAX_PROJECT_MEDIA), duration:clamp(a.duration || 0,0,86400)
  }));
  const trackIds = new Set(out.tracks.map(t=>t.id));
  if (Array.isArray(raw.clips)) out.clips = raw.clips.slice(0,5000).filter(c => c && trackIds.has(String(c.track)) && ["video","image","audio","text"].includes(c.type)).map(c => ({
   id:/^[a-zA-Z0-9_-]{1,110}$/.test(String(c.id || "")) ? String(c.id) : makeId("clip"), assetId:c.assetId ? String(c.assetId).slice(0,110) : null,
   name:String(c.name || (c.type === "text" ? "Texto" : "Clipe")).slice(0,160), type:c.type, track:String(c.track),
   start:clamp(c.start,0,86400), duration:clamp(c.duration,0.05,86400), sourceStart:clamp(c.sourceStart || 0,0,86400),
   volume:clamp(c.volume === undefined ? 1 : c.volume,0,2), text:String(c.text || "Seu texto aqui").slice(0,3000),
   fontSize:clamp(c.fontSize || 76,10,400), color:/^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#ffffff",
   bold:c.bold !== false, w:clamp(c.w === undefined ? .6 : c.w,.05,1.5), font:FONTES[c.font]?c.font:"Padrão", italic:!!c.italic, underline:!!c.underline, strike:!!c.strike, upper:!!c.upper, align:ALINHA.includes(c.align)?c.align:"center", x:clamp(c.x === undefined ? 0.5 : c.x,0,1), y:clamp(c.y === undefined ? 0.5 : c.y,0,1),
   scale:clamp(c.scale === undefined ? 1 : c.scale,0.05,8), rotation:clamp(c.rotation || 0,-360,360), opacity:clamp(c.opacity === undefined ? 1 : c.opacity,0,1)
  }));
  out.selectedId = out.clips.some(c=>c.id===raw.selectedId) ? raw.selectedId : null;
  return out;
 }

 function fileType(file) {
  const mime = (file.type || "").toLowerCase(), ext = (file.name.split(".").pop() || "").toLowerCase();
  if (mime.startsWith("video/") || ["mp4","webm","mov","m4v","ogv"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["mp3","wav","ogg","m4a","aac","flac"].includes(ext)) return "audio";
  if (mime.startsWith("image/") || ["png","jpg","jpeg","webp","gif","bmp"].includes(ext)) return "image";
  return null;
 }
 function durationFromFile(file, type) {
  if (type === "image") return Promise.resolve(5);
  return new Promise(resolve => {
   const url = URL.createObjectURL(file), el = document.createElement(type === "audio" ? "audio" : "video");
   el.preload = "metadata"; el.src = url;
   const done = value => { URL.revokeObjectURL(url); el.removeAttribute("src"); el.load?.(); resolve(Number.isFinite(value) && value > 0 ? Math.min(value,86400) : 5); };
   el.onloadedmetadata = () => done(el.duration);
   el.onerror = () => done(5);
   setTimeout(() => { if (el.readyState < 1) done(5); }, 12000);
  });
 }
 function makeUrl(assetId, blob) {
  if (urls.has(assetId)) URL.revokeObjectURL(urls.get(assetId));
  const url = URL.createObjectURL(blob); urls.set(assetId,url); return url;
 }
 function releaseMedia() {
  finishTextEdit();
  for (const node of audioNodes.values()) { try { node.source.disconnect(); node.gain.disconnect(); } catch (_) {} }
  for (const el of mediaElements.values()) { try { el.pause?.(); el.removeAttribute?.("src"); el.load?.(); } catch (_) {} }
  mediaElements.clear(); audioNodes.clear();
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
 }
 function elementForClip(clip) {
  if (clip.type === "text") return null;
  if (mediaElements.has(clip.id)) return mediaElements.get(clip.id);
  const asset = assetById(clip.assetId); if (!asset) return null;
  const url = urls.get(asset.id); if (!url) return null;
  let el;
  if (clip.type === "image") {
   el = new Image(); el.decoding = "async"; el.onload = () => drawPreview(); el.onerror = () => drawPreview(); el.src = url;
  } else {
   el = document.createElement(clip.type === "audio" ? "audio" : "video");
   el.preload = "auto"; el.src = url;
   if (clip.type === "video") { el.playsInline = true; el.disablePictureInPicture = true; }
   el.addEventListener("loadedmetadata", () => drawPreview());
   el.addEventListener("loadeddata", () => drawPreview());
   el.addEventListener("seeked", () => { if (!playing()) syncMedia(false); drawPreview(); });
   el.addEventListener("error", () => setStatus(`● Não foi possível decodificar ${asset.name}`,"error"));
  }
  mediaElements.set(clip.id,el);
  return el;
 }
 function ensureAudioGraph(clip, el) {
  if (!el || !["video","audio"].includes(clip.type) || !window.AudioContext && !window.webkitAudioContext) return;
  try {
   const Ctx = window.AudioContext || window.webkitAudioContext;
   if (!audioContext) audioContext = new Ctx();
   if (audioNodes.has(clip.id)) return audioNodes.get(clip.id);
   const source = audioContext.createMediaElementSource(el), gain = audioContext.createGain();
   source.connect(gain); gain.connect(audioContext.destination);
   if (captureDestination) gain.connect(captureDestination);
   const node = {source,gain}; audioNodes.set(clip.id,node); return node;
  } catch (_) { return null; }
 }
 async function ensureCaptureAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext) audioContext = new Ctx();
  if (!captureDestination) captureDestination = audioContext.createMediaStreamDestination();
  for (const clip of state.clips) {
   if (!["video","audio"].includes(clip.type)) continue;
   const el = elementForClip(clip); if (!el) continue;
   const node = ensureAudioGraph(clip,el);
   if (node && !node.captureConnected) { node.gain.connect(captureDestination); node.captureConnected = true; }
  }
  try { await audioContext.resume(); } catch (_) {}
  return captureDestination.stream;
 }

 function markDirty() {
  dirty = true; hasUnsavedChanges = true;
  setStatus("● Salvando alterações…","busy");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => autosalvar().catch(err => setStatus("● Falha no autosalvamento","error")), 700);
 }
 async function autosalvar() {
  const data = clone(state);
  await putProject({key:"autosave", state:data, savedAt:Date.now()});
  lastSavedAt = Date.now(); dirty = false;
  setStatus(`● Backup local ${new Date(lastSavedAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`);
  return true;
 }
 async function ensureStateAssets() {
  const valid = [];
  for (const asset of state.assets) {
   const record = await getMedia(asset.id);
   if (!record || !(record.blob instanceof Blob)) continue;
   makeUrl(asset.id,record.blob); valid.push(asset);
  }
  state.assets = valid;
  state.clips = state.clips.filter(c => c.type === "text" || valid.some(a=>a.id===c.assetId));
 }
 async function restaurarAutosave() {
  const saved = await getProject("autosave");
  if (!saved || !saved.state) return false;
  releaseMedia(); state = normalizeState(saved.state); await ensureStateAssets();
  lastSavedAt = saved.savedAt || 0; dirty = false; currentProjectName = state.name;
  renderAll(); drawPreview(); setStatus("● Projeto de vídeo recuperado");
  return true;
 }
 async function novo(name="Meu vídeo") {
  pause(); releaseMedia(); state = defaultState(name); initialized = true;
  $("veProjectName").value = state.name;
  setResolutionSelect(); renderAll(); drawPreview();
  dirty = false; await autosalvar();
  return state;
 }

 async function importFiles(files) {
  const list = [...files]; if (!list.length) return;
  const acceptable = list.filter(f => fileType(f));
  if (!acceptable.length) { alert("Selecione arquivos de vídeo, áudio ou imagem compatíveis."); return; }
  for (const file of acceptable) {
   if (file.size > MAX_IMPORT_MB * 1024 * 1024) { alert(`${file.name} excede o limite de ${MAX_IMPORT_MB} MB por arquivo.`); continue; }
   const type = fileType(file), duration = await durationFromFile(file,type), id = makeId("media");
   const mime = file.type || (type === "video" ? "video/mp4" : type === "audio" ? "audio/mpeg" : "image/png");
   const asset = {id,name:file.name.slice(0,180),type,mime,size:file.size,duration};
   try {
    await putMedia({id,blob:file,mime,name:asset.name});
    state.assets.push(asset); makeUrl(id,file);
    const track = type === "audio" ? "A1" : "V1";
    const start = state.clips.filter(c=>c.track===track).reduce((max,c)=>Math.max(max,c.start+c.duration),0);
    state.clips.push({id:makeId("clip"),assetId:id,name:asset.name,type,track,start,duration:Math.max(.1,duration),sourceStart:0,volume:1,text:"",fontSize:76,color:"#ffffff",bold:true,x:.5,y:.5,scale:1,rotation:0,opacity:1});
   } catch (err) { alert(`Não foi possível importar ${file.name}: ${err.message}`); }
  }
  if (state.clips.length) state.selectedId = state.clips[state.clips.length-1].id;
  markDirty(); renderAll(); drawPreview();
 }
 function addAssetToTimeline(assetId) {
  const asset = assetById(assetId); if (!asset) return;
  const track = asset.type === "audio" ? "A1" : "V1";
  const start = state.clips.filter(c=>c.track===track).reduce((max,c)=>Math.max(max,c.start+c.duration),0);
  const clip = {id:makeId("clip"),assetId:asset.id,name:asset.name,type:asset.type,track,start,duration:Math.max(.1,asset.duration || 5),sourceStart:0,volume:1,text:"",fontSize:76,color:"#ffffff",bold:true,x:.5,y:.5,scale:1,rotation:0,opacity:1};
  state.clips.push(clip); state.selectedId=clip.id; markDirty(); renderAll(); drawPreview();
 }
 function addText() {
  const track = state.tracks.find(t=>t.type==="text") || state.tracks.find(t=>t.type==="visual");
  if (!track) return;
  const clip = {id:makeId("clip"),assetId:null,name:"Novo texto",type:"text",track:track.id,start:state.currentTime,duration:4,sourceStart:0,volume:1,text:"Seu texto aqui",fontSize:76,color:"#ffffff",bold:true,w:.6,font:"Arial",italic:false,underline:false,strike:false,upper:false,align:"center",x:.5,y:.5,scale:1,rotation:0,opacity:1};
  state.clips.push(clip); state.selectedId=clip.id; markDirty(); renderAll(); drawPreview();
 }
 function addTrack() {
  const visualCount = state.tracks.filter(t=>t.type==="visual").length;
  const type = visualCount < 6 ? "visual" : "audio";
  const prefix = type === "visual" ? "V" : "A";
  const n = state.tracks.filter(t=>t.type===type).length + 1;
  const id = `${prefix}${n}`;
  state.tracks.push({id,name:type === "visual" ? `Vídeo ${n}` : `Áudio ${n}`,type});
  markDirty(); renderTimeline();
 }
 function removeSelected() {
  finishTextEdit();
  const c = selectedClip(); if (!c) return;
  const el = mediaElements.get(c.id); if (el) { try { el.pause?.(); el.removeAttribute?.("src"); el.load?.(); } catch (_) {} mediaElements.delete(c.id); }
  audioNodes.delete(c.id); state.clips = state.clips.filter(x=>x.id!==c.id); state.selectedId=null;
  markDirty(); renderAll(); drawPreview();
 }
 function duplicateSelected() {
  const c = selectedClip(); if (!c) return;
  const copy = {...c,id:makeId("clip"),start:c.start+c.duration+.1,name:`${c.name} cópia`};
  state.clips.push(copy); state.selectedId=copy.id; markDirty(); renderAll(); drawPreview();
 }
 function splitSelected() {
  const c = selectedClip(), time = state.currentTime;
  if (!c) return;
  if (time <= c.start + .05 || time >= c.start + c.duration - .05) {
   setStatus("● Posicione o indicador dentro do clipe para dividir","error"); return;
  }
  const offset = time - c.start;
  const right = {...c,id:makeId("clip"),start:time,duration:c.duration-offset,sourceStart:c.sourceStart+offset,name:`${c.name} (2)`};
  c.duration = offset; state.clips.push(right); state.selectedId=right.id;
  markDirty(); renderAll(); drawPreview();
 }

 function renderMediaList() {
  const list = $("veMediaList"); list.replaceChildren();
  $("veMediaCount").textContent = String(state.assets.length);
  if (!state.assets.length) {
   const empty=document.createElement("div"); empty.className="ve-empty-media";
   empty.innerHTML='<span>▧</span><strong>Sua biblioteca está vazia</strong><small>Importe arquivos para começar a editar.</small>';
   list.appendChild(empty); return;
  }
  for (const asset of state.assets) {
   const item=document.createElement("div"); item.className="ve-media-item";
   const thumb=document.createElement("div"); thumb.className="ve-media-thumb";
   const url=urls.get(asset.id);
   if (asset.type === "image" && url) { const img=document.createElement("img"); img.src=url; img.alt=""; thumb.appendChild(img); }
   else { thumb.textContent=asset.type === "video" ? "▶" : asset.type === "audio" ? "♫" : "▧"; }
   const meta=document.createElement("div"); meta.className="ve-media-meta";
   const name=document.createElement("strong"); name.textContent=asset.name;
   const detail=document.createElement("small"); detail.textContent=`${asset.type === "video" ? "Vídeo" : asset.type === "audio" ? "Áudio" : "Imagem"} · ${asset.duration ? fmtShort(asset.duration) : "—"}`;
   meta.append(name,detail);
   const add=document.createElement("button"); add.type="button"; add.className="ve-media-add"; add.textContent="＋"; add.title="Adicionar à timeline";
   add.addEventListener("click",()=>addAssetToTimeline(asset.id));
   item.append(thumb,meta,add); list.appendChild(item);
  }
 }
 function renderTimeline() {
  const scale=pxPerSecond(), duration=Math.max(10,allDuration()+5), width=Math.ceil(duration*scale);
  const content=$("veTimelineContent"); content.style.width=`${width}px`; content.style.setProperty("--sec-width",`${scale}px`);
  const ruler=$("veRuler"); ruler.replaceChildren();
  const step=duration>180?10:duration>60?5:1;
  for (let t=0;t<=duration;t+=step) {
   const tick=document.createElement("div"); tick.className="ve-ruler-tick"; tick.style.left=`${t*scale}px`; tick.style.width=`${step*scale}px`; tick.textContent=fmtShort(t); ruler.appendChild(tick);
  }
  const labels=$("veTrackLabels"), rows=$("veTrackRows"); labels.replaceChildren(); rows.replaceChildren();
  for (const track of state.tracks) {
   const label=document.createElement("div"); label.className="ve-track-label";
   const strong=document.createElement("strong"); strong.textContent=track.name;
   const small=document.createElement("small"); small.textContent=track.type==="visual"?"VÍDEO / IMAGEM":track.type==="audio"?"SOM":"TEXTO";
   label.append(strong,small); labels.appendChild(label);
   const row=document.createElement("div"); row.className="ve-track-row"; row.dataset.trackId=track.id; row.style.setProperty("--sec-width",`${scale}px`);
   for (const clip of state.clips.filter(c=>c.track===track.id)) {
    const el=document.createElement("div"); el.className=`ve-clip ${clip.type}${clip.id===state.selectedId?" selected":""}`; el.dataset.clipId=clip.id;
    el.style.left=`${clip.start*scale}px`; el.style.width=`${Math.max(18,clip.duration*scale)}px`;
    const icon=document.createElement("span"); icon.className="ve-clip-icon"; icon.textContent=clip.type==="audio"?"♫":clip.type==="text"?"T":clip.type==="image"?"▧":"▶";
    const name=document.createElement("span"); name.className="ve-clip-name"; name.textContent=clip.type==="text"?(clip.text || "Texto"):clip.name;
    const left=document.createElement("i"); left.className="ve-clip-trim left"; left.dataset.edge="left";
    const right=document.createElement("i"); right.className="ve-clip-trim right"; right.dataset.edge="right";
    el.append(icon,name,left,right);
    el.addEventListener("pointerdown",e=>beginClipDrag(e,clip,el));
    el.addEventListener("click",e=>{e.stopPropagation();state.selectedId=clip.id;renderInspector();document.querySelectorAll(".ve-clip").forEach(x=>x.classList.toggle("selected",x.dataset.clipId===clip.id));});
    row.appendChild(el);
   }
   rows.appendChild(row);
  }
  updatePlayhead(); $("veTimelineDuration").textContent=fmtShort(allDuration());
 }
 function beginClipDrag(e, clip, element) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation(); finishTextEdit(); state.selectedId=clip.id; renderInspector();
  document.querySelectorAll(".ve-clip").forEach(x=>x.classList.toggle("selected",x.dataset.clipId===clip.id));
  const edge = e.target && e.target.dataset ? e.target.dataset.edge : null;
  dragContext={clip,element,edge,startX:e.clientX,startY:e.clientY,orig:{start:clip.start,duration:clip.duration,sourceStart:clip.sourceStart,track:clip.track}};
  element.setPointerCapture?.(e.pointerId);
  let moved = false;
  const move = ev => {
   if (!dragContext) return;
   // Ignora o tremor de um clique/toque, para o duplo clique funcionar.
   if (!moved && Math.hypot(ev.clientX-dragContext.startX, ev.clientY-dragContext.startY) < (e.pointerType==="mouse" ? 6 : 10)) return;
   moved = true;
   const d=dragContext, dx=(ev.clientX-d.startX)/pxPerSecond();
   if (d.edge === "left") {
    const minDelta=-d.orig.start, maxDelta=d.orig.duration-.1;
    const delta=clamp(dx,minDelta,maxDelta);
    d.clip.start=d.orig.start+delta; d.clip.sourceStart=d.orig.sourceStart+delta; d.clip.duration=d.orig.duration-delta;
   } else if (d.edge === "right") {
    let maxDur=86400;
    const asset=assetById(d.clip.assetId); if (asset && asset.duration && d.clip.type!=="image") maxDur=Math.max(.1,asset.duration-d.clip.sourceStart);
    d.clip.duration=clamp(d.orig.duration+dx,.1,maxDur);
   } else {
    d.clip.start=Math.max(0,d.orig.start+dx);
    const timelineRect=$("veTrackRows").getBoundingClientRect();
    const rowHeight=43, rowIndex=Math.floor((ev.clientY-timelineRect.top)/rowHeight);
    const target=state.tracks[rowIndex];
    if (target && ((d.clip.type==="audio"&&target.type==="audio")||(d.clip.type==="text"&&target.type==="text")||(["video","image"].includes(d.clip.type)&&target.type==="visual"))) d.clip.track=target.id;
   }
   d.element.style.left=`${d.clip.start*pxPerSecond()}px`; d.element.style.width=`${Math.max(18,d.clip.duration*pxPerSecond())}px`;
   updatePlayhead(); drawPreview();
  };
  const up = ev => {
   window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); window.removeEventListener("pointercancel",up);
   if (!dragContext) return; dragContext=null;
   if (moved) { lastTap=null; markDirty(); renderTimeline(); renderInspector(); drawPreview(); return; }
   if (ev.type !== "pointerup" || clip.type !== "text") { lastTap=null; return; }
   const now=performance.now();
   if (lastTap && lastTap.id===clip.id && now-lastTap.time<500) { lastTap=null; startTextEdit(clip); }
   else lastTap={id:clip.id,time:now};
  };
  window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); window.addEventListener("pointercancel",up);
 }
 function updatePlayhead() {
  const scale=pxPerSecond(), left=state.currentTime*scale;
  $("vePlayhead").style.left=`${left}px`;
  $("veCurrentTime").textContent=fmt(state.currentTime);
  $("veTotalTime").textContent=fmt(allDuration());
 }
 function renderAll() {
  $("veProjectName").value=state.name;
  setResolutionSelect(); renderMediaList(); renderTimeline(); renderInspector();
  $("veZoom").value=state.zoom; $("veZoomValue").textContent=`${state.zoom} px/s`;
  $("vePreviewResolution").textContent=`${state.width} × ${state.height} · ${state.width===state.height?"1:1":state.width>state.height?"16:9":"9:16"}`;
  $("vePreview").width=state.width; $("vePreview").height=state.height;
  $("vePreview").style.aspectRatio=`${state.width}/${state.height}`;
 }
 function setResolutionSelect() {
  const value=`${state.width}x${state.height}`;
  const select=$("veResolution");
  if ([...select.options].some(o=>o.value===value)) select.value=value;
  else select.value="1920x1080";
 }
 function renderInspector() {
  updateTextOverlay();
  const host=$("veInspector"), clip=selectedClip(); host.replaceChildren();
  if (!clip) {
   const empty=document.createElement("div"); empty.className="ve-inspector-empty";
   empty.innerHTML='<span>◫</span><strong>Nenhum clipe selecionado</strong><small>Selecione um clipe na timeline para editar suas propriedades.</small>';
   host.appendChild(empty); return;
  }
  const group=(title)=>{const g=document.createElement("section");g.className="ve-inspector-group";const h=document.createElement("h3");h.textContent=title;g.appendChild(h);host.appendChild(g);return g;};
  const field=(parent,label,key,value,type="number",attrs={})=>{
   const wrap=document.createElement("label");wrap.className="ve-field";wrap.textContent=label;
   const input=document.createElement(type==="textarea"?"textarea":"input");
   if(type!=="textarea")input.type=type;
   if(type==="textarea"){input.rows=4;input.value=value;}else input.value=value;
   Object.entries(attrs).forEach(([k,v])=>input.setAttribute(k,String(v)));
   input.dataset.prop=key;
   input.addEventListener("input",()=>{
    let v=input.value;
    if (type==="number" || type==="range") v=Number(v);
    if (key==="start") clip.start=clamp(v,0,86400);
    else if(key==="duration") clip.duration=clamp(v,.05,86400);
    else if(key==="text") clip.text=String(v).slice(0,3000);
    else if(key==="name") clip.name=String(v).slice(0,160);
    else if(key==="color") clip.color=/^#[0-9a-f]{6}$/i.test(v)?v:"#ffffff";
    else if(key==="bold") clip.bold=input.checked;
    else clip[key]=clamp(v,key==="volume"?0: key==="opacity"?0:key==="scale"?.05:key==="x"||key==="y"?0: key==="rotation"?-360:10,key==="volume"?2:key==="opacity"?1:key==="scale"?8:key==="x"||key==="y"?1:key==="rotation"?360:400);
    markDirty(); updatePlayhead(); drawPreview();
    if(key==="text"||key==="name") { const el=document.querySelector(`.ve-clip[data-clip-id="${clip.id}"] .ve-clip-name`); if(el)el.textContent=clip.type==="text"?clip.text:clip.name; }
    if(key==="duration"||key==="start") { const el=document.querySelector(`.ve-clip[data-clip-id="${clip.id}"]`); if(el){el.style.left=`${clip.start*pxPerSecond()}px`;el.style.width=`${Math.max(18,clip.duration*pxPerSecond())}px`;} }
   });
   wrap.appendChild(input);parent.appendChild(wrap);return input;
  };
  const main=group("CLipe selecionado"); field(main,"Nome","name",clip.name,"text");
  const timing=group("TEMPO"); const row=document.createElement("div");row.className="ve-field-row";timing.appendChild(row);
  field(row,"Início (s)","start",clip.start,"number",{min:0,step:.05}); field(row,"Duração (s)","duration",clip.duration,"number",{min:.05,step:.05});
  const transform=group("TRANSFORMAÇÃO"); const r1=document.createElement("div");r1.className="ve-field-row";transform.appendChild(r1);
  field(r1,"Posição X","x",clip.x,"number",{min:0,max:1,step:.01});field(r1,"Posição Y","y",clip.y,"number",{min:0,max:1,step:.01});
  const r2=document.createElement("div");r2.className="ve-field-row";transform.appendChild(r2);
  field(r2,"Escala","scale",clip.scale,"number",{min:.05,max:8,step:.05});field(r2,"Rotação °","rotation",clip.rotation,"number",{min:-360,max:360,step:1});
  field(transform,"Opacidade","opacity",clip.opacity,"range",{min:0,max:1,step:.01});
  if (clip.type === "audio" || clip.type === "video") {
   const audio=group("ÁUDIO");field(audio,"Volume","volume",clip.volume,"range",{min:0,max:2,step:.05});
  }
  if (clip.type === "text") {
   const text=group("TEXTO");field(text,"Conteúdo","text",clip.text,"textarea");
   const tr=document.createElement("div");tr.className="ve-field-row";text.appendChild(tr);
   field(tr,"Tamanho","fontSize",clip.fontSize,"number",{min:10,max:400,step:2});field(tr,"Cor","color",clip.color,"color");
   const check=document.createElement("label");check.className="ve-field-check";const cb=document.createElement("input");cb.type="checkbox";cb.checked=clip.bold;cb.addEventListener("change",()=>{clip.bold=cb.checked;markDirty();drawPreview();});check.append(cb,document.createTextNode(" Negrito"));text.appendChild(check);
  }
  const actions=group("AÇÕES");const btns=document.createElement("div");btns.className="ve-inspector-actions";
  const duplicate=document.createElement("button");duplicate.type="button";duplicate.textContent="Duplicar";duplicate.onclick=duplicateSelected;
  const del=document.createElement("button");del.type="button";del.textContent="Excluir";del.onclick=removeSelected;btns.append(duplicate,del);actions.appendChild(btns);
 }

 function imageSize(el) { return {w:el.videoWidth||el.naturalWidth||el.width||1,h:el.videoHeight||el.naturalHeight||el.height||1}; }
 function drawPreview() {
  const canvas=$("vePreview"), ctx=canvas.getContext("2d"); if(!ctx)return;
  const W=canvas.width,H=canvas.height;
  // Enquanto o vídeo busca o novo instante, mantém o quadro anterior (evita piscar preto).
  if (!exporting && !playing() && state.clips.some(c=>c.type==="video"&&isActive(c)&&mediaElements.get(c.id)?.seeking)) { $("vePreviewHint").hidden=true; return; }
  ctx.clearRect(0,0,W,H);ctx.fillStyle="#090b10";ctx.fillRect(0,0,W,H);
  const visuals=state.clips.filter(c=>["video","image"].includes(c.type)&&state.currentTime>=c.start&&state.currentTime<c.start+c.duration)
    .sort((a,b)=>state.tracks.findIndex(t=>t.id===a.track)-state.tracks.findIndex(t=>t.id===b.track));
  for (const clip of visuals) {
   const el=elementForClip(clip);if(!el)continue;
   const ready=clip.type==="image"?(el.complete&&el.naturalWidth>0):el.readyState>=2;
   if(!ready)continue;
   const {w,h}=imageSize(el),fit=Math.min(W/w,H/h),dw=w*fit*clip.scale,dh=h*fit*clip.scale;
   ctx.save();ctx.globalAlpha=clip.opacity;ctx.translate(clip.x*W,clip.y*H);ctx.rotate(clip.rotation*Math.PI/180);
   try{ctx.drawImage(el,-dw/2,-dh/2,dw,dh);}catch(_){}ctx.restore();
  }
  const texts=state.clips.filter(c=>c.type==="text"&&state.currentTime>=c.start&&state.currentTime<c.start+c.duration);
  for (const clip of texts) {
   if (textEdit && textEdit.clip===clip) continue; // a caixa de edição já mostra o texto
   drawTextClip(ctx,clip,W,H);
  }
  $("vePreviewHint").hidden=state.clips.length>0;
  updateTextOverlay();
 }
 const isActive = c => state.currentTime>=c.start && state.currentTime<c.start+c.duration;

 /* ---------- texto: layout e desenho (caixa com largura, quebra de linha, alinhamento e estilos) ---------- */
 const txSize = c => Math.max(6, c.fontSize*c.scale);
 const txFont = (c,size=txSize(c)) => `${c.italic?"italic ":""}${c.bold?"bold ":""}${size}px ${FONTES[c.font]||FONTES["Padrão"]}`;
 function textLayout(ctx,c,W) {
  const maxW=Math.max(20,(c.w||.6)*W), lines=[];
  ctx.save(); ctx.font=txFont(c);
  (c.upper?String(c.text||"").toUpperCase():String(c.text||"")).split("\n").slice(0,40).forEach(par=>{
   let cur="";
   par.split(" ").forEach(w=>{const t=cur?cur+" "+w:w; if(!cur||ctx.measureText(t).width<=maxW)cur=t; else{lines.push(cur);cur=w;}});
   lines.push(cur);
  });
  ctx.restore();
  const size=txSize(c), lh=size*1.2; return {lines,lh,size,w:maxW,h:Math.max(lh,lines.length*lh)};
 }
 function drawTextClip(ctx,c,W,H) {
  const L=textLayout(ctx,c,W);
  ctx.save(); ctx.globalAlpha=c.opacity; ctx.translate(c.x*W,c.y*H); ctx.rotate((c.rotation||0)*Math.PI/180);
  ctx.font=txFont(c); ctx.fillStyle=ctx.strokeStyle=c.color; ctx.textBaseline="top"; ctx.textAlign="left";
  L.lines.forEach((t,k)=>{
   const w=ctx.measureText(t).width; let px=-L.w/2; if(c.align==="center")px=-w/2; else if(c.align==="right")px=L.w/2-w;
   const py=-L.h/2+k*L.lh; ctx.fillText(t,px,py); ctx.lineWidth=Math.max(1,L.size/14);
   if(c.underline){ctx.beginPath();ctx.moveTo(px,py+L.size*1.04);ctx.lineTo(px+w,py+L.size*1.04);ctx.stroke();}
   if(c.strike){ctx.beginPath();ctx.moveTo(px,py+L.size*.58);ctx.lineTo(px+w,py+L.size*.58);ctx.stroke();}
  });
  ctx.restore();
 }

 /* ---------- geometria: coordenadas da tela do navegador <-> pixels do quadro ---------- */
 function previewGeom() {
  const canvas=$("vePreview"), r=canvas.getBoundingClientRect(), wrap=canvas.parentElement, w=wrap.getBoundingClientRect();
  const k=Math.min(r.width/canvas.width, r.height/canvas.height)||1;
  return {canvas,k,W:canvas.width,H:canvas.height,left:r.left+(r.width-canvas.width*k)/2,top:r.top+(r.height-canvas.height*k)/2,
   ox:r.left-w.left-wrap.clientLeft+(r.width-canvas.width*k)/2, oy:r.top-w.top-wrap.clientTop+(r.height-canvas.height*k)/2};
 }
 const toFrame = (g,cx,cy) => [(cx-g.left)/g.k,(cy-g.top)/g.k];
 const toLocal = (c,g,p,q) => {const a=-(c.rotation||0)*Math.PI/180,dx=p-c.x*g.W,dy=q-c.y*g.H;return[dx*Math.cos(a)-dy*Math.sin(a),dx*Math.sin(a)+dy*Math.cos(a)];};
 function textAtPoint(clientX, clientY) {
  const g=previewGeom(), [p,q]=toFrame(g,clientX,clientY), ctx=g.canvas.getContext("2d");
  const texts=state.clips.filter(c=>c.type==="text"&&isActive(c));
  for (let i=texts.length-1;i>=0;i--) {
   const c=texts[i], L=textLayout(ctx,c,g.W), [lx,ly]=toLocal(c,g,p,q), pad=10/g.k;
   if (Math.abs(lx)<=L.w/2+pad && Math.abs(ly)<=L.h/2+pad) return c;
  }
  return null;
 }

 /* ---------- caixa de texto na prévia: mover, redimensionar, largura, girar + barra flutuante ---------- */
 let txBox=null, txBar=null, txGuideV=null, txGuideH=null, txAngle=null;
 const selectOnly = id => {
  state.selectedId=id;
  document.querySelectorAll(".ve-clip").forEach(x=>x.classList.toggle("selected",x.dataset.clipId===id));
  renderInspector();
 };
 const currentTextClip = () => { const c=selectedClip(); return c&&c.type==="text"?c:null; };
 function buildTextUI() {
  const wrap=$("vePreview").parentElement, onPrimary=fn=>e=>{ if(e.button===0)fn(e); };
  const layer=document.createElement("div"); layer.className="ve-text-layer";
  txBox=document.createElement("div"); txBox.className="ve-text-box"; txBox.hidden=true;
  ["w","e","nw","ne","se","sw","rot"].forEach(h=>{const d=document.createElement("i");d.className="ve-h";d.dataset.h=h;txBox.appendChild(d);});
  txAngle=document.createElement("b"); txAngle.className="ve-angle"; txAngle.hidden=true; txBox.appendChild(txAngle);
  txGuideV=document.createElement("div"); txGuideV.className="ve-guide v"; txGuideH=document.createElement("div"); txGuideH.className="ve-guide h";
  txGuideV.hidden=txGuideH.hidden=true;
  layer.append(txGuideV,txGuideH,txBox); wrap.appendChild(layer);
  txBox.addEventListener("pointerdown",e=>{
   if(e.button!==0)return; const clip=currentTextClip(); if(!clip||(textEdit&&e.target!==txBox))return;
   const h=e.target.dataset?.h; beginTextDrag(e,clip,h?(h==="rot"?"rot":h==="w"||h==="e"?"w":"sc"):"mv",h==="e"?1:h==="w"?-1:0);
  });
  txBar=document.createElement("div"); txBar.className="ve-txbar";
  txBar.innerHTML=`<select data-a="font" title="Fonte">${Object.keys(FONTES).map(f=>`<option value="${f}">${f}</option>`).join("")}</select><span class="sep"></span>
<button type="button" data-a="menos" title="Diminuir">−</button><input data-a="size" type="number" min="6" max="1200" title="Tamanho da fonte"><button type="button" data-a="mais" title="Aumentar">+</button><span class="sep"></span>
<button type="button" data-a="cor" class="tx-clr" title="Cor do texto">A</button><span class="sep"></span>
<button type="button" data-a="bold" title="Negrito"><b>B</b></button><button type="button" data-a="italic" title="Itálico"><i>I</i></button><button type="button" data-a="underline" title="Sublinhado"><u>U</u></button><button type="button" data-a="strike" title="Tachado"><s>S</s></button>
<button type="button" data-a="upper" title="MAIÚSCULAS">aA</button><button type="button" data-a="align" title="Alinhamento (esquerda, centro, direita)">↔</button><span class="sep"></span>
<button type="button" data-a="dup" title="Duplicar">⧉</button><button type="button" data-a="del" title="Apagar">🗑️</button>`;
  wrap.appendChild(txBar);
  txBar.addEventListener("pointerdown",e=>e.stopPropagation());
  txBar.querySelectorAll("button").forEach(b=>b.addEventListener("mousedown",e=>e.preventDefault())); // não rouba o foco do editor
  const act=(a,fn)=>txBar.querySelector(`[data-a="${a}"]`).addEventListener(a==="font"||a==="size"?"change":"click",fn);
  const mudar=fn=>{
   const c=currentTextClip(); if(!c)return; fn(c); markDirty(); drawPreview(); renderInspector();
   if(textEdit)textEdit.input.focus({preventScroll:true});
  };
  const setEff=(c,v)=>{c.fontSize=clamp(Math.round(v/c.scale),10,400);};
  act("font",e=>mudar(c=>{c.font=e.target.value;}));
  act("size",e=>mudar(c=>setEff(c,Number(e.target.value)||txSize(c))));
  act("menos",()=>mudar(c=>setEff(c,Math.round(txSize(c))-2)));
  act("mais",()=>mudar(c=>setEff(c,Math.round(txSize(c))+2)));
  ["bold","italic","underline","strike","upper"].forEach(k=>act(k,()=>mudar(c=>{c[k]=!c[k];})));
  act("align",()=>mudar(c=>{c.align=ALINHA[(ALINHA.indexOf(c.align)+1)%3];}));
  act("cor",()=>{const c=currentTextClip(); if(c&&typeof abrirCores==="function")abrirCores(c.color,hex=>mudar(x=>{x.color=hex;}));});
  act("dup",()=>{finishTextEdit();duplicateSelected();const n=selectedClip();if(n)seek(n.start+.01);});
  act("del",()=>removeSelected());
  $("vePreview").addEventListener("pointerdown",onPrimary(e=>{
   if(exporting)return;
   const clip=textAtPoint(e.clientX,e.clientY);
   if(clip)beginTextDrag(e,clip,"mv",0);
   else{finishTextEdit(); if(currentTextClip()){selectOnly(null);}}
  }));
  $("vePreview").addEventListener("pointermove",e=>{e.currentTarget.style.cursor=textAtPoint(e.clientX,e.clientY)?"move":"";});
  window.addEventListener("resize",updateTextOverlay);
 }
 function updateTextOverlay() {
  if(!txBox)return;
  const clip=currentTextClip(), show=!!clip&&isActive(clip)&&!exporting&&!playing();
  txBox.hidden=!show; txBar.classList.toggle("show",show);
  if(!show)return;
  const g=previewGeom(), L=textLayout(g.canvas.getContext("2d"),clip,g.W);
  txBox.style.left=`${g.ox+clip.x*g.W*g.k}px`; txBox.style.top=`${g.oy+clip.y*g.H*g.k}px`;
  txBox.style.width=`${L.w*g.k}px`; txBox.style.height=`${L.h*g.k}px`;
  txBox.style.transform=`translate(-50%,-50%) rotate(${clip.rotation||0}deg)`;
  txBox.classList.toggle("editing",!!textEdit);
  if(textEdit){
   const t=textEdit.input;
   t.style.font=txFont(clip,L.size*g.k); t.style.lineHeight="1.2"; t.style.color=clip.color; t.style.textAlign=clip.align;
   t.style.textTransform=clip.upper?"uppercase":"none"; t.style.opacity=clip.opacity;
   t.style.textDecoration=[clip.underline?"underline":"",clip.strike?"line-through":""].join(" ").trim()||"none";
  }
  const q=a=>txBar.querySelector(`[data-a="${a}"]`);
  q("font").value=FONTES[clip.font]?clip.font:"Padrão";
  if(document.activeElement!==q("size"))q("size").value=Math.round(txSize(clip));
  q("cor").style.setProperty("--c",clip.color);
  ["bold","italic","underline","strike","upper"].forEach(k=>q(k).classList.toggle("on",!!clip[k]));
  q("align").textContent=ALINHA_IC[clip.align]||"↔";
 }
 function beginTextDrag(e,clip,mode,side) {
  if(exporting||e.button!==0)return;
  e.preventDefault(); e.stopPropagation();
  pause(); finishTextEdit();
  if(state.selectedId!==clip.id)selectOnly(clip.id);
  const g0=previewGeom(), [p0,q0]=toFrame(g0,e.clientX,e.clientY), ini={x:clip.x,y:clip.y,w:clip.w,fontSize:clip.fontSize,rotation:clip.rotation};
  let moved=false;
  const guides=(gx,gy)=>{
   const g=previewGeom();
   txGuideV.hidden=gx===null; txGuideH.hidden=gy===null;
   if(gx!==null){txGuideV.style.left=`${g.ox+gx*g.k}px`;txGuideV.style.top=`${g.oy}px`;txGuideV.style.height=`${g.H*g.k}px`;}
   if(gy!==null){txGuideH.style.top=`${g.oy+gy*g.k}px`;txGuideH.style.left=`${g.ox}px`;txGuideH.style.width=`${g.W*g.k}px`;}
  };
  const move=ev=>{
   const g=previewGeom(), [p,q]=toFrame(g,ev.clientX,ev.clientY);
   if(!moved){ if(Math.hypot(p-p0,q-q0)*g.k<4)return; moved=true; }
   const cx=ini.x*g.W, cy=ini.y*g.H;
   if(mode==="mv"){
    clip.x=clamp(ini.x+(p-p0)/g.W,0,1); clip.y=clamp(ini.y+(q-q0)/g.H,0,1);
    let gx=null,gy=null;
    if(!ev.altKey){ // encaixa o meio e as bordas da caixa no meio e nas bordas do quadro
     const L=textLayout(g.canvas.getContext("2d"),clip,g.W), a=(clip.rotation||0)*Math.PI/180, hw=L.w/2, hh=L.h/2;
     const ex=Math.abs(hw*Math.cos(a))+Math.abs(hh*Math.sin(a)), ey=Math.abs(hw*Math.sin(a))+Math.abs(hh*Math.cos(a)), lim=6/g.k;
     const snap=(c,e,size)=>{let best=null;for(const v of [c-e,c,c+e])for(const t of [0,size/2,size]){const d=t-v;if(Math.abs(d)<=lim&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,t};}return best;};
     const sx=snap(clip.x*g.W,ex,g.W), sy=snap(clip.y*g.H,ey,g.H);
     if(sx){clip.x=(clip.x*g.W+sx.d)/g.W;gx=sx.t;} if(sy){clip.y=(clip.y*g.H+sy.d)/g.H;gy=sy.t;}
    }
    guides(gx,gy);
   } else if(mode==="rot"){
    let a=Math.atan2(p-cx,-(q-cy))*180/Math.PI; const n=Math.round(a/45)*45; if(ev.shiftKey||Math.abs(a-n)<3)a=n;
    clip.rotation=clamp(Math.round(a*10)/10,-360,360);
    txAngle.hidden=false; txAngle.textContent=`${Math.round(((clip.rotation%360)+360)%360)}°`;
   } else if(mode==="sc"){
    const f=Math.max(.1,Math.hypot(p-cx,q-cy)/Math.max(1,Math.hypot(p0-cx,q0-cy)));
    clip.fontSize=clamp(Math.round(ini.fontSize*f),10,400); clip.w=clamp(ini.w*f,.05,1.5);
   } else if(mode==="w"){
    const a=-(ini.rotation||0)*Math.PI/180, dx0=p-cx, dy0=q-cy, lx=dx0*Math.cos(a)-dy0*Math.sin(a), iw=ini.w*g.W;
    const nw=Math.max(40,side>0?lx+iw/2:iw/2-lx), dx=side*(nw-iw)/2, r=(ini.rotation||0)*Math.PI/180;
    clip.w=nw/g.W; clip.x=clamp(ini.x+dx*Math.cos(r)/g.W,0,1); clip.y=clamp(ini.y+dx*Math.sin(r)/g.H,0,1);
   }
   drawPreview();
  };
  const up=ev=>{
   window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); window.removeEventListener("pointercancel",up);
   guides(null,null); txAngle.hidden=true;
   if(moved){lastTap=null;clip.x=+clip.x.toFixed(4);clip.y=+clip.y.toFixed(4);clip.w=+clip.w.toFixed(4);markDirty();renderInspector();drawPreview();return;}
   if(ev.type!=="pointerup"||mode!=="mv"){lastTap=null;return;}
   const now=performance.now(); // duplo clique / duplo toque abre a edição
   if(lastTap&&lastTap.id===clip.id&&now-lastTap.time<400){lastTap=null;startTextEdit(clip);} else lastTap={id:clip.id,time:now};
  };
  window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); window.addEventListener("pointercancel",up);
 }
 function syncTextViews(clip) {
  const name=document.querySelector(`.ve-clip[data-clip-id="${clip.id}"] .ve-clip-name`); if(name)name.textContent=clip.text||"Texto";
  const field=$("veInspector").querySelector('[data-prop="text"]'); if(field && state.selectedId===clip.id)field.value=clip.text;
 }
 function startTextEdit(clip) {
  if (exporting || !txBox) return;
  finishTextEdit(); pause();
  selectOnly(clip.id);
  // Se o indicador estiver fora do clipe, leva até ele para o texto aparecer.
  if (!isActive(clip)) seek(clip.start);
  const input=document.createElement("textarea");
  input.className="ve-text-editor"; input.value=clip.text; input.maxLength=3000; input.spellcheck=false;
  input.setAttribute("aria-label","Editar texto (Enter confirma, Shift+Enter quebra linha, Esc cancela)");
  textEdit={clip,input,original:clip.text};
  txBox.appendChild(input);
  input.addEventListener("input",()=>{clip.text=input.value;syncTextViews(clip);markDirty();drawPreview();});
  input.addEventListener("keydown",e=>{
   e.stopPropagation();
   if (e.isComposing) return;
   if (e.key==="Escape") { e.preventDefault(); finishTextEdit(true); }
   else if (e.key==="Enter" && !e.shiftKey) { e.preventDefault(); finishTextEdit(); }
   else if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="s") { e.preventDefault(); finishTextEdit(); salvarArquivo().catch(err=>alert(err.message)); }
  });
  // Usar a barra (fonte, tamanho) não encerra a edição.
  input.addEventListener("blur",()=>setTimeout(()=>{ if(textEdit&&textEdit.input===input&&!txBar.contains(document.activeElement))finishTextEdit(); },0));
  drawPreview(); input.focus({preventScroll:true}); input.select();
 }
 function finishTextEdit(cancel=false) {
  if (!textEdit) return;
  const {clip,input,original}=textEdit; textEdit=null;
  if (cancel) { clip.text=original; markDirty(); }
  else if (!clip.text.trim()) clip.text="Texto";
  input.remove(); syncTextViews(clip); drawPreview();
 }

 /* ---------- arrastar o marcador de tempo ---------- */
 function beginScrub(e) {
  e.preventDefault(); finishTextEdit(); if (exporting) return; pause();
  const scroll=$("veTimelineScroll"), content=$("veTimelineContent");
  let x=e.clientX;
  // O retângulo do conteúdo já acompanha a rolagem; não somar scrollLeft.
  const apply=()=>seek((x-content.getBoundingClientRect().left)/pxPerSecond());
  apply();
  const move=ev=>{
   if (ev.pointerId!==e.pointerId) return;
   x=ev.clientX;
   const r=scroll.getBoundingClientRect();
   if (x>r.right-28) scroll.scrollLeft+=18; else if (x<r.left+28) scroll.scrollLeft-=18;
   apply();
  };
  const up=ev=>{
   if (ev.pointerId!==e.pointerId) return;
   window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); window.removeEventListener("pointercancel",up);
  };
  window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); window.addEventListener("pointercancel",up);
 }
 function seek(time) {
  finishTextEdit();
  state.currentTime=clamp(time,0,Math.max(allDuration(),0));
  syncMedia(false);drawPreview();updatePlayhead();
 }
 function syncMedia(shouldPlay) {
  const t=state.currentTime;
  for (const clip of state.clips) {
   if (!["video","audio"].includes(clip.type)) continue;
   const el=elementForClip(clip);if(!el)continue;
   const active=t>=clip.start&&t<clip.start+clip.duration;
   if(!active){if(!el.paused)el.pause();continue;}
   // Parado: espera a busca atual terminar; o evento "seeked" aplica a posição mais recente.
   if(!shouldPlay&&el.seeking)continue;
   const target=clip.sourceStart+(t-clip.start);
   const tolerance=shouldPlay?.28:.02;
   if(Number.isFinite(target)&&Math.abs((el.currentTime||0)-target)>tolerance&&(shouldPlay||el.veTarget!==target)){try{el.currentTime=target;el.veTarget=shouldPlay?null:target;}catch(_){}}
   const node=ensureAudioGraph(clip,el); if(node)node.gain.gain.value=clip.volume;
   else el.volume=clamp(clip.volume,0,1);
   if(shouldPlay&&el.paused){const p=el.play();if(p&&p.catch)p.catch(()=>{});}
   else if(!shouldPlay&&!el.paused)el.pause();
  }
 }
 function play() {
  finishTextEdit();
  if (playing()) { pause(); return; }
  if (state.currentTime >= allDuration()-.02) state.currentTime=0;
  try { if(audioContext)audioContext.resume(); } catch (_) {}
  playAnchor=performance.now();playStart=state.currentTime;
  syncMedia(true);$("vePlay").textContent="Ⅱ";
  const tick=now=>{
   if(!playing())return;
   state.currentTime=playStart+(now-playAnchor)/1000;
   if(state.currentTime>=allDuration()){
    state.currentTime=allDuration();syncMedia(false);drawPreview();updatePlayhead();pause();
    if(exporting)stopRecorder();return;
   }
   syncMedia(true);drawPreview();updatePlayhead();
   raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
 }
 function playing() { return !!raf; }
 function pause() {
  if(raf)cancelAnimationFrame(raf);raf=0;
  for (const el of mediaElements.values()) { try { if(el.pause)el.pause(); } catch(_){} }
  $("vePlay").textContent="▶"; updateTextOverlay();
 }

 function download(blob, filename) {
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
 }
 async function salvarArquivo() {
  setStatus("● Preparando projeto…","busy");
  await autosalvar();
  const writer=new Zip.Escritor(), data=clone(state);
  data.version=VIDEO_PROJECT_VERSION;
  await writer.adicionar("video-project.json",JSON.stringify({app:"CrivasVideo",version:VIDEO_PROJECT_VERSION,state:data}),{comprimir:true});
  let total=0;
  for (const asset of data.assets) {
   const record=await getMedia(asset.id);if(!record||!record.blob)continue;
   total+=record.blob.size;if(total>MAX_PROJECT_MEDIA)throw new Error("O projeto excede o limite de mídia para empacotamento de 1,8 GB.");
   await writer.adicionar(`media/${asset.id}.bin`,record.blob);
  }
  const blob=writer.finalizar();download(blob,`${safeName(state.name)}.crivas-video`);
  hasUnsavedChanges=false;dirty=false;await Projeto.autosalvar().catch(()=>{});setStatus(`● Projeto salvo (${(blob.size/1048576).toFixed(1)} MB)`);
 }
 async function abrirArquivo(file) {
  if (!file || file.size>MAX_PROJECT_MEDIA+80*1024*1024) throw new Error("O arquivo de projeto é maior que o limite permitido.");
  const zip=await Zip.abrir(file,{maxEntradas:1100}), entry=zip.entradas.get("video-project.json");
  if (!entry) throw new Error("Este arquivo não contém um projeto do Crivas Video Editor.");
  const manifest=JSON.parse(await (await entry.blob("application/json",2*1024*1024)).text());
  if(manifest.app!=="CrivasVideo"||manifest.version>VIDEO_PROJECT_VERSION)throw new Error("A versão deste projeto não é compatível com o editor atual.");
  const next=normalizeState(manifest.state),present=new Set();let total=0;
  for(const asset of next.assets){
   const e=zip.entradas.get(`media/${asset.id}.bin`);if(!e)continue;
   total+=e.tamanho;if(total>MAX_PROJECT_MEDIA)throw new Error("Os arquivos de mídia do projeto excedem o limite de 1,8 GB.");
   const blob=await e.blob(asset.mime||"application/octet-stream",MAX_PROJECT_MEDIA);
   await putMedia({id:asset.id,blob,mime:asset.mime,name:asset.name});present.add(asset.id);
  }
  releaseMedia();state=next;await ensureStateAssets();
  // Ausências são descartadas de forma segura; não deixam clipes apontando para fontes inexistentes.
  state.assets=state.assets.filter(a=>present.has(a.id));state.clips=state.clips.filter(c=>c.type==="text"||present.has(c.assetId));
  currentProjectName=state.name;currentWorkspace="video";initialized=true;hasUnsavedChanges=false;
  renderAll();drawPreview();await autosalvar();showWorkspace("video");await Projeto.autosalvar().catch(()=>{});
  const continueBtn=$("homeContinueProject");continueBtn.hidden=false;continueBtn.textContent="↻ Continuar último projeto — "+state.name.slice(0,42);
 }
 async function exportVideo() {
  const canvas=$("vePreview");
  if (!state.clips.length || allDuration()<=0) { alert("Adicione pelo menos um clipe à timeline antes de exportar."); return; }
  if (!canvas.captureStream || typeof MediaRecorder === "undefined") { alert("A exportação de vídeo não é suportada por este navegador. Use uma versão atual do Chrome, Edge ou Firefox."); return; }
  const [w,h]=$("veExportResolution").value.split("x").map(Number), fps=clamp($("veExportFps").value,12,60), old={w:canvas.width,h:canvas.height};
  const typeCandidates=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
  const mime=typeCandidates.find(t=>MediaRecorder.isTypeSupported?.(t)) || "";
  try {
   state.width=w;state.height=h;state.fps=fps;renderAll();drawPreview();pause();seek(0);
   let stream=canvas.captureStream(fps);
   const audioStream=await ensureCaptureAudio();
   if(audioStream)audioStream.getAudioTracks().forEach(track=>stream.addTrack(track));
   recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:w>=1920?12000000:7000000}:undefined);
   const chunks=[];
   recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
   recorder.onerror=e=>{exportCancelled=true;setExportStatus("Falha durante a renderização: "+(e.error?.message||"erro do gravador"));stopRecorder();};
   recorder.onstop=()=>{
    const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"});
    if(blob.size&&!exportCancelled)download(blob,`${safeName(state.name)}.webm`);
    stream.getVideoTracks().forEach(t=>t.stop());
    exporting=false;recorder=null;clearInterval(exportTimer);pause();seek(0);
    $("veStartExport").disabled=false;$("veCancelExport").textContent="Fechar";
    setExportStatus(exportCancelled?"Exportação cancelada.":blob.size?`Concluído · ${(blob.size/1048576).toFixed(1)} MB`:"Nenhum dado de vídeo foi gerado.");
   };
   exporting=true;exportCancelled=false;recorder.start(300);$("veStartExport").disabled=true;$("veCancelExport").textContent="Cancelar exportação";
   setExportStatus("Renderizando em tempo real…");play();
   const total=allDuration();
   exportTimer=setInterval(()=>{
    const progress=Math.min(100,state.currentTime/Math.max(total,.01)*100);
    $("veExportProgress").style.width=`${progress}%`;
    setExportStatus(`Renderizando ${Math.round(progress)}% · ${fmt(state.currentTime)} / ${fmt(total)}`);
    if(!playing()&&state.currentTime>=total-.01)stopRecorder();
   },250);
   if(!raf){ // uma timeline pode terminar antes do rAF iniciar; protege a operação.
    state.currentTime=0;play();
   }
  } catch(err) {
   exporting=false;recorder=null;pause();canvas.width=old.w;canvas.height=old.h;renderAll();drawPreview();
   setExportStatus("Não foi possível exportar: "+err.message);$("veStartExport").disabled=false;
  }
 }
 function setExportStatus(text) { $("veExportStatus").textContent=text; }
 function stopRecorder() {
  if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch(_){}}
  pause();
 }
 function openExport() {
  $("veExportOverlay").hidden=false;
  $("veExportProgress").style.width="0%";
  $("veExportResolution").value=`${state.width}x${state.height}`;
  if (![...$("veExportResolution").options].some(o=>o.value===$("veExportResolution").value)) $("veExportResolution").value="1920x1080";
  setExportStatus("Pronto para exportar em WebM.");
 }
 function closeExport() {
  if(exporting)return;
  $("veExportOverlay").hidden=true;
 }
 function changeResolution(value) {
  const [w,h]=value.split("x").map(Number);state.width=clamp(w,320,3840);state.height=clamp(h,320,3840);
  renderAll();drawPreview();markDirty();
 }
 function activate(workspace) {
  const root=$("video-editor");
  if(workspace==="video") {root.hidden=false;document.body.dataset.workspace="video";if(!initialized){initialized=true;renderAll();drawPreview();}}
  else root.hidden=true;
 }
 function bindUI() {
  $("veImportMedia").onclick=()=>$ ("veMediaInput").click();
  $("veImportFolder").onclick=()=>$ ("veMediaInput").click();
  $("veMediaInput").onchange=e=>{importFiles(e.target.files).catch(err=>alert(err.message));e.target.value="";};
  $("video-editor").addEventListener("dragover",e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files")){e.preventDefault();$("veMediaPanel")?.classList.add("drag-over");}});
  $("video-editor").addEventListener("drop",e=>{if(e.dataTransfer?.files?.length){e.preventDefault();importFiles(e.dataTransfer.files).catch(err=>alert(err.message));}});
  $("veOpenProject").onclick=()=>$ ("veProjectInput").click();
  $("veProjectInput").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file)return;try{await abrirArquivo(file);}catch(err){alert("Não foi possível abrir o projeto: "+err.message);}};
  $("veSaveProject").onclick=()=>salvarArquivo().catch(err=>alert("Falha ao salvar o projeto: "+err.message));
  $("veExportProject").onclick=openExport; $("veCloseExport").onclick=closeExport;
  $("veStartExport").onclick=()=>exportVideo();
  $("veCancelExport").onclick=()=>{if(exporting){exportCancelled=true;stopRecorder();setExportStatus("Cancelando exportação…");}else closeExport();};
  $("vePlay").onclick=play;$("veJumpStart").onclick=()=>seek(0);$("veJumpEnd").onclick=()=>seek(allDuration());
  $("veStepBack").onclick=()=>seek(state.currentTime-1);$("veStepForward").onclick=()=>seek(state.currentTime+1);
  $("veAddText").onclick=addText;$("veSplit").onclick=splitSelected;$("veDuplicate").onclick=duplicateSelected;$("veDelete").onclick=removeSelected;$("veAddTrack").onclick=addTrack;
  $("veZoom").oninput=e=>{state.zoom=clamp(e.target.value,30,140);$("veZoomValue").textContent=`${state.zoom} px/s`;renderTimeline();markDirty();};
  $("veResolution").onchange=e=>changeResolution(e.target.value);
  $("veProjectName").oninput=e=>{state.name=String(e.target.value).slice(0,80);currentProjectName=state.name;markDirty();};
  $("veTimelineScroll").addEventListener("scroll",()=>{});
  // Régua e marcador: arrastar com mouse ou toque. Área vazia das faixas: arrasta com mouse; no toque continua rolando.
  const onPrimary = fn => e => { if (e.button===0) fn(e); };
  $("veRuler").addEventListener("pointerdown",onPrimary(beginScrub));
  $("vePlayhead").querySelector("i").addEventListener("pointerdown",onPrimary(beginScrub));
  $("veTrackRows").addEventListener("pointerdown",onPrimary(e=>{
   if(!e.target.classList.contains("ve-track-row"))return;
   if(e.pointerType==="touch"){seek((e.clientX-$("veTimelineContent").getBoundingClientRect().left)/pxPerSecond());return;}
   beginScrub(e);
  }));
  buildTextUI();
  $("veBackHome").onclick=async()=>{finishTextEdit();pause();await autosalvar().catch(()=>{});hasUnsavedChanges=false;const btn=$("homeContinueProject");btn.hidden=false;btn.textContent="↻ Continuar último projeto — "+state.name.slice(0,42);activate("home");document.body.removeAttribute("data-workspace");showHome();};
  document.addEventListener("keydown",e=>{
   if(document.body.dataset.workspace!=="video")return;
   const target=e.target, typing=target&&(target.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(target.tagName));
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();salvarArquivo().catch(err=>alert(err.message));return;}
   if(typing)return;
   if(e.code==="Space"){e.preventDefault();play();}
   else if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();removeSelected();}
   else if(e.key==="ArrowLeft"){e.preventDefault();seek(state.currentTime-.1);}
   else if(e.key==="ArrowRight"){e.preventDefault();seek(state.currentTime+.1);}
  });
  // File picker global continua abrindo .crivas tradicional; pacotes de vídeo são desviados.
  originalOpenHandler=$("fileOpen").onchange;
  $("fileOpen").onchange=async e=>{
   const f=e.target.files[0];
   if(f&&/\.crivas-video$/i.test(f.name)){e.target.value="";try{await abrirArquivo(f);}catch(err){alert("Não foi possível abrir o projeto de vídeo: "+err.message);}return;}
   if(originalOpenHandler)originalOpenHandler.call(e.target,e);
  };
  originalSaveHandler=$("save").onclick;
  $("save").onclick=()=>{
   if(document.body.dataset.workspace==="video")salvarArquivo().catch(err=>alert(err.message));
   else if(originalSaveHandler)originalSaveHandler();
  };
  $("open").onclick=()=>{
   if(document.body.dataset.workspace==="video")$("veProjectInput").click();
   else $("fileOpen").click();
  };
  // Continuar o projeto guarda também a timeline e os arquivos binários próprios do editor.
  $("homeContinueProject").onclick=async()=>{
   try{
    setStatus("● Restaurando projeto…","busy");
    await Projeto.restaurarAutosave();
    if(currentWorkspace==="video") await restaurarAutosave();
    hasUnsavedChanges=false;showWorkspace(currentWorkspace);
    setStatus("● Projeto restaurado");
   }catch(err){alert("Não foi possível recuperar o último projeto: "+err.message);}
  };
 }

 // O app principal decide a navegação; este adaptador só ativa/esconde o ambiente audiovisual.
 const previousShowWorkspace=showWorkspace;
 showWorkspace=function(workspace){
  previousShowWorkspace(workspace);activate(workspace);
  if(workspace==="video") {$("veProjectName").value=state.name;renderAll();drawPreview();}
 };

 document.addEventListener("DOMContentLoaded",()=>{
  bindUI();
  // Prepara o ambiente sem roubar o último projeto da biblioteca principal.
  renderAll();drawPreview();initialized=true;
 });

 const CrivasVideo={novo,autosalvar,restaurarAutosave,salvarArquivo,abrirArquivo,activate,importFiles,addText,
  get state(){return clone(state);},get duration(){return allDuration();}};
 window.CrivasVideo=CrivasVideo;
})();
