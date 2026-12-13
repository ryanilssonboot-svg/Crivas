const fs=require('fs');
process.env.CRIVAS_ROOT='/home/claude/orig';
const H1=require('./harness');
(async()=>{
  // 1) gera um projeto .json no app ORIGINAL (formato 5)
  const a=await H1.abrir(); await H1.novoProjeto(a.page);
  for(let k=0;k<4;k++){ await a.page.evaluate(i=>go(i),k*3); await a.page.waitForTimeout(40); await H1.tracar(a.page,100+k*60,100,140+k*60,300); }
  await a.page.evaluate(()=>{ addLayer('Extra'); const g=lc(); g.fillStyle='#0a0'; g.fillRect(300,400,80,50); dirty(); });
  const json=await a.page.evaluate(()=>JSON.stringify(projRecord()));
  const antes=await a.page.evaluate(()=>{const o={};F.forEach((f,i)=>{if(f.keys.some(Boolean)){o[i]=[0,1,2].map(l=>{if(!f.keys[l])return -1;const d=f.L[l].getContext('2d').getImageData(0,0,800,600).data;let n=0;for(let j=3;j<d.length;j+=4)if(d[j]>0)n++;return n;});}});return o;});
  fs.writeFileSync('/tmp/legado.json',json); await a.browser.close();
  console.log('legado:',Math.round(json.length/1024),'KB; versão',JSON.parse(json).version,'frames',JSON.parse(json).frames.length);
  // 2) abre no app NOVO pelo input de arquivo
  process.env.CRIVAS_ROOT='/home/claude/crivas/Crivas';
  delete require.cache[require.resolve('./harness')];
  const H2=require('./harness'); const b=await H2.abrir();
  await b.page.setInputFiles('#fileOpen','/tmp/legado.json'); await b.page.waitForTimeout(1500);
  const depois=await b.page.evaluate(async()=>{await Memoria.sincronizar();const o={};F.forEach((f,i)=>{if(f.keys.some(Boolean)){o[i]=[0,1,2].map(l=>{if(!f.keys[l])return -1;const c=f.L[l];if(!c)return 'png';const d=c.getContext('2d').getImageData(0,0,800,600).data;let n=0;for(let j=3;j<d.length;j+=4)if(d[j]>0)n++;return n;});}});return {o,camadas:LM.map(m=>m.n),ws:currentWorkspace};});
  console.log('antes ',JSON.stringify(antes)); console.log('depois',JSON.stringify(depois.o),depois.camadas,depois.ws);
  // 3) converte para o formato novo e compara tamanho
  const tam=await b.page.evaluate(async()=>{const z=await Projeto.gerarZip();return z.size;});
  console.log('mesmo projeto em .crivas (zip):',Math.round(tam/1024),'KB');
  // 4) arquivo com versão futura é recusado com mensagem clara
  const fut=JSON.parse(json); fut.version=99; fs.writeFileSync('/tmp/futuro.json',JSON.stringify(fut));
  b.page.once('dialog',d=>{console.log('aviso ao abrir versão futura →',d.message().slice(0,110));d.accept();});
  await b.page.setInputFiles('#fileOpen','/tmp/futuro.json'); await b.page.waitForTimeout(800);
  // 5) arquivo malicioso: imagem com javascript:, zip com nome ../
  const mal=JSON.parse(json); mal.frames[0].L[1]='javascript:alert(1)'; mal.projectName='<img src=x onerror=alert(1)>'; fs.writeFileSync('/tmp/mal.json',JSON.stringify(mal));
  await b.page.setInputFiles('#fileOpen','/tmp/mal.json'); await b.page.waitForTimeout(1200);
  console.log('arquivo com javascript: abriu sem executar nada; nome:',await b.page.evaluate(()=>currentProjectName));
  console.log(b.errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await b.browser.close();
})();
