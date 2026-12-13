"use strict";
/* =====================================================================
   biblioteca.js — Projetos guardados no navegador (com miniaturas) e modelos de projeto.
   · "Projetos neste navegador" na tela inicial: abrir, renomear, duplicar, excluir, buscar.
   · Salvar na biblioteca guarda um .crivas completo no IndexedDB deste navegador
     (continua valendo salvar em arquivo para backup: limpar os dados do site apaga a biblioteca).
   · Modelos: prontos e "salvar projeto atual como modelo" (tamanho, fps, camadas, guias).
   ===================================================================== */
class Modelos {
 static CHAVE = "crivas_modelos_v1";
 static PADRAO = [
  { id: "storyboard", nome: "Storyboard", desc: "Full HD · 12 fps · esboço, arte e texto", w: 1920, h: 1080, fps: 12, ws: "animation", camadas: ["Esboço", "Arte", "Texto"], guias: { v: [640, 1280], h: [360, 720] } },
  { id: "caminhada", nome: "Ciclo de caminhada", desc: "HD · 12 fps · linha do chão e grade", w: 1280, h: 720, fps: 12, ws: "animation", camadas: ["Esboço", "Personagem"], guias: { h: [600], grade: true, passo: 80 } },
  { id: "social", nome: "Animação para redes sociais", desc: "Vertical 1080×1920 · 24 fps · margens seguras", w: 1080, h: 1920, fps: 24, ws: "animation", camadas: ["Fundo", "Arte", "Texto"], guias: { v: [90, 990], h: [250, 1670] } },
  { id: "folha", nome: "Folha de personagem", desc: "2048×2048 · grade de 256 px", w: 2048, h: 2048, fps: 12, ws: "drawing", camadas: ["Esboço", "Cor", "Linhas"], guias: { v: [1024], h: [1024], grade: true, passo: 256 } }];
 static usuario = [];

 static limpar(m) {
  if (!m || typeof m !== "object") return null;
  const n = (v, a, b, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  const nome = String(m.nome || "").replace(/[<>]/g, "").trim().slice(0, 60); if (!nome) return null;
  const camadas = (Array.isArray(m.camadas) ? m.camadas : []).slice(0, 30).map(c => String(c).replace(/[<>]/g, "").trim().slice(0, 40)).filter(Boolean);
  const guias = typeof Guias !== "undefined" ? Guias.limpar(m.guias) : null;
  return { id: String(m.id || "u" + Date.now().toString(36)).replace(/[^\w-]/g, "").slice(0, 30) || "u0", nome, desc: String(m.desc || "").replace(/[<>]/g, "").slice(0, 100), w: n(m.w, 64, 4096, 1280), h: n(m.h, 64, 4096, 720), fps: n(m.fps, 1, 60, 12),
   ws: ["animation", "drawing", "video"].includes(m.ws) ? m.ws : (m.ws === "design" ? "drawing" : "animation"), camadas: camadas.length ? camadas : ["Camada de pintura"], guias };
 }
 static ler() { try { const a = JSON.parse(localStorage.getItem(Modelos.CHAVE) || "[]"); Modelos.usuario = (Array.isArray(a) ? a : []).slice(0, 30).map(Modelos.limpar).filter(Boolean); } catch (_) { Modelos.usuario = []; } }
 static gravar() { try { localStorage.setItem(Modelos.CHAVE, JSON.stringify(Modelos.usuario)); } catch (_) {} }
 static todos() { return [...Modelos.PADRAO.map(Modelos.limpar).filter(Boolean).map(m => ({ ...m, embutido: true })), ...Modelos.usuario]; }

 static async aplicar(m) {
  const antes = F;
  await createNewProject(m.ws, { w: m.w, h: m.h });
  if (F === antes) return;                                           // a pessoa cancelou
  S.fps = m.fps; $("fpsInput").value = m.fps;
  LM[1].n = m.camadas[0];
  for (let i = 1; i < m.camadas.length; i++) addLayer(m.camadas[i]);
  li = 1;
  if (typeof Guias !== "undefined") Guias.carregar(m.guias);
  currentProjectName = m.nome; lays(); updateTimeline(); render(); triggerAutoSave();
 }
 static atual() {
  const camadas = LM.slice(1).map(m => m.n);
  return Modelos.limpar({ nome: "", w: W, h: H, fps: S.fps || 12, ws: currentWorkspace, camadas, guias: typeof Guias !== "undefined" ? Guias.cfg : null });
 }
 static salvarAtualModal() {
  let m = document.getElementById("modeloModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "modeloModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:16px 18px;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:9px;min-width:270px">
   <strong>Salvar como modelo</strong><small style="opacity:.7">Guarda tamanho, fps, nomes das camadas e guias (não o desenho).</small>
   <input id="mdNome" type="text" maxlength="60" placeholder="Nome do modelo" style="padding:7px;background:var(--n-1b1b20,#1b1b20);color:var(--n-eeeeee,#eeeeee);border:1px solid var(--n-444444,#444444);border-radius:6px">
   <div id="mdMsg" style="color:#ffb34d;min-height:16px"></div>
   <div style="display:flex;gap:6px"><button type="button" id="mdOk">Salvar modelo</button><button type="button" id="mdFechar">Cancelar</button></div></div>`;
  document.body.appendChild(m);
  const nome = m.querySelector("#mdNome"); nome.focus();
  const salvar = () => {
   const mod = Modelos.atual(), n = nome.value.trim(); if (!mod || !n) { m.querySelector("#mdMsg").textContent = "Dê um nome ao modelo."; return; }
   if (Modelos.usuario.length >= 30) { m.querySelector("#mdMsg").textContent = "Limite de 30 modelos."; return; }
   Modelos.usuario.push({ ...mod, nome: n.slice(0, 60), id: "u" + Date.now().toString(36), desc: `${mod.w}×${mod.h} · ${mod.fps} fps` }); Modelos.gravar(); m.remove();
   setStatus("● Modelo salvo", "#7ec699"); Biblioteca.atualizar();
  };
  m.querySelector("#mdOk").onclick = salvar; m.querySelector("#mdFechar").onclick = () => m.remove();
  nome.onkeydown = e => { if (e.key === "Enter") salvar(); if (e.key === "Escape") m.remove(); e.stopPropagation(); };
 }
}

class Biblioteca {
 static atualId = null; static _db = null; static _urls = [];

 /* ---------- puras ---------- */
 static limparNome(s) { return String(s || "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 80) || "Projeto sem título"; }
 static ordenar(l) { return [...l].sort((a, b) => b.atualizado - a.atualizado); }
 static filtrar(l, q) { const t = Comandos_semAcento(q).trim(); return t ? l.filter(p => Comandos_semAcento(p.nome).includes(t)) : l; }
 static nomeCopia(nome, existentes) {
  const set = new Set(existentes), base = `${nome} (cópia)`; if (!set.has(base)) return base;
  let i = 2; while (set.has(`${nome} (cópia ${i})`)) i++; return `${nome} (cópia ${i})`;
 }
 static tamanho(b) { return b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(0) + " KB" : (b / 1048576).toFixed(1).replace(".", ",") + " MB"; }

 /* ---------- armazenamento (IndexedDB próprio) ---------- */
 static abrirDb() {
  if (Biblioteca._db) return Promise.resolve(Biblioteca._db);
  return new Promise((res, rej) => {
   const rq = indexedDB.open("crivas_biblioteca", 1);
   rq.onupgradeneeded = () => { rq.result.createObjectStore("meta", { keyPath: "id" }); rq.result.createObjectStore("dados"); };
   rq.onsuccess = () => { Biblioteca._db = rq.result; res(rq.result); }; rq.onerror = () => rej(rq.error);
  });
 }
 static async tx(lojas, modo, fn) {
  const db = await Biblioteca.abrirDb();
  return new Promise((res, rej) => { const t = db.transaction(lojas, modo); let r; try { r = fn(...lojas.map(n => t.objectStore(n))); } catch (e) { rej(e); return; } t.oncomplete = () => res(r && "result" in r ? r.result : r); t.onerror = t.onabort = () => rej(t.error || new Error("Falha ao gravar")); });
 }
 static listar() { return Biblioteca.tx(["meta"], "readonly", m => m.getAll()).then(l => Biblioteca.ordenar(l || [])); }
 static meta(id) { return Biblioteca.tx(["meta"], "readonly", m => m.get(id)); }
 static dados(id) { return Biblioteca.tx(["dados"], "readonly", d => d.get(id)); }

 static async salvarAtual(novo) {
  try {
   setStatus("● Salvando na biblioteca…", "#e8a85b");
   const blob = await Projeto.gerarZip();
   const id = (!novo && Biblioteca.atualId) || "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
   const tw = 240, th = Math.max(1, Math.round(tw * H / W)), c = document.createElement("canvas"); c.width = tw; c.height = th;
   await CrivasRenderizar(c.getContext("2d"), cur, { w: tw, h: th, transparente: false });
   const thumb = await new Promise(r => c.toBlob(r, "image/png"));
   const meta = { id, nome: Biblioteca.limparNome(currentProjectName), atualizado: Date.now(), tam: blob.size, w: W, h: H, thumb };
   await Biblioteca.tx(["meta", "dados"], "readwrite", (m, d) => { m.put(meta); d.put(blob, id); });
   Biblioteca.atualId = id; setStatus("● Salvo na biblioteca do navegador", "#7ec699"); Biblioteca.atualizar(); return id;
  } catch (e) { setStatus("● Não foi possível salvar na biblioteca (" + ((e && e.name === "QuotaExceededError") ? "sem espaço no navegador" : (e && e.message) || "erro") + ")", "#e5484d"); }
 }
 static async abrir(id) {
  const blob = await Biblioteca.dados(id), meta = await Biblioteca.meta(id);
  if (!blob || !meta) { setStatus("● Projeto não encontrado na biblioteca", "#e5484d"); return; }
  Biblioteca._abrindo = true;
  try { await Projeto.abrirArquivo(new File([blob], meta.nome + ".crivas", { type: "application/zip" })); Biblioteca.atualId = id; } finally { Biblioteca._abrindo = false; }
 }
 static async renomear(id, nome) { const m = await Biblioteca.meta(id); if (!m) return; m.nome = Biblioteca.limparNome(nome); await Biblioteca.tx(["meta"], "readwrite", s => s.put(m)); Biblioteca.atualizar(); }
 static async duplicar(id) {
  const [m, d, todos] = await Promise.all([Biblioteca.meta(id), Biblioteca.dados(id), Biblioteca.listar()]); if (!m || !d) return;
  const novo = { ...m, id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nome: Biblioteca.nomeCopia(m.nome, todos.map(p => p.nome)), atualizado: Date.now() };
  await Biblioteca.tx(["meta", "dados"], "readwrite", (a, b) => { a.put(novo); b.put(d, novo.id); }); Biblioteca.atualizar();
 }
 static async excluir(id) { await Biblioteca.tx(["meta", "dados"], "readwrite", (a, b) => { a.delete(id); b.delete(id); }); if (Biblioteca.atualId === id) Biblioteca.atualId = null; Biblioteca.atualizar(); }

 /* ---------- tela inicial ---------- */
 static async atualizar() {
  const grade = document.getElementById("bibGrade"); if (!grade) return;
  Biblioteca._urls.forEach(u => URL.revokeObjectURL(u)); Biblioteca._urls = [];
  let lista = []; try { lista = Biblioteca.filtrar(await Biblioteca.listar(), (document.getElementById("bibBusca") || {}).value || ""); } catch (_) {}
  grade.innerHTML = "";
  if (!lista.length) grade.innerHTML = '<div class="bib-vazio">Nenhum projeto salvo na biblioteca ainda. Dentro do estúdio, use Ctrl+K → "Salvar na biblioteca".</div>';
  lista.forEach(p => {
   const c = document.createElement("div"); c.className = "bib-card"; c.title = `${p.nome}\n${new Date(p.atualizado).toLocaleDateString("pt-BR")} · ${Biblioteca.tamanho(p.tam)} · ${p.w}×${p.h}`;
   const th = document.createElement("div"); th.className = "bib-thumb"; th.setAttribute("role", "button"); th.tabIndex = 0;
   if (p.thumb) { const u = URL.createObjectURL(p.thumb); Biblioteca._urls.push(u); th.style.backgroundImage = `url(${u})`; }
   th.onclick = () => Biblioteca.abrir(p.id); th.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); Biblioteca.abrir(p.id); } };
   const nome = document.createElement("a"); nome.className = "bib-nome"; nome.href = "#"; nome.textContent = p.nome; nome.onclick = e => { e.preventDefault(); Biblioteca.abrir(p.id); };
   const ac = document.createElement("div"); ac.className = "bib-acoes";
   const bt = (t, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = fn; ac.appendChild(b); return b; };
   bt("Renomear", () => { const i = document.createElement("input"); i.value = p.nome; i.maxLength = 80; i.className = "bib-renomear"; nome.replaceWith(i); i.focus(); i.select(); const ok = () => Biblioteca.renomear(p.id, i.value); i.onkeydown = e => { if (e.key === "Enter") ok(); if (e.key === "Escape") Biblioteca.atualizar(); e.stopPropagation(); }; i.onblur = ok; });
   bt("Duplicar", () => Biblioteca.duplicar(p.id));
   const ex = bt("Excluir", () => { if (ex.dataset.c) { Biblioteca.excluir(p.id); return; } ex.dataset.c = 1; ex.textContent = "Confirmar?"; setTimeout(() => { if (ex.isConnected) { delete ex.dataset.c; ex.textContent = "Excluir"; } }, 3500); });
   c.append(th, nome, ac); grade.appendChild(c);
  });
  const lim = document.getElementById("bibLimpar"); if (lim) lim.hidden = !lista.length && !((document.getElementById("bibBusca") || {}).value);
  const busca = document.getElementById("bibBusca"); if (busca) busca.hidden = lista.length < 9 && !busca.value;
  const mod = document.getElementById("bibModelos"); if (!mod) return; mod.innerHTML = "";
  Modelos.todos().forEach(m => {
   const li = document.createElement("div"); li.className = "bib-modelo-item";
   const b = document.createElement("button"); b.type = "button"; b.className = "bib-modelo"; b.textContent = m.nome; b.title = `${m.nome} — ${m.desc || `${m.w}×${m.h} · ${m.fps} fps`}`;
   b.onclick = () => Modelos.aplicar(m); li.appendChild(b);
   if (!m.embutido) { const x = document.createElement("button"); x.type = "button"; x.className = "bib-modelo-x"; x.textContent = "✕"; x.title = "Remover este modelo"; x.onclick = () => { if (x.dataset.c) { Modelos.usuario = Modelos.usuario.filter(u => u.id !== m.id); Modelos.gravar(); Biblioteca.atualizar(); } else { x.dataset.c = 1; x.textContent = "Confirmar?"; setTimeout(() => { if (x.isConnected) { delete x.dataset.c; x.textContent = "✕"; } }, 3500); } }; li.appendChild(x); }
   mod.appendChild(li);
  });
 }
 static montarHome() {
  const main = document.querySelector("#home-screen .home-main"), intro = document.querySelector("#home-screen .home-intro");
  if (!main || document.getElementById("homeBiblioteca")) return;
  const s = document.createElement("section"); s.id = "homeBiblioteca"; s.className = "home-biblioteca";
  s.innerHTML = `<div class="bib-topo"><h2>Imagens recentes</h2><button type="button" id="bibLimpar" class="bib-link" hidden>Limpar</button><input id="bibBusca" type="search" placeholder="Buscar projeto…" aria-label="Buscar projeto" hidden></div>
   <div id="bibGrade" class="bib-grade"></div>`;
  intro ? intro.after(s) : main.prepend(s);
  if (intro) {
   const m = document.createElement("div"); m.className = "home-modelos";
   m.innerHTML = `<h2 class="home-modelos-titulo">Começar de um modelo</h2><div id="bibModelos" class="bib-modelos"></div>`;
   intro.appendChild(m);
  }
  s.querySelector("#bibBusca").oninput = Biblioteca.atualizar;
  const lim = s.querySelector("#bibLimpar");   // apaga os projetos guardados neste navegador (com confirmação)
  lim.onclick = async () => {
   if (!lim.dataset.c) { lim.dataset.c = 1; lim.textContent = "Apagar tudo? Clique para confirmar"; setTimeout(() => { if (lim.isConnected) { delete lim.dataset.c; lim.textContent = "Limpar"; } }, 4000); return; }
   delete lim.dataset.c; lim.textContent = "Limpar";
   try { await Biblioteca.tx(["meta", "dados"], "readwrite", (a, b) => { a.clear(); b.clear(); }); Biblioteca.atualId = null; } catch (_) {}
   Biblioteca.atualizar();
  };
 }
 static iniciar() {
  if (typeof document === "undefined" || typeof indexedDB === "undefined") return;
  Modelos.ler(); Biblioteca.montarHome(); Biblioteca.atualizar();
  const volta = document.getElementById("backHomeBtn"); if (volta) volta.addEventListener("click", () => setTimeout(Biblioteca.atualizar, 80));
  const _novo = createNewProject;
  createNewProject = async function (...a) { const antes = F; const r = await _novo.apply(this, a); if (F !== antes) Biblioteca.atualId = null; return r; };
  const _abrir = Projeto.abrirArquivo.bind(Projeto);
  Projeto.abrirArquivo = async function (f) { const r = await _abrir(f); if (!Biblioteca._abrindo) Biblioteca.atualId = null; return r; };
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "📁"; b.title = "Salvar na biblioteca do navegador (substitui a versão salva; Shift = salvar como novo)"; b.onclick = e => Biblioteca.salvarAtual(e.shiftKey); alvo.appendChild(b); }
 }
}
// busca sem acento (a mesma regra da paleta de comandos, sem depender dela estar carregada)
function Comandos_semAcento(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
if (typeof document !== "undefined") Biblioteca.iniciar();
