"use strict";
/* =====================================================================
   audio-proj.js — Áudio na linha do tempo.
   · Importar MP3/WAV/OGG (até 30 MB), forma de onda na linha do tempo, tocar junto
     com a reprodução e fazer scrubbing com som (arrastar o quadro atual).
   · Deslocamento (s), volume e silenciar. Guardado no .crivas (como "img/aud_….png",
     aproveitando o empacotamento e o autosave) e no autosave do navegador.
   · Exportar o trecho do projeto como WAV. NÃO entra ainda no MP4/WebM exportado:
     una o WAV ao vídeo num editor.
   ===================================================================== */
class AudioProj {
 static est = { id: null, blob: null, buf: null, nome: "", offset: 0, vol: 1, mudo: false, scrub: true };
 static ctx = null; static gain = null; static src = null; static t0 = 0; static tSeg = 0;
 static MAXMB = 30;

 /* ---------- puras ---------- */
 // Picos (0–1) de `n` faixas iguais de um canal.
 static picos(dados, n) {
  const out = new Array(n).fill(0), tam = dados.length / n;
  for (let i = 0; i < n; i++) { let m = 0; const a = Math.floor(i * tam), b = Math.min(dados.length, Math.floor((i + 1) * tam) || a + 1); for (let k = a; k < b; k++) { const v = Math.abs(dados[k]); if (v > m) m = v; } out[i] = Math.min(1, m); }
  return out;
 }
 // Trecho [0, duracao] do projeto: o áudio começa em `offset` s (pode ser negativo: corta o começo).
 static recortar(canais, taxa, offset, duracao) {
  const n = Math.max(0, Math.round(duracao * taxa)), ini = Math.round(offset * taxa);
  return canais.map(c => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const j = i - ini; if (j >= 0 && j < c.length) o[i] = c[j]; } return o; });
 }
 // WAV PCM 16 bits.
 static paraWav(canais, taxa) {
  const nc = canais.length, n = nc ? canais[0].length : 0, buf = new ArrayBuffer(44 + n * nc * 2), v = new DataView(buf);
  const txt = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, "RIFF"); v.setUint32(4, 36 + n * nc * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
  v.setUint32(24, taxa, true); v.setUint32(28, taxa * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, n * nc * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, canais[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Uint8Array(buf);
 }
 static limpar(a) {
  if (!a || typeof a !== "object" || typeof a.ref !== "string" || !/^img\/aud_[A-Za-z0-9_-]{4,64}\.png$/.test(a.ref)) return null;
  const n = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return { ref: a.ref, nome: String(a.nome || "áudio").slice(0, 80), offset: n(a.offset, -3600, 3600, 0), vol: n(a.vol, 0, 1, 1), mudo: !!a.mudo };
 }

 /* ---------- projeto ---------- */
 static empacotar(registro, blobs) {
  const e = AudioProj.est; if (!e.blob) return;
  if (!e.id) e.id = "aud_" + Math.random().toString(36).slice(2, 10);
  blobs.set(e.id, e.blob);
  registro.audio = { ref: `img/${e.id}.png`, nome: e.nome, offset: e.offset, vol: e.vol, mudo: e.mudo };
 }
 static async carregar(a, resolver) {
  AudioProj.parar();
  const e = AudioProj.est; e.id = e.blob = e.buf = null; e.nome = ""; e.offset = 0; e.vol = 1; e.mudo = false;
  const d = AudioProj.limpar(a);
  if (d && resolver) {
   try {
    const b = await resolver(d.ref);
    if (b) { e.blob = b; e.id = d.ref.slice(4, -4); e.nome = d.nome; e.offset = d.offset; e.vol = d.vol; e.mudo = d.mudo; await AudioProj._decodificar(); }
   } catch (_) { e.blob = e.buf = null; }
  }
  AudioProj.atualizarUI();
 }

 /* ---------- áudio ---------- */
 static _ctx() {
  if (!AudioProj.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AudioProj.ctx = new C(); AudioProj.gain = AudioProj.ctx.createGain(); AudioProj.gain.connect(AudioProj.ctx.destination); }
  if (AudioProj.ctx.state === "suspended") AudioProj.ctx.resume();
  return AudioProj.ctx;
 }
 static async _decodificar() {
  const c = AudioProj._ctx(); if (!c || !AudioProj.est.blob) return;
  AudioProj.est.buf = await c.decodeAudioData(await AudioProj.est.blob.arrayBuffer());
 }
 static async importar(arquivo) {
  if (arquivo.size > AudioProj.MAXMB * 1048576) { setStatus(`● Áudio grande demais (máx. ${AudioProj.MAXMB} MB)`, "#e5484d"); return; }
  const e = AudioProj.est, antes = { ...e };
  try {
   e.blob = arquivo; e.buf = null; e.id = null; e.nome = (arquivo.name || "áudio").slice(0, 80); await AudioProj._decodificar();
   if (!e.buf) throw new Error("sem decodificador");
   setStatus(`● Áudio importado (${e.buf.duration.toFixed(1)} s)`, "#7ec699"); triggerAutoSave();
  } catch (_) { Object.assign(e, antes); setStatus("● Não foi possível ler este áudio", "#e5484d"); }
  AudioProj.atualizarUI(); render();
 }
 static remover() { AudioProj.parar(); const e = AudioProj.est; e.blob = e.buf = e.id = null; e.nome = ""; AudioProj.atualizarUI(); render(); triggerAutoSave(); }
 static parar() { try { if (AudioProj.src) { AudioProj.src.onended = null; AudioProj.src.stop(); } } catch (_) {} AudioProj.src = null; }
 // Toca a partir do instante `tSeg` do projeto (dur: só um trecho curto, para o scrubbing).
 static tocar(tSeg, dur) {
  const e = AudioProj.est, c = AudioProj._ctx();
  AudioProj.parar();
  if (!c || !e.buf || e.mudo) return;
  const off = Math.max(0, tSeg - e.offset); if (off >= e.buf.duration) return;
  const s = c.createBufferSource(); s.buffer = e.buf; s.connect(AudioProj.gain); AudioProj.gain.gain.value = e.vol;
  const quando = c.currentTime + Math.max(0, e.offset - tSeg);
  if (dur) s.start(quando, off, dur); else s.start(quando, off);
  AudioProj.src = s; AudioProj.t0 = c.currentTime; AudioProj.tSeg = tSeg;
 }
 // WAV do trecho do projeto (começa em 0, respeita deslocamento e volume); null se não há áudio.
 static wavBlob() {
  const e = AudioProj.est; if (!e.buf) return null;
  let ult = 0; F.forEach((f, i) => { if (f.keys.some(Boolean)) ult = i; });
  const canais = []; for (let i = 0; i < e.buf.numberOfChannels; i++) canais.push(e.buf.getChannelData(i));
  const rec = AudioProj.recortar(canais, e.buf.sampleRate, e.offset, (ult + 1) / S.fps).map(c => { if (e.vol !== 1) for (let i = 0; i < c.length; i++) c[i] *= e.vol; return c; });
  return new Blob([AudioProj.paraWav(rec, e.buf.sampleRate)], { type: "audio/wav" });
 }
 static exportarWav() {
  const b = AudioProj.wavBlob(); if (!b) { setStatus("● Importe um áudio primeiro", "#e8a85b"); return; }
  baixar(b, `${Projeto.nomeArquivo()}-audio.wav`); setStatus("● WAV exportado", "#7ec699");
 }

 /* ---------- interface ---------- */
 static atualizarUI() {
  const m = document.getElementById("audioModal"); if (m) {
   const e = AudioProj.est, q = id => m.querySelector("#" + id);
   q("auNome").textContent = e.buf ? `${e.nome} — ${e.buf.duration.toFixed(1)} s` : "Nenhum áudio";
   q("auOff").value = e.offset; q("auVol").value = Math.round(e.vol * 100); q("auMudo").checked = e.mudo; q("auScrub").checked = e.scrub;
  }
  if (typeof updateTimeline === "function") updateTimeline();
 }
 static abrir() {
  let m = document.getElementById("audioModal");
  if (m) { m.classList.add("open"); AudioProj.atualizarUI(); return; }
  m = document.createElement("div"); m.id = "audioModal"; m.className = "kr-modal-overlay open";
  m.innerHTML = `<div style="background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:16px 18px;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:9px;min-width:260px;max-width:92vw">
   <strong>🔊 Áudio</strong><div id="auNome" style="opacity:.8"></div>
   <label>Deslocamento (s) <input type="number" id="auOff" step="0.05" style="width:70px"> <small style="opacity:.7">negativo corta o começo</small></label>
   <label>Volume <input type="range" id="auVol" min="0" max="100"></label>
   <label><input type="checkbox" id="auMudo"> Silenciar</label>
   <label><input type="checkbox" id="auScrub"> Ouvir ao arrastar o quadro</label>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="auImp">Importar áudio…</button><button type="button" id="auWav">Exportar WAV</button><button type="button" id="auRem">Remover</button><button type="button" id="auFechar">Fechar</button></div>
   <input type="file" id="auArq" accept="audio/*,.mp3,.wav,.ogg" hidden>
   <small style="opacity:.7">O áudio ainda não entra no MP4/WebM exportado: exporte o WAV e una num editor de vídeo.</small></div>`;
  document.body.appendChild(m);
  const q = id => m.querySelector("#" + id), e = AudioProj.est, muda = () => { if (typeof triggerAutoSave === "function") triggerAutoSave(); render(); };
  q("auImp").onclick = () => q("auArq").click();
  q("auArq").onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ""; if (f) await AudioProj.importar(f); };
  q("auOff").onchange = ev => { e.offset = Math.max(-3600, Math.min(3600, Number(ev.target.value) || 0)); muda(); };
  q("auVol").oninput = ev => { e.vol = Number(ev.target.value) / 100; if (AudioProj.gain) AudioProj.gain.gain.value = e.vol; };
  q("auVol").onchange = muda;
  q("auMudo").onchange = ev => { e.mudo = ev.target.checked; if (e.mudo) AudioProj.parar(); muda(); };
  q("auScrub").onchange = ev => { e.scrub = ev.target.checked; };
  q("auWav").onclick = () => AudioProj.exportarWav(); q("auRem").onclick = () => AudioProj.remover();
  q("auFechar").onclick = () => m.classList.remove("open");
  m.addEventListener("pointerdown", ev => { if (ev.target === m) m.classList.remove("open"); });
  AudioProj.atualizarUI();
 }

 static iniciar() {
  if (typeof document === "undefined" || typeof cv === "undefined") return;
  const alvo = document.getElementById("objectToolsGroup");
  if (alvo) { const b = document.createElement("button"); b.type = "button"; b.className = "kr-tool-btn"; b.textContent = "🔊"; b.title = "Áudio na linha do tempo"; b.onclick = AudioProj.abrir; alvo.appendChild(b); }
  // forma de onda: uma linha a mais na linha do tempo
  const _u = updateTimeline;
  updateTimeline = function () {
   _u();
   const e = AudioProj.est, nomes = document.getElementById("kr-tl-layer-names"), trilhas = document.getElementById("kr-tracks");
   if (!e.buf || !nomes || !trilhas || !trilhas.firstChild) return;
   const lbl = document.createElement("div"); lbl.className = "kr-track-label"; lbl.innerHTML = `<span>🔊</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.nome.replace(/[<>&]/g, "")}</span>`; lbl.onclick = AudioProj.abrir; nomes.appendChild(lbl);
   const row = document.createElement("div"); row.className = "kr-t-row"; row.style.position = "relative";
   const larg = Math.max(1, trilhas.firstChild.scrollWidth), c = document.createElement("canvas"); c.width = larg; c.height = Math.max(16, lbl.offsetHeight || 22);
   c.style.cssText = "position:absolute;left:0;top:0;width:" + larg + "px;height:" + c.height + "px";
   const g = c.getContext("2d"), cel = Math.max(1, larg / Math.max(1, F.length)), ppq = cel * S.fps;   // px por segundo
   const dados = e.buf.getChannelData(0), x0 = e.offset * ppq, px = Math.max(1, Math.round(e.buf.duration * ppq));
   const p = AudioProj.picos(dados, Math.min(px, 4000));
   g.fillStyle = e.mudo ? "#667" : "#4fc3a1"; const h = c.height;
   p.forEach((v, i) => { const xx = x0 + i * px / p.length; if (xx > larg || xx + px / p.length < 0) return; g.fillRect(xx, h / 2 - v * h / 2, Math.max(1, px / p.length), Math.max(1, v * h)); });
   row.appendChild(c); trilhas.appendChild(row);
  };
  // reprodução: sincroniza o áudio com o relógio do vídeo
  const botao = document.getElementById("play");
  if (botao) botao.addEventListener("click", () => { if (playing) AudioProj.tocar(cur / S.fps); else AudioProj.parar(); });
  const parar = document.getElementById("stop"); if (parar) parar.addEventListener("click", () => AudioProj.parar());
  let ant = -1;
  const _d = draw;
  draw = function () {
   _d();
   const e = AudioProj.est; if (!e.buf) { ant = cur; return; }
   if (playing) {
    const c = AudioProj.ctx, esperado = cur / S.fps;
    if (c && AudioProj.src) { const atual = AudioProj.tSeg + (c.currentTime - AudioProj.t0); if (Math.abs(atual - esperado) > .25 && e.offset <= esperado) AudioProj.tocar(esperado); }
    else if (!AudioProj.src && !e.mudo && (e.offset <= esperado || e.offset - esperado < .1)) AudioProj.tocar(esperado);
   } else if (cur !== ant && e.scrub && !e.mudo) AudioProj.tocar(cur / S.fps, .12);
   ant = cur;
  };
 }
}
if (typeof document !== "undefined" && typeof cv !== "undefined") AudioProj.iniciar();
