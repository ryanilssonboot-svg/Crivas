// Projeto.redimensionar / Projeto._reenquadrar: cortar e expandir com âncora, no app real (jsdom + canvas real).
const { T } = require("./util");
const H = require("./jsdom-harness");
(async () => {
 const a = await H.abrir(); a.autoConfirmar();
 const px = async (i, l, x, y) => Array.from(await a.eval(`(()=>{const c=getEffectiveCanvas(${i},${l});return Array.from(c.getContext("2d").getImageData(${x},${y},1,1).data);})()`));
 const recarregar = async () => { await a.eval("Memoria.garantirQuadro(cur)"); await a.esperar(150); };
 const preparar = async () => {
  await a.novoProjeto("animation");
  await a.pintar(100, 100, 50, 40, "#ff0000");                       // camada 1, quadro 0: vermelho em (100..149, 100..139)
  await a.eval(`(()=>{F[0].tx={1:[{id:"t",x:400,y:300,w:200,text:"Oi",font:"Arial",size:40,color:"#000000",b:0,i:0,u:0,s:0,up:0,al:"center",rot:0,op:1,fx:0,fy:0}]};
   S.sim=Object.assign(S.sim||{},{modo:"v",ax:400,ay:300,n:6,espelho:false});})()`);
 };

 T.titulo("Expandir 800×600 → 1000×800 com âncora no centro");
 await preparar();
 let r = await a.eval("Projeto.redimensionar(1000,800,'c')"); await recarregar();
 T.igual([r.w, r.h, r.dx, r.dy], [1000, 800, 100, 100], "devolve tamanho e deslocamento (100,100)");
 T.igual(await a.eval("[W,H,cv.width,cv.height]"), [1000, 800, 1000, 800], "tela nova aplicada");
 T.igual(await px(0, 1, 200, 200), [255, 0, 0, 255], "o vermelho andou (100,100) → (200,200)");
 T.igual(await px(0, 1, 100, 100), [0, 0, 0, 0], "onde estava o vermelho agora é transparente");
 T.igual(await px(0, 0, 10, 10), [255, 255, 255, 255], "Plano de fundo: área nova é branca");
 T.igual(await px(0, 0, 900, 700), [255, 255, 255, 255], "Plano de fundo: canto novo branco");
 T.igual(await a.eval("[F[0].tx[1][0].x,F[0].tx[1][0].y]"), [500, 400], "texto acompanhou o desenho");
 T.igual(await a.eval("[S.sim.ax,S.sim.ay]"), [500, 400], "centro da simetria acompanhou");
 T.ok(await a.eval("undo.length===0&&redo.length===0"), "histórico de desfazer foi limpo");
 T.igual(await a.eval("[UNDO_MAX,Memoria.TETO]"), [35, 120], "limites de memória seguem o tamanho novo");

 T.titulo("Cortar 1000×800 → 400×300 com âncora no canto superior esquerdo");
 await a.eval("Projeto.redimensionar(400,300,'nw')"); await recarregar();
 T.igual(await a.eval("[W,H]"), [400, 300], "400×300");
 T.igual(await px(0, 1, 200, 200), [255, 0, 0, 255], "âncora noroeste: nada se move, vermelho continua em (200,200)");
 T.igual(await a.eval("[F[0].tx[1][0].x,F[0].tx[1][0].y]"), [500, 400], "texto fora da tela fica guardado (coordenada não é perdida)");

 T.titulo("Cortar com âncora no canto inferior direito");
 await preparar();
 await a.eval("Projeto.redimensionar(300,200,'se')"); await recarregar();
 T.igual(await a.eval("[W,H]"), [300, 200], "300×200");
 T.igual(await a.opacos(0, 1), 0, "âncora sudeste: o vermelho (100..149,100..139) saiu da tela e foi cortado");
 await preparar(); await a.pintar(600, 450, 50, 40, "#00ff00");
 await a.eval("Projeto.redimensionar(300,200,'se')"); await recarregar();
 T.igual(await px(0, 1, 110, 60), [0, 255, 0, 255], "âncora sudeste: o verde de (600,450) caiu em (100,50) (deslocamento −500,−400)");

 T.titulo("Camada de máscara e referências");
 await preparar();
 await a.eval("CamadasAvancadas.mascara(1,true)");
 await a.eval("(()=>{const m=CamadasAvancadas.mascara(1);const g=m.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,50,50);})()");
 await a.eval("Projeto.redimensionar(1000,800,'se')"); await recarregar();
 const mk = await a.eval("(()=>{const m=CamadasAvancadas.mascara(1);const d=m.getContext('2d');return [m.width,m.height,Array.from(d.getImageData(210,210,1,1).data),Array.from(d.getImageData(5,5,1,1).data)];})()");
 T.igual(mk.slice(0, 2), [1000, 800], "máscara ganhou o tamanho novo");
 T.igual(mk[2], [0, 0, 0, 255], "parte pintada de preto da máscara andou (200,200)");
 T.igual(mk[3], [255, 255, 255, 255], "área nova da máscara é branca (camada continua visível)");

 T.titulo("Mesmo tamanho / valores inválidos");
 T.ok((await a.eval("Projeto.redimensionar(1000,800,'c')")) === null, "mesmo tamanho não faz nada (null)");
 const e = await a.eval("Projeto.redimensionar(10,10,'c').then(()=>'ok',e=>e.message)");
 T.ok(/entre 64 e 4096/.test(e), "tamanho fora dos limites é recusado: " + e);
 T.igual(await a.eval("[W,H]"), [1000, 800], "tela intacta depois do erro");

 T.titulo("Redimensionar preserva quadros-chave e camadas");
 await preparar(); await a.eval("(()=>{go(5);li=1;ensureKey();const g=lc();g.fillStyle='#00f';g.fillRect(0,0,20,20);dirty();addLayer('Extra');})()");
 await a.eval("Projeto.redimensionar(900,700,'c')"); await recarregar();
 T.igual(await a.eval("[F.length,LM.length,F[5].keys[1],F[0].keys[1],F[1].keys[1]]"), [24, 3, true, true, false], "24 quadros, 3 camadas, chaves nos mesmos quadros");
 T.igual(await a.eval("[cur,li]"), [5, 2], "quadro e camada ativos preservados");
 a.window.__z = null;
 T.ok(a.erros.length === 0, "sem erros no console: " + JSON.stringify(a.erros.slice(0, 3)));
 a.fechar(); T.fim("tela_redimensionar_test");
})().catch(e => { console.error("FALHA", e); process.exit(1); });
