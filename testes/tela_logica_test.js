// Lógica pura de js/tela.js: validar, limitar, doRegistro, predefinicaoDe, limites, estimarMemoria,
// textoMemoria, escalaMaxima, exportacaoPermitida, deslocamento e deslocarRegistro.
const { T, carregar } = require("./util");
const { Tela } = carregar(["tela.js"]);

T.titulo("Tela.validar / Tela.limitar");
T.igual(Tela.validar(800, 600), { ok: true, w: 800, h: 600, erro: "" }, "800×600 é válido");
T.ok(Tela.validar(64, 64).ok && Tela.validar(4096, 4096).ok, "limites 64 e 4096 são aceitos");
T.ok(!Tela.validar(63, 600).ok && !Tela.validar(800, 4097).ok, "63 e 4097 são recusados");
T.ok(/entre 64 e 4096/.test(Tela.validar(10, 10).erro), "mensagem de erro cita os limites");
T.ok(!Tela.validar("", 600).ok && !Tela.validar("abc", 600).ok && !Tela.validar(null, undefined).ok, "vazio, texto e nulo são recusados");
T.igual(Tela.validar("1280,4", " 720.6 ").w + "x" + Tela.validar("1280,4", " 720.6 ").h, "1280x721", "aceita vírgula decimal e espaços, arredondando para inteiro");
T.ok(!Tela.validar(Infinity, 600).ok && !Tela.validar(NaN, 600).ok, "Infinity e NaN são recusados");
T.igual([Tela.limitar(10), Tela.limitar(9999), Tela.limitar("1000")], [64, 4096, 1000], "limitar ajusta aos limites");
T.ok(Number.isNaN(Tela.limitar("x")), "limitar devolve NaN para lixo");

T.titulo("Tela.doRegistro (campos opcionais w/h do projeto)");
T.igual(Tela.doRegistro({}), { w: 800, h: 600 }, "sem w/h → 800×600 (projetos antigos)");
T.igual(Tela.doRegistro(null), { w: 800, h: 600 }, "registro nulo → 800×600");
T.igual(Tela.doRegistro({ w: 1920, h: 1080 }), { w: 1920, h: 1080 }, "w/h válidos são mantidos");
T.igual(Tela.doRegistro({ w: 100000, h: 5 }), { w: 4096, h: 64 }, "valores absurdos são ajustados aos limites");
T.igual(Tela.doRegistro({ w: "x", h: 600 }), { w: 800, h: 600 }, "w inválido → padrão");
T.igual(Tela.doRegistro({ w: 1000 }), { w: 800, h: 600 }, "só um lado → padrão (não mistura)");

T.titulo("Predefinições");
T.igual(Tela.PREDEFINIDAS.map(p => p.w + "x" + p.h), ["800x600", "1280x720", "1920x1080", "3840x2160", "1080x1080", "1080x1920"], "HD, Full HD, 4K, quadrado e vertical presentes");
T.ok(Tela.PREDEFINIDAS.every(p => Tela.validar(p.w, p.h).ok), "todas as predefinições estão dentro dos limites");
T.igual([Tela.predefinicaoDe(3840, 2160), Tela.predefinicaoDe(777, 555)], ["4k", "custom"], "predefinicaoDe reconhece 4K e personalizado");

T.titulo("Tela.limites (orçamento de memória)");
let L = Tela.limites(800, 600, false);
T.igual(L, { teto: 120, janela: 8, undo: 35 }, "800×600 mantém exatamente os limites antigos (120 células, janela 8, 35 desfazer)");
T.igual(Tela.limites(800, 600, true), { teto: 48, janela: 4, undo: 20 }, "800×600 em tela de toque: teto 48 e 20 desfazer");
L = Tela.limites(3840, 2160, false);
T.ok(L.teto <= 16 && L.teto >= 6, "4K: teto de células cai (" + L.teto + ")");
T.ok(L.janela <= 3, "4K: janela de pré-carga menor (" + L.janela + ")");
T.ok(L.undo <= 10 && L.undo >= 3, "4K: poucos passos de desfazer (" + L.undo + ")");
T.ok(L.teto * 3840 * 2160 * 4 <= 520e6, "4K: células residentes cabem no orçamento (~480 MB)");
T.ok(Tela.limites(4096, 4096, true).teto === 6 && Tela.limites(4096, 4096, true).undo === 3, "mínimos seguros: 6 células e 3 desfazer");
T.ok(Tela.limites(64, 64, false).teto === 120, "tela pequena não passa do teto máximo");

T.titulo("Tela.estimarMemoria / textoMemoria");
let m = Tela.estimarMemoria(800, 600, 2, false);
T.ok(m.nivel === "ok", "800×600 é 'ok' (" + Math.round(m.totalMB) + " MB)");
m = Tela.estimarMemoria(3840, 2160, 2, false);
T.ok(m.nivel === "atencao" || m.nivel === "alto", "4K não é 'ok' (" + m.nivel + ", " + Math.round(m.totalMB) + " MB)");
T.ok(Tela.estimarMemoria(4096, 4096, 6, true).nivel === "alto", "4096×4096 com 6 camadas em tela de toque é 'alto'");
T.ok(Tela.estimarMemoria(3840, 2160, 2, false).celulaMB > 30 && Tela.estimarMemoria(3840, 2160, 2, false).celulaMB < 32, "célula 4K ≈ 31,6 MB");
const tx = Tela.textoMemoria(3840, 2160, 2, false);
T.ok(/3840 × 2160/.test(tx.texto) && /MB/.test(tx.texto) && /desfazer/.test(tx.texto), "texto cita tamanho, MB e o desfazer reduzido");
T.ok(/Atenção/.test(Tela.textoMemoria(4096, 4096, 4, true).texto), "texto avisa quando é pesado");
T.ok(!/Atenção/.test(Tela.textoMemoria(800, 600, 2, false).texto), "800×600 não gera aviso");

T.titulo("Tela.escalaMaxima / exportacaoPermitida");
T.ok(Tela.exportacaoPermitida(800, 600, 3), "800×600 a 300% é permitido (2400×1800)");
T.ok(Tela.exportacaoPermitida(3840, 2160, 1), "4K a 100% é permitido");
T.ok(Tela.exportacaoPermitida(3840, 2160, 2), "4K a 200% (7680×4320) cabe no limite de 8192");
T.ok(!Tela.exportacaoPermitida(3840, 2160, 3), "4K a 300% (11520×6480) é bloqueado");
T.ok(!Tela.exportacaoPermitida(4096, 4096, 2), "4096² a 200% é bloqueado");
T.perto(Tela.escalaMaxima(4096, 4096), 1.5, 0.01, "4096²: escala máxima = 1,5 (limite de área ≈ 37,7 MP → 6144²)");
T.ok(Tela.escalaMaxima(64, 64) >= 90, "tela minúscula aceita escalas altas (limite de área)");

T.titulo("Tela.deslocamento (âncora)");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "nw"), { dx: 0, dy: 0 }, "âncora noroeste: nada se move");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "c"), { dx: 100, dy: 100 }, "centro: metade da diferença");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "se"), { dx: 200, dy: 200 }, "sudeste: diferença inteira");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "n"), { dx: 100, dy: 0 }, "topo: centraliza só na horizontal");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "e"), { dx: 200, dy: 100 }, "leste: direita e centro vertical");
T.igual(Tela.deslocamento(800, 600, 400, 300, "c"), { dx: -200, dy: -150 }, "encolher: deslocamento negativo (corta)");
T.igual(Tela.deslocamento(800, 600, 801, 600, "c"), { dx: 1, dy: 0 }, "diferença ímpar arredonda de forma estável");
T.igual(Tela.deslocamento(800, 600, 1000, 800, "xx"), { dx: 100, dy: 100 }, "âncora desconhecida cai no centro");
T.ok(Tela.ANCORAS.length === 9, "9 âncoras");

T.titulo("Tela.deslocarRegistro");
const reg = {
 w: 800, h: 600,
 rigs: { 1: { J: [{ x: 100, y: 200, p: -1 }, { x: 110, y: 150, p: 0 }], cena: { raizes: [{ x: 5, y: 6 }, { x: 7, y: 8, ancora: { junta: 1 } }] } } },
 frames: [{ tx: { 1: [{ id: "a", x: 400, y: 100 }] }, pose: { 1: { a: [0, 0], t: [10, 20] } } }],
 references: [{ id: "r", x: -50, y: 60, w: 100 }],
 settings: { sim: { modo: "v", ax: 400, ay: 300 } }
};
const cp = JSON.stringify(reg), d = Tela.deslocarRegistro(reg, 100, -20);
T.ok(JSON.stringify(reg) === cp, "não altera o original (devolve cópia)");
T.igual(d.rigs[1].J.map(j => [j.x, j.y]), [[200, 180], [210, 130]], "juntas do boneco deslocadas");
T.igual(d.rigs[1].cena.raizes.map(r => [r.x, r.y]), [[105, -14], [7, 8]], "raiz solta da cena move; raiz ancorada numa junta não");
T.igual([d.frames[0].tx[1][0].x, d.frames[0].tx[1][0].y], [500, 80], "textos deslocados");
T.igual(d.frames[0].pose[1].t, [10, 20], "pose (deslocamento relativo) não muda");
T.igual([d.references[0].x, d.references[0].y], [50, 40], "referências deslocadas");
T.igual([d.settings.sim.ax, d.settings.sim.ay], [500, 280], "centro da simetria deslocado");
T.igual(Tela.deslocarRegistro(reg, 0, 0), reg, "deslocamento zero devolve cópia igual");
T.ok(Tela.deslocarRegistro({ frames: [] }, 5, 5).frames.length === 0, "registro mínimo não quebra");

T.fim("tela_logica_test");
