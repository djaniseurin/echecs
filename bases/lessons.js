// Contenu des leçons « Base des échecs ».
// Chaque leçon : texte (sections), atelier (scénarios pour l'échiquier) et quiz.
const LESSONS=[
{id:'echiquier',short:'L’échiquier',title:'L’échiquier',icon:'♜',
 intro:'Avant de jouer, il faut savoir lire le terrain : 64 cases, des noms pour chacune et une mise en place toujours identique.',
 sections:[
  {h:'64 cases et leurs noms',p:`<p>L’échiquier compte <b>64 cases</b> (8 × 8), alternativement claires et foncées.</p>
   <ul><li>Les <b>colonnes</b> sont les lignes verticales, nommées de <b>a</b> à <b>h</b> de gauche à droite (vu des Blancs).</li>
   <li>Les <b>rangées</b> sont les lignes horizontales, numérotées de <b>1</b> à <b>8</b> en partant du camp blanc.</li>
   <li>Chaque case a donc un nom unique : la colonne puis la rangée, par exemple <b>e4</b>.</li>
   <li>Les <b>diagonales</b> sont les lignes de cases de même couleur qui se touchent par un coin.</li></ul>`},
  {h:'Bien poser l’échiquier',p:`<p>Chaque joueur doit avoir une <b>case claire dans son coin en bas à droite</b> : h1 pour les Blancs, a8 pour les Noirs. Retiens « <b>blanc à droite</b> ».</p>`},
  {h:'La mise en place',p:`<ul><li><b>Rangée 1</b> (Blancs) : tours en a1 et h1, cavaliers en b1 et g1, fous en c1 et f1, dame en d1, roi en e1.</li>
   <li><b>Rangée 2</b> : les huit pions blancs.</li>
   <li>Les Noirs sont placés en miroir sur les <b>rangées 8 et 7</b> : dame en d8, roi en e8.</li>
   <li><b>« La dame sur sa couleur »</b> : la dame blanche commence sur une case claire (d1), la dame noire sur une case foncée (d8). Les deux rois se font face sur la colonne e.</li>
   <li>Les <b>Blancs jouent toujours le premier coup</b>, puis chaque camp joue un coup à tour de rôle.</li></ul>`}],
 lab:[
  {name:'Position de départ',type:'view',fen:'start',msg:'Clique sur une case pour voir son nom et la pièce qui s’y trouve.'},
  {name:'Blanc à droite',type:'view',fen:'start',marks:[['h1','ok'],['a8','ok']],msg:'La case en bas à droite de chaque joueur est claire : h1 pour les Blancs, a8 pour les Noirs.'},
  {name:'La dame sur sa couleur',type:'view',fen:'start',marks:[['d1','ok'],['d8','ok']],msg:'Dame blanche sur d1 (case claire), dame noire sur d8 (case foncée). Les rois sont à côté, sur la colonne e.'},
  {name:'Jeu : trouve la case',type:'squares'}],
 quiz:[
  {q:'Combien de cases compte un échiquier ?',o:['32','64','81','100'],a:1,e:'8 colonnes × 8 rangées = 64 cases.'},
  {q:'Quelle case doit se trouver en bas à droite des Blancs ?',o:['Une case foncée (h1)','Une case claire (h1)','Une case claire (a1)','Peu importe'],a:1,e:'« Blanc à droite » : h1 est une case claire.'},
  {q:'Où se place la dame blanche au début de la partie ?',o:['e1','c1','d1','d2'],a:2,e:'La dame sur sa couleur : la dame blanche va sur d1, une case claire.'},
  {q:'Sur quelle case commence le roi noir ?',o:['d8','e8','e1','f8'],a:1,e:'Le roi noir est en e8, face au roi blanc en e1.'},
  {q:'Qui joue le premier coup ?',o:['Les Blancs','Les Noirs','On tire au sort à chaque partie'],a:0,e:'Les Blancs commencent toujours. On tire au sort seulement qui aura les Blancs.'}]},

{id:'pieces',short:'Les pièces',title:'Les pièces',icon:'♞',
 intro:'Chaque pièce a sa façon de se déplacer et une valeur approximative en points, utile pour savoir si un échange est intéressant.',
 sections:[
  {h:'Comment bougent les pièces',p:`<ul>
   <li><b>Le roi</b> : une case dans n’importe quelle direction. Il ne peut jamais aller sur une case attaquée.</li>
   <li><b>La dame</b> : autant de cases qu’elle veut en ligne droite ou en diagonale.</li>
   <li><b>La tour</b> : autant de cases qu’elle veut en ligne droite (colonnes et rangées).</li>
   <li><b>Le fou</b> : autant de cases qu’il veut en diagonale. Il reste donc toujours sur sa couleur de case.</li>
   <li><b>Le cavalier</b> : en « L » (deux cases dans une direction puis une sur le côté). C’est la <b>seule pièce qui saute</b> par-dessus les autres, et il change de couleur de case à chaque saut.</li>
   <li><b>Le pion</b> : une case tout droit vers l’avant (deux cases possibles à son tout premier coup). Il <b>prend en diagonale</b>, une case vers l’avant, et ne recule jamais.</li></ul>
   <p>On prend une pièce adverse en se plaçant sur sa case. On ne peut jamais prendre ses propres pièces, et seul le cavalier peut passer par-dessus une pièce.</p>`},
  {h:'La valeur des pièces',p:`<table class="val"><tr><th>Pièce</th><th>Valeur</th></tr>
   <tr><td>Pion</td><td>1 point</td></tr><tr><td>Cavalier</td><td>3 points</td></tr><tr><td>Fou</td><td>3 points</td></tr>
   <tr><td>Tour</td><td>5 points</td></tr><tr><td>Dame</td><td>9 points</td></tr><tr><td>Roi</td><td>inestimable : le perdre, c’est perdre la partie</td></tr></table>
   <p>Ces valeurs sont un repère : donner un cavalier (3) pour une tour (5) est en général un bon échange, mais la position compte aussi.</p>`}],
 lab:[{name:'Essaie chaque pièce',type:'piece'}],
 quiz:[
  {q:'Quelle pièce peut sauter par-dessus les autres ?',o:['Le fou','La tour','Le cavalier','La dame'],a:2,e:'Seul le cavalier saute. Les autres pièces sont bloquées par la première pièce sur leur chemin.'},
  {q:'Combien vaut une tour ?',o:['3 points','5 points','9 points','1 point'],a:1,e:'Tour = 5 points, dame = 9, fou et cavalier = 3, pion = 1.'},
  {q:'Un fou qui commence sur une case foncée…',o:['peut aller sur toutes les cases','reste toujours sur les cases foncées','change de couleur à chaque coup'],a:1,e:'Le fou ne se déplace qu’en diagonale, donc toujours sur la même couleur.'},
  {q:'Comment le pion prend-il une pièce ?',o:['Tout droit vers l’avant','En diagonale, une case vers l’avant','En diagonale, vers l’avant ou l’arrière','Comme un cavalier'],a:1,e:'Le pion avance tout droit mais prend en diagonale, une case vers l’avant.'},
  {q:'Combien vaut la dame ?',o:['5 points','7 points','9 points','12 points'],a:2,e:'La dame vaut 9 points : c’est la pièce la plus puissante.'}]},

{id:'speciaux',short:'Coups spéciaux',title:'Les coups spéciaux',icon:'♚',
 intro:'Trois coups sortent de l’ordinaire : le roque, la prise en passant et la promotion. Ils sont rares mais essentiels.',
 sections:[
  {h:'Le roque',p:`<p>Le seul coup où l’on bouge deux pièces : le <b>roi avance de deux cases vers une tour</b>, puis la tour passe juste de l’autre côté du roi.</p>
   <ul><li><b>Petit roque</b> (côté roi) : roi e1 → g1, tour h1 → f1.</li><li><b>Grand roque</b> (côté dame) : roi e1 → c1, tour a1 → d1.</li></ul>
   <p>Le roque est interdit si :</p>
   <ul><li>le roi ou cette tour a <b>déjà bougé</b> (même s’il est revenu à sa place) ;</li>
   <li>il y a une <b>pièce entre</b> le roi et la tour ;</li>
   <li>le roi est <b>en échec</b>, <b>traverse</b> une case attaquée ou <b>arrive</b> sur une case attaquée.</li></ul>
   <p>La tour, elle, peut être attaquée. On roque en déplaçant d’abord le roi.</p>`},
  {h:'La prise en passant',p:`<p>Quand un pion avance de <b>deux cases</b> depuis sa case de départ et arrive <b>juste à côté d’un pion adverse</b>, ce pion adverse peut le prendre <b>comme s’il n’avait avancé que d’une case</b>.</p>
   <ul><li>Le pion qui prend va sur la case que l’autre a « sautée ».</li><li>C’est possible <b>uniquement au coup suivant</b> : si on attend, le droit est perdu.</li></ul>`},
  {h:'La promotion',p:`<p>Un pion qui atteint la <b>dernière rangée</b> (la 8e pour les Blancs, la 1re pour les Noirs) est <b>obligatoirement remplacé</b> par une dame, une tour, un fou ou un cavalier de sa couleur, au choix.</p>
   <ul><li>Le choix ne dépend pas des pièces déjà prises : on peut avoir deux dames.</li><li>Impossible de rester pion ou de devenir roi.</li><li>On choisit presque toujours la dame, mais une « sous-promotion » (en cavalier par exemple) peut éviter un pat ou donner un échec utile.</li></ul>`}],
 lab:[
  {name:'Roque',type:'task',fen:'r3k2r/ppp2ppp/2n2n2/3pp3/3PP3/2N2N2/PPP2PPP/R3K2R w KQkq - 0 1',goal:'castle',
   msg:'Roque d’un côté ou de l’autre : clique sur le roi blanc, puis sur g1 (petit roque) ou c1 (grand roque).'},
  {name:'Roque interdit',type:'free',fen:'4k3/8/b7/8/8/8/8/R3K2R w KQ - 0 1',marks:[['f1','ko']],
   msg:'Clique sur le roi : le petit roque n’est pas proposé, car le roi traverserait f1, attaqué par le fou a6. Le grand roque, lui, est possible.'},
  {name:'Prise en passant',type:'task',fen:'4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1',pre:['d5'],goal:'ep',
   msg:'Les Noirs viennent de jouer leur pion de d7 à d5, juste à côté de ton pion e5. Prends-le en passant : pion e5 vers d6.'},
  {name:'Promotion',type:'task',fen:'8/4P1k1/8/8/8/8/8/4K3 w - - 0 1',goal:'promo',
   msg:'Avance le pion en e8 puis choisis la pièce de ton choix.'}],
 quiz:[
  {q:'Au petit roque des Blancs, où vont le roi et la tour ?',o:['Roi g1, tour f1','Roi f1, tour g1','Roi c1, tour d1','Roi h1, tour g1'],a:0,e:'Le roi avance de deux cases vers la tour (g1) et la tour passe de l’autre côté (f1).'},
  {q:'Peut-on roquer pour sortir d’un échec ?',o:['Oui','Non','Seulement le grand roque'],a:1,e:'Le roque est interdit quand le roi est en échec.'},
  {q:'Quand peut-on prendre en passant ?',o:['N’importe quand','Juste après que le pion adverse a avancé de deux cases à côté du tien','Seulement avec le roi','Seulement sur la 8e rangée'],a:1,e:'La prise en passant n’est possible qu’au coup qui suit immédiatement l’avance de deux cases.'},
  {q:'En quoi un pion peut-il se promouvoir ?',o:['Seulement en dame','En dame, tour, fou ou cavalier','En n’importe quelle pièce, roi compris','Seulement en une pièce déjà prise'],a:1,e:'Dame, tour, fou ou cavalier, au choix, même si cette pièce est encore sur l’échiquier.'},
  {q:'La tour h1 a bougé puis est revenue sur h1. Peut-on faire le petit roque ?',o:['Oui','Non'],a:1,e:'Une tour qui a déjà bougé ne peut plus roquer, même revenue à sa place.'}]},

{id:'mat',short:'Échec et mat',title:'Échec et échec et mat',icon:'♔',
 intro:'Le but du jeu n’est pas de prendre le roi, mais de le mettre dans une situation sans issue : l’échec et mat.',
 sections:[
  {h:'L’échec',p:`<p>Un roi est <b>en échec</b> quand il est attaqué par une pièce adverse. Le joueur doit <b>immédiatement</b> parer l’échec, de l’une de ces trois façons :</p>
   <ul><li><b>déplacer le roi</b> sur une case non attaquée ;</li><li><b>prendre la pièce</b> qui donne échec ;</li><li><b>s’interposer</b> en plaçant une pièce entre le roi et l’attaquant.</li></ul>
   <p>On ne peut pas s’interposer contre un cavalier ou un pion (ils attaquent sans passer par des cases). En cas de <b>double échec</b>, seul le déplacement du roi est possible.</p>`},
  {h:'Les coups interdits',p:`<ul><li>Un coup qui met ou laisse <b>son propre roi en échec</b> est illégal.</li><li>Les deux rois ne peuvent donc jamais se trouver sur des cases voisines.</li></ul>`},
  {h:'L’échec et mat',p:`<p>Quand le roi est en échec et qu’<b>aucun coup ne permet de parer</b>, il est <b>échec et mat</b> : la partie est terminée et le camp qui mate a gagné. Le roi n’est jamais réellement pris.</p>`}],
 lab:[
  {name:'Pare l’échec',type:'task',fen:'R3r1k1/8/8/8/8/2N5/8/4KB2 w - - 0 1',goal:'parry',
   msg:'La tour e8 met ton roi en échec. Trouve une parade : bouger le roi, t’interposer, ou prendre la tour. Essaie les trois !'},
  {name:'Mat du couloir',type:'task',fen:'6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',goal:'mate',
   msg:'Mat en 1 coup : le roi noir est enfermé derrière ses propres pions.'},
  {name:'Mat avec la dame',type:'task',fen:'k7/8/1K6/8/8/8/7Q/8 w - - 0 1',goal:'mate',
   msg:'Mat en 1 coup : le roi blanc contrôle déjà a7 et b7.'},
  {name:'Mat du berger',type:'task',fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',goal:'mate',
   msg:'Après 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 ?? les Blancs matent en 1 coup. Trouve-le.'}],
 quiz:[
  {q:'Quelles sont les trois façons de parer un échec ?',o:['Bouger le roi, prendre l’attaquant, s’interposer','Roquer, bouger le roi, abandonner','Prendre n’importe quelle pièce','Bouger une autre pièce au hasard'],a:0,e:'Déplacer le roi, prendre la pièce qui donne échec ou s’interposer.'},
  {q:'Peut-on s’interposer contre l’échec d’un cavalier ?',o:['Oui','Non'],a:1,e:'Le cavalier saute : il n’y a pas de case entre lui et le roi.'},
  {q:'Que se passe-t-il quand un roi est échec et mat ?',o:['On retire le roi et on continue','La partie est terminée','Le joueur passe son tour'],a:1,e:'Le mat termine la partie : celui qui mate a gagné.'},
  {q:'Peut-on jouer un coup qui met son propre roi en échec ?',o:['Oui, si on prend une pièce','Non, c’est illégal','Oui, une fois par partie'],a:1,e:'Un coup qui met ou laisse son roi en échec est toujours illégal.'},
  {q:'Deux rois peuvent-ils se trouver sur des cases voisines ?',o:['Oui','Non'],a:1,e:'Chaque roi attaquerait l’autre : ce serait se mettre en échec.'}]},

{id:'nulles',short:'Parties nulles',title:'Les parties nulles',icon:'½',
 intro:'Une partie ne se termine pas toujours par un mat : il existe cinq façons d’aboutir à la nulle. Savoir les reconnaître peut sauver une partie perdue.',
 sections:[
  {h:'Le pat',p:`<p>Le camp qui doit jouer <b>n’a aucun coup légal</b> et son roi <b>n’est pas en échec</b> : c’est <b>pat</b>, la partie est nulle aussitôt. Attention quand tu gagnes : un pat donne un demi-point à l’adversaire.</p>`},
  {h:'La répétition de position',p:`<p>Si la <b>même position</b> apparaît <b>trois fois</b> (mêmes pièces sur les mêmes cases, même camp au trait, mêmes possibilités de roque et de prise en passant), un joueur peut <b>réclamer la nulle</b>. Les trois positions n’ont pas besoin de se suivre. À la cinquième fois, la nulle est automatique. L’<b>échec perpétuel</b> mène à cette règle.</p>`},
  {h:'La règle des 50 coups',p:`<p>Si <b>50 coups de chaque camp</b> se jouent <b>sans aucune prise ni aucun mouvement de pion</b>, un joueur peut réclamer la nulle. Après 75 coups, elle est automatique.</p>`},
  {h:'Le matériel insuffisant',p:`<p>La partie est nulle quand <b>aucun mat n’est plus possible</b>, quels que soient les coups joués :</p>
   <ul><li>roi contre roi ;</li><li>roi et fou contre roi ;</li><li>roi et cavalier contre roi ;</li><li>roi et fou contre roi et fou, avec des fous sur des cases de même couleur.</li></ul>
   <p>Avec roi et deux cavaliers contre roi, le mat n’est pas forcé mais reste possible : ce n’est pas une nulle automatique.</p>`},
  {h:'L’accord mutuel',p:`<p>Un joueur peut <b>proposer la nulle</b>, de préférence juste après avoir joué son coup. L’adversaire l’accepte, ou la refuse simplement en jouant.</p>`}],
 lab:[
  {name:'Mat, pas pat',type:'task',fen:'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',goal:'mate',
   msg:'Mat en 1 coup. Attention : un des coups tentants fait pat, et la partie serait nulle.'},
  {name:'Répétition',type:'free',fen:'start',
   msg:'Joue pour les deux camps : Nf3, Nf6, Ng1, Ng8, puis encore Nf3, Nf6, Ng1, Ng8. La position de départ revient trois fois.'},
  {name:'50 coups',type:'free',fen:'8/8/4k3/8/8/2R5/4K3/8 w - - 99 80',
   msg:'Ici, 49 coups et demi ont déjà été joués sans prise ni coup de pion. Joue un coup de tour ou de roi sans prendre : la nulle peut être réclamée.'},
  {name:'Matériel insuffisant',type:'free',fen:'8/8/4k3/8/8/2B5/4K3/8 w - - 0 1',
   msg:'Roi et fou contre roi : aucun mat n’est possible, la partie est nulle tout de suite.'}],
 quiz:[
  {q:'Qu’est-ce que le pat ?',o:['Le roi est en échec sans parade','Le camp au trait n’a aucun coup légal et n’est pas en échec','Les deux joueurs n’ont plus que leur roi'],a:1,e:'Pas d’échec, mais aucun coup légal : c’est pat, la partie est nulle.'},
  {q:'Combien de fois la même position doit-elle apparaître pour réclamer la nulle ?',o:['2 fois','3 fois','5 fois','10 fois'],a:1,e:'Trois fois pour réclamer la nulle, cinq fois pour une nulle automatique.'},
  {q:'La règle des 50 coups compte…',o:['50 coups sans échec','50 coups de chaque camp sans prise ni mouvement de pion','50 coups au total dans la partie'],a:1,e:'Toute prise ou tout coup de pion remet le compteur à zéro.'},
  {q:'Avec quel matériel (contre un roi seul) le mat est-il impossible ?',o:['Roi et tour','Roi et dame','Roi et fou','Roi et deux fous'],a:2,e:'Roi et fou ne peuvent pas mater. Roi et tour, roi et dame ou roi et deux fous le peuvent.'},
  {q:'Quand propose-t-on la nulle ?',o:['Pendant que l’adversaire réfléchit','Juste après avoir joué son coup','Avant de jouer son coup, à chaque coup'],a:1,e:'On propose la nulle après avoir joué son coup ; l’adversaire répond en acceptant ou en jouant.'}]},

{id:'notation',short:'Notation',title:'La notation algébrique',icon:'a1',
 intro:'La notation permet d’écrire et de lire une partie. La version internationale utilise des lettres anglaises : c’est celle des livres, des sites et des logiciels du monde entier.',
 sections:[
  {h:'Les cases et les pièces',p:`<p>Chaque case se note avec sa colonne (<b>a</b> à <b>h</b>) puis sa rangée (<b>1</b> à <b>8</b>) : de <b>a1</b> à <b>h8</b>.</p>
   <table class="val"><tr><th>Lettre</th><th>Anglais</th><th>Pièce</th></tr>
   <tr><td><b>K</b></td><td>King</td><td>roi</td></tr><tr><td><b>Q</b></td><td>Queen</td><td>dame</td></tr><tr><td><b>R</b></td><td>Rook</td><td>tour</td></tr>
   <tr><td><b>B</b></td><td>Bishop</td><td>fou</td></tr><tr><td><b>N</b></td><td>Knight</td><td>cavalier (N, car K est déjà le roi)</td></tr><tr><td>aucune</td><td>pawn</td><td>pion</td></tr></table>`},
  {h:'Écrire un coup',p:`<ul><li>Lettre de la pièce + case d’arrivée : <b>Nf3</b> (cavalier en f3), <b>e4</b> (pion en e4).</li>
   <li><b>x</b> pour une prise : <b>Bxc6</b>. Pour un pion qui prend, on écrit sa colonne de départ : <b>exd5</b>.</li>
   <li><b>+</b> pour un échec, <b>#</b> pour un échec et mat : <b>Qh5+</b>, <b>Qxf7#</b>.</li>
   <li><b>O-O</b> pour le petit roque, <b>O-O-O</b> pour le grand roque.</li>
   <li><b>=Q</b> pour une promotion en dame : <b>e8=Q</b> (=R, =B ou =N pour les autres pièces).</li>
   <li>Si deux pièces identiques peuvent aller sur la même case, on ajoute la colonne ou la rangée de départ : <b>Nbd2</b>, <b>R1e2</b>.</li></ul>`},
  {h:'Lire une partie',p:`<p>Les coups sont numérotés par paire : <b>1. e4 e5 2. Nf3 Nc6</b>. Un coup noir seul s’écrit avec trois points : <b>2… Nc6</b>.</p>
   <p>Tout ce site utilise la notation internationale. Dans certains livres en français, tu croiseras aussi la notation française (R, D, T, F, C), où seules les lettres des pièces changent : <b>Nf3</b> devient <b>Cf3</b>, <b>Qh5</b> devient <b>Dh5</b>.</p>`}],
 lab:[
  {name:'Lis et joue',type:'san',fen:'start',seq:['e4','e5','Nf3','Nc6','Bb5','a6','Bxc6','dxc6','O-O'],
   msg:'Joue chaque coup affiché, pour les Blancs puis pour les Noirs.'},
  {name:'Promotion',type:'san',fen:'8/4P1k1/8/8/8/8/8/4K3 w - - 0 1',seq:['e8=Q'],msg:'Joue le coup affiché.'},
  {name:'Écris ta partie',type:'free',fen:'start',notation:true,msg:'Joue librement pour les deux camps : la notation internationale de chaque coup s’affiche en dessous.'}],
 quiz:[
  {q:'Que signifie Nf3 ?',o:['Un pion va en f3','Un cavalier va en f3','Le roi va en f3','Une tour va en f3'],a:1,e:'N = Knight = cavalier.'},
  {q:'Comment note-t-on le grand roque ?',o:['O-O','O-O-O','K-c1','00'],a:1,e:'O-O-O pour le grand roque (côté dame), O-O pour le petit.'},
  {q:'Que veut dire Bxe5+ ?',o:['Le fou prend en e5 et donne échec','Le fou va en e5 et fait mat','Le roi prend en e5'],a:0,e:'B = fou, x = prise, + = échec.'},
  {q:'Quelle lettre désigne la dame ?',o:['D','K','Q','R'],a:2,e:'Q = Queen. En notation française, c’est D.'},
  {q:'Un pion d prend une pièce en e5. Comment l’écrire ?',o:['Pxe5','dxe5','de5','e5xd'],a:1,e:'Pour un pion qui prend, on note sa colonne de départ : dxe5.'},
  {q:'Que signifie le symbole # ?',o:['Échec','Échec et mat','Prise','Promotion'],a:1,e:'# = échec et mat, + = échec.'}]},

{id:'mats',short:'Mats de base',title:'Les mats de base',icon:'♛',
 intro:'Avec une dame ou une tour contre un roi seul, le mat est toujours possible, à condition de connaître la méthode.',
 sections:[
  {h:'Roi et dame contre roi',p:`<ol><li><b>Repousse le roi vers un bord</b> : place ta dame à un saut de cavalier du roi adverse. Elle l’enferme dans un rectangle qui rétrécit à chaque coup.</li>
   <li>Quand le roi est sur le bord, <b>arrête de le pousser</b> et <b>amène ton roi</b> près de lui.</li>
   <li><b>Mate</b> : la dame donne échec sur le bord, ou juste devant le roi adverse, protégée par ton roi.</li></ol>
   <p><b>Attention au pat</b> : avant chaque coup, vérifie que le roi adverse a encore une case libre. Bien jouée, cette finale se gagne en <b>10 coups au maximum</b>.</p>`},
  {h:'Roi et tour contre roi',p:`<ol><li>La tour <b>coupe</b> le roi adverse sur une rangée ou une colonne.</li>
   <li>Amène ton roi face au roi adverse, une case entre eux : c’est l’<b>opposition</b>.</li>
   <li>Dans cette position, l’échec de la tour sur le bord est <b>mat</b>. Sinon, fais un coup d’attente avec la tour et recommence.</li></ol>
   <p>La tour seule ne peut pas mater : le roi doit aider. La méthode gagne en <b>16 coups au maximum</b>.</p>`}],
 lab:[
  {name:'Roi et dame',type:'endgame',fen:'8/8/8/3k4/8/8/8/Q3K3 w - - 0 1',msg:'Tu as les Blancs : mate le roi noir. Il se défend tout seul.'},
  {name:'Roi et tour',type:'endgame',fen:'8/8/8/3k4/8/8/8/4K2R w - - 0 1',msg:'Tu as les Blancs : mate avec le roi et la tour. Le roi noir se défend tout seul.'},
  {name:'Positions de mat',type:'view',fen:'3k4/3Q4/3K4/8/8/8/8/8 b - - 0 1',fen2:'R2k4/8/3K4/8/8/8/8/8 b - - 0 1',msg:'Mat avec la dame : dame en d7 protégée par le roi d6. Clique sur « Voir l’autre » pour le mat avec la tour.'}],
 quiz:[
  {q:'Quel est le grand danger quand on gagne avec roi et dame contre roi ?',o:['Perdre la dame','Faire pat','Faire échec trop souvent'],a:1,e:'Si le roi adverse n’a plus de coup sans être en échec, c’est pat et la partie est nulle.'},
  {q:'Pour mater avec roi et tour, faut-il utiliser son roi ?',o:['Oui, la tour seule ne peut pas mater','Non, la tour suffit'],a:0,e:'La tour a besoin de son roi pour contrôler les cases de fuite.'},
  {q:'Où doit se trouver le roi adverse pour être maté par roi et tour ?',o:['Au centre','Sur un bord','N’importe où'],a:1,e:'Le mat avec la tour seule ne se fait que sur un bord de l’échiquier.'},
  {q:'Qu’est-ce que l’opposition ?',o:['Les rois face à face avec une case entre eux','Les rois côte à côte','La tour face au roi'],a:0,e:'Rois face à face sur une colonne ou une rangée, séparés par une seule case.'},
  {q:'En combien de coups au maximum se gagne roi et dame contre roi ?',o:['5','10','25','50'],a:1,e:'Avec une bonne méthode, 10 coups suffisent dans toutes les positions.'}]},

{id:'principes',short:'Principes d’ouverture',title:'Les principes d’ouverture',icon:'♙',
 intro:'Pas besoin de connaître des variantes par cœur pour bien commencer une partie : trois principes suffisent.',
 sections:[
  {h:'1. Contrôle le centre',p:`<p>Les cases <b>d4, e4, d5 et e5</b> forment le centre. Les pièces qui y sont ou qui le visent ont plus de cases à leur disposition. Commence souvent par <b>e4</b> ou <b>d4</b>.</p>`},
  {h:'2. Développe tes pièces',p:`<ul><li>Sors rapidement <b>cavaliers et fous</b> vers le centre (par exemple Nf3, Nc3, Bc4).</li>
   <li>Ne <b>bouge pas la même pièce deux fois</b> sans raison : chaque coup doit en sortir une nouvelle.</li>
   <li>Ne sors pas <b>la dame trop tôt</b> : elle se fera chasser par des pièces moins fortes, qui se développent en gagnant du temps.</li>
   <li>Évite les coups de pion au bord (a, h) qui n’aident ni le centre ni le développement.</li></ul>`},
  {h:'3. Roque tôt',p:`<p>Le roque met ton <b>roi à l’abri</b> derrière ses pions et <b>relie tes tours</b>, qui pourront venir au centre. En général, on roque dans les dix premiers coups.</p>`},
  {h:'Un exemple',p:`<p><b>1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O O-O</b> : les deux camps contrôlent le centre, ont sorti leurs pièces mineures et ont roqué.</p>`}],
 lab:[
  {name:'Partie modèle',type:'san',fen:'start',seq:['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3','d6','O-O','O-O'],
   notes:['Contrôle le centre et libère le fou et la dame.','Même idée pour les Noirs.','Développe un cavalier en attaquant e5.','Développe en défendant e5.','Développe le fou vers f7, point faible.','Même idée : le fou vise f2.','Prépare d4 pour renforcer le centre.','Développe et attaque e4.','Défend e4 solidement.','Défend e5.','Roque : roi à l’abri, tours reliées.','Les Noirs roquent aussi : ouverture réussie des deux côtés.'],
   msg:'Joue les coups affichés : chaque coup illustre un principe.'},
  {name:'Le coach',type:'coach',fen:'start',msg:'Joue les deux camps comme tu veux : le coach commente chaque coup selon les trois principes.'}],
 quiz:[
  {q:'Quelles cases forment le centre ?',o:['a1, h1, a8, h8','d4, e4, d5, e5','c3, f3, c6, f6','e1, e8, d1, d8'],a:1,e:'Le centre, ce sont les quatre cases d4, e4, d5 et e5.'},
  {q:'Pourquoi éviter de sortir la dame trop tôt ?',o:['Elle ne peut pas encore bouger','Elle se fait chasser et on perd du temps','Elle vaut moins en début de partie'],a:1,e:'Les pièces adverses l’attaquent en se développant, et elle doit fuir.'},
  {q:'Que permet le roque ?',o:['Gagner une pièce','Mettre le roi à l’abri et relier les tours','Contrôler le centre'],a:1,e:'Le roi est protégé et les tours peuvent communiquer.'},
  {q:'Après 1.e4 e5, quel coup blanc respecte le mieux les principes ?',o:['2.Qh5','2.h4','2.Nf3','2.Ke2'],a:2,e:'2.Nf3 développe un cavalier vers le centre et attaque e5.'},
  {q:'Dans l’ouverture, bouger la même pièce plusieurs fois…',o:['est recommandé','fait perdre du temps de développement','est interdit'],a:1,e:'Chaque coup devrait si possible développer une nouvelle pièce.'}]}
];
