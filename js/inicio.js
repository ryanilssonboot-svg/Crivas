"use strict";
/* inicio.js — Tela inicial: coluna "Iniciar" com os três espaços, projetos recentes e novidades. */
class Inicio {
 static NOVOS = [["drawing", "Novo desenho", "Pincéis, camadas e cores", "linear-gradient(135deg,#ff9a3c,#e0562b)", "M4 20l4-1L19 8l-3-3L5 16z"],
  ["animation", "Nova animação", "Quadros, cebola e bonecos", "linear-gradient(135deg,#6a4dff,#3b82f6)", "M12 4a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM12 9v6M8 12h8M9 21l3-6 3 6"],
  ["video", "Novo vídeo", "Timeline, texto e áudio", "linear-gradient(135deg,#19c7d6,#2563eb)", "M3 6h18v12H3zM10 9l5 3-5 3z"]];
 static iniciar() {
  const acoes = document.querySelector("#home-screen .home-actions"), main = document.querySelector("#home-screen .home-main");
  if (!acoes || !main || document.getElementById("homeNovoDesenho")) return;
  const h1 = document.querySelector("#home-screen .home-intro h1"); if (h1) h1.textContent = "Iniciar";
  Inicio.NOVOS.forEach(([ws, nome, desc, grad, path]) => {
   const b = document.createElement("button"); b.type = "button"; b.className = "home-novo"; b.id = "homeNovo" + ws[0].toUpperCase() + ws.slice(1);
   b.innerHTML = `<span class="hn-ic" style="background:${grad}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></span><span><strong>${nome}</strong><small>${desc}</small></span>`;
   b.onclick = () => createNewProject(ws); acoes.insertBefore(b, acoes.firstChild === null ? null : document.getElementById("homeCreateProject"));
  });
  const mais = document.getElementById("homeCreateProject"); if (mais) mais.hidden = true;   // os três espaços já estão na lista; o app.js ainda usa o elemento
  const news = document.createElement("aside"); news.className = "home-news"; news.setAttribute("aria-label", "Novidades e recursos");
  news.innerHTML = `<h2>Novidades</h2><div class="hn-card"><b>Temas e configurações</b><p>Claro, escuro ou totalmente personalizado.</p><hr><b>Editor de vídeo</b><p>Corte, texto e áudio na mesma tela.</p><hr><b>Pincel Pro</b><p>Curva de pressão e ponta por imagem.</p></div>
   <h2>Recursos</h2><div class="hn-links"><button type="button" id="hnTema">⚙ Configurações e temas</button><button type="button" id="hnAtalhos">⌨ Atalhos de teclado</button><button type="button" id="hnPaleta">Ctrl+K · Buscar comandos</button></div>`;
  main.appendChild(news);
  news.querySelector("#hnTema").onclick = () => Tema.abrir();
  news.querySelector("#hnAtalhos").onclick = () => typeof Comandos !== "undefined" && Comandos.abrirAtalhos();
  news.querySelector("#hnPaleta").onclick = () => typeof Comandos !== "undefined" && Comandos.abrirPaleta();
 }
}
if (typeof document !== "undefined") Inicio.iniciar();
