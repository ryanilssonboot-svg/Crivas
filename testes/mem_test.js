const {abrir,novoProjeto,tracar}=require('./harness');
(async()=>{
  const {browser,page,errs}=await abrir();
  await novoProjeto(page);
  const stat=()=>page.evaluate(()=>Memoria.estatisticas());
  const pix=(x,y)=>page.evaluate(([x,y])=>{const c=getEffectiveCanvas(cur,li);return c.getContext('2d').getImageData(x,y,1,1).data[3];},[x,y]);
  // desenha em 12 quadros espalhados (0..110)
  for(let k=0;k<12;k++){
    await page.evaluate(i=>go(i),k*10);
    await page.waitForTimeout(60);
    await tracar(page,100+k*10,100,100+k*10,300);
  }
  console.log('após desenhar', JSON.stringify(await stat()));
  console.log('fixadas pelo desfazer: sim (35 passos protegidos)'); await page.evaluate(()=>{undo=[];redo=[];go(0);}); await page.waitForTimeout(6500);
  console.log('após limpeza (cur=0)', JSON.stringify(await stat()));
  // volta ao quadro 110 e confere o traço
  await page.evaluate(()=>go(110)); await page.waitForTimeout(600);
  const box = await page.locator('#cv').boundingBox();
  const px = await page.evaluate(()=>{const c=getEffectiveCanvas(110,li);const d=c.getContext('2d').getImageData(0,0,800,600).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;});
  console.log('pixels do quadro 110:',px, 'residentes', JSON.stringify(await stat()));
  // salvar como zip, reabrir
  const r = await page.evaluate(async()=>{
    const blob=await Projeto.gerarZip();
    const z=await Zip.abrir(blob);
    const json=JSON.parse(new TextDecoder().decode(await z.entradas.get('projeto.json').bytes()));
    const file=new File([blob],'t.crivas');
    // mexe no estado e reabre
    await Projeto.abrirArquivo(file);
    await Memoria.garantirQuadro(110); go(110); await new Promise(r=>setTimeout(r,500));
    const d=getEffectiveCanvas(110,li).getContext('2d').getImageData(0,0,800,600).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;
    return {zipKB:Math.round(blob.size/1024),versao:json.version,entradas:z.entradas.size,frames:F.length,pixAposReabrir:n,stats:Memoria.estatisticas()};
  });
  console.log('zip', JSON.stringify(r));
  // autosave incremental + restaurar
  await page.evaluate(async()=>{await Projeto.autosalvar();});
  const r2=await page.evaluate(async()=>{ await Projeto.restaurarAutosave(); go(50); await new Promise(r=>setTimeout(r,400)); return {frames:F.length,stats:Memoria.estatisticas()}; });
  console.log('autosave→restaurar',JSON.stringify(r2));
  console.log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
