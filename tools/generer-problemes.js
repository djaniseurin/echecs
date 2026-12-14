#!/usr/bin/env node
// Génère probleme/problemes.json, la liste des « Problèmes du jour ».
//
//  1. « Le problème des champions » (le dimanche) : tirés du contenu du site, puis vérifiés par Stockfish.
//     Sources : les coups marqués ! ou !! des 20 parties célèbres (parties/games/*.json), les coups de leurs
//     variantes, et les pièges de ouvertures/lines.js (variantes dont le nom contient « piège »).
//     Vérification (Stockfish 10 de analyse/stockfish.js, profondeur 18, MultiPV 2) :
//       - le coup du joueur doit être le meilleur, avec au moins 1,5 pion d'avance sur le 2e meilleur coup,
//         ou être un mat (les autres coups qui matent aussi vite sont acceptés : « alternatives ») ;
//       - la réponse de l'adversaire est la meilleure défense du moteur ;
//       - les coups suivants du joueur sont vérifiés de la même façon (au plus 3 coups, ou jusqu'au mat).
//     Les positions en double sont écartées ; la liste des problèmes écartés est affichée à la fin.
//  2. Les problèmes Lichess (du lundi au samedi) : lus dans tools/problemes-lichess.json, produit par
//     tools/importer-lichess.js à partir de la base Lichess (CC0). Ils sont déjà vérifiés par Lichess.
//
// Format de probleme/problemes.json : {v, debut, lichess:[…], champions:[…]} ; chaque problème :
//   id           « L-xxxxx » (identifiant Lichess) ou « C-… » (problème des champions)
//   fen          position AVANT le dernier coup de l'adversaire
//   dernier      ce coup adverse (SAN) : la page le joue avec une petite animation et le surligne
//   solution     coups en SAN : joueur, réponse, joueur… (finit toujours par un coup du joueur)
//   alternatives {indice dans solution: [SAN…]} autres coups acceptés (mats aussi rapides) — facultatif
//   niveau       facile | moyen | difficile ;  theme : « Mat en 2 », « Fourchette », « Gain de matériel »…
//   source       {partie, coup[, variante]} ou {ouverture, variante, coup} — absent pour Lichess
//   explication  commentaire du coup dans la partie — absent pour Lichess
//
//   node tools/generer-problemes.js            (4 moteurs en parallèle ; compter 15 à 30 minutes)
//   node tools/generer-problemes.js --cache    (réutilise tools/.cache-problemes.json s'il existe)
const fs=require('fs'),path=require('path'),os=require('os'),{fork}=require('child_process');
const RAC=path.join(__dirname,'..');
const {Chess}=require(path.join(RAC,'analyse','chess.js'));
const PROF=18,PROF_TRI=10,MARGE=150,MAX_COUPS=3,MAX_MAT=5;

/* ---------- moteur (un par processus) ---------- */
function moteur(){
  const sf=require(path.join(RAC,'analyse','stockfish.js'))();
  let job=null,attente=null;
  sf.onmessage=l=>{l=String(l);
    if(l==='readyok'&&attente){const a=attente;attente=null;a();return}
    const j=job;if(!j)return;
    if(l.startsWith('info')&&l.includes(' pv ')&&!/ (lower|upper)bound/.test(l)){
      const s=l.match(/ score (cp|mate) (-?\d+)/);if(!s)return;
      const mp=+((l.match(/ multipv (\d+)/)||[0,1])[1]);
      // Score du point de vue du camp au trait. Les lignes « info » finissent parfois par « bmc x » : on l'ôte.
      j.lignes[mp-1]={sc:s[1]==='mate'?{m:+s[2]}:{cp:+s[2]},pv:l.split(' pv ')[1].trim().split(' ').filter(x=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x))};
    }else if(l.startsWith('bestmove')){job=null;j.fin(j.lignes.filter(Boolean))}
  };
  const pret=()=>new Promise(r=>{attente=r;sf.postMessage('isready')});
  ['uci','setoption name Hash value 32'].forEach(x=>sf.postMessage(x));
  let mpv=0;
  return {
    nouveau:async()=>{sf.postMessage('ucinewgame');await pret()},
    analyser:async(fen,prof,mp)=>{if(mp!==mpv){sf.postMessage('setoption name MultiPV value '+mp);mpv=mp}await pret();
      return new Promise(fin=>{job={lignes:[],fin};sf.postMessage('position fen '+fen);sf.postMessage('go depth '+prof)})}
  };
}
const val=sc=>sc.m!=null?(sc.m>0?100000-sc.m:-100000-sc.m):sc.cp;
const uciDe=m=>m.from+m.to+(m.promotion||'');
function jouer(c,u){return c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'})}
function cleFen(f){return f.split(' ').slice(0,4).join(' ')}

// Vérifie un candidat ; renvoie {ok:true, solution, alternatives, mat, eval} ou {ok:false, raison}.
async function verifier(E,cand){
  await E.nouveau();
  const c=new Chess(cand.fen);
  const m0=c.move(cand.coup,{sloppy:true});if(!m0)return {ok:false,raison:'coup illégal'};c.undo();
  if(c.moves().length<2)return {ok:false,raison:'coup forcé (un seul coup légal)'};
  // Tri rapide en profondeur 10 pour écarter tout de suite les coups ordinaires.
  const t=await E.analyser(c.fen(),PROF_TRI,2);
  if(t.length>1&&t[0].sc.m==null&&val(t[0].sc)-val(t[1].sc)<MARGE/2&&t[0].pv[0]!==uciDe(m0))return {ok:false,raison:`pas le meilleur coup (tri, ${fmt(t[0].sc)} pour ${san(c.fen(),t[0].pv[0])})`};
  const sol=[],alt={};let mat=null,ev=null;
  for(let n=0;;n++){
    const fen=c.fen();let L=await E.analyser(fen,PROF,2);
    if(!L.length)break;
    const coup=n===0?uciDe(m0):L[0].pv[0];
    // Mat : on cherche tous les coups qui matent aussi vite.
    if(L[0].sc.m>0&&L[1]&&L[1].sc.m===L[0].sc.m)L=await E.analyser(fen,PROF,6);
    const b=L[0],lc=L.find(l=>l.pv[0]===coup);
    let passe=false,raison='';
    if(b.sc.m>0){
      const vite=L.filter(l=>l.sc.m===b.sc.m).map(l=>l.pv[0]);
      if(vite.includes(coup)){passe=true;const a=vite.filter(u=>u!==coup).map(u=>san(fen,u));if(a.length)alt[sol.length]=a}
      else raison=`le meilleur coup est ${san(fen,b.pv[0])} (${fmt(b.sc)})${lc?', et non '+san(fen,coup)+' ('+fmt(lc.sc)+')':''}`;
      if(passe&&n===0)mat=b.sc.m;
    }else if(b.pv[0]!==coup)raison=`le meilleur coup est ${san(fen,b.pv[0])} (${fmt(b.sc)})${lc?', '+san(fen,coup)+' : '+fmt(lc.sc):''}`;
    else if(L.length<2)raison='un seul coup légal';
    else if(val(b.sc)-val(L[1].sc)<MARGE)raison=`${san(fen,coup)} (${fmt(b.sc)}) n'a que ${((val(b.sc)-val(L[1].sc))/100).toFixed(2)} pion d'avance sur ${san(fen,L[1].pv[0])} (${fmt(L[1].sc)})`;
    else passe=true;
    if(n===0&&passe)ev=b.sc;
    if(!passe){if(n===0)return {ok:false,raison};
      sol.pop();delete alt[sol.length];break} // on retire la dernière réponse adverse : la solution finit sur un coup du joueur
    sol.push(jouer(c,coup).san);
    if(c.game_over())break;
    const nj=sol.length/2+.5;
    if(mat==null&&nj>=MAX_COUPS)break;
    if(mat!=null&&nj>=MAX_MAT)break;
    // Meilleure défense de l'adversaire
    const D=await E.analyser(c.fen(),PROF,1);if(!D.length||!D[0].pv[0])break;
    sol.push(jouer(c,D[0].pv[0]).san);
    if(c.game_over()){sol.pop();c.undo();break}
  }
  if(mat!=null&&mat>MAX_MAT)return {ok:false,raison:`mat en ${mat} : trop long`};
  if(mat!=null&&!/#$/.test(sol[sol.length-1]))return {ok:false,raison:'la suite ne va pas jusqu’au mat'};
  return {ok:true,solution:sol,alternatives:alt,mat,eval:ev};
}
function san(fen,u){try{const c=new Chess(fen),m=jouer(c,u);return m?m.san:u}catch(e){return u}}
function fmt(sc){return sc.m!=null?'mat en '+Math.abs(sc.m)+(sc.m<0?' contre':''):(sc.cp>0?'+':'')+(sc.cp/100).toFixed(2)}

/* ---------- processus enfant : vérifie sa part des candidats ---------- */
if(process.argv[2]==='--enfant'){
  const E=moteur();
  process.on('message',async m=>{const r=await verifier(E,m);process.send({i:m.i,r})});
  process.send({pret:true});
  return;
}

/* ---------- candidats ---------- */
const nettoie=s=>String(s||'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
const INFO={};
function candidats(){
  const out=[];
  const idx=JSON.parse(fs.readFileSync(path.join(RAC,'parties','games','index.json'))).parties;
  for(const id of idx){
    const g=JSON.parse(fs.readFileSync(path.join(RAC,'parties','games',id+'.json')));INFO[id]=g;
    const c=new Chess(g.fen||undefined),fens=[c.fen()];
    for(const k of g.coups){if(!c.move(k.san))throw new Error(id+' : coup impossible '+k.san);fens.push(c.fen())}
    g.coups.forEach((k,i)=>{
      if(k.nag==='!'||k.nag==='!!')out.push({type:'partie',partie:id,ply:i,fen:fens[i],avant:i?fens[i-1]:null,coup:k.san,dernier:i?g.coups[i-1].san:null,expl:nettoie(k.c||k.cl)});
      (k.variantes||[]).forEach((v,vi)=>{
        const d=new Chess(fens[v.depart==='apres'?i+1:i]);let prec=v.depart==='apres'?k.san:(i?g.coups[i-1].san:null),pf=v.depart==='apres'?fens[i]:(i?fens[i-1]:null);
        v.coups.forEach((s,j)=>{const f=d.fen(),m=d.move(s,{sloppy:true});if(!m)return;
          out.push({type:'variante',partie:id,ply:i,var:vi,vply:j,fen:f,avant:pf,coup:m.san,dernier:prec,expl:nettoie(v.texte)});prec=m.san;pf=f})
      })
    });
  }
  const OPEN=new Function(fs.readFileSync(path.join(RAC,'ouvertures','lines.js'),'utf8')+';return OPEN')();
  for(const o of OPEN)o.vars.forEach((v,vi)=>{if(!/piège|trap/i.test(v.name))return;
    const d=new Chess();let pf=null;v.m.forEach(([s,com],j)=>{const f=d.fen(),m=d.move(s,{sloppy:true});if(!m)return;
      if(j>=2)out.push({type:'ouverture',ouv:o.id,ouvNom:o.name,var:vi,varNom:v.name,ply:j,fen:f,avant:pf,coup:m.san,dernier:v.m[j-1][0],expl:nettoie(com)});pf=f})});
  return out.map((x,i)=>({...x,i}));
}

/* ---------- niveau, thème ---------- */
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
function materiel(c,col){return c.board().flat().filter(p=>p&&p.color===col).reduce((s,p)=>s+VAL[p.type],0)}
function decrire(cand,r){
  const c=new Chess(cand.fen),moi=c.turn(),lui=moi==='w'?'b':'w',avant=materiel(c,moi)-materiel(c,lui);
  const m0=c.move(r.solution[0]);c.undo();
  for(const s of r.solution)c.move(s);
  const gain=materiel(c,moi)-materiel(c,lui)-avant,nj=Math.ceil(r.solution.length/2);
  const theme=r.mat!=null?'Mat en '+r.mat:gain>=2?'Gain de matériel':'Coup décisif';
  // Niveau : longueur de la solution, et coup calme (ni prise ni échec) plus difficile à trouver.
  const calme=!m0.captured&&!/\+|#/.test(m0.san),sacrifice=m0.captured&&VAL[m0.piece]>VAL[m0.captured]+1;
  let p=nj+(calme?1:0)+(sacrifice?1:0)+(r.mat==null&&nj===1?1:0);
  const niveau=r.mat===1||p<=1?'facile':p<=2?'moyen':'difficile';
  return {theme,niveau};
}

/* ---------- programme principal ---------- */
(async()=>{
  const C=candidats();
  console.log(`${C.length} candidats (coups ! et !!, variantes, pièges d’ouvertures).`);
  const CACHE=path.join(__dirname,'.cache-problemes.json');
  let cache={};if(process.argv.includes('--cache')&&fs.existsSync(CACHE))cache=JSON.parse(fs.readFileSync(CACHE));
  const cle=x=>x.fen+'|'+x.coup;
  const res=new Array(C.length),todo=[];
  C.forEach((x,i)=>{if(cache[cle(x)])res[i]=cache[cle(x)];else todo.push(x)});
  // Positions en double : seule la première est vérifiée.
  const vu=new Map(),doubles=new Set();
  C.forEach((x,i)=>{const k=cleFen(x.fen);if(vu.has(k)){doubles.add(i);res[i]={ok:false,raison:'position en double ('+nomSrc(C[vu.get(k)])+')'}}else vu.set(k,i)});
  const file=todo.filter(x=>!doubles.has(x.i));
  const N=Math.min(4,os.cpus().length,file.length);let fait=0;const t0=Date.now();
  await Promise.all(Array.from({length:N},()=>new Promise(fin=>{
    const ch=fork(__filename,['--enfant']);
    const suivant=()=>{const x=file.shift();if(!x){ch.kill();fin();return}ch.send(x)};
    ch.on('message',m=>{if(m.pret)return suivant();res[m.i]=m.r;cache[cle(C[m.i])]=m.r;fait++;
      if(fait%10===0)console.log(`  ${fait}/${fait+file.length} vérifiés (${Math.round((Date.now()-t0)/1000)} s)`);
      fs.writeFileSync(CACHE,JSON.stringify(cache));suivant()});
  })));
  let champions=[];const ecartes=[];
  C.forEach((x,i)=>{const r=res[i];if(r&&r.ok)champions.push({x,r});else ecartes.push({x,r:r||{raison:'non vérifié'}})});
  champions=champions.filter(c=>c.x.avant&&c.x.dernier||(ecartes.push({x:c.x,r:{raison:'pas de coup adverse avant'}}),false));
  // Le joueur doit avoir une position gagnante (mat, ou au moins +1,5) : on cherche un coup qui gagne, pas une défense.
  const gagne=({r})=>r.mat!=null||(r.eval&&r.eval.cp>=MARGE);
  champions=champions.filter(c=>gagne(c)||(ecartes.push({x:c.x,r:{raison:`position pas gagnante (${fmt(c.r.eval)})`}}),false));
  // Reprise évidente : un seul coup, qui prend la pièce que l'adversaire vient de jouer.
  const reprise=c=>{if(c.r.mat!=null||c.r.solution.length>1||!c.x.dernier)return false;const m=new Chess(c.x.fen).move(c.r.solution[0]),d=c.x.dernier.match(/([a-h][1-8])(=[QRBN])?[+#]?$/);
    return !!(m&&d&&m.captured&&m.to===d[1]&&VAL[m.captured]>=VAL[m.piece])};
  champions=champions.filter(c=>!reprise(c)||(ecartes.push({x:c.x,r:{raison:'simple reprise de la pièce qui vient de jouer'}}),false));
  // Une seule position par variante (ou par piège) : la première qui passe, donc la solution la plus longue.
  const ligne=x=>x.type==='variante'?`${x.partie}|${x.ply}|${x.var}`:x.type==='ouverture'?`${x.ouv}|${x.var}`:null,premiere={};
  champions=champions.filter(c=>{const k=ligne(c.x);if(!k)return true;if(premiere[k]){ecartes.push({x:c.x,r:{raison:'même ligne que '+nomSrc(premiere[k])}});return false}premiere[k]=c.x;return true});
  // Une position qui se trouve déjà dans la solution d'un autre problème est écartée.
  const suite=c=>{const g=new Chess(c.x.fen),f=[];c.r.solution.forEach((s,i)=>{g.move(s);if(i%2)f.push(cleFen(g.fen()))});return f};
  const dans=new Map();champions.slice().sort((a,b)=>b.r.solution.length-a.r.solution.length).forEach(c=>suite(c).forEach(f=>{if(!dans.has(f))dans.set(f,c.x)}));
  champions=champions.filter(c=>{const o=dans.get(cleFen(c.x.fen));if(o&&o!==c.x){ecartes.push({x:c.x,r:{raison:'déjà dans la solution de '+nomSrc(o)}});return false}return true});
  // Ordre : les niveaux tournent (facile, moyen, difficile), en mélangeant les sources.
  const P=champions.map(({x,r})=>{const d=decrire(x,r);
    const p={id:x.type==='ouverture'?`C-${x.ouv}-${x.var}-${x.ply}`:x.type==='variante'?`C-${x.partie}-${x.ply}v${x.var}-${x.vply}`:`C-${x.partie}-${x.ply}`,
      fen:x.avant,dernier:x.dernier,solution:r.solution};
    if(Object.keys(r.alternatives).length)p.alternatives=r.alternatives;
    p.niveau=d.niveau;p.theme=d.theme;
    // La source garde de quoi la présenter après la solution, même hors ligne : joueurs, lieu, année ou nom du piège.
    if(x.type==='ouverture')p.source={ouverture:x.ouv,variante:x.var,coup:x.ply,nom:`${x.varNom.replace(/\s*\(piège\)/i,'')} (${x.ouvNom})`};
    else{const g=INFO[x.partie];p.source={partie:x.partie,coup:x.ply,...(x.type==='variante'?{variante:x.var}:{}),joueurs:`${g.blancs} – ${g.noirs}`,lieu:g.lieu,annee:g.annee}}
    p.explication=x.expl;return p});
  const tri=ordonner(P);
  // Lichess
  const LF=path.join(__dirname,'problemes-lichess.json');
  const lichess=fs.existsSync(LF)?JSON.parse(fs.readFileSync(LF)):[];
  if(!lichess.length)console.log('ATTENTION : tools/problemes-lichess.json absent ou vide (lancer tools/importer-lichess.js).');
  const sortie={v:1,debut:'2026-12-14',lichess,champions:tri};
  const txt=JSON.stringify(sortie);
  fs.mkdirSync(path.join(RAC,'probleme'),{recursive:true});
  fs.writeFileSync(path.join(RAC,'probleme','problemes.json'),txt+'\n');
  console.log(`\nProblèmes des champions retenus : ${tri.length}`);
  for(const p of tri)console.log(`  ${p.id.padEnd(34)} ${p.niveau.padEnd(9)} ${p.theme.padEnd(17)} ${p.solution.join(' ')}`);
  console.log(`\nProblèmes écartés : ${ecartes.length}`);
  for(const {x,r} of ecartes)console.log(`  ${nomSrc(x)} — ${x.coup} : ${r.raison}`);
  console.log(`\nprobleme/problemes.json : ${lichess.length} problèmes Lichess + ${tri.length} problèmes des champions, ${(Buffer.byteLength(txt)/1024).toFixed(1)} Ko`);
  process.exit(0);
})();
function nomSrc(x){return x.type==='ouverture'?`${x.ouv} « ${x.varNom} » coup ${x.ply+1}`:`${x.partie} coup ${x.ply+1}${x.type==='variante'?` variante ${x.var+1}.${x.vply+1}`:''}`}
function ordonner(P){
  const par={facile:[],moyen:[],difficile:[]};P.forEach(p=>par[p.niveau].push(p));
  // Dans chaque niveau, on alterne les parties pour ne pas enchaîner deux fois la même.
  for(const k in par){const g={};par[k].forEach(p=>{const s=p.source.partie||p.source.ouverture;(g[s]=g[s]||[]).push(p)});
    const files=Object.values(g),o=[];while(files.some(f=>f.length))for(const f of files)if(f.length)o.push(f.shift());par[k]=o}
  const out=[],N=['facile','moyen','difficile'];
  for(let i=0;out.length<P.length;i++){const k=N[i%3];if(par[k].length)out.push(par[k].shift());
    else{const autre=N.find(n=>par[n].length);if(autre)out.push(par[autre].shift())}}
  return out;
}
