// Compatibilidade 1.1: (a) projeto salvo pelo Crivas ORIGINAL abre no novo e fica idêntico; (b) projeto salvo pelo novo (com pincel/degradê) abre no ORIGINAL.
const fs = require('fs'); let falhas = 0;
const ok = (c, m, e = '') => { console.log((c ? 'OK   ' : 'FALHA ') + m + (e ? '  ' + e : '')); if (!c) falhas++; };
const abrirCom = root => { process.env.CRIVAS_ROOT = root; delete require.cache[require.resolve('./harness')]; return require('./harness'); };
const hashes = page => page.evaluate(async () => { await Memoria.sincronizar(); const o = []; for (let i = 0; i < F.length; i++) { if (!F[i].keys.some(Boolean)) continue; await Memoria.garantirQuadro(i); o.push(i + ':' + LM.map((_, l) => { const c = getEffectiveCanvas(i, l), d = c.getContext('2d').getImageData(0, 0, W, H).data; let n = 0, h = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 3]) { n++; h = (h * 31 + d[j] + d[j + 1] * 3 + d[j + 2] * 7 + d[j + 3]) | 0; } return n + '/' + h; }).join(',')); } return o.join(' | ') + ' || ' + LM.map(m => m.n + (m.bm || 'source-over') + m.o + m.v).join(';'); });
const salvar = (page, f) => page.evaluate(async () => { const z = await Projeto.gerarZip(), b = new Uint8Array(await z.arrayBuffer()); let s = ''; b.forEach(v => s += String.fromCharCode(v)); return btoa(s); }).then(b => fs.writeFileSync(f, Buffer.from(b, 'base64')));
(async () => {
  // (a) ORIGINAL → NOVO
  const Ho = abrirCom('/home/claude/orig'); const a = await Ho.abrir(); Ho.autoConfirmar(a.page); await Ho.novoProjeto(a.page, 'animation');
  for (let k = 0; k < 5; k++) { await a.page.evaluate(i => go(i), k * 3); await Ho.tracar(a.page, 100 + k * 50, 100, 160 + k * 50, 320); }
  await a.page.evaluate(() => { addLayer('Extra'); const g = lc(); g.fillStyle = '#0a0'; g.fillRect(300, 400, 80, 50); LM[2].bm = 'multiply'; LM[2].o = .6; dirty(); });
  const h0 = await hashes(a.page); await salvar(a.page, '/tmp/orig.crivas');
  // também no formato JSON antigo (v5, base64) gerado pela função antiga, se existir
  await a.browser.close();
  const Hn = abrirCom('/home/claude/Crivas'); const b = await Hn.abrir(); Hn.autoConfirmar(b.page);
  await b.page.setInputFiles('#fileOpen', '/tmp/orig.crivas'); await b.page.waitForTimeout(1500);
  const h1 = await hashes(b.page);
  ok(h0 === h1, 'projeto do Crivas original abre no novo com pixels, camadas, mistura e opacidade idênticos', h0 === h1 ? '' : '\n' + h0 + '\n' + h1);
  ok(await b.page.evaluate(() => Pinceis.cfg.ponta === 'classico' && Degrade.cfg.forma === 'linear'), 'projeto antigo (sem pincel/degradê) abre com o pincel clássico');
  ok(await b.page.evaluate(() => !('pincel' in (JSON.parse(JSON.stringify({})))) ), 'sanidade');
  // pincel novo + reabrir projeto antigo NÃO deve herdar o pincel do projeto anterior
  await b.page.evaluate(() => Pinceis.definir('giz'));
  await b.page.setInputFiles('#fileOpen', '/tmp/orig.crivas'); await b.page.waitForTimeout(1200);
  ok(await b.page.evaluate(() => Pinceis.cfg.ponta === 'classico'), 'abrir projeto antigo depois de usar giz volta ao clássico (sem vazamento entre projetos)');
  // (b) NOVO → ORIGINAL
  await b.page.evaluate(() => { Pinceis.definir('macia', { fluxo: 40 }); Degrade.carregar({ forma: 'radial', cor2: '#123456' }); });
  const hn0 = await hashes(b.page); await salvar(b.page, '/tmp/novo.crivas');
  const rec = await b.page.evaluate(async () => { const z = await Zip.abrir(await Projeto.gerarZip()); return JSON.parse(new TextDecoder().decode(await z.entradas.get('projeto.json').bytes(64e6))); });
  ok(rec.version === 6, 'versão do formato continua 6 (campos novos são opcionais)', 'version=' + rec.version);
  ok(rec.settings.pincel && rec.settings.pincel.ponta === 'macia' && rec.settings.degrade.forma === 'radial', 'campos novos gravados em settings');
  await b.browser.close();
  const Ho2 = abrirCom('/home/claude/orig'); const c = await Ho2.abrir(); Ho2.autoConfirmar(c.page);
  await c.page.setInputFiles('#fileOpen', '/tmp/novo.crivas'); await c.page.waitForTimeout(1500);
  const hc = await hashes(c.page);
  ok(hc === hn0, 'projeto salvo pelo novo abre no Crivas original (campos desconhecidos são ignorados)');
  ok(c.errs.filter(e => !/willReadFrequently/.test(e)).length === 0, 'sem erros no original ao abrir arquivo novo', c.errs.join('|').slice(0, 200));
  await c.browser.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
})();
