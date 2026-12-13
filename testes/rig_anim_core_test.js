/* Teste isolado, sem navegador: olhos vetoriais + anexação sequencial de ações. */
"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const fake={W:800,H:600,li:1,cur:0,RG:{1:{vector:true,lineWidth:7}},
 F:Array.from({length:24},()=>({pose:{},keys:[false,false],dirty:0})),S:{scale:100,color:"#222"},
 newFrame:()=>({pose:{},keys:[false,false],dirty:0}),
 getPose(f,l){for(let i=f;i>=0;i--)if(fake.F[i]&&fake.F[i].pose&&fake.F[i].pose[l])return fake.F[i].pose[l];return null;},
 Memoria:{nova(f,l){f.keys[l]=true;return {};},agendarLimpeza(){}},
 bake(){},updateTimeline(){},render(){},triggerAutoSave(){},setStatus(){}};
vm.createContext(fake);
vm.runInContext(fs.readFileSync(path.join(root,"js/animacao.js"),"utf8"),fake);
const actions=["walk","run","jump","wave","kick"],ranges=[];let ultimo=-1;
for(const action of actions){fake.cur=0;fake.applyPresetAnimation(action,true);const indices=fake.F.map((f,i)=>f.pose&&f.pose[1]?i:-1).filter(i=>i>ultimo);if(!indices.length)throw new Error(`A ação ${action} não acrescentou quadros`);ranges.push([Math.min(...indices),Math.max(...indices)]);ultimo=Math.max(...indices);}
for(let i=1;i<ranges.length;i++)if(ranges[i][0]<=ranges[i-1][1])throw new Error(`A ação ${actions[i]} sobrepôs a anterior`);
if(ranges.length!==5||ranges.some(r=>r[1]<r[0]))throw new Error("Quantidade inesperada de ações adicionadas");
const calls=[],canvas={save(){},restore(){},translate(){},rotate(){},scale(){},beginPath(){},ellipse(){calls.push(1)},fill(){},stroke(){},arc(){},moveTo(){},quadraticCurveTo(){},lineTo(){},strokeRect(){},fillRect(){}};
vm.runInContext(fs.readFileSync(path.join(root,"js/olhos.js"),"utf8")+`\nfor(const k of Object.keys(EYE_STYLES)) GeradorOlhos.desenhar(globalThis.canvas,k,50,50,20,0,"#111",7); globalThis.eyeCount=Object.keys(EYE_STYLES).length;`,Object.assign(fake,{canvas}));
if(fake.eyeCount!==10)throw new Error("A biblioteca não contém exatamente 10 estilos de olhos");
console.log("OK — cinco animações adicionadas em sequência:",ranges.map((r,i)=>`${actions[i]} ${r[0]}–${r[1]}`).join(" | "));
console.log("OK — 10 estilos de olhos renderizados no teste vetorial.");
