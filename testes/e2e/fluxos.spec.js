// Fluxos principais do Crivas em navegador de verdade: projeto, pincel, balde, degradê, quadros, desfazer/refazer,
// salvar e reabrir .crivas, exportar PNG/GIF/MP4 e atalhos. Não altera o app; bugs achados são listados à parte.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const { abrirApp, autoConfirmar, novoProjeto, tracar, clicarNaTela, opacos, ferramenta, exportar } = require("./ajuda");

test.describe("fluxos principais", () => {
 let erros;
 test.beforeEach(async ({ page }) => { erros = await abrirApp(page); await autoConfirmar(page); });
 test.afterEach(() => { expect(erros, "erros no console").toEqual([]); });

 test("criar projeto de animação", async ({ page }) => {
  await novoProjeto(page, "animation");
  expect(await page.evaluate(() => [W, H, F.length, LM.length])).toEqual([800, 600, 24, 2]);
  await expect(page.locator("#cv")).toBeVisible();
 });

 test("desenhar com o pincel", async ({ page }) => {
  await novoProjeto(page);
  await page.keyboard.press("p");
  await page.evaluate(() => { li = 1; });
  await tracar(page, 100, 100, 400, 300);
  expect(await opacos(page, 0, 1)).toBeGreaterThan(500);
 });

 test("balde de tinta preenche a camada", async ({ page }) => {
  await novoProjeto(page);
  await page.evaluate(() => { li = 1; });
  await page.keyboard.press("b");
  expect(await ferramenta(page)).toBe("fill");
  await clicarNaTela(page, 300, 300);
  expect(await opacos(page, 0, 1)).toBeGreaterThan(400000);   // 800×600 = 480 000 px
 });

 test("degradê", async ({ page }) => {
  await novoProjeto(page);
  await page.evaluate(() => { li = 1; });
  await page.keyboard.press("g");
  expect(await ferramenta(page)).toBe("gradient");
  await tracar(page, 100, 100, 600, 400, 12);
  await page.keyboard.press("Enter");                         // confirma (se o degradê estiver em prévia)
  await page.waitForTimeout(200);
  expect(await opacos(page, 0, 1)).toBeGreaterThan(1000);
 });

 test("adicionar quadros-chave e navegar", async ({ page }) => {
  await novoProjeto(page);
  await page.click("#next"); await page.click("#next");
  expect(await page.evaluate(() => cur)).toBe(2);
  await page.click("#addKey");
  expect(await page.evaluate(() => F[cur].keys[1] || F[cur].keys[0] || Object.keys(F[cur].keys).length > 0)).toBeTruthy();
  await page.click("#first");
  expect(await page.evaluate(() => cur)).toBe(0);
 });

 test("desfazer e refazer (botões e Ctrl+Z)", async ({ page }) => {
  await novoProjeto(page);
  await page.evaluate(() => { li = 1; });
  await tracar(page, 100, 100, 300, 100);
  const depois = await opacos(page, 0, 1); expect(depois).toBeGreaterThan(0);
  await page.click("#undo"); expect(await opacos(page, 0, 1)).toBe(0);
  await page.click("#redo"); expect(await opacos(page, 0, 1)).toBe(depois);
  await page.keyboard.press("Control+z"); expect(await opacos(page, 0, 1)).toBe(0);
  await page.keyboard.press("Control+Shift+z"); expect(await opacos(page, 0, 1)).toBe(depois);
 });

 test("salvar e reabrir .crivas", async ({ page }, info) => {
  await novoProjeto(page);
  await page.evaluate(() => { li = 1; });
  await tracar(page, 100, 100, 300, 200);
  const antes = await opacos(page, 0, 1);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  expect(dl.suggestedFilename()).toMatch(/\.crivas$/);
  const arq = info.outputPath("salvo.crivas"); await dl.saveAs(arq);
  expect(fs.statSync(arq).size).toBeGreaterThan(100);
  await page.reload(); await page.waitForSelector("#homeOpenProject");
  await page.setInputFiles("#fileOpen", arq); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [W, H, F.length])).toEqual([800, 600, 24]);
  expect(await opacos(page, 0, 1)).toBe(antes);
 });

 test("exportar PNG", async ({ page }) => {
  await novoProjeto(page);
  const dl = await exportar(page, "img-png");
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  const buf = fs.readFileSync(await dl.path());
  expect(buf.subarray(1, 4).toString()).toBe("PNG");
  expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([800, 600]);
 });

 test("exportar GIF", async ({ page }) => {
  await novoProjeto(page);
  await page.fill("#expAte", "3");
  const dl = await exportar(page, "gif");
  expect(dl.suggestedFilename()).toMatch(/\.gif$/);
  expect(fs.readFileSync(await dl.path()).subarray(0, 3).toString()).toBe("GIF");
 });

 test("exportar MP4 (se o navegador tem codificador H.264)", async ({ page }) => {
  await novoProjeto(page);
  const ok = await page.evaluate(async () => typeof VideoEncoder !== "undefined" && (await VideoEncoder.isConfigSupported({ codec: "avc1.640028", width: 800, height: 600 })).supported);
  test.skip(!ok, "este navegador não tem codificador H.264 por WebCodecs");
  await page.fill("#expAte", "5");
  const dl = await exportar(page, "mp4");
  expect(dl.suggestedFilename()).toMatch(/\.mp4$/);
  expect(fs.readFileSync(await dl.path()).subarray(4, 8).toString()).toBe("ftyp");
 });

 test("atalhos de teclado", async ({ page }) => {
  await novoProjeto(page);
  const mapa = { p: "brush", n: "pencil", e: "eraser", l: "line", r: "rectangle", c: "circle", b: "fill", s: "picker", g: "gradient", j: "bone", v: "move", h: "hand" };
  for (const [tecla, nome] of Object.entries(mapa)) { await page.keyboard.press(tecla); expect(await ferramenta(page), `tecla ${tecla}`).toBe(nome); }
  await page.keyboard.press("ArrowRight"); expect(await page.evaluate(() => cur)).toBe(1);
  await page.keyboard.press("ArrowLeft"); expect(await page.evaluate(() => cur)).toBe(0);
  await page.keyboard.press("p");
  await page.keyboard.down("Space"); expect(await ferramenta(page)).toBe("hand");   // espaço = mão enquanto segurado
  await page.keyboard.up("Space"); expect(await ferramenta(page)).toBe("brush");
 });
});
