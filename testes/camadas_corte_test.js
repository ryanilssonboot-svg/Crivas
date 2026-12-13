// Lógica de js/camadas-corte.js (máscara de corte e bloqueio de transparência) e a sanitização dos campos novos.
const { T, carregar } = require("./util");
const { CamadasCorte } = carregar(["camadas-corte.js"]);

const L = (...flags) => flags.map(c => ({ n: "c", v: 1, o: 1, clip: c ? 1 : 0 }));

T.titulo("CamadasCorte.baseDe");
T.igual(CamadasCorte.baseDe(L(0, 0, 1), 2), 1, "camada de corte usa a camada de baixo como base");
T.igual(CamadasCorte.baseDe(L(0, 0, 0, 1, 1), 4), 2, "cortes seguidos compartilham a mesma base");
T.igual(CamadasCorte.baseDe(L(0, 0, 0, 1, 1), 3), 2, "primeiro corte da pilha também usa a base");
T.igual(CamadasCorte.baseDe(L(0, 0, 1), 1), -1, "a camada 1 nunca é de corte");
T.igual(CamadasCorte.baseDe(L(0, 1, 1), 2), 1, "se a camada 1 estiver marcada, ela vale como base");
T.igual(CamadasCorte.baseDe(L(1, 0, 1), 2), 1, "o Plano de fundo nunca é base");
T.igual(CamadasCorte.baseDe(L(0, 0, 0), 2), -1, "camada sem a marca não é recortada");
T.igual(CamadasCorte.baseDe([], 5), -1, "índice fora da lista devolve -1");
T.igual(CamadasCorte.baseDe(null, 2), -1, "lista inválida devolve -1");
T.ok(!CamadasCorte.podeCortar(0) && !CamadasCorte.podeCortar(1) && CamadasCorte.podeCortar(2), "só da camada 2 em diante pode cortar");

T.titulo("CamadasCorte.campos");
T.igual(CamadasCorte.campos({ clip: 1, la: 1 }, 3), { clip: 1, la: 1, vec: 0 }, "mantém os campos");
T.igual(CamadasCorte.campos({ clip: 1 }, 1), { clip: 0, la: 0, vec: 0 }, "corte na camada 1 é descartado");
T.igual(CamadasCorte.campos({}, 2), { clip: 0, la: 0, vec: 0 }, "ausentes viram 0 (projeto antigo)");
T.igual(CamadasCorte.campos(null, 2), { clip: 0, la: 0, vec: 0 }, "meta inválido não quebra");

T.titulo("CamadasCorte.restaurarAlfa");
const mkCtx = a => { const d = new Uint8ClampedArray(a); return { _d: d, getImageData: () => ({ data: d }), putImageData(img) { this._d = img.data; }, canvas: null }; };
const orig = [10, 20, 30, 0, 40, 50, 60, 128, 70, 80, 90, 255];
const base = { getContext: () => mkCtx(orig) };
const alvo = mkCtx([200, 0, 0, 255, 200, 0, 0, 255, 200, 0, 0, 255]);
CamadasCorte.restaurarAlfa(alvo, base, 3, 1);
T.igual([alvo._d[3], alvo._d[7], alvo._d[11]], [0, 128, 255], "o alfa volta ao original em cada pixel");
T.igual([alvo._d[0], alvo._d[4], alvo._d[8]], [200, 200, 200], "a cor nova é mantida");

T.titulo("Sanitização do projeto (seguranca.js)");
const ctx = carregar(["seguranca.js"]);
const r = ctx.sanitizarProjeto({ frames: [{ L: [], keys: [] }], meta: [
 { n: "Fundo" }, { n: "A", clip: 1, la: 1 }, { n: "B", clip: 1, la: 1, bm: "color" }, { n: "C", bm: "invalido" }] });
T.igual(r.meta.map(m => m.clip), [0, 0, 1, 0], "clip só vale da camada 2 em diante");
T.igual(r.meta.map(m => m.la), [0, 1, 1, 0], "bloqueio de transparência é preservado");
T.igual(r.meta[2].bm, "color", "modo Cor é aceito");
T.igual(r.meta[3].bm, "source-over", "modo inválido volta para Normal");
const antigo = ctx.sanitizarProjeto({ frames: [{ L: [], keys: [] }], meta: [{ n: "x", v: 1, o: 1 }, { n: "y", v: 1, o: 1 }] });
T.igual(antigo.meta.map(m => [m.clip, m.la]), [[0, 0], [0, 0]], "projeto antigo (sem os campos) abre com tudo desligado");

T.fim("camadas_corte_test");
