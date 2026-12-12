# Échecs : ouvertures et analyse

Un site d'entraînement aux échecs en quatre parties, installables sur téléphone et utilisables hors ligne.

- **Base des échecs** (`bases/`) : les règles en huit leçons (échiquier, pièces, coups spéciaux, échec et mat, parties nulles, notation, mats de base, principes d'ouverture), chacune découpée en courtes étapes (une idée, un échiquier, un mini-exercice) puis un quiz. Le lien « Voir toute la leçon d'un coup » affiche la leçon en entier ; l'étape en cours est retenue.
- **Ouvertures** (`ouvertures/`) : 44 ouvertures et 140 variantes, l'idée de chaque coup, mode apprentissage, rejouer avec les Blancs ou les Noirs, révisions espacées et quiz des coups ratés.
- **Parties célèbres** (`parties/`) : des parties historiques commentées coup par coup, avec échiquier interactif, flèches, variantes et leçons à retenir.
- **Réglages** (`reglages/`, icône d'engrenage en haut à droite) : voir ci-dessous.
- **Analyse** (`analyse/`) : on joue les deux camps, Stockfish note chaque coup (brillant, meilleur, imprécision, erreur…), jauge d'évaluation, plans, conseils de mat et de nulle, meilleures variantes.

## Réglages, sons et sauvegarde

La page Réglages enregistre les choix dans `localStorage` (clé `echecs-reglages-v1`), lus par `site.js` sur toutes les pages :

- **Notation** internationale (par défaut, `Nf3`) ou française (`Cf3`). Les fichiers de données restent en notation internationale : la conversion se fait seulement à l'affichage (`Echecs.notCoup()` pour un coup, `Echecs.notTexte()` pour un texte). La leçon sur la notation garde toujours les lettres anglaises (attribut `data-brut`).
- **Couleurs de l'échiquier** : vert, marron, bleu ou gris (variables CSS `--lt`/`--dk`, appliquées dès le `<head>`).
- **Sons** (coup, prise, échec, réussite, erreur) générés avec Web Audio, sans fichier audio, et **vibration** courte en cas d'erreur (Android). Les deux se coupent dans les réglages.
- **Objectif du jour** : nombre de révisions par jour (5 par défaut). L'accueil montre la série de jours actifs (`echecs-activite-v1`).
- **Sauvegarde** : « Télécharger ma sauvegarde » crée un fichier JSON avec toutes les clés du site (`echecs-…`, `bases-…`, `ouvertures-…`, `parties-…`) ; « Restaurer une sauvegarde » le recharge (après confirmation, il remplace la progression actuelle) ; « Tout effacer » supprime ces clés après confirmation dans la page.

## Ajouter une partie célèbre

1. Crée `parties/games/<id>.json` (copie `opera.json` comme modèle) :
   - `id` (= nom du fichier), `surnom`, `blancs`, `noirs`, `lieu`, `annee`, `ouverture`, `eco` ;
   - `niveau` : `debutant`, `intermediaire` ou `avance` ;
   - `resultat` : `1-0`, `0-1` ou `1/2-1/2` ; `fin` : `mat`, `abandon`, `nulle` ou `temps` ; `fin_texte` ;
   - `intro` : liste de paragraphes (`**gras**` permis) ;
   - `coups` : un objet par demi-coup, avec `san` (notation anglaise exacte), `c` (commentaire court) et, au besoin :
     - `nag` (`!`, `!!`, `?`, `??`, `!?`, `?!`) ;
     - `detail` (explication longue, marque le coup comme « coup clé ») ;
     - `fleches`, par exemple `["r:f3f7", "g:c3d5"]` (r = menace, g = idée, b = ligne ou défense, y = à noter) ;
     - `variantes` : `{"titre", "depart": "avant" | "apres", "coups": [SAN…], "texte"}` (`avant` remplace le coup, `apres` le suit) ;
   - `lecons` : 3 à 5 objets `{"titre", "texte"}`.
2. Ajoute l'`id` dans `parties/games/index.json`, à sa place dans l'ordre.
3. Vérifie avec `node parties/verifier.js` : chaque coup est rejoué avec chess.js, ainsi que la fin (mat), les variantes, les flèches et les coups cités dans les textes.

## Installer sur un téléphone

Ouvre le site publié (GitHub Pages) puis :

- **iPhone (Safari)** : Partager → *Sur l'écran d'accueil*.
- **Android (Chrome)** : menu ⋮ → *Installer l'application*.

Le service worker (`sw.js`) met tous les fichiers en cache : après la première visite, tout fonctionne sans connexion. La progression est enregistrée dans le navigateur (localStorage).

## Publier avec GitHub Pages

Settings → Pages → *Deploy from a branch* → branche `main`, dossier `/ (root)`.

## Tester en local

```
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000.

Après une modification, change `VERSION` dans `sw.js` pour que les appareils déjà installés récupèrent la nouvelle version.

## Crédits et licences

- Pièces « merida » : Armando Hernandez Marroquin, licence [GPLv2 ou ultérieure](https://www.gnu.org/licenses/gpl-2.0.txt). Les 12 fichiers SVG viennent sans modification du dépôt de Lichess ([lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece/merida)) et se trouvent dans `pieces/merida/` avec leur fichier `LICENSE`. C'est le seul jeu de pièces du site.
- [Stockfish](https://stockfishchess.org/) (GPL v3), version JavaScript `stockfish.js`.
- [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause).
- Polices Montserrat, Nunito Sans et Figtree (SIL Open Font License).
