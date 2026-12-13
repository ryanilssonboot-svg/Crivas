// Criar projeto em 4K (3840×2160) no app real (jsdom + canvas real): definirTela, createNewProject(tam),
// limites de memória/desfazer, desenho, salvar/reabrir, exportar PNG (tamanho real) e MP4 com codificador simulado.
const { T } = require("./util");
const H = require("./jsdom-harness");
(async () => {
 const a = await H.abrir();
 a.autoConfirmar();
 T.titulo("createNewProject com tamanho / definirTela");
 await a.novoProjeto("animation", { w: 3840, h: 2160 });
 T.igual(await a.eval("[W,H,cv.width,cv.height,BRANCO.width,BRANCO.height]"), [3840, 2160, 3840, 2160, 3840, 2160], "W, H, canvas visível e BRANCO em 4K");
 T.igual(await a.eval("[F[0].L[0].width,F[0].L[1].width,F[0].L[1].height]"), [3840, 3840, 2160], "células novas já nascem em 4K");
 T.igual(await a.eval("getEffectiveCanvas(0,1).width"), 3840, "getEffectiveCanvas em 4K");
 const lim = await a.eval("[UNDO_MAX,Memoria.TETO,Memoria.JANELA]");
 T.ok(lim[0] <= 10 && lim[1] <= 20 && lim[2] <= 3, "limites encolhem em 4K: " + JSON.stringify(lim));
 T.ok((await a.eval("Memoria.TETO*W*H*4")) <= 520e6, "células residentes cabem em ~480 MB");
 T.igual(await a.eval("[Math.round(VW.z*100),VW.px,VW.py]"), [100, 0, 0], "vista reiniciada (ajustar à janela)");
 // ajustar à janela: palco 1100×650 → escala = min((1100-16)/3840, (650-16)/2160)
 const fit = await a.eval("[parseFloat(cv.style.width),parseFloat(cv.style.height)]");
 T.perto(fit[0] / fit[1], 3840 / 2160, 0.01, "fit() preserva a proporção 16:9 (" + fit.map(Math.round) + ")");
 T.ok(fit[0] <= 1100 && fit[1] <= 650, "fit() cabe no palco");

 T.titulo("Desenho, desfazer e refazer em 4K");
 await a.pintar(100, 100, 400, 300, "#ff0000");
 T.igual(await a.opacos(0, 1), 400 * 300, "retângulo 400×300 desenhado");
 await a.eval("snap();lc().clearRect(0,0,W,H);dirty();");
 T.igual(await a.opacos(0, 1), 0, "limpou a camada");
 await a.eval("doUndo()");
 T.igual(await a.opacos(0, 1), 400 * 300, "desfazer restaura em 4K");
 await a.eval("doRedo()");
 T.igual(await a.opacos(0, 1), 0, "refazer limpa de novo");
 await a.eval("doUndo()");
 await a.eval("for(let i=0;i<20;i++){snap();} undo.length");
 T.ok((await a.eval("undo.length")) <= (await a.eval("UNDO_MAX")), "histórico de desfazer respeita o limite do 4K (" + await a.eval("undo.length") + ")");
 // balde de tinta e degradê em 4K (usam W×H nos laços)
 await a.eval("(()=>{li=1;S.color='#0000ff';tool='fill';})()");
 await a.eval("(()=>{const c=lc();const id=c.getImageData(0,0,W,H);c.putImageData(id,0,0);})()");
 T.ok(await a.eval("typeof Degrade.gerar==='function'"), "degradê disponível");
 const dg = await a.eval("(()=>{const t=Degrade.gerar(0,0,W,H,null);return [t.width,t.height]})()");
 T.igual(dg, [3840, 2160], "Degrade.gerar cria o degradê do tamanho da tela");

 T.titulo("Salvar e reabrir em 4K");
 await a.eval("currentProjectName='Teste 4K'");
 const z = await a.eval("(async()=>{const z=await Projeto.gerarZip();window.__z=z;const zz=await Zip.abrir(z);const j=JSON.parse(new TextDecoder().decode(await zz.entradas.get('projeto.json').bytes()));return JSON.stringify({w:j.w,h:j.h,v:j.version});})()");
 T.igual(JSON.parse(z), { w: 3840, h: 2160, v: 6 }, "projeto.json guarda w=3840, h=2160, versão 6");
 await a.eval("createNewProject('drawing',{w:800,h:600})"); await a.esperar(60);
 T.igual(await a.eval("[W,H]"), [800, 600], "novo projeto volta para 800×600");
 T.igual(await a.eval("[UNDO_MAX,Memoria.TETO,Memoria.JANELA]"), [35, 120, 8], "limites voltam ao normal");
 await a.eval("Projeto.abrirArquivo(new File([window.__z],'a.crivas'))"); await a.esperar(150);
 T.igual(await a.eval("[W,H,cv.width,cv.height,currentProjectName]"), [3840, 2160, 3840, 2160, "Teste 4K"], "reabrir restaura 4K");
 await a.eval("Memoria.garantirQuadro(0)"); await a.esperar(200);
 T.igual(await a.opacos(0, 1), 400 * 300, "pixels do desenho intactos depois de reabrir");

 T.titulo("Exportar PNG em 4K (pelo botão Exportar)");
 const exportar = async (fmt, res = "1") => {
  await a.eval(`(()=>{document.getElementById("openExport").click();const f=document.getElementById("expFormat");f.value=${JSON.stringify(fmt)};f.dispatchEvent(new Event("change"));const r=document.getElementById("expRes");r.value=${JSON.stringify(res)};r.dispatchEvent(new Event("change"));document.getElementById("startExport").click();})()`);
  for (let i = 0; i < 100 && !a.baixados.length; i++) await a.esperar(50);
 };
 await exportar("img-png");
 const b = a.baixados.pop();
 const img = await H.png(await H.lerBlob(b.blob));
 T.igual([img.w, img.h], [3840, 2160], "PNG exportado tem 3840×2160 (" + b.nome + ")");
 const p = H.napi.createCanvas(3840, 2160).getContext("2d"); p.drawImage(img.img, 0, 0);
 T.igual(Array.from(p.getImageData(300, 200, 1, 1).data), [255, 0, 0, 255], "pixel dentro do retângulo é vermelho");
 T.igual(Array.from(p.getImageData(3000, 1800, 1, 1).data), [255, 255, 255, 255], "pixel fora é o fundo branco");

 T.titulo("Trava de resolução: 4K a 300% é recusado, a 50% sai");
 a.baixados.length = 0;
 await exportar("img-png", "3"); await a.esperar(150);
 T.ok(a.baixados.length === 0, "4K a 300% (11520×6480) não gera arquivo");
 T.ok(/máximo|resolução/i.test(a.document.body.textContent), "mostra aviso discreto explicando o limite");
 await a.eval("document.getElementById('closeExport').click()");
 await exportar("img-png", "0.5");
 const m5 = await H.png(await H.lerBlob(a.baixados.pop().blob));
 T.igual([m5.w, m5.h], [1920, 1080], "4K a 50% exporta 1920×1080");

 T.titulo("Exportar MP4 em 4K (codificador H.264 SIMULADO — não é codificação real)");
 // WebCodecs não existe no jsdom: simula VideoEncoder/VideoFrame respeitando os níveis do H.264 e produzindo pacotes mínimos
 await a.eval(`(()=>{
  const MAXMB={0x1f:3600,0x28:8192,0x29:8192,0x2a:8704,0x32:22080,0x33:36864,0x34:36864,0x3c:139264,0x3d:139264,0x3e:139264};
  window.__vistos=[];
  window.VideoFrame=class{constructor(cv,o){this.w=cv.width;this.h=cv.height;window.__vistos.push([cv.width,cv.height]);}close(){}};
  window.VideoEncoder=class{
   constructor(o){this.o=o;this.encodeQueueSize=0;this.n=0;}
   static async isConfigSupported(cfg){const m=/^avc1\\.([0-9a-f]{2})00([0-9a-f]{2})$/.exec(cfg.codec);if(!m)return{supported:false};const mb=Math.ceil(cfg.width/16)*Math.ceil(cfg.height/16);return{supported:mb<=(MAXMB[parseInt(m[2],16)]||0),config:cfg};}
   configure(c){this.c=c;}
   encode(f,o){const d=new Uint8Array(32);d[3]=1;d[4]=o.keyFrame?0x65:0x41;this.o.output({byteLength:32,type:o.keyFrame?"key":"delta",copyTo(x){x.set(d);}},this.n++===0?{decoderConfig:{description:new Uint8Array([1,0x64,0,0x33,0xff,0xe1,0,4,0x67,0x64,0,0x33,1,0,2,0x68,0xee])}}:{});}
   async flush(){} close(){}
  };
 })()`);
 a.baixados.length = 0;
 await a.eval("(()=>{document.getElementById('expDe').value=0;})()");
 await exportar("mp4");
 for (let i = 0; i < 60 && !a.baixados.length; i++) await a.esperar(50);
 const mp4 = a.baixados.pop();
 T.ok(mp4 && /\.mp4$/.test(mp4.nome), "gerou um arquivo .mp4 (" + (mp4 && mp4.nome) + ")");
 const bytes = await H.lerBlob(mp4.blob);
 const avc = bytes.indexOf("avc1", bytes.indexOf("stsd"));   // o primeiro "avc1" do arquivo pode ser a marca do ftyp
 T.ok(bytes.indexOf("ftyp") === 4 && bytes.indexOf("moov") > 0, "estrutura MP4 (ftyp/moov) válida");
 const wAvc = bytes.readUInt16BE(avc + 4 + 24), hAvc = bytes.readUInt16BE(avc + 4 + 26);
 T.igual([wAvc, hAvc], [3840, 2160], "cabeçalho avc1 do MP4 declara 3840×2160");
 T.igual(await a.eval("window.__vistos[0]"), [3840, 2160], "os quadros enviados ao codificador têm 3840×2160");
 T.ok(a.erros.length === 0, "sem erros no console: " + JSON.stringify(a.erros.slice(0, 3)));
 a.fechar(); T.fim("tela_4k_test");
})().catch(e => { console.error("FALHA", e); process.exit(1); });
