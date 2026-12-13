const {abrir,novoProjeto}=require('./harness');
(async()=>{
  const {browser,page,errs}=await abrir(); await novoProjeto(page);
  const box=await page.locator('#cv').boundingBox(); const k=box.width/800;
  const P=(x,y)=>[box.x+x*k,box.y+y*k];
  const conta=()=>page.evaluate(()=>{const d=getEffectiveCanvas(cur,li).getContext('2d').getImageData(0,0,800,600).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;});
  const bbox=(cvExpr)=>page.evaluate(()=>{const d=getEffectiveCanvas(cur,li).getContext('2d').getImageData(0,0,800,600).data;let x0=800,y0=600,x1=-1,y1=-1;for(let i=0;i<800*600;i++)if(d[i*4+3]>8){const x=i%800,y=(i/800)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}return [x0,y0,x1,y1];});
  // 2 formas separadas: retângulo a (100..200) e círculo b (500..600)
  await page.evaluate(()=>{const g=lc();g.fillStyle='#d22';g.fillRect(100,100,100,100);g.fillStyle='#22d';g.beginPath();g.arc(550,150,50,0,7);g.fill();dirty();});
  console.log('pixels totais',await conta());
  // LAÇO ao redor do retângulo
  await page.click('[data-t=lasso]');
  const pts=[[80,80],[220,80],[220,220],[80,220]];
  await page.mouse.move(...P(...pts[0])); await page.mouse.down(); for(const q of pts.slice(1)) await page.mouse.move(...P(...q),{steps:4}); await page.mouse.up();
  console.log('laço → ferramenta',await page.evaluate(()=>tool),'flutuante',await page.evaluate(()=>MV.f&&[MV.f.w,MV.f.h]),'restante na camada',await conta());
  // PERSPECTIVA
  await page.click('text=◇ Perspectiva');
  const m1=await page.evaluate(()=>MV.f.mesh&&MV.f.mesh.pts.map(a=>a.map(Math.round)));
  console.log('cantos',JSON.stringify(m1));
  // arrasta o canto superior direito para cima/esquerda (perspectiva)
  await page.mouse.move(...P(200,100)); await page.mouse.down(); await page.mouse.move(...P(160,60),{steps:5}); await page.mouse.up();
  console.log('canto TR depois',JSON.stringify(await page.evaluate(()=>MV.f.mesh.pts[1].map(Math.round))));
  await page.click('text=✔ Aplicar');
  console.log('aplicado: mesh',await page.evaluate(()=>!!MV.f.mesh),'tam',await page.evaluate(()=>[MV.f.w,MV.f.h]));
  // assenta no quadro (troca de ferramenta) e mede
  await page.click('[data-t=brush]');
  console.log('depois de assentar bbox',JSON.stringify(await bbox()),'pixels',await conta());
  // DEFORMAR em outro objeto: círculo azul com varinha
  await page.click('[data-t=wand]'); await page.fill('#selTol','20'); await page.dispatchEvent('#selTol','input');
  await page.mouse.move(...P(550,150)); await page.mouse.down(); await page.mouse.up();
  console.log('varinha → flutuante',await page.evaluate(()=>MV.f&&[MV.f.w,MV.f.h]));
  await page.click('text=≈ Deformar');
  console.log('warp pts',await page.evaluate(()=>MV.f.mesh.pts.length));
  await page.mouse.move(...P(550,150)); // centro
  const c=await page.evaluate(()=>MV.f.mesh.pts[4].map(Math.round));
  await page.mouse.move(...P(c[0],c[1])); await page.mouse.down(); await page.mouse.move(...P(c[0]+40,c[1]+30),{steps:5}); await page.mouse.up();
  await page.click('text=✔ Aplicar'); await page.click('[data-t=brush]');
  console.log('após deformar, bbox',JSON.stringify(await bbox()),'pixels',await conta());
  // desfazer traz de volta
  await page.keyboard.press('Control+z'); await page.waitForTimeout(100);
  console.log('após desfazer pixels',await conta());
  await page.screenshot({path:'/tmp/sel.png'});
  console.log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
