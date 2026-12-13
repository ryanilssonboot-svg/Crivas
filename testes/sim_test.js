const {abrir,novoProjeto,tracar}=require('./harness');
(async()=>{
  const {browser,page,errs}=await abrir();
  await novoProjeto(page);
  const alpha=(x,y)=>page.evaluate(([x,y])=>getEffectiveCanvas(cur,li).getContext('2d').getImageData(x,y,1,1).data[3],[x,y]);
  const clear=()=>page.evaluate(()=>{lc().clearRect(0,0,W,H);dirty();});
  const box=await page.locator('#cv').boundingBox(); const k=box.width/800;
  const traco=async(x0,y0,x1,y1)=>{await page.mouse.move(box.x+x0*k,box.y+y0*k);await page.mouse.down();await page.mouse.move(box.x+x1*k,box.y+y1*k,{steps:10});await page.mouse.up();};
  // vertical
  await page.selectOption('#simModo','v');
  await traco(100,100,200,300);
  console.log('V  original',await alpha(150,200),'espelho(650,200)',await alpha(650,200),'ponto sem traço (400,200)',await alpha(400,200));
  await clear();
  await page.selectOption('#simModo','vh'); await traco(100,100,200,200);
  console.log('VH orig',await alpha(150,150),'| v',await alpha(650,150),'| h',await alpha(150,450),'| vh',await alpha(650,450));
  await clear();
  await page.selectOption('#simModo','radial'); await page.fill('#simN','4'); await page.dispatchEvent('#simN','input');
  await traco(500,300,560,300);   // a direita do centro (400,300)
  // 4 cópias: direita, baixo, esquerda, cima
  console.log('R4 dir',await alpha(530,300),'baixo',await alpha(400,330),'esq',await alpha(270,300),'cima',await alpha(400,270));
  // eixo arrastável: leva eixo para x=300 no modo v
  await clear(); await page.selectOption('#simModo','v');
  await page.mouse.move(box.x+400*k,box.y+16*k*(800/box.width)*0+16*(800/box.width)*k); 
  const alca=await page.evaluate(()=>Simetria.alca());
  await page.mouse.move(box.x+alca[0]*k,box.y+alca[1]*k); await page.mouse.down(); await page.mouse.move(box.x+300*k,box.y+alca[1]*k,{steps:5}); await page.mouse.up();
  console.log('eixo ax após arrastar',await page.evaluate(()=>Math.round(S.sim.ax)));
  await traco(100,200,150,200);  // espelho em x = 2*300-125 = 475
  console.log('eixo arrastado: orig',await alpha(125,200),'espelho(475,200)',await alpha(475,200),'(650,200)',await alpha(650,200));
  // salvar e reabrir mantém a simetria
  const mantem=await page.evaluate(async()=>{ const b=await Projeto.gerarZip(); S.sim.modo='off'; await Projeto.abrirArquivo(new File([b],'a.crivas')); return S.sim.modo+' ax='+Math.round(S.sim.ax); });
  console.log('após reabrir:',mantem);
  console.log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
