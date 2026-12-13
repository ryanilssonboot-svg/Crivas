"use strict";
/* =====================================================================
   desenho-ui.js — Tela de desenho no estilo "Canva":
   · Painel lateral "Pincéis": lista de pincéis, cores e tamanho (usa os controles que já existem).
   · Barra flutuante de ferramentas sobre a área de trabalho (pincel, borracha, balde, formas, texto).
   ===================================================================== */
class DesenhoUI {
 static CORES = ["#111111", "#ffffff", "#e5484d", "#ff9a3c", "#ffd36b", "#30a46c", "#19c7d6", "#3b82f6", "#6a4dff", "#c2409a", "#8b5a2b", "#9aa0b0"];
 static PILULA = [["brush", "Pincel", "M4 20l4-1L19 8l-3-3L5 16z"], ["eraser", "Borracha", "M5 15l8-9 6 6-6 7H8z"], ["fill", "Balde de tinta", "M6 10l6-6 6 6-6 8zM20 16c1 2 1 3 0 4"],
  ["rectangle", "Formas", "M5 6h14v12H5z"], ["text", "Texto", "M5 6V4h14v2M12 4v16"]];

 static brushes() { return typeof Pinceis !== "undefined" ? Object.entries(Pinceis.PONTAS).map(([id, p]) => [id, p.nome]) : []; }
 static svg(d) { return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`; }

 static montarPainel() {
  const rail = document.getElementById("rail"), wrap = document.getElementById("pane-wrap");
  if (!rail || !wrap || document.getElementById("pane-pinceis")) return;
  const btn = document.createElement("button"); btn.className = "rail-btn"; btn.dataset.pane = "pinceis"; btn.title = "Pincéis, cores e tamanho";
  btn.innerHTML = "<i>✎</i><span>Pincéis</span>"; rail.insertBefore(btn, rail.firstChild);
  if (typeof abas !== "undefined") abas.push(btn);          // a troca de painéis (painel.js) só conhece os botões que existiam ao carregar
  btn.onclick = () => abrirAba("pinceis");
  const pane = document.createElement("section"); pane.className = "pane"; pane.id = "pane-pinceis";
  pane.innerHTML = `<div class="dp-h">Pincéis</div><div id="dpBrushes" class="dp-lista"></div>
   <div class="dp-h">Cores</div><div id="dpCores" class="dp-cores"></div><button type="button" id="dpOutra" class="dp-btn">＋ Outra cor…</button>
   <div class="dp-h">Tamanho <span id="dpTamV"></span></div><input type="range" id="dpTam" min="1" max="60" aria-label="Tamanho do pincel">`;
  wrap.appendChild(pane);
  const sz = document.getElementById("size"), tam = pane.querySelector("#dpTam"), tv = pane.querySelector("#dpTamV");
  tam.value = sz.value; tv.textContent = sz.value + " px";
  tam.oninput = () => { sz.value = tam.value; sz.dispatchEvent(new Event("input", { bubbles: true })); tv.textContent = tam.value + " px"; };
  sz.addEventListener("input", () => { tam.value = sz.value; tv.textContent = sz.value + " px"; });
  const cores = pane.querySelector("#dpCores");
  DesenhoUI.CORES.forEach(c => { const b = document.createElement("button"); b.type = "button"; b.className = "dp-cor"; b.style.background = c; b.title = c; b.setAttribute("aria-label", "Cor " + c); b.onclick = () => { S.color = c; document.getElementById("color").value = c; triggerAutoSave(); DesenhoUI.atualizar(); }; cores.appendChild(b); });
  pane.querySelector("#dpOutra").onclick = () => { const cb = document.getElementById("colorBtn"); if (cb) cb.click(); };
  rail.addEventListener("click", e => { if (e.target.closest(".rail-btn")) setTimeout(DesenhoUI.atualizar, 50); });
  setInterval(() => { if (pane.classList.contains("on")) DesenhoUI.atualizar(); }, 500);
 }
 static atualizar() {
  const lista = document.getElementById("dpBrushes"); if (!lista) return;
  const ativo = typeof Pinceis !== "undefined" ? Pinceis.cfg.ponta : "", pro = typeof PinceisPro !== "undefined" && PinceisPro.alterado();
  const chave = DesenhoUI.brushes().map(b => b[0]).join() + "|" + ativo + "|" + pro;
  if (lista.dataset.k !== chave) {
   lista.dataset.k = chave; lista.innerHTML = "";
   DesenhoUI.brushes().forEach(([id, nome]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "dp-item" + (id === ativo ? " on" : ""); b.setAttribute("aria-pressed", id === ativo);
    b.innerHTML = `<span>${nome.replace(/[<>&]/g, "")}</span>${id === ativo && pro ? "<small>Pro ●</small>" : ""}`;
    b.onclick = () => { if (tool !== "brush" && tool !== "pencil") setTool("brush"); Pinceis.definir(id); Pinceis.sincronizarUI(); DesenhoUI.atualizar(); }; lista.appendChild(b);
   });
  }
  document.querySelectorAll("#dpCores .dp-cor").forEach(b => b.classList.toggle("on", b.title.toLowerCase() === String(S.color).toLowerCase()));
 }

 static montarPilula() {
  const st = document.getElementById("stage"); if (!st || document.getElementById("dpPilula")) return;
  const p = document.createElement("div"); p.id = "dpPilula"; p.setAttribute("role", "toolbar"); p.setAttribute("aria-label", "Ferramentas rápidas");
  DesenhoUI.PILULA.forEach(([t, nome, d]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.q = t; b.title = nome; b.setAttribute("aria-label", nome); b.innerHTML = DesenhoUI.svg(d); b.onclick = () => setTool(t); p.appendChild(b); });
  st.appendChild(p);
  const sync = () => { const t = st.dataset.tool; p.querySelectorAll("button").forEach(b => { const on = b.dataset.q === t || (b.dataset.q === "rectangle" && ["line", "circle", "rectangle"].includes(t)); b.classList.toggle("on", on); }); };
  setInterval(sync, 300); sync();
 }
 /* Barras de ferramentas do topo: ficam ocultas por padrão; um botão no topo abre/fecha (a escolha fica salva). */
 static CHAVE_BARRAS = "crivas_barras_abertas";
 static barras(abrir, salvar = true) {
  document.body.classList.toggle("barras-abertas", !!abrir);
  const b = document.getElementById("toggleBarsBtn");
  if (b) { b.setAttribute("aria-expanded", abrir ? "true" : "false"); b.classList.toggle("on", !!abrir); b.title = abrir ? "Ocultar as barras de ferramentas" : "Mostrar as barras de ferramentas"; }
  if (salvar) { try { localStorage.setItem(DesenhoUI.CHAVE_BARRAS, abrir ? "1" : "0"); } catch (_) {} }
 }
 static montarBarras() {
  const linha = document.getElementById("row-config"); if (!linha || document.getElementById("toggleBarsBtn")) return;
  const b = document.createElement("button"); b.type = "button"; b.id = "toggleBarsBtn"; b.className = "kr-btn home-nav-btn"; b.setAttribute("aria-controls", "row-tools"); b.textContent = "☰ Ferramentas";
  b.onclick = () => DesenhoUI.barras(!document.body.classList.contains("barras-abertas"));
  const ref = document.getElementById("workspaceBadge"); ref ? ref.after(b) : linha.appendChild(b);
  let aberto = false; try { aberto = localStorage.getItem(DesenhoUI.CHAVE_BARRAS) === "1"; } catch (_) {}
  DesenhoUI.barras(aberto, false);
  DesenhoUI.moverAcoes();
  document.addEventListener("DOMContentLoaded", DesenhoUI.moverAcoes); addEventListener("load", DesenhoUI.moverAcoes);   // alguns grupos são criados por outros scripts
 }
 /* Leva para a faixa de cima (junto de Exportar/Configurações) só: importar, guias, duplicar, espelhar, desfazer/refazer/limpar,
    painel, foco e tela cheia. Move os grupos inteiros, então os botões e seus eventos continuam os mesmos. */
 static moverAcoes() {
  const linha = document.getElementById("row-config"), ref = document.getElementById("toggleBarsBtn"); if (!linha || !ref) return;
  const grupo = f => { const b = [...document.querySelectorAll("#top-toolbars button")].find(f); return b ? b.closest(".kr-group") : null; };
  const lista = [grupo(b => /Importar/.test(b.textContent)), grupo(b => /Duplicar/.test(b.textContent)), document.getElementById("undo")?.closest(".kr-group"), document.getElementById("layoutControls"),
   document.getElementById("flipH")?.closest(".tb-group")];            // "Quadro" (inverter H/V, reset, tela): sempre visível
  let ancora = ref;
  lista.forEach(g => { if (!g) return; if (g.parentElement !== linha || g.previousElementSibling !== ancora) ancora.after(g); g.classList.add("top-acoes"); ancora = g; });
  // "Ferramenta" (tamanho, opacidade, cor, estabilizador, pincel, pressão) fica ao lado de "Simetria", dentro das barras que abrem/fecham
  const ferr = document.getElementById("size")?.closest(".tb-group"), sim = document.getElementById("simGroup");
  if (ferr && sim && sim.nextElementSibling !== ferr) sim.after(ferr);
  document.getElementById("row-ajustes")?.remove();
 }
 static iniciar() {
  if (typeof document === "undefined" || !document.getElementById("rail")) return;
  DesenhoUI.montarBarras(); DesenhoUI.montarPainel(); DesenhoUI.montarPilula(); DesenhoUI.atualizar();
 }
}
if (typeof document !== "undefined") DesenhoUI.iniciar();
