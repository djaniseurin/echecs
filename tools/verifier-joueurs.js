// Vérifie les fiches des joueurs : node tools/verifier-joueurs.js
//   - parties/joueurs.json est un JSON valide, ids uniques (joueurs, époques) ;
//   - chaque partie de parties/games/index.json est dans par_partie ;
//   - chaque id de par_partie existe dans joueurs ;
//   - chaque photo renseignée a son fichier (parties/joueurs/photos/) et un crédit complet.
// Avec --readme : réécrit la liste « Crédits photos » du README (entre les marqueurs).
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..'), dir = path.join(racine, 'parties');
let erreurs = 0;
const err = m => { erreurs++; console.log(`  ✗ ${m}`); };
const lire = f => JSON.parse(fs.readFileSync(f, 'utf8'));

let D;
try { D = lire(path.join(dir, 'joueurs.json')); }
catch (e) { console.log(`✗ parties/joueurs.json illisible : ${e.message}`); process.exit(1); }
const index = lire(path.join(dir, 'games', 'index.json'));
const J = new Map();

console.log('Joueurs et époques');
const eps = new Set();
for (const e of D.epoques || []) { if (eps.has(e.id)) err(`époque en double : ${e.id}`); eps.add(e.id); }
for (const j of D.joueurs || []) {
  if (J.has(j.id)) err(`id en double : ${j.id}`);
  J.set(j.id, j);
  for (const k of ['id', 'nom', 'type', 'epoque', 'vie', 'pays', 'titre', 'style', 'portrait', 'moments', 'lecon', 'parties', 'credit', 'sources'])
    if (j[k] === undefined || j[k] === null) err(`${j.id} : champ manquant ${k}`);
  if (!['joueur', 'machine'].includes(j.type)) err(`${j.id} : type inconnu « ${j.type} »`);
  if (!eps.has(j.epoque)) err(`${j.id} : époque inconnue « ${j.epoque} »`);
  if (!Array.isArray(j.moments) || j.moments.length !== 3) err(`${j.id} : il faut 3 moments`);
  for (const p of j.parties || []) if (!index.parties.includes(p)) err(`${j.id} : partie inconnue « ${p} »`);
  for (const s of j.sources || []) if (!/^https:\/\//.test(s.url || '')) err(`${j.id} : source sans lien https`);
}

console.log('Parties → joueurs (par_partie)');
const par = D.par_partie || {};
for (const id of index.parties) if (!par[id]) err(`partie absente de par_partie : ${id}`);
for (const [id, c] of Object.entries(par)) {
  if (!index.parties.includes(id)) err(`par_partie : partie inconnue « ${id} »`);
  for (const camp of ['blancs', 'noirs']) {
    if (!Array.isArray(c[camp]) || !c[camp].length) { err(`par_partie.${id} : ${camp} vide`); continue; }
    for (const pid of c[camp]) {
      if (!J.has(pid)) err(`par_partie.${id}.${camp} : joueur inconnu « ${pid} »`);
      else if (!J.get(pid).parties.includes(id)) err(`${pid} : la partie « ${id} » manque dans ses parties`);
    }
  }
}

console.log('Photos');
const avecPhoto = [];
for (const j of J.values()) {
  if (!j.photo) continue;
  const rel = String(j.photo).includes('/') ? j.photo : `joueurs/photos/${j.photo}`;
  if (!fs.existsSync(path.join(dir, rel))) err(`${j.id} : fichier introuvable parties/${rel}`);
  const c = j.credit || {};
  for (const k of ['auteur', 'licence', 'lien']) if (!c[k]) err(`${j.id} : crédit photo incomplet (${k})`);
  if (c.lien && !/^https:\/\//.test(c.lien)) err(`${j.id} : le lien du crédit doit commencer par https://`);
  avecPhoto.push(j);
}
console.log(`  ${avecPhoto.length} photo(s) renseignée(s) sur ${J.size} fiches`);

if (process.argv.includes('--readme')) {
  const f = path.join(racine, 'README.md'), md = fs.readFileSync(f, 'utf8');
  const debut = '<!-- photos:debut -->', fin = '<!-- photos:fin -->';
  const i = md.indexOf(debut), k = md.indexOf(fin);
  if (i < 0 || k < i) err('README : marqueurs photos:debut / photos:fin introuvables');
  else {
    const liste = avecPhoto.length
      ? avecPhoto.map(j => `  - ${j.nom} : ${j.credit.auteur}, ${j.credit.licence}, [Wikimedia Commons](${j.credit.lien})`).join('\n')
      : '  - Aucune photo pour l’instant : les fiches affichent un portrait de remplacement.';
    fs.writeFileSync(f, md.slice(0, i + debut.length) + '\n' + liste + '\n' + md.slice(k));
    console.log('README : crédits photos mis à jour');
  }
}

console.log(erreurs ? `\n${erreurs} erreur(s)` : `\nTout est bon : ${J.size} joueurs, ${index.parties.length} parties.`);
process.exit(erreurs ? 1 : 0);
