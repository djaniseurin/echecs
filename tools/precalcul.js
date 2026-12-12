#!/usr/bin/env node
// Précalcul des Ouvertures : rejoue une fois les 140 variantes de ouvertures/lines.js
// et écrit ouvertures/positions.js (positions FEN et coups « de → vers » de chaque variante).
// La page Ouvertures charge ce fichier au lieu de tout recalculer avec chess.js à l'ouverture.
// À relancer après chaque modification de lines.js :   node tools/precalcul.js
// (si on l'oublie, la page recalcule elle-même les variantes qui ont changé : rien ne casse, c'est juste plus lent).
const fs=require('fs'),path=require('path');
const RAC=path.join(__dirname,'..');
const {Chess}=require(path.join(RAC,'ouvertures','chess.js'));
const src=fs.readFileSync(path.join(RAC,'ouvertures','lines.js'),'utf8');
const OPEN=new Function(src+'\nreturn OPEN;')();
const out={};let nv=0,nc=0;
for(const o of OPEN){
  out[o.id]=o.vars.map(v=>{
    const c=new Chess(),f=[c.fen()],m=[];
    for(const [s] of v.m){const x=c.move(s);if(!x)throw new Error(`${o.id} / ${v.name} : coup impossible ${s}`);m.push([x.from,x.to,x.san]);f.push(c.fen());nc++}
    nv++;
    // k : les coups tels qu'écrits dans lines.js, pour que la page repère une variante modifiée depuis le précalcul.
    return {k:v.m.map(x=>x[0]).join(' '),f,m};
  });
}
const txt='// Fichier généré par tools/precalcul.js à partir de lines.js : ne pas modifier à la main.\n'+
  `// ${OPEN.length} ouvertures, ${nv} variantes, ${nc} coups.\n`+
  'const POSITIONS='+JSON.stringify(out)+';\n';
fs.writeFileSync(path.join(RAC,'ouvertures','positions.js'),txt);
console.log(`ouvertures/positions.js : ${OPEN.length} ouvertures, ${nv} variantes, ${nc} coups, ${(txt.length/1024).toFixed(0)} Ko`);
