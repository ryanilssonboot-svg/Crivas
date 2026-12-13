const {abrir}=require('./harness'); const fs=require('fs');
(async()=>{
  const {browser,page,errs}=await abrir();
  const r = await page.evaluate(async()=>{
    const W=320,H=240,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    const out={};
    for(const fmt of ['webm','mp4']){
      const t0=performance.now();
      const blob=await Video.gravar({formato:fmt,w:W,h:H,fps:12,total:24,quadro:(i)=>{g.fillStyle='#fff';g.fillRect(0,0,W,H);g.fillStyle='#d22';g.beginPath();g.arc(20+i*12,120,15,0,7);g.fill();g.fillStyle='#000';g.font='20px sans-serif';g.fillText(String(i),10,25);return c;}});
      const u=new Uint8Array(await blob.arrayBuffer()); let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));
      out[fmt]={ms:Math.round(performance.now()-t0),bytes:u.length,b64:btoa(s)};
    }
    return out;
  });
  for(const f of ['webm','mp4']){ fs.writeFileSync('/tmp/v.'+f,Buffer.from(r[f].b64,'base64')); console.log(f,r[f].ms+'ms',r[f].bytes+'B'); }
  console.log(errs.join('\n')||'sem erros'); await browser.close();
})();
