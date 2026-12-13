"use strict";
/* =====================================================================
   cebola.js — CascaDeCebola: papel cebola (onion skin) estilo Krita.

   • Mostra os N desenhos ANTERIORES e M POSTERIORES ao quadro atual,
     tonalizados (anteriores avermelhados, posteriores esverdeados) e com
     opacidade baixa (padrão 0.2 e 0.1), decaindo com a distância.
   • Trabalha com "desenhos distintos", não com índices de quadro: como o
     Crivas usa quadros-chave esparsos (um quadro sem chave herda o desenho
     do anterior), quadros que repetem o mesmo desenho NÃO geram fantasma
     duplicado — o fantasma é sempre o desenho anterior/posterior de fato.
   • Escopo "ativa" (padrão, como no Krita): só a camada ativa vira fantasma;
     "todas": todas as camadas de arte visíveis (exceto o plano de fundo).
   • Sem dependência de globais: tudo entra pelo objeto `estado`, montado
     em app.js (ver estadoCebola()). O cache usa F[i].t, que o app já zera
     em dirty()/mudança de camada, então a invalidação é automática.
   ===================================================================== */
class CascaDeCebola {
 static PADRAO = {
  ativo: true,
  antes: 2, depois: 1,                   // quantos desenhos distintos mostrar
  opacidadeAntes: 0.2, opacidadeDepois: 0.1,
  decaimento: 0.6,                       // opacidade do k-ésimo fantasma = base * decaimento^(k-1)
  corAntes: "#e5484d", corDepois: "#12a150",
  escopo: "ativa"                        // "ativa" | "todas"
 };

 // Converte o objeto de configurações do app (S) na config da cebola.
 static configDe(S) {
  const P = CascaDeCebola.PADRAO;
  return {
   ...P,
   ativo: !!S.onion,
   antes: S.ob, depois: S.oa,
   opacidadeAntes: (S.obOp ?? P.opacidadeAntes * 100) / 100,
   opacidadeDepois: (S.oaOp ?? P.opacidadeDepois * 100) / 100,
   escopo: S.onionAll ? "todas" : "ativa"
  };
 }

 // Camadas (índices) que entram no fantasma. A 0 é o plano de fundo: fica de fora.
 static camadas(e, escopo) {
  const r = [];
  for (let i = 1; i < e.camadas.length; i++) {
   if (!e.camadas[i].v) continue;
   if (escopo === "ativa" && i !== e.camadaAtiva) continue;
   r.push(i);
  }
  return r;
 }

 // "Impressão digital" do desenho de um quadro: de qual quadro-chave cada
 // camada relevante herda. Duas assinaturas iguais = mesmos pixels.
 static assinatura(e, idx, rel) {
  return rel.map(i => e.dono(idx, i)).join(",");
 }

 // Varre os quadros a partir do atual (dir = -1 antes, +1 depois) e devolve
 // até `n` desenhos distintos, do mais próximo ao mais distante.
 static fantasmas(e, rel, dir, n, base, decaimento) {
  const lista = [];
  if (n <= 0 || !rel.length) return lista;
  const vistos = new Set([CascaDeCebola.assinatura(e, e.atual, rel)]);
  for (let idx = e.atual + dir; idx >= 0 && idx < e.quadros.length && lista.length < n; idx += dir) {
   const s = CascaDeCebola.assinatura(e, idx, rel);
   if (vistos.has(s)) continue;
   vistos.add(s);
   lista.push({ idx, opacidade: base * Math.pow(decaimento, lista.length) });
  }
  return lista;
 }

 // Canvas com a silhueta do quadro `idx` pintada de uma única cor (cacheado).
 static tonalizar(e, idx, cor, rel) {
  const f = e.quadros[idx];
  const chave = `cb|${cor}|` + rel.map(i => i + ":" + e.camadas[i].o).join(".");
  if (!f.t[chave]) {
   for (const k in f.t) if (k.startsWith("cb|" + cor + "|") && k !== chave) delete f.t[k];  // evita acumular
   const c = e.criarCanvas(), g = c.getContext("2d");
   for (const i of rel) {
    g.globalAlpha = e.camadas[i].o;
    g.drawImage(e.efetivo(idx, i), 0, 0);
   }
   g.globalAlpha = 1;
   g.globalCompositeOperation = "source-atop";   // pinta só onde há tinta
   g.fillStyle = cor;
   g.fillRect(0, 0, e.W, e.H);
   f.t[chave] = c;
  }
  return f.t[chave];
 }

 // Desenha os fantasmas em `ctx`. Chamar DEPOIS do plano de fundo e ANTES
 // das camadas de arte, para o desenho ativo ficar sempre por cima.
 static desenhar(ctx, e, cfg = CascaDeCebola.PADRAO) {
  if (!cfg.ativo) return;
  const rel = CascaDeCebola.camadas(e, cfg.escopo);
  const ant = CascaDeCebola.fantasmas(e, rel, -1, cfg.antes, cfg.opacidadeAntes, cfg.decaimento);
  const dep = CascaDeCebola.fantasmas(e, rel, +1, cfg.depois, cfg.opacidadeDepois, cfg.decaimento);
  ctx.save();
  // do mais distante para o mais próximo (o próximo fica por cima)
  for (const [lista, cor] of [[ant.reverse(), cfg.corAntes], [dep.reverse(), cfg.corDepois]]) {
   for (const g of lista) {
    ctx.globalAlpha = g.opacidade;
    ctx.drawImage(CascaDeCebola.tonalizar(e, g.idx, cor, rel), 0, 0);
   }
  }
  ctx.restore();
 }
}
