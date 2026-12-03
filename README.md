# Site web Le Continent Store (v3, maillots en 3D)

Site vitrine statique (HTML, CSS, JS, sans outil de build). Les commandes passent par WhatsApp : la fiche produit prépare un message avec le maillot, la taille, le flocage et le total. Rien n'est payé en ligne.

## Ce qu'il fait
- **Accueil plein écran centré** : vidéo de fond, titre animé, nom de pays qui change dans ses couleurs. Texte : maillots d'Afrique, du monde et de clubs.
- **Maillots en vraie 3D** (Three.js) : un modèle 3D de maillot « fantôme » (`models/maillot.glb`) sur lequel on projette les vraies photos du maillot, à plat de face et de dos, tirées des vidéos. On le fait tourner au doigt, un toucher le retourne.
- **Showroom 3D** : 8 maillots les plus demandés, flèches et points pour passer de l'un à l'autre.
- **Barre fixe en bas** (Showroom, Flocage, WhatsApp), toujours visible.
- **Choix du pays** : toute la page prend les couleurs du pays choisi et le catalogue se filtre.
- **Catalogue** : vignettes 3D calculées dans le navigateur ; au survol (ordinateur), la vraie vidéo tourne dans la carte. Au clic, la fiche produit s'ouvre en 3D (bouton « Vidéo réelle » pour la vidéo), avec la taille, le flocage et la commande WhatsApp.
- **Flocage en 3D** : nom (12 lettres) et numéro jusqu'à 3 chiffres (ex. 237) imprimés en direct dans le dos du maillot 3D.
- Chiffres animés, boutique, réseaux, FAQ, curseur personnalisé, boutons aimantés, grain.

Bibliothèques (CDN) : Three.js 0.165.0 (3D), GSAP 3.12.5 + ScrollTrigger (animations), Lenis 1.1.13 (défilement fluide, ordinateur seulement). Polices Google : Archivo (largeur variable), Noto Color Emoji (drapeaux sur Windows). Si les CDN ne répondent pas, le site reste lisible sans animations.

## Fichiers
- `index.html`, `style.css`, `app.js` : la page. `app.js` contient aussi les **couleurs officielles par pays** (`COULEURS`) et la liste des maillots du showroom (`TOP`).
- `produits.js` : **la liste des maillots** (seul fichier à modifier pour le catalogue).
- `jersey3d.js` : la 3D (chargement du modèle, projection des photos, flocage, visionneuse, vignettes).
- `models/maillot.glb` : modèle 3D d'après « FC Porto Concept Shirt » de Gabrielelel (Sketchfab), **licence CC BY 4.0** : le crédit en bas de page est obligatoire, ne pas l'enlever (texte dans `models/LICENCE-maillot.txt`).
- `img/3d/<nom>-face.webp` et `<nom>-dos.webp` : photos à plat, détourées, col en haut, projetées sur le modèle.
- `img/detoures/*.webp` : maillots détourés (ancienne v2, secours).
- `img/maillots/*.webp` : photos 4:5 (secours).
- `video/*.mp4` : clips de 7 s sans son + `hero.mp4`. **Non commités** (règle du dépôt) : les recréer avec le script ci-dessous.

## Ajouter un maillot
1. Mettre sa vidéo TikTok dans `exports/insta/` (`scripts/insta_dl.ps1`).
2. `python clients/continent-store/scripts/site_photos.py` (photo de secours) puis `python clients/continent-store/scripts/site_media.py` (détourage + clip). Options : `--detourage-seul`, `--sans-detourage`.
3. Textures 3D : `python clients/continent-store/scripts/site_3d_extraire.py <nom>` prend l'image à plat de face (55-78 % de la vidéo) et de dos (80-99 %), la détoure et la redresse. Vérifier la planche `tmp/3d/plat_1.jpg`. Si c'est raté (maillot blanc, image floue) : choisir les bons moments avec `site_3d_planches.py`, les noter dans `tmp/3d/reglages.json` (`{"nom": {"face": 0.62, "dos": 0.9}}`) et relancer avec `MODELE=birefnet-general` (plus précis, ~5 min par image).
4. Ajouter une ligne dans `produits.js`.
5. Changer le numéro de version `?v=` des fichiers dans `index.html` pour forcer la mise à jour chez les visiteurs.

Le détourage utilise `rembg` (modèle BiRefNet, téléchargé au premier lancement, environ 1 Go).

## Voir le site en local
`python -m http.server 8765 --directory clients/continent-store/site-web` puis ouvrir http://localhost:8765

## Mettre en ligne (à décider)
Le dossier entier (vidéos comprises, ~37 Mo) s'héberge gratuitement sur Netlify ou Cloudflare Pages, avec un nom de domaine (~10 €/an).

## À compléter
- Le vrai logo (le cercle noir et or actuel est une version simplifiée).
- Les maillots de la liste « Aussi en boutique ».
- Frais, délais de livraison et moyens de paiement.

## En ligne (public)
**https://lecontinentstore.github.io/** : hébergé gratuitement sur GitHub Pages, dans l'organisation GitHub « Lecontinentstore » (rattachée au compte de Patrick).
Copie du dossier : `C:\Users\User\Documents\lecontinentstore-site` (dépôt `Lecontinentstore/lecontinentstore.github.io`).
Pour mettre à jour : recopier `site-web/` dans ce dossier (sans `_proto.html` ni `manques.md`), puis `git add -A`, `git commit`, `git push`. Le site se met à jour en ~1 minute. Ne pas toucher à `.github/` ni à `.nojekyll` dans le dépôt en ligne (ils n'existent que là-bas).

## Référencement Google (15/11/2026)
- Le 15/11/2026, le site n'apparaissait dans aucune recherche (même « site:lecontinentstore.github.io ») : pas encore indexé. Rien ne le bloque (pas de « noindex »), le titre, la description et la fiche « magasin » (schema.org) sont bons.
- Ajoutés : `robots.txt` et `sitemap.xml` (à recopier avec le reste à la prochaine mise en ligne). Le sitemap est désormais généré par le script décrit ci-dessous.
- À faire par Patrick : Google Search Console (ajouter le site, vérifier avec la balise meta, envoyer `sitemap.xml`, « Demander l'indexation »), puis fiche Google Business Profile du magasin avec le lien du site.

## Visible sur les IA (ChatGPT, Claude, Perplexity) · 19/11/2026
- Les robots des IA lisent la page **sans faire tourner `app.js`** : le catalogue de l'accueil leur est invisible. D'où `maillots.html` (tout le catalogue en HTML simple), `llms.txt` (fiche du magasin pour les IA) et `robots.txt` qui leur ouvre le site.
- FAQ de l'accueil : questions que les gens posent aux IA (« Où acheter un maillot de foot africain à Paris ? », prix, flocage à Paris, maillots 2026, liste des clubs, lien vers `maillots.html`). Elle est recopiée en données structurées (schema.org `FAQPage`) entre `<!-- FAQ-IA:debut -->` et `<!-- FAQ-IA:fin -->` (ne pas écrire à la main entre ces marqueurs) et à la fin de `llms.txt`.
- **Après chaque changement de `produits.js` ou de la FAQ** : `node clients/continent-store/scripts/catalogue_statique.js` (refait la FAQ structurée et `llms.txt`, puis lance `scripts/build-seo.mjs` qui refait `maillots.html`, les fiches `maillots/*.html` et `sitemap.xml`, et `scripts/check-seo.py` qui vérifie tout), puis mise en ligne comme d'habitude. Sans ça, la vérification automatique de GitHub échoue.
- Le champ `region` de `produits.js` sert à ranger `maillots.html` (le site lui-même ne s'en sert pas).
- Reste à faire par Patrick : Bing Webmaster Tools (import depuis la Search Console), fiche Google Business Profile, Apple Business Connect, avis clients.

## Catalogue statique et indexation Google

Le domaine canonique est [lecontinentstore.github.io](https://lecontinentstore.github.io/).
Les identifiants `img` de `produits.js` servent aussi d’URL pérennes
(`/maillots/<identifiant>.html`). Conserver ces identifiants quand une photo ou un prix change.
Ajouter le produit et sa photo au catalogue habituel. Le générateur utilise les
tarifs du catalogue, promotions comprises. Le stock se confirme auprès de la boutique.

```sh
node scripts/build-seo.mjs
python3 scripts/check-seo.py
python3 -m http.server 8766 --bind 127.0.0.1
```

Dans un autre terminal, exécuter `python3 scripts/check-seo.py --base http://127.0.0.1:8766`
pour vérifier les réponses HTTP. Pour ajouter une page publique, créer le fichier HTML
à la racine, lui donner une URL canonique sur ce domaine et la relier depuis le site.
Le prochain build l’ajoutera au sitemap. Les fichiers de vérification Google restent
publiés et hors sitemap.

La branche `main` publie actuellement les fichiers suivis à la racine. Dans ce mode,
inclure les fichiers générés (`maillots.html`, `maillots/`, `sitemap.xml`) dans le
commit. La CI vérifie leur reproductibilité. Pour publier automatiquement leur
génération à chaque push, un administrateur peut choisir **Settings → Pages →
Source → GitHub Actions**. Le workflow `pages-seo.yml` génère, vérifie et déploie
alors le site statique. Aucun serveur Node.js n’est nécessaire en production.

Après publication, vérifier avec
`python3 scripts/check-seo.py --base https://lecontinentstore.github.io`.
Dans la propriété de préfixe d’URL correspondante de Google Search Console,
soumettre `sitemap.xml`, puis inspecter la racine, `maillots.html` et les fiches
prioritaires. Le rapport Page indexation reste la référence pour l’état d’indexation.
