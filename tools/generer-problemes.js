#!/usr/bin/env node
// Génère probleme/problemes.json, la liste des « Problèmes du jour ».
//
//  1. « Le problème des champions » (le dimanche) : tirés du contenu du site, puis vérifiés par Stockfish.
//     Sources : les coups marqués ! ou !! des 20 parties célèbres (parties/games/*.json), les coups de leurs
//     variantes, et les pièges de ouvertures/lines.js (variantes dont le nom contient « piège »).
//     Vérification (Stockfish 10 de analyse/stockfish.js, profondeur 18, MultiPV 2) :
//       - le coup du joueur doit être le meilleur, avec au moins 1,5 pion d'avance sur le 2e meilleur coup,
//         ou être un mat (les autres coups qui matent aussi vite sont acceptés : « alternatives ») ;
//       - la réponse de l’adversaire est la meilleure défense du moteur, ou celle de la partie si elle est aussi
//         bonne (même mat, ou 50 centipions d’écart au plus) ;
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
//   explication  ce que fait la solution (commentaires de la partie, ou explique.js) — absent pour Lichess
//
//   node tools/generer-problemes.js            (4 moteurs en parallèle ; compter 15 à 30 minutes)
//   node tools/generer-problemes.js --cache    (réutilise tools/.cache-problemes.json s'il existe)
const fs=require('fs'),path=require('path'),os=require('os'),{fork}=require('child_process');
const RAC=path.join(__dirname,'..');
const {Chess}=require(path.join(RAC,'analyse','chess.js'));
const PROF=18,PROF_TRI=10,PROF_CTRL=16,MARGE=150,ECART_PARTIE=50,MAX_COUPS=3,MAX_MAT=5;
// Problèmes écartés à la main (vérifiés à part avec Stockfish).
const EXCLUS={'C-immortelle-39v0-1':'Stockfish (profondeur 16) donne le camp qui joue perdant (−2,6)',
  'C-steinitz-bardeleben-32':'d5 : écart trop faible avec le 2e meilleur coup'};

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
    // cherche : liste de coups UCI à étudier seuls (searchmoves), pour connaître le score d'un coup précis.
    analyser:async(fen,prof,mp,cherche)=>{if(mp!==mpv){sf.postMessage('setoption name MultiPV value '+mp);mpv=mp}await pret();
      return new Promise(fin=>{job={lignes:[],fin};sf.postMessage('position fen '+fen);sf.postMessage('go depth '+prof+(cherche?' searchmoves '+cherche.join(' '):''))})}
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
  // Contrôle en profondeur 16 : la position doit aussi être gagnante à cette profondeur.
  const ctrl=(await E.analyser(c.fen(),PROF_CTRL,1))[0];
  await E.nouveau();
  const sol=[],alt={};let mat=null,ev=null;
  // La solution suit-elle encore la partie (ou la variante, le piège) ?
  const ligne=cand.ligne||[],suit=()=>sol.every((x,i)=>ligne[i]===x);
  const uciSrc=(fen,sn)=>{if(!sn)return null;try{const m=new Chess(fen).move(sn);return m&&uciDe(m)}catch(e){return null}};
  for(let n=0;;n++){
    const fen=c.fen();let L=await E.analyser(fen,PROF,2);
    if(!L.length)break;
    let coup=n===0?uciDe(m0):L[0].pv[0];
    // Mat : si le coup de la partie mate aussi vite, on le garde (le moteur en fait une alternative).
    if(n>0&&L[0].sc.m>0&&suit()){const u=uciSrc(fen,ligne[sol.length]);if(u&&u!==coup){const S=(await E.analyser(fen,PROF,1,[u]))[0];if(S&&S.sc.m===L[0].sc.m)coup=u}}
    // Mat : on cherche tous les coups qui matent aussi vite.
    if(L[0].sc.m>0&&L[1]&&L[1].sc.m===L[0].sc.m)L=await E.analyser(fen,PROF,6);
    if(n>0&&L[0].sc.m>0&&!L.some(l=>l.pv[0]===coup))L=L.concat(await E.analyser(fen,PROF,1,[coup]));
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
    // Meilleure défense de l'adversaire ; celle de la partie si elle est aussi bonne (même mat, ou 50 centipions d'écart au plus).
    const fd=c.fen(),D=await E.analyser(fd,PROF,1);if(!D.length||!D[0].pv[0])break;
    let rep=D[0].pv[0];
    if(suit()){const u=uciSrc(fd,ligne[sol.length]);if(u&&u!==rep){const S=(await E.analyser(fd,PROF,1,[u]))[0];
      if(S&&(D[0].sc.m!=null?S.sc.m===D[0].sc.m:S.sc.m==null&&Math.abs(S.sc.cp-D[0].sc.cp)<=ECART_PARTIE))rep=u}}
    sol.push(jouer(c,rep).san);
    if(c.game_over()){sol.pop();c.undo();break}
  }
  if(mat!=null&&mat>MAX_MAT)return {ok:false,raison:`mat en ${mat} : trop long`};
  if(mat!=null&&!/#$/.test(sol[sol.length-1]))return {ok:false,raison:'la suite ne va pas jusqu’au mat'};
  return {ok:true,solution:sol,alternatives:alt,mat,eval:ev,ctrl:ctrl&&ctrl.sc};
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
      if(k.nag==='!'||k.nag==='!!')out.push({type:'partie',partie:id,ply:i,fen:fens[i],avant:i?fens[i-1]:null,coup:k.san,dernier:i?g.coups[i-1].san:null,
        ligne:g.coups.slice(i).map(x=>x.san),coms:g.coups.slice(i).map(x=>nettoie(x.c||x.cl)||null)});
      (k.variantes||[]).forEach((v,vi)=>{
        const d=new Chess(fens[v.depart==='apres'?i+1:i]);let prec=v.depart==='apres'?k.san:(i?g.coups[i-1].san:null),pf=v.depart==='apres'?fens[i]:(i?fens[i-1]:null);
        const sans=[];{const t=new Chess(d.fen());for(const x of v.coups){const m=t.move(x,{sloppy:true});if(!m)break;sans.push(m.san)}}
        // Les coups d'une variante n'ont pas de commentaire à eux : l'explication viendra de explique.js.
        v.coups.forEach((s,j)=>{const f=d.fen(),m=d.move(s,{sloppy:true});if(!m)return;
          out.push({type:'variante',partie:id,ply:i,var:vi,vply:j,fen:f,avant:pf,coup:m.san,dernier:prec,ligne:sans.slice(j),coms:null});prec=m.san;pf=f})
      })
    });
  }
  const OPEN=new Function(fs.readFileSync(path.join(RAC,'ouvertures','lines.js'),'utf8')+';return OPEN')();
  for(const o of OPEN)o.vars.forEach((v,vi)=>{if(!/piège|trap/i.test(v.name))return;
    const sans=[];{const t=new Chess();for(const [x] of v.m){const m=t.move(x,{sloppy:true});if(!m)break;sans.push(m.san)}}
    const d=new Chess();let pf=null;v.m.forEach(([s],j)=>{const f=d.fen(),m=d.move(s,{sloppy:true});if(!m)return;
      if(j>=2)out.push({type:'ouverture',ouv:o.id,ouvNom:o.name,var:vi,varNom:v.name,ply:j,fen:f,avant:pf,coup:m.san,dernier:v.m[j-1][0],
        ligne:sans.slice(j),coms:v.m.slice(j).map(x=>nettoie(x[1])||null)});pf=f})});
  return out.map((x,i)=>({...x,i}));
}

/* ---------- explication ---------- */
// Elle décrit la solution affichée : commentaires de la partie tant que la solution la suit, sinon les phrases
// de explique.js (ce que fait chaque coup du joueur). Les commentaires vides ou qui citent un autre mat sont écartés.
const X=require(path.join(RAC,'explique.js'));X.utiliser(Chess);
const LIM_EXPL=160;
const VIDES=/^(c[’']est la suite de la partie|(un )?mat en quelques coups)\.?$/i;
const MOTS={un:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10};
// Nombres de coups de mat cités dans un texte (« mat en 7 », « mat en sept coups »).
function matsCites(t){return [...String(t).matchAll(/mat en (\d+|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b/gi)].map(m=>+m[1]||MOTS[m[1].toLowerCase()])}
const GENERIQUES=['Coup calme : il prépare la suite.','Un coup tranquille, qui garde la position en ordre.','Coup d’attente : rien ne se gâte, la suite se prépare.','Un coup simple, sans risque immédiat.'];
function phraseCoup(fen,sn){const r=X.expliquer(fen,sn,{qualite:'bon'});let t=r?r.phrase:'';
  for(const g of GENERIQUES)t=t.replace(g,'');return {t:t.trim(),motifs:r?r.motifs:[]}}
// Phrase de explique.js trop générale pour le premier coup : seulement un échec, un gain de matériel alors que
// le thème est un mat, ou une enfilade que la solution n'exécute pas (la pièce de derrière n'est pas prise).
function generique(motifs,x,r){
  const pos=motifs.filter(m=>m.signe>0&&m.id!=='echec').map(m=>m.id);
  if(motifs.some(m=>m.id==='echec')&&!pos.length)return true;
  if(r.mat!=null&&pos.length&&pos.every(id=>['gain','echange'].includes(id)))return true;
  const en=motifs.find(m=>m.id==='enfilade');
  if(en&&en.derriere){const c=new Chess(x.fen);const pris=r.solution.some((s,i)=>{const m=c.move(s);return i%2===0&&m.to===en.derriere.sq&&m.captured});if(!pris)return true}
  return false;
}
// Résultat de la suite, dit simplement : le mat, ou ce que le joueur gagne au bout de la ligne du moteur.
const NOMP={q:['la dame','e'],r:['une tour','e'],b:['un fou',''],n:['un cavalier',''],p:['un pion','']};
const COUL={w:['blanc','blanche'],b:['noir','noire']},CAMP={w:'Blancs',b:'Noirs'};
const piece=(t,col)=>NOMP[t][0]+' '+COUL[col][NOMP[t][1]?1:0];
async function resultat(x,r){
  const c=new Chess(x.fen),moi=c.turn(),lui=moi==='w'?'b':'w';
  const coups=r.solution.map(s=>c.move(s));
  if(r.mat!=null){
    if(coups.filter((m,i)=>i%2===0).every(m=>/[+#]/.test(m.san)))return `Échec après échec, le roi ${COUL[lui][0]} est poussé vers le mat.`;
    return `Les ${CAMP[moi]} forcent le mat en ${r.mat} coups.`}
  // Ligne du moteur après la solution (profondeur 18), arrêtée sur un coup qui ne prend rien (échanges terminés).
  const k='suite2|'+c.fen();let S=CACHE_SUITE[k];
  if(!S){const E=moteurPrincipal();await E.nouveau();const L=await E.analyser(c.fen(),PROF,1);S=CACHE_SUITE[k]={pv:(L[0]&&L[0].pv||[]).slice(0,12),sc:L[0]&&L[0].sc}}
  // Le moteur voit un mat (score du point de vue de l'adversaire, au trait) : échecs répétés, ou mat forcé.
  if(S.sc&&S.sc.m<0){const t=new Chess(c.fen()),mes=[];S.pv.forEach((u,i)=>{const m=jouer(t,u);if(m&&i%2===1)mes.push(m)});
    const echecs=[...coups.filter((m,i)=>i%2===0),...mes].every(m=>/[+#]/.test(m.san));
    return echecs?`Échec après échec, le roi ${COUL[lui][0]} est poussé vers le mat.`:`La suite est forcée : les ${CAMP[moi]} finissent par mater.`}
  const ligne=[];for(const u of S.pv.slice(0,10)){const m=jouer(c,u);if(!m)break;ligne.push(m)}
  while(ligne.length&&ligne[ligne.length-1].captured){ligne.pop();c.undo()}
  if(c.in_checkmate())return `La suite est forcée : les ${CAMP[moi]} finissent par mater.`;
  const compte=(g,col)=>{const n={q:0,r:0,b:0,n:0,p:0};g.board().flat().forEach(p=>{if(p&&p.color===col&&p.type!=='k')n[p.type]++});return n};
  const d=new Chess(x.fen),a={[moi]:compte(d,moi),[lui]:compte(d,lui)},b={[moi]:compte(c,moi),[lui]:compte(c,lui)};
  const perte=col=>Object.fromEntries(Object.keys(VAL).filter(t=>t!=='k').map(t=>[t,a[col][t]-b[col][t]]));
  const pl=perte(lui),pm=perte(moi),ordre=['q','r','b','n','p'];
  const gagne=ordre.find(t=>pl[t]>pm[t]),donne=ordre.find(t=>pm[t]>pl[t]);
  if(gagne&&(!donne||VAL[gagne]>VAL[donne]))return `Les ${CAMP[moi]} gagnent ${piece(gagne,lui)}${donne?' contre '+NOMP[donne][0]:''}.`;
  // Pas de matériel gagné tout de suite : le roi adverse est chassé (échecs répétés) ou privé de roque.
  const mes=[...coups.filter((m,i)=>i%2===0),...ligne.filter((m,i)=>i%2===1)],nEch=mes.filter(m=>/[+#]/.test(m.san)).length;
  if(mes.length>=3&&nEch*3>=mes.length*2)return `Échec après échec, le roi ${COUL[lui][0]} est traqué : l’attaque des ${CAMP[moi]} est décisive.`;
  const rep=coups[1]||ligne[0],droits=new Chess(x.fen).fen().split(' ')[2],roq=lui==='w'?/[KQ]/:/[kq]/;
  if(rep&&rep.piece==='k'&&!/O-O/.test(rep.san)&&roq.test(droits))return `Le roi ${COUL[lui][0]} doit bouger : il ne pourra plus roquer et reste coincé au centre.`;
  return `La suite donne aux ${CAMP[moi]} une position gagnante.`;
}
const TACTIQUES=['mat','doubleEchec','echecDecouverte','attaqueDecouverte','fourchette','clouage','enfilade','gain','piegee','menaceMat','promotion'];
let CACHE_SUITE={},E0=null;
const moteurPrincipal=()=>E0||(E0=moteur());
async function expliquer(x,r){
  const c=new Chess(x.fen),parts=[];let suit=true,resume=false;
  for(const [i,s] of r.solution.entries()){const fen=c.fen();if(x.ligne[i]!==s)suit=false;
    if(i%2===0){let t=suit&&x.coms?x.coms[i]:null;
      if(t&&(VIDES.test(t)||matsCites(t).some(n=>n!==r.mat)))t=null;
      if(!t){const f=phraseCoup(fen,s);t=f.t;
        if(i===0&&generique(f.motifs,x,r)){t=await resultat(x,r);resume=true}
        // Le premier coup résume déjà la suite : un simple échec plus loin n'apporte rien.
        else if(i>0&&resume&&f.motifs.every(m=>m.id==='echec'||m.signe<=0))t=null;
        // Problème de mat : un échec sans motif tactique (colonne ouverte, simple échec…) est dit par son effet.
        else if(i>0&&r.mat!=null&&/\+$/.test(s)&&!f.motifs.some(m=>m.signe>0&&TACTIQUES.includes(m.id))){
          const roi=new Chess(fen).turn()==='w'?'noir':'blanc';t=`Le roi ${roi} est chassé, et le mat suit.`}}
      if(t||i===0)parts.push({s,t})}
    c.move(s)}
  // Un coup du joueur sans phrase précise (coup calme) : il prépare le coup suivant de la solution.
  parts.forEach((p,i)=>{if(!p.t){const n=parts[i+1];p.t=n?`Un coup calme qui prépare ${n.s}.`:''}});
  for(let i=parts.length-1;i>=0;i--)if(!parts[i].t)parts.splice(i,1);
  if(!parts.length)return null;
  // Un seul coup du joueur : la phrase seule. Plusieurs : chaque phrase précédée de son coup, tant que ça tient.
  if(r.solution.length===1)return parts[0].t;
  let out='';for(const p of parts){const a=(out?out+' ':'')+p.s+' : '+p.t;if(out&&a.length>LIM_EXPL)break;out=a}
  return out;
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
  // Niveau : mat en 1 ou prise évidente → facile ; mat en 2 ou suite de 2 coups → moyen ;
  // au-delà, ou premier coup calme (ni prise ni échec) → difficile.
  const calme=!m0.captured&&!/\+|#/.test(m0.san);
  // Prise évidente : un seul coup, qui prend une pièce de valeur au moins égale, ou une pièce que l'adversaire ne peut pas reprendre.
  const g=new Chess(cand.fen);g.move(m0.san);const reprise=g.moves({verbose:true}).some(m=>m.to===m0.to);
  const prise=nj===1&&m0.captured&&(VAL[m0.captured]>=VAL[m0.piece]||!reprise);
  const niveau=r.mat===1||(prise&&!calme)?'facile':calme||nj>2?'difficile':'moyen';
  return {theme,niveau};
}

/* ---------- programme principal ---------- */
(async()=>{
  const C=candidats();
  console.log(`${C.length} candidats (coups ! et !!, variantes, pièges d’ouvertures).`);
  const CACHE=path.join(__dirname,'.cache-problemes.json');
  let cache={};if(process.argv.includes('--cache')&&fs.existsSync(CACHE))cache=JSON.parse(fs.readFileSync(CACHE));
  // La clé du cache contient la ligne de la source : la réponse adverse en dépend.
  const cle=x=>'v2|'+x.fen+'|'+x.coup+'|'+(x.ligne||[]).slice(0,10).join(' ');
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
  // Contrôle en profondeur 16, et liste d'exclusion.
  champions=champions.filter(c=>{const s=c.r.ctrl;if(s&&(s.m!=null?s.m<0:s.cp<0)){ecartes.push({x:c.x,r:{raison:`perdant en profondeur ${PROF_CTRL} (${fmt(s)})`}});return false}return true});
  champions=champions.filter(c=>{const e=EXCLUS[idDe(c.x)];if(e){ecartes.push({x:c.x,r:{raison:e}});return false}return true});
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
  CACHE_SUITE=cache;
  const P=[];for(const {x,r} of champions)P.push(await (async()=>{const d=decrire(x,r);
    const p={id:idDe(x),
      fen:x.avant,dernier:x.dernier,solution:r.solution};
    if(Object.keys(r.alternatives).length)p.alternatives=r.alternatives;
    p.niveau=d.niveau;p.theme=d.theme;
    // La source garde de quoi la présenter après la solution, même hors ligne : joueurs, lieu, année ou nom du piège.
    if(x.type==='ouverture')p.source={ouverture:x.ouv,variante:x.var,coup:x.ply,nom:`${x.varNom.replace(/\s*\(piège\)/i,'')} (${x.ouvNom})`};
    else{const g=INFO[x.partie];p.source={partie:x.partie,coup:x.ply,...(x.type==='variante'?{variante:x.var}:{}),joueurs:`${g.blancs} – ${g.noirs}`,lieu:g.lieu,annee:g.annee}}
    p.explication=await expliquer(x,r);return p})());
  fs.writeFileSync(CACHE,JSON.stringify(cache));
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
  for(const p of tri)console.log(`  ${p.id.padEnd(34)} ${p.niveau.padEnd(9)} ${p.theme.padEnd(17)} ${p.solution.join(' ')}\n      ${p.explication}`);
  console.log(`\nProblèmes écartés : ${ecartes.length}`);
  for(const {x,r} of ecartes)console.log(`  ${nomSrc(x)} — ${x.coup} : ${r.raison}`);
  console.log(`\nprobleme/problemes.json : ${lichess.length} problèmes Lichess + ${tri.length} problèmes des champions, ${(Buffer.byteLength(txt)/1024).toFixed(1)} Ko`);
  process.exit(0);
})();
function idDe(x){return x.type==='ouverture'?`C-${x.ouv}-${x.var}-${x.ply}`:x.type==='variante'?`C-${x.partie}-${x.ply}v${x.var}-${x.vply}`:`C-${x.partie}-${x.ply}`}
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
