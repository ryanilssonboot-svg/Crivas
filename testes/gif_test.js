const {abrir}=require('./harness'); const fs=require('fs');
(async()=>{
  const {browser,page,errs}=await abrir();
  const r = await page.evaluate(async()=>{
    const W=200,H=150,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    const enc=new GifEncoder(W,H,{loop:0}); const fps=12, N=12, at=GifEncoder.atrasos(fps,N);
    const t0=performance.now();
    for(let k=0;k<N;k++){
      g.clearRect(0,0,W,H);
      if(k%2===0){ const gr=g.createLinearGradient(0,0,W,0); gr.addColorStop(0,'#f00');gr.addColorStop(1,'#00f'); g.fillStyle=gr; g.fillRect(0,0,W,H); } // muitas cores
      else { g.fillStyle='#fff'; g.fillRect(0,0,W,H); }
      g.fillStyle='#123456'; g.beginPath(); g.arc(20+k*12,75,20,0,7); g.fill();
      const d=g.getImageData(0,0,W,H);
      enc.adicionar(d.data,{atraso:at[k],transparente:false});
    }
    const blob=enc.finalizar();
    // versão com transparência
    const enc2=new GifEncoder(W,H,{loop:0});
    for(let k=0;k<3;k++){ g.clearRect(0,0,W,H); g.strokeStyle='#e00'; g.lineWidth=6; g.beginPath(); g.moveTo(10,10+k*30); g.lineTo(190,100); g.stroke(); enc2.adicionar(g.getImageData(0,0,W,H).data,{atraso:10,transparente:true}); }
    const b2=enc2.finalizar();
    const a=new Uint8Array(await blob.arrayBuffer()), b=new Uint8Array(await b2.arrayBuffer());
    const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);};
    return {ms:Math.round(performance.now()-t0),atrasos:at,soma:at.reduce((x,y)=>x+y,0),a:b64(a),b:b64(b),la:a.length,lb:b.length};
  });
  fs.writeFileSync('/tmp/t1.gif',Buffer.from(r.a,'base64')); fs.writeFileSync('/tmp/t2.gif',Buffer.from(r.b,'base64'));
  delete r.a; delete r.b; console.log(JSON.stringify(r)); console.log(errs.join('\n')||'sem erros'); await browser.close();
})();
