#!/usr/bin/env node
// Choisit 365 problèmes dans la base de problèmes Lichess (licence CC0) et écrit tools/problemes-lichess.json,
// repris ensuite par tools/generer-problemes.js dans probleme/problemes.json.
//
// 1. Télécharger la base (environ 300 Mo, NE PAS l'ajouter au dépôt : elle est dans .gitignore) :
//      https://database.lichess.org/lichess_db_puzzle.csv.zst
// 2. node tools/importer-lichess.js chemin/vers/lichess_db_puzzle.csv.zst
// 3. node tools/generer-problemes.js
//
// Critères : Popularity ≥ 90, NbPlays ≥ 1 000, au plus 6 coups dans la solution ;
// niveaux selon Rating : facile 800–1300, moyen 1300–1700, difficile 1700–2100.
// Thèmes variés, niveaux qui tournent (facile, moyen, difficile), jamais deux fois la même ouverture d'affilée.
// Le tirage est déterministe (empreinte de l'identifiant Lichess) : relancer donne la même liste.
// Format Lichess : le premier coup de Moves est celui de l'adversaire ; la page le joue avec une petite animation.
// Les coups UCI sont convertis en SAN avec chess.js. On garde l'identifiant Lichess (id « L-xxxxx »),
// mais aucun lien vers la partie d'origine (il dévoilerait la solution).
const fs=require('fs'),path=require('path'),zlib=require('zlib'),readline=require('readline');
const {Chess}=require(path.join(__dirname,'..','analyse','chess.js'));
const FICHIER=process.argv[2]||path.join(__dirname,'..','lichess_db_puzzle.csv.zst');
const NB=365,PAR_CASE=60;
const NIVEAUX=[['facile',800,1300],['moyen',1300,1700],['difficile',1700,2100]];

// Thèmes Lichess → français. Ordre = priorité pour le thème principal.
const MATS={smotheredMate:'Mat à l’étouffée',backRankMate:'Mat du couloir',anastasiaMate:'Mat d’Anastasie',arabianMate:'Mat arabe',
  bodenMate:'Mat de Boden',doubleBishopMate:'Mat des deux fous',dovetailMate:'Mat de la queue d’aronde',hookMate:'Mat du crochet',
  epauletteMate:'Mat de l’épaulette',killBoxMate:'Mat de la boîte',vukovicMate:'Mat de Vukovic',balestraMate:'Mat de la balestra',
  blindSwineMate:'Mat des cochons aveugles',cornerMate:'Mat du coin',morphysMate:'Mat de Morphy',operaMate:'Mat de l’Opéra',
  pillsburysMate:'Mat de Pillsbury',swallowstailMate:'Mat de la queue d’hirondelle',triangleMate:'Mat du triangle'};
const MATN={mateIn1:'Mat en 1',mateIn2:'Mat en 2',mateIn3:'Mat en 3',mateIn4:'Mat en 4',mateIn5:'Mat en 5'};
const MOTIFS={fork:'Fourchette',pin:'Clouage',skewer:'Enfilade',discoveredAttack:'Attaque à la découverte',doubleCheck:'Échec double',
  deflection:'Déviation',attraction:'Attraction',clearance:'Dégagement',interference:'Interception',intermezzo:'Coup intermédiaire',
  xRayAttack:'Attaque aux rayons X',trappedPiece:'Pièce piégée',capturingDefender:'Élimination du défenseur',hangingPiece:'Pièce en prise',
  sacrifice:'Sacrifice',quietMove:'Coup calme',zugzwang:'Zugzwang',underPromotion:'Sous-promotion',promotion:'Promotion',
  advancedPawn:'Pion avancé',enPassant:'Prise en passant',defensiveMove:'Coup de défense',exposedKing:'Roi exposé',
  attackingF2F7:'Attaque sur f2/f7',kingsideAttack:'Attaque sur le roque',queensideAttack:'Attaque à l’aile dame',castling:'Roque'};
const FINS={crushing:'Coup décisif',advantage:'Gain de matériel',equality:'Égalisation'};
// Motifs courants : deux places à chaque tour du tirage, pour qu'ils restent les plus fréquents.
const COURANTS=new Set(['fork','pin','skewer','discoveredAttack','deflection','attraction','hangingPiece','mateIn2','sacrifice','trappedPiece','capturingDefender']);

function principal(th){
  const t=new Set(th);
  const n=Object.keys(MATN).find(k=>t.has(k));if(n)return n;
  const f=Object.keys(MOTIFS).find(k=>t.has(k));if(f)return f;
  return Object.keys(FINS).find(k=>t.has(k))||'crushing';
}
function themeFr(th){
  const t=new Set(th),n=Object.keys(MATN).find(k=>t.has(k)),m=Object.keys(MATS).find(k=>t.has(k));
  if(n||m)return [n&&MATN[n],m&&MATS[m]].filter(Boolean).join(' · ');
  const f=Object.keys(MOTIFS).filter(k=>t.has(k)).slice(0,2).map(k=>MOTIFS[k]);
  if(f.length>1&&(f[0]+' · '+f[1]).length>40)f.pop(); // thème court : 40 caractères au plus
  return f.length?f.join(' · '):FINS[Object.keys(FINS).find(k=>t.has(k))]||'Coup décisif';
}
// Le fichier Lichess est découpé en blocs zstd, chacun précédé d'une « trame sautable » (magic 0x184D2A5?) qui donne
// la taille du bloc suivant. Le décompresseur de Node ne connaît pas ces trames : on les retire au passage.
function sansSautables(){
  const {Transform}=require('stream');let tampon=Buffer.alloc(0),reste=0;
  return new Transform({transform(morceau,enc,fin){
    tampon=tampon.length?Buffer.concat([tampon,morceau]):morceau;
    for(;;){
      if(reste>0){const n=Math.min(reste,tampon.length);if(!n)break;this.push(tampon.subarray(0,n));tampon=tampon.subarray(n);reste-=n;continue}
      if(tampon.length<8)break;
      const magic=tampon.readUInt32LE(0);
      if((magic&0xFFFFFFF0)>>>0===0x184D2A50){const t=tampon.readUInt32LE(4);if(tampon.length<8+t)break;
        reste=t===4?tampon.readUInt32LE(8):-1;tampon=tampon.subarray(8+t);if(reste<0){reste=0;this.push(tampon);tampon=Buffer.alloc(0);reste=Infinity}continue}
      // Pas de trame sautable : le reste du fichier est passé tel quel.
      reste=Infinity;
    }
    fin();
  },flush(fin){if(tampon.length)this.push(tampon);fin()}});
}
function empreinte(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

(async()=>{
  if(!fs.existsSync(FICHIER)){console.error('Fichier introuvable : '+FICHIER+'\nTélécharge https://database.lichess.org/lichess_db_puzzle.csv.zst');process.exit(1)}
  const src=FICHIER.endsWith('.zst')?fs.createReadStream(FICHIER).pipe(sansSautables()).pipe(zlib.createZstdDecompress()):fs.createReadStream(FICHIER);
  const rl=readline.createInterface({input:src,crlfDelay:Infinity});
  // Cases (niveau × thème principal) : on garde les PAR_CASE problèmes de plus petite empreinte.
  const cases={};let lus=0,ok=0,col=null;
  for await(const l of rl){
    if(!col){col=l.split(',');continue}
    lus++;const v=l.split(','),r=Object.fromEntries(col.map((k,i)=>[k,v[i]]));
    const rating=+r.Rating,pop=+r.Popularity,nb=+r.NbPlays,moves=r.Moves.split(' ');
    if(pop<90||nb<1000||moves.length-1>6)continue;
    const niv=NIVEAUX.find(([,a,b])=>rating>=a&&rating<b);if(!niv)continue;
    const th=r.Themes.split(' '),p=principal(th),k=niv[0]+'|'+p,h=empreinte(r.PuzzleId);ok++;
    const c=cases[k]=cases[k]||[];
    if(c.length<PAR_CASE||h<c[c.length-1].h){c.push({h,id:r.PuzzleId,fen:r.FEN,moves,th,p,niveau:niv[0],rating,ouv:(r.OpeningTags||'').split(' ')[0]||''});
      c.sort((a,b)=>a.h-b.h);if(c.length>PAR_CASE)c.pop()}
  }
  console.log(`${lus} problèmes lus, ${ok} passent les filtres (popularité, parties jouées, classement, longueur).`);
  // Tirage par niveau : on tourne entre les thèmes (les motifs courants ont deux places par tour).
  const parNiv={};
  for(const [niv] of NIVEAUX){
    const ks=Object.keys(cases).filter(k=>k.startsWith(niv+'|')).sort();
    const files=ks.map(k=>({p:k.split('|')[1],l:cases[k].slice()}));const out=[];const voulu=Math.ceil(NB/3)+10;
    while(out.length<voulu&&files.some(f=>f.l.length))for(const f of files){for(let n=COURANTS.has(f.p)?2:1;n>0&&f.l.length;n--)out.push(f.l.shift())}
    parNiv[niv]=out;
  }
  // Conversion UCI → SAN ; un problème illisible est sauté.
  const conv=x=>{const c=new Chess(x.fen),san=[];for(const u of x.moves){const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return null;san.push(m.san)}
    return {id:'L-'+x.id,fen:x.fen,dernier:san[0],solution:san.slice(1),niveau:x.niveau,theme:themeFr(x.th),_ouv:x.ouv,_p:x.p}};
  for(const k in parNiv)parNiv[k]=parNiv[k].map(conv).filter(Boolean);
  // Ordre final : facile, moyen, difficile… ; jamais la même ouverture ni le même thème principal deux fois de suite.
  const sel=[],N=NIVEAUX.map(n=>n[0]);
  for(let i=0;sel.length<NB;i++){const q=parNiv[N[i%3]],pr=sel[sel.length-1];if(!q.length)break;
    let j=q.findIndex(x=>!pr||((!x._ouv||x._ouv!==pr._ouv)&&x._p!==pr._p));if(j<0)j=q.findIndex(x=>!pr||!x._ouv||x._ouv!==pr._ouv);if(j<0)j=0;
    sel.push(q.splice(j,1)[0])}
  const sortie=sel.map(({_ouv,_p,...x})=>x);
  fs.writeFileSync(path.join(__dirname,'problemes-lichess.json'),'['+sortie.map(x=>JSON.stringify(x)).join(',\n')+']\n');
  const cpt={};sortie.forEach(x=>cpt[x.theme.split(' · ')[0]]=(cpt[x.theme.split(' · ')[0]]||0)+1);
  console.log(`tools/problemes-lichess.json : ${sortie.length} problèmes (${N.map(n=>sortie.filter(x=>x.niveau===n).length+' '+n).join(', ')}).`);
  console.log('Thèmes : '+Object.entries(cpt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(', '));
})();
