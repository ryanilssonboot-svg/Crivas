"use strict";
// Mini-asserções: cada teste imprime ✔/✘ por checagem e sai com código 1 se algo falhar.
const fs = require("fs"), path = require("path"), vm = require("vm");
let total = 0, falhas = 0;
const T = {
 ok(cond, msg) { total++; if (cond) console.log("  ✔ " + msg); else { falhas++; console.log("  ✘ " + msg); } },
 igual(a, b, msg) { const ok = JSON.stringify(a) === JSON.stringify(b); T.ok(ok, msg + (ok ? "" : `  [obtido ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}]`)); },
 perto(a, b, tol, msg) { T.ok(Math.abs(a - b) <= tol, msg + (Math.abs(a - b) <= tol ? "" : `  [obtido ${a}, esperado ${b}±${tol}]`)); },
 titulo(t) { console.log("\n" + t); },
 fim(nome) { console.log(`\n${nome}: ${total - falhas}/${total} checagens`); process.exit(falhas ? 1 : 0); }
};
// Carrega arquivos js/*.js do app num contexto isolado (sem DOM) e devolve o contexto. `extra` é injetado como globais.
function carregar(arquivos, extra = {}) {
 const raiz = process.env.CRIVAS_ROOT || path.join(__dirname, "..");
 const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, TextEncoder, TextDecoder, Math, JSON, Promise, Uint8Array, Float64Array, ...extra });
 for (const a of arquivos) {
  const src = fs.readFileSync(path.join(raiz, "js", a), "utf8");
  // class/const de topo não viram propriedades do contexto: exporta explicitamente
  const nomes = [...src.matchAll(/^(?:class|const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  vm.runInContext(src + "\n;" + nomes.map(n => `try{globalThis.${n}=${n}}catch(_){}`).join(";"), ctx, { filename: a });
 }
 return ctx;
}
module.exports = { T, carregar };
