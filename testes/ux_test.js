// Experiência de uso: avisos, confirmações, anel do pincel, sliders, atalhos, painéis, layout responsivo.
const fs = require('fs'), H = require('./harness');
let falhas = 0;
const ok = (c, m, e = '') => { console.log((c ? 'OK   ' : 'FALHA ') + m + (e ? '  ' + e : '')); if (!c) falhas++; };
(async () => {
  const { browser, page, errs } = await H.abrir();
  const dialogos = []; page.on('dialog', d => { if (d.type() === 'beforeunload') return d.accept(); dialogos.push(d.type()); d.dismiss(); });
  await H.novoProjeto(page); await page.evaluate(() => go(0));

  // ---- avisos no lugar de alert() ----
  await page.evaluate(() => alert('Desenhe algo na camada antes de salvar.'));
  ok(await page.locator('.toast').count() === 1 && dialogos.length === 0, 'alert() vira aviso na tela (sem janela do navegador)');
  await page.evaluate(() => alert('Não foi possível salvar: x'));
  ok(await page.locator('.toast.erro').count() === 1, 'mensagens de falha aparecem como erro');
  await page.evaluate(() => { for (let i = 0; i < 6; i++) Aviso.info('msg ' + i); });
  ok(await page.locator('.toast').count() <= 4, 'no máximo 4 avisos empilhados');
  await page.evaluate(() => { Aviso.info('repetida'); Aviso.info('repetida'); });
  ok(await page.locator('.toast .t-msg', { hasText: 'repetida' }).count() === 1, 'aviso repetido não duplica');
  await page.locator('.toast .t-x').first().click(); await page.waitForTimeout(300);

  // ---- confirmação elegante ----
  await page.evaluate(() => { window.__r = undefined; Aviso.confirmar('Apagar tudo?', { perigo: true, ok: 'Apagar' }).then(v => window.__r = v); });
  ok(await page.evaluate(() => document.activeElement.textContent) === 'Cancelar', 'ação perigosa: foco começa em "Cancelar"');
  const playAntes = await page.evaluate(() => playing);
  await page.keyboard.press('Enter');          // Enter no botão focado (Cancelar) não pode virar "reproduzir"
  await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.__r) === false && await page.evaluate(() => playing) === playAntes, 'Enter confirma o botão focado e não aciona o play');
  await page.evaluate(() => { window.__r = undefined; Aviso.confirmar('Ok?').then(v => window.__r = v); }); await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  ok(await page.evaluate(() => window.__r) === false && await page.locator('.ux-confirm-box').count() === 0, 'Esc cancela e fecha');
  await page.evaluate(() => { window.__r = undefined; Aviso.confirmar('Ok?', { perigo: true }).then(v => window.__r = v); }); await page.locator('.ux-confirm-box .kr-btn.perigo').click();
  ok(await page.evaluate(() => window.__r) === true, 'botão de confirmar devolve true');
  // Tab não vaza pro app
  await page.evaluate(() => { Aviso.confirmar('x'); }); const t0 = await page.evaluate(() => tool); await page.keyboard.press('e'); await page.keyboard.press('Escape');
  ok(await page.evaluate(() => tool) === t0, 'atalhos de ferramenta ficam bloqueados com a confirmação aberta');
  await page.waitForTimeout(100);

  // ---- slider de opacidade da camada agora arrasta de verdade ----
  await page.click('.rail-btn[data-pane=camadas]').catch(() => {});
  const r = page.locator('#lys .ly-item').first().locator('input[type=range]'); const b = await r.boundingBox();
  await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width * .3, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
  const op = await page.evaluate(() => Math.round(LM[LM.length - 1].o * 100));
  ok(op >= 25 && op <= 35, 'slider de opacidade da camada segue o arrasto até o fim', 'valor=' + op);
  ok(await page.locator('#lys .ly-item').first().locator('input[type=range] + span').textContent() === op + '%', 'rótulo % acompanha o slider');
  await r.dblclick(); ok(await page.evaluate(() => Math.round(LM[LM.length - 1].o * 100)) === 100, 'duplo clique restaura 100%');

  // ---- sliders da barra: roda e duplo clique ----
  await page.evaluate(() => { document.getElementById('size').value = 20; document.getElementById('size').dispatchEvent(new Event('input')); });
  await page.hover('#size'); await page.mouse.wheel(0, -100); await page.waitForTimeout(60);
  ok(await page.evaluate(() => +S.size) === 21, 'roda do mouse sobre o slider ajusta 1 passo', String(await page.evaluate(() => S.size)));
  await page.dblclick('#size'); ok(await page.evaluate(() => +S.size) === 6, 'duplo clique no tamanho volta ao padrão (6)');

  // ---- atalhos ----
  await page.evaluate(() => setTool('brush'));
  await page.keyboard.press('Control+p'); await page.keyboard.press('Control+b');
  ok(await page.evaluate(() => tool) === 'brush', 'Ctrl+B / Ctrl+P não trocam de ferramenta');
  await page.keyboard.press(']'); ok(await page.evaluate(() => +S.size) === 7, ']  aumenta o tamanho');
  await page.keyboard.press('['); await page.keyboard.press('['); ok(await page.evaluate(() => +S.size) === 5, '[  diminui o tamanho');
  await page.evaluate(() => { S.color = '#112233'; document.getElementById('color').value = '#112233'; Degrade.cfg.cor2 = '#aabbcc'; });
  await page.keyboard.press('x'); ok(await page.evaluate(() => [S.color, Degrade.cfg.cor2].join()) === '#aabbcc,#112233', 'X troca cor principal e cor 2');
  await page.keyboard.press('?'); ok(await page.locator('.ux-keys-box').count() === 1 && (await page.locator('.ux-keys-box kbd').count()) > 25, 'tecla ? abre a central de atalhos');
  await page.keyboard.press('Escape'); ok(await page.locator('.ux-keys-box').count() === 0, 'Esc fecha a central de atalhos');
  await page.click('#keysBtn'); ok(await page.locator('.ux-keys-box').count() === 1, 'botão ⌨ abre a central de atalhos'); await page.keyboard.press('Escape');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.keyboard.press('Control+s')]);
  ok(/\.crivas$/.test(dl.suggestedFilename()), 'Ctrl+S baixa o projeto .crivas', dl.suggestedFilename());
  await page.waitForTimeout(300); ok(await page.locator('.toast .t-msg', { hasText: 'Arquivo gerado' }).count() >= 1, 'aviso "arquivo gerado" depois de salvar/exportar');
  await page.keyboard.press('Control+e'); ok(await page.evaluate(() => document.getElementById('export-modal').classList.contains('open')), 'Ctrl+E abre Exportar'); await page.click('#closeExport');
  await page.evaluate(() => { VW.z = 2; applyView(); }); await page.keyboard.press('0'); ok(await page.evaluate(() => VW.z) === 1, '0 volta a vista ao normal');
  const titulos = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].map(b => [b.dataset.t, b.title]));
  const sem = titulos.filter(([t, ti]) => !/\([A-Z]\)/.test(ti) && t !== 'stamp'); ok(sem.length === 0, 'todas as ferramentas mostram o atalho na dica', sem.map(x => x[0]).join());

  // ---- desfazer/refazer ----
  await page.evaluate(() => { undo.length = 0; redo.length = 0; render(); }); await page.waitForTimeout(80);
  ok(await page.evaluate(() => document.getElementById('undo').classList.contains('is-off')), 'botão Desfazer fica esmaecido sem histórico');
  await H.tracar(page, 100, 100, 300, 200); await page.waitForTimeout(80);
  ok(!await page.evaluate(() => document.getElementById('undo').classList.contains('is-off')), 'e ativo depois de desenhar');
  await page.keyboard.press('Control+z'); ok((await page.textContent('#cacheStatus')).includes('Desfeito'), 'status mostra "Desfeito · restam N"');
  await page.keyboard.press('Control+z'); ok((await page.textContent('#cacheStatus')).includes('Nada para desfazer'), '"Nada para desfazer" quando acaba');

  // ---- anel do pincel ----
  await page.evaluate(() => { setTool('brush'); document.getElementById('size').value = 30; document.getElementById('size').dispatchEvent(new Event('input')); });
  const cb = await page.locator('#cv').boundingBox(); await page.mouse.move(cb.x + 200, cb.y + 150); await page.waitForTimeout(150);
  const ring = await page.evaluate(() => { const e = document.getElementById('brushRing'); const r = e.getBoundingClientRect(); return { on: e.classList.contains('on'), w: r.width, cur: getComputedStyle(document.getElementById('cv')).cursor, esperado: S.size * document.getElementById('cv').getBoundingClientRect().width / W }; });
  ok(ring.on && Math.abs(ring.w - ring.esperado) < 1.5 && ring.cur === 'none', 'anel acompanha o mouse com o tamanho real do pincel', JSON.stringify(ring));
  await page.evaluate(() => { VW.z = 2; applyView(); }); await page.waitForTimeout(100);
  const w2 = await page.evaluate(() => document.getElementById('brushRing').getBoundingClientRect().width); ok(w2 > ring.w * 1.8, 'anel cresce com o zoom', `${ring.w.toFixed(0)} → ${w2.toFixed(0)}`);
  await page.evaluate(() => { VW.z = 1; applyView(); setTool('fill'); }); await page.mouse.move(cb.x + 210, cb.y + 160); await page.waitForTimeout(100);
  ok(!await page.evaluate(() => document.getElementById('brushRing').classList.contains('on')), 'anel some em ferramentas que não pintam');
  await page.evaluate(() => { setTool('brush'); Pinceis.definir('chata'); }); await page.mouse.move(cb.x + 220, cb.y + 170); await page.waitForTimeout(100);
  ok(/rotate\(40deg\) scaleY\(0\.28\)/.test(await page.evaluate(() => document.getElementById('brushRing').style.transform)), 'anel da ponta chata tem o formato achatado e inclinado'); await page.evaluate(() => Pinceis.definir(null));
  ok(await page.evaluate(() => document.getElementById('optDica') !== null), 'faixa de opções tem a dica contextual');
  await page.evaluate(() => setTool('lasso')); ok((await page.textContent('#optDica')).startsWith('Laço'), 'dica muda com a ferramenta (laço)'); await page.evaluate(() => setTool('brush'));

  // ---- apagar quadro-chave: sem janela, com "Desfazer" no aviso ----
  await page.evaluate(() => { go(0); lc().fillRect(10, 10, 50, 50); dirty(); });
  await page.evaluate(() => apagarQuadro());
  ok(await page.locator('.toast button', { hasText: 'Desfazer' }).count() >= 1, 'apagar quadro-chave oferece "Desfazer" no aviso');
  ok(dialogos.length === 0, 'nenhuma janela nativa (alert/confirm) foi aberta em todo o teste');

  // ---- painéis lembrados ----
  await page.click('#toggleTlBtn'); await page.waitForTimeout(100);
  await page.reload(); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.getElementById('kr-tl-body').classList.contains('collapsed')), 'linha do tempo recolhida continua recolhida depois de recarregar');
  await page.evaluate(() => localStorage.removeItem('crivas_ui'));

  // ---- layout: sem sobreposição e sem ferramenta escondida (acima de 820px) ----
  await H.novoProjeto(page);
  for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const q = id => document.getElementById(id), vis = e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none';
      const rows = ['row-config', 'row-tools', 'row-options'].map(id => q(id)), esc = rows.map(r => r.scrollWidth - r.clientWidth);
      const ex = q('openExport').getBoundingClientRect();
      const sobre = [...q('row-config').children].filter(c => c !== q('openExport') && vis(c)).filter(c => { const r = c.getBoundingClientRect(); return r.right > ex.left + 1 && r.left < ex.right - 1 && r.bottom > ex.top + 1 && r.top < ex.bottom - 1; }).length;
      const cv = q('cv').getBoundingClientRect(), st = q('stage').getBoundingClientRect();
      const btns = [...document.querySelectorAll('#row-tools button, #row-config button')].filter(vis);
      const fora = btns.filter(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length;
      return { esc, sobre, fora, cvOk: cv.width > 250 && cv.height > 180 && cv.left >= st.left - 1 && cv.right <= st.right + 1, tb: Math.round(q('top-toolbars').getBoundingClientRect().height) };
    });
    ok(m.esc.every(x => x <= 1) && m.sobre === 0 && m.fora === 0 && m.cvOk, `${w}×${h}: barras sem rolagem lateral, sem sobreposição e quadro visível`, JSON.stringify(m));
  }
  await page.setViewportSize({ width: 1300, height: 800 }); await page.waitForTimeout(250);
  const lb = await page.evaluate(() => getComputedStyle(document.querySelector('#row-config .lbl, #row-tools .lbl')).display); ok(lb === 'none', 'abaixo de 1500px os botões viram só ícone (com dica)');
  const tip = await page.evaluate(() => [...document.querySelectorAll('.tb-row .lbl')].filter(l => !l.parentElement.title).length); ok(tip === 0, 'todo botão sem texto visível tem dica (title)');
  await page.setViewportSize({ width: 1700, height: 900 }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.tb-row .lbl')).display) !== 'none', 'em telas largas o texto dos botões volta');

  const erros = errs.filter(e => !/willReadFrequently/.test(e)); ok(erros.length === 0, 'sem erros no console', erros.join(' | ').slice(0, 300));
  await page.screenshot({ path: '/tmp/ux_final.png' });
  await browser.close(); console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
})();
