// Tamanho de tela configurável (1.1) em navegador de verdade.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const { abrirApp, autoConfirmar, novoProjeto, tracar, opacos, exportar, FIXTURE_ANTIGO } = require("./ajuda");

test.describe("tamanho de tela", () => {
 let erros;
 test.beforeEach(async ({ page }) => { erros = await abrirApp(page); await autoConfirmar(page); });
 test.afterEach(() => { expect(erros, "erros no console").toEqual([]); });

 test("projeto antigo (1.1.10, 800×600) abre normalmente", async ({ page }) => {
  await page.setInputFiles("#fileOpen", FIXTURE_ANTIGO); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [W, H, F.length, LM.length, currentProjectName])).toEqual([800, 600, 24, 3, "Projeto antigo"]);
 });

 test("criar em 4K, desenhar e exportar PNG", async ({ page }) => {
  await novoProjeto(page, "animation", "4k");
  expect(await page.evaluate(() => [W, H, cv.width, cv.height])).toEqual([3840, 2160, 3840, 2160]);
  await page.evaluate(() => { li = 1; });
  await tracar(page, 300, 300, 1500, 900, 20);
  expect(await opacos(page, 0, 1)).toBeGreaterThan(1000);
  const dl = await exportar(page, "img-png");
  const buf = fs.readFileSync(await dl.path());
  expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([3840, 2160]);
 });

 test("criar em 4K e exportar MP4 (se o navegador suporta)", async ({ page }) => {
  await novoProjeto(page, "animation", "4k");
  const ok = await page.evaluate(async () => typeof VideoEncoder !== "undefined" && !!(await Video.escolherCodec("mp4", 3840, 2160, 12)));
  test.skip(!ok, "este navegador não codifica H.264 em 4K");
  await page.fill("#expAte", "3");
  const dl = await exportar(page, "mp4");
  const buf = fs.readFileSync(await dl.path());
  expect(buf.subarray(4, 8).toString()).toBe("ftyp");
  expect(buf.length).toBeGreaterThan(1000);
 });

 test("tamanho personalizado fora dos limites é recusado", async ({ page }) => {
  await page.click("#homeCreateProject");
  await page.selectOption("#telaPreset", "custom");
  await page.fill("#telaW", "5000");
  await page.click("[data-new-workspace=drawing]");
  await expect(page.locator("#telaMemo")).toContainText("entre 64 e 4096");
  expect(await page.evaluate(() => [W, H])).toEqual([800, 600]);
 });

 test("redimensionar a tela de um projeto aberto", async ({ page }) => {
  await novoProjeto(page);
  await page.evaluate(() => { li = 1; });
  await tracar(page, 100, 100, 200, 100);
  await page.click("#resizeCanvasBtn");
  await page.fill("#resW", "1000"); await page.fill("#resH", "800");
  await page.click("#resizeAnchors [data-a=nw]");
  await page.click("#resApply");
  await page.waitForFunction(() => W === 1000 && H === 800, null, { timeout: 15_000 });
  expect(await opacos(page, 0, 1)).toBeGreaterThan(100);
 });
});
