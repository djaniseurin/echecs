// explique.js : le moteur d'explications du site (sans bibliothèque externe, marche hors ligne).
// À partir d'une position (FEN) et d'un coup, trouve les « motifs » du coup (fourchette, clouage,
// pièce en prise…) et écrit une phrase courte en français, en tutoyant le joueur.
//
//   Explique.analyser(fen, coup)                  → { coup, motifs:[{id, signe, …}] }
//   Explique.expliquer(fen, coup, opts)           → { motifs, phrase, detail, reponse, mieux }
//   Explique.indice(fen, meilleur, opts)          → { texte, motif }   (indice de niveau 1 : l'idée, jamais le coup)
//   Explique.illegal(fen, de, vers, opts)         → { raison, texte } ou null si le coup est légal
//   Explique.menaces(fen, opts)                   → [{ id, texte }]   (ce que l'adversaire menace tout de suite)
//   Explique.attaquants(fen, case, couleur), Explique.see(fen, case, couleur, depart)
//
// coup : SAN (« Nf3 »), UCI (« g1f3 ») ou objet {from, to, promotion}.
// opts.pov : couleur du joueur qu'on tutoie ('w' | 'b') ; sans pov, les pièces sont nommées par leur couleur
//            (« le fou blanc c4 »), pour commenter une partie de grands joueurs.
// opts.niveau : 'debutant' (mots simples + petit conseil) ou 'confirme' (plus court).
// Les coups sont écrits en notation internationale ; site.js les affiche en notation française si c'est le réglage choisi.
// chess.js (0.x) est utilisé seulement pour la liste des coups légaux et pour jouer les coups ;
// attaquants, défenseurs et échanges sont calculés ici, à partir de l'échiquier.
(function (root) {
  'use strict';
  const FL = 'abcdefgh';
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NOM = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' };
  const FEM = { q: 1, r: 1 };
  const CENTRE = ['d4', 'e4', 'd5', 'e5'];
  const DEPL = {
    k: 'le roi se déplace d’une seule case, dans n’importe quelle direction',
    q: 'la dame se déplace en ligne droite ou en diagonale, d’autant de cases que tu veux',
    r: 'la tour se déplace en ligne droite, sur sa colonne ou sur sa rangée',
    b: 'le fou se déplace en diagonale : il reste toujours sur les cases de sa couleur',
    n: 'le cavalier se déplace en « L » : deux cases dans un sens, puis une sur le côté',
    p: 'le pion avance tout droit d’une case (de deux depuis sa case de départ) et prend en diagonale'
  };
  const E = {};
  let ChessC = root.Chess || null;
  E.utiliser = C => { ChessC = C; return E; };
  const nouv = fen => new (ChessC || root.Chess)(fen);
  const opp = c => (c === 'w' ? 'b' : 'w');
  const sqOf = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? FL[f] + r : null);
  const fOf = s => FL.indexOf(s[0]);
  const rOf = s => +s[1];
  const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
  // Choix stable d'une formulation : le même coup donne toujours la même phrase.
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pick = (arr, cle) => arr[hash(cle) % arr.length];

  /* ---------- échiquier ---------- */
  // B = { 'e4': {t:'p', c:'w'}, … } à partir de la FEN.
  function lire(fen) {
    const p = fen.split(' '), B = {};
    p[0].split('/').forEach((row, i) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        B[FL[f] + (8 - i)] = { t: ch.toLowerCase(), c: ch === ch.toUpperCase() ? 'w' : 'b' };
        f++;
      }
    });
    return { B, tour: p[1], roque: p[2], ep: p[3], demi: +p[4] || 0, num: +p[5] || 1 };
  }
  // Même chose depuis c.board() de chess.js.
  function depuisBoard(board) {
    const B = {};
    board.forEach((row, i) => row.forEach((x, f) => { if (x) B[FL[f] + (8 - i)] = { t: x.type, c: x.color }; }));
    return B;
  }
  const DIRS = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] };
  DIRS.q = DIRS.r.concat(DIRS.b); DIRS.k = DIRS.q;
  const SAUT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  // Cases attaquées par la pièce posée en s (jusqu'à la première pièce rencontrée, incluse).
  function attaques(B, s) {
    const p = B[s]; if (!p) return [];
    const f = fOf(s), r = rOf(s), out = [];
    if (p.t === 'p') { const d = p.c === 'w' ? 1 : -1; for (const df of [-1, 1]) { const x = sqOf(f + df, r + d); if (x) out.push(x); } return out; }
    if (p.t === 'n') { for (const [a, b] of SAUT) { const x = sqOf(f + a, r + b); if (x) out.push(x); } return out; }
    if (p.t === 'k') { for (const [a, b] of DIRS.k) { const x = sqOf(f + a, r + b); if (x) out.push(x); } return out; }
    for (const [a, b] of DIRS[p.t]) {
      let x = f + a, y = r + b;
      while (true) { const t = sqOf(x, y); if (!t) break; out.push(t); if (B[t]) break; x += a; y += b; }
    }
    return out;
  }
  // Pièces de la couleur col qui attaquent la case s (quelle que soit la pièce posée sur s).
  function attaquantsB(B, s, col) {
    const f = fOf(s), r = rOf(s), out = [];
    const at = (x, types) => { const p = B[x]; return p && p.c === col && types.includes(p.t); };
    const d = col === 'w' ? -1 : 1; // un pion blanc attaque vers le haut : il est une rangée plus bas
    for (const df of [-1, 1]) { const x = sqOf(f + df, r + d); if (x && at(x, 'p')) out.push(x); }
    for (const [a, b] of SAUT) { const x = sqOf(f + a, r + b); if (x && at(x, 'n')) out.push(x); }
    for (const [a, b] of DIRS.k) { const x = sqOf(f + a, r + b); if (x && at(x, 'k')) out.push(x); }
    for (const [a, b] of DIRS.r.concat(DIRS.b)) {
      const types = (a && b) ? 'bq' : 'rq';
      let x = f + a, y = r + b;
      while (true) { const t = sqOf(x, y); if (!t) break; const p = B[t]; if (p) { if (p.c === col && types.includes(p.t)) out.push(t); break; } x += a; y += b; }
    }
    return out;
  }
  const plusFaible = (B, s, col) => { let best = null; for (const x of attaquantsB(B, s, col)) if (!best || VAL[B[x].t] < VAL[B[best].t]) best = x; return best; };
  // Échange statique (SEE) : gain en points pour la couleur col si elle commence les prises sur la case s
  // (avec la pièce posée en depart si on la donne). 0 si rien à prendre ou aucune prise possible.
  function seeB(B0, s, col, depart) {
    if (!B0[s]) return 0;
    const B = Object.assign({}, B0);
    let side = col, a = depart || plusFaible(B, s, side);
    if (!a || !B[a] || B[a].c !== side) return 0;
    const gain = [VAL[B[s].t]];
    let p = B[a]; delete B[a]; B[s] = p; side = opp(side);
    let d = 0;
    while (true) {
      const x = plusFaible(B, s, side); if (!x) break;
      const q = B[x];
      if (q.t === 'k') { const T = Object.assign({}, B); delete T[x]; T[s] = q; if (plusFaible(T, s, opp(side))) break; }
      d++; gain[d] = VAL[B[s].t] - gain[d - 1];
      delete B[x]; B[s] = q; side = opp(side);
    }
    while (d > 0) { gain[d - 1] = -Math.max(-gain[d - 1], gain[d]); d--; }
    return gain[0];
  }
  const roiDe = (B, col) => { for (const s in B) if (B[s].t === 'k' && B[s].c === col) return s; return null; };
  // Applique un coup chess.js (verbose) sur une copie de B.
  function jouerB(B0, m) {
    const B = Object.assign({}, B0), p = B[m.from];
    delete B[m.from];
    B[m.to] = m.promotion ? { t: m.promotion, c: p.c } : p;
    if (m.flags && m.flags.includes('e')) delete B[m.to[0] + m.from[1]];
    if (m.flags && m.flags.includes('k')) { const r = m.from[1]; B['f' + r] = B['h' + r]; delete B['h' + r]; }
    if (m.flags && m.flags.includes('q')) { const r = m.from[1]; B['d' + r] = B['a' + r]; delete B['a' + r]; }
    return B;
  }
  const valCapt = m => (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
  // Coup : SAN, UCI ou objet → coup verbose joué sur c (ou null).
  function jouer(c, coup) {
    if (!coup) return null;
    if (typeof coup === 'object') return c.move({ from: coup.from, to: coup.to, promotion: coup.promotion || 'q' });
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(coup)) return c.move({ from: coup.slice(0, 2), to: coup.slice(2, 4), promotion: coup[4] || 'q' });
    return c.move(coup, { sloppy: true });
  }
  function matsEn1(fen) {
    const c = nouv(fen), out = [];
    for (const m of c.moves({ verbose: true })) { c.move(m); if (c.in_checkmate()) out.push(m); c.undo(); }
    return out;
  }
  // Position où l'on passe son tour (pour voir ce qui est menacé) ; null si le roi adverse serait en prise.
  function passe(fen) {
    const p = fen.split(' ');
    p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-';
    const f = p.join(' '), F = lire(f), k = roiDe(F.B, opp(F.tour));
    if (k && attaquantsB(F.B, k, F.tour).length) return null;
    return f;
  }
  const passe_ = passe;
  // Meilleure prise pour la couleur au trait : {m, gain} avec gain = matériel net (SEE).
  function meilleurePrise(c, B) {
    let best = null;
    for (const m of c.moves({ verbose: true })) {
      if (!m.captured) continue;
      const B2 = jouerB(B, m), g = valCapt(m) - Math.max(0, seeB(B2, m.to, opp(m.color)));
      if (!best || g > best.gain) best = { m, gain: g };
    }
    return best;
  }
  /* ---------- Prudence sans moteur : vérifier une perte un coup plus loin ----------
     Recherche des prises seulement (quiescence, matériel), avec les mats. Valeur du point de vue du camp au trait. */
  const matDe = (c, col) => { let v = 0; for (const row of c.board()) for (const p of row) if (p) v += (p.color === col ? 1 : -1) * VAL[p.type]; return v; };
  function qs(c, alpha, beta, d) {
    if (c.in_checkmate()) return -100;
    const stand = matDe(c, c.turn());
    if (d === 0 || stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const ms = c.moves({ verbose: true }).filter(m => m.captured || m.promotion)
      .sort((a, b) => (VAL[b.captured || 'p'] - VAL[a.captured || 'p']));
    for (const m of ms) {
      c.move(m); const v = -qs(c, -beta, -alpha, d - 1); c.undo();
      if (v >= beta) return v; if (v > alpha) alpha = v;
    }
    return alpha;
  }
  // Matériel perdu par « moi » (au trait dans fen2) par rapport à m0, après la meilleure suite de prises.
  function perteVerifiee(fen2, moi, m0) {
    if (matsEn1(fen2).length) return 0;
    const c = nouv(fen2); if (c.turn() !== moi) return 0;
    return m0 - qs(c, -1e9, 1e9, 4);
  }
  // La pièce posée en s (au trait dans c) a-t-elle une case où elle ne perd pas de matériel ?
  const caseSure = (c, B, s, att) => c.moves({ square: s, verbose: true }).some(y => seeB(jouerB(B, y), y.to, att) - valCapt(y) <= 0);
  const pionPasse = (B, s, col) => {
    const f = fOf(s), r = rOf(s), d = col === 'w' ? 1 : -1;
    for (const x in B) { const p = B[x]; if (p.t === 'p' && p.c !== col && Math.abs(fOf(x) - f) <= 1 && (rOf(x) - r) * d > 0) return false; }
    return true;
  };
  const rangRel = (s, col) => (col === 'w' ? rOf(s) : 9 - rOf(s));
  const mineursMaison = (B, col) => { const r = col === 'w' ? 1 : 8; return ['b', 'g'].filter(f => { const p = B[f + r]; return p && p.c === col && p.t === 'n'; }).length + ['c', 'f'].filter(f => { const p = B[f + r]; return p && p.c === col && p.t === 'b'; }).length; };
  const finale = B => { let q = 0, npm = 0; for (const s in B) { const p = B[s]; if (p.t === 'q') q++; if (p.t !== 'p' && p.t !== 'k') npm += VAL[p.t]; } return q === 0 || npm <= 26; };

  /* ---------- motifs ---------- */
  // signe : +1 bon pour celui qui joue, -1 mauvais pour lui, 0 neutre.
  const ORDRE = ['mat', 'pat', 'matRate', 'menaceMat', 'doubleEchec', 'echecDecouverte', 'attaqueDecouverte', 'fourchette', 'clouage', 'enfilade',
    'gain', 'echange', 'enPrise', 'piegee', 'promotion', 'pionPasse', 'roque', 'developpement', 'centre', 'colonne', 'avantPoste', 'roiActif',
    'memePiece', 'dameTot', 'pionRoque', 'echec'];
  function analyser(fen, coup, opts) {
    opts = opts || {};
    const c = nouv(fen), m = jouer(c, coup);
    if (!m) return null;
    const A = lire(fen), B0 = A.B, B1 = jouerB(B0, m), moi = m.color, lui = opp(moi), fenApres = c.fen();
    const out = [], add = (id, signe, x) => out.push(Object.assign({ id, signe }, x || {}));
    const pc = s => ({ t: B1[s].t, c: B1[s].c, sq: s });
    const pc0 = s => ({ t: B0[s].t, c: B0[s].c, sq: s });
    const mover = { t: m.promotion || m.piece, c: moi, sq: m.to };
    const mat = c.in_checkmate();
    // 1. Mat, pat, mat raté, menace de mat
    if (mat) add('mat', 1);
    else if (c.in_stalemate()) add('pat', 0);
    const mm0 = !mat && !opts.leger ? matsEn1(fen) : [];
    if (mm0.length) add('matRate', -1, { coup: mm0[0].san });
    // Menace de mat : nouvelle seulement (si le mat existait déjà, c'est un mat raté).
    if (!mat && !c.in_check() && !opts.leger && !mm0.length) { const pf = passe(fenApres); if (pf) { const mm = matsEn1(pf); if (mm.length) add('menaceMat', 1, { coup: mm[0].san }); } }
    // 2. Échecs : double, à la découverte, simple
    if (c.in_check()) {
      const kq = roiDe(B1, lui), ch = attaquantsB(B1, kq, moi);
      const tourRoque = m.flags.includes('k') ? 'f' + m.to[1] : m.flags.includes('q') ? 'd' + m.to[1] : null;
      if (ch.length >= 2) add('doubleEchec', 1, { pieces: ch.map(pc) });
      else if (ch.length === 1 && ch[0] !== m.to && ch[0] !== tourRoque) add('echecDecouverte', 1, { par: pc(ch[0]) });
      else if (!mat) add('echec', 0, { roi: pc(kq) });
    }
    // 3. Attaque à la découverte : une de mes pièces de ligne, démasquée par le coup, attaque une pièce adverse.
    for (const s in B1) {
      const P = B1[s]; if (P.c !== moi || s === m.to || !'bqr'.includes(P.t)) continue;
      const avant = new Set(attaques(B0, s));
      for (const t of attaques(B1, s)) {
        const T = B1[t]; if (!T || T.c !== lui || T.t === 'k' || T.t === 'p' || avant.has(t)) continue;
        if (VAL[T.t] > VAL[P.t] || !attaquantsB(B1, t, lui).length) { add('attaqueDecouverte', 1, { par: pc(s), cible: pc(t) }); break; }
      }
      if (out.some(x => x.id === 'attaqueDecouverte')) break;
    }
    // 4. Fourchette : la pièce jouée attaque le roi, ou au moins deux pièces plus fortes ou non défendues.
    if (!m.flags.includes('k') && !m.flags.includes('q')) {
      const cibles = attaques(B1, m.to).filter(t => { const T = B1[t]; return T && T.c === lui && T.t !== 'p' && (T.t === 'k' || VAL[T.t] > VAL[mover.t] || !attaquantsB(B1, t, lui).length); });
      if (cibles.length >= 2 && seeB(B1, m.to, lui) <= 0) {
        cibles.sort((a, b) => VAL[B1[b].t] - VAL[B1[a].t]);
        add('fourchette', 1, { piece: mover, cibles: cibles.map(pc) });
      }
    }
    // 5. Clouage et enfilade, par la pièce jouée (fou, tour ou dame)
    if ('bqr'.includes(mover.t)) {
      for (const [a, b] of DIRS[mover.t]) {
        let x = fOf(m.to) + a, y = rOf(m.to) + b, P1 = null, P2 = null;
        while (true) { const t = sqOf(x, y); if (!t) break; if (B1[t]) { if (!P1) P1 = t; else { P2 = t; break; } } x += a; y += b; }
        if (!P1 || !P2 || B1[P1].c !== lui || B1[P2].c !== lui || B1[P1].t === 'p') continue;
        const v1 = B1[P1].t, v2 = B1[P2].t;
        // ligne : la pièce clouée peut encore glisser sur la ligne du clouage (et prendre la pièce qui la cloue).
        const ligne = v1 === 'q' || (v1 === 'r' && (a === 0 || b === 0)) || (v1 === 'b' && a !== 0 && b !== 0);
        if (v1 !== 'k' && v2 === 'k') { add('clouage', 1, { absolu: true, ligne, piece: mover, cloue: pc(P1), derriere: pc(P2) }); break; }
        if (v1 !== 'k' && v2 !== 'p' && VAL[v2] > VAL[v1] && VAL[v2] >= VAL[mover.t]) { add('clouage', 1, { absolu: false, piece: mover, cloue: pc(P1), derriere: pc(P2) }); break; }
        if ((v1 === 'k' || VAL[v1] > VAL[v2]) && v2 !== 'p' && v2 !== 'k' && seeB(B1, m.to, lui) <= 0) { add('enfilade', 1, { piece: mover, devant: pc(P1), derriere: pc(P2) }); break; }
      }
    }
    // 6. Matériel : prise gagnante (SEE) ou échange égal
    if (m.captured || m.promotion) {
      const g = valCapt(m) - Math.max(0, seeB(B1, m.to, lui));
      const prise = m.captured ? { t: m.captured, c: lui, sq: m.flags.includes('e') ? m.to[0] + m.from[1] : m.to } : null;
      if (m.captured && g >= 1) add('gain', 1, { prise, gain: g });
      else if (m.captured && g === 0) add('echange', 0, { prise });
    }
    // 7. Pièce laissée en prise : la meilleure prise adverse (coups légaux) gagne du matériel.
    if (!mat) {
      const bp = meilleurePrise(c, B1);
      if (bp && bp.gain >= 1) {
        const s = bp.m.to, cible = { t: bp.m.captured, c: moi, sq: bp.m.flags.includes('e') ? s[0] + bp.m.from[1] : s };
        const surPrise = m.captured && s === m.to;
        const perte = surPrise ? bp.gain - valCapt(m) : bp.gain;
        // Après une prise, regagner la pièce n'est pas une perte si l'échange est égal.
        if (perte >= 1 && !(out.some(x => x.id === 'gain') && !surPrise && bp.gain <= (out.find(x => x.id === 'gain') || {}).gain)) {
          const deja = s !== m.to && !!B0[cible.sq] && seeB(B0, cible.sq, lui) >= 1;
          add('enPrise', -1, { piece: cible, par: { t: bp.m.piece, c: lui, sq: bp.m.from }, perte, deja });
        }
      }
    }
    // 8. Pièce piégée : une pièce adverse attaquée qui n'a plus aucune case sûre.
    if (!mat && !opts.leger && !c.in_check()) {
      for (const s in B1) {
        const P = B1[s]; if (P.c !== lui || !'nbrq'.includes(P.t)) continue;
        if (seeB(B1, s, moi) < 2 || caseSure(c, B1, s, moi)) continue;
        // Déjà piégée avant le coup ? Alors ce n'est pas ce coup qui la piège.
        const pAv = B0[s] && B0[s].t === P.t && B0[s].c === lui ? passe(fen) : null;
        if (pAv && !caseSure(nouv(pAv), B0, s, moi)) continue;
        add('piegee', 1, { piece: pc(s) }); break;
      }
    }
    // 9. Pions
    if (m.promotion) add('promotion', 1, { en: m.promotion });
    else if (m.piece === 'p' && rangRel(m.to, moi) >= 5 && pionPasse(B1, m.to, moi)) add('pionPasse', 1, { piece: mover });
    // 10. Coups calmes
    if (m.flags.includes('k') || m.flags.includes('q')) add('roque', 1, { cote: m.flags.includes('k') ? 'petit' : 'grand' });
    const rDep = moi === 'w' ? '1' : '8';
    if ((m.piece === 'n' && ['b', 'g'].includes(m.from[0]) || m.piece === 'b' && ['c', 'f'].includes(m.from[0])) && m.from[1] === rDep && A.num <= 15)
      add('developpement', 1, { piece: mover });
    if (m.piece === 'p' && CENTRE.includes(m.to)) add('centre', 1, { piece: mover });
    if (m.piece === 'r' && m.from[0] !== m.to[0]) {
      const f = m.to[0]; let mien = 0, sien = 0;
      for (const s in B1) if (s[0] === f && B1[s].t === 'p') { if (B1[s].c === moi) mien++; else sien++; }
      if (!mien) add('colonne', 1, { piece: mover, col: f, ouverte: !sien });
    }
    if (m.piece === 'n' && [5, 6].includes(rangRel(m.to, moi)) && attaquantsB(B1, m.to, moi).some(x => B1[x].t === 'p')) {
      const f = fOf(m.to), r = rOf(m.to), d = moi === 'w' ? 1 : -1;
      const chasse = Object.keys(B1).some(x => { const p = B1[x]; return p.t === 'p' && p.c === lui && Math.abs(fOf(x) - f) === 1 && (rOf(x) - r) * d > 0; });
      if (!chasse) add('avantPoste', 1, { piece: mover });
    }
    if (m.piece === 'k' && !m.flags.includes('k') && !m.flags.includes('q') && finale(B1)) {
      const dist = s => (fOf(s) - 3.5) ** 2 + (rOf(s) - 4.5) ** 2;
      if (dist(m.to) < dist(m.from)) add('roiActif', 1, { piece: mover });
    }
    // 11. Conseils d'ouverture
    if (A.num <= 10 && !m.captured) {
      const maison = mineursMaison(B0, moi);
      const initiale = { n: ['b', 'g'], b: ['c', 'f'], q: ['d'] };
      const menacee = B0[m.from] && seeB(B0, m.from, lui) >= 1;
      if (['n', 'b'].includes(m.piece) && !(initiale[m.piece].includes(m.from[0]) && m.from[1] === rDep) && maison >= 2 && !menacee) add('memePiece', -1, { piece: mover });
      else if (m.piece === 'q' && A.num <= 7 && maison >= 2 && !menacee && !out.some(x => ['mat', 'menaceMat', 'fourchette', 'gain'].includes(x.id))) add('dameTot', -1, { piece: mover });
      if (m.piece === 'p') {
        const k = roiDe(B0, moi), kf = k ? k[0] : 'e', droitPetit = moi === 'w' ? A.roque.includes('K') : A.roque.includes('k');
        const fl = m.from[0];
        const petitCote = ['g', 'h'].includes(kf) && k[1] === rDep;
        if ((petitCote && (fl === 'f' || (['g', 'h'].includes(fl) && rangRel(m.to, moi) >= 4))) || (kf === 'e' && droitPetit && fl === 'f' && !out.some(x => x.signe > 0 && x.id !== 'centre')))
          add('pionRoque', -1, { piece: mover });
      }
    }
    out.sort((a, b) => ORDRE.indexOf(a.id) - ORDRE.indexOf(b.id));
    return { fen, fenApres, coup: m, motifs: out };
  }

  /* ---------- phrases ---------- */
  // Nom d'une pièce : « ton fou c4 », « la dame adverse d8 » ou, sans pov, « le fou blanc c4 ».
  function nomP(p, ctx, avecCase) {
    const f = FEM[p.t], sq = avecCase !== false && p.t !== 'k' && p.sq ? ' ' + p.sq : '';
    if (ctx.pov === p.c) return (f ? 'ta ' : 'ton ') + NOM[p.t] + sq;
    if (ctx.pov) return (f ? 'la ' : 'le ') + NOM[p.t] + ' adverse' + sq;
    return (f ? 'la ' : 'le ') + NOM[p.t] + ' ' + (p.c === 'w' ? (f ? 'blanche' : 'blanc') : (f ? 'noire' : 'noir')) + sq;
  }
  const e_ = p => (FEM[p.t] ? 'e' : '');
  const le = p => (FEM[p.t] ? 'la' : 'le');
  const roiDu = (c, ctx) => nomP({ t: 'k', c }, ctx);
  const camp = (c, ctx) => (ctx.pov === c ? 'tes pièces' : ctx.pov ? 'les pièces adverses' : c === 'w' ? 'les Blancs' : 'les Noirs');
  const et = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1] : a[0] || '');
  // Phrases complètes (2 ou 3 formulations) par motif.
  // « de » + nom de pièce : « du cavalier », « des pions », « de la dame ».
  const de_ = s => /^le /.test(s) ? 'du ' + s.slice(3) : /^les /.test(s) ? 'des ' + s.slice(4) : 'de ' + s;
  const PH = {
    mat: (x, k) => [`Échec et mat : ${roiDu(opp(k.moi), k)} n’a plus aucune case pour s’échapper.`, `C’est mat ! ${cap(roiDu(opp(k.moi), k))} est attaqué et rien ne peut le sauver.`, `Mat ! Ni fuite, ni prise, ni pièce à interposer : la partie est finie.`],
    pat: (x, k) => [`Pat : ${roiDu(opp(k.moi), k)} n’est pas en échec mais n’a plus aucun coup. La partie est nulle.`, `Attention, c’est pat : le camp au trait ne peut plus bouger sans être en échec. Partie nulle.`],
    matRate: (x, k) => k.pov === k.moi ? [`Tu avais un mat en un coup : ${x.coup}.`, `Il y avait plus fort : ${x.coup} faisait échec et mat tout de suite.`] : [`Un mat en un coup était possible : ${x.coup}.`, `${x.coup} matait tout de suite.`],
    menaceMat: (x, k) => [`Ce coup menace ${x.coup}, échec et mat.`, `La menace est terrible : ${x.coup} serait mat au coup suivant.`],
    doubleEchec: (x, k) => [`Double échec : deux pièces attaquent ${roiDu(opp(k.moi), k)}, qui est obligé de se déplacer.`, `Un double échec ! On ne peut ni prendre ni s’interposer contre deux pièces à la fois : seul le roi peut fuir.`],
    echecDecouverte: (x, k) => [`Échec à la découverte : en bougeant, ${nomP(k.mover, k)} ouvre la ligne ${de_(nomP(x.par, k))}.`, `${cap(nomP(x.par, k))} donne échec grâce à ce coup : c’est un échec à la découverte.`],
    attaqueDecouverte: (x, k) => [`Attaque à la découverte : en bougeant, ${nomP(k.mover, k)} libère la ligne ${de_(nomP(x.par, k))}, qui attaque maintenant ${nomP(x.cible, k)}.`, `${cap(nomP(k.mover, k))} s’écarte et démasque ${nomP(x.par, k)} : ${nomP(x.cible, k)} est attaqué${e_(x.cible)}.`],
    fourchette: (x, k) => { const t = et(x.cibles.slice(0, 2).map(p => nomP(p, k, p.t !== 'k'))); return [`Fourchette : ${nomP(x.piece, k)} attaque en même temps ${t}.`, `${cap(nomP(x.piece, k))} fait une fourchette sur ${t} : impossible de tout sauver.`, `Double attaque ${de_(nomP(x.piece, k))} sur ${t}.`]; },
    clouage: (x, k) => x.absolu && x.ligne ? [`${cap(nomP(x.piece, k))} cloue ${nomP(x.cloue, k)} sur ${roiDu(x.derriere.c, k)} : ${FEM[x.cloue.t] ? 'elle' : 'il'} ne peut bouger que sur cette ligne, sinon son roi serait en échec.`, `Clouage : ${nomP(x.cloue, k)} ne peut bouger que sur cette ligne, car ${roiDu(x.derriere.c, k)} est juste derrière.`]
      : x.absolu ? [`${cap(nomP(x.piece, k))} cloue ${nomP(x.cloue, k)} sur ${roiDu(x.derriere.c, k)} : ${le(x.cloue)} bouger serait illégal.`, `Clouage : ${nomP(x.cloue, k)} ne peut plus bouger, car ${roiDu(x.derriere.c, k)} est juste derrière.`]
      : [`${cap(nomP(x.piece, k))} cloue ${nomP(x.cloue, k)} : s’${FEM[x.cloue.t] ? 'elle' : 'il'} bouge, ${nomP(x.derriere, k)} sera attaqué${e_(x.derriere)}.`, `Clouage : ${nomP(x.cloue, k)} protège ${nomP(x.derriere, k)} et ne peut plus bouger sans risque.`],
    enfilade: (x, k) => [`Enfilade : ${nomP(x.piece, k)} attaque ${nomP(x.devant, k, x.devant.t !== 'k')}, et ${nomP(x.derriere, k)} se trouve juste derrière.`, `Une enfilade ! Quand ${nomP(x.devant, k, x.devant.t !== 'k')} s’écartera, ${nomP(x.derriere, k)} restera sans défense.`],
    gain: (x, k) => x.gain >= VAL[x.prise.t] ? [`Ce coup gagne ${nomP(x.prise, k)}, qui n’était pas assez défendu${e_(x.prise)}.`, `Prise gratuite : ${nomP(x.prise, k)} n’avait pas assez de défenseurs.`, `Bien vu : ${nomP(x.prise, k)} n’était pas protégé${e_(x.prise)}.`]
      : [`Prise gagnante : au bout des échanges, ce coup gagne ${x.gain} point${x.gain > 1 ? 's' : ''} de matériel.`, `L’échange est favorable : ${x.gain} point${x.gain > 1 ? 's' : ''} de matériel gagné${x.gain > 1 ? 's' : ''}.`],
    echange: (x, k) => [`Échange égal : le matériel reste équilibré.`, `Les pièces s’échangent, personne ne gagne de matériel.`],
    enPrise: (x, k) => x.deja ? [`${cap(nomP(x.piece, k))} reste en prise : ${nomP(x.par, k)} peut ${le(x.piece)} prendre.`, `Ce coup ne règle pas le problème : ${nomP(x.piece, k)} est toujours attaqué${e_(x.piece)} et pas assez défendu${e_(x.piece)}.`]
      : [`Ce coup laisse ${nomP(x.piece, k)} en prise : ${nomP(x.par, k)} peut ${le(x.piece)} prendre.`, `${cap(nomP(x.piece, k))} n’est plus assez défendu${e_(x.piece)} : ${nomP(x.par, k)} ${le(x.piece)} prend sans risque.`, `Attention : ${nomP(x.piece, k)} peut être pris${e_(x.piece)} par ${nomP(x.par, k)}.`],
    piegee: (x, k) => [`${cap(nomP(x.piece, k))} est piégé${e_(x.piece)} : aucune de ses cases n’est sûre.`, `Piège : ${nomP(x.piece, k)} est attaqué${e_(x.piece)} et ne peut aller nulle part sans être pris${e_(x.piece)}.`],
    promotion: (x, k) => [`Promotion : le pion arrive au bout et devient ${FEM[x.en] ? 'une' : 'un'} ${NOM[x.en]}.`, `Le pion atteint la dernière rangée et se transforme en ${NOM[x.en]}.`],
    pionPasse: (x, k) => [`Le pion passé avance : plus aucun pion adverse ne peut l’arrêter en chemin.`, `Un pion passé qui avance devient très dangereux.`],
    roque: (x, k) => [`${x.cote === 'petit' ? 'Petit' : 'Grand'} roque : le roi se met à l’abri et la tour entre dans le jeu.`, `Le roque protège le roi et relie les tours.`],
    developpement: (x, k) => [`${cap(nomP(x.piece, k, false))} se développe : une pièce de plus prête à combattre.`, `Développement : ${nomP(x.piece, k, false)} quitte sa case de départ pour une place plus active.`],
    centre: (x, k) => [`Le pion ${x.piece.sq} occupe le centre et contrôle des cases importantes.`, `Un pion au centre : il gagne de l’espace et gêne les pièces adverses.`],
    colonne: (x, k) => [`${cap(nomP(x.piece, k))} s’installe sur la colonne ${x.col} ${x.ouverte ? 'ouverte' : 'semi-ouverte'}.`, `Une tour aime les colonnes ${x.ouverte ? 'ouvertes' : 'semi-ouvertes'} : sur la colonne ${x.col}, elle devient active.`],
    avantPoste: (x, k) => [`${cap(nomP(x.piece, k))} s’installe sur un avant-poste : protégé par un pion, aucun pion adverse ne peut le chasser.`, `Superbe case pour le cavalier : ancré en ${x.piece.sq}, il ne peut plus être délogé par un pion.`],
    roiActif: (x, k) => [`En finale, le roi est une pièce forte : il se rapproche du centre.`, `Le roi devient actif : en finale, il doit aller vers le centre et les pions.`],
    memePiece: (x, k) => k.pov === k.moi ? [`Tu joues deux fois la même pièce en début de partie, alors que d’autres attendent de sortir.`, `Cette pièce a déjà joué : en ouverture, sors plutôt une nouvelle pièce à chaque coup.`] : [`La même pièce joue deux fois en début de partie, alors que d’autres attendent de sortir.`],
    dameTot: (x, k) => [`La dame sort très tôt : les pièces adverses vont la chasser en gagnant du temps.`, `Attention, une dame sortie si tôt devient une cible : l’adversaire se développera en l’attaquant.`],
    pionRoque: (x, k) => [`Ce pion protégeait le roi : en avançant, il affaiblit son abri.`, `Avancer un pion devant le roi ouvre des lignes vers lui : c’est une faiblesse pour plus tard.`],
    echec: (x, k) => [`Échec au roi : ${roiDu(opp(k.moi), k)} doit réagir.`, `Ce coup donne échec : l’adversaire doit s’en occuper tout de suite.`]
  };
  // Propositions courtes, pour « Après ça, … » (réponse de l'adversaire) et « Mieux valait …, qui … ».
  const CL = {
    mat: (x, k) => `${k.san} fait échec et mat`,
    matRate: (x, k) => `${x.coup} matait`,
    menaceMat: (x, k) => `${k.san} menace ${x.coup}, échec et mat`,
    doubleEchec: (x, k) => `${k.san} donne un double échec`,
    echecDecouverte: (x, k) => `${k.san} donne un échec à la découverte`,
    attaqueDecouverte: (x, k) => `${k.san} démasque une attaque ${de_(nomP(x.par, k))} sur ${nomP(x.cible, k)}`,
    fourchette: (x, k) => `${nomP(x.piece, k)} fait une fourchette sur ${et(x.cibles.slice(0, 2).map(p => nomP(p, k, p.t !== 'k')))}`,
    clouage: (x, k) => `${nomP(x.piece, k)} cloue ${nomP(x.cloue, k)} sur ${nomP(x.derriere, k, x.derriere.t !== 'k')}`,
    enfilade: (x, k) => `${nomP(x.piece, k)} fait une enfilade sur ${et([nomP(x.devant, k, x.devant.t !== 'k'), nomP(x.derriere, k)])}`,
    gain: (x, k) => x.gain >= VAL[x.prise.t] ? `${k.san} prend ${nomP(x.prise, k)} sans risque` : `${k.san} gagne ${x.gain} point${x.gain > 1 ? 's' : ''} de matériel`,
    enPrise: (x, k) => `${nomP(x.piece, k)} se retrouve en prise`,
    piegee: (x, k) => `${nomP(x.piece, k)} se retrouve piégé${e_(x.piece)}`,
    promotion: (x, k) => `le pion se transforme en ${NOM[x.en]}`,
    pionPasse: (x, k) => `le pion passé avance`,
    roque: (x, k) => `le roque met le roi à l’abri`,
    developpement: (x, k) => `développe ${nomP(x.piece, k, false)}`,
    centre: (x, k) => `occupe le centre`,
    colonne: (x, k) => `active la tour sur la colonne ${x.col}`,
    avantPoste: (x, k) => `installe le cavalier sur un avant-poste`,
    roiActif: (x, k) => `active le roi`,
    echange: (x, k) => `échange les pièces`,
    echec: (x, k) => `${k.san} donne échec`
  };
  // Petit conseil pour le niveau Débutant.
  const CONSEIL = {
    enPrise: 'Avant chaque coup, demande-toi : qu’est-ce qui est attaqué, et est-ce assez défendu ?',
    matRate: 'Regarde toujours les échecs en premier : ils mènent parfois au mat.',
    memePiece: 'En ouverture, sors une pièce différente à chaque coup et roque vite.',
    dameTot: 'Développe d’abord les cavaliers et les fous, la dame sortira plus tard.',
    pionRoque: 'Garde si possible les pions devant ton roi à leur place.',
    fourchette: 'Méfie-toi des cases d’où une pièce adverse peut attaquer deux de tes pièces à la fois.',
    mat: 'Vérifie toujours si l’adversaire menace un échec dangereux.',
    clouage: 'Évite d’aligner ta dame ou ton roi derrière une autre pièce sur une ligne ouverte.',
    enfilade: 'Évite d’aligner ton roi ou ta dame devant une autre pièce sur une ligne ouverte.',
    piegee: 'Une pièce qui s’aventure trop loin peut se retrouver sans case de retraite.',
    doubleEchec: 'Surveille les pièces adverses qui se cachent derrière une autre.',
    echecDecouverte: 'Surveille les pièces adverses qui se cachent derrière une autre.',
    attaqueDecouverte: 'Surveille les pièces adverses qui se cachent derrière une autre.'
  };
  const FORTS = ['mat', 'doubleEchec', 'echecDecouverte', 'attaqueDecouverte', 'fourchette', 'clouage', 'enfilade', 'gain', 'piegee', 'menaceMat', 'promotion'];
  function ctxDe(A, opts) {
    const m = A.coup;
    return { pov: opts.pov || null, moi: m.color, san: m.san, mover: { t: m.promotion || m.piece, c: m.color, sq: m.to } };
  }
  function phraseMotif(x, A, opts, cle) {
    const k = ctxDe(A, opts), f = PH[x.id];
    return f ? pick(f(x, k), (cle || A.fen + A.coup.san) + x.id) : '';
  }
  function clause(x, A, opts) {
    const k = ctxDe(A, opts), f = CL[x.id];
    return f ? f(x, k) : '';
  }
  // Meilleure réponse « tactique » de l'adversaire, sans moteur : mat, gros gain, fourchette…
  function meilleureReponse(fen) {
    const c = nouv(fen); let best = null;
    for (const m of c.moves({ verbose: true })) {
      const A = analyser(fen, m, { leger: true }); if (!A) continue;
      let s = 0; const M = id => A.motifs.find(x => x.id === id);
      if (M('mat')) s = 1000;
      else {
        const g = M('gain'); if (g) s += g.gain * 10;
        const fo = M('fourchette'); if (fo) s += Math.min(...fo.cibles.slice(0, 2).map(p => Math.min(VAL[p.t], 9))) * 8;
        const cl = M('clouage'); if (cl && cl.absolu) s += 6;
        const en = M('enfilade'); if (en) s += Math.min(VAL[en.derriere.t], 9) * 6;
        const ad = M('attaqueDecouverte'); if (ad) s += Math.min(VAL[ad.cible.t], 9) * 6;
        const de = M('doubleEchec'); if (de) s += 12;
        const ep = M('enPrise'); if (ep) s -= ep.perte * 9;
      }
      if (s > 0 && (!best || s > best.s)) best = { s, A };
    }
    return best && best.s >= 18 ? best.A : null;
  }
  // Explication complète d'un coup.
  //   opts.qualite : 'bon' | 'mauvais' | null (null : décidé d'après les motifs)
  //   opts.meilleur : meilleur coup (pour un mauvais coup) · opts.reponse : réponse de l'adversaire (sinon cherchée ici)
  //   opts.ligne / opts.eval : détails du moteur pour « Pourquoi ? »
  const NEUTRES = ['Coup calme : il prépare la suite.', 'Un coup tranquille, qui garde la position en ordre.', 'Coup d’attente : rien ne se gâte, la suite se prépare.', 'Un coup simple, sans risque immédiat.'];
  function expliquer(fen, coup, opts) {
    opts = opts || {};
    const A = analyser(fen, coup); if (!A) return null;
    const niv = opts.niveau === 'confirme' ? 'confirme' : 'debutant';
    const pos = A.motifs.filter(x => x.signe > 0), neg = A.motifs.filter(x => x.signe < 0);
    // Sans qualité donnée (pas de moteur) : on n'affirme « mauvais » que si c'est sûr
    // (mat en 1 raté, mat en 1 permis, perte de matériel vérifiée un coup plus loin).
    let qual = opts.qualite, repSure = null;
    if (!qual) {
      const moi = A.coup.color, m0 = matDe(nouv(fen), moi);
      let sur = neg.some(x => x.id === 'matRate');
      if (!sur && !A.motifs.some(x => x.id === 'mat')) {
        const R = meilleureReponse(A.fenApres);
        if (R && R.motifs.some(x => x.id === 'mat')) { sur = true; repSure = R; }
        else if (R && perteVerifiee(R.fenApres, moi, m0) >= 1) { sur = true; repSure = R; }
        else {
          for (const ep of neg.filter(x => x.id === 'enPrise' || x.id === 'piegee')) {
            if (!ep.par || !ep.piece) continue;
            const c2 = nouv(A.fenApres); const r = c2.move({ from: ep.par.sq, to: ep.piece.sq, promotion: 'q' });
            if (r && perteVerifiee(c2.fen(), moi, m0) >= 1) { sur = true; break; }
          }
        }
      }
      const doux = neg.filter(x => !['enPrise', 'piegee', 'matRate'].includes(x.id));
      qual = sur ? 'mauvais' : doux.length && !pos.some(x => FORTS.includes(x.id) && x.id !== 'menaceMat') ? 'douteux' : 'bon';
    }
    const cle = fen + A.coup.san;
    const phrases = [], detail = [];
    let reponse = null, mieux = null, conseil = '';
    const negSur = neg.filter(x => qual === 'mauvais' || !['enPrise', 'piegee', 'matRate'].includes(x.id));
    if (qual === 'mauvais') {
      const fenA = A.fenApres;
      reponse = opts.reponse ? analyser(fenA, opts.reponse, { leger: true }) : (A.motifs.some(x => x.id === 'mat') ? null : (repSure || (opts.qualite ? meilleureReponse(fenA) : null)));
      const rx = reponse && reponse.motifs.find(x => FORTS.includes(x.id) || x.id === 'echec');
      const n0 = neg[0];
      if (n0 && n0.id === 'matRate') { phrases.push(phraseMotif(n0, A, opts, cle)); conseil = CONSEIL.matRate; }
      else if (rx && FORTS.includes(rx.id)) {
        phrases.push(pick(['Après ça, ', 'Problème : ', 'Attention : '], cle + 'apres') + clause(rx, reponse, opts) + '.');
        conseil = CONSEIL[rx.id] || '';
      } else if (n0) { phrases.push(phraseMotif(n0, A, opts, cle)); conseil = CONSEIL[n0.id] || ''; }
      if (opts.meilleur && !(n0 && n0.id === 'matRate')) {
        const B = analyser(fen, opts.meilleur, { leger: true });
        if (B && B.coup.san !== A.coup.san) {
          const bx = B.motifs.find(x => x.signe > 0 && CL[x.id]);
          mieux = B;
          phrases.push(bx ? `Mieux valait ${B.coup.san}, qui ${clause(bx, B, opts).replace(new RegExp('^' + B.coup.san.replace(/[+#]/g, '\\$&') + ' '), '')}.` : `Mieux valait ${B.coup.san}.`);
        }
      }
      if (!phrases.length) phrases.push(pick(['Ce coup laisse passer une meilleure occasion.', 'Il y avait plus précis dans cette position.'], cle));
    } else {
      const top = pos.filter(x => x.id !== 'echec')[0] || A.motifs.find(x => x.id === 'echec' || x.id === 'echange' || x.id === 'pat');
      if (top) phrases.push(phraseMotif(top, A, opts, cle));
      const n1 = negSur[0];
      if (n1 && (!top || !FORTS.includes(top.id))) { phrases.push(phraseMotif(n1, A, opts, cle)); if (!conseil) conseil = CONSEIL[n1.id] || ''; }
      // Jamais de bulle vide : une phrase neutre qui varie
      if (!phrases.filter(Boolean).length) phrases.push(pick(NEUTRES, cle));
    }
    if (niv === 'debutant' && conseil) detail.push(conseil);
    if (opts.ligne) detail.push(`Suite du moteur : ${opts.ligne}.`);
    if (opts.eval && niv === 'confirme') detail.push(`Évaluation : ${opts.eval}.`);
    return { motifs: A.motifs, coup: A.coup, qualite: qual, phrase: phrases.slice(0, 2).join(' '), detail: detail.join(' '), conseil, reponse, mieux };
  }

  /* ---------- indice de niveau 1 : l'idée, sans dévoiler le coup ---------- */
  function indice(fen, meilleur, opts) {
    opts = opts || {};
    const c = nouv(fen), moi = c.turn();
    const B = analyser(fen, meilleur);
    const NP = t => NOM[t];
    const ton = t => (FEM[t] ? 'ta ' : 'ton ') + NP(t);
    if (!B) return { texte: 'Cherche un coup qui améliore ta position.', motif: null };
    const M = id => B.motifs.find(x => x.id === id), m = B.coup;
    if (M('mat')) return { texte: 'Il y a un échec et mat en un coup : regarde tous les échecs possibles !', motif: 'mat' };
    if (c.in_check()) return { texte: 'Ton roi est en échec : trouve la meilleure façon de le protéger.', motif: 'echec' };
    // Une de mes pièces est menacée et le bon coup s'en occupe ?
    const pf = passe(fen);
    if (pf) {
      const cp = nouv(pf), bp = meilleurePrise(cp, lire(pf).B);
      if (bp && bp.gain >= 1) {
        const apres = B.fenApres, pf2 = passe(apres);
        let regle = true;
        if (pf2) { const bp2 = meilleurePrise(nouv(pf2), lire(pf2).B); regle = !bp2 || bp2.gain < bp.gain; }
        if (regle && !M('gain') && !M('fourchette')) return { texte: 'Une de tes pièces est attaquée : mets-la à l’abri ou protège-la.', motif: 'menace' };
      }
    }
    const t = (B.coup.promotion || B.coup.piece);
    const L = [
      ['doubleEchec', () => 'Cherche un échec à la découverte : il peut même être double !'],
      ['echecDecouverte', () => 'Une de tes pièces peut s’écarter pour donner un échec à la découverte.'],
      ['menaceMat', () => 'Tu peux créer une menace de mat.'],
      ['fourchette', () => `Cherche une fourchette avec ${ton(t)}.`],
      ['attaqueDecouverte', () => 'En bougeant une pièce, tu peux démasquer une attaque.'],
      ['enfilade', () => `Une enfilade est possible avec ${ton(t)}.`],
      ['clouage', () => `Cherche à clouer une pièce adverse avec ${ton(t)}.`],
      ['piegee', () => 'Une pièce adverse manque de cases : essaie de la piéger.'],
      ['gain', () => 'Une pièce adverse n’est pas assez défendue : regarde ce que tu peux prendre.'],
      ['promotion', () => 'Un de tes pions peut aller jusqu’au bout.'],
      ['pionPasse', () => 'Ton pion passé ne demande qu’à avancer.'],
      ['roque', () => 'Pense à mettre ton roi à l’abri.'],
      ['developpement', () => 'Pense à développer une pièce vers le centre.'],
      ['centre', () => 'Prends ta part du centre avec un pion.'],
      ['colonne', () => 'Une de tes tours aimerait une colonne ouverte.'],
      ['avantPoste', () => 'Ton cavalier peut s’installer sur une belle case avancée.'],
      ['roiActif', () => 'En finale, ton roi doit devenir actif.'],
      ['echange', () => 'Un échange de pièces simplifie la position.'],
      ['echec', () => 'Un échec peut forcer l’adversaire à réagir.']
    ];
    for (const [id, f] of L) if (M(id)) return { texte: f(), motif: id };
    if (m.captured) return { texte: 'Regarde ce que tu peux prendre.', motif: 'prise' };
    if (m.piece === 'p') return { texte: 'Un coup de pion peut renforcer ta position.', motif: 'pion' };
    return { texte: 'Cherche le coup qui améliore ta pièce la moins active.', motif: null };
  }

  /* ---------- coup impossible expliqué ---------- */
  function illegal(fen, de, vers, opts) {
    opts = opts || {};
    const c = nouv(fen), F = lire(fen), B = F.B, p = B[de], moi = F.tour, lui = opp(moi);
    const k = { pov: moi };
    const R = (raison, texte) => ({ raison, texte });
    if (!p) return R('vide', `Il n’y a aucune pièce en ${de}.`);
    if (p.c !== moi) return R('tour', `Ce n’est pas le tour de cette pièce : ce sont les ${moi === 'w' ? 'Blancs' : 'Noirs'} qui jouent.`);
    if (de === vers) return null;
    if (c.moves({ verbose: true }).some(m => m.from === de && m.to === vers)) return null;
    const dest = B[vers], nom = nomP({ t: p.t, c: moi, sq: de }, k);
    const df = fOf(vers) - fOf(de), dr = rOf(vers) - rOf(de), adf = Math.abs(df), adr = Math.abs(dr);
    // Roque
    const rDep = moi === 'w' ? '1' : '8';
    if (p.t === 'k' && de === 'e' + rDep && dr === 0 && adf === 2) {
      const petit = df > 0, droit = moi === 'w' ? (petit ? 'K' : 'Q') : (petit ? 'k' : 'q');
      const coin = (petit ? 'h' : 'a') + rDep, tour = B[coin];
      if (!F.roque.includes(droit)) return R('roque', !tour || tour.t !== 'r' || tour.c !== moi ? 'Roque impossible : la tour de ce côté n’est plus sur sa case de départ.' : 'Roque impossible : le roi ou cette tour a déjà bougé pendant la partie.');
      if (c.in_check()) return R('roque', 'Tu ne peux pas roquer quand ton roi est en échec : occupe-toi d’abord de l’échec.');
      const entre = petit ? ['f', 'g'] : ['b', 'c', 'd'];
      const occ = entre.map(f => f + rDep).filter(s => B[s]);
      if (occ.length) return R('roque', `Roque impossible : ${et(occ.map(s => nomP({ t: B[s].t, c: B[s].c, sq: s }, k)))} ${occ.length > 1 ? 'se trouvent' : 'se trouve'} entre le roi et la tour.`);
      for (const f of (petit ? ['f', 'g'] : ['d', 'c'])) {
        const s = f + rDep, a = attaquantsB(B, s, lui);
        if (a.length) return R('roque', `Roque impossible : le roi ne peut pas ${f === (petit ? 'g' : 'c') ? 'arriver' : 'passer'} en ${s}, cette case est attaquée par ${nomP({ t: B[a[0]].t, c: lui, sq: a[0] }, k)}.`);
      }
    }
    if (dest && dest.c === moi) return R('propre', `Tu ne peux pas aller en ${vers} : la case est occupée par ${nomP({ t: dest.t, c: moi, sq: vers }, k)}.`);
    // Géométrie de la pièce
    let bloque = null, forme = true;
    if (p.t === 'p') {
      const d = moi === 'w' ? 1 : -1;
      if (df === 0 && dr === d) { if (dest) return R('pion', `Le pion ne prend jamais tout droit : la case ${vers} est occupée.`); }
      else if (df === 0 && dr === 2 * d) {
        if (rangRel(de, moi) !== 2) return R('pion', 'Le pion n’avance de deux cases que depuis sa case de départ.');
        const mid = de[0] + (rOf(de) + d);
        if (B[mid]) bloque = mid; else if (dest) return R('pion', `Le pion ne prend jamais tout droit : la case ${vers} est occupée.`);
      } else if (adf === 1 && dr === d) {
        if (!dest) {
          const voisin = B[vers[0] + de[1]];
          if (voisin && voisin.t === 'p' && voisin.c === lui && rangRel(de, moi) === 5) return R('enpassant', 'La prise en passant n’est possible qu’au coup qui suit l’avance de deux cases du pion adverse : maintenant, c’est trop tard.');
          return R('pion', 'Le pion ne se déplace en diagonale que pour prendre une pièce adverse.');
        }
      } else forme = false;
    } else if (p.t === 'n') forme = (adf === 1 && adr === 2) || (adf === 2 && adr === 1);
    else if (p.t === 'k') forme = adf <= 1 && adr <= 1;
    else {
      const ligne = df === 0 || dr === 0, diag = adf === adr;
      forme = p.t === 'r' ? ligne : p.t === 'b' ? diag : (ligne || diag);
      if (forme) { const sx = Math.sign(df), sy = Math.sign(dr); let x = fOf(de) + sx, y = rOf(de) + sy; while (sqOf(x, y) !== vers) { const s = sqOf(x, y); if (B[s]) { bloque = s; break; } x += sx; y += sy; } }
    }
    // Une seule fois « : » par phrase.
    if (!forme) return R('deplacement', p.t === 'b' && (fOf(de) + rOf(de)) % 2 !== (fOf(vers) + rOf(vers)) % 2 ? `Le fou se déplace en diagonale et reste toujours sur les cases de sa couleur : il ne peut jamais aller en ${vers}.` : cap(DEPL[p.t]) + '.');
    if (bloque) return R('bloque', `${cap(nomP({ t: B[bloque].t, c: B[bloque].c, sq: bloque }, k))} bloque le chemin de ${nom}.`);
    // Le déplacement est possible, mais le roi serait en échec.
    const B2 = Object.assign({}, B); delete B2[de]; B2[vers] = p;
    const kq = p.t === 'k' ? vers : roiDe(B2, moi), att = kq ? attaquantsB(B2, kq, lui) : [];
    if (p.t === 'k') return R('roiEchec', `Ton roi serait en échec en ${vers} : ${att.length ? nomP({ t: B2[att[0]].t, c: lui, sq: att[0] }, k) + ' contrôle cette case' : 'la case est attaquée'}.`);
    if (c.in_check()) {
      const ch = attaquantsB(B, roiDe(B, moi), lui);
      return R('enEchec', `Tu es en échec${ch.length ? ' par ' + nomP({ t: B[ch[0]].t, c: lui, sq: ch[0] }, k) : ''} : tu dois d’abord t’en occuper (bouger le roi, prendre la pièce qui attaque ou t’interposer).`);
    }
    if (att.length) return R('cloue', `${cap(nom)} est cloué${e_(p)} sur ton roi par ${nomP({ t: B2[att[0]].t, c: lui, sq: att[0] }, k)} : s’${FEM[p.t] ? 'elle' : 'il'} bougeait, ton roi serait en échec.`);
    return R('autre', 'Ce coup n’est pas permis dans cette position.');
  }

  /* ---------- menaces immédiates (ce que l'adversaire pourrait faire si c'était à lui) ---------- */
  function menaces(fen, opts) {
    opts = opts || {};
    const out = [], c = nouv(fen), moi = c.turn(), k = { pov: opts.pov || moi };
    if (c.in_check()) { out.push({ id: 'echec', texte: 'Ton roi est en échec : il faut parer.' }); return out; }
    const pf = passe(fen); if (!pf) return out;
    const mm = matsEn1(pf);
    if (mm.length) out.push({ id: 'menaceMat', texte: `Attention : l’adversaire menace ${mm[0].san}, échec et mat.` });
    const cp = nouv(pf), bp = meilleurePrise(cp, lire(pf).B);
    if (bp && bp.gain >= 1) {
      const P = { t: bp.m.captured, c: moi, sq: bp.m.to };
      out.push({ id: 'attaque', texte: `Attention, ${nomP(P, k)} est attaqué${e_(P)} et pas assez défendu${e_(P)}.`, piece: P });
    }
    return out;
  }

  Object.assign(E, {
    VAL, NOM, FEM, DEPL, lire, depuisBoard, attaques: (fen, s) => attaques(lire(fen).B, s),
    attaquants: (fen, s, col) => attaquantsB(lire(fen).B, s, col),
    defenseurs: (fen, s) => { const B = lire(fen).B; return B[s] ? attaquantsB(B, s, B[s].c) : []; },
    see: (fen, s, col, depart) => seeB(lire(fen).B, s, col, depart),
    attaquantsB, seeB, matsEn1, analyser, expliquer, indice, illegal, menaces, meilleureReponse, nomPiece: nomP,
    phrase: (A, x, opts) => phraseMotif(x, A, opts || {}), stable: pick
  });
  void passe_;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  root.Explique = E;
})(typeof window !== 'undefined' ? window : globalThis);
