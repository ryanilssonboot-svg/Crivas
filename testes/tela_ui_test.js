// Interface do tamanho de tela (TelaUI + fit/zoom): seletor do novo projeto, aviso de memória, campos personalizados,
// janela de redimensionar com âncora, ajustar à janela em proporções extremas e teto de zoom em 4K.
const { T } = require("./util");
const H = require("./jsdom-harness");
(async () => {
 const a = await H.abrir(); const $ = s => a.document.querySelector(s);
 const set = (sel, v) => { const e = $(sel); e.value = v; e.dispatchEvent(new a.window.Event("input", { bubbles: true })); e.dispatchEvent(new a.window.Event("change", { bubbles: true })); };

 T.titulo("Seletor do novo projeto");
 const ops = [...$("#telaPreset").options].map(o => o.value);
 T.igual(ops, ["padrao", "hd", "fhd", "4k", "quadrado", "vertical", "custom"], "predefinições + personalizado");
 T.igual($("#telaPreset").value, "padrao", "padrão continua 800×600");
 T.ok($("#telaCustom").hidden, "campos personalizados ocultos no começo");
 set("#telaPreset", "4k");
 T.ok(/3840 × 2160/.test($("#telaMemo").textContent) && /MB/.test($("#telaMemo").textContent), "4K mostra o aviso de memória: " + $("#telaMemo").textContent.slice(0, 60) + "…");
 T.ok($("#telaMemo").classList.contains("nivel-atencao") || $("#telaMemo").classList.contains("nivel-alto"), "aviso 4K fica em destaque");
 set("#telaPreset", "padrao");
 T.ok($("#telaMemo").classList.contains("nivel-ok"), "800×600 sem destaque");
 set("#telaPreset", "custom");
 T.ok(!$("#telaCustom").hidden, "personalizado mostra largura e altura");
 T.igual([$("#telaW").min, $("#telaW").max], ["64", "4096"], "campos com min 64 e max 4096");
 set("#telaW", "5000"); set("#telaH", "600");
 T.ok($("#telaMemo").classList.contains("nivel-alto") && /entre 64 e 4096/.test($("#telaMemo").textContent), "5000 px mostra o erro de limite");
 T.ok((await a.eval("TelaUI.escolhido()")) === false, "escolhido() recusa tamanho inválido");
 T.ok(/entre 64 e 4096/.test(a.document.body.textContent), "o erro sai num aviso discreto (sem alert)");
 set("#telaW", "1000"); set("#telaH", "700");
 T.igual(await a.eval("TelaUI.escolhido()"), { w: 1000, h: 700 }, "personalizado válido 1000×700");

 T.titulo("Tela muito pesada pede confirmação");
 set("#telaW", "4096"); set("#telaH", "4096");
 const quando = a.eval("TelaUI.escolhido()");
 await a.esperar(60);
 T.ok(!!$(".ux-confirm-box") && /muito pesada/.test($(".ux-confirm-box").textContent), "janela de confirmação aparece para 4096×4096");
 const fim = a.autoConfirmar(); T.igual(await quando, { w: 4096, h: 4096 }, "depois de confirmar devolve o tamanho"); fim();

 T.titulo("Botão do espaço de trabalho cria no tamanho escolhido");
 set("#telaPreset", "vertical");
 a.autoConfirmar();
 $("[data-new-workspace=drawing]").click(); await a.esperar(150);
 T.igual(await a.eval("[W,H,F.length,currentWorkspace]"), [1080, 1920, 1, "drawing"], "vertical 1080×1920 criado");
 const fit = await a.eval("[parseFloat(cv.style.width),parseFloat(cv.style.height)]");
 T.perto(fit[0] / fit[1], 1080 / 1920, 0.01, "ajustar à janela preserva a proporção 9:16");
 T.ok(fit[1] <= 650, "e cabe na altura do palco");

 T.titulo("Ajustar à janela em proporção extrema (64×4096)");
 await a.eval("createNewProject('drawing',{w:64,h:4096})"); await a.esperar(100);
 const ex = await a.eval("[parseFloat(cv.style.width),parseFloat(cv.style.height)]");
 T.perto(ex[0] / ex[1], 64 / 4096, 0.001, "proporção preservada (antes o mínimo de 40 px distorcia): " + ex.map(Math.round));

 T.titulo("Teto de zoom acompanha telas grandes");
 await a.eval("createNewProject('drawing',{w:800,h:600})"); await a.esperar(80);
 await a.eval("(()=>{for(let i=0;i<40;i++)zoomAt(2,400,300);})()");
 T.ok((await a.eval("VW.z")) <= 8.0001, "800×600: zoom máximo continua 8× (" + await a.eval("VW.z") + ")");
 await a.eval("createNewProject('animation',{w:3840,h:2160})"); await a.esperar(100);
 await a.eval("(()=>{for(let i=0;i<40;i++)zoomAt(2,400,300);})()");
 const z4 = await a.eval("VW.z"), base = await a.eval("cv.offsetWidth/W");
 T.ok(z4 > 8 && z4 * base <= 8.01, `4K: teto sobe (${z4.toFixed(1)}× do ajuste = ${(z4 * base).toFixed(1)} px de tela por px do desenho)`);

 T.titulo("Janela Tamanho da tela (redimensionar)");
 await a.eval("createNewProject('animation',{w:800,h:600})"); await a.esperar(80);
 $("#resizeCanvasBtn").click();
 T.ok($("#resize-modal").classList.contains("open"), "botão ▭ Tela abre a janela");
 T.igual([$("#resW").value, $("#resH").value, $("#resAtual").textContent], ["800", "600", "Tela atual: 800 × 600 px"], "mostra o tamanho atual");
 T.ok($("#resApply").disabled, "Redimensionar desabilitado enquanto é o mesmo tamanho");
 T.igual($$all("#resizeAnchors button").length, 9, "grade com 9 âncoras");
 T.igual($("#resizeAnchors .on").dataset.a, "c", "âncora começa no centro");
 $("#resizeAnchors [data-a=nw]").click();
 T.igual([$("#resizeAnchors .on").dataset.a, $("#resizeAnchors .on").getAttribute("aria-pressed")], ["nw", "true"], "clicar muda a âncora");
 set("#resW", "1000"); set("#resH", "500");
 T.ok(!$("#resApply").disabled, "tamanho diferente habilita o botão");
 T.ok(/cortada/.test($("#resInfo").textContent) && /transparente/.test($("#resInfo").textContent), "explica o que será cortado e o que fica transparente");
 set("#resW", "20");
 T.ok($("#resApply").disabled && /entre 64 e 4096/.test($("#resMemo").textContent), "valor fora dos limites desabilita e explica");
 set("#resW", "1000"); set("#resH", "700");
 const fim2 = a.autoConfirmar();
 $("#resApply").click(); await a.esperar(900); fim2();
 T.igual(await a.eval("[W,H]"), [1000, 700], "Aplicar redimensiona o projeto");
 T.ok(!$("#resize-modal").classList.contains("open"), "janela fecha ao concluir");
 $("#resizeCanvasBtn").click(); $("#resCancel").click();
 T.ok(!$("#resize-modal").classList.contains("open"), "Cancelar fecha a janela");
 T.ok(a.erros.length === 0, "sem erros no console: " + JSON.stringify(a.erros.slice(0, 3)));
 a.fechar(); T.fim("tela_ui_test");
 function $$all(s) { return [...a.document.querySelectorAll(s)]; }
})().catch(e => { console.error("FALHA", e); process.exit(1); });
