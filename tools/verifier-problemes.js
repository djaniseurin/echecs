#!/usr/bin/env node
// Vérifie probleme/problemes.json et le calendrier du Problème du jour :
//   FEN valides, dernier coup et solutions légaux (alternatives comprises), solutions qui finissent par un coup du joueur,
//   identifiants uniques, niveaux et thèmes renseignés, sources existantes, fichier léger (< 100 Ko),
//   et le même problème pour une même date (heure du jour, changement d'heure, dimanche = problème des champions).
//   node tools/verifier-problemes.js
const fs=require('fs'),path=require('path');
const RAC=path.join(__dirname,'..');
const {Chess}=require(path.join(RAC,'analyse','chess.js'));
const Cal=require(path.join(RAC,'probleme','calendrier.js'));
const FICHIER=path.join(RAC,'probleme','problemes.json');
const txt=fs.readFileSync(FICHIER,'utf8'),data=JSON.parse(txt);
const err=[];const e=(id,m)=>err.push(id+' : '+m);
// Phrases vides, qui n'expliquent rien.
const VIDES=['C’est la suite de la partie.',"C'est la suite de la partie.",'Mat en quelques coups.','Un mat en quelques coups.'];
const PARTIES=new Set(JSON.parse(fs.readFileSync(path.join(RAC,'parties','games','index.json'))).parties);
const OPEN=new Function(fs.readFileSync(path.join(RAC,'ouvertures','lines.js'),'utf8')+';return OPEN')();
const tous=[...data.lichess,...data.champions],ids=new Set();
if(Buffer.byteLength(txt)>=100*1024)e('fichier',`${(Buffer.byteLength(txt)/1024).toFixed(1)} Ko (100 Ko au plus)`);
if(data.lichess.length+data.champions.length<60)e('fichier','moins de 60 problèmes');
for(const p of tous){
  if(!p.id)e('?','problème sans id');if(ids.has(p.id))e(p.id,'id en double');ids.add(p.id);
  const c=new Chess();const v=c.validate_fen(p.fen);if(!v.valid){e(p.id,'FEN invalide : '+v.error);continue}
  c.load(p.fen);
  if(!p.dernier||!c.move(p.dernier))e(p.id,'dernier coup illégal : '+p.dernier);
  const joueur=c.turn();
  if(!Array.isArray(p.solution)||!p.solution.length||p.solution.length%2===0)e(p.id,'la solution doit finir par un coup du joueur');
  (p.solution||[]).forEach((s,i)=>{
    for(const a of (p.alternatives||{})[i]||[]){const t=new Chess(c.fen());if(!t.move(a))e(p.id,`alternative illégale au coup ${i+1} : ${a}`)}
    if(c.turn()!==(i%2?(joueur==='w'?'b':'w'):joueur))e(p.id,'camp au trait inattendu au coup '+(i+1));
    if(!c.move(s))e(p.id,`coup ${i+1} illégal : ${s}`)});
  if(/^Mat en/.test(p.theme)&&!c.in_checkmate())e(p.id,'thème « Mat » mais la solution ne mate pas');
  if(!['facile','moyen','difficile'].includes(p.niveau))e(p.id,'niveau inconnu : '+p.niveau);
  if(!p.theme)e(p.id,'thème manquant');
  if(p.id.startsWith('C-')){
    const s=p.source||{};
    if(s.partie&&!PARTIES.has(s.partie))e(p.id,'partie inconnue : '+s.partie);
    if(s.ouverture&&!OPEN.some(o=>o.id===s.ouverture&&o.vars[s.variante]))e(p.id,'ouverture inconnue : '+s.ouverture);
    if(!s.partie&&!s.ouverture)e(p.id,'source manquante');
    if(!p.explication)e(p.id,'explication manquante');
    else{
      // L'explication décrit la solution affichée : elle ne cite pas un autre nombre de coups de mat que le thème…
      const N=/^Mat en (\d+)/.test(p.theme)?+p.theme.match(/^Mat en (\d+)/)[1]:null;
      for(const n of matsCites(p.explication))if(n!==N)e(p.id,`l'explication parle d'un mat en ${n}, le thème est « ${p.theme} »`);
      // … n'est pas une phrase vide…
      if(VIDES.some(v=>p.explication.trim().toLowerCase()===v.toLowerCase()))e(p.id,'explication vide : « '+p.explication+' »');
      // … et les coups qu'elle annonce (« Qf6+ : … ») sont ceux de la solution.
      for(const m of p.explication.matchAll(/(?:^|\. )((?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?) : /g))
        if(!p.solution.includes(m[1]))e(p.id,`l'explication cite ${m[1]}, absent de la solution`);
    }
  }else if(!/^L-\w+$/.test(p.id))e(p.id,'id Lichess attendu « L-xxxxx »');
}
// Nombres de coups de mat cités dans un texte (« mat en 7 », « mat en sept coups »).
function matsCites(t){const M={un:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10};
  return [...String(t).matchAll(/mat en (\d+|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b/gi)].map(m=>+m[1]||M[m[1].toLowerCase()])}
// Même problème pour une même date : à toute heure, avant et après les changements d'heure, et d'un appel à l'autre.
const choix=d=>Cal.probleme(data,Cal.jour(d)).p.id;
if(Cal.jour(new Date(2026,11,14,0,0,1))!==0||Cal.jour(new Date(2026,11,14,23,59,59))!==0)e('calendrier','le 14/12/2026 doit être le jour 0');
if(choix(new Date(2026,11,14,8))!==data.lichess[0].id)e('calendrier','le 14/12/2026 doit donner le 1er problème');
for(let n=-20;n<800;n++){
  const d=Cal.dateDe(n),a=choix(new Date(d.getFullYear(),d.getMonth(),d.getDate(),0,0,1)),b=choix(new Date(d.getFullYear(),d.getMonth(),d.getDate(),23,59,59));
  if(a!==b)e('calendrier',`${Cal.cle(d)} : ${a} le matin, ${b} le soir`);
  if(Cal.jour(d)!==n)e('calendrier',`${Cal.cle(d)} : jour ${Cal.jour(d)} au lieu de ${n}`);
  const r=Cal.probleme(data,n);if(!r.p)e('calendrier','aucun problème le '+Cal.cle(d));
  if((d.getDay()===0)!==r.champion)e('calendrier',`${Cal.cle(d)} : ${r.champion?'problème des champions un jour de semaine':'dimanche sans problème des champions'}`);
}
// Tous les problèmes reviennent (la liste recommence au début quand elle est finie).
const vus=new Set();for(let n=0;n<7*Math.max(Math.ceil(data.lichess.length/6),data.champions.length);n++)vus.add(Cal.probleme(data,n).p.id);
if(vus.size!==tous.length)e('calendrier',`${tous.length-vus.size} problèmes jamais proposés`);
if(err.length){console.log(err.length+' erreur(s) :\n  '+err.slice(0,50).join('\n  '));process.exit(1)}
console.log(`OK : ${data.lichess.length} problèmes Lichess + ${data.champions.length} problèmes des champions, ${(Buffer.byteLength(txt)/1024).toFixed(1)} Ko ; calendrier vérifié sur 820 jours.`);
