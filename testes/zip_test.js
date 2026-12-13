const {abrir}=require('./harness'); const fs=require('fs');
(async()=>{
  const {browser,page,errs}=await abrir();
  const r = await page.evaluate(async()=>{
    if(typeof Zip==='undefined') { const s=await (await fetch('/js/zip.js')).text(); (0,eval)(s+';window.Zip=Zip;'); }
    const z=new Zip.Escritor();
    const json=JSON.stringify({a:'x'.repeat(5000),b:[1,2,3]});
    await z.adicionar('projeto.json',json,{comprimir:true});
    const png=new Uint8Array(1000).map((_,i)=>i*7%256);
    await z.adicionar('img/a.png',png);
    await z.adicionar('img/b.png',new Blob([png]));
    await z.adicionar('img/a.png',png); // duplicado ignorado
    const blob=z.finalizar();
    const buf=new Uint8Array(await blob.arrayBuffer());
    // leitura
    const lido=await Zip.abrir(blob);
    const j=new TextDecoder().decode(await lido.entradas.get('projeto.json').bytes());
    const pa=await lido.entradas.get('img/a.png').bytes();
    const pb=await (await lido.entradas.get('img/b.png').blob('image/png')).arrayBuffer();
    return {tamanho:blob.size,nomes:[...lido.entradas.keys()],jsonOk:j===json,pngOk:pa.every((v,i)=>v===png[i]),pbOk:new Uint8Array(pb).every((v,i)=>v===png[i]),comprimido:lido.entradas.get('projeto.json').comprimido,b64:btoa(String.fromCharCode(...buf))};
  });
  fs.writeFileSync('/tmp/teste.zip',Buffer.from(r.b64,'base64')); delete r.b64;
  console.log(JSON.stringify(r)); console.log(errs.join('\n')||'sem erros'); await browser.close();
})();
