#!/bin/sh
# Nettoyage de l'arborescence après la réorganisation du catalogue.
# À lancer à la RACINE du projet (là où se trouve index.html) : sh nettoyage.sh
# Rien n'est supprimé sans être affiché. Ensuite : git add -A
set -e
[ -f index.html ] && [ -d js/game ] || { echo "Lance ce script à la racine du projet (index.html introuvable)."; exit 1; }

rm_if() { if [ -e "$1" ]; then echo "supprimé : $1"; rm -rf "$1"; fi; }

# 1) Bibliothèques déplacées vers js/props/ et js/npc/ (anciens emplacements)
for f in acanthus-clump charcoal-parrilla dome-tent field-stone-wall folding-camp-chair hammock-on-posts \
         heavy-timber-picnic-table iron-standing-brazier livery-stable pavement-tile site-generator \
         timber-eur-pallet welcome-week-tent-stall wetland-boardwalk hippie-extra shambling-ghoul; do
  rm_if "js/vehicles/$f-lib.js"
done

# 2) Copies parasites de boat-fbx-data.js (la seule utilisée est assets/boat-fbx-data.js)
rm_if js/vehicles/boat-fbx-data.js
rm_if assets/models/boat-fbx-data.js      # sinon build.py l'embarque deux fois

# 3) Doublons obsolètes dans assets/models/
rm_if assets/models/assets               # anciennes versions des modèles pk_* + ATTRIBUTION en double
rm_if assets/models/js                   # copies périmées de js/game et models-index.js

# 4) Dossier gametek/ imbriqué (reliquat d'un dézippage de correctif au mauvais endroit)
if [ -d gametek ] && [ "$(find gametek -type f | wc -l)" -le 3 ]; then rm_if gametek; fi

# 5) FACULTATIF : scène UFO retirée du jeu, le dossier n'est plus référencé.
#    Décommente pour le supprimer (retire aussi la mention « Low Poly UFO Scene » de assets/ATTRIBUTION.txt).
# rm_if assets/rb-ufo

echo "Terminé."
