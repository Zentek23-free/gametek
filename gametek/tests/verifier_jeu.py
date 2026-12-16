"""
Vérification rapide de gametek.html avant de pousser sur GitHub.

Usage :
  pip install playwright && python -m playwright install chromium
  python -m http.server 8000        # dans le dossier qui contient gametek.html et assets/
  python verifier_jeu.py http://127.0.0.1:8000/gametek.html

Le script charge la page, attend l'initialisation, puis affiche :
  - les erreurs JavaScript (pageerror) : une seule suffit à casser le jeu, elles doivent être 0
  - l'état des systèmes ajoutés (véhicules, poissons, modèles, animaux)
Code de sortie 1 si une erreur JavaScript est détectée.
"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000/gametek.html'

CHECK = '''() => ({
  vehicules: [...new Set(vehicles.map(v => v.type))].length,
  camion_hayon: vehicles.filter(v => v.type === 'boxtruck').every(v => !!v.lift),
  poissons_prets: rbFishes.filter(f => f.ready).length,
  poissons_total: rbFishes.length,
  modeles_charges: ['fish1','fish2','fish3','Sheep','Zebra','Cow','Pug','Pig','Horse','Llama'].filter(n => RB_M[n]).length,
  animaux_menu: BUILD_TYPES.filter(t => t.anim).length,
  catalogue_objets: BUILD_TYPES.length,
  catalogue_incoherences: RB_CATALOG_CHECK()
})'''

async def main():
    erreurs = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: erreurs.append(str(e)[:200]))
        await page.goto(URL, wait_until='load', timeout=120000)
        await page.wait_for_timeout(20000)
        try:
            etat = await page.evaluate(CHECK)
        except Exception as e:
            etat = None
            erreurs.append('Etat illisible (le jeu ne s\'est pas initialisé) : ' + str(e).splitlines()[0][:200])
        await browser.close()
    if etat is not None:
        print('Etat :', json.dumps(etat, ensure_ascii=False, indent=2))
    if etat is not None and etat.get('catalogue_incoherences'):
        erreurs += ['Catalogue : ' + m for m in etat['catalogue_incoherences']]
    if erreurs:
        print('ERREURS JAVASCRIPT :'); [print(' -', e) for e in erreurs]
        sys.exit(1)
    print('OK : aucune erreur JavaScript.')

asyncio.run(main())
