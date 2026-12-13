// Roda um grupo de testes Node: logica (sem dependências), jsdom (app real com canvas de verdade) ou legado (Playwright, scripts antigos)
const { spawnSync } = require("child_process"), path = require("path");
const GRUPOS = {
 logica: ["tela_logica_test", "tela_limites_test", "tela_migrar_test", "camadas_corte_test", "fase2_test", "fase3_test", "fase4_test", "tema_test", "rig_anim_core_test", "video_editor_test"],
 jsdom: ["tela_projeto_antigo_test", "tela_4k_test", "tela_redimensionar_test", "tela_ui_test"],
 legado: ["zip_test", "gif_test", "video_test", "exp_test", "flow_test", "legacy_test", "mem_test", "sel_test", "sim_test", "ux_test", "compat_11_test", "v11_test", "stress_test"]
};
const g = process.argv[2], lista = GRUPOS[g];
if (!lista) { console.error("grupo: " + Object.keys(GRUPOS).join(" | ")); process.exit(2); }
let falhas = 0;
for (const t of lista) {
 const r = spawnSync(process.execPath, [path.join(__dirname, "..", "testes", t + ".js")], { encoding: "utf8", timeout: 240_000, env: { ...process.env, CRIVAS_ROOT: path.join(__dirname, "..") } });
 const ok = r.status === 0; if (!ok) falhas++;
 console.log(`${ok ? "✔" : "✘"} ${t}`); if (!ok) console.log((r.stdout || "").split("\n").filter(l => !l.includes("✔")).slice(-25).join("\n") + (r.stderr || ""));
}
console.log(falhas ? `\n${falhas} teste(s) falharam` : `\ngrupo ${g}: tudo ok`); process.exit(falhas ? 1 : 0);
