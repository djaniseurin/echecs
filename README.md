# PawnFish : du pion à la dame

Un site d'entraînement aux échecs en cinq parties, installables sur téléphone et utilisables hors ligne.

- **Base des échecs** (`bases/`) : les règles en huit leçons (échiquier, pièces, coups spéciaux, échec et mat, parties nulles, notation, mats de base, principes d'ouverture), chacune découpée en courtes étapes (une idée, un échiquier, un mini-exercice) puis un quiz. Le lien « Voir toute la leçon d'un coup » affiche la leçon en entier ; l'étape en cours est retenue.
- **Ouvertures** (`ouvertures/`) : 44 ouvertures et 140 variantes, l'idée de chaque coup, mode apprentissage, rejouer avec les Blancs ou les Noirs, révisions espacées et quiz des coups ratés.
- **Parties célèbres** (`parties/`) : des parties historiques commentées coup par coup, avec échiquier interactif, flèches, variantes et leçons à retenir.
- **Réglages** (`reglages/`, icône d'engrenage en haut à droite) : voir ci-dessous.
- **Problème du jour** (`probleme/`) : une position à résoudre chaque jour, la même pour tout le monde, avec le coach de ton choix (écran « Choisis ton coach » à la première visite, bouton « Changer » en haut du problème, ou section « Coach des problèmes » des Réglages ; réglage `coachProbleme`, Morra par défaut) ; série de jours, indices, partage, et les problèmes des 7 derniers jours à rattraper (voir plus bas).
- **Analyse** (`analyse/`) : on joue les deux camps, Stockfish note chaque coup (brillant, meilleur, imprécision, erreur…), jauge d'évaluation, plans, conseils de mat et de nulle, meilleures variantes.

## Réglages, sons et sauvegarde

La page Réglages enregistre les choix dans `localStorage` (clé `echecs-reglages-v1`), lus par `site.js` sur toutes les pages :

- **Notation** internationale (par défaut, `Nf3`) ou française (`Cf3`). Les fichiers de données restent en notation internationale : la conversion se fait seulement à l'affichage (`Echecs.notCoup()` pour un coup, `Echecs.notTexte()` pour un texte). La leçon sur la notation garde toujours les lettres anglaises (attribut `data-brut`).
- **Couleurs de l'échiquier** : vert, marron, bleu ou gris (variables CSS `--lt`/`--dk`, appliquées dès le `<head>`).
- **Sons** (coup, prise, échec, réussite, erreur) générés avec Web Audio, sans fichier audio, et **vibration** courte en cas d'erreur (Android). Les deux se coupent dans les réglages.
- **Explications des mascottes** : niveau *Débutant* (mots simples, conseils, pas de chiffres) ou *Confirmé* (plus court, avec l'évaluation et la suite du moteur), clé `expl` ; **explications automatiques** oui/non (clé `explAuto`) : si non, la bulle montre seulement la catégorie du coup et le bouton « Pourquoi ? ».
- **Objectif du jour** : nombre de révisions par jour (5 par défaut). L'accueil montre la série de jours actifs (`echecs-activite-v1`).
- **Sauvegarde** : « Télécharger ma sauvegarde » crée un fichier JSON avec toutes les clés du site (`echecs-…`, `bases-…`, `ouvertures-…`, `parties-…`) ; « Restaurer une sauvegarde » le recharge (après confirmation, il remplace la progression actuelle) ; « Tout effacer » supprime ces clés après confirmation dans la page.

## Ajouter une partie célèbre

1. Crée `parties/games/<id>.json` (copie `opera.json` comme modèle) :
   - `id` (= nom du fichier), `surnom`, `blancs`, `noirs`, `lieu`, `annee`, `ouverture`, `eco` ;
   - `niveau` : `debutant`, `intermediaire` ou `avance` ;
   - `resultat` : `1-0`, `0-1` ou `1/2-1/2` ; `fin` : `mat`, `abandon`, `nulle` ou `temps` ; `fin_texte` ;
   - `intro` : liste de paragraphes (`**gras**` permis) ;
   - `coups` : un objet par demi-coup, avec `san` (notation anglaise exacte), `c` (commentaire court, **90 caractères au plus** : il doit se lire sans défiler sur téléphone) et, au besoin :
     - `cl` (version longue du commentaire, affichée dans le panneau « Pourquoi ? ») ;
     - `nag` (`!`, `!!`, `?`, `??`, `!?`, `?!`) ;
     - `detail` (explication longue, marque le coup comme « coup clé ») ;
     - `fleches`, par exemple `["r:f3f7", "g:c3d5"]` (r = menace, g = idée, b = ligne ou défense, y = à noter) ;
     - `variantes` : `{"titre", "depart": "avant" | "apres", "coups": [SAN…], "texte"}` (`avant` remplace le coup, `apres` le suit) ;
   - `lecons` : 3 à 5 objets `{"titre", "texte"}`.
2. Ajoute l'`id` dans `parties/games/index.json`, à sa place dans l'ordre.
3. Vérifie avec `node parties/verifier.js` : chaque coup est rejoué avec chess.js, ainsi que la fin (mat), les variantes, les flèches et les coups cités dans les textes.

## Les joueurs des parties célèbres

La page `parties/joueurs.html` affiche les fiches de `parties/joueurs.json` (liste filtrable par époque, fiche avec `?id=<id>`). Les noms des joueurs dans une partie mènent à leur fiche grâce à `par_partie`.

- Photos : mettre le fichier dans `parties/joueurs/photos/<id>.jpg`, puis renseigner `photo` (`"<id>.jpg"`) et le crédit complet (`auteur`, `licence`, `lien`). Sans crédit complet, la photo n'est pas affichée (portrait de remplacement et avertissement dans la console).
- Vérifier : `node tools/verifier-joueurs.js` (ids, `par_partie`, photos et crédits). Avec `--readme`, la liste des crédits photos ci-dessous est mise à jour.

## Installer sur un téléphone

Ouvre le site publié (GitHub Pages) puis :

- **iPhone (Safari)** : Partager → *Sur l'écran d'accueil*.
- **Android (Chrome)** : menu ⋮ → *Installer l'application*.

Le service worker (`sw.js`) met tous les fichiers en cache : après la première visite, tout fonctionne sans connexion. La progression est enregistrée dans le navigateur (localStorage).

## Publier avec GitHub Pages

Settings → Pages → *Deploy from a branch* → branche `main`, dossier `/ (root)`.

## Les mascottes coachs

Chaque section a sa mascotte (`mascottes/<qui>/<expression>.svg`, 5 expressions : `explique`, `reflechit`, `bravo`, `oups`, `astuce`) :
Morra, le pion-poisson accueillant (Accueil et Réglages), Philidor, le professeur patient (Bases), Najdorf, l'énergique (Ouvertures), Alfil, le conteur à la mémoire d'éléphant (Parties célèbres) et Nimzo, l'enquêteur à la loupe (Analyse). Leurs noms et leurs petites phrases sont dans `E.MASCOTTES` et `VOIX` (`site.js`).
`Echecs.coach(element, options)` (dans `site.js`) affiche la mascotte et sa bulle, avec le lien « Pourquoi ? » et des boutons ;
`Echecs.expliqueCoup()` ajoute le ton de chaque mascotte, `Echecs.indice()` donne les indices en 3 niveaux
(l'idée, gratuite ; la pièce en surbrillance ; le coup avec une flèche — ces deux derniers comptent comme une erreur).

- **Moteur d'explications** (`explique.js`, sans bibliothèque) : à partir d'une position et d'un coup, il calcule attaquants, défenseurs et échange statique (SEE) sur `board()` de chess.js, puis détecte les motifs (mat, mat raté, menace de mat, double échec, échec et attaque à la découverte, fourchette, clouage, enfilade, gain, échange, pièce en prise ou piégée, promotion, pion passé, développement, roque, centre, colonne ouverte, avant-poste, roi actif, conseils d'ouverture) et écrit une ou deux phrases au tutoiement. Il explique aussi les coups impossibles (`Explique.illegal`) et les menaces immédiates (`Explique.menaces`). Il écrit toujours en notation internationale : la conversion en notation française se fait à l'affichage.
- **Ouvertures** : bravo et « Pourquoi ce coup » pour un bon coup ; pour un mauvais coup, ce qu'il permet ou ce qu'il rate, sinon l'idée du bon coup sans le dévoiler, avec « Réessayer » et « Montrer le coup ».
- **Parties célèbres** : bouton « Devine le coup » : la lecture s'arrête aux coups clés (avec un détail, ou annotés ! ou !!), Alfil demande ton coup ; les variantes du fichier sont reconnues ; le score est enregistré avec la partie (`parties-vues-v1`). En lecture normale, les coups annotés ? ou ?? reçoivent l'explication du moteur.
- **Analyse** : Nimzo donne la catégorie puis le pourquoi de chaque coup (les chiffres sont dans « Pourquoi ? ») ; sur une faute : « Réessayer », « Meilleur coup » (joué lentement avec flèches et explications) et « Suivant » ; boutons des moments clés ; bilan de fin (précision, meilleur coup, plus grosse erreur, thèmes à travailler) ; en jouant, il ne parle que pour une gaffe, un coup brillant ou une menace.
- **Bases** : indices en 3 niveaux, règle rappelée à chaque mauvaise réponse, score de l'exercice, coups illégaux expliqués.

- **Barre d'onglets sur téléphone** (portrait, ≤ 640 px) : 5 icônes de `icons/nav/` (27 px), grises et à 62 % d'opacité pour les onglets inactifs. L'onglet actif (`.on`, `aria-current="page"`) a son icône en couleur, agrandie avec un petit ressort, sur une pastille de 52×32 px à 24 % de sa couleur (bleu Bases, vert Ouvertures, jaune Parties, orange Analyse, violet Problème). Fond flouté, point rouge du problème du jour sur la pastille, pas d'animation avec « mouvement réduit ». Sur ordinateur, le menu du haut ne change pas.
- **Vues de travail sur téléphone en portrait** : dans une leçon, une variante, une partie ou une analyse, `site.js` pose la classe `travail` sur `<html>`. La barre d'onglets du bas disparaît et la barre du haut devient une seule ligne : ← (retour à la liste), titre, sélecteur ▾ éventuel, ⚙. Chaque page marque ses éléments avec `data-wb="retour"`, `data-wb="titre"` et `data-wb="choix"` (sinon `data-wb-titre` / `data-wb-retour` sur la vue). L'échiquier est bord à bord. Il grandit d'abord jusqu'à toute la largeur, la bulle prend le reste ; les hauteurs utilisent `100svh`, donc rien ne bouge quand la barre d'adresse se replie. Sur l'échiquier, `touch-action: pan-y` et `Echecs.toucherPiece()` : un doigt sur une pièce jouable la fait glisser, ailleurs il fait défiler la page. `data-plus` sur `.ws` ajoute le lien « ⌄ … » vers le bloc du dessous ; le bouton « ↑ Échiquier » ramène en haut.
- **Textes courts sur téléphone** : chaque bulle se lit en entier sans défiler (police de 16 px au moins). Une ligne d'en-tête (« 23… Qg3 !! Coup brillant »), une phrase courte, puis « Pourquoi ? › » ouvre un panneau qui monte du bas (`Echecs.pourquoi()` dans `site.js` ; il se ferme avec ✕, en glissant vers le bas ou avec Échap) : explication complète, variantes jouables, chiffres du moteur. En Bases, le mode pas à pas utilise les textes courts de `COURT` (`bases/lessons.js` : une idée par étape, et une consigne toujours visible avec son compteur) ; « Tout voir » garde les textes complets. `Echecs.insec()` pose les espaces insécables (« 8 × 8 », « 0/2 », devant « ! ? : ; »).

Tests :

```
node tests/explique-test.js   # moteur d'explications (plus de 60 cas « position + coup »)
node parties/verifier.js      # parties : coups, variantes, flèches, coups cités
node tests/longueurs.js       # longueurs : Bases 110/40, commentaires des parties 90, intros des variantes 90
```

## Modifier les ouvertures (lines.js)

Les variantes de la page Ouvertures sont dans `ouvertures/lines.js`. Pour que la page s'ouvre vite, leurs positions (FEN) et leurs coups (case de départ, case d'arrivée) sont précalculés dans `ouvertures/positions.js`.

**Après chaque modification de `lines.js`, relance :**

```
node tools/precalcul.js
```

Si on l'oublie, rien ne casse : la page recalcule elle-même les variantes modifiées, mais elle s'ouvre plus lentement.

## Analyse : partie d'exemple précalculée

À la première visite, la page Analyse affiche une partie d'exemple (attaque Fegatello). Son analyse (profondeur 14, trois lignes) est précalculée dans `analyse/demo-analyse.js` avec le même moteur, pour que la courbe et les verdicts s'affichent tout de suite. Si la partie d'exemple (`DEMO`) ou la profondeur (`DEPTH`) changent dans `analyse/index.html`, relance :

```
node tools/precalcul-analyse.js
```

Les analyses complètes sont aussi gardées sur l'appareil (localStorage, 300 positions au plus) : une partie déjà analysée se réaffiche tout de suite.

## Problème du jour : ajouter des problèmes

La page `probleme/` lit `probleme/problemes.json` (moins de 100 Ko, précaché pour le mode hors ligne). Le problème est choisi d'après la date locale de l'appareil (`probleme/calendrier.js`) : n° 1 le lundi 14 décembre 2026, puis un par jour, sans hasard. Du lundi au samedi, un problème de la liste `lichess` (les niveaux tournent : facile, moyen, difficile) ; le dimanche, « Le problème des champions », de la liste `champions`. Quand une liste est finie, elle recommence au début.

Chaque problème : `id`, `fen` (position **avant** le dernier coup adverse), `dernier` (ce coup adverse, en SAN : la page le joue avec une petite animation et le surligne), `solution` (coups en SAN, joueur puis réponse, finit par un coup du joueur), `alternatives` facultatives (`{"2":["Qxe7#"]}` : autres coups acceptés à cet endroit ; tout coup qui mate est de toute façon accepté), `niveau` (`facile`, `moyen`, `difficile`), `theme`, et pour les problèmes des champions `source` et `explication`.

1. **Problèmes Lichess** (CC0) : télécharger [lichess_db_puzzle.csv.zst](https://database.lichess.org/lichess_db_puzzle.csv.zst) (environ 300 Mo, à ne pas ajouter au dépôt : il est dans `.gitignore`), puis
   ```
   node tools/importer-lichess.js chemin/vers/lichess_db_puzzle.csv.zst
   ```
   Il choisit 365 problèmes (Popularity ≥ 90, NbPlays ≥ 1 000, au plus 6 coups de solution ; facile 800–1300, moyen 1300–1700, difficile 1700–2100 de Rating), aux thèmes variés, sans deux fois de suite la même ouverture, et écrit `tools/problemes-lichess.json`. Les thèmes sont traduits en français (`fork` → Fourchette, `mateIn2` → Mat en 2…). L'identifiant Lichess est gardé (`L-xxxxx`), sans lien vers la partie d'origine (il dévoilerait la solution).
2. **Problèmes des champions** : ils viennent des coups marqués `!` ou `!!` des parties célèbres, de leurs variantes et des pièges de `ouvertures/lines.js`. Pour en ajouter, marque un coup `!`/`!!` ou ajoute une variante ou un piège, puis lance
   ```
   node tools/generer-problemes.js
   ```
   Chaque position est vérifiée par Stockfish (profondeur 18) : le coup doit être le meilleur avec au moins 1,5 pion d'avance sur le 2e, ou un mat (les mats aussi rapides sont acceptés) ; les réponses adverses sont les meilleures défenses (celle de la partie si elle est aussi bonne : même mat, ou 50 centipions d'écart au plus) ; la position doit être gagnante, aussi en profondeur 16 (liste `EXCLUS` pour écarter un problème à la main). L'explication décrit la solution affichée : commentaires de la partie tant que la solution la suit, sinon les phrases de `explique.js` ; si la phrase du premier coup est trop générale (un simple échec, un gain de matériel dans un problème de mat, une enfilade que la solution n'exécute pas), elle est remplacée par le résultat de la suite calculé avec le moteur (« Échec après échec, le roi noir est poussé vers le mat. », « Les Blancs gagnent la dame noire contre un cavalier. »). Niveau : mat en 1 ou prise évidente → facile ; mat en 2 ou suite de 2 coups → moyen ; au-delà, ou premier coup calme → difficile. `tools/verifier-problemes.js` refuse une explication qui cite un autre nombre de coups de mat que le thème, une phrase vide (« C'est la suite de la partie. ») ou un coup absent de la solution. Les doublons et les positions déjà comprises dans une autre solution sont écartés, et la liste des problèmes écartés est affichée avec la raison. Le script écrit `probleme/problemes.json` (listes Lichess et champions). Avec `--cache`, les résultats déjà calculés (`tools/.cache-problemes.json`, non suivi) sont réutilisés.
3. Vérifier : `node tools/verifier-problemes.js` (FEN valides, solutions légales, ids uniques, même problème pour une même date, taille du fichier), puis `node tests/longueurs.js`, et changer `VERSION` dans `sw.js`.

Les résultats sont gardés sur l'appareil (localStorage, clé `echecs-probleme-v1`) : état de chaque jour (du premier coup, résolu, solution vue), erreurs et indices, série en cours et record. La série augmente quand le problème du jour est résolu sans voir la solution, et repart à 0 après un jour manqué ; les problèmes des 7 derniers jours peuvent être rattrapés sans compter pour la série.

## Tester en local

```
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000.

Après une modification, change `VERSION` dans `sw.js` pour que les appareils déjà installés récupèrent la nouvelle version.

## Crédits et licences

- Pièces « merida » : Armando Hernandez Marroquin, licence [GPLv2 ou ultérieure](https://www.gnu.org/licenses/gpl-2.0.txt). Les 12 fichiers SVG viennent sans modification du dépôt de Lichess ([lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece/merida)) et se trouvent dans `pieces/merida/` avec leur fichier `LICENSE`. C'est le seul jeu de pièces du site.
- Problèmes : base de données Lichess (CC0) — [database.lichess.org](https://database.lichess.org/#puzzles), domaine public ; problèmes du lundi au samedi (`probleme/problemes.json`).
- Mascottes : dessins originaux créés pour PawnFish (`mascottes/`).
- Citations :
  - Philidor, *L'Analyse des échecs* (1749), domaine public ;
  - Garry Kasparov, *How Life Imitates Chess* (2007) ;
  - Bobby Fischer, cité par *Rolling Stone* (1972) ;
  - Mikhaïl Tal et Paul Morphy : citations attribuées, source d'origine inconnue.
- Biographies des joueurs (`parties/joueurs.json`) : textes originaux écrits pour PawnFish, avec leurs sources dans chaque fiche.
- Crédits photos (portraits des joueurs, `parties/joueurs/photos/`) — liste générée depuis `parties/joueurs.json` par `node tools/verifier-joueurs.js --readme` :
<!-- photos:debut -->
  - Aucune photo pour l’instant : les fiches affichent un portrait de remplacement.
<!-- photos:fin -->
- Le nom PawnFish est un clin d'œil à [Stockfish](https://stockfishchess.org/), le moteur d'analyse libre utilisé par le site.
- [Stockfish](https://stockfishchess.org/) (GPL v3), version JavaScript `stockfish.js`.
- [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause).
- Polices Montserrat, Nunito Sans et Figtree (SIL Open Font License).
