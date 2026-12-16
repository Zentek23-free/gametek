#!/usr/bin/env python3
"""
Assemble le projet gametek en UN seul fichier HTML autonome.

Usage :
    python3 build.py                  -> crée gametek.html à côté de ce script
    python3 build.py chemin/sortie.html

Ce script lit index.html, intègre le CSS, les scripts locaux et tous les
modèles (assets/models et assets/chars), puis écrit le fichier unique.
Les bibliothèques CDN (three.js, peerjs, etc.) restent chargées depuis internet.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'gametek.html')


def lire(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def verifier_script(code, rel):
    if '</script' in code.lower():
        raise SystemExit(f'Erreur : {rel} contient "</script" et casserait le fichier unique.')
    return code


html = lire('index.html')

# 1) CSS externe -> <style> inline
html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">',
              lambda m: '<style>\n' + lire(m.group(1)) + '\n</style>', html)

# 2) Scripts locaux -> <script> inline, dans le même ordre
html = re.sub(r'<script src="((?!https?:)[^"]+)"></script>',
              lambda m: '<script>\n' + verifier_script(lire(m.group(1)), m.group(1)) + '\n</script>', html)

# 3) Modèles et personnages -> inline, pour que le fichier soit autonome
assets = sorted(glob.glob(os.path.join(ROOT, 'assets', 'models', '*.js'))) + \
         sorted(glob.glob(os.path.join(ROOT, 'assets', 'chars', '*.js')))
blob = '\n'.join('<script>\n' + verifier_script(open(p, encoding='utf-8').read(), p) + '\n</script>' for p in assets)
if '<!--BUILD:ASSETS-->' not in html:
    raise SystemExit('Erreur : marqueur <!--BUILD:ASSETS--> absent de index.html')
html = html.replace('<!--BUILD:ASSETS-->', blob, 1)

with open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write(html)
print(f'OK : {OUT} ({os.path.getsize(OUT) / 1e6:.1f} Mo, {len(assets)} modèles intégrés)')
