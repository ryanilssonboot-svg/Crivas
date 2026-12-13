// Abre um projeto REAL gerado pelo app 1.1.10 (tela fixa 800×600) no app novo (jsdom + canvas real):
// tamanho, camadas, quadros-chave, textos, boneco e pixels preservados; salvar de volta mantém 800×600 (v6).
const fs = require("fs"), path = require("path");
const { T } = require("./util");
const H = require("./jsdom-harness");
const esperado = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "projeto-antigo-800x600.json"), "utf8"));   // medido no app 1.1.10
(async () => {
 const a = await H.abrir();
 a.autoConfirmar();
 const buf = fs.readFileSync(path.join(__dirname, "fixtures", "projeto-antigo-800x600.crivas"));
 // entrega os bytes ao app como File e abre pelo caminho normal (Projeto.abrirArquivo)
 a.window.__bytes = new a.window.Uint8Array(buf);
 await a.eval(`Projeto.abrirArquivo(new File([window.__bytes],"antigo.crivas"))`);
 await a.esperar(80);
 T.titulo("Projeto antigo (1.1.10) aberto no app novo");
 T.igual(await a.eval("[W,H,cv.width,cv.height]"), [800, 600, 800, 600], "tela 800×600 (variáveis e canvas visível)");
 T.igual(await a.eval("[F.length,LM.length,currentProjectName,S.fps]"), [24, 3, "Projeto antigo", 10], "24 quadros, 3 camadas, nome e FPS preservados");
 T.igual(await a.eval("[0,3,7].map(i=>F[i].keys[1])"), [true, true, true], "quadros-chave 0, 3 e 7 preservados");
 await a.eval("Memoria.garantirQuadro(0);Memoria.garantirQuadro(3);Memoria.garantirQuadro(7)"); await a.esperar(150);
 T.igual([await a.opacos(0, 1), await a.opacos(3, 1), await a.opacos(7, 1), await a.opacos(0, 2)], [esperado.q0c1, esperado.q3c1, esperado.q7c1, esperado.q0c2], "pixels dos quadros 0, 3 e 7 e da camada extra idênticos aos medidos no app original");
 T.ok(esperado.q3c1 >= 120 * 160 && esperado.q7c1 >= 300 * 60, "fixture tem conteúdo de verdade (retângulos verde e azul)");
 T.igual(await a.eval("F[3].tx[1].length+':'+F[3].tx[1][0].text"), "1:Olá", "texto do quadro 3 preservado");
 T.ok(await a.eval("!!(RG[1]&&RG[1].J&&RG[1].J.length===13)"), "boneco com 13 juntas preservado");
 const x0 = await a.eval("RG[1].J[0].x");
 T.perto(x0, esperado.juntaX, 0.01, "posição da junta do boneco inalterada (nenhum deslocamento indevido)");
 T.igual(await a.eval("UNDO_MAX+':'+Memoria.TETO+':'+Memoria.JANELA"), "35:120:8", "limites de memória/desfazer iguais aos de sempre");

 T.titulo("Salvar de volta mantém o formato (v6, 800×600) e reabre idêntico");
 const rec = await a.eval(`(async()=>{const p=await Projeto.preparar({verificar:true});return JSON.stringify({w:p.registro.w,h:p.registro.h,v:p.registro.version,f:p.registro.formato.versao,n:p.registro.frames.length});})()`);
 T.igual(JSON.parse(rec), { w: 800, h: 600, v: 6, f: 6, n: 24 }, "registro salvo: w=800, h=600, versão 6");
 const antesPx = [await a.opacos(0, 1), await a.opacos(3, 1), await a.opacos(7, 1)];
 await a.eval(`(async()=>{const z=await Projeto.gerarZip();window.__zip=z;await Projeto.abrirArquivo(new File([z],"volta.crivas"));})()`);
 await a.esperar(80); await a.eval("Memoria.garantirQuadro(0);Memoria.garantirQuadro(3);Memoria.garantirQuadro(7)"); await a.esperar(150);
 T.igual([await a.opacos(0, 1), await a.opacos(3, 1), await a.opacos(7, 1)], antesPx, "pixels idênticos depois de salvar e reabrir");
 T.igual(await a.eval("[W,H]"), [800, 600], "continua 800×600");

 T.titulo("Autosave: restaura 800×600");
 await a.eval("Projeto.autosalvar()"); await a.esperar(100);
 await a.eval("createNewProject('drawing',{w:1280,h:720})"); await a.esperar(80);
 T.igual(await a.eval("[W,H]"), [1280, 720], "novo projeto 1280×720");
 await a.eval("Projeto.restaurarAutosave()"); await a.esperar(100);
 T.igual(await a.eval("[W,H,F.length]"), [1280, 720, 1], "o autosave guardava o projeto 1280×720 que acabou de ser criado");
 T.ok(a.erros.length === 0, "sem erros no console: " + JSON.stringify(a.erros.slice(0, 3)));
 a.fechar(); T.fim("tela_projeto_antigo_test");
})().catch(e => { console.error("FALHA", e); process.exit(1); });
