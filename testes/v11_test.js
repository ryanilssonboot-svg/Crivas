// Etapa 1.1 — pincéis, degradê, exportação estática, estabilidade. Uso: CRIVAS_ROOT=<pasta> node v11_test.js
const fs = require('fs'), H = require('./harness');
let falhas = 0;
const ok = (c, msg, extra = '') => { console.log((c ? 'OK   ' : 'FALHA ') + msg + (extra ? '  ' + extra : '')); if (!c) falhas++; };
const stats = page => page.evaluate(() => { const d = lc().getImageData(0, 0, W, H).data; let n = 0, parc = 0, soma = 0; for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) { n++; soma += d[i]; if (d[i] < 235) parc++; } } return { n, parc, soma }; });

(async () => {
  const { browser, page, errs } = await H.abrir();
  H.autoConfirmar(page);   // confirmação de "trocar de projeto"
  await H.novoProjeto(page);
  await page.evaluate(() => { go(0); });
  const limpar = () => page.evaluate(() => { lc().clearRect(0, 0, W, H); dirty(); });
  const usar = (ponta, extra) => page.evaluate(([p, e]) => Pinceis.definir(p, e), [ponta, extra || null]);

  // ---- 0. o quadro não pode pular de lugar ao trocar de ferramenta ----
  const caixa = async () => JSON.stringify(await page.locator('#cv').boundingBox());
  const c0 = await caixa(); let estavel = true;
  for (const t of ['gradient', 'lasso', 'fill', 'brush', 'eraser', 'hand', 'brush']) { await page.evaluate(t2 => setTool(t2), t); if (await caixa() !== c0) estavel = false; }
  ok(estavel, 'trocar de ferramenta não move nem redimensiona o quadro', c0);
  // ---- 1. clássico não mudou (regressão) ----
  await page.evaluate(() => { document.getElementById('size').value = 12; document.getElementById('size').dispatchEvent(new Event('input')); });
  await usar(null); await limpar(); await H.tracar(page, 100, 100, 400, 200);
  const classico = await stats(page);
  ok(classico.n > 2000, 'pincel clássico desenha', JSON.stringify(classico));

  // ---- 2. pontas novas ----
  const res = {};
  for (const p of ['redonda', 'macia', 'chata', 'giz']) {
    await usar(p); await limpar(); await H.tracar(page, 100, 100, 400, 200);
    res[p] = await stats(page);
    ok(res[p].n > 1500, `ponta "${p}" desenha`, JSON.stringify(res[p]));
  }
  ok(res.macia.parc / res.macia.n > res.redonda.parc / res.redonda.n * 3, 'ponta macia tem bordas translúcidas (bem mais que a redonda)',
    `${(res.macia.parc / res.macia.n).toFixed(2)} vs ${(res.redonda.parc / res.redonda.n).toFixed(2)}`);
  ok(res.giz.parc > res.redonda.parc, 'giz tem textura (pixels parciais)');
  await usar('chata'); await limpar();
  await H.tracar(page, 200, 300, 400, 300); const horiz = await stats(page);
  await limpar(); await H.tracar(page, 200, 300, 200, 500); const vert = await stats(page);
  ok(horiz.n > 0 && Math.abs(horiz.n - vert.n) / horiz.n > 0.05, 'ponta chata: espessura depende da direção do traço', `${horiz.n} vs ${vert.n}`);

  // ---- 3. opacidade do traço limita o acúmulo; fluxo baixo é mais claro que alto ----
  await usar('macia', { fluxo: 100 }); await limpar(); await H.tracar(page, 100, 400, 300, 400); const alto = await stats(page);
  await usar('macia', { fluxo: 15 }); await limpar(); await H.tracar(page, 100, 400, 300, 400); const baixo = await stats(page);
  ok(baixo.soma < alto.soma * 0.7, 'fluxo baixo deposita menos tinta', `${baixo.soma} < ${alto.soma}`);

  // ---- 4. borracha com ponta macia apaga com borda suave; desfazer volta ----
  await usar('redonda'); await limpar(); await H.tracar(page, 100, 100, 500, 100);
  const antes = await stats(page);
  await page.evaluate(() => setTool('eraser')); await usar('macia', { fluxo: 100 });
  await page.evaluate(() => { document.getElementById('size').value = 40; document.getElementById('size').dispatchEvent(new Event('input')); });
  await H.tracar(page, 250, 100, 330, 100);
  const apagado = await stats(page);
  ok(apagado.n < antes.n, 'borracha com ponta nova apaga', `${antes.n} → ${apagado.n}`);
  await page.evaluate(() => doUndo()); const volta = await stats(page);
  ok(volta.n === antes.n, 'desfazer restaura exatamente', `${volta.n}`);
  await page.evaluate(() => setTool('brush'));

  // ---- 5. simetria + ponta nova ----
  await usar('redonda'); await page.evaluate(() => { document.getElementById('size').value = 10; document.getElementById('size').dispatchEvent(new Event('input')); });
  await limpar();
  const info = await page.evaluate(() => { Simetria.cfg.modo = 'v'; Simetria.cfg.ax = W / 2; return Simetria.cfg; });
  await H.tracar(page, 150, 200, 250, 260);
  const lados = await page.evaluate(() => { const d = lc().getImageData(0, 0, W, H).data; let e = 0, dr = 0; for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) if (d[(y * W + x2) * 4 + 3] > 128) (x2 < W / 2 ? e++ : dr++); return [e, dr]; });
  ok(lados[0] > 100 && Math.abs(lados[0] - lados[1]) / lados[0] < 0.1, 'simetria espelha os carimbos', JSON.stringify(lados));
  await page.evaluate(() => { Simetria.cfg.modo = 'off'; });

  // ---- 6. pressão da caneta muda o tamanho (PF) ----
  await limpar(); await page.evaluate(() => { window.PF = .5; }); // simulação direta: PF multiplica lineWidth
  // (o PF é recalculado a cada ponteiro; aqui só checamos que o carimbo usa lineWidth do contexto)
  const tamPF = await page.evaluate(() => { const c = lc(); c.lineWidth = 30; const p = Pinceis._ponta(c.lineWidth, '0,0,0', 0); return p.width; });
  ok(tamPF >= 30 && tamPF <= 36, 'ponta acompanha o lineWidth (tamanho com pressão)', String(tamPF));
  await page.evaluate(() => { window.PF = 1; });

  // ---- 7. configuração salva e restaurada no .crivas; entrada inválida é saneada ----
  await usar('giz', { grao: 70 });
  const zipb64 = await page.evaluate(async () => { const z = await Projeto.gerarZip(); const b = new Uint8Array(await z.arrayBuffer()); let s = ''; b.forEach(v => s += String.fromCharCode(v)); return btoa(s); });
  fs.writeFileSync('/tmp/v11.crivas', Buffer.from(zipb64, 'base64'));
  await usar(null);
  await page.setInputFiles('#fileOpen', '/tmp/v11.crivas'); await page.waitForTimeout(1200);
  const cfg = await page.evaluate(() => ({ ...Pinceis.cfg, saved: S.pincel }));
  ok(cfg.ponta === 'giz' && cfg.grao === 70, 'ponta e grão restaurados ao reabrir', JSON.stringify(cfg));
  await page.evaluate(() => Pinceis.carregar({ ponta: '__proto__', dureza: 'x', fluxo: 9999, grao: -5, achat: NaN }));
  const san = await page.evaluate(() => Pinceis.cfg);
  ok(san.ponta === 'classico' && san.fluxo === 100 && san.grao === 0 && san.achat === 100, 'valores inválidos são saneados', JSON.stringify(san));

  // ---- 8. degradê ----
  await usar(null); await limpar(); await page.evaluate(() => { S.color = '#ff0000'; Degrade.cfg.cor2 = '#0000ff'; Degrade.cfg.forma = 'linear'; Degrade.cfg.modo = 'cor-cor'; Degrade.cfg.preservar = false; setTool('gradient'); });
  ok(await page.evaluate(() => document.getElementById('degradeBox').style.display !== 'none'), 'painel do degradê aparece com a ferramenta ativa');
  const box = await page.locator('#cv').boundingBox(), sx = box.width / 800, sy = box.height / 600;
  await page.mouse.move(box.x + 100 * sx, box.y + 300 * sy); await page.mouse.down(); await page.mouse.move(box.x + 500 * sx, box.y + 300 * sy, { steps: 6 }); await page.mouse.up();
  const lin = await page.evaluate(() => { const g = lc(), px = (x2, y) => Array.from(g.getImageData(x2, y, 1, 1).data); return { a: px(100, 300), m: px(300, 300), b: px(500, 300), fora: px(20, 300), alem: px(780, 300) }; });
  ok(lin.a[0] > 240 && lin.a[2] < 15, 'linear: começa na cor principal (vermelho)', JSON.stringify(lin.a));
  ok(Math.abs(lin.m[0] - 128) < 14 && Math.abs(lin.m[2] - 128) < 14, 'linear: meio é a mistura', JSON.stringify(lin.m));
  ok(lin.b[2] > 240 && lin.b[0] < 15, 'linear: termina na cor 2 (azul)', JSON.stringify(lin.b));
  ok(lin.alem[2] > 240, 'linear: continua na cor final além do ponto');
  await page.evaluate(() => { lc().clearRect(0, 0, W, H); Degrade.cfg.forma = 'radial'; Degrade.cfg.modo = 'cor-transparente'; dirty(); });
  await page.mouse.move(box.x + 400 * sx, box.y + 300 * sy); await page.mouse.down(); await page.mouse.move(box.x + 550 * sx, box.y + 300 * sy, { steps: 6 }); await page.mouse.up();
  const rad = await page.evaluate(() => { const g = lc(), px = (x2, y) => Array.from(g.getImageData(x2, y, 1, 1).data); return { c: px(400, 300), meio: px(475, 300), fora: px(700, 300), cima: px(400, 225) }; });
  ok(rad.c[3] > 250 && rad.c[0] > 240, 'radial: centro opaco na cor principal', JSON.stringify(rad.c));
  ok(rad.meio[3] > 100 && rad.meio[3] < 150 && rad.meio[2] < 20, 'radial: metade do raio ≈ 50% transparente sem "sujar" a cor', JSON.stringify(rad.meio));
  ok(rad.fora[3] === 0 && Math.abs(rad.cima[3] - rad.meio[3]) < 6, 'radial: transparente fora do raio e simétrico', `${rad.fora[3]} ${rad.cima[3]}`);
  // preservar transparência
  await page.evaluate(() => { lc().clearRect(0, 0, W, H); lc().fillStyle = '#00ff00'; lc().fillRect(100, 100, 100, 100); Degrade.cfg.forma = 'linear'; Degrade.cfg.modo = 'cor-cor'; Degrade.cfg.preservar = true; dirty(); });
  await page.mouse.move(box.x + 50 * sx, box.y + 150 * sy); await page.mouse.down(); await page.mouse.move(box.x + 250 * sx, box.y + 150 * sy, { steps: 4 }); await page.mouse.up();
  const pres = await page.evaluate(() => { const g = lc(), px = (x2, y) => Array.from(g.getImageData(x2, y, 1, 1).data); return { dentro: px(150, 150), fora: px(300, 150) }; });
  ok(pres.dentro[3] === 255 && pres.dentro[1] < 200 && pres.fora[3] === 0, 'preservar transparência: só pinta onde já havia desenho', JSON.stringify(pres));
  // clique sem arrastar não cria passo de desfazer; camada bloqueada não pinta
  const u0 = await page.evaluate(() => undo.length);
  await page.mouse.click(box.x + 300 * sx, box.y + 300 * sy);
  ok(await page.evaluate(() => undo.length) === u0, 'clique sem arrastar não polui o desfazer');
  await page.evaluate(() => { LM[li].lock = 1; lc().clearRect(0, 0, W, H); });
  await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 100, { steps: 4 }); await page.mouse.up();
  ok((await stats(page)).n === 0, 'camada bloqueada não recebe degradê'); await page.evaluate(() => { LM[li].lock = 0; setTool('brush'); });
  const u1 = await page.evaluate(() => undo.length);
  await page.evaluate(() => { setTool('gradient'); Degrade.cfg.preservar = false; });
  await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 100, { steps: 4 }); await page.mouse.up();
  await page.evaluate(() => doUndo());
  ok((await stats(page)).n === 0, 'desfazer remove o degradê');
  await page.keyboard.press('p'); await page.keyboard.press('g');
  ok(await page.evaluate(() => tool) === 'gradient', 'atalho G ativa o degradê');
  await page.evaluate(() => setTool('brush'));

  // ---- 9. exportação estática ----
  await page.evaluate(() => { S.color = '#222222'; lc().clearRect(0, 0, W, H); lc().fillStyle = '#ff8800'; lc().fillRect(100, 100, 200, 100); dirty(); addLayer('Extra'); const g = lc(); g.fillStyle = '#0066ff'; g.fillRect(250, 150, 200, 100); dirty(); });
  async function exportar(fmt, extra) {
    await page.click('#openExport'); await page.selectOption('#expFormat', fmt);
    if (extra) await extra();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#startExport')]);
    const f = '/tmp/exp11_' + fmt + '_' + dl.suggestedFilename().replace(/[^\w.]/g, '_'); await dl.saveAs(f); await page.waitForTimeout(300); return { f, nome: dl.suggestedFilename() };
  }
  const png = await exportar('img-png'); const bp = fs.readFileSync(png.f);
  ok(bp.slice(0, 8).toString('hex') === '89504e470d0a1a0a', 'PNG válido', png.nome);
  ok(bp.readUInt32BE(16) === 800 && bp.readUInt32BE(20) === 600, 'PNG com o tamanho do quadro (800×600)');
  const png2 = await exportar('img-png', async () => { await page.selectOption('#expRes', '2'); });
  ok(fs.readFileSync(png2.f).readUInt32BE(16) === 1600, 'PNG a 200% = 1600 px');
  const jpg = await exportar('img-jpg', async () => { await page.fill('#expQual', '70'); await page.dispatchEvent('#expQual', 'input'); }); const bj = fs.readFileSync(jpg.f);
  ok(bj[0] === 0xff && bj[1] === 0xd8 && /\.jpg$/.test(jpg.nome), 'JPG válido', `${bj.length} bytes`);
  const webp = await exportar('img-webp'); const bw = fs.readFileSync(webp.f);
  ok(bw.slice(0, 4).toString() === 'RIFF' && bw.slice(8, 12).toString() === 'WEBP', 'WebP válido', `${bw.length} bytes`);
  // transparência: pixel do canto com fundo transparente tem alfa 0
  const trans = await exportar('img-png', async () => { await page.selectOption('#expRes', '1'); await page.check('#expTransp'); });
  const cant = await page.evaluate(async b64 => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + b64; }); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [g.getImageData(5, 5, 1, 1).data[3], g.getImageData(150, 150, 1, 1).data[3]]; }, fs.readFileSync(trans.f).toString('base64'));
  ok(cant[0] === 0 && cant[1] === 255, 'PNG transparente: fundo vazio, desenho opaco', JSON.stringify(cant));
  const cam = await exportar('camadas'); const zl = fs.readFileSync(cam.f);
  const nomes = (zl.toString('latin1').match(/\d\d_[A-Za-z0-9_-]+\.png/g) || []);
  ok(nomes.length >= 3 && nomes.some(n => /composicao/.test(n)) && nomes.some(n => /Extra/.test(n)), 'ZIP de camadas traz composição + uma imagem por camada visível', [...new Set(nomes)].join(', '));
  ok(await page.evaluate(() => document.getElementById('export-modal').classList.contains('open')) === false, 'janela de exportação fecha ao terminar');
  // modal: opções de vídeo somem para imagem e voltam para vídeo
  await page.click('#openExport'); await page.selectOption('#expFormat', 'img-png');
  ok(await page.evaluate(() => document.getElementById('expFps').closest('.kr-field').style.display === 'none'), 'imagem estática esconde FPS/intervalo');
  await page.selectOption('#expFormat', 'gif');
  ok(await page.evaluate(() => document.getElementById('expFps').closest('.kr-field').style.display !== 'none'), 'GIF volta a mostrar FPS/intervalo');
  await page.click('#closeExport');

  const erros = errs.filter(e => !/willReadFrequently/.test(e));
  ok(erros.length === 0, 'sem erros no console', erros.join(' | ').slice(0, 300));
  await page.screenshot({ path: '/tmp/v11_ui.png' });
  await browser.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
})();
