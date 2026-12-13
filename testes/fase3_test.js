// Lógica pura da Fase 3: easing, interpolação, trilhas, loop, câmera e áudio (picos, recorte, WAV, validação).
const { T, carregar } = require("./util");
const ctx = carregar(["seguranca.js", "trilhas.js", "audio-proj.js"]);
const { Trilhas, AudioProj } = ctx;
const K = (q, o = {}) => ({ q, x: 0, y: 0, s: 100, r: 0, o: 100, e: "linear", ...o });

T.titulo("Trilhas.ease");
T.perto(Trilhas.ease("linear", .3), .3, 1e-9, "linear");
T.perto(Trilhas.ease("in", .5), .25, 1e-9, "entrada acelera (u²)");
T.perto(Trilhas.ease("out", .5), .75, 1e-9, "saída freia");
T.perto(Trilhas.ease("inout", .5), .5, 1e-9, "suave passa pelo meio");
T.perto(Trilhas.ease("inout", .25), .15625, 1e-9, "suave começa devagar");
T.perto(Trilhas.ease([.33, .33, .67, .67], .5), .5, .02, "Bézier linear ≈ identidade");
T.ok(Trilhas.ease([.9, 0, 1, .1], .5) < .15, "Bézier 'dura' começa devagar");
T.igual([Trilhas.ease("in", -1), Trilhas.ease("in", 5)], [0, 1], "u fora de 0–1 é limitado");
T.igual(Trilhas.ease("qualquer", .4), .4, "nome desconhecido vira linear");

T.titulo("Trilhas.valor");
T.igual(Trilhas.valor([], 7), { x: 0, y: 0, s: 100, r: 0, o: 100 }, "sem chaves: identidade");
const L = [K(0, { x: 0 }), K(10, { x: 100, s: 200, r: 90, o: 0 }), K(20, { x: 100 })];
T.igual(Trilhas.valor(L, -3).x, 0, "antes da primeira chave: valor da primeira");
T.igual(Trilhas.valor(L, 50).x, 100, "depois da última: valor da última");
T.perto(Trilhas.valor(L, 5).x, 50, 1e-9, "meio do trecho (linear)");
T.igual([Trilhas.valor(L, 5).s, Trilhas.valor(L, 5).r, Trilhas.valor(L, 5).o], [150, 45, 50], "escala, rotação e opacidade interpoladas");
T.igual(Trilhas.valor(L, 10).x, 100, "exatamente na chave");
T.igual(Trilhas.valor(L, 15).x, 100, "trecho constante entre chaves iguais");
const E = [K(0, { x: 0, e: "in" }), K(10, { x: 100 })];
T.perto(Trilhas.valor(E, 5).x, 25, 1e-9, "a curva da chave de saída vale até a próxima");
T.ok(Trilhas.ehIdentidade(Trilhas.valor([], 0)) && !Trilhas.ehIdentidade({ x: 1, y: 0, s: 100, r: 0, o: 100 }), "ehIdentidade");

T.titulo("Trilhas.inserir / remover / apagarCamada");
let l = [];
Trilhas.inserir(l, K(10)); Trilhas.inserir(l, K(2)); Trilhas.inserir(l, K(10, { x: 5 }));
T.igual(l.map(k => k.q), [2, 10], "mantém ordenado e sem duplicar quadro");
T.igual(l[1].x, 5, "chave repetida substitui a anterior");
Trilhas.remover(l, 2); T.igual(l.map(k => k.q), [10], "remover");
Trilhas.dados = Trilhas.limpar({ cam: { 1: [K(0)], 2: [K(1)], 3: [K(2)] } });
Trilhas.apagarCamada(2);
T.igual(Object.keys(Trilhas.dados.cam).map(Number).sort(), [1, 2], "apagar a camada 2 desce a 3 para 2");
T.igual(Trilhas.dados.cam[2][0].q, 2, "a trilha da camada 3 virou a da 2");

T.titulo("Trilhas.proximo (loop)");
Trilhas.dados = Trilhas.limpar(null);
T.igual([Trilhas.proximo(0, 5), Trilhas.proximo(5, 5)], [1, 0], "sem intervalo: percorre tudo e volta ao 0");
Trilhas.dados = Trilhas.limpar({ laco: { on: true, de: 2, ate: 4 } });
T.igual([Trilhas.proximo(2, 9), Trilhas.proximo(3, 9), Trilhas.proximo(4, 9), Trilhas.proximo(0, 9), Trilhas.proximo(8, 9)], [3, 4, 2, 2, 2], "com intervalo: repete só de 2 a 4");
T.ok(!Trilhas.limpar({ laco: { on: true, de: 5, ate: 3 } }).laco.on, "intervalo invertido fica desligado");

T.titulo("Trilhas.limpar (validação)");
const sujo = Trilhas.limpar({ cam: { 1: [{ q: 3.7, x: 1e12, s: -50, o: 900, e: "lixo" }, null, { q: "a" }], x: [K(0)], 500: [K(0)] }, camera: [{ q: 2, e: [5, 5, "x", 1] }, K(1, { e: [.2, .1, .8, .9] })] });
T.igual(Object.keys(sujo.cam), ["1"], "camadas inválidas (não numéricas, ≥200) descartadas");
const k4 = sujo.cam[1].find(k => k.q === 4);
T.igual([k4.x, k4.s, k4.o, k4.e], [1e5, 1, 100, "linear"], "q arredondado; números limitados; curva inválida vira linear");
T.igual(sujo.cam[1].length, 2, "chaves válidas mantidas, nulas descartadas");
T.igual(sujo.camera.map(k => k.q), [1, 2], "câmera ordenada");
T.ok(Array.isArray(sujo.camera[0].e) && sujo.camera[0].e[0] === .2, "curva Bézier válida mantida");
T.igual(Trilhas.limpar("lixo"), { cam: {}, camera: [], laco: { on: false, de: 0, ate: 0 } }, "entrada inválida (projeto antigo) = vazio");

T.titulo("AudioProj: picos, recorte e WAV");
const onda = new Float32Array([0, .5, -1, .25, 0, 0, .1, -.1]);
T.igual(AudioProj.picos(onda, 4), [.5, 1, 0, Math.fround(.1)], "picos por faixa (valor absoluto máximo)");
T.igual(AudioProj.picos(new Float32Array(0), 3), [0, 0, 0], "áudio vazio não quebra");
const c1 = new Float32Array([1, 2, 3, 4]);
T.igual(Array.from(AudioProj.recortar([c1], 4, .5, 1.5)[0]), [0, 0, 1, 2, 3, 4], "offset positivo atrasa o áudio (silêncio no início)");
T.igual(Array.from(AudioProj.recortar([c1], 4, -.5, 1)[0]), [3, 4, 0, 0], "offset negativo corta o começo");
T.igual(AudioProj.recortar([c1, c1], 4, 0, 0).map(c => c.length), [0, 0], "duração 0");
const wav = AudioProj.paraWav([new Float32Array([0, 1, -1]), new Float32Array([.5, .5, .5])], 8000);
const dv = new DataView(wav.buffer);
T.igual([String.fromCharCode(...wav.slice(0, 4)), String.fromCharCode(...wav.slice(8, 12)), dv.getUint16(22, true), dv.getUint32(24, true), dv.getUint16(34, true), dv.getUint32(40, true), wav.length], ["RIFF", "WAVE", 2, 8000, 16, 12, 56], "cabeçalho WAV (estéreo, 8 kHz, 16 bits, 3 amostras)");
T.igual([dv.getInt16(44, true), dv.getInt16(48, true), dv.getInt16(52, true)], [0, 32767, -32768], "amostras convertidas para PCM16 (canal 1)");

T.titulo("AudioProj.limpar e projeto");
T.igual(AudioProj.limpar({ ref: "img/aud_abc123.png", nome: "x", offset: 1e9, vol: 5, mudo: 1 }), { ref: "img/aud_abc123.png", nome: "x", offset: 3600, vol: 1, mudo: true }, "limita offset e volume");
T.ok(AudioProj.limpar({ ref: "../../etc/passwd" }) === null && AudioProj.limpar({ ref: "img/abc.png" }) === null && AudioProj.limpar(null) === null, "referências suspeitas ou antigas são rejeitadas");
const reg = {}, blobs = new Map(); AudioProj.est.blob = { fake: 1 }; AudioProj.est.nome = "som"; AudioProj.empacotar(reg, blobs);
T.ok(/^img\/aud_[a-z0-9]+\.png$/.test(reg.audio.ref) && blobs.size === 1, "empacotar usa o mesmo mecanismo das imagens");
AudioProj.est.blob = null; const reg2 = {}; AudioProj.empacotar(reg2, new Map());
T.ok(!("audio" in reg2), "sem áudio, nada é gravado (projeto continua igual)");
const proj = ctx.sanitizarProjeto({ frames: [{ L: [], keys: [] }], meta: [{ n: "a" }, { n: "b" }], xf: { camera: [K(0)] }, audio: { ref: "img/aud_abcd.png" } });
T.ok(proj.xf && proj.audio, "o sanitizador do projeto preserva xf e audio (validados ao carregar)");

T.fim("fase3_test");
