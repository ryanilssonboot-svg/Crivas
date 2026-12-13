// Serve o projeto do disco via interceptação de rota (sem servidor em segundo plano)
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright')); }
const fs = require('fs'), path = require('path');
const ROOT = process.env.CRIVAS_ROOT || require('path').join(__dirname, '..');
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
async function abrir(opts={}){
  const browser = await chromium.launch({args:['--enable-features=WebCodecs']});
  const ctx = await browser.newContext({viewport:{width:1300,height:800},acceptDownloads:true,...opts});
  const page = await ctx.newPage();
  const errs=[];
  page.on('console',m=>{ if(m.type()==='error'||m.type()==='warning') errs.push(m.type()+': '+m.text()); });
  page.on('pageerror',e=>errs.push('PAGEERR: '+e.message));
  await page.route('http://localhost:8777/**', route=>{
    let p = new URL(route.request().url()).pathname; if(p==='/') p='/index.html';
    const f = path.join(ROOT, p);
    if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()) return route.fulfill({status:404,body:'nf'});
    route.fulfill({status:200,contentType:MIME[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
  });
  await page.goto('http://localhost:8777/index.html');
  await page.waitForTimeout(300);
  return {browser,ctx,page,errs};
}
async function novoProjeto(page, ws='animation'){
  await page.click('#homeCreateProject'); await page.click(`[data-new-workspace=${ws}]`); await page.waitForTimeout(300);
}
async function tracar(page,x0,y0,x1,y1){
  const box = await page.locator('#cv').boundingBox();
  await page.mouse.move(box.x+x0,box.y+y0); await page.mouse.down(); await page.mouse.move(box.x+x1,box.y+y1,{steps:8}); await page.mouse.up();
}
const autoConfirmar = page => page.evaluate(() => { if (!window.__ac) window.__ac = setInterval(() => { const b = document.querySelector('.ux-confirm-box .kr-btn:last-child'); if (b) b.click(); }, 40); });   // aceita a janela de confirmação do Crivas (substitui o confirm() nativo)
module.exports = { autoConfirmar,abrir,novoProjeto,tracar};
