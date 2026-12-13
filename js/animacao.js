"use strict";
/* =====================================================================
   animacao.js — MotorAnimacao: poses e ações predefinidas para bonecos
   (Pose Neutra, Andar, Correr, Pular, Acenar, Chutar, Dançar).
   Juntas: 0 Quadril, 1 Pescoço, 2 Cabeça, 3-5 braço esq., 6-8 braço dir.,
           9-10 perna esq., 11-12 perna dir.
   ===================================================================== */
// Índices das juntas do Boneco Pivot:
// 0: Quadril, 1: Pescoço, 2: Cabeça,
// 3: Ombro esq, 4: Cotovelo esq, 5: Mão esq,
// 6: Ombro dir, 7: Cotovelo dir, 8: Mão dir,
// 9: Joelho esq, 10: Pé esq,
// 11: Joelho dir, 12: Pé dir
const deg = d => d * Math.PI / 180;

const ANIM_PRESETS = {
 walk: {
  name: "🚶 Andar (Ciclo 8q)",
  stepX: 16, // avanço horizontal suave por quadro
  frames: [
   {t:[0, 0],  a:[0, deg(5), deg(-4), 0, deg(-25), deg(-20), 0, deg(25), deg(-15), deg(-30), deg(25), deg(25), deg(15)]},
   {t:[0, -3], a:[0, deg(4), deg(-3), 0, deg(-12), deg(-15), 0, deg(12), deg(-15), deg(-15), deg(10), deg(10), deg(35)]},
   {t:[0, -5], a:[0, deg(3), deg(-2), 0, deg(0),   deg(-10), 0, deg(0),  deg(-10), deg(5),   deg(5),  deg(-10), deg(45)]},
   {t:[0, -2], a:[0, deg(4), deg(-3), 0, deg(15),  deg(-15), 0, deg(-15),deg(-20), deg(18),  deg(10), deg(-25), deg(30)]},
   {t:[0, 0],  a:[0, deg(5), deg(-4), 0, deg(25),  deg(-15), 0, deg(-25),deg(-20), deg(25),  deg(15), deg(-30), deg(25)]},
   {t:[0, -3], a:[0, deg(4), deg(-3), 0, deg(12),  deg(-15), 0, deg(-12),deg(-15), deg(10),  deg(35), deg(-15), deg(10)]},
   {t:[0, -5], a:[0, deg(3), deg(-2), 0, deg(0),   deg(-10), 0, deg(0),  deg(-10), deg(-10), deg(45), deg(5),   deg(5)]},
   {t:[0, -2], a:[0, deg(4), deg(-3), 0, deg(-15), deg(-20), 0, deg(15), deg(-15), deg(-25), deg(30), deg(18),  deg(10)]}
  ]
 },
 run: {
  name: "🏃 Correr (Ciclo 6q)",
  stepX: 30,
  frames: [
   {t:[0, -4],  a:[0, deg(16), deg(-12), 0, deg(-45), deg(-55), 0, deg(45),  deg(-50), deg(-55), deg(45), deg(40),  deg(55)]},
   {t:[0, -10], a:[0, deg(18), deg(-14), 0, deg(-20), deg(-45), 0, deg(20),  deg(-45), deg(-35), deg(20), deg(55),  deg(75)]},
   {t:[0, -2],  a:[0, deg(14), deg(-10), 0, deg(25),  deg(-50), 0, deg(-25), deg(-55), deg(10),  deg(15), deg(-25), deg(80)]},
   {t:[0, -4],  a:[0, deg(16), deg(-12), 0, deg(45),  deg(-50), 0, deg(-45), deg(-55), deg(40),  deg(55), deg(-55), deg(45)]},
   {t:[0, -10], a:[0, deg(18), deg(-14), 0, deg(20),  deg(-45), 0, deg(-20), deg(-45), deg(55),  deg(75), deg(-35), deg(20)]},
   {t:[0, -2],  a:[0, deg(14), deg(-10), 0, deg(-25), deg(-55), 0, deg(25),  deg(-50), deg(-25), deg(80), deg(10),  deg(15)]}
  ]
 },
 jump: {
  name: "🦘 Pular (10q)",
  stepX: 14,
  frames: [
   // 0: Postura inicial
   {t:[0, 0],   a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]},
   // 1: Antecipação (agachando)
   {t:[0, 14],  a:[0, deg(15), deg(-10), 0, deg(35), deg(-25), 0, deg(35), deg(-25), deg(-35), deg(55), deg(-35), deg(55)]},
   // 2: Impulso máximo
   {t:[0, 20],  a:[0, deg(22), deg(-16), 0, deg(55), deg(-30), 0, deg(55), deg(-30), deg(-48), deg(75), deg(-48), deg(75)]},
   // 3: Decolagem
   {t:[0, -18], a:[0, deg(-5), deg(5),   0, deg(-85),deg(-20), 0, deg(85), deg(20),  deg(-10), deg(15), deg(10),  deg(15)]},
   // 4: Subindo no ar
   {t:[0, -52], a:[0, deg(-8), deg(8),   0, deg(-125),deg(-15),0, deg(125),deg(15),  deg(-25), deg(45), deg(20),  deg(35)]},
   // 5: Ápice do salto!
   {t:[0, -68], a:[0, deg(0),  deg(-5),  0, deg(-145),deg(-10),0, deg(145),deg(10),  deg(-40), deg(65), deg(-25), deg(50)]},
   // 6: Descendo
   {t:[0, -45], a:[0, deg(6),  deg(-5),  0, deg(-105),deg(-20),0, deg(105),deg(20),  deg(-20), deg(30), deg(-15), deg(25)]},
   // 7: Preparando aterrissagem
   {t:[0, -12], a:[0, deg(10), deg(-8),  0, deg(-45),deg(-25), 0, deg(45), deg(25),  deg(-15), deg(20), deg(-15), deg(20)]},
   // 8: Impacto amortecido
   {t:[0, 16],  a:[0, deg(18), deg(-12), 0, deg(25), deg(-20), 0, deg(-25),deg(20),  deg(-40), deg(65), deg(-40), deg(65)]},
   // 9: Retorno firme
   {t:[0, 0],   a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}
  ]
 },
 wave: {
  name: "👋 Acenar (8q)",
  stepX: 0,
  frames: [
   {t:[0, 0], a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-4), deg(6),  0, 0, 0, 0, deg(70),  deg(-30), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-6), deg(10), 0, 0, 0, 0, deg(125), deg(-55), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-4), deg(14), 0, 0, 0, 0, deg(125), deg(-15), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-6), deg(8),  0, 0, 0, 0, deg(125), deg(-60), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-4), deg(14), 0, 0, 0, 0, deg(125), deg(-15), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, deg(-2), deg(6),  0, 0, 0, 0, deg(65),  deg(-25), 0, 0, 0, 0]},
   {t:[0, 0], a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}
  ]
 },
 kick: {
  name: "🥋 Golpe / Chute (8q)",
  stepX: 6,
  frames: [
   {t:[0, 0],  a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]},
   {t:[0, 5],  a:[0, deg(-8), deg(8),   0, deg(-40), deg(-75), 0, deg(45),  deg(-85), deg(-15), deg(25), deg(-10), deg(20)]},
   {t:[0, 2],  a:[0, deg(-15),deg(14),  0, deg(-55), deg(-80), 0, deg(60),  deg(-85), deg(-10), deg(15), deg(-55), deg(85)]},
   {t:[0, -2], a:[0, deg(-22),deg(20),  0, deg(-70), deg(-65), 0, deg(75),  deg(-75), deg(-5),  deg(10), deg(-95), deg(15)]},
   {t:[0, -2], a:[0, deg(-25),deg(22),  0, deg(-75), deg(-60), 0, deg(80),  deg(-70), deg(-5),  deg(10), deg(-105),deg(5)]},
   {t:[0, 2],  a:[0, deg(-14),deg(12),  0, deg(-50), deg(-75), 0, deg(55),  deg(-80), deg(-10), deg(15), deg(-45), deg(75)]},
   {t:[0, 4],  a:[0, deg(-6), deg(6),   0, deg(-30), deg(-60), 0, deg(35),  deg(-70), deg(-12), deg(20), deg(-12), deg(20)]},
   {t:[0, 0],  a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}
  ]
 },
 dance: {
  name: "💃 Dançar / Comemorar (8q)",
  stepX: 0,
  frames: [
   {t:[0, 0],   a:[0, deg(-8), deg(10),  0, deg(-135),deg(-25), 0, deg(55),  deg(45),  deg(-18), deg(30), deg(12),  deg(20)]},
   {t:[0, 8],   a:[0, 0,       deg(-5),  0, deg(-95), deg(-45), 0, deg(95),  deg(45),  deg(-25), deg(45), deg(-25), deg(45)]},
   {t:[0, -6],  a:[0, deg(8),  deg(-10), 0, deg(-55), deg(-45), 0, deg(135), deg(25),  deg(-12), deg(20), deg(18),  deg(30)]},
   {t:[0, 8],   a:[0, 0,       deg(5),   0, deg(-95), deg(-45), 0, deg(95),  deg(45),  deg(-25), deg(45), deg(-25), deg(45)]},
   {t:[0, -14], a:[0, 0,       deg(-4),  0, deg(-150),deg(-15), 0, deg(150), deg(15),  deg(-30), deg(50), deg(30),  deg(-50)]},
   {t:[0, 8],   a:[0, 0,       0,        0, deg(-95), deg(-45), 0, deg(95),  deg(45),  deg(-25), deg(45), deg(-25), deg(45)]},
   {t:[0, -4],  a:[0, deg(-6), deg(8),   0, deg(-125),deg(-20), 0, deg(125), deg(20),  deg(-15), deg(25), deg(15),  deg(25)]},
   {t:[0, 0],   a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}
  ]
 },
 idle: {
  name: "🧍 Pose Neutra (1q)",
  stepX: 0,
  frames: [
   {t:[0, 0], a:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}
  ]
 }
};

function applyPresetAnimation(presetKey, moveForward=true){
 const camada=li;
 let r = RG[camada];
 if(!r || !r.vector){
  createPivotStickman(W * 0.35, H * 0.55, S.scale/100, S.color);
  r = RG[camada];
 }
 const anim = ANIM_PRESETS[presetKey];
 if(!anim) return;

 // Se já existe uma ação/pose nessa camada, a nova ação começa depois dela.
 // Isso evita substituir os quadros da animação anterior ao clicar em outra ação.
 let ultimoPose=-1;
 F.forEach((fr,i)=>{if(fr.pose && fr.pose[camada]) ultimoPose=i;});
 const startCur = ultimoPose>=0 ? Math.max(cur,ultimoPose+1) : cur;
 const poseBaseIdx = ultimoPose>=0 ? ultimoPose : cur;
 const basePose = getPose(poseBaseIdx, camada);
 const startTx = basePose ? basePose.t[0] : 0;
 const startTy = basePose ? basePose.t[1] : 0;
 const scaleFactor = (r.lineWidth || 7) / 7;

 // Insere um quadro intermediário com easing entre cada pose original.
 // O movimento fica menos robótico sem alterar a sequência de poses desenhada.
 const suaves=[];
 anim.frames.forEach((kf,i)=>{
  suaves.push({t:kf.t.slice(),a:kf.a.slice(),fase:i});
  const prox=anim.frames[i+1];
  if(!prox)return;
  const ant=anim.frames[Math.max(0,i-1)],depois=anim.frames[Math.min(anim.frames.length-1,i+2)];
  const catmull=(p0,p1,p2,p3)=>.5*((2*p1)+(-p0+p2)*.5+(2*p0-5*p1+4*p2-p3)*.25+(-p0+3*p1-3*p2+p3)*.125);
  suaves.push({
   t:kf.t.map((v,j)=>catmull(ant.t[j],v,prox.t[j],depois.t[j])),
   a:kf.a.map((v,j)=>catmull(ant.a[j],v,prox.a[j],depois.a[j])),
   fase:i+.5
  });
 });

 const neededFrames = startCur + suaves.length;
 while(F.length < neededFrames) F.push(newFrame(false,false));
 suaves.forEach((kf,idx)=>{
  const fIdx=startCur+idx;
  cur=fIdx;
  Memoria.nova(F[fIdx],camada);
  F[fIdx].pose=F[fIdx].pose||{};
  const dx=moveForward?(anim.stepX*kf.fase*scaleFactor):0;
  F[fIdx].pose[camada]={
   t:[startTx+dx+kf.t[0]*scaleFactor,startTy+kf.t[1]*scaleFactor],
   a:kf.a.slice()
  };
  bake(r);
  F[fIdx].dirty=1;
 });

 cur=startCur;
 li=camada;
 updateTimeline();
 render();
 triggerAutoSave();
 Memoria.agendarLimpeza();
 setStatus(`● ${anim.name.replace(/^\S+\s/,"")} adicionada após a animação anterior` ,"#7ec699");
}

/* ---------- MotorAnimacao: ações prontas + múltiplos bonecos independentes ----------
   Cada boneco articulado vive na sua PRÓPRIA CAMADA (RG[camada]); assim vários
   bonecos coexistem no mesmo quadro, cada um com suas poses, ação e cabelo,
   e são renderizados juntos (com o cabelo sempre por cima da cabeça). */
class MotorAnimacao {
 static PRESETS = ANIM_PRESETS;
 static ALIAS = {neutra:"idle", andar:"walk", correr:"run", pular:"jump", acenar:"wave", chutar:"kick", dancar:"dance"};

 static temBoneco(l = li){ return !!(RG[l] && RG[l].vector); }

 // Cria um boneco. Se a camada ativa já tem boneco (ou é o fundo), usa/cria outra camada.
 static novoBoneco(forcarCamada = false){
  if(forcarCamada || (li > 0 && this.temBoneco())) addLayer("Boneco " + LM.length);
  else if(li === 0){ li = 1; if(this.temBoneco()) addLayer("Boneco " + LM.length); }
  const n = Object.values(RG).filter(r => r && r.vector).length;   // espalha os bonecos no palco
  createPivotStickman(W * (.25 + .18 * (n % 4)), H * .55, S.scale / 100, S.color, S.hair, S.hairColor);
 }

 // Aplica uma ação ao boneco da camada ativa (cria um se não houver)
 static aplicar(acao){
  const k = this.ALIAS[acao] || acao;
  if(!this.PRESETS[k]) return;
  if(!this.temBoneco()) this.novoBoneco();
  applyPresetAnimation(k, true);
 }

 // Interpolação suave entre duas poses (0..1) — útil para ações personalizadas
 static misturar(p0, p1, t){
  return {t: p0.t.map((v, i) => v + (p1.t[i] - v) * t), a: p0.a.map((v, i) => v + (p1.a[i] - v) * t)};
 }
}
