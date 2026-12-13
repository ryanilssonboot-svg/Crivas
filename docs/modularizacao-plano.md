# 1.3 — Modularização do app.js: plano (NÃO executada nesta entrega)

## Por que não foi feita agora
A tarefa pede etapas pequenas com **todos os testes rodando após cada uma** e comportamento idêntico. Módulos ES (`type="module"`) não rodam no jsdom e não havia navegador neste ambiente (o download do Chromium do Playwright é bloqueado). Sem poder rodar a interface depois de cada etapa, uma reescrita desse tamanho seria às cegas — o oposto do que a 1.3 exige. Ela deve ser feita onde `npx playwright test` roda (o CI da 1.2 já faz isso).

## Medições do código atual (1.1.11)
- `app.js`: 1611 linhas, 68 funções de topo, 36 `let/var` de topo, e todos os outros arquivos leem/escrevem essas globais sem declarar.
- Uso por arquivos externos (ocorrências): `F` (11 arquivos), `cur` (11), `li` (9), `tool` (9), `W`/`H` (14/15 — hoje `let` em `app.js`), `S` (12), `LM` (11), `RG` (3), `undo/redo` (5), `playing` (11), `VW` (4).
- Os testes jsdom/Playwright acessam globais direto (`page.evaluate(() => F…)`), então precisarão de uma ponte (`window.__crivas = estado`) durante a transição.

## Ordem sugerida (cada passo: `npm test` verde antes do próximo)
0. Rede de segurança: rodar `npm test` no CI e fixar a linha de base.
1. `estado.js` (módulo): `export const estado = { W, H, F, cur, li, tool, S, LM, RG, undo, redo, playing, VW }`; em `app.js` trocar as globais por *getters/setters* que apontam para `estado` (shim temporário) — comportamento idêntico, scripts clássicos continuam funcionando.
2. Converter para módulos as folhas sem dependência de estado: `zip`, `gif`, `video`, `tela`, `seguranca`, `memoria` (já são classes).
3. `persistencia.js` (`projeto.js`, `memoria.js`) e `exportacao.js` (`exportar.js`, `video.js`, `gif.js`).
4. `desenho.js` (draw/render/cebola/camadas), `ferramentas.js` (pinceis, degradê, seleção, texto, simetria), `linha-do-tempo.js` (quadros, animação, hierarquia).
5. Trocar `<script>` por um único `<script type="module" src="js/principal.js">`; CSP segue válida (`script-src 'self'`). Remover o shim e as globais; atualizar os testes que usam globais.
Riscos: dependência da ordem dos `<script>` e de `defer`; `eval`/`new Function` (nenhum no app, a CSP proíbe); `onclick=` atribuído a elementos (ok em módulos); testes que leem `W`/`H` direto.
