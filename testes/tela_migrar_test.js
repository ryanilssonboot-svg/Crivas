// Projeto.migrar: w/h são campos opcionais. Projetos antigos (sem w/h, ou 800×600) abrem como 800×600;
// valores inválidos/absurdos são ajustados; versões futuras continuam sendo recusadas; a versão do formato segue 6.
const { T, carregar } = require("./util");
const { Projeto } = carregar(["tela.js", "projeto.js"]);

T.titulo("Projeto.migrar — w/h opcionais");
let r = Projeto.migrar({ version: 6, frames: [{}] });
T.igual([r.w, r.h, r.version], [800, 600, 6], "v6 sem w/h → 800×600");
r = Projeto.migrar({ version: 5, frames: [{}] });
T.igual([r.w, r.h, r.version], [800, 600, 6], "v5 (json antigo com base64) → 800×600 e sobe para v6");
r = Projeto.migrar({ frames: [{}] });
T.igual([r.w, r.h, r.version], [800, 600, 6], "sem versão nenhuma → trata como antigo");
r = Projeto.migrar({ version: 6, w: 3840, h: 2160, frames: [{}] });
T.igual([r.w, r.h], [3840, 2160], "w/h válidos de um projeto novo são preservados");
r = Projeto.migrar({ version: 6, w: 99999, h: 3, frames: [{}] });
T.igual([r.w, r.h], [4096, 64], "w/h absurdos são ajustados aos limites 64–4096");
r = Projeto.migrar({ version: 6, w: "grande", h: null, frames: [{}] });
T.igual([r.w, r.h], [800, 600], "w/h inválidos → padrão");
r = Projeto.migrar({ version: 6, w: 1000.4, h: 700.6, frames: [{}] });
T.igual([r.w, r.h], [1000, 701], "w/h fracionários viram inteiros");
let erro = ""; try { Projeto.migrar({ version: 7, frames: [{}] }); } catch (e) { erro = e.message; }
T.ok(/versão mais nova/.test(erro), "versão futura continua sendo recusada com mensagem clara");
T.ok(Projeto.VERSAO === 6, "o formato continua na versão 6 (campos novos são opcionais)");
T.fim("tela_migrar_test");
