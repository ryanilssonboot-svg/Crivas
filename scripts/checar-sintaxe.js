// node --check em todos os .js do projeto (exceto node_modules)
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const raiz = path.join(__dirname, ".."); let n = 0, ruins = 0;
(function varrer(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
 if (["node_modules", ".git", "test-results", "playwright-report"].includes(e.name)) continue;
 const p = path.join(d, e.name);
 if (e.isDirectory()) varrer(p);
 else if (e.name.endsWith(".js")) { n++; try { execFileSync(process.execPath, ["--check", p], { stdio: "pipe" }); } catch (err) { ruins++; console.error("✘ " + path.relative(raiz, p) + "\n" + err.stderr); } }
} })(raiz);
console.log(ruins ? `${ruins} arquivo(s) com erro de sintaxe` : `node --check: ${n} arquivos JS ok`); process.exit(ruins ? 1 : 0);
