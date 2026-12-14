#!/usr/bin/env node
// Précalcul de l'analyse de la partie d'exemple de la page Analyse (attaque Fegatello, 12 positions).
// Même moteur (analyse/stockfish.js), mêmes réglages, même profondeur et même ordre que le moteur principal de la page
// (Hash 32, MultiPV 3, profondeur 14 ; la position affichée — la dernière — d'abord, puis la partie depuis le début) :
// les résultats sont ceux que la page calculerait elle-même.
// Écrit analyse/demo-analyse.js, chargé par la page : à la première visite, la courbe et les verdicts s'affichent
// tout de suite, sans attendre le moteur. À relancer si la partie d'exemple (DEMO) ou DEPTH changent :
//   node tools/precalcul-analyse.js
const fs=require('fs'),path=require('path');
const RAC=path.join(__dirname,'..');
const {Chess}=require(path.join(RAC,'analyse','chess.js'));
const page=fs.readFileSync(path.join(RAC,'analyse','index.html'),'utf8');
const DEMO=JSON.parse(page.match(/const DEMO=(\[[^\]]*\]);/)[1].replace(/'/g,'"'));
const DEPTH=+page.match(/const DEPTH=(\d+)/)[1];
const c=new Chess(),fens=[c.fen()];
for(const u of DEMO){if(!c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'}))throw new Error('coup impossible '+u);fens.push(c.fen())}

const sf=require(path.join(RAC,'analyse','stockfish.js'))();
let job=null,attente=null;
// Même lecture des lignes « info » que onEng() dans analyse/index.html.
sf.onmessage=l=>{l=String(l);
  if(l==='readyok'&&attente){const a=attente;attente=null;a();return}
  const j=job;if(!j)return;
  if(l.startsWith('info')&&l.includes(' pv ')&&!/ (lower|upper)bound/.test(l)){
    const s=l.match(/ score (cp|mate) (-?\d+)/);if(!s)return;
    const d=+l.match(/ depth (\d+)/)[1],mp=+((l.match(/ multipv (\d+)/)||[0,1])[1]);
    const wt=j.fen.split(' ')[1]==='w'?1:-1,v=+s[2]*wt;
    j.lines[mp-1]={sc:s[1]==='mate'?{m:v}:{cp:v},pv:l.split(' pv ')[1].trim().split(' ')};
    if(mp===1)j.depth=d;
  }else if(l.startsWith('bestmove')){job=null;j.fin({depth:j.depth,lines:j.lines.filter(Boolean)})}
};
const pret=()=>new Promise(r=>{attente=r;sf.postMessage('isready')});
const analyser=fen=>new Promise(fin=>{job={fen,lines:[],depth:0,fin};sf.postMessage('position fen '+fen);sf.postMessage('go depth '+DEPTH)});
(async()=>{
  ['uci','setoption name Hash value 32','setoption name MultiPV value 3'].forEach(x=>sf.postMessage(x));await pret();
  const out={};
  const ordre=[fens[fens.length-1],...fens.slice(0,-1)];
  for(const f of ordre){const t=Date.now();out[f]=await analyser(f);console.log(`${f.split(' ')[0]}  profondeur ${out[f].depth}, ${out[f].lines.length} lignes, ${Date.now()-t} ms`)}
  const txt='// Fichier généré par tools/precalcul-analyse.js : analyse de la partie d\'exemple (profondeur '+DEPTH+', 3 lignes). Ne pas modifier à la main.\n'+
    'window.ANALYSE_DEMO='+JSON.stringify(Object.fromEntries(fens.map(f=>[f,out[f]])))+';\n';
  fs.writeFileSync(path.join(RAC,'analyse','demo-analyse.js'),txt);
  console.log(`analyse/demo-analyse.js : ${fens.length} positions, ${(txt.length/1024).toFixed(1)} Ko`);process.exit(0);
})();
