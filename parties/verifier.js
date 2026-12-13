// Vérifie les parties : node parties/verifier.js
// Contrôle chaque coup avec chess.js, la fin de partie, les variantes,
// les flèches et les coups cités dans les commentaires.
const fs = require('fs'), path = require('path');
const { Chess } = require('./chess.js');
const dir = path.join(__dirname, 'games');
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const NAGS = ['!', '!!', '?', '??', '!?', '?!'];
const NIV = ['debutant', 'intermediaire', 'avance'];
const FINS = ['mat', 'abandon', 'nulle', 'temps'];
let erreurs = 0;

function verifier(id) {
  const err = m => { erreurs++; console.log(`  ✗ ${m}`); };
  const g = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
  console.log(`${id} : ${g.surnom || '(sans surnom)'}`);
  for (const k of ['id', 'blancs', 'noirs', 'lieu', 'annee', 'ouverture', 'niveau', 'resultat', 'fin', 'intro', 'coups', 'lecons'])
    if (g[k] === undefined) err(`champ manquant : ${k}`);
  if (g.id !== id) err(`id « ${g.id} » différent du nom du fichier`);
  if (!NIV.includes(g.niveau)) err(`niveau inconnu : ${g.niveau}`);
  if (!FINS.includes(g.fin)) err(`fin inconnue : ${g.fin}`);
  if (!['1-0', '0-1', '1/2-1/2'].includes(g.resultat)) err(`résultat inconnu : ${g.resultat}`);
  if (!(g.lecons.length >= 3 && g.lecons.length <= 5)) err(`il faut 3 à 5 leçons (${g.lecons.length})`);

  const c = new Chess(g.fen || undefined);
  const fens = [c.fen()];
  g.coups.forEach((m, i) => {
    const num = `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'}${m.san}`;
    if (!m.c) err(`${num} : pas de commentaire`);
    if (m.nag && !NAGS.includes(m.nag)) err(`${num} : symbole inconnu ${m.nag}`);
    for (const f of m.fleches || []) if (!/^([grby]:)?[a-h][1-8][a-h][1-8]$/.test(f)) err(`${num} : flèche invalide ${f}`);
    for (const v of m.variantes || []) {
      if (!['avant', 'apres'].includes(v.depart)) { err(`${num} : variante sans départ avant/apres`); continue; }
      const t = new Chess(fens[i]);
      if (v.depart === 'apres') t.move(m.san);
      for (const s of v.coups) {
        const r = t.move(s);
        if (!r) { err(`${num} : variante « ${v.titre} » : coup illégal ${s}`); break; }
        if (r.san !== s) err(`${num} : variante : écrire ${r.san} au lieu de ${s}`);
      }
    }
    const r = c.move(m.san);
    if (!r) { err(`${num} : coup ILLÉGAL`); throw new Error('arrêt'); }
    if (r.san !== m.san) err(`${num} : écrire ${r.san} au lieu de ${m.san}`);
    fens.push(c.fen());
  });

  // Fin de partie
  const trait = c.turn();
  if (g.fin === 'mat') {
    if (!c.in_checkmate()) err('la partie devrait finir par un mat');
    else if ((trait === 'b' ? '1-0' : '0-1') !== g.resultat) err('le résultat ne correspond pas au mat');
  } else if (c.in_checkmate()) err('la position finale est un mat, mais la fin indiquée est ' + g.fin);
  if (g.fin === 'nulle' && g.resultat !== '1/2-1/2') err('une nulle doit avoir le résultat 1/2-1/2');
  if (g.fin === 'abandon' && g.resultat === '1/2-1/2') err('un abandon ne peut pas donner 1/2-1/2');

  // Coups cités dans les textes : « 7.Qxf7# », « 4…dxe5 5.Qxd8+ Kxd8 »
  const SAN = '(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)[+#]?(?:\\s?[!?]{1,2}(?![\\wà-ü]))?';
  const reSeq = new RegExp(`(\\d+)(\\.|…|\\.\\.\\.)\\s?(${SAN}(?:\\s+(?:\\d+\\.\\s?)?${SAN})*)`, 'g');
  const textes = [];
  g.intro.forEach(t => textes.push(['intro', t]));
  g.coups.forEach((m, i) => {
    for (const k of ['c', 'cl', 'detail']) if (m[k]) textes.push([`coup ${i + 1}`, m[k]]);
    for (const v of m.variantes || []) textes.push([`coup ${i + 1}`, v.titre + ' ' + (v.texte || '')]);
  });
  g.lecons.forEach(l => textes.push(['leçons', l.titre + ' ' + l.texte]));
  let cites = 0;
  const nul = fen => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); };
  for (const [ou, t] of textes) {
    let cur = null, curPly = -1; // suite d'une variante déjà citée dans le même texte
    for (const mt of t.replace(/\*\*/g, '').matchAll(reSeq)) {
      const ply = (+mt[1] - 1) * 2 + (mt[2] === '.' ? 0 : 1);
      const toks = mt[3].replace(/\d+\.\s?/g, ' ').replace(/\s*[!?]+/g, '').split(/[\s,]+/).filter(Boolean);
      // Départs possibles : suite de la citation précédente, partie, ou menace (le camp joue deux fois)
      const departs = [];
      if (cur && curPly === ply) departs.push(cur);
      if (ply < fens.length) departs.push(fens[ply]);
      if (ply >= 1 && ply - 1 < fens.length) departs.push(nul(fens[ply - 1]));
      let ok = null;
      for (const d of departs) {
        const t2 = new Chess(d); let bon = true;
        for (const s of toks) { const r = t2.move(s); if (!r || r.san !== s) { bon = false; break; } }
        if (bon) { ok = t2; break; }
      }
      if (!ok) { err(`${ou} : coups cités introuvables ou mal écrits : « ${mt[0]} »`); cur = null; continue; }
      cites += toks.length; cur = ok.fen(); curPly = ply + toks.length;
    }
  }
  console.log(`  ${g.coups.length} demi-coups légaux, fin : ${g.fin} ${c.in_checkmate() ? '(mat vérifié)' : ''}, ${cites} coups cités vérifiés`);
}

for (const id of index.parties) {
  try { verifier(id); } catch (e) { erreurs++; console.log('  ✗ ' + e.message); }
}
console.log(erreurs ? `\n${erreurs} erreur(s).` : '\nToutes les parties sont correctes.');
process.exit(erreurs ? 1 : 0);
