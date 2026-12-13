// Servidor estático mínimo para os testes (só lê a pasta do projeto; não altera o app). Uso: node scripts/servidor.js [porta]
const http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, ".."), PORTA = +process.argv[2] || 8777;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain" };
http.createServer((req, res) => {
 let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
 const f = path.join(RAIZ, p);
 if (!f.startsWith(RAIZ) || /node_modules|\.git|test/.test(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("nao encontrado"); }
 res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORTA, () => console.log("Crivas em http://localhost:" + PORTA));
