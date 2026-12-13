// Funções comuns dos testes e2e. Só usa a interface (cliques, teclado, mouse) e leituras do estado via page.evaluate.
const path = require("path");
const FIXTURE_ANTIGO = path.join(__dirname, "..", "fixtures", "projeto-antigo-800x600.crivas");

async function abrirApp(page) {
 const erros = [];
 page.on("pageerror", e => erros.push("PAGEERR: " + e.message));
 page.on("console", m => { if (m.type() === "error") erros.push("console.error: " + m.text()); });
 await page.goto("/index.html");
 await page.waitForSelector("#homeCreateProject");
 return erros;
}
// Aceita automaticamente as janelas de confirmação do próprio app (Aviso.confirmar)
const autoConfirmar = page => page.evaluate(() => { if (!window.__ac) window.__ac = setInterval(() => { const b = document.querySelector(".ux-confirm-box .kr-btn:last-child"); if (b) b.click(); }, 40); });
async function novoProjeto(page, espaco = "animation", predefinicao) {
 await page.click("#homeCreateProject");
 if (predefinicao) await page.selectOption("#telaPreset", predefinicao);
 await page.click(`[data-new-workspace=${espaco}]`);
 await page.waitForFunction(() => document.getElementById("new-project-modal") ? !document.getElementById("new-project-modal").classList.contains("open") : true);
 await page.waitForTimeout(300);
}
async function tracar(page, x0, y0, x1, y1, passos = 10) {
 const box = await page.locator("#cv").boundingBox(), ex = box.width / (await page.evaluate(() => W)), ey = box.height / (await page.evaluate(() => H));
 await page.mouse.move(box.x + x0 * ex, box.y + y0 * ey); await page.mouse.down();
 await page.mouse.move(box.x + x1 * ex, box.y + y1 * ey, { steps: passos }); await page.mouse.up();
}
async function clicarNaTela(page, x, y) {
 const box = await page.locator("#cv").boundingBox(), ex = box.width / (await page.evaluate(() => W)), ey = box.height / (await page.evaluate(() => H));
 await page.mouse.click(box.x + x * ex, box.y + y * ey);
}
// Pixels opacos da célula efetiva do quadro i na camada l
const opacos = (page, i, l) => page.evaluate(([i, l]) => { const c = getEffectiveCanvas(i, l), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++; return n; }, [i, l]);
const ferramenta = page => page.evaluate(() => tool);
async function exportar(page, formato, resolucao) {
 await page.click("#openExport"); await page.selectOption("#expFormat", formato);
 if (resolucao) await page.selectOption("#expRes", resolucao);
 const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 80_000 }), page.click("#startExport")]);
 return dl;
}
module.exports = { abrirApp, autoConfirmar, novoProjeto, tracar, clicarNaTela, opacos, ferramenta, exportar, FIXTURE_ANTIGO };
