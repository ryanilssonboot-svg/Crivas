"use strict";
// Smoke test sem dependências externas: garante que o editor de vídeo é carregável
// como módulo clássico e expõe um estado inicial independente do editor de quadros.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const raiz = process.env.CRIVAS_ROOT || path.join(__dirname, "..");
const arquivo = path.join(raiz, "js", "video-editor.js");
const indexedDBFake = { open() { return {}; } };
const windowFake = { indexedDB: indexedDBFake };
const contexto = {
 window: windowFake,
 document: { addEventListener() {} },
 indexedDB: indexedDBFake,
 showWorkspace() {},
 currentWorkspace: "animation",
 currentProjectName: "Projeto de teste",
 hasUnsavedChanges: false,
 crypto: require("crypto").webcrypto,
 Blob, URL, setTimeout, clearTimeout, requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
 performance: { now: () => 0 }, console
};
vm.runInNewContext(fs.readFileSync(arquivo, "utf8"), contexto, { filename: arquivo });
const api = windowFake.CrivasVideo;
assert.ok(api, "CrivasVideo deve ser exposto no navegador");
const state = api.state;
assert.strictEqual(state.version, 1, "versão do projeto audiovisual");
assert.strictEqual(state.width, 1920, "resolução inicial Full HD horizontal");
assert.strictEqual(state.height, 1080, "altura inicial Full HD horizontal");
assert.strictEqual(state.tracks.length, 4, "quatro faixas iniciais");
assert.deepStrictEqual(Array.from(state.tracks, t => t.type), ["visual", "visual", "text", "audio"]);
assert.strictEqual(state.clips.length, 0, "timeline inicia vazia");
assert.strictEqual(api.duration, 0, "duração inicial é zero");
console.log("✔ video_editor_test: módulo e estado inicial independentes");
