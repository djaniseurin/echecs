// Tests du moteur d'explications : node tests/explique-test.js
// Chaque cas : une position (FEN) + un coup, et les motifs (ou le texte) attendus.
const path = require('path');
const { Chess } = require(path.join(__dirname, '..', 'analyse', 'chess.js'));
const X = require(path.join(__dirname, '..', 'explique.js')).utiliser(Chess);

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
let ok = 0, ko = 0;
const verifier = (nom, cond, info) => { if (cond) ok++; else { ko++; console.log('✗ ' + nom + (info ? '\n    ' + info : '')); } };
const ids = (fen, coup) => { const A = X.analyser(fen, coup); return A ? A.motifs.map(m => m.id) : null; };
function motif(nom, fen, coup, attendu, absent) {
  const r = ids(fen, coup);
  if (!r) return verifier(nom, false, `coup ${coup} illégal`);
  const manque = [].concat(attendu).filter(a => !r.includes(a));
  const trop = [].concat(absent || []).filter(a => r.includes(a));
  verifier(nom, !manque.length && !trop.length, `${coup} → [${r.join(', ')}]` + (manque.length ? ` manque ${manque}` : '') + (trop.length ? ` en trop ${trop}` : ''));
}
function illegal(nom, fen, de, vers, raison) {
  const r = X.illegal(fen, de, vers);
  verifier(nom, r && r.raison === raison, r ? `${de}-${vers} → ${r.raison} : ${r.texte}` : `${de}-${vers} → légal ?`);
}

// --- Tactique ---
motif('Fourchette du cavalier (roi + tour)', 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+', 'fourchette');
motif('Fourchette de pion (cavalier + fou)', '8/8/2n1b3/8/2PP4/8/8/4K2k w - - 0 1', 'd5', 'fourchette');
motif('Fourchette de la dame (roi + tour)', 'r3k3/8/8/8/8/8/8/4K2Q w - - 0 1', 'Qe4+', 'fourchette');
motif('Pas de fourchette si la pièce est perdue', 'r3k3/8/n7/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+', [], 'fourchette');
motif('Clouage absolu (cavalier sur le roi)', '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5', 'clouage');
motif('Clouage relatif (cavalier sur la dame)', '3qk3/8/5n2/8/8/8/8/2B1K3 w - - 0 1', 'Bg5', 'clouage');
// Tour clouée qui peut encore prendre la tour qui la cloue : pas de « la bouger serait illégal ».
{ const fen = '4k3/4r3/8/8/8/8/8/K6R w - - 0 1', r = X.expliquer(fen, 'Re1', { qualite: 'bon' }), A = X.analyser(fen, 'Re1');
  const cl = A && A.motifs.find(m => m.id === 'clouage');
  verifier('Tour clouée qui peut prendre la tour qui la cloue', cl && cl.ligne && r && !/illégal/.test(r.phrase) && /ne peut bouger que sur cette ligne/.test(r.phrase), r && r.phrase);
  const r2 = X.expliquer('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5', { qualite: 'bon' });
  verifier('Cavalier cloué : il ne peut pas bouger du tout', r2 && !/que sur cette ligne/.test(r2.phrase), r2 && r2.phrase); }
motif('Clouage de la dame sur le roi', '1K6/8/8/8/k2q4/8/8/7R w - - 0 1', 'Rh4', 'clouage');
motif('Enfilade (roi puis dame)', '7K/8/8/8/q2k4/8/8/7R w - - 0 1', 'Rh4+', 'enfilade');
motif('Enfilade du fou (dame puis tour)', '7k/8/r7/1q6/8/8/8/3BK3 w - - 0 1', 'Be2', 'enfilade');
motif('Double échec', '4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1', 'Nd6+', 'doubleEchec');
motif('Échec à la découverte', '4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1', 'Nc3+', 'echecDecouverte', 'doubleEchec');
motif('Attaque à la découverte sur la dame', '3qk3/8/8/8/3N4/8/8/3RK3 w - - 0 1', 'Nb5', 'attaqueDecouverte');
motif('Pièce piégée (fou a7)', '2r1k3/Bpp5/8/8/8/8/r7/4K3 b - - 0 1', 'b6', 'piegee');
// --- Mat ---
motif('Mat du couloir', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Ra8#', 'mat');
motif('Mat raté', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Kf1', 'matRate');
motif('Menace de mat en 1', '7k/1p4pp/8/8/8/8/1R6/6K1 w - - 0 1', 'Ra2', 'menaceMat');
motif('Pat', '7k/8/6Q1/8/8/8/8/K7 w - - 0 1', 'Qg5', [], 'pat');
motif('Pat détecté', '7k/8/5Q2/8/8/8/8/K7 w - - 0 1', 'Qf7', 'pat');
// --- Matériel ---
motif('Gain d’une pièce non défendue', '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'Rxd5', 'gain');
motif('Échange égal', '4k3/8/2p5/3n4/8/4N3/8/4K3 w - - 0 1', 'Nxd5', 'echange', ['gain', 'enPrise']);
motif('Prise perdante : dame en prise', '4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1', 'Qxd5', 'enPrise', 'gain');
motif('Cavalier laissé en prise', '4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1', 'Ne5', 'enPrise');
motif('Pièce restée en prise', '4k3/8/3p4/4N3/8/8/P7/4K3 w - - 0 1', 'a3', 'enPrise');
motif('Pièce défendue : pas en prise', '4k3/8/2n5/8/3P4/2P2N2/8/4K3 w - - 0 1', 'Ne5', [], 'enPrise');
// --- Pions ---
motif('Promotion', '8/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'e8=Q', 'promotion');
motif('Pion passé qui avance', '8/8/8/4P3/8/8/k7/4K3 w - - 0 1', 'e6', 'pionPasse');
// --- Coups calmes ---
motif('Petit roque', 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'O-O', 'roque');
motif('Développement du cavalier', START, 'Nf3', 'developpement');
motif('Contrôle du centre', START, 'e4', 'centre');
motif('Tour sur la colonne ouverte', '4k3/pp4pp/8/8/8/8/PP4PP/R3K3 w Q - 0 1', 'Rd1', 'colonne');
motif('Avant-poste du cavalier', '4k3/8/3p4/8/4P3/2N5/8/4K3 w - - 0 1', 'Nd5', 'avantPoste');
motif('Roi actif en finale', '8/8/8/8/8/8/6k1/K7 w - - 0 1', 'Kb2', 'roiActif');
// --- Conseils d'ouverture ---
motif('Même pièce jouée deux fois', 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'Ng5', 'memePiece');
motif('Dame sortie trop tôt', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qh5', 'dameTot');
motif('Pion devant le roi', START, 'f3', 'pionRoque');
motif('Pas de reproche pour un bon développement', START, 'Nc3', 'developpement', ['memePiece', 'dameTot', 'pionRoque']);
// --- Coups impossibles ---
illegal('Le cavalier ne va pas tout droit', START, 'g1', 'g3', 'deplacement');
illegal('Le fou est bloqué par un pion', START, 'f1', 'c4', 'bloque');
illegal('Le roi irait en échec', '4k3/8/8/8/8/8/3r4/4K3 w - - 0 1', 'e1', 'd1', 'roiEchec');
illegal('Pièce clouée sur le roi', '4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1', 'e2', 'c3', 'cloue');
illegal('En échec, il faut parer', '4k3/4r3/8/8/8/8/8/N3K3 w - - 0 1', 'a1', 'b3', 'enEchec');
illegal('Roque à travers une case attaquée', '4k3/8/8/8/8/8/5r2/4K2R w K - 0 1', 'e1', 'g1', 'roque');
illegal('Roque sans le droit', '4k3/8/8/8/8/8/8/4K2R w - - 0 1', 'e1', 'g1', 'roque');
illegal('Roque avec une pièce entre les deux', START, 'e1', 'g1', 'roque');
illegal('Prise en passant trop tard', '4k3/8/8/3pP3/8/8/8/4K3 w - - 0 1', 'e5', 'd6', 'enpassant');
illegal('Le pion ne prend pas tout droit', '4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1', 'e2', 'e3', 'pion');
verifier('Un coup légal n’est pas expliqué comme impossible', X.illegal(START, 'e2', 'e4') === null);
// --- Calculs de base ---
verifier('Attaquants de f3 au départ : e2, g2, g1', X.attaquants(START, 'f3', 'w').sort().join() === 'e2,g1,g2', X.attaquants(START, 'f3', 'w').join());
verifier('SEE : dame contre pion défendu = −8', X.see('4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1', 'd5', 'w') === -8, X.see('4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1', 'd5', 'w'));
verifier('SEE : tour prend cavalier seul = +3', X.see('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'd5', 'w') === 3);
verifier('SEE avec rayon X (tour doublée)', X.see('3rk3/8/8/3p4/8/8/3R4/3RK3 w - - 0 1', 'd5', 'w') === 1, X.see('3rk3/8/8/3p4/8/8/3R4/3RK3 w - - 0 1', 'd5', 'w'));
// --- Phrases, indices, menaces ---
{
  const r = X.expliquer('4k3/8/8/8/1n6/8/7P/R3K3 w Q - 0 1', 'h3', { pov: 'w', qualite: 'mauvais' });
  verifier('Mauvais coup : la réponse adverse est une fourchette', /fourchette/.test(r.phrase) && /cavalier adverse/.test(r.phrase) && /ton roi/.test(r.phrase), r.phrase);
  const r2 = X.expliquer('4k3/8/8/8/1n6/8/7P/R3K3 w Q - 0 1', 'h3', { pov: 'w', qualite: 'mauvais' });
  verifier('Formulation stable', r.phrase === r2.phrase);
  const p = r.phrase.split(/(?<=[.!?])\s+/).filter(Boolean);
  verifier('Une ou deux phrases', p.length <= 2, r.phrase);
}
{
  const r = X.expliquer('4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1', 'Ne5', { pov: 'w', meilleur: 'Nd4' });
  verifier('Pièce en prise : « ton cavalier e5 »', /ton cavalier e5/.test(r.phrase), r.phrase);
}
{
  const r = X.expliquer('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+', {});
  verifier('Sans pov : pièces nommées par leur couleur', /cavalier blanc c7/.test(r.phrase) && /roi noir/.test(r.phrase), r.phrase);
}
{
  const i = X.indice('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+');
  verifier('Indice : « Cherche une fourchette avec ton cavalier »', /fourchette/.test(i.texte) && /cavalier/.test(i.texte) && !/c7/.test(i.texte), i.texte);
  const j = X.indice('4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1', 'Nf3');
  verifier('Indice : une pièce attaquée', /attaquée/.test(j.texte), j.texte);
  const k = X.indice(START, 'Nf3');
  verifier('Indice : développer une pièce', /développer/.test(k.texte) && !/f3/.test(k.texte), k.texte);
}
{
  const m = X.menaces('4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1');
  verifier('Menace : « ton cavalier e5 est attaqué »', m.some(x => /ton cavalier e5 est attaqué/.test(x.texte)), JSON.stringify(m));
  const m2 = X.menaces('6k1/8/8/8/8/8/5PPP/r5K1 w - - 0 1');
  verifier('Échec en cours signalé', m2.some(x => x.id === 'echec'), JSON.stringify(m2));
  const m3 = X.menaces('6k1/8/8/8/8/8/1r3PPP/6K1 w - - 0 1');
  verifier('Menace de mat signalée', m3.some(x => x.id === 'menaceMat'), JSON.stringify(m3));
}
// Prudence sans moteur et bulle jamais vide
{
  const c = new Chess(); ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5'].forEach(m => c.move(m));
  const r = X.expliquer(c.fen(), 'Qg5', { pov: 'b' });
  verifier('Prudence : 4…Qg5 (après 3…Nd4 4.Nxe5) n’est pas jugé mauvais', r.qualite !== 'mauvais', r.qualite + ' | ' + r.phrase);
  const r2 = X.expliquer(c.fen(), 'Nf6', { pov: 'b' });
  verifier('…mais 4…Nf6 (fourchette Nxf7 vérifiée) reste mauvais', r2.qualite === 'mauvais' && /fourchette/.test(r2.phrase), r2.qualite + ' | ' + r2.phrase);
  const k = X.expliquer('8/5kp1/8/8/8/8/5PK1/8 w - - 0 1', 'Kg3', { pov: 'w' });
  verifier('Roi actif en finale : Kg3', k.motifs.some(x => x.id === 'roiActif') && k.phrase.length > 0, JSON.stringify(k.motifs.map(x => x.id)) + ' | ' + k.phrase);
  const q = X.expliquer(START, 'a3', { pov: 'w' });
  verifier('Coup calme : jamais de bulle vide', q.phrase.length > 0, q.phrase);
}
console.log(`\n${ok} tests réussis, ${ko} en échec.`);
process.exit(ko ? 1 : 0);
