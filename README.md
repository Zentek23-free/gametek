# Rave Builder (gametek)

Projet découpé en fichiers séparés. Le jeu se lance soit depuis ce dossier
(mode projet), soit depuis un fichier HTML unique généré par `build.py`.

## Structure

```
index.html            page, HUD, ordre de chargement des scripts
css/style.css         tout le style
js/boot/              écran de chargement et comptes locaux
js/models-index.js    liste des modèles chargés à la demande
js/vehicles/          bibliothèque du camion à hayon (BoxTruck)
js/game/              cœur du jeu, découpé en blocs (voir js/game/INDEX.txt)
js/ui/                panneau de construction et interactions
assets/models/        un fichier par modèle 3D (objets, poissons, animaux…)
assets/chars/         un fichier par personnage
assets/rb-farm.js     modèles de la ferme
assets/nature-biomes.glb, rb-camping/, rb-ufo/   modèles chargés par fetch
build.py              assemble tout en un seul fichier HTML
tests/verifier_jeu.py vérification rapide du jeu
```

## Lancer le projet

Les modèles sont chargés depuis `assets/` : il faut un serveur HTTP (pas `file://`).

```
python3 -m http.server 8000
```
Puis ouvre http://127.0.0.1:8000/index.html

## Générer le fichier unique

```
python3 build.py                  # crée gametek.html
python3 build.py dist/jeu.html    # ou un chemin de ton choix
```

Le fichier unique embarque le CSS, les scripts et tous les modèles. Les bibliothèques
three.js et peerjs restent chargées depuis internet (CDN).

## Trouver une fonction

`js/game/INDEX.txt` liste les déclarations de premier niveau de chaque bloc.
Les blocs suivent l'ordre de chargement : ne réordonne pas les fichiers sans vérifier.

## Vérifier avant de publier

```
pip install playwright && python -m playwright install chromium
python3 tests/verifier_jeu.py http://127.0.0.1:8000/index.html
```
Le script sort en erreur si une exception JavaScript apparaît au démarrage.
