"use strict";
/* =====================================================================
   tela-ui.js — Interface do tamanho de tela (usa a lógica de tela.js).
   · Seletor de tamanho no "Criar novo projeto" (predefinições + personalizado).
   · Janela "Tamanho da tela" para cortar ou expandir um projeto aberto (âncora 3×3).
   Sem alert(): erros e avisos usam o Aviso (ux.js).
   ===================================================================== */
const TelaUI = (() => {
 const el = id => document.getElementById(id);
 const NIVEIS = ["ok", "atencao", "alto"];
 const ROTULO_ANCORA = { nw: "Canto superior esquerdo", n: "Topo", ne: "Canto superior direito", w: "Esquerda", c: "Centro", e: "Direita", sw: "Canto inferior esquerdo", s: "Base", se: "Canto inferior direito" };
 const camadas = () => (typeof LM !== "undefined" ? LM.length : 2);

 function mostrarMemoria(caixa, w, h) {
  const v = Tela.validar(w, h);
  caixa.classList.remove(...NIVEIS.map(n => "nivel-" + n));
  if (!v.ok) { caixa.textContent = v.erro; caixa.classList.add("nivel-alto"); return v; }
  const m = Tela.textoMemoria(v.w, v.h, camadas(), typeof TOQUE !== "undefined" && TOQUE);
  caixa.textContent = m.texto; caixa.classList.add("nivel-" + m.nivel);
  return v;
 }

 /* ---------- novo projeto ---------- */
 function lerNovo() {
  const sel = el("telaPreset").value;
  if (sel === "custom") return { w: el("telaW").value, h: el("telaH").value };
  const p = Tela.PREDEFINIDAS.find(x => x.id === sel) || Tela.PREDEFINIDAS[0];
  return { w: p.w, h: p.h };
 }
 function atualizarNovo() {
  const custom = el("telaPreset").value === "custom";
  el("telaCustom").hidden = !custom;
  const t = lerNovo();
  if (!custom) { el("telaW").value = t.w; el("telaH").value = t.h; }
  mostrarMemoria(el("telaMemo"), t.w, t.h);
 }
 // Chamado ao clicar num espaço de trabalho. Devolve {w,h}, ou false se o tamanho é inválido ou a pessoa desistiu.
 async function escolhido() {
  if (!el("telaPreset")) return undefined;
  const t = lerNovo(), v = Tela.validar(t.w, t.h);
  if (!v.ok) { Aviso.aviso(v.erro); return false; }
  const m = Tela.estimarMemoria(v.w, v.h, 2, typeof TOQUE !== "undefined" && TOQUE);
  if (m.nivel === "alto") {
   const ok = await Aviso.confirmar(`Uma tela de ${v.w} × ${v.h} px é muito pesada para a memória do navegador. Criar mesmo assim?`,
    { titulo: "Tela muito grande", ok: "Criar mesmo assim", perigo: true, detalhe: Tela.textoMemoria(v.w, v.h, 2, typeof TOQUE !== "undefined" && TOQUE).texto });
   if (!ok) return false;
  }
  return { w: v.w, h: v.h };
 }

 /* ---------- redimensionar a tela de um projeto aberto ---------- */
 let ancora = "c";
 function marcarAncora(a) {
  ancora = a;
  document.querySelectorAll("#resizeAnchors button").forEach(b => { const on = b.dataset.a === a; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  atualizarRedim();
 }
 function atualizarRedim() {
  const w = el("resW").value, h = el("resH").value;
  const v = mostrarMemoria(el("resMemo"), w, h);
  const info = el("resInfo");
  if (!v.ok) { info.textContent = ""; el("resApply").disabled = true; return; }
  el("resApply").disabled = (v.w === W && v.h === H);
  const { dx, dy } = Tela.deslocamento(W, H, v.w, v.h, ancora);
  const corta = v.w < W || v.h < H, expande = v.w > W || v.h > H;
  info.textContent = (v.w === W && v.h === H) ? "Mesmo tamanho da tela atual."
   : `${corta ? "Parte do desenho fora da nova tela será cortada. " : ""}${expande ? "A área nova fica transparente (branca no Plano de fundo). " : ""}O desenho se move ${dx} px na horizontal e ${dy} px na vertical.`;
 }
 function abrirRedim() {
  if (typeof playing !== "undefined" && playing && el("stop")) el("stop").click();
  el("resAtual").textContent = `Tela atual: ${W} × ${H} px`;
  el("resW").value = W; el("resH").value = H; marcarAncora("c");
  el("resize-modal").classList.add("open"); el("resW").focus();
 }
 const fecharRedim = () => el("resize-modal").classList.remove("open");
 async function aplicarRedim() {
  const v = Tela.validar(el("resW").value, el("resH").value);
  if (!v.ok) { Aviso.aviso(v.erro); return; }
  if (v.w === W && v.h === H) return;
  const m = Tela.estimarMemoria(v.w, v.h, camadas(), typeof TOQUE !== "undefined" && TOQUE);
  const corta = v.w < W || v.h < H;
  const ok = await Aviso.confirmar(`Mudar a tela de ${W} × ${H} para ${v.w} × ${v.h} px (${ROTULO_ANCORA[ancora].toLowerCase()})?`,
   { titulo: "Tamanho da tela", ok: "Redimensionar", perigo: corta || m.nivel === "alto",
     detalhe: (corta ? "O que ficar fora da nova tela será perdido neste projeto. " : "") + "O histórico de desfazer será limpo. Salve uma cópia .crivas antes se quiser poder voltar." });
  if (!ok) return;
  el("resApply").disabled = true;
  try {
   const r = await Projeto.redimensionar(v.w, v.h, ancora);
   fecharRedim();
   if (r) Aviso.ok(`Tela redimensionada para ${r.w} × ${r.h} px.`);
  } catch (err) {
   Aviso.erro("Não foi possível redimensionar: " + (err && err.message || "erro desconhecido"));
  } finally { el("resApply").disabled = false; }
 }

 function iniciar() {
  const sel = el("telaPreset"); if (!sel) return;
  Tela.PREDEFINIDAS.forEach(p => { const o = document.createElement("option"); o.value = p.id; o.textContent = p.nome; sel.appendChild(o); });
  const c = document.createElement("option"); c.value = "custom"; c.textContent = "Personalizado…"; sel.appendChild(c);
  sel.value = "padrao";
  [sel, el("telaW"), el("telaH")].forEach(e => { e.oninput = atualizarNovo; e.onchange = atualizarNovo; });
  [el("telaW"), el("telaH")].forEach(e => { e.min = Tela.MIN; e.max = Tela.MAX; });
  atualizarNovo();

  const grade = el("resizeAnchors");
  Tela.ANCORAS.forEach(a => { const b = document.createElement("button"); b.type = "button"; b.dataset.a = a; b.title = ROTULO_ANCORA[a]; b.setAttribute("aria-label", "Âncora: " + ROTULO_ANCORA[a]); b.textContent = "●"; b.onclick = () => marcarAncora(a); grade.appendChild(b); });
  [el("resW"), el("resH")].forEach(e => { e.min = Tela.MIN; e.max = Tela.MAX; e.oninput = atualizarRedim; e.onchange = atualizarRedim; });
  el("resizeCanvasBtn").onclick = abrirRedim;
  el("closeResize").onclick = el("resCancel").onclick = fecharRedim;
  el("resApply").onclick = aplicarRedim;
  el("resize-modal").addEventListener("click", e => { if (e.target.id === "resize-modal") fecharRedim(); });
  el("resize-modal").addEventListener("keydown", e => {
 if(document.body && document.body.dataset.workspace==="video")return; if (e.key === "Escape") { e.stopPropagation(); fecharRedim(); } });
 }
 iniciar();
 return { escolhido, abrirRedim, atualizarNovo, lerNovo };
})();
