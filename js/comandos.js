"use strict";
/* =====================================================================
   comandos.js — Paleta de comandos (Ctrl+K) e atalhos personalizáveis.
   · Ctrl+K abre a busca de qualquer ferramenta/ação (ignora acentos e maiúsculas).
   · 📐 "Atalhos…" (também na paleta): mudar, limpar ou restaurar a tecla de cada comando,
     com aviso de conflito; exportar/importar a configuração (JSON).
   · Trocar a tecla de um comando desliga a tecla antiga dele. Guardado no navegador.
   ===================================================================== */
class Comandos {
 static CHAVE = "crivas_atalhos_v1";
 static custom = {};
 static lista = [];
 static RESERVADOS = ["Ctrl+K"];
 static ACOES = [   // botões que já existem na interface
  ["undo", "Desfazer"], ["redo", "Refazer"], ["play", "Reproduzir / pausar"], ["stop", "Parar e voltar ao início"], ["save", "Salvar projeto"], ["open", "Abrir projeto"],
  ["openExport", "Exportar…"], ["fitViewBtn", "Ajustar à janela"], ["zoomInBtn", "Aumentar zoom"], ["zoomOutBtn", "Diminuir zoom"], ["flipH", "Espelhar vista na horizontal"],
  ["flipV", "Espelhar vista na vertical"], ["resizeCanvasBtn", "Tamanho da tela…"], ["backHomeBtn", "Voltar à tela inicial"], ["focusModeBtn", "Modo foco"], ["fullscreenBtn", "Tela cheia"]];

 /* ---------- puras ---------- */
 static normalizar(e) {
  const k = e && e.key; if (!k || ["Control", "Shift", "Alt", "Meta"].includes(k)) return null;
  const tecla = k === " " ? "Espaço" : k.length === 1 ? k.toUpperCase() : k, p = [];
  if (e.ctrlKey || e.metaKey) p.push("Ctrl");
  if (e.altKey) p.push("Alt");
  if (e.shiftKey && (k.length > 1 || /[a-z]/i.test(k))) p.push("Shift");
  p.push(tecla); return p.join("+");
 }
 static semAcento(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
 // 0 = não casa; maior = melhor
 static pontuar(nome, consulta) {
  const n = Comandos.semAcento(nome), q = Comandos.semAcento(consulta).trim();
  if (!q) return 1; if (n === q) return 100; if (n.startsWith(q)) return 80;
  const ws = q.split(/\s+/); if (ws.every(w => n.includes(w))) return 60 - Math.min(30, n.indexOf(ws[0]));
  let i = 0; for (const c of n) if (c === q[i]) i++;
  return i === q.length ? 10 : 0;
 }
 // "Balde (B)" → "B"; devolve "" se o parêntese final não parece um atalho.
 static padraoDeTitulo(t) {
  const m = /\(([^()]{1,18})\)\s*$/.exec(String(t || "")); if (!m) return "";
  const c = m[1].trim().replace(/\s*\+\s*/g, "+");
  if (!/^((Ctrl|Alt|Shift)\+)*([A-Za-z0-9\[\]\.,;'\/\\\-=]|F\d{1,2}|Enter|Delete|Esc|Tab|Espaço)$/i.test(c)) return "";
  return c.split("+").map(p => p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1).toLowerCase()).join("+");
 }
 static nomeDeTitulo(t) { return String(t || "").replace(/\s*\([^()]{1,18}\)\s*$/, "").trim(); }
 static efetivo(cmd, custom = Comandos.custom) { return custom[cmd.id] !== undefined ? custom[cmd.id] : cmd.padrao; }
 // Outro comando que já usa `combo` (ou null).
 static conflito(lista, custom, id, combo) {
  if (!combo) return null;
  if (Comandos.RESERVADOS.includes(combo)) return { nome: "Paleta de comandos (fixo)" };
  return lista.find(c => c.id !== id && Comandos.efetivo(c, custom) === combo) || null;
 }
 static limpar(o) {
  const r = {}; if (!o || typeof o !== "object" || Array.isArray(o)) return r;
  Object.keys(o).slice(0, 300).forEach(id => { const v = o[id]; if (/^[\w:.\-]{1,60}$/.test(id) && typeof v === "string" && (v === "" || /^((Ctrl|Alt|Shift)\+)*(\S|F\d{1,2}|\p{L}{2,12})$/u.test(v))) r[id] = v; });
  return r;
 }
 static salvar() { try { localStorage.setItem(Comandos.CHAVE, JSON.stringify(Comandos.custom)); } catch (_) {} }
 static ler() { try { Comandos.custom = Comandos.limpar(JSON.parse(localStorage.getItem(Comandos.CHAVE) || "null")); } catch (_) { Comandos.custom = {}; } }

 /* ---------- registro (a partir da interface atual) ---------- */
 static montar() {
  const L = [], vistos = new Set(), add = (id, nome, padrao, fn) => { if (!vistos.has(id)) { vistos.add(id); L.push({ id, nome, padrao: padrao || "", fn }); } };
  document.querySelectorAll("[data-t]").forEach(b => {
   const t = b.dataset.t; if (!t) return;
   const tit = b.getAttribute("title") || b.textContent.trim();
   add("ferramenta:" + t, "Ferramenta: " + (Comandos.nomeDeTitulo(tit) || t), Comandos.padraoDeTitulo(tit), () => setTool(t));
  });
  Comandos.ACOES.forEach(([id, nome]) => { const b = document.getElementById(id); if (b) add("acao:" + id, nome, Comandos.padraoDeTitulo(b.getAttribute("title")), () => b.click()); });
  const g = (id, nome, cond, fn, padrao) => { if (cond()) add(id, nome, padrao || "", fn); };
  g("x:guias", "Guias: janela de réguas, grade e ponto de fuga", () => typeof Guias !== "undefined", () => Guias.abrir());
  g("x:guias-vis", "Guias: mostrar/ocultar tudo", () => typeof Guias !== "undefined", () => { Guias.cfg.mostrar = !Guias.cfg.mostrar; Guias.sync(); render(); }, "Ctrl+;");
  g("x:pincelpro", "Pincel Pro: curva, velocidade e ponta", () => typeof PinceisPro !== "undefined", () => PinceisPro.abrir());
  g("x:movimento", "Movimento: quadros-chave, câmera e loop", () => typeof Trilhas !== "undefined", () => Trilhas.abrir());
  g("x:audio", "Áudio da linha do tempo", () => typeof AudioProj !== "undefined", () => AudioProj.abrir());
  g("x:vetor", "Nova camada vetorial", () => typeof Vetor !== "undefined", () => Vetor.novaCamada());
  g("x:exportpro", "Exportar para produção (spritesheet, lote, Lottie)", () => typeof ExportarPro !== "undefined", () => ExportarPro.abrir());
  g("x:bib-salvar", "Salvar na biblioteca do navegador", () => typeof Biblioteca !== "undefined", () => Biblioteca.salvarAtual());
  g("x:modelo", "Salvar projeto atual como modelo…", () => typeof Modelos !== "undefined", () => Modelos.salvarAtualModal());
  g("x:instalar", "Instalar o Crivas como aplicativo", () => typeof CrivasPWA !== "undefined" && CrivasPWA.podeInstalar(), () => CrivasPWA.instalar());
  g("x:config", "Configurações e temas…", () => typeof Tema !== "undefined", () => Tema.abrir(), "Ctrl+,");
  add("x:atalhos", "Atalhos de teclado: personalizar…", "", () => Comandos.abrirAtalhos());
  Comandos.lista = L; return L;
 }

 /* ---------- paleta ---------- */
 static abrirPaleta() {
  let m = document.getElementById("paletaComandos");
  if (m) { m.remove(); return; }
  Comandos.montar();
  m = document.createElement("div"); m.id = "paletaComandos"; m.className = "kr-modal-overlay open"; m.style.alignItems = "flex-start"; m.style.paddingTop = "12vh";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);border-radius:12px;width:min(520px,92vw);box-shadow:0 12px 40px rgba(0,0,0,.6);overflow:hidden">
   <input id="pcBusca" type="text" placeholder="Digite um comando… (Esc fecha)" autocomplete="off" style="width:100%;box-sizing:border-box;padding:12px 14px;background:var(--n-1b1b20,#1b1b20);color:var(--n-eeeeee,#eeeeee);border:0;border-bottom:1px solid var(--n-444444,#444444);font-size:15px;outline:none">
   <div id="pcLista" role="listbox" style="max-height:50vh;overflow:auto"></div></div>`;
  document.body.appendChild(m);
  const busca = m.querySelector("#pcBusca"), lista = m.querySelector("#pcLista"); let itens = [], sel = 0;
  const fechar = () => { m.remove(); };
  const rodar = c => { fechar(); setTimeout(() => { try { c.fn(); } catch (_) { setStatus("● Não foi possível executar este comando", "#e5484d"); } }, 0); };
  const desenhar = () => {
   itens = Comandos.lista.map(c => [c, Comandos.pontuar(c.nome, busca.value)]).filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 14).map(p => p[0]);
   sel = Math.min(sel, Math.max(0, itens.length - 1)); lista.innerHTML = "";
   itens.forEach((c, i) => {
    const d = document.createElement("div"); d.setAttribute("role", "option");
    d.style.cssText = "display:flex;justify-content:space-between;gap:12px;padding:8px 14px;cursor:pointer;font-size:13px;" + (i === sel ? "background:#3a3470" : "");
    const a = document.createElement("span"); a.textContent = c.nome; const k = document.createElement("kbd"); k.textContent = Comandos.efetivo(c); k.style.cssText = "opacity:.7;font-size:11px";
    d.append(a, k); d.onclick = () => rodar(c); d.onmousemove = () => { if (sel !== i) { sel = i; desenhar(); } }; lista.appendChild(d);
   });
   if (!itens.length) lista.innerHTML = '<div style="padding:12px 14px;opacity:.7;font-size:13px">Nenhum comando encontrado</div>';
  };
  busca.oninput = () => { sel = 0; desenhar(); };
  busca.onkeydown = e => {
   if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
   else if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); desenhar(); }
   else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); desenhar(); }
   else if (e.key === "Enter") { e.preventDefault(); if (itens[sel]) rodar(itens[sel]); }
   e.stopPropagation();
  };
  m.addEventListener("pointerdown", e => { if (e.target === m) fechar(); });
  desenhar(); busca.focus();
 }

 /* ---------- editor de atalhos ---------- */
 static abrirAtalhos() {
  Comandos.montar();
  let m = document.getElementById("atalhosModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "atalhosModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:14px 16px;border-radius:10px;width:min(560px,94vw);max-height:84vh;display:flex;flex-direction:column;gap:8px;font-size:13px">
   <strong>⌨ Atalhos de teclado</strong><small style="opacity:.7">Clique em "Alterar" e aperte a nova combinação. Esc cancela. Ctrl+K (paleta) é fixo.</small>
   <div id="atMsg" style="color:#ffb34d;min-height:16px"></div><div id="atLista" style="overflow:auto;flex:1"></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="atRest">Restaurar tudo</button><button type="button" id="atExp">Exportar</button><button type="button" id="atImp">Importar…</button><button type="button" id="atFechar">Fechar</button></div>
   <input type="file" id="atArq" accept="application/json,.json" hidden></div>`;
  document.body.appendChild(m);
  const msg = t => { m.querySelector("#atMsg").textContent = t || ""; }, lista = m.querySelector("#atLista");
  const desenhar = () => {
   lista.innerHTML = "";
   Comandos.lista.forEach(c => {
    const li = document.createElement("div"); li.style.cssText = "display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--n-333333,#333333)";
    const n = document.createElement("span"); n.textContent = c.nome; n.style.flex = "1";
    const k = document.createElement("kbd"); k.textContent = Comandos.efetivo(c) || "—"; k.style.cssText = "min-width:70px;text-align:center;opacity:.85";
    const alt = document.createElement("button"); alt.type = "button"; alt.textContent = "Alterar";
    const rm = document.createElement("button"); rm.type = "button"; rm.textContent = "Limpar"; rm.onclick = () => { Comandos.custom[c.id] = ""; Comandos.salvar(); msg(""); desenhar(); };
    const pd = document.createElement("button"); pd.type = "button"; pd.textContent = "Padrão"; pd.disabled = Comandos.custom[c.id] === undefined; pd.onclick = () => { delete Comandos.custom[c.id]; Comandos.salvar(); msg(""); desenhar(); };
    alt.onclick = () => {
     k.textContent = "Aperte…"; Comandos._capturando = true;
     const tecla = e => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === "Escape") { off(); desenhar(); return; }
      const combo = Comandos.normalizar(e); if (!combo) return;
      const outro = Comandos.conflito(Comandos.lista, Comandos.custom, c.id, combo);
      off(); if (outro) { msg(`"${combo}" já é usado por: ${outro.nome}`); desenhar(); return; }
      if (combo === c.padrao) delete Comandos.custom[c.id]; else Comandos.custom[c.id] = combo;
      Comandos.salvar(); msg(""); desenhar();
     };
     const off = () => { window.removeEventListener("keydown", tecla, true); Comandos._capturando = false; };
     window.addEventListener("keydown", tecla, true);
    };
    li.append(n, k, alt, rm, pd); lista.appendChild(li);
   });
  };
  m.querySelector("#atRest").onclick = () => { Comandos.custom = {}; Comandos.salvar(); msg(""); desenhar(); };
  m.querySelector("#atExp").onclick = () => baixar(new Blob([JSON.stringify({ crivasAtalhos: 1, atalhos: Comandos.custom }, null, 1)], { type: "application/json" }), "crivas-atalhos.json");
  m.querySelector("#atImp").onclick = () => m.querySelector("#atArq").click();
  m.querySelector("#atArq").onchange = async e => {
   const f = e.target.files[0]; e.target.value = ""; if (!f) return;
   try { const j = JSON.parse(await f.text()); Comandos.custom = Comandos.limpar(j.atalhos || j); Comandos.salvar(); msg("Atalhos importados."); desenhar(); } catch (_) { msg("Arquivo inválido."); }
  };
  m.querySelector("#atFechar").onclick = () => m.remove();
  m.addEventListener("pointerdown", e => { if (e.target === m) m.remove(); });
  desenhar();
 }

 static iniciar() {
  if (typeof document === "undefined") return;
  Comandos.ler();
  window.addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
   if (Comandos._capturando) return;
   const combo = Comandos.normalizar(e); if (!combo) return;
   if (combo === "Ctrl+K") { e.preventDefault(); e.stopImmediatePropagation(); Comandos.abrirPaleta(); return; }
   if (typeof isTextEntry === "function" && isTextEntry(e)) return;
   if (!Object.keys(Comandos.custom).length) return;
   if (!Comandos.lista.length) Comandos.montar();
   const novo = Comandos.lista.find(c => Comandos.custom[c.id] && Comandos.custom[c.id] === combo && combo !== c.padrao);
   if (novo) { e.preventDefault(); e.stopImmediatePropagation(); novo.fn(); return; }
   const antigo = Comandos.lista.find(c => c.padrao === combo && Comandos.custom[c.id] !== undefined && Comandos.custom[c.id] !== c.padrao);
   if (antigo && !Comandos.lista.some(c => Comandos.efetivo(c) === combo)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  setTimeout(Comandos.montar, 0);
 }
}
if (typeof document !== "undefined") Comandos.iniciar();
