# Bugs achados durante a Fase 1 (listados antes de corrigir)

Corrigidos nesta versão por serem inseparáveis do tamanho de tela:
1. **Novo projeto herdava máscaras de camada, grupos e referências do projeto anterior** (`createNewProject` não os limpava). Com tamanhos diferentes a máscara velha (800×600) deixava camadas invisíveis. Agora são limpos.
2. **MP4 4K impossível**: a lista de codecs H.264 só ia até o nível 5.0 (≈5,6 MP); 3840×2160 exige o 5.1. Corrigido em `Video.candidatosH264`.
3. **Ajuste à janela distorcia proporções extremas** (mínimo fixo de 40×30 px em cada lado separadamente).

NÃO corrigidos (fora do escopo; decidir depois):
4. `exportar.js` e `video.js` ainda usam `alert()` em mensagens de fallback (o `ux.js` o substitui por aviso discreto, mas o código chama `alert`).
5. `NOTAS-DA-VERSAO.md` parava na 1.1.5 mesmo com o pacote em 1.1.10 (entradas 1.1.6–1.1.10 faltam).
6. Os scripts de teste antigos usavam caminhos absolutos da máquina de quem os escreveu (`/home/claude/...`); o `harness.js` agora tenta `require('playwright')` e usa a pasta do projeto.
7. O zoom é rotulado em % do "ajuste à janela", não em % real dos pixels; em telas grandes o "100%" não é 1:1.
