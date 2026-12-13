const {abrir,novoProjeto}=require('./harness');
(async()=>{
  const {browser,page,errs}=await abrir(); await novoProjeto(page);
  const r=await page.evaluate(async()=>{
    const N=400, t0=performance.now();
    undo=[];redo=[];
    for(let i=0;i<N;i++){
      while(F.length<=i)F.push(newFrame(false,false));
      for(const l of [0,1]){ if(i===0&&l<2) {} else Memoria.nova(F[i],l); const c=F[i].L[l]; const g=c.getContext('2d'); g.fillStyle=l?'#c33':'#fff'; g.fillRect(l?(i*7)%700:0,l?50+l*10:0,l?60:800,l?40:600); }
      cur=i; if(i%25===24){ await Memoria.limpar(); }
    }
    cur=399; await Memoria.limpar();
    const antesTempo=Math.round(performance.now()-t0);
    const st=Memoria.estatisticas();
    // quantos canvases vivos?
    const vivos=F.reduce((n,f)=>n+f.L.filter(Boolean).length,0);
    // verifica 20 quadros aleatórios, trazendo do PNG
    let ok=0,tot=0;
    for(let k=0;k<20;k++){ const i=Math.floor(Math.random()*N); const c=await Memoria.garantir(i,1); const a=c.getContext('2d').getImageData(((i*7)%700)+10,60,1,1).data[3]; tot++; if(a===255) ok++; }
    // salvar zip com tudo
    const t1=performance.now(); const z=await Projeto.gerarZip(); const tz=Math.round(performance.now()-t1);
    return {antesTempo,st,vivos,verificados:`${ok}/${tot}`,zipMB:+(z.size/1048576).toFixed(2),zipMs:tz,teto:Memoria.TETO};
  });
  console.log(JSON.stringify(r));
  console.log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
