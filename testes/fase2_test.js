// Lógica pura da Fase 2: Guias (encaixe, ponto de fuga, régua), PinceisPro (curva, velocidade), Vetor (geometria, SVG, validação).
const { T, carregar } = require("./util");
// pinceis.js monta a interface ao carregar (precisa de DOM); aqui basta um substituto com o que o Pincel Pro usa.
const Pinceis = { cfg: { ponta: "redonda", varAng: 0 }, PADRAO: { ponta: "redonda" }, definir(p) { this.cfg = { ponta: p, varAng: 0 }; }, sincronizarUI() {} };
const ctx = carregar(["seguranca.js", "guias.js", "pinceis-pro.js", "vetor.js"], { Pinceis });
const { Guias, PinceisPro, Vetor } = ctx;

T.titulo("Guias.limpar");
const g0 = Guias.limpar(null);
T.igual([g0.mostrar, g0.grade, g0.snap, g0.passo, g0.v, g0.h, g0.vp], [true, false, true, 50, [], [], null], "padrão quando não há dados (projeto antigo)");
const g1 = Guias.limpar({ mostrar: false, grade: 1, passo: 99999, v: [10, "x", 20, NaN], h: "lixo", vp: { x: 5, y: "7" }, vpOn: true });
T.igual([g1.mostrar, g1.grade, g1.passo, g1.v, g1.h, g1.vp, g1.vpOn], [false, true, 2000, [10, 20], [], { x: 5, y: 7 }, true], "valida, limita e descarta o que não é número");
T.ok(!Guias.limpar({ vpOn: true }).vpOn, "ponto de fuga ligado sem ponto fica desligado");

T.titulo("Guias.encaixar");
Guias.cfg = Guias.limpar({ v: [100], h: [200], snap: true });
T.igual(Guias.encaixar(103, 196, 8), [100, 200], "encaixa nas guias dentro do limite");
T.igual(Guias.encaixar(120, 230, 8), [120, 230], "fora do limite não encaixa");
Guias.cfg = Guias.limpar({ grade: true, passo: 50, snap: true });
T.igual(Guias.encaixar(148, 52, 8), [150, 50], "encaixa na grade");
Guias.cfg = Guias.limpar({ v: [100], snap: false });
T.igual(Guias.encaixar(101, 5, 8), [101, 5], "encaixe desligado não mexe");
Guias.cfg = Guias.limpar({ v: [100], mostrar: false });
T.igual(Guias.encaixar(101, 5, 8), [101, 5], "guias ocultas não encaixam");

T.titulo("Guias.passoRegua / ajustarLinha");
T.igual([Guias.passoRegua(1), Guias.passoRegua(.1), Guias.passoRegua(8)], [50, 500, 10], "passo da régua acompanha o zoom");
Guias.cfg = Guias.limpar({ vp: { x: 1000, y: 0 }, vpOn: true });
const l1 = { x0: 0, y0: 0, x1: 500, y1: 20 }; // ~2,3° da direção do ponto de fuga
T.ok(Guias.ajustarLinha(l1) && Math.abs(l1.y1) < 1e-9, "linha quase na direção do ponto de fuga é presa a ele");
const l2 = { x0: 0, y0: 0, x1: 0, y1: 300 };
T.ok(!Guias.ajustarLinha(l2) && l2.x1 === 0 && l2.y1 === 300, "linha em outra direção fica intacta");
Guias.cfg = Guias.limpar({ vp: { x: 1000, y: 0 }, vpOn: false });
T.ok(!Guias.ajustarLinha({ x0: 0, y0: 0, x1: 500, y1: 20 }), "ponto de fuga desligado não age");

T.titulo("PinceisPro.curva / limpar");
const lin = [.33, .33, .67, .67];
T.perto(PinceisPro.curva(0, lin), 0, 1e-6, "curva(0)=0");
T.perto(PinceisPro.curva(1, lin), 1, 1e-6, "curva(1)=1");
T.perto(PinceisPro.curva(.5, lin), .5, .02, "curva linear ≈ identidade");
let mono = true, ant = -1; for (let i = 0; i <= 50; i++) { const v = PinceisPro.curva(i / 50, [.7, 0, .9, .3]); if (v < ant - 1e-9) mono = false; ant = v; }
T.ok(mono, "curva com pontos válidos é crescente");
T.ok(PinceisPro.curva(.5, [.9, 0, 1, .1]) < .2, "curva 'dura' responde pouco com pressão média");
T.perto(PinceisPro.fatorPressao(.5), 1.8 * .5, .05, "fator de pressão ≈ p×1,8 com a curva linear");
T.ok(PinceisPro.fatorPressao(0) >= .2, "fator mínimo 0,2");
T.perto(PinceisPro.fatorVelocidade(0, 80), 1, 1e-9, "parado: sem afinar");
T.perto(PinceisPro.fatorVelocidade(5, 100), .3, 1e-9, "muito rápido com 100%: 30% da espessura");
T.perto(PinceisPro.fatorVelocidade(5, 0), 1, 1e-9, "velocidade 0: sem efeito");
T.igual(PinceisPro.limpar({ c: [2, -1, .5, "x"], vel: 500 }), { c: [.33, .33, .67, .67], vel: 100 }, "dados inválidos voltam ao padrão (vel limitada a 100)");
T.igual(PinceisPro.limpar({ c: [2, -1, .5, .4], vel: 20 }).c, [1, 0, .5, .4], "pontos da curva são limitados a 0–1");

T.titulo("Pincel Pro: restaurar ao trocar de pincel");
PinceisPro.cfg = PinceisPro.limpar(null); Pinceis.cfg = { ...Pinceis.PADRAO, varAng: 0 };
T.ok(!PinceisPro.alterado(), "padrão: nada alterado");
PinceisPro.cfg.vel = 30; T.ok(PinceisPro.alterado(), "velocidade ligada conta como alterado");
PinceisPro.cfg = PinceisPro.limpar(null); PinceisPro.cfg.c = [.9, 0, 1, .1]; T.ok(PinceisPro.alterado(), "curva diferente conta como alterado");
PinceisPro.cfg = PinceisPro.limpar(null); Pinceis.cfg.varAng = 40; T.ok(PinceisPro.alterado(), "variação de ângulo conta como alterado");
PinceisPro.cfg.vel = 50; PinceisPro.cfg.c = [.9, 0, 1, .1];
PinceisPro.restaurar(true);
T.igual([PinceisPro.cfg.vel, PinceisPro.cfg.c, Pinceis.cfg.varAng], [0, [.33, .33, .67, .67], 40], "trocar de pincel: restaura curva e velocidade; o ângulo viaja com o pincel carregado");
PinceisPro.cfg.vel = 50; PinceisPro.restaurar(false);
T.igual([PinceisPro.cfg.vel, Pinceis.cfg.varAng, PinceisPro.alterado()], [0, 0, false], "botão Restaurar padrão: tudo volta ao normal");

T.titulo("Vetor: geometria");
const quad = { id: "a", closed: true, w: 2, c: "#112233", f: "#ff0000", pts: [{ x: 0, y: 0, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 100, y: 0, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 100, y: 100, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 0, y: 100, ix: 0, iy: 0, ox: 0, oy: 0 }] };
T.ok(Vetor.acerta(quad, 50, 50, 3), "clique dentro do preenchimento acerta");
T.ok(Vetor.acerta(quad, 50, 1, 3), "clique perto da borda acerta");
T.ok(!Vetor.acerta(quad, 150, 50, 3), "clique fora não acerta");
const aberto = { ...quad, closed: false, f: "" };
T.ok(!Vetor.acerta(aberto, 50, 50, 3), "sem preenchimento o miolo não acerta");
const curva = { id: "b", closed: false, w: 1, c: "#000000", f: "", pts: [{ x: 0, y: 0, ix: 0, iy: 0, ox: 0, oy: 50 }, { x: 100, y: 0, ix: 0, iy: 50, ox: 0, oy: 0 }] };
const mid = Vetor.ponto(curva.pts[0], curva.pts[1], .5);
T.perto(mid[0], 50, 1e-9, "ponto médio da Bézier em x"); T.perto(mid[1], 37.5, 1e-9, "ponto médio da Bézier em y (alças puxam para baixo)");
T.igual(Vetor.poli(quad).length, 1 + 4 * 16, "polilinha fechada tem 4 segmentos");
T.ok(Vetor.dentro(10, 10, Vetor.poli(quad)) && !Vetor.dentro(-5, 10, Vetor.poli(quad)), "ponto dentro/fora do polígono");

T.titulo("Vetor: SVG e validação");
T.igual(Vetor.d(aberto), "M0 0 C0 0 100 0 100 0 C100 0 100 100 100 100 C100 100 0 100 0 100", "caminho aberto em SVG");
T.ok(Vetor.d(quad).endsWith("Z"), "caminho fechado termina com Z");
const svg = Vetor.paraSvg([{ o: .5, paths: [quad] }], 800, 600);
T.ok(svg.startsWith("<svg") && svg.includes('viewBox="0 0 800 600"') && svg.includes('opacity="0.500"') && svg.includes('fill="#ff0000"') && svg.includes('stroke="#112233"'), "SVG tem tamanho, opacidade, preenchimento e traço");
const sujo = Vetor.paraSvg([{ o: 1, paths: [{ ...quad, c: '"><script>', f: "red" }] }], 10, 10);
T.ok(!sujo.includes("<script") && sujo.includes('stroke="#000000"') && sujo.includes('fill="none"'), "cores inválidas não entram no SVG");
const lp = Vetor.limparPath({ id: "x y", pts: [{ x: 1e9, y: "3", ix: NaN }, null, 5], w: -4, c: "azul", f: "#abc" });
T.igual([lp.pts.length, lp.pts[0].x, lp.pts[0].y, lp.pts[0].ix, lp.w, lp.c, lp.f, lp.id], [1, 1e5, 3, 0, 0, "#000000", "", "xy"], "limparPath limita números, descarta lixo e corrige cores/id");
T.ok(Vetor.limparPath({ pts: [] }) === null && Vetor.limparPath(null) === null && Vetor.limparPath({}) === null, "caminho vazio ou inválido vira null");

T.titulo("Sanitização do projeto com vetores");
const r = ctx.sanitizarProjeto({ frames: [{ L: [], keys: [], vx: { 1: [quad, { pts: "x" }], lixo: 5 } }], meta: [{ n: "a" }, { n: "b" }, { n: "v", vec: 1 }] });
T.igual([r.frames[0].vx[1].length, r.meta.map(m => m.vec)], [1, [0, 0, 1]], "vx válido é mantido, inválido é descartado; camada vetorial preservada");
const sem = ctx.sanitizarProjeto({ frames: [{ L: [], keys: [] }], meta: [{ n: "a" }, { n: "b" }] });
T.igual([Object.keys(sem.frames[0].vx), sem.meta.map(m => m.vec)], [[], [0, 0]], "projeto antigo abre sem vetores");

T.fim("fase2_test");
