// Gera testes/fixtures/projeto-antigo-800x600.crivas com o app ORIGINAL (1.1.10, tela fixa 800×600).
// Uso:  CRIVAS_ROOT=/caminho/do/Crivas-1.1.10 node testes/fixtures/gerar-fixture-antigo.js
// O arquivo gerado já está versionado; só rode de novo se precisar refazê-lo.
const fs = require("fs"), path = require("path");
const H = require("../jsdom-harness");
(async () => {
 const a = await H.abrir();
 await a.novoProjeto("animation");
 await a.eval(`(()=>{
  go(0); li=1; ensureKey(); let g=lc(); g.fillStyle="#d22"; g.fillRect(100,80,200,120); dirty();
  go(3); ensureKey(); g=lc(); g.fillStyle="#2a2"; g.fillRect(500,300,120,160); dirty();
  go(7); ensureKey(); g=lc(); g.fillStyle="#22d"; g.fillRect(20,500,300,60); dirty();
  addLayer("Extra"); ensureKey(); g=lc(); g.fillStyle="#fa0"; g.fillRect(700,10,90,90); dirty();
  F[3].tx=F[3].tx||{}; F[3].tx[1]=[{id:"t1",x:400,y:100,w:300,text:"Olá",font:"Arial",size:48,color:"#000000",b:0,i:0,u:0,s:0,up:0,al:"center",rot:0,op:1,fx:0,fy:0}];
  li=1; go(0); createPivotStickman(300,350,1,"#222222");
  S.fps=10; currentProjectName="Projeto antigo";
 })()`);
 await a.esperar(100);
 const blob = await a.eval("Projeto.gerarZip()");
 const buf = await H.lerBlob(blob);
 const saida = path.join(__dirname, "projeto-antigo-800x600.crivas");
 fs.writeFileSync(saida, buf);
 // contagem de pixels opacos medida pelo app ORIGINAL: o teste novo compara com estes números
 await a.eval("Memoria.garantirQuadro(0);Memoria.garantirQuadro(3);Memoria.garantirQuadro(7)"); await a.esperar(150);
 const esperado = { q0c1: await a.opacos(0, 1), q3c1: await a.opacos(3, 1), q7c1: await a.opacos(7, 1), q0c2: await a.opacos(0, 2), juntaX: await a.eval("RG[1].J[0].x"), juntaY: await a.eval("RG[1].J[0].y") };
 fs.writeFileSync(path.join(__dirname, "projeto-antigo-800x600.json"), JSON.stringify(esperado, null, 1));
 console.log("esperado (medido no app original):", JSON.stringify(esperado));
 const info = await a.eval(`({w:W,h:H,frames:F.length,camadas:LM.length})`);
 console.log("fixture:", saida, Math.round(buf.length / 1024) + " KB", JSON.stringify(info), a.erros.length ? a.erros : "sem erros");
 a.fechar(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
