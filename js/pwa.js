"use strict";
/* pwa.js — instalação e uso offline (service worker). A versão nova só entra quando a pessoa escolhe. */
class CrivasPWA {
 static evInstalar = null;
 static podeInstalar() { return !!CrivasPWA.evInstalar; }
 static async instalar() {
  const e = CrivasPWA.evInstalar; if (!e) { setStatus("● A instalação não está disponível neste navegador/momento", "#e8a85b"); return; }
  CrivasPWA.evInstalar = null; e.prompt(); await e.userChoice;
 }
 static aviso(reg) {
  if (document.getElementById("pwaAviso")) return;
  const b = document.createElement("div"); b.id = "pwaAviso";
  b.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2000;background:var(--n-26262c,#26262c);color:var(--n-eeeeee,#eeeeee);padding:9px 14px;border-radius:10px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.5);display:flex;gap:10px;align-items:center";
  b.innerHTML = '<span>Há uma versão nova do Crivas.</span><button type="button" id="pwaAtualizar">Atualizar</button><button type="button" id="pwaDepois">Depois</button>';
  document.body.appendChild(b);
  b.querySelector("#pwaDepois").onclick = () => b.remove();
  b.querySelector("#pwaAtualizar").onclick = async () => {
   if (typeof hasUnsavedChanges !== "undefined" && hasUnsavedChanges && typeof Aviso !== "undefined") {
    const ok = await Aviso.confirmar("Há alterações que ainda não foram salvas em arquivo (o autosave do navegador é mantido). Atualizar agora?", { titulo: "Atualizar o Crivas", ok: "Atualizar" });
    if (!ok) return;
   }
   CrivasPWA.pediu = true; if (reg.waiting) reg.waiting.postMessage("pular-espera");
  };
 }
 static iniciar() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); CrivasPWA.evInstalar = e; });
  const seguro = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (!seguro) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (CrivasPWA.pediu) location.reload(); });
  navigator.serviceWorker.register("sw.js").then(reg => {
   if (reg.waiting && navigator.serviceWorker.controller) CrivasPWA.aviso(reg);
   reg.addEventListener("updatefound", () => { const n = reg.installing; if (n) n.addEventListener("statechange", () => { if (n.state === "installed" && navigator.serviceWorker.controller) CrivasPWA.aviso(reg); }); });
   setInterval(() => reg.update().catch(() => {}), 3600000);
  }).catch(() => {});
 }
}
if (typeof document !== "undefined") CrivasPWA.iniciar();
