const {abrir,novoProjeto,tracar}=require('./harness');
(async()=>{
  const {browser,page,errs}=await abrir(); await novoProjeto(page);
  const log=(...a)=>console.log(...a);
  // 30 quadros-chave com um retângulo cuja posição depende do quadro
  await page.evaluate(()=>{ undo=[];redo=[]; for(let i=0;i<30;i++){ while(F.length<=i)F.push(newFrame(false,false)); const c=i===0?F[0].L[1]:Memoria.nova(F[i],1); const g=c.getContext('2d'); g.clearRect(0,0,800,600); g.fillStyle='#c33'; g.fillRect(10+i*20,200,15,15);} F.forEach(f=>{f.dirty=1;f.t={}}); });
  // solta tudo da memória
  await page.evaluate(async()=>{ cur=29; Memoria.JANELA=1; await Memoria.limpar(); await new Promise(r=>setTimeout(r,4500)); await Memoria.limpar(); cur=0; });
  log('após soltar:',JSON.stringify(await page.evaluate(()=>Memoria.estatisticas())));
  // reprodução: lê o canvas principal a cada tick e confere o retângulo do quadro mostrado
  await page.evaluate(()=>{Memoria.JANELA=8; go(0);});
  await page.waitForTimeout(300);
  const res=await page.evaluate(()=>new Promise(resolve=>{
    const vistos=[]; let falhas=0, ultimo=-1, repet=0;
    $('play').click();
    const iv=setInterval(()=>{
      const d=x.getImageData(0,0,800,600); const px=(X,Y)=>{const i=(Y*800+X)*4;return d.data[i]===204&&d.data[i+1]===51;};
      const esperado=10+cur*20+5; if(!px(esperado,207)) falhas++; vistos.push(cur);
    },40);
    setTimeout(()=>{clearInterval(iv);$('play').click();resolve({falhas,amostras:vistos.length,primeiro:vistos[0],ultimo:vistos[vistos.length-1],distintos:new Set(vistos).size});},3500);
  }));
  log('reprodução com quadros em PNG:',JSON.stringify(res));
  // botões da linha do tempo
  await page.evaluate(()=>{go(5)}); await page.waitForTimeout(100);
  await page.click('#dupKey'); await page.click('#addKey'); await page.click('#prev'); 
  log('dup/add ok, cur=',await page.evaluate(()=>cur));
  await page.evaluate(()=>{go(7)}); await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  log('apagar quadro ok; keys[7]=',await page.evaluate(()=>F[7].keys[1]));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  log('desfazer apagar: keys[7]=',await page.evaluate(()=>F[7].keys[1]));
  // camada extra + apagar camada
  await page.evaluate(()=>addLayer()); await page.waitForTimeout(100);
  const antes=await page.evaluate(()=>LM.length);
  // cancelar mantém a camada; confirmar apaga (janela própria do Crivas, não o confirm() nativo)
  const nAntes=await page.evaluate(()=>LM.length);
  let pr=page.evaluate(()=>deleteLayer(2)); await page.locator('.ux-confirm-box .kr-btn',{hasText:'Cancelar'}).click(); await pr;
  console.log('cancelar apagar camada mantém:',await page.evaluate(()=>LM.length)===nAntes?'OK':'FALHA');
  pr=page.evaluate(()=>deleteLayer(2)); await page.locator('.ux-confirm-box .kr-btn.perigo').click(); await pr; await page.waitForTimeout(150);
  log('camadas',antes,'→',await page.evaluate(()=>LM.length));
  // mover quadro por drag (API)
  await page.evaluate(()=>{moverQuadro(1,10,12)}); await page.waitForTimeout(200);
  log('mover quadro 10→12: keys',await page.evaluate(()=>[F[10].keys[1],F[12].keys[1]]));
  // interpolar + boneco
  await page.evaluate(()=>{MotorAnimacao.aplicar('andar')}); await page.waitForTimeout(300);
  log('boneco+andar ok; chaves',await page.evaluate(()=>Memoria.estatisticas().chaves));
  await page.evaluate(async()=>{ await rebakeRig(RG[li]); }); 
  log('rebake ok');
  log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
