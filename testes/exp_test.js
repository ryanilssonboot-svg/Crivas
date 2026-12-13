const {abrir,novoProjeto,tracar}=require('./harness'); const fs=require('fs');
(async()=>{
  const {browser,page,errs}=await abrir();
  await novoProjeto(page);
  for(let k=0;k<6;k++){ await page.evaluate(i=>go(i),k*2); await page.waitForTimeout(60); await tracar(page,80+k*50,100,120+k*50,350); }
  await page.evaluate(()=>go(0));
  async function exporta(fmt,opts={}){
    await page.click('#openExport');
    await page.selectOption('#expFormat',fmt);
    if(opts.res) await page.selectOption('#expRes',opts.res);
    if(opts.de!==undefined){await page.fill('#expDe',String(opts.de));await page.fill('#expAte',String(opts.ate));}
    if(opts.fps) await page.fill('#expFps',String(opts.fps));
    if(opts.transp){ await page.check('#expTransp'); }
    const [dl]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#startExport')]);
    const f='/tmp/exp_'+fmt+(opts.tag||'')+'_'+dl.suggestedFilename().split('.').pop(); await dl.saveAs(f); return f;
  }
  const out={};
  out.gif=await exporta('gif',{res:'0.5',de:2,ate:9,fps:10,transp:false,tag:'a'});
  out.gift=await exporta('gif',{transp:true,tag:'t'});
  out.png=await exporta('png',{res:'0.5',de:0,ate:3,transp:true});
  out.webm=await exporta('webm',{res:'0.5'});
  out.mp4=await exporta('mp4',{});
  out.crivas=await exporta('crivas',{});
  console.log(JSON.stringify(out)); console.log(errs.filter(e=>!/willReadFrequently/.test(e)).join('\n')||'sem erros'); await browser.close();
})();
