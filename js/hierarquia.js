"use strict";
/* =====================================================================
   hierarquia.js — Hierarquia Pai/Filho (estilo Pivot Animator).

   Matriz2D   matrizes afins 2D [a,b,c,d,e,f] (mesma convenção de
              ctx.transform / setTransform): x' = a·x + c·y + e,  y' = b·x + d·y + f
   NoCena     um objeto da hierarquia: transformação LOCAL (x, y, rotação,
              escala) relativa ao pai + conteúdo desenhável serializável.
   ArvoreCena conjunto de raízes. Uma raiz pode estar ANCORADA a uma junta
              do boneco (rig): ela herda translação e rotação dessa junta.

   Como o "pai" funciona: o filho NUNCA guarda posição absoluta. Ele guarda
   só o deslocamento/rotação em relação ao pai; a posição final é calculada
   ao desenhar, empilhando as matrizes (ctx.save/transform/restore). Mexeu
   no pai (ou na junta), todos os descendentes acompanham sozinhos.
   ===================================================================== */
class Matriz2D {
 static identidade() { return [1, 0, 0, 1, 0, 0]; }
 static translacao(tx, ty) { return [1, 0, 0, 1, tx, ty]; }
 static rotacao(r) { const c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; }
 static escala(sx, sy = sx) { return [sx, 0, 0, sy, 0, 0]; }

 // m·n — aplica `n` primeiro e depois `m` (pai · filho).
 static multiplicar(m, n) {
  return [
   m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
   m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
   m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]
  ];
 }
 static inversa(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-12) return null;
  const i = 1 / det;
  return [m[3] * i, -m[1] * i, -m[2] * i, m[0] * i, (m[2] * m[5] - m[3] * m[4]) * i, (m[1] * m[4] - m[0] * m[5]) * i];
 }
 static aplicar(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }

 // T(x,y) · R(rot) · S(sx,sy) — a matriz local de um nó.
 static compor(x, y, rot = 0, sx = 1, sy = sx) {
  return Matriz2D.multiplicar(Matriz2D.translacao(x, y), Matriz2D.multiplicar(Matriz2D.rotacao(rot), Matriz2D.escala(sx, sy)));
 }
 // Inverso de compor (sem cisalhamento). Usado para "reparentar" mantendo a posição visual.
 static decompor(m) {
  const sx = Math.hypot(m[0], m[1]), det = m[0] * m[3] - m[1] * m[2];
  return { x: m[4], y: m[5], rotacao: Math.atan2(m[1], m[0]), escalaX: sx, escalaY: sx ? det / sx : 1 };
 }
 // Matriz de uma junta do esqueleto: posição final P e ângulo acumulado A (de posed()).
 static daJunta(px, py, ang) { return Matriz2D.multiplicar(Matriz2D.translacao(px, py), Matriz2D.rotacao(ang)); }
}

class NoCena {
 static _prox = 1;
 // Conteúdos desenháveis: tipo -> (ctx, dados). Desenham na ORIGEM do nó (0,0).
 // Para um tipo novo basta registrar aqui; os dados precisam ser JSON.
 static RENDERIZADORES = {
  grupo: () => {},   // só agrupa filhos
  forma: (ctx, d) => GeradorFormas.desenhar(ctx, d.forma, d.dx || 0, d.dy || 0, d.opts || {}),
  cabelo: (ctx, d) => GeradorCabelos.desenhar(ctx, GeradorCabelos.ALIAS[d.estilo] || d.estilo,
                       d.dx || 0, d.dy || 0, d.raio || 22, 0, d.cor, d.espessura || 4)
 };

 constructor(o = {}) {
  this.id = o.id || "no" + NoCena._prox++;
  this.nome = o.nome || this.id;
  this.x = o.x || 0; this.y = o.y || 0;               // posição no espaço do PAI
  this.rotacao = o.rotacao || 0;                      // radianos, relativa ao pai
  this.escalaX = o.escalaX ?? o.escala ?? 1;
  this.escalaY = o.escalaY ?? o.escala ?? 1;
  this.z = o.z || 0;                                  // entre irmãos; z<0 desenha ATRÁS do pai
  this.visivel = o.visivel !== false;
  this.conteudo = o.conteudo || { tipo: "grupo" };
  this.ancora = o.ancora ?? null;                     // só raízes: índice da junta do boneco
  this.pai = null; this.filhos = [];
  if (NoCena._prox <= (+this.id.slice(2) || 0)) NoCena._prox = +this.id.slice(2) + 1;   // ids vindos de JSON não colidem
 }

 static deForma(forma, opts = {}, o = {}) { return new NoCena({ nome: o.nome || forma, ...o, conteudo: { tipo: "forma", forma, opts } }); }
 static deCabelo(estilo, cor, raio, o = {}) { return new NoCena({ nome: o.nome || estilo, ...o, conteudo: { tipo: "cabelo", estilo, cor, raio } }); }

 matrizLocal() { return Matriz2D.compor(this.x, this.y, this.rotacao, this.escalaX, this.escalaY); }

 // Matriz mundo: sobe a cadeia de pais multiplicando. `resolverAncora(junta)`
 // devolve a matriz da junta (só necessária para raízes ancoradas).
 matrizMundo(resolverAncora) {
  const base = this.pai ? this.pai.matrizMundo(resolverAncora)
   : (this.ancora != null && resolverAncora ? resolverAncora(this.ancora) : Matriz2D.identidade());
  return Matriz2D.multiplicar(base, this.matrizLocal());
 }
 paraMundo(lx, ly, ra) { return Matriz2D.aplicar(this.matrizMundo(ra), lx, ly); }
 paraLocal(mx, my, ra) { const i = Matriz2D.inversa(this.matrizMundo(ra)); return i ? Matriz2D.aplicar(i, mx, my) : [mx, my]; }

 ancestrais() { const r = []; for (let n = this.pai; n; n = n.pai) r.push(n); return r; }
 raiz() { let n = this; while (n.pai) n = n.pai; return n; }

 // Vincula `no` como filho deste nó. Com manterMundo, ele não "pula": o local é
 // recalculado para a posição visual atual permanecer a mesma.
 adicionarFilho(no, { manterMundo = false, resolverAncora } = {}) {
  if (no === this || this.ancestrais().includes(no)) throw new Error("Ciclo na hierarquia: um nó não pode ser pai de si mesmo ou de um ancestral.");
  const mundo = manterMundo ? no.matrizMundo(resolverAncora) : null;
  no.desvincular();
  no.ancora = null;
  no.pai = this; this.filhos.push(no);
  if (mundo) {
   const inv = Matriz2D.inversa(this.matrizMundo(resolverAncora));
   if (inv) Object.assign(no, (({ x, y, rotacao, escalaX, escalaY }) => ({ x, y, rotacao, escalaX, escalaY }))(Matriz2D.decompor(Matriz2D.multiplicar(inv, mundo))));
  }
  return no;
 }
 desvincular() { if (this.pai) { this.pai.filhos.splice(this.pai.filhos.indexOf(this), 1); this.pai = null; } }

 *percorrer() { yield this; for (const f of this.filhos) yield* f.percorrer(); }

 // Desenha este nó e os descendentes. Usa transform RELATIVO ao ctx atual
 // (save/restore), então funciona com qualquer transformação já aplicada.
 desenhar(ctx) {
  if (!this.visivel) return;
  const ordem = [...this.filhos].sort((a, b) => a.z - b.z);   // sort estável
  ctx.save();
  ctx.transform(...this.matrizLocal());
  for (const f of ordem) if (f.z < 0) f.desenhar(ctx);
  const r = NoCena.RENDERIZADORES[this.conteudo.tipo];
  if (r) { ctx.save(); r(ctx, this.conteudo); ctx.restore(); }
  for (const f of ordem) if (f.z >= 0) f.desenhar(ctx);
  ctx.restore();
 }

 toJSON() {
  return { id: this.id, nome: this.nome, x: this.x, y: this.y, rotacao: this.rotacao, escalaX: this.escalaX, escalaY: this.escalaY,
           z: this.z, visivel: this.visivel, conteudo: this.conteudo, ancora: this.ancora, filhos: this.filhos.map(f => f.toJSON()) };
 }
 static fromJSON(o) {
  const no = new NoCena(o);
  (o.filhos || []).forEach(f => { const c = NoCena.fromJSON(f); c.pai = no; no.filhos.push(c); });
  return no;
 }
}

class ArvoreCena {
 constructor() { this.raizes = []; }
 get vazia() { return !this.raizes.length; }
 *todos() { for (const r of this.raizes) yield* r.percorrer(); }
 buscar(id) { for (const n of this.todos()) if (n.id === id) return n; return null; }

 // Sem `pai`: vira raiz (opcionalmente ancorada a uma junta). Com `pai`: vira filho dele.
 adicionar(no, { pai = null, junta = null } = {}) {
  if (pai) pai.adicionarFilho(no);
  else { no.desvincular(); no.ancora = junta; this.raizes.push(no); }
  return no;
 }
 // Remove o nó e toda a sua subárvore.
 remover(no) {
  const i = this.raizes.indexOf(no);
  if (i >= 0) this.raizes.splice(i, 1); else no.desvincular();
 }
 desenhar(ctx, resolverAncora) {
  for (const r of [...this.raizes].sort((a, b) => a.z - b.z)) {
   if (!r.visivel) continue;
   ctx.save();
   if (r.ancora != null && resolverAncora) ctx.transform(...resolverAncora(r.ancora));
   r.desenhar(ctx);
   ctx.restore();
  }
 }
 toJSON() { return { raizes: this.raizes.map(r => r.toJSON()) }; }
 static fromJSON(o) { const a = new ArvoreCena(); a.raizes = ((o && o.raizes) || []).map(r => NoCena.fromJSON(r)); return a; }
}
