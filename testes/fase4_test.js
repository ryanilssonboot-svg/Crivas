// Fase 4: comandos/atalhos, exportação de produção (spritesheet, Lottie, nomes), biblioteca/modelos e arquivos do PWA.
const fs = require("fs"), path = require("path");
const { T, carregar } = require("./util");
const raiz = path.join(__dirname, "..");
const ctx = carregar(["guias.js", "comandos.js", "exportar-pro.js", "biblioteca.js"]);
const { Comandos, ExportarPro, LottieExport, Biblioteca, Modelos } = ctx;

T.titulo("Comandos: combinações e títulos");
const ev = (key, o = {}) => ({ key, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...o });
T.igual([Comandos.normalizar(ev("b")), Comandos.normalizar(ev("k", { ctrlKey: true })), Comandos.normalizar(ev("z", { ctrlKey: true, shiftKey: true })), Comandos.normalizar(ev(" ")), Comandos.normalizar(ev("F5")), Comandos.normalizar(ev("?", { shiftKey: true }))],
 ["B", "Ctrl+K", "Ctrl+Shift+Z", "Espaço", "F5", "?"], "normaliza letras, Ctrl, Shift, espaço, teclas de função e símbolos");
T.igual([Comandos.normalizar(ev("Control", { ctrlKey: true })), Comandos.normalizar(ev("Shift", { shiftKey: true })), Comandos.normalizar(null)], [null, null, null], "teclas modificadoras sozinhas não contam");
T.igual([Comandos.padraoDeTitulo("Balde de Tinta (B)"), Comandos.padraoDeTitulo("Desfazer (Ctrl+Z)"), Comandos.padraoDeTitulo("Refazer (ctrl + shift + z)"), Comandos.padraoDeTitulo("Algo (opcional)"), Comandos.padraoDeTitulo("Sem atalho"), Comandos.padraoDeTitulo("")],
 ["B", "Ctrl+Z", "Ctrl+Shift+Z", "", "", ""], "lê o atalho do título (e ignora parênteses que não são atalho)");
T.igual(Comandos.nomeDeTitulo("Balde de Tinta (B)"), "Balde de Tinta", "tira o atalho do nome");

T.titulo("Comandos: busca");
T.ok(Comandos.pontuar("Ferramenta: Balde de Tinta", "balde") > 0 && Comandos.pontuar("Ferramenta: Balde de Tinta", "BALDE TINTA") > 0, "ignora maiúsculas e aceita várias palavras");
T.ok(Comandos.pontuar("Ferramenta: Seleção por laço", "selecao") > 0, "ignora acentos");
T.ok(Comandos.pontuar("Exportar…", "xpt") > 0 && Comandos.pontuar("Exportar…", "zzz") === 0, "aceita letras em sequência; descarta o que não casa");
T.ok(Comandos.pontuar("Balde", "balde") > Comandos.pontuar("Ferramenta: Balde", "balde"), "começo do nome pontua mais");
T.ok(Comandos.pontuar("qualquer", "") > 0, "busca vazia mostra tudo");

T.titulo("Comandos: conflitos e validação");
const lista = [{ id: "a", nome: "A", padrao: "B" }, { id: "b", nome: "B", padrao: "E" }, { id: "c", nome: "C", padrao: "" }];
T.igual(Comandos.conflito(lista, {}, "c", "B").nome, "A", "detecta atalho já usado");
T.igual(Comandos.conflito(lista, { a: "" }, "c", "B"), null, "atalho liberado (limpo) pode ser reusado");
T.igual(Comandos.conflito(lista, { a: "X" }, "c", "X").nome, "A", "atalho personalizado também conta");
T.ok(Comandos.conflito(lista, {}, "c", "Ctrl+K") !== null, "Ctrl+K é reservado");
T.igual(Comandos.conflito(lista, {}, "a", "B"), null, "o próprio comando não conflita consigo");
T.igual([Comandos.efetivo(lista[0], {}), Comandos.efetivo(lista[0], { a: "Z" }), Comandos.efetivo(lista[0], { a: "" })], ["B", "Z", ""], "atalho efetivo: padrão, trocado ou limpo");
T.igual(Comandos.limpar({ "ferramenta:brush": "K", ruim: 5, "x y": "A", "x:ok": "Ctrl+Shift+Q", vazio: "", lixo: "<script>" }), { "ferramenta:brush": "K", "x:ok": "Ctrl+Shift+Q", vazio: "" }, "importação descarta chaves e valores inválidos");
T.igual(Comandos.limpar("lixo"), {}, "entrada inválida vira vazio");

T.titulo("ExportarPro: spritesheet e nomes");
const g = ExportarPro.grade(10, 0, 100, 50, 2);
T.igual([g.cols, g.rows, g.largura, g.altura, g.pos[0], g.pos[4], g.pos[9]], [4, 3, 4 * 100 + 3 * 2, 3 * 50 + 2 * 2, { x: 0, y: 0 }, { x: 0, y: 52 }, { x: 102, y: 104 }], "grade automática ~quadrada com espaçamento");
T.igual([ExportarPro.grade(7, 3, 10, 10, 0).rows, ExportarPro.grade(2, 9, 10, 10, 0).cols], [3, 2], "colunas fixas (limitadas ao total)");
T.ok(ExportarPro.limiteOk(8192, 8192) && !ExportarPro.limiteOk(16385, 10) && !ExportarPro.limiteOk(16000, 16000) && !ExportarPro.limiteOk(0, 5), "limites de tamanho da folha");
T.igual(ExportarPro.nome("{nome}_{tipo}_{w}x{h}", { nome: "Meu filme", tipo: "sheet", w: 1920, h: 1080 }), "Meu filme_sheet_1920x1080", "modelo de nome");
T.igual(ExportarPro.nome("../../{nome}:*?", { nome: "a/b" }), "_._a_b___", "nome sem caracteres perigosos");
T.igual(ExportarPro.nome("", { nome: "x" }), "x_{tipo}_{w}x{h}".replace(/\{.*?\}/g, "").replace(/_+$/, "").replace(/_x_$/, "") || "x", "modelo vazio usa o padrão");
T.igual(ExportarPro.nome("{nada}", {}), "exportacao", "resultado vazio vira nome padrão");
T.igual(ExportarPro.escalas("100, 50 ; 50 25 9999 abc 3"), [100, 50, 25], "escalas: únicas, entre 5 e 400");
const mq = ExportarPro.metaQuadros({ imagem: "s.png", base: "proj", w: 10, h: 20, largura: 22, altura: 20, pos: [{ x: 0, y: 0 }, { x: 12, y: 0 }], de: 3, fps: 12, escala: 1 });
T.igual([mq.frames.length, mq.frames[1].filename, mq.frames[1].frame, mq.meta.size, mq.meta.image], [2, "proj_0004", { x: 12, y: 0, w: 10, h: 20 }, { w: 22, h: 20 }, "s.png"], "JSON de quadros (estilo Phaser/TexturePacker)");
const mg = ExportarPro.metaGrade({ imagem: "s.png", w: 10, h: 20, cols: 2, rows: 1, pad: 2, pos: [{ x: 0, y: 0 }, { x: 12, y: 0 }], de: 0, fps: 12 });
T.igual([mg.colunas, mg.total, mg.quadros[1]], [2, 2, { indice: 1, x: 12, y: 0 }], "JSON de grade uniforme");

T.titulo("LottieExport");
const path1 = { closed: true, w: 4, c: "#ff0000", f: "#00ff00", pts: [{ x: 0, y: 0, ix: 0, iy: 0, ox: 1, oy: 2 }, { x: 10, y: 0, ix: -1, iy: 0, ox: 0, oy: 0 }, { x: 10, y: 10, ix: 0, iy: 0, ox: 0, oy: 0 }] };
const lj = LottieExport.paraJson({ nome: "t", w: 100, h: 80, fps: 12, total: 10, camadas: [{ nome: "baixo", o: 1, segmentos: [{ q: 0, fim: 5, paths: [path1] }, { q: 5, fim: 10, paths: [] }] }, { nome: "cima", o: .5, segmentos: [{ q: 2, fim: 10, paths: [path1] }] }] });
T.ok(JSON.parse(JSON.stringify(lj)).w === 100, "é JSON serializável");
T.igual([lj.fr, lj.op, lj.w, lj.h, lj.layers.length], [12, 10, 100, 80, 2], "cabeçalho e segmentos vazios descartados");
T.igual([lj.layers[0].nm, lj.layers[0].ks.o.k, lj.layers[0].ip, lj.layers[0].op, lj.layers[1].ind], ["cima @2", 50, 2, 10, 2], "camada de cima vem primeiro; opacidade 0–100; intervalo do quadro-chave");
const it = lj.layers[1].shapes[0].it;
T.igual(it.map(x => x.ty), ["sh", "st", "fl", "tr"], "forma: caminho, traço, preenchimento, transformação");
T.igual([it[0].ks.k.c, it[0].ks.k.v[1], it[0].ks.k.o[0], it[0].ks.k.i[1], it[1].c.k, it[1].w.k], [true, [10, 0], [1, 2], [-1, 0], [1, 0, 0, 1], 4], "pontos, alças relativas, cor e espessura");
T.igual(LottieExport.paraJson({ nome: "x", w: 1, h: 1, fps: 12, total: 0, camadas: [] }).op, 1, "projeto vazio: duração mínima 1");

T.titulo("Biblioteca e modelos (partes puras)");
T.igual(Biblioteca.nomeCopia("Filme", ["Filme"]), "Filme (cópia)", "nome da cópia");
T.igual(Biblioteca.nomeCopia("Filme", ["Filme", "Filme (cópia)", "Filme (cópia 2)"]), "Filme (cópia 3)", "cópias sucessivas");
const bl = [{ nome: "Árvore de Natal", atualizado: 1 }, { nome: "Gato", atualizado: 3 }, { nome: "Casa", atualizado: 2 }];
T.igual(Biblioteca.ordenar(bl).map(p => p.nome), ["Gato", "Casa", "Árvore de Natal"], "mais recente primeiro");
T.igual(Biblioteca.filtrar(bl, "arvore").map(p => p.nome), ["Árvore de Natal"], "busca sem acento");
T.igual(Biblioteca.filtrar(bl, "  ").length, 3, "busca vazia mostra tudo");
T.igual([Biblioteca.tamanho(500), Biblioteca.tamanho(2048), Biblioteca.tamanho(5 * 1048576)], ["500 B", "2 KB", "5,0 MB"], "formata tamanho");
T.igual(Biblioteca.limparNome("  <b>x</b>\n"), "bx/b", "nome sem < > nem controles");
T.igual(Biblioteca.limparNome(""), "Projeto sem título", "nome vazio");
const mo = Modelos.limpar({ nome: " Meu <modelo> ", w: 99999, h: 1, fps: 500, ws: "x", camadas: ["A", "", "<b>"], guias: { v: [5, "x"], passo: 9999 } });
T.igual([mo.nome, mo.w, mo.h, mo.fps, mo.ws, mo.camadas, mo.guias.v, mo.guias.passo], ["Meu modelo", 4096, 64, 60, "animation", ["A", "b"], [5], 2000], "modelo do usuário é validado");
T.ok(Modelos.limpar({ nome: "" }) === null && Modelos.limpar(null) === null, "modelo sem nome é descartado");
T.igual(Modelos.todos().filter(m => m.embutido).length, 4, "4 modelos prontos válidos");
T.ok(Modelos.todos().every(m => m.w >= 64 && m.w <= 4096 && m.camadas.length >= 1), "modelos prontos dentro dos limites");

T.titulo("PWA: manifesto, ícones e service worker");
const man = JSON.parse(fs.readFileSync(path.join(raiz, "manifest.webmanifest"), "utf8"));
T.ok(man.name && man.short_name && man.start_url && man.display === "standalone" && man.lang === "pt-BR", "manifesto tem o essencial");
const tam = f => { const b = fs.readFileSync(path.join(raiz, f)); return [b.readUInt32BE(16), b.readUInt32BE(20), b.slice(1, 4).toString()]; };
T.ok(man.icons.every(i => { const t = tam(i.src), [w, h] = i.sizes.split("x").map(Number); return t[2] === "PNG" && t[0] === w && t[1] === h; }), "ícones existem e têm o tamanho declarado");
T.ok(man.icons.some(i => i.purpose === "maskable") && man.icons.some(i => i.sizes === "192x192") && man.icons.some(i => i.sizes === "512x512"), "ícones 192, 512 e maskable");
const gerado = require("../scripts/gerar-sw").gerar();
T.ok(fs.readFileSync(path.join(raiz, "sw.js"), "utf8") === gerado.texto, "sw.js está em dia (se falhar: node scripts/gerar-sw.js)");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
const refs = [...html.matchAll(/(?:src|href)="((?:js|css|icons)\/[^"]+)"/g)].map(m => m[1]);
T.ok(refs.length > 30 && refs.every(r => gerado.arquivos.includes(r)), "tudo que o index.html carrega está no cache offline");
T.ok(fs.readdirSync(path.join(raiz, "js")).every(f => !f.endsWith(".js") || gerado.arquivos.includes("js/" + f)), "todo js/ está no cache offline");
T.ok(gerado.arquivos.every(a => a === "./" || fs.existsSync(path.join(raiz, a))), "todo arquivo do cache existe");
T.ok(html.includes('rel="manifest"') && html.includes("js/pwa.js"), "index.html liga manifesto e pwa.js");
T.ok(!/script-src[^;]*unsafe-inline/.test(html), "CSP continua sem scripts inline");

T.fim("fase4_test");
