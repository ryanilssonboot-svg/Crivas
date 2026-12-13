// Gera/confere sw.js: lista de arquivos do app + versão (package.json + hash do conteúdo).
// Uso:  node scripts/gerar-sw.js          → reescreve sw.js
//       node scripts/gerar-sw.js --checar → só confere (sai com erro se estiver desatualizado)
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const raiz = path.join(__dirname, "..");
const lista = (dir, ext) => fs.existsSync(path.join(raiz, dir)) ? fs.readdirSync(path.join(raiz, dir)).filter(f => f.endsWith(ext)).sort().map(f => `${dir}/${f}`) : [];
function gerar() {
 const arquivos = ["./", "index.html", "manifest.webmanifest", ...lista("css", ".css"), ...lista("js", ".js"), ...lista("icons", ".png")];
 const h = crypto.createHash("sha1");
 arquivos.filter(a => a !== "./").forEach(a => { h.update(a); h.update(fs.readFileSync(path.join(raiz, a))); });
 const versao = `${JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")).version}-${h.digest("hex").slice(0, 8)}`;
 const modelo = fs.readFileSync(path.join(__dirname, "sw-modelo.js"), "utf8");
 return { arquivos, versao, texto: modelo.replace("__VERSAO__", versao).replace("__ARQUIVOS__", arquivos.map(a => JSON.stringify(a)).join(",\n  ")) };
}
if (require.main === module) {
 const g = gerar(), alvo = path.join(raiz, "sw.js");
 if (process.argv.includes("--checar")) {
  const atual = fs.existsSync(alvo) ? fs.readFileSync(alvo, "utf8") : "";
  if (atual !== g.texto) { console.error("sw.js desatualizado: rode  node scripts/gerar-sw.js"); process.exit(1); }
  console.log("sw.js em dia (" + g.versao + ")");
 } else { fs.writeFileSync(alvo, g.texto); console.log("sw.js gerado:", g.versao, "—", g.arquivos.length, "arquivos"); }
}
module.exports = { gerar };
