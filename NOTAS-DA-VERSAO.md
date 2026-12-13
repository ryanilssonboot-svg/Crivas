# Crivas 1.3.1 — correções no editor de vídeo e nova tela inicial

- Tela inicial: **Imagens recentes** no estilo do Krita (miniaturas em quadros, nome como link, "Limpar" com confirmação — apaga os projetos guardados neste navegador; Renomear/Duplicar/Excluir aparecem ao passar o mouse).
- **Começar de um modelo** agora é uma lista de links na coluna da esquerda, abaixo de "Continuar último projeto".
- Modo desenho: as barras de ferramentas do topo (Ferramenta/Quadro, ferramentas e zoom, Ponta e Meus pincéis) ficam **ocultas por padrão**; o botão "☰ Ferramentas" na faixa de cima abre e fecha (a escolha fica salva).
- Modo desenho: a faixa de cima agora tem também Importar, Guias, Duplicar, Espelhar (H e V), Desfazer, Refazer, Limpar quadro, Painel, Foco e Tela Cheia (movidos das barras ocultas; os botões são os mesmos).
- Modo desenho: o grupo **Quadro** (Inverter H/V, Reset, Tela) agora fica sempre visível na faixa de cima; o grupo **Ferramenta** (tamanho, opacidade, cor, estabilizador, pincel, pressão) ficou ao lado de Simetria, dentro das barras que abrem/fecham com "☰ Ferramentas".
- Removido o botão azul "Mais opções…" (os três espaços já aparecem na lista).
- O aviso "Seu vídeo aparecerá aqui" some quando há clipes na timeline.
- Marcador de tempo arrastável (régua e ponta vermelha); posição corrigida com a timeline rolada.
- O seletor de cores do texto (e outros diálogos) agora abre na frente do editor de vídeo.
- Texto igual ao modo desenho: clique seleciona, arrastar move (com guias de encaixe), alças nos cantos mudam o tamanho, nas laterais a largura e a bolinha gira. Barra flutuante com fonte, tamanho, cor, B/I/U/S, MAIÚSCULAS, alinhamento, duplicar e apagar. Duplo clique no texto (prévia ou timeline) edita.

---

# Crivas 1.3.1 — Etapa 2 do novo front-end: tela de desenho estilo Canva

- **Barra superior em degradê** (cores "Barra superior" do tema) com botões translucentes e **Exportar** em destaque.
- **Painel "Pincéis"** na coluna lateral: lista de pincéis (mostra "Pro ●" quando há ajustes do Pincel Pro), 12 cores rápidas + "Outra cor…" e controle de tamanho ligado ao existente.
- **Barra flutuante** sobre a área de trabalho: pincel, borracha, balde, formas e texto, com a ferramenta ativa destacada.
- Coluna lateral com destaque na cor do tema; área de trabalho usa a cor "Área de trabalho" do tema; controles deslizantes na cor de destaque.
- Verificado em Chromium real: abrir o painel, trocar de pincel/cor/tamanho, usar a barra flutuante e desenhar; claro e escuro.
- Falta (etapa 3): editor de vídeo estilo CapCut + Pivot Animator.

---

# Crivas 1.3.0 — Etapa 1 do novo front-end: temas, configurações e tela inicial

## Novo
- **⚙ Configurações** (botão na tela inicial, no estúdio e no editor de vídeo; Ctrl+, ou Ctrl+K): temas **Claro**, **Escuro** e **Personalizado**.
- **Personalizado**: cor de 15 elementos (fundo, painéis, texto, bordas, destaque, barra superior, área de trabalho…), **cor das superfícies** que tinge a interface inteira, **contraste**, **CSS próprio**, aviso de contraste ruim, cantos arredondados e reduzir animações. Exportar/importar preferências (JSON) e restaurar padrão. Fica salvo no navegador e é aplicado antes da tela aparecer (sem piscar).
- O tema vale para **todo o app**: ~300 cores fixas do CSS viraram variáveis (`var(--n-xxxxxx)`); no escuro valem o valor original, no claro são derivadas automaticamente.
- **Nova tela inicial** (estilo Krita): coluna "Iniciar" (Novo desenho, Nova animação, Novo vídeo, Mais opções, Abrir), "Projetos neste navegador" com modelos no centro e "Novidades/Recursos" à direita.
- Cor de destaque padrão agora violeta (#6a4dff), como no mockup.

## Para quem edita o CSS
- Use `var(--bg|--pn|--tx|--mt|--bd|--bd2|--ac|--ac2|--on)` ou `var(--n-xxxxxx,#xxxxxx)` (o hex precisa estar em `js/tema-paleta.js`; o teste `tema_test` confere). Rode `npm run build:sw` depois de editar.

## Ainda por fazer (próximas etapas)
- Etapa 2: tela de desenho estilo Canva (coluna de ícones com nome à esquerda, barra superior em degradê, painel de pincéis/cores, camadas à direita).
- Etapa 3: editor de vídeo estilo CapCut + Pivot Animator (boneco articulado, tira de quadros com cebola, inspetor com abas).

## Testes
- Novo `testes/tema_test.js` (25 checagens). Verificado em Chromium real: botões de Configurações nas 3 telas, troca de tema, e auditoria de contraste de texto (escuro: 0 problemas; claro: 4 corrigidos).

---

# Crivas 1.2.1 — Editor de vídeo: duplo clique mais tolerante

- Duplo clique/toque num clipe de texto da timeline para editar: agora aceita até 0,5 s entre os cliques e um pequeno tremor (6 px no mouse, 10 px no toque) sem virar arrasto. Antes: 0,4 s e 4 px.
- Verificado em Chromium real: o aviso "Seu vídeo aparecerá aqui" some ao entrar vídeo e volta ao esvaziar; clicar no texto da prévia abre o editor; arrastar o marcador (triângulo, régua e área vazia das faixas) acompanha o mouse.

---

# Correções no Crivas Video Editor (sobre a 1.2.0)

- O aviso "Seu vídeo aparecerá aqui" some quando há clipes na timeline.
- Texto editável com um clique na pré-visualização ou duplo clique no clipe de texto (Enter confirma, Shift+Enter quebra linha, Esc cancela).
- Marcador de tempo arrastável pela régua ou pela ponta vermelha; corrigida a posição quando a timeline está rolada.
- A prévia do vídeo agora atualiza em avanços pequenos, e a entrelinha do texto acompanha a escala.

---

# Crivas 1.2.0 — Primeira versão do Crivas Video Editor

## Novo
- **Modo Vídeo** substitui o antigo modo Design na página inicial. Projetos antigos marcados como `design` continuam abrindo no espaço Desenho para preservar o acesso ao conteúdo existente.
- **Editor audiovisual independente** (`js/video-editor.js` / `css/video-editor.css`): biblioteca de mídia, importação de vídeo/áudio/imagem, timeline multifaixa, clipes arrastáveis, ajuste de início e duração pelas bordas, divisão, duplicação, texto, propriedades de transformação e volume.
- **Pré-visualização em tempo real** com composição de vídeos, imagens e textos; reprodução sincronizada de áudio e vídeo.
- **Projetos de vídeo próprios** (`.crivas-video`), com mídias empacotadas no arquivo e autosave separado no IndexedDB. Os projetos de desenho/animação e o formato `.crivas` não foram substituídos.
- **Exportação WebM** via `MediaRecorder`, usando captura do canvas e trilhas de áudio quando o navegador oferece suporte. A exportação MP4 ainda não foi implementada; codecs e desempenho dependem do navegador e do dispositivo.
- Atalhos: Espaço reproduz/pausa, Delete remove o clipe selecionado, setas navegam em décimos de segundo e Ctrl/Cmd+S salva o projeto. Também é possível importar arquivos arrastando-os para o editor.

## Limites desta primeira etapa
- Não inclui ainda transições, efeitos, filtros, legendas automáticas, keyframes, waveform ou codificação MP4.
- A exportação acontece em tempo real e pode levar aproximadamente a duração do vídeo; projetos longos/4K exigem memória e processamento suficientes.
- Formatos de entrada variam conforme os codecs que o navegador consegue decodificar. WebM é o formato de exportação inicial.

## Compatibilidade e testes
- O editor de vídeo tem modelo de dados e autosave independentes do sistema quadro a quadro.
- Os arquivos `video-editor.js` e `video-editor.css` foram adicionados ao cache do PWA.
- Verificações executadas: `npm run check`, `npm run build:sw`, `node scripts/gerar-sw.js --checar` e `npm run test:logica`. Todos passaram após regenerar o service worker.
- Os testes jsdom/Playwright e a reprodução/exportação em navegador não foram executados neste ambiente.

---

# Crivas 1.1.16 — Fase 4: PWA, comandos, exportação de produção e biblioteca

## Novo
- **Uso offline / instalável (PWA)**: `manifest.webmanifest`, ícones, `sw.js` com cache de todo o app e aviso discreto "Há uma versão nova — Atualizar / Depois" (a versão nova só entra quando você escolhe). Funciona em https ou localhost. **Depois de editar qualquer arquivo do app, rode `npm run build:sw`** (o teste `fase4_test` avisa se o `sw.js` ficou desatualizado). Cabeçalhos de `sw.js` e do manifesto adicionados em `deploy/`.
- **Paleta de comandos (Ctrl+K)**: busca ferramentas e ações sem se importar com acentos/maiúsculas.
- **Atalhos personalizáveis** (Ctrl+K → "Atalhos de teclado"): alterar, limpar ou voltar ao padrão, com aviso de conflito; exportar/importar JSON. Trocar a tecla de um comando desliga a antiga. A janela de ajuda (`?`/F1) continua mostrando a lista antiga.
- **📦 Exportar para produção**: spritesheet PNG + JSON ("grade uniforme" ou "quadros com posições", estilo Phaser/TexturePacker), **lote** (várias escalas e tipos, modelo de nome, tudo num .zip) e **Lottie** das camadas vetoriais (quadro a quadro; sem pixels, mistura, corte, movimento de camada nem câmera). O SVG do quadro entra no lote.
- **Biblioteca de projetos (📁)**: salva projetos completos no navegador com miniatura; na tela inicial: buscar, abrir, renomear, duplicar e excluir (com confirmação). Faça também o backup em arquivo `.crivas`: limpar os dados do site apaga a biblioteca.
- **Modelos**: Storyboard, Ciclo de caminhada, Animação para redes sociais e Folha de personagem; e "Salvar projeto atual como modelo" (tamanho, fps, camadas e guias).

## Compatibilidade
- Nenhum campo novo no `.crivas`. Biblioteca e modelos ficam no navegador (IndexedDB `crivas_biblioteca` e localStorage).

## Testes
- Novo `testes/fase4_test.js` (Node puro, 54 checagens), incluindo manifesto, ícones, cobertura do cache offline e `sw.js` em dia. A importação de atalhos agora rejeita teclas com símbolos perigosos.
- **Não executado aqui**: instalação/offline no navegador, paleta, atalhos, biblioteca e exportações (precisam de navegador).

---

# Crivas 1.1.15 — Pincel Pro: ajustes só no pincel atual

- Os ajustes do **⚙ Pincel Pro** (curva de pressão, afinar pela velocidade, variação de ângulo, ponta por imagem) valem para o pincel que está em uso. **Trocar de pincel** (preset, "Meus pincéis" ou abrir projeto) devolve curva e velocidade ao padrão; o ângulo e a ponta seguem o pincel escolhido.
- Novo botão **↺ Restaurar padrão** no Pincel Pro (volta tudo, inclusive da ponta por imagem para a redonda).
- O botão **⚙ Pincel Pro** mostra um **●** laranja enquanto houver ajuste ativo, para não esquecer.
- A curva e a velocidade não são mais lembradas entre sessões (antes ficavam no navegador).

---

# Crivas 1.1.14 — Fase 3: movimento, câmera, áudio e loop (formato de projeto continua 6)

## Novo
- **Movimento** (`trilhas.js`, botão **🎞**): quadros-chave de transformação por camada (X, Y, escala, rotação, opacidade) com curvas de easing (linear, entrada, saída, suave e Bézier personalizada). A curva vale do quadro-chave até o próximo; o pivô é o centro do quadro. Vale na tela, na reprodução e em todas as exportações (e funciona com camadas de corte, texto e vetores).
- **Câmera animável** (mesmo painel, alvo "Câmera"): posição, zoom e rotação por quadro-chave; define o enquadramento da reprodução e da exportação. Com o painel aberto, o quadro laranja tracejado mostra o que a câmera enxerga.
- **Loop de intervalo**: "Repetir só o intervalo de X a Y" faz a reprodução circular nesse trecho.
- **Áudio** (`audio-proj.js`, botão **🔊**): importar MP3/WAV/OGG (até 30 MB), forma de onda na linha do tempo, toca junto com a reprodução (ressincroniza se atrasar), som ao arrastar o quadro, deslocamento, volume, silenciar. Fica salvo no `.crivas` e no autosave. **Exportar WAV** do trecho do projeto.
- **Medidor de reprodução**: durante o play, mostra fps real e quantas vezes um quadro atrasou.
- Já existia: tempo de exposição variável (segurar o desenho = não criar quadro-chave).

## Compatibilidade
- Campos opcionais novos: `xf` (movimento/câmera/loop) e `audio`. Projetos antigos abrem sem eles; o áudio é guardado como `img/aud_….png` (nome aproveitado do empacotamento de imagens).

## Não feito / limites
- **Símbolos reutilizáveis**: não implementados.
- **Áudio dentro do MP4/WebM**: não implementado (exporte o WAV e una num editor de vídeo).
- **Otimização de reprodução**: só o medidor foi adicionado; nenhum ganho de desempenho foi medido ou prometido.
- A trilha de uma camada acompanha o índice da camada: ao apagar uma camada, as seguintes são reajustadas; reordenar camadas não move a trilha.

## Testes
- Novo `testes/fase3_test.js` (Node puro, 44 checagens): easing, interpolação, loop, validação, picos, recorte, WAV e empacotamento.
- **Não executado aqui**: a interface no navegador (painel, áudio tocando, câmera, forma de onda) e os testes jsdom/Playwright.

---

# Crivas 1.1.13 — Fase 2 completa: seleção, pincéis, guias e vetores (formato de projeto continua 6)

## Novo e melhorado
- **2.2 Seleção** (`selecao-pro.js`): Shift soma e Alt/Ctrl subtrai no Laço e na Varinha (a seleção acumulada aparece em roxo); botões Inverter, Expandir, Contrair, Suavizar (raio em px), Levantar (Enter) e Limpar (Esc); Espelhar H/V do objeto flutuante. Já existiam: laço, varinha, mover/girar/escalar, Perspectiva e Deformar.
- **2.3 Pincéis** (`pinceis-pro.js`, botão **⚙ Pincel Pro**): curva de pressão editável (2 pontos de Bézier), afinar traço pela velocidade, variação aleatória de ângulo (também salva em "Meus pincéis") e ponta por imagem (áreas escuras viram tinta).
- **2.4 Guias** (`guias.js`, botão **📐**): réguas nas bordas, guias criadas arrastando da régua (Shift+Alt+arrastar move; soltar fora apaga), grade, encaixe do ponteiro, ponto de fuga de 1 ponto que prende a ferramenta Linha, **Ctrl+;** mostra/oculta. Nada é exportado. Guardado em `settings.guias`. As referências (opacidade, travar, posição, fora da exportação) já existiam.
- **2.5 Camadas vetoriais** (`vetor.js`, botões **✒ Caneta** e **⬚ Editar**): caminhos Bézier por quadro-chave, espessura/cor/preenchimento editáveis, converter em pixels, exportar SVG do quadro, Ctrl+Z próprio. Funcionam com opacidade, mistura, corte e exportação como qualquer camada.

## Compatibilidade
- Campos opcionais novos: `meta[].vec`, `frames[].vx`, `settings.guias`. Projetos antigos abrem sem eles; versões anteriores ignoram os campos (as camadas vetoriais apareceriam vazias).
- Redimensionar a tela desloca os pontos dos vetores; as guias não são deslocadas.

## Limites conhecidos
- Escala livre não proporcional não foi feita (use Perspectiva/Deformar). Pressão e velocidade só valem com caneta/mouse reais.
- Vetores: sem editar adicionando/removendo pontos de um caminho já criado, e duplicar quadro não copia vetores. O desfazer vetorial é separado do desfazer de pixels.
- Suavizar seleção exige `ctx.filter` (não existe no Safari).

## Testes
- Novo `testes/fase2_test.js` (Node puro): encaixe, ponto de fuga, régua, curva de pressão, geometria/SVG/validação de vetores e sanitização do projeto. Logica: tudo ok.
- **Não executado aqui**: toda a interação no navegador (arrastar, desenhar, modais) e os testes jsdom/Playwright. Teste antes de confiar.

---

# Crivas 1.1.12 — Camadas profissionais (Fase 2.1) (formato de projeto continua 6)

## Novo e melhorado
- **Máscara de corte** (botão **⤵** na camada, da camada 2 em diante): a camada só aparece onde a camada de baixo tem pixels. Várias camadas de corte seguidas usam a mesma base; se a base for ocultada, as recortadas também somem. Vale na tela e em todas as exportações (PNG, GIF, MP4, WebM).
- **Bloqueio de transparência** (botão **α**): pincel, lápis, formas, balde e degradê só mudam a cor dos pixels que já existem; o alfa da camada é preservado. A borracha avisa que não apaga nessas camadas.
- **Modo de mistura "Cor"** somado a Normal, Multiplicar, Tela, Sobrepor, Escurecer e Clarear.
- Já existiam e foram mantidos: modos de mistura e pastas (grupos) com recolher/expandir.

## Compatibilidade
- Campos novos opcionais `clip` e `la` em cada item de `meta`. Projetos antigos abrem com tudo desligado; arquivos novos abertos em versões anteriores ignoram os campos (as camadas aparecem sem corte).

## Testes
- Novo: `testes/camadas_corte_test.js` (21 checagens, Node puro): escolha da base, campos, restauração de alfa e sanitização.
- **Não executado aqui**: a composição real em canvas (corte e bloqueio vistos na tela e no arquivo exportado) e os testes jsdom/Playwright, por falta de dependências neste ambiente. Teste no navegador antes de confiar.

---

# Crivas 1.1.11 — Tamanho de tela configurável e testes automatizados (formato de projeto continua 6)

## Novo e melhorado
- **Tamanho de tela por projeto**: o seletor de "Novo projeto" ganhou predefinições (Clássico 800×600, HD 1280×720, Full HD 1920×1080, 4K 3840×2160, quadrado 1080×1080 e vertical 1080×1920) e a opção **Personalizado** (64 a 4096 px por lado). O aviso de uso de memória aparece ao escolher e uma confirmação extra pede cuidado em tamanhos muito pesados.
- **Redimensionar a tela de um projeto aberto**: botão **▭ Tela** (barra superior). Corta ou expande com âncora em 9 posições; a área nova fica transparente (branca no Plano de fundo e nas máscaras). Textos, bonecos, referências e o centro da simetria acompanham o desenho. O histórico de desfazer é limpo — salve uma cópia .crivas antes se quiser poder voltar.
- **Memória proporcional ao tamanho**: o teto de células em memória, a janela de pré-carga e os passos de desfazer encolhem em telas grandes (4K: ≈14 células, janela 3, 9 desfazer). Em 800×600 os valores são exatamente os de antes (120 / 8 / 35; 48 / 4 / 20 em telas de toque).
- **Exportação em telas grandes**: o MP4 escolhe o nível H.264 pelo tamanho (4K precisa do nível 5.1; a lista antiga parava no 5.0 e não conseguia codificar 4K) e o WebM, o nível do VP9. Resoluções acima de 8192 px por lado ou ≈37,7 MP são recusadas com aviso; GIF muito grande avisa.
- **Vista**: o zoom máximo acompanha telas grandes (até 8 px de tela por px do desenho); o ajuste à janela não distorce proporções extremas (ex.: 64×4096); o boneco novo acompanha a altura da tela.
- **Novo projeto não herda mais** máscaras de camada, grupos e imagens de referência do projeto anterior (tinham o tamanho antigo).

## Compatibilidade
- `.crivas` continua na **versão 6**. `w` e `h` já existiam no `projeto.json` (sempre 800×600); agora são lidos. Ausentes ou inválidos → 800×600; fora de 64–4096 → ajustados em `Projeto.migrar`. Projetos antigos abrem sem alteração (testado com um arquivo real gerado pela 1.1.10).

## Testes
- Novos (Node, sem navegador): `tela_logica_test`, `tela_limites_test`, `tela_migrar_test`; com o app real em jsdom + canvas de verdade: `tela_projeto_antigo_test`, `tela_4k_test`, `tela_redimensionar_test`, `tela_ui_test`.
- Playwright (Chromium, Firefox, WebKit): `testes/e2e/fluxos.spec.js` e `tela.spec.js`; `npm test` roda tudo; CI em `.github/workflows/testes.yml` com capturas de tela, vídeo e trace dos testes que falham.
- Fora do escopo desta versão: modularização do `app.js` (ver `docs/modularizacao-plano.md`).

## Verificações desta atualização
- `node --check` passou nos 61 arquivos JS.
- Todos os testes novos em Node e jsdom passam.
- **Não executado aqui**: os testes Playwright (nenhum navegador pôde ser instalado neste ambiente) e os scripts de navegador antigos; a codificação real de MP4/H.264 em 4K (só o fluxo, com um codificador simulado); desempenho e memória reais em 4K; toque/ponteiro.

---

# Crivas 1.1.5 — Biblioteca de pincéis e edição de texto

## Novo e melhorado
- **Meus pincéis**: salvar a configuração atual com nome, aplicar, duplicar, renomear, excluir e reorganizar pincéis personalizados. A biblioteca fica salva neste navegador e não altera o formato de projeto v6.
- **Edição de texto**: removida a moldura de seleção duplicada enquanto o campo de texto está em edição; o cursor e a caixa de digitação ficam limpos, sem sobreposição de contornos roxos.

---

# Crivas 1.1.4 — Espaço de trabalho personalizável (formato de projeto continua 6)

## Novo e melhorado
- **Abas reorganizáveis**: arraste Elementos, Texto, Animação e Camadas no trilho lateral para escolher a ordem. A ordem é salva automaticamente.
- **Acessibilidade de organização**: com uma aba focada, use `Alt + ↑` / `Alt + ↓` para movê-la sem arrastar.
- **Painéis redimensionáveis**: ajuste a largura do painel lateral e a altura da linha do tempo; tamanhos válidos são preservados entre sessões.
- **Limites confortáveis**: o painel lateral mantém largura mínima de 220 px e a linha do tempo altura mínima de 76 px; arrastar o divisor até o início continua recolhendo o painel.
- **Restaurar espaço de trabalho**: novo botão no trilho restaura ordem, dimensões, aba inicial e visibilidade dos painéis sem alterar documentos ou preferências de desenho.
- **Compatibilidade**: nenhuma alteração no formato `.crivas`; versão de projeto permanece 6.

## Verificações desta atualização
- `node --check` passou em todos os arquivos JavaScript do projeto e testes.
- ZIP validado com `unzip -t`.
- Teste interativo completo de navegador ainda pendente: o Playwright configurado no projeto não está instalado neste ambiente.

---
# Crivas 1.1.2 — Bonecos, olhos e animação (formato de projeto continua 6)

## Novo e corrigido
- **Aba Olhos** no painel de Animação, com 10 estilos vetoriais: Clássicos, Anime, Fofos, Sonolentos, Bravos, Felizes, Surpresos, Fechados, Robóticos e Elegantes. A cor é configurável e os olhos acompanham a rotação da cabeça.
- **Cabelo como elemento independente**: selecionar um cabelo na biblioteca agora carimba somente o cabelo; não cria nem seleciona um boneco automaticamente. A seção Cabelos do painel de animação continua aplicando o estilo ao boneco ativo.
- **Animações acumulativas**: uma nova ação é inserida depois da última pose da camada, preservando os quadros anteriores em vez de sobrescrevê-los.
- **Movimento suavizado**: são gerados quadros intermediários por interpolação Catmull–Rom entre as poses originais, preservando os presets e seus movimentos.
- **Compatibilidade**: projetos antigos recebem olhos clássicos como padrão; novos estilos de olhos são salvos no projeto. O formato permanece na versão 6.

## Verificações desta atualização
- `node --check` passou nos 39 arquivos JavaScript do projeto e testes.
- Teste isolado `testes/rig_anim_core_test.js` confirmou que Andar, Correr, Pular, Acenar e Chutar são acrescentados em sequência, sem sobrescrita, e que os 10 estilos de olhos são renderizados.
- A execução completa de testes de navegador ainda precisa ser feita no ambiente Playwright configurado pelo projeto.

---
# Crivas 1.1.1 — Experiência de uso (formato de projeto continua 6)

Módulos novos: `js/ux.js`, `css/ux.css`. Testes: `testes/ux_test.js` (47 checagens).

## Correções de bugs herdados
- **Slider de opacidade da camada** não arrastava (a lista era reconstruída a cada movimento): agora acompanha o arrasto.
- **Atalhos mortos depois de mexer num slider/checkbox**: o app tratava todo `<input>` como campo de texto. Agora só campos de texto bloqueiam atalhos; setas num slider ajustam o slider.
- **Ctrl+letra trocava de ferramenta** (Ctrl+S virava Conta-gotas, Ctrl+B virava Balde…). Agora só a letra sozinha troca.
- Painéis/barras não escondem mais ferramentas: barras quebram linha (>820 px) em vez de rolar para o lado e o botão Exportar não sobrepõe controles.

## Novo
- **Avisos discretos** no lugar de `alert()` (nunca bloqueiam o desenho); "Arquivo gerado" ao salvar/exportar; falha no autosalvamento orienta a salvar um .crivas.
- **Confirmação própria** (Esc cancela, foco no lado seguro) para abrir/criar projeto com alterações não salvas e apagar camada. Apagar quadro-chave/limpar camada não pedem confirmação: mostram aviso com botão **Desfazer**.
- **Anel do pincel/lápis/borracha** com tamanho real (acompanha o zoom) e o formato da ponta chata; cursor adequado por ferramenta.
- **Sliders**: duplo clique volta ao padrão; roda do mouse ajusta nas barras superiores (Shift = ×5).
- **Atalhos**: Ctrl+S salvar, Ctrl+E exportar, `[` `]` tamanho, `X` troca cores, `0` vista normal, `?`/F1 central de atalhos (botão ⌨). Todas as ferramentas mostram o atalho na dica.
- **Desfazer/refazer**: botões esmaecem sem histórico; status mostra "Desfeito · restam N".
- **Painéis** lembram recolhido/aba aberta. **Dica contextual** de cada ferramenta na faixa de opções. Estado vazio em "Usados recentemente".
- **Polimento visual**: hover/pressionado/selecionado consistentes, foco visível para teclado, entradas suaves em janelas, rolagem discreta, `prefers-reduced-motion` respeitado. Abaixo de 1500 px os botões viram só ícone (com dica).

---
# Crivas 1.1 — Fundação (formato de projeto continua 6)

## Novo na 1.1
- **Pincéis por carimbo** (`js/pinceis.js`): pontas Redonda, Macia (aerógrafo), Chata (caligráfica) e Giz/Carvão, com Dureza, Espaço, Fluxo e Grão. Funcionam com borracha, simetria, estabilizador e pressão da caneta. O pincel **Clássico** continua o padrão e não mudou. Presets novos no seletor "Pincel": Aerógrafo, Pincel redondo, Caligrafia, Giz, Carvão.
- **Degradê** (`js/degrade.js`, tecla G): linear e radial, Cor→Cor 2 ou Cor→Transparente, "Preservar transparência", pré-visualização ao arrastar, respeita camada oculta/bloqueada e o Desfazer.
- **Exportação estática** (`js/exportar.js`): PNG, JPG (qualidade), WebP (qualidade) do quadro atual, resolução 25–300 %, fundo transparente (PNG/WebP), e ZIP de **camadas separadas** + composição.
- **Faixa "Opções da ferramenta"** (altura fixa, abaixo das ferramentas): o quadro não pula ao trocar de ferramenta.
- **Estabilidade**: limite de Desfazer 35 (desktop) / 20 (telas de toque) — cada passo é uma tela inteira na memória; degradê/pincel só marcam a célula tocada para o autosave incremental.

## Compatibilidade
- `version` do projeto segue **6**. Pincel/degradê vão em `settings.pincel` / `settings.degrade` (opcionais): projetos antigos abrem com o pincel clássico; projetos novos abrem no Crivas anterior (campos ignorados). Coberto por `testes/compat_11_test.js`.

---
# Crivas — notas desta versão (formato de projeto 6)

## Novo
- **Memória**: só quadros-chave têm tela (canvas); fora da janela de edição o desenho vira PNG comprimido (`js/memoria.js`). 800 desenhos ocupam ~18 telas na memória.
- **Arquivo `.crivas` = .zip** (`projeto.json` + `img/<id>.png`, desenhos iguais viram um só). ~11× menor que o `.json` antigo. Campo `version` no JSON; projetos antigos (v5, base64) abrem normalmente (`Projeto.migrar` em `js/projeto.js`).
- **Autosave incremental** (IndexedDB v2, loja `celulas`): só o que mudou é regravado.
- **Exportação quadro a quadro** (`js/exportar.js`): MP4 (H.264) e WebM com tempo exato (WebCodecs + muxers próprios em `js/video.js`), GIF (`js/gif.js`), sequência de PNGs em .zip, fundo transparente (GIF/PNG), resolução 25–300 %, trecho do quadro X ao Y. Sem WebCodecs, cai no plano B em tempo real e avisa.
- **Desenho simétrico** (`js/simetria.js`, tecla Y): vertical, horizontal, 4 lados e radial (2–24, com espelho). Eixo arrastável.
- **Seleção** (`js/selecao.js`): laço (Q), varinha mágica (W, tolerância/contíguo), transformação livre: Perspectiva (4 cantos) e Deformar (malha 3×3).

## Para mudar o formato no futuro
Aumente `Projeto.VERSAO` e acrescente `Projeto.MIGRACOES[versaoAntiga]` convertendo o registro.

## Testes
`testes/` tem os roteiros automáticos (Playwright) usados no desenvolvimento. Rode com `node testes/<arquivo>.js` (ajuste o caminho do Playwright em `harness.js`).

## Limites conhecidos
- Áudio: o projeto ainda não tem som, então não há o que exportar.
- GIF tem transparência de 1 bit (bordas suaves viram serrilhadas) e toca a no máximo 50 FPS.
- Os 35 passos de desfazer mantêm até 35 telas na memória (limite fixo).


# Crivas 1.1.6 — Navegação da tela

- Zoom contínuo e mais suave com roda do mouse e trackpad, sempre ancorado no ponteiro.
- Controles visíveis para aproximar, afastar e enquadrar novamente a tela.
- Atalhos `+` / `-` para zoom e `0` para voltar ao enquadramento padrão.
- Limites de zoom ampliados para 10%–800%, preservando o gesto de pinça em telas touch.
- Mantidos os modos de panorâmica por Espaço, ferramenta Mão e botão do meio do mouse.
- Formato de projeto `.crivas` permanece na versão 6.

---
# Crivas 1.1.7 — Camadas avançadas (formato de projeto continua 6)

- **Grupos de camadas**: crie um grupo para a camada ativa, atribua outras camadas ao grupo pelo seletor, recolha/expanda o grupo e solte uma camada para fora dele. A organização é lógica: a ordem de composição e a linha do tempo continuam preservadas.
- **Máscaras alfa não destrutivas**: adicione uma máscara à camada e edite-a com pincel/lápis. Preto oculta, branco revela e tons de cinza produzem transparência parcial. Shift+clique no botão da máscara remove a máscara sem alterar o desenho original.
- **Compatibilidade**: grupos e máscaras são dados adicionais opcionais no projeto v6. Arquivos anteriores abrem sem alterações; desenhos-base permanecem separados das máscaras.
- **Escopo da máscara**: a máscara é compartilhada por todos os quadros da camada; ainda não há máscaras animadas por quadro nem controles de opacidade/transformação do grupo.

## Verificações desta atualização
- `node --check` passou em todos os arquivos JavaScript.
- ZIP validado com `zipfile.testzip()`.
- Teste interativo em navegador não executado neste ambiente (Playwright indisponível); validar desenho, máscara, desfazer/refazer e salvar/reabrir no navegador antes de considerar a etapa aprovada.

# Crivas 1.1.9 — Acabamento visual (Parte 6)

- **Consistência de interação**: estados de foco, hover, pressionado e desabilitado padronizados; indicação de foco por teclado mais visível.
- **Painéis**: refinamento do trilho lateral, abas ativas, acordeões, biblioteca de elementos, camadas e referências.
- **Linha do tempo**: realce mais claro de quadros e camada selecionada.
- **Janelas**: modais com hierarquia, limites de altura, rolagem interna e fundo suavizado; exportação adaptada a telas menores.
- **Responsividade**: ajustes de espaçamento e janelas para tablets/celulares; toasts respeitam áreas seguras.
- **Acessibilidade**: removido o bloqueio global de zoom do navegador no meta viewport; continua permitido o gesto de zoom no quadro.
- **Compatibilidade**: atualização visual em CSS e metadado HTML; motor de desenho e formato `.crivas` v6 não foram alterados.

## Verificações desta atualização
- `node --check` em todos os arquivos JavaScript do projeto e testes.
- Verificação de integridade do ZIP.
- Auditoria estrutural de IDs duplicados e referências a CSS.
- Teste interativo completo de navegador não executado (Playwright indisponível neste ambiente).
