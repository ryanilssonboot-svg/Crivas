// Temas: cores, derivação claro/personalizado, validação, CSS gerado e integridade da paleta de neutros.
const fs = require("fs"), path = require("path");
const { T, carregar } = require("./util");
const raiz = path.join(__dirname, "..");
const ctx = carregar(["tema-paleta.js", "tema.js"]);
const { Tema, TEMA_NEUTROS } = ctx;

T.titulo("Cores");
T.igual(Tema.hsl2hex(...Tema.hex2hsl("#6a4dff")), "#6a4dff", "ida e volta HSL preserva a cor");
T.igual(["#000000", "#ffffff", "#2b2b2b"].map(h => Tema.hsl2hex(...Tema.hex2hsl(h))), ["#000000", "#ffffff", "#2b2b2b"], "preto, branco e cinza");
T.perto(Tema.contraste("#000000", "#ffffff"), 21, 1e-6, "contraste máximo 21:1");
T.perto(Tema.contraste("#777777", "#777777"), 1, 1e-6, "mesma cor 1:1");
T.ok(Tema.contraste("#e6e6e6", "#2b2b2b") > 7 && Tema.contraste("#1f2330", "#f1f2f6") > 7, "temas escuro e claro têm bom contraste de texto");
T.igual(Tema.rgb("#ff8000"), "255,128,0", "rgb em texto");
T.ok(Tema.ehHex("#a1B2c3") && !Tema.ehHex("#abc") && !Tema.ehHex("red") && !Tema.ehHex(5), "validação de hex");

T.titulo("Derivação de neutros");
const escuro = Tema.padrao(), claro = { ...Tema.padrao(), tema: "claro" };
T.igual(Tema.neutro("#262b38", escuro) === Tema.hsl2hex(...Tema.hex2hsl("#262b38")), true, "no escuro o tom não muda");
const sup = Tema.hex2hsl(Tema.neutro("#262b38", claro))[2], txt = Tema.hex2hsl(Tema.neutro("#e6e6e6", claro))[2];
T.ok(sup > .8 && txt < .25, "claro: superfícies escuras ficam claras e o texto claro fica escuro");
T.ok(Tema.hex2hsl(Tema.neutro("#1b1b20", claro))[2] > Tema.hex2hsl(Tema.neutro("#454545", claro))[2], "claro: a ordem relativa das superfícies se mantém (mais escuro → mais claro)");
const pers = Tema.limpar({ tema: "personalizado", custom: { base: "escuro", superficie: "#3a1f5c", contraste: 0 } });
const tint = Tema.hex2hsl(Tema.neutro("#262b38", pers));
T.ok(Math.abs(tint[0] - Tema.hex2hsl("#3a1f5c")[0]) < 2 && tint[1] > .3, "personalizado: a cor das superfícies tinge os neutros");
const txtP = Tema.neutro("#e6e6e6", pers); T.igual(txtP, Tema.hsl2hex(...Tema.hex2hsl("#e6e6e6")), "o tinge não atinge o texto");
const ct = Tema.limpar({ tema: "personalizado", custom: { base: "escuro", contraste: 40 } });
T.ok(Tema.hex2hsl(Tema.neutro("#e6e6e6", ct))[2] >= Tema.hex2hsl("#e6e6e6")[2] && Tema.hex2hsl(Tema.neutro("#1b1b20", ct))[2] < Tema.hex2hsl("#1b1b20")[2], "contraste maior afasta claros e escuros");

T.titulo("CSS gerado");
const cE = Tema.css(escuro, TEMA_NEUTROS), cC = Tema.css(claro, TEMA_NEUTROS);
T.ok(cE.includes("--bg:#2b2b2b") && cE.includes("--ac:#6a4dff") && !cE.includes("--n-"), "escuro: só os tokens (neutros usam o hex original)");
T.ok(cC.includes("--bg:#f1f2f6") && cC.includes("--n-" + TEMA_NEUTROS[0] + ":") && cC.includes("--rgb-w:20,24,40"), "claro: tokens, neutros derivados e sobreposição escura");
T.ok(cE.startsWith(":root:root{"), "especificidade maior que o :root do CSS");
const cx = Tema.limpar({ tema: "personalizado", custom: { cores: { ac: "#ff0000", bg: "#101010" } }, ui: { raio: 6, semMovimento: true } });
const cP = Tema.css(cx, TEMA_NEUTROS);
T.ok(cP.includes("--ac:#ff0000") && cP.includes("--bg:#101010") && cP.includes("--tx:#e6e6e6") && cP.includes("border-radius:6px") && cP.includes("animation-duration"), "personalizado: cores próprias, resto do tema base, cantos e movimento");
T.ok(cP.includes("--rgb-s:16,16,16"), "sobreposições seguem as cores escolhidas");

T.titulo("Validação (arquivo/localStorage)");
T.igual(Tema.limpar("lixo"), Tema.padrao(), "entrada inválida volta ao padrão");
const l = Tema.limpar({ tema: "x", custom: { base: "azul", cores: { bg: "#123456", ac: "vermelho", inventada: "#ffffff" }, superficie: "<script>", contraste: 999, css: "a{}</style><script>x" }, ui: { raio: 99, semMovimento: 1 } });
T.igual([l.tema, l.custom.base, l.custom.cores, l.custom.superficie, l.custom.contraste, l.ui.raio, l.ui.semMovimento], ["escuro", "escuro", { bg: "#123456" }, "", 60, 16, true], "valores inválidos descartados e limitados");
T.ok(!/<\/?style/i.test(l.custom.css), "CSS próprio não fecha a tag <style>");

T.titulo("Integridade da paleta");
const ids = new Set(), usos = new Set();
["css", "js"].forEach(d => fs.readdirSync(path.join(raiz, d)).forEach(f => { if (/\.(css|js)$/.test(f)) for (const m of fs.readFileSync(path.join(raiz, d, f), "utf8").matchAll(/var\(--n-([0-9a-f]{6})\b/g)) usos.add(m[1]); }));
TEMA_NEUTROS.forEach(n => ids.add(n));
T.ok(TEMA_NEUTROS.every(n => /^[0-9a-f]{6}$/.test(n)) && ids.size === TEMA_NEUTROS.length, "lista sem duplicados e só hex de 6 dígitos");
T.ok([...usos].every(n => ids.has(n)), "todo var(--n-…) usado no CSS/JS está na paleta (senão não mudaria com o tema)");
T.ok(usos.size > 100, "o CSS usa a paleta (" + usos.size + " tons)");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
T.ok(html.indexOf("js/tema.js") < html.indexOf('rel="stylesheet"') && html.includes("css/tema.css") && html.includes("js/inicio.js"), "tema carrega antes do CSS (sem piscar); inicio e CSS ligados");

T.titulo("Tela de desenho (desenho-ui)");
const { DesenhoUI } = carregar(["tema-paleta.js", "tema.js", "desenho-ui.js"]);
T.ok(DesenhoUI.CORES.length >= 12 && DesenhoUI.CORES.every(c => Tema.ehHex(c)) && new Set(DesenhoUI.CORES).size === DesenhoUI.CORES.length, "paleta de cores válida e sem repetição");
T.ok(DesenhoUI.PILULA.length === 5 && new Set(DesenhoUI.PILULA.map(p => p[0])).size === 5, "5 ferramentas rápidas distintas");
const ferr = [...html.matchAll(/data-t="([a-z]+)"/g)].map(m => m[1]);
T.ok(DesenhoUI.PILULA.every(p => ferr.includes(p[0]) || p[0] === "text"), "cada ferramenta rápida existe no app");
T.ok(html.includes("css/desenho.css") && html.includes("js/desenho-ui.js"), "index.html liga o CSS e o script");
T.fim("tema_test");
