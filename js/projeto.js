"use strict";
/* =====================================================================
   projeto.js — Salvar, abrir e guardar o projeto.

   FORMATO .crivas (versão 6) = arquivo .zip com:
       projeto.json        metadados: camadas, quadros, poses, textos, bonecos, ajustes…
                           (os desenhos aparecem só como referências "img/<id>.png")
       img/<id>.png        um PNG por desenho distinto (desenhos iguais viram um arquivo só)
   Muito menor e mais rápido que o .json com imagens em base64.
   O projeto.json leva a "versão do formato" (campo version). Projetos antigos
   (.json versão 5, com imagens em base64) continuam abrindo: veja Projeto.migrar().
   Para mudar o formato no futuro: aumente VERSAO e acrescente um passo em MIGRACOES.

   AUTOSAVE (IndexedDB): só os desenhos que mudaram são regravados (loja "celulas",
   indexada pelo conteúdo); o resto do projeto é um JSON pequeno em "proj/autosave".
   ===================================================================== */
class Projeto {
 static VERSAO = 6;
 static EXT = ".crivas";
 static _noBanco = new Set();          // ids de desenhos já gravados na loja "celulas"
 static _fila = Promise.resolve();
 static _gcContador = 0;

 // Passos de migração: MIGRACOES[n] converte um registro da versão n para n+1.
 // (5 → 6 não muda a estrutura do JSON: só passa a aceitar imagens como arquivos do .zip.)
 static MIGRACOES = {
  5: r => r
 };
 static migrar(r) {
  let v = Number(r.version || (r.formato && r.formato.versao) || 1);
  if (!Number.isFinite(v) || v < 1) v = 1;
  if (v > Projeto.VERSAO) throw new Error(`Este projeto foi salvo numa versão mais nova do Crivas (formato ${v}). Atualize o aplicativo para abri-lo.`);
  while (v < Projeto.VERSAO) { const passo = Projeto.MIGRACOES[v]; r = passo ? passo(r) : r; v++; }
  r.version = Projeto.VERSAO;
  const t = Tela.doRegistro(r);                      // w/h são opcionais: ausentes ou inválidos → 800×600; absurdos → ajustados aos limites
  r.w = t.w; r.h = t.h;
  return r;
 }

 /* ---------- IndexedDB ---------- */
 static _tx(lojas, modo, fn) {
  return db.then(d => new Promise((res, rej) => {
   if (!d) return rej(new Error("Armazenamento local indisponível."));
   let saida; const t = d.transaction(lojas, modo);
   try { saida = fn(t); } catch (e) { rej(e); return; }
   t.oncomplete = () => res(saida && saida.result !== undefined ? saida.result : saida);
   t.onerror = () => rej(t.error || new Error("Erro no armazenamento local."));
   t.onabort = () => rej(t.error || new Error("Gravação cancelada (talvez sem espaço)."));
  }));
 }

 /* ---------- montar o registro ---------- */
 static _dados() {
  const rigs = {};
  Object.keys(RG).forEach(k => { const r = RG[k]; if (r && r.vector) rigs[k] = { J: r.J, color: r.color, lineWidth: r.lineWidth, hairStyle: r.hairStyle, hairColor: r.hairColor, eyeStyle: r.eyeStyle || "classico", eyeColor: r.eyeColor || "#202020", cena: r.cena ? r.cena.toJSON() : null }; });
  return {
   app: "Crivas", version: Projeto.VERSAO, ...(typeof CamadasAvancadas!=="undefined"?CamadasAvancadas.prepararDados():{}), formato: { nome: "crivas", versao: Projeto.VERSAO },
   w: W, h: H, workspace: currentWorkspace, projectName: currentProjectName,
   meta: LM.map(m => ({ ...m })), fps: S.fps, cur, activeLayer: li, rigs,
   settings: { guias: S.guias, size: S.size, stab: S.stab, color: S.color, opacity: S.opacity, ob: S.ob, oa: S.oa, scale: S.scale, onion: S.onion, hair: S.hair, hairColor: S.hairColor, obOp: S.obOp, oaOp: S.oaOp, onionAll: S.onionAll, stabModo: S.stabModo, sim: S.sim, pincel: S.pincel, degrade: S.degrade }
  };
 }

 // Põe todos os desenhos em PNG e devolve { registro, blobs:Map(id → Blob) }. Aborta (null) se o projeto foi trocado no meio.
 static async preparar({ verificar = false } = {}) {
  const quadros = F;
  await Memoria.sincronizar(verificar);
  if (F !== quadros) return null;
  const blobs = new Map(), frames = [];
  for (const f of quadros) {
   const L = [];
   for (let l = 0; l < LM.length; l++) {
    const z = f.Z[l];
    if (!z || (!f.keys[l] && f !== quadros[0])) { L.push(null); continue; }
    const id = await Memoria.chaveDe(f, l);
    blobs.set(id, z); L.push(`img/${id}.png`);
   }
   const grp = {};
   if (f.grp) for (const l of Object.keys(f.grp)) {
    if (!f.grp[l].length) continue;
    grp[l] = [];
    for (const g of f.grp[l]) {
     const z = await Memoria.paraBlob(g.mask); if (!z) continue;
     const id = await Memoria.idDeBlob(z); blobs.set(id, z); grp[l].push({ id: g.id, m: `img/${id}.png` });
    }
   }
   frames.push({ keys: f.keys.map(Boolean), L, pose: f.pose || {}, tx: f.tx || {}, vx: f.vx || {}, grp });
  }
  if (F !== quadros) return null;
  const masks = typeof CamadasAvancadas!=="undefined" ? await CamadasAvancadas.salvarMascaras(blobs) : [];
  const references = typeof ReferenciasVisuais!=="undefined" ? await ReferenciasVisuais.prepararDados(blobs) : [];
  const registro = { ...Projeto._dados(), masks, references, frames };
  if (typeof Trilhas !== "undefined") Object.assign(registro, Trilhas.paraProjeto());
  if (typeof AudioProj !== "undefined") AudioProj.empacotar(registro, blobs);
  return { registro, blobs };
 }

 /* ---------- salvar em arquivo (.crivas = zip) ---------- */
 static async gerarZip() {
  const p = await Projeto.preparar({ verificar: true });
  if (!p) throw new Error("O projeto mudou durante o salvamento. Tente de novo.");
  const z = new Zip.Escritor();
  await z.adicionar("projeto.json", JSON.stringify(p.registro), { comprimir: true });
  for (const [id, blob] of p.blobs) await z.adicionar(`img/${id}.png`, blob);
  return z.finalizar();
 }

 static async salvarArquivo() {
  setStatus("● Empacotando o projeto…", "#e88c2a");
  const blob = await Projeto.gerarZip();
  baixar(blob, `${Projeto.nomeArquivo()}-${Date.now()}${Projeto.EXT}`);
  await Projeto.autosalvar().catch(() => {});
  hasUnsavedChanges = false;
  $("homeContinueProject").hidden = false;
  setStatus(`● Projeto salvo (${(blob.size / 1048576).toFixed(1)} MB)`, "#7ec699");
 }
 static nomeArquivo() { return String(currentProjectName || "projeto").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "projeto-crivas"; }

 /* ---------- autosave incremental ---------- */
 static autosalvar() {                                 // uma gravação por vez, em fila
  Projeto._fila = Projeto._fila.then(() => Projeto._autosalvar());
  return Projeto._fila.catch(() => {});
 }
 static async _autosalvar() {
  const p = await Projeto.preparar();
  if (!p) return;
  const novos = [...p.blobs].filter(([id]) => !Projeto._noBanco.has(id));
  await Projeto._tx(["celulas", "proj"], "readwrite", t => {
   const c = t.objectStore("celulas");
   for (const [id, b] of novos) c.put(b, id);
   return t.objectStore("proj").put({ formato: Projeto.VERSAO, projeto: p.registro, salvoEm: Date.now() }, "autosave");
  });
  novos.forEach(([id]) => Projeto._noBanco.add(id));
  if (++Projeto._gcContador % 12 === 0) Projeto._coletarLixo(new Set(p.blobs.keys())).catch(() => {});
  Projeto.sessaoNoBanco = true;
 }
 static async _coletarLixo(usados) {                   // apaga do banco desenhos que o autosave atual não usa mais
  const chaves = await Projeto._tx("celulas", "readonly", t => t.objectStore("celulas").getAllKeys());
  const sobra = (chaves || []).filter(k => !usados.has(k));
  if (!sobra.length) return;
  await Projeto._tx("celulas", "readwrite", t => { const c = t.objectStore("celulas"); sobra.forEach(k => c.delete(k)); });
  sobra.forEach(k => Projeto._noBanco.delete(k));
 }

 /* ---------- carregar ---------- */
 static _PNG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
 static async _ehPng(b) {
  if (!b || b.size < 24) return false;
  const u = new Uint8Array(await b.slice(0, 8).arrayBuffer());
  return Projeto._PNG.every((v, i) => u[i] === v);
 }
 static dataUrlParaBlob(u) {                           // data:image/png;base64,… → Blob (sem fetch: a CSP bloqueia data: em connect-src)
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(u);
  if (!m) return null;
  const bin = atob(m[2]), n = bin.length, a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m[1] });
 }
 // ref → Blob. Aceita data URL (projetos antigos) ou "img/<id>.png" resolvido por `resolver`.
 static async blobDe(ref, resolver) {
  if (typeof ref !== "string" || !ref) return null;
  let b = null;
  if (ref.startsWith("data:")) b = Projeto.dataUrlParaBlob(ref);
  else if (resolver && /^img\/[A-Za-z0-9_-]{4,64}\.png$/.test(ref)) { try { b = await resolver(ref); } catch (_) { b = null; } }
  if (!b) return null;
  if (b.type === "image/png" || ref.startsWith("img/")) { if (!(await Projeto._ehPng(b))) return null; }
  return b.type === "image/png" ? b : new Blob([b], { type: "image/png" });
 }

 // Troca o projeto aberto por `r` (já lido do arquivo/banco). resolver: ref → Blob|Promise<Blob>
 static async carregar(r, resolver) {
  if (typeof commit === "function") commit();          // assenta uma seleção flutuante ainda no tamanho antigo
  r = sanitizarProjeto(r);
  r = Projeto.migrar(r);
  const meta = Array.isArray(r.meta) && r.meta.length ? r.meta : [{ n: "Plano de fundo", v: 1, o: 1, lock: 0 }, { n: "Camada de pintura", v: 1, o: 1, lock: 0 }];
  const camadas = meta.map((m, i) => ({ n: m.n || `Camada ${i + 1}`, v: m.v === undefined ? 1 : m.v, o: m.o === undefined ? 1 : m.o, lock: m.lock || 0, bm: m.bm || "source-over", gid: m.gid || null, ...CamadasCorte.campos(m, i) }));
  const nf = [];
  for (const fr of r.frames) {
   const f = Memoria.iniciarQuadro({ keys: camadas.map((_, i) => !!(fr.keys && fr.keys[i])), dirty: 1, fl: null, t: {} });
   f.pose = fr.pose || {}; f.tx = fr.tx || {}; f.vx = fr.vx || {};
   f.grp = (typeof lerGrp === "function" && fr.grp) ? await lerGrp(fr.grp, resolver) : {};
   for (let l = 0; l < camadas.length; l++) {
    const ref = fr.L && fr.L[l];
    if (!ref || (!f.keys[l] && nf.length > 0)) continue;           // fora do quadro 0, só quadros-chave guardam desenho
    const b = await Projeto.blobDe(ref, resolver);
    if (b) { f.Z[l] = b; f.M[l] = false; }
   }
   nf.push(f);
  }
  // Daqui até "F = nf" nada é assíncrono: o tamanho da tela e os quadros trocam juntos (um erro antes disso não deixa o projeto pela metade).
  definirTela(r.w, r.h);
  // o quadro 0 sempre tem uma célula em cada camada (é o desenho "de fundo" que os quadros seguintes herdam)
  camadas.forEach((_, l) => { const f0 = nf[0]; if (!f0.Z[l]) { f0.L[l] = mk(); f0.M[l] = true; } });

  currentWorkspace = ["drawing", "video", "animation"].includes(r.workspace) ? r.workspace : (r.workspace === "design" ? "drawing" : "animation");
  currentProjectName = String(r.projectName || "Projeto importado").slice(0, 100);
  LM.splice(0, LM.length, ...camadas);
  if (typeof commit === "function") commit();
  if (typeof MV !== "undefined") { MV.f = null; MV.guides = []; }
  F = nf;
  undo = []; redo = [];                                 // os passos antigos são do tamanho anterior da tela
  if(typeof CamadasAvancadas!=="undefined")await CamadasAvancadas.carregarDados(r,resolver);
  if(typeof ReferenciasVisuais!=="undefined")await ReferenciasVisuais.carregarDados(r.references||[],resolver);
  cur = Math.max(0, Math.min(Number(r.cur) || 0, F.length - 1));
  li = Math.max(0, Math.min(Number(r.activeLayer === undefined ? 1 : r.activeLayer) || 0, LM.length - 1));
  undo = []; redo = [];
  if (typeof Vetor !== "undefined") Object.assign(Vetor.V, { cur: null, sel: null, drag: null, undo: [] });
  if (typeof SelPro !== "undefined") SelPro.limpar();
  Object.keys(RG).forEach(k => delete RG[k]);
  Object.entries(r.rigs || {}).forEach(([k, v]) => { RG[k] = { ...v, eyeStyle: v.eyeStyle || "classico", eyeColor: v.eyeColor || "#202020", cena: v.cena ? ArvoreCena.fromJSON(v.cena) : new ArvoreCena(), sel: -1, parts: true, vector: true, guide: false, bb: null, skip: new Set() }; });
  S.fps = r.fps || 12; $("fpsInput").value = S.fps;
  if (typeof Trilhas !== "undefined") Trilhas.carregar(r.xf);
  if (typeof AudioProj !== "undefined") await AudioProj.carregar(r.audio, resolver);
  applySavedSettings(r.settings);
  await Memoria.garantirQuadro(cur);                               // só o quadro atual é decodificado agora; o resto fica em PNG
  Memoria.prefetch(cur);
  lays(); updateTimeline(); render(); rigUI();
 }

 /* ---------- redimensionar a tela de um projeto aberto (cortar ou expandir, com âncora) ---------- */
 // Pinta `blob` (PNG do tamanho antigo) numa tela nova nw×nh, deslocado por (dx,dy).
 //   modo "fundo":   a área nova fica branca (camada Plano de fundo) · "mascara": a área nova revela tudo (branca) · "vazio": transparente
 static async _reenquadrar(blob, ow, oh, nw, nh, dx, dy, modo) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas"); c.width = nw; c.height = nh;
  const g = c.getContext("2d");
  if (modo !== "vazio") { g.fillStyle = "#ffffff"; g.fillRect(0, 0, nw, nh); g.clearRect(dx, dy, ow, oh); }   // preserva a transparência que já existia dentro do desenho
  g.drawImage(bmp, dx, dy);
  if (bmp.close) bmp.close();
  const out = await Memoria.paraBlob(c); c.width = c.height = 0;
  if (!out) throw new Error("O navegador não conseguiu gerar uma das imagens do projeto.");
  return out;
 }
 // Devolve { w, h, dx, dy } ou null se nada mudou. O desfazer é limpo (os passos antigos têm o tamanho anterior).
 static async redimensionar(nw, nh, ancora = "c") {
  const v = Tela.validar(nw, nh);
  if (!v.ok) throw new Error(v.erro);
  const ow = W, oh = H;
  if (v.w === ow && v.h === oh) return null;
  if (typeof commit === "function") commit();
  if (typeof playing !== "undefined" && playing && $("stop")) $("stop").click();
  setStatus("● Preparando o redimensionamento…", "#e88c2a");
  const p = await Projeto.preparar({ verificar: true });
  if (!p) throw new Error("O projeto mudou durante a operação. Tente de novo.");
  const { dx, dy } = Tela.deslocamento(ow, oh, v.w, v.h, ancora);
  const reg = Tela.deslocarRegistro(p.registro, dx, dy);
  reg.w = v.w; reg.h = v.h;
  const blobs = new Map(p.blobs);                        // imagens que não dependem do tamanho (referências) seguem iguais
  const feitos = new Map();                              // "modo|refAntiga" → refNova (desenhos iguais viram um arquivo só)
  let n = 0; const total = reg.frames.reduce((s, f) => s + f.L.filter(Boolean).length, 0);
  const trocar = async (ref, modo) => {
   if (typeof ref !== "string" || !ref.startsWith("img/")) return ref;
   const chave = modo + "|" + ref;
   if (feitos.has(chave)) return feitos.get(chave);
   const orig = p.blobs.get(ref.slice(4, -4));
   if (!orig) { feitos.set(chave, null); return null; }
   const novo = await Projeto._reenquadrar(orig, ow, oh, v.w, v.h, dx, dy, modo);
   const id = await Memoria.idDeBlob(novo); blobs.set(id, novo);
   const nova = `img/${id}.png`; feitos.set(chave, nova);
   if (++n % 4 === 0) setStatus(`● Redimensionando… ${Math.min(n, total)} de ${total}`, "#e88c2a");
   return nova;
  };
  for (const f of reg.frames) {
   for (let l = 0; l < f.L.length; l++) f.L[l] = await trocar(f.L[l], l === 0 ? "fundo" : "vazio");
   for (const lista of Object.values(f.grp || {})) for (const g of lista) g.m = await trocar(g.m, "vazio");
  }
  for (let i = 0; i < (reg.masks || []).length; i++) reg.masks[i] = await trocar(reg.masks[i], "mascara");
  await Projeto.carregar(reg, ref => blobs.get(ref.slice(4, -4)) || null);
  hasUnsavedChanges = true; triggerAutoSave();
  setStatus(`● Tela redimensionada para ${v.w} × ${v.h}`, "#7ec699");
  return { w: v.w, h: v.h, dx, dy };
 }

 static async abrirArquivo(arquivo) {
  const cab = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());
  if (cab[0] === 0x50 && cab[1] === 0x4B) {                        // "PK": zip
   const z = await Zip.abrir(arquivo), e = z.entradas.get("projeto.json");
   if (!e) throw new Error("Este arquivo .zip não é um projeto do Crivas (falta o projeto.json).");
   const rec = JSON.parse(new TextDecoder().decode(await e.bytes(64e6)));
   await Projeto.carregar(rec, ref => { const en = z.entradas.get(ref); return en ? en.blob("image/png", LIM.imagemMB * 1e6) : null; });
  } else {                                                          // .json / .crivas antigos (imagens em base64)
   await Projeto.carregar(JSON.parse(await arquivo.text()), null);
  }
 }

 // Último autosave (IndexedDB). Devolve o nome do projeto ou null se não há.
 static async lerNomeAutosave() {
  const r = await Projeto._tx("proj", "readonly", t => t.objectStore("proj").get("autosave")).catch(() => null);
  if (!r) return null;
  const rec = r.projeto || r;
  if (!rec || !Array.isArray(rec.frames) || !rec.frames.length) return null;
  return String(rec.projectName || "Projeto sem título");
 }
 static async restaurarAutosave() {
  const r = await Projeto._tx("proj", "readonly", t => t.objectStore("proj").get("autosave"));
  if (!r) throw new Error("Nenhum projeto salvo neste navegador.");
  if (!r.projeto) { await Projeto.carregar(r, null); return; }      // autosave do formato antigo (imagens em base64)
  const ids = new Set();
  r.projeto.frames.forEach(f => { (f.L || []).forEach(u => { if (typeof u === "string" && u.startsWith("img/")) ids.add(u.slice(4, -4)); }); Object.values(f.grp || {}).forEach(a => a.forEach(g => { if (g && typeof g.m === "string") ids.add(g.m.slice(4, -4)); })); }); (r.projeto.masks||[]).forEach(u=>{if(typeof u==="string"&&u.startsWith("img/"))ids.add(u.slice(4,-4));}); (r.projeto.references||[]).forEach(v=>{if(v&&typeof v.image==="string"&&v.image.startsWith("img/"))ids.add(v.image.slice(4,-4));});
  if (r.projeto && r.projeto.audio && typeof r.projeto.audio.ref === "string") ids.add(r.projeto.audio.ref.slice(4, -4));
  const mapa = new Map();
  await Projeto._tx("celulas", "readonly", t => { const c = t.objectStore("celulas"); ids.forEach(id => { const rq = c.get(id); rq.onsuccess = () => { if (rq.result) mapa.set(id, rq.result); }; }); });
  ids.forEach(id => { if (mapa.has(id)) Projeto._noBanco.add(id); });
  await Projeto.carregar(r.projeto, ref => mapa.get(ref.slice(4, -4)) || null);
 }
}
