// Memoria.ajustar (teto/janela por tamanho de tela) e níveis de codec por tamanho:
// Video.candidatosH264, Video.codecVp9 e Video.escolherCodec com um VideoEncoder simulado que respeita os níveis.
const { T, carregar } = require("./util");
const ctx = carregar(["tela.js", "memoria.js", "video.js"]);
const { Memoria, Video, Tela } = ctx;

T.titulo("Memoria.ajustar");
Memoria.agendarLimpeza = () => {};                     // evita disparar a limpeza real (não há quadros aqui)
T.ok(Memoria.TETO === 120 && Memoria.JANELA === 8, "valores iniciais iguais aos de sempre (120 / janela 8)");
Memoria.ajustar(800, 600, false);
T.ok(Memoria.TETO === 120 && Memoria.JANELA === 8, "800×600 desktop: nada muda");
Memoria.ajustar(800, 600, true);
T.ok(Memoria.TETO === 48 && Memoria.JANELA === 4, "800×600 toque: 48 / janela 4");
Memoria.ajustar(3840, 2160, false);
T.ok(Memoria.TETO < 20 && Memoria.JANELA <= 3, `4K desktop encolhe: teto ${Memoria.TETO}, janela ${Memoria.JANELA}`);
T.ok(Memoria.TETO * Tela.bytesCelula(3840, 2160) <= 520e6, "4K: células residentes ≤ orçamento");
Memoria.ajustar(4096, 4096, true);
T.ok(Memoria.TETO === 6 && Memoria.JANELA === 2, "4096² em toque: mínimo seguro (6 células, janela 2)");
Memoria.ajustar(800, 600, false);
T.ok(Memoria.TETO === 120, "volta ao normal ao trocar de tamanho");

T.titulo("Video.candidatosH264");
const lista = (w, h) => Video.candidatosH264(w, h);
T.igual(lista(640, 360), ["avc1.640028", "avc1.42001f", "avc1.420028", "avc1.420032"], "pequeno: lista idêntica à de antes (inclui nível 3.1)");
T.igual(lista(1280, 720), ["avc1.640028", "avc1.42001f", "avc1.420028", "avc1.420032"], "720p: igual a antes");
T.igual(lista(1920, 1080), ["avc1.640028", "avc1.420028", "avc1.420032"], "1080p: igual a antes (sem nível 3.1)");
T.ok(lista(3840, 2160)[0] === "avc1.640033", "4K começa no High nível 5.1");
T.ok(lista(3840, 2160).every(c => /^avc1\.[0-9a-f]{6}$/.test(c)), "4K: cadeias de codec bem formadas");
T.ok(lista(4096, 2304).every(c => /33$|34$/.test(c)), "4096×2304 ainda cabe no nível 5.1/5.2");
T.ok(lista(7680, 4320)[0] === "avc1.64003c", "8K usa o nível 6.0");
T.ok(lista(2048, 1080)[0] === "avc1.640033", "2048×1080 (8704 macroblocos) passa do nível 4.0 → 5.1");

T.titulo("Video.codecVp9");
T.igual([Video.codecVp9(640 * 360), Video.codecVp9(1920 * 1080), Video.codecVp9(3840 * 2160), Video.codecVp9(7680 * 4320)],
 ["vp09.00.31.08", "vp09.00.41.08", "vp09.00.50.08", "vp09.00.60.08"], "níveis do VP9 sobem com o tamanho");

T.titulo("Video.escolherCodec com codificador simulado (regras de nível do H.264)");
const MAXMB = { 0x1f: 3600, 0x28: 8192, 0x29: 8192, 0x2a: 8704, 0x32: 22080, 0x33: 36864, 0x34: 36864, 0x3c: 139264, 0x3d: 139264, 0x3e: 139264 };
ctx.VideoEncoder = { async isConfigSupported(cfg) {
 const m = /^avc1\.([0-9a-f]{2})00([0-9a-f]{2})$/.exec(cfg.codec); if (!m) return { supported: /^vp0?9|vp8/.test(cfg.codec) };
 const mb = Math.ceil(cfg.width / 16) * Math.ceil(cfg.height / 16);
 return { supported: mb <= (MAXMB[parseInt(m[2], 16)] || 0), config: cfg };
} };
(async () => {
 for (const [w, h, nome] of [[1280, 720, "720p"], [1920, 1080, "1080p"], [3840, 2160, "4K"], [4096, 2160, "4K DCI"], [7680, 4320, "8K"]]) {
  const e = await Video.escolherCodec("mp4", w, h, 12);
  T.ok(e && e.tipo === "h264", `${nome}: um codec H.264 é aceito (${e && e.cfg.codec})`);
 }
 // prova de que a regra antiga NÃO servia para 4K: só níveis ≤ 5.0 não comportam 3840×2160
 const antigas = ["avc1.640028", "avc1.420028", "avc1.420032"];
 const aceitas = [];
 for (const c of antigas) if ((await ctx.VideoEncoder.isConfigSupported({ codec: c, width: 3840, height: 2160 })).supported) aceitas.push(c);
 T.ok(aceitas.length === 0, "a lista antiga de codecs não conseguiria codificar 4K (nenhum aceito)");
 const e = await Video.escolherCodec("mp4", 3840, 2160, 12);
 T.ok(e.cfg.bitrate <= 8e7 && e.cfg.bitrate >= 2.5e6, "bitrate limitado a 80 Mbps (" + Math.round(e.cfg.bitrate / 1e6) + " Mbps a 12 fps)");
 const w = await Video.escolherCodec("webm", 3840, 2160, 12);
 T.ok(w && w.tipo === "V_VP9" && /^vp09\.00\.50/.test(w.cfg.codec), "WebM 4K usa VP9 nível 5.0");
 T.fim("tela_limites_test");
})();
