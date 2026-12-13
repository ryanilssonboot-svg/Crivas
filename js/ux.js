"use strict";
/* =====================================================================
   ux.js — Experiência de uso (Crivas 1.1.x). Carrega por último e só acrescenta/ajusta:
     · Aviso      toasts discretos (substitui alert()) e confirmação elegante (substitui confirm())
     · Anel       contorno do pincel/lápis/borracha com tamanho e forma reais
     · Sliders    duplo clique volta ao padrão; roda do mouse ajusta nas barras superiores
     · Atalhos    Ctrl+S, Ctrl+E, [ ], X, 0, ? (central de atalhos); dicas de atalho nos botões
     · Painéis    lembra painel esquerdo/linha do tempo recolhidos e a aba aberta
     · Rótulos    em telas médias os botões viram só ícone (com dica ao passar o mouse)
   ===================================================================== */
const $u = id => document.getElementById(id);
const horaCurta = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/* ---------- Avisos e confirmações ---------- */
const Aviso = (() => {
 const caixa = document.createElement("div"); caixa.id = "toasts"; caixa.setAttribute("role", "status"); caixa.setAttribute("aria-live", "polite");
 document.body.appendChild(caixa);
 function sumir(t) { if (!t.isConnected) return; t.classList.add("saindo"); setTimeout(() => t.remove(), 180); }
 function mostrar(msg, o = {}) {
  msg = String(msg);
  const tipo = o.tipo || "info";
  const dup = [...caixa.children].find(t => t.querySelector(".t-msg").textContent === msg);
  if (dup) { clearTimeout(dup._t); dup._t = setTimeout(() => sumir(dup), dup._ms); return dup; }
  const t = document.createElement("div"); t.className = "toast " + tipo;
  const m = document.createElement("span"); m.className = "t-msg"; m.textContent = msg; t.appendChild(m);
  if (o.acao) { const b = document.createElement("button"); b.type = "button"; b.textContent = o.acao[0]; b.onclick = () => { try { o.acao[1](); } finally { sumir(t); } }; t.appendChild(b); }
  const x = document.createElement("button"); x.type = "button"; x.className = "t-x"; x.textContent = "✕"; x.title = "Fechar"; x.setAttribute("aria-label", "Fechar aviso"); x.onclick = () => sumir(t); t.appendChild(x);
  while (caixa.children.length >= 4) caixa.firstChild.remove();
  caixa.appendChild(t);
  t._ms = o.ms || Math.min(10000, Math.max(tipo === "erro" ? 6000 : 3200, msg.length * 55));
  t._t = setTimeout(() => sumir(t), t._ms);
  return t;
 }
 let aberta = null;
 function confirmar(msg, o = {}) {
  if (aberta) return aberta;
  const { titulo = "Confirmar", ok = "Continuar", cancelar = "Cancelar", perigo = false, detalhe = "" } = o;
  aberta = new Promise(res => {
   const antes = document.activeElement;
   const ov = document.createElement("div"); ov.className = "kr-modal-overlay open"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-modal", "true");
   const box = document.createElement("div"); box.className = "kr-modal-box ux-confirm-box";
   const h = document.createElement("div"); h.className = "kr-modal-header"; const ht = document.createElement("strong"); ht.textContent = titulo; h.appendChild(ht);
   const p = document.createElement("div"); p.className = "ux-confirm-msg"; p.textContent = msg;
   const f = document.createElement("div"); f.className = "kr-modal-footer";
   const bc = document.createElement("button"); bc.type = "button"; bc.className = "kr-btn"; bc.textContent = cancelar;
   const bo = document.createElement("button"); bo.type = "button"; bo.className = "kr-btn" + (perigo ? " perigo" : " on"); bo.textContent = ok;
   f.append(bc, bo); box.append(h, p); if (detalhe) { const d = document.createElement("div"); d.className = "ux-confirm-det"; d.textContent = detalhe; box.appendChild(d); } box.appendChild(f);
   ov.appendChild(box); document.body.appendChild(ov);
   const fim = v => { document.removeEventListener("keydown", tecla, true); ov.remove(); aberta = null; try { antes && antes.focus && antes.focus(); } catch (_) {} res(v); };
   const tecla = e => {                                   // captura: impede os atalhos do app (Enter = play, Espaço = mão) enquanto a janela está aberta
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); fim(false); }
    else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === bc ? bo : bc).focus(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (document.activeElement === bo ? bo : bc).click(); }
   };
   bc.onclick = () => fim(false); bo.onclick = () => fim(true); ov.addEventListener("pointerdown", e => { if (e.target === ov) fim(false); });
   document.addEventListener("keydown", tecla, true);
   (perigo ? bc : bo).focus();
  });
  return aberta;
 }
 return { mostrar, confirmar, ok: (m, o) => mostrar(m, { ...o, tipo: "ok" }), erro: (m, o) => mostrar(m, { ...o, tipo: "erro" }), info: (m, o) => mostrar(m, { ...o, tipo: "info" }), aviso: (m, o) => mostrar(m, { ...o, tipo: "aviso" }) };
})();
// alert() bloqueia o desenho; vira aviso na tela (mesmo texto, mesmo momento)
window.alert = m => { const t = String(m); Aviso.mostrar(t, { tipo: /n[ãa]o foi poss[ií]vel|falha|erro|inv[aá]lid|grande demais|n[ãa]o aceito/i.test(t) ? "erro" : "aviso" }); };

/* ---------- Anel do pincel ---------- */
const Anel = (() => {
 const el = document.createElement("div"); el.id = "brushRing"; document.body.appendChild(el);
 let px = 0, py = 0, sobre = false;
 const ferramentaOk = () => (tool === "brush" || tool === "pencil" || tool === "eraser") && !playing && !spacePanActive && !document.body.classList.contains("home-active");
 function atualizar() {
  if (!sobre || !ferramentaOk()) { el.classList.remove("on"); stageEl.classList.remove("ring-on"); return; }
  const esc = cv.getBoundingClientRect().width / W;
  const d = Math.max(3, (tool === "pencil" ? Math.max(1, S.size / 3) : S.size) * esc);
  el.style.width = el.style.height = d + "px";
  let forma = "";
  if (typeof Pinceis !== "undefined" && Pinceis.usa() && Pinceis.cfg.achat < 100) forma = ` rotate(${Pinceis.cfg.angulo * VW.fx * VW.fy}deg) scaleY(${Pinceis.cfg.achat / 100})`;
  el.style.transform = `translate(${px - d / 2}px,${py - d / 2}px)${forma}`;
  el.classList.add("on"); stageEl.classList.toggle("ring-on", d >= 6);
 }
 const mover = e => { if (e.pointerType === "touch") { sobre = false; } else { px = e.clientX; py = e.clientY; sobre = true; } atualizar(); };
 cv.addEventListener("pointermove", mover); cv.addEventListener("pointerenter", mover); cv.addEventListener("pointerdown", mover);
 cv.addEventListener("pointerleave", () => { sobre = false; atualizar(); });
 $u("size").addEventListener("input", atualizar);
 return { atualizar };
})();
{ // ferramenta/zoom/pincel mudaram → anel e dica acompanham
 const _st = setTool;
 setTool = function (t) { _st(t); stageEl.dataset.tool = tool; Anel.atualizar(); Dicas.atualizar(); };
 const _av = applyView; applyView = function () { _av(); Anel.atualizar(); };
 if (typeof Pinceis !== "undefined") { const _def = Pinceis.definir.bind(Pinceis), _aj = Pinceis.ajustar.bind(Pinceis); Pinceis.definir = (...a) => { _def(...a); Anel.atualizar(); }; Pinceis.ajustar = (...a) => { _aj(...a); Anel.atualizar(); }; }
}

/* ---------- Dica contextual da ferramenta (na faixa de opções, quando ela não tem ajustes) ---------- */
const Dicas = {
 TEXTO: {
  pencil: "Lápis: traço fino e firme, sem estabilizador.",
  line: "Linha: arraste no quadro. Usa a cor, a opacidade e a espessura da barra superior.",
  rectangle: "Retângulo: arraste no quadro. Usa a cor e a espessura da barra superior.",
  circle: "Círculo: arraste no quadro. Usa a cor e a espessura da barra superior.",
  fill: "Balde: clique numa área fechada para preenchê-la com a cor principal.",
  picker: "Conta-gotas: clique no quadro para pegar uma cor.",
  zoom: "Zoom: clique aproxima, Shift+clique afasta. A roda do mouse também dá zoom; 0 volta a vista ao normal.",
  hand: "Mão: arraste para mover a tela. Com qualquer ferramenta, segure Espaço para mover.",
  move: "Mover: clique num desenho para levantá-lo e arrastar. Ctrl/Shift+clique soma à seleção; Esc solta.",
  lasso: "Laço: desenhe ao redor do que quer mover, girar ou escalar.",
  wand: "Varinha: clique numa cor para selecionar áreas parecidas.",
  select: "Seleção retangular: arraste para pegar uma área e movê-la, girá-la ou escalá-la.",
  text: "Texto: clique no quadro para criar uma caixa; Enter edita o texto selecionado.",
  bone: "Ossos: clique no quadro para criar as articulações do boneco.",
  stamp: "Carimbo: escolha um elemento no painel e clique no quadro para colocá-lo."
 },
 atualizar() { const e = $u("optDica"); if (e) e.textContent = this.TEXTO[tool] || "Esta ferramenta não tem ajustes extras."; }
};

/* ---------- Sliders: duplo clique = padrão; roda do mouse nas barras superiores ---------- */
document.addEventListener("dblclick", e => {
 const r = e.target;
 if (!(r instanceof HTMLInputElement) || r.type !== "range") return;
 const p = r.dataset.padrao !== undefined ? r.dataset.padrao : r.defaultValue;
 if (p === "" || r.value === p) return;
 r.value = p; r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true }));
 Aviso.info("Valor padrão restaurado", { ms: 1400 });
});
$u("top-toolbars").addEventListener("wheel", e => {
 const r = e.target;
 if (!(r instanceof HTMLInputElement) || r.type !== "range") return;
 const d = e.deltaY || e.deltaX; if (!d) return;
 e.preventDefault();
 const passo = (+r.step || 1) * (e.shiftKey ? 5 : 1);
 r.value = +r.value + (d < 0 ? passo : -passo); r.dispatchEvent(new Event("input", { bubbles: true }));
}, { passive: false });

/* ---------- Atalhos ---------- */
const Atalhos = (() => {
 const GRUPOS = [
  ["Ferramentas", [["P", "Pincel"], ["N", "Lápis"], ["E", "Borracha"], ["L · R · C", "Linha / retângulo / círculo"], ["B", "Balde"], ["G", "Degradê"], ["S", "Conta-gotas"], ["M", "Seleção retangular"], ["Q", "Laço"], ["W", "Varinha"], ["T", "Texto"], ["V", "Mover"], ["J", "Ossos"], ["Z", "Zoom"], ["H", "Mão"], ["Y", "Simetria (alterna o modo)"]]],
  ["Edição", [["Ctrl+Z", "Desfazer"], ["Ctrl+Y", "Refazer (ou Ctrl+Shift+Z)"], ["Ctrl+D", "Duplicar objeto"], ["Delete", "Apagar objeto ou quadro-chave"], ["Esc", "Soltar o objeto flutuante"], ["Ctrl+S", "Salvar projeto (.crivas)"], ["Ctrl+E", "Exportar"]]],
  ["Pincel e cor", [["[ · ]", "Diminuir / aumentar o tamanho"], ["X", "Trocar cor principal e cor 2"], ["Duplo clique", "Num controle deslizante: volta ao padrão"], ["Roda do mouse", "Sobre um controle deslizante: ajusta (Shift = mais rápido)"]]],
  ["Tela e animação", [["Espaço", "Segure para mover a tela"], ["Roda do mouse", "Zoom (Shift/Alt+roda: mover)"], ["0", "Voltar a vista ao normal"], ["Enter", "Reproduzir / parar"], ["← · →", "Quadro anterior / próximo"], ["? · F1", "Esta lista"]]]
 ];
 let ov = null;
 function fechar() { if (!ov) return; document.removeEventListener("keydown", tecla, true); ov.remove(); ov = null; }
 const tecla = e => { e.stopImmediatePropagation(); if (e.key === "Escape" || e.key === "?" || e.key === "F1") { e.preventDefault(); fechar(); } };
 function abrir() {
  if (ov) return;
  ov = document.createElement("div"); ov.className = "kr-modal-overlay open"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Atalhos de teclado");
  const box = document.createElement("div"); box.className = "kr-modal-box ux-keys-box";
  const h = document.createElement("div"); h.className = "kr-modal-header"; h.innerHTML = "<strong>Atalhos de teclado</strong>";
  const x = document.createElement("button"); x.type = "button"; x.className = "kr-btn"; x.textContent = "✕"; x.title = "Fechar (Esc)"; x.onclick = fechar; h.appendChild(x);
  const b = document.createElement("div"); b.className = "ux-keys-body";
  for (const [tit, itens] of GRUPOS) {
   const s = document.createElement("section"), t = document.createElement("h4"), dl = document.createElement("dl"); t.textContent = tit;
   for (const [k, d] of itens) {
    const dt = document.createElement("dt"), dd = document.createElement("dd");
    k.split(" · ").forEach((p, i) => { if (i) dt.append(" "); const kb = document.createElement("kbd"); kb.textContent = p; dt.append(kb); });
    dd.textContent = d; dl.append(dt, dd);
   }
   s.append(t, dl); b.appendChild(s);
  }
  box.append(h, b); ov.appendChild(box); document.body.appendChild(ov);
  ov.addEventListener("pointerdown", e => { if (e.target === ov) fechar(); });
  document.addEventListener("keydown", tecla, true); x.focus();
 }
 return { abrir, fechar, alternar: () => (ov ? fechar() : abrir()) };
})();
{ // botão da central de atalhos ao lado do "Início"
 const ref = $u("row-config").firstElementChild || null;
 const bt = document.createElement("button"); bt.type = "button"; bt.className = "kr-btn"; bt.id = "keysBtn"; bt.textContent = "⌨"; bt.title = "Atalhos de teclado (?)"; bt.setAttribute("aria-label", "Atalhos de teclado");
 bt.onclick = () => Atalhos.alternar();
 const pos = $u("openExport"); if (pos) pos.before(bt); else $u("row-config").appendChild(bt);
}
addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return;
 const k = e.key;
 if (isTextEntry(e)) return;
 if ((k === "?" || k === "F1") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); Atalhos.alternar(); return; }
 if (document.body.classList.contains("home-active") || document.querySelector(".kr-modal-overlay.open")) return;
 const mod = e.ctrlKey || e.metaKey;
 if (mod && !e.shiftKey && !e.altKey && k.toLowerCase() === "s") { e.preventDefault(); $u("save").click(); return; }
 if (mod && !e.shiftKey && !e.altKey && k.toLowerCase() === "e") { e.preventDefault(); $u("openExport").click(); return; }
 if (mod || e.altKey) return;
 if (k === "[" || k === "]") {
  e.preventDefault(); const s = $u("size"), v = +s.value, passo = v < 10 ? 1 : v < 30 ? 2 : 4;
  s.value = Math.max(+s.min || 1, Math.min(+s.max || 60, v + (k === "]" ? passo : -passo))); s.dispatchEvent(new Event("input", { bubbles: true }));
  setStatus("● Tamanho " + s.value, "#7fa8d1");
 } else if (k.toLowerCase() === "x" && !e.repeat) {
  const c = $u("color"), outra = Degrade.cfg.cor2; Degrade.cfg.cor2 = S.color; Degrade._salvar(); Degrade.sincronizarUI();
  c.value = outra; c.dispatchEvent(new Event("input", { bubbles: true }));
 } else if (k === "0") { $u("resetView") && $u("resetView").click(); }
});
{ // dicas de atalho ao passar o mouse
 const TECLA = { brush: "P", pencil: "N", eraser: "E", line: "L", rectangle: "R", circle: "C", fill: "B", gradient: "G", picker: "S", select: "M", lasso: "Q", wand: "W", text: "T", move: "V", bone: "J", zoom: "Z", hand: "H" };
 document.querySelectorAll("[data-t]").forEach(b => { const t = TECLA[b.dataset.t]; if (t && !new RegExp("\\(" + t + "\\)", "i").test(b.title || "")) b.title = ((b.title || b.getAttribute("aria-label") || b.dataset.t).replace(/\s*\([A-Za-z]\)\s*$/, "")) + " (" + t + ")"; b.setAttribute("aria-pressed", b.classList.contains("on")); });
 const _st2 = setTool; setTool = function (t) { _st2(t); document.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-pressed", b.classList.contains("on"))); };
}

/* ---------- Desfazer/refazer: feedback e estado dos botões ---------- */
{
 const _u = doUndo, _r = doRedo;
 doUndo = function () { if (!undo.length) { setStatus("● Nada para desfazer", "#9e9e9e"); return; } _u(); setStatus(`● Desfeito · restam ${undo.length}`, "#7fa8d1"); };
 doRedo = function () { if (!redo.length) { setStatus("● Nada para refazer", "#9e9e9e"); return; } _r(); setStatus(`● Refeito · restam ${redo.length}`, "#7fa8d1"); };
 let u0 = -1, r0 = -1;
 const _d = draw; draw = function () { _d(); if (undo.length !== u0) { u0 = undo.length; $u("undo").classList.toggle("is-off", !u0); } if (redo.length !== r0) { r0 = redo.length; $u("redo").classList.toggle("is-off", !r0); } };
 render();
}
{ // ações que apagam: sem janela, mas com "Desfazer" no próprio aviso
 const _ap = apagarQuadro;
 apagarQuadro = function () { const era = cur === 0 || !!F[cur].keys[li]; _ap(); if (era) Aviso.ok(`Quadro ${cur} apagado nesta camada`, { acao: ["Desfazer", () => doUndo()] }); };
 const clr = $u("clr"); if (clr && clr.onclick) { const _c = clr.onclick; clr.onclick = function (ev) { const r = _c.call(this, ev); Aviso.ok("Camada limpa neste quadro", { acao: ["Desfazer", () => doUndo()] }); return r; }; }
}

/* ---------- Painéis: lembrar estado e aba ---------- */
{
 const abas = [...document.querySelectorAll(".rail-btn")];
 try { const a = localStorage.getItem("crivas_aba"); const b = a && a !== "animacao" && abas.find(x => x.dataset.pane === a); if (b && !b.classList.contains("on")) b.click(); } catch (_) {}
 const salvar = () => { try { localStorage.setItem("crivas_ui", JSON.stringify({ left: $u("left-panel").classList.contains("collapsed"), tl: $u("kr-tl-body").classList.contains("collapsed") })); } catch (_) {} };
 let ui = {}; try { ui = JSON.parse(localStorage.getItem("crivas_ui") || "{}"); } catch (_) {}
 if (innerWidth > 820) { if (ui.left && !$u("left-panel").classList.contains("collapsed")) $u("toggleLeftBtn").click(); if (ui.tl && !$u("kr-tl-body").classList.contains("collapsed")) $u("toggleTlBtn").click(); }
 ["toggleLeftBtn", "toggleTlBtn", "focusModeBtn"].forEach(id => $u(id).addEventListener("click", salvar));
 abas.forEach(b => b.addEventListener("click", () => { try { localStorage.setItem("crivas_aba", b.dataset.pane || ""); } catch (_) {} salvar(); }));
}

/* ---------- Rótulos dos botões: ícone + texto (o texto some em telas médias) ---------- */
{
 const re = /^([^\p{L}\p{N}\s]+\uFE0F?)\s+(\S.*)$/u;
 document.querySelectorAll(".tb-row button.kr-btn").forEach(b => {
  if (b.childElementCount || b.dataset.t) return;
  const m = re.exec(b.textContent.trim()); if (!m) return;
  if (!b.title) b.title = m[2];
  b.setAttribute("aria-label", m[2]);
  b.textContent = ""; const i = document.createElement("span"); i.className = "ico"; i.textContent = m[1]; const l = document.createElement("span"); l.className = "lbl"; l.textContent = " " + m[2]; b.append(i, l);
 });
}
Dicas.atualizar();
