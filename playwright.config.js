// Testes de ponta a ponta no navegador (Chromium, Firefox e WebKit). Serve a pasta com scripts/servidor.js, sem tocar no app.
const { defineConfig, devices } = require("@playwright/test");
module.exports = defineConfig({
 testDir: "./testes/e2e",
 timeout: 90_000,
 expect: { timeout: 10_000 },
 fullyParallel: false,
 workers: process.env.CI ? 1 : 2,
 retries: process.env.CI ? 1 : 0,
 reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
 outputDir: "test-results",                                      // capturas de tela, vídeo e trace de quem falhou ficam aqui
 use: { baseURL: "http://localhost:8777", viewport: { width: 1300, height: 800 }, acceptDownloads: true, screenshot: "only-on-failure", trace: "retain-on-failure", video: "retain-on-failure" },
 webServer: { command: "node scripts/servidor.js 8777", url: "http://localhost:8777/index.html", reuseExistingServer: !process.env.CI, timeout: 30_000 },
 projects: [
  { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1300, height: 800 }, launchOptions: { args: ["--enable-features=WebCodecs"] } } },
  { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1300, height: 800 } } },
  { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1300, height: 800 } } }
 ]
});
