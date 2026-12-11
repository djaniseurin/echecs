# Échecs : ouvertures et analyse

Un site d'entraînement aux échecs en trois parties, installables sur téléphone et utilisables hors ligne.

- **Base des échecs** (`bases/`) : les règles en huit leçons (échiquier, pièces, coups spéciaux, échec et mat, parties nulles, notation, mats de base, principes d'ouverture), chacune avec un échiquier interactif et un mini-quiz.
- **Ouvertures** (`ouvertures/`) : 44 ouvertures et 140 variantes, l'idée de chaque coup, mode apprentissage, rejouer avec les Blancs ou les Noirs, révisions espacées et quiz des coups ratés.
- **Analyse** (`analyse/`) : on joue les deux camps, Stockfish note chaque coup (brillant, meilleur, imprécision, erreur…), jauge d'évaluation, plans, conseils de mat et de nulle, meilleures variantes.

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

## Crédits

- [Stockfish](https://stockfishchess.org/) (GPL v3), version JavaScript `stockfish.js`.
- [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause).
- Polices Montserrat, Nunito Sans, Figtree et Noto Sans Symbols 2 (SIL Open Font License).
