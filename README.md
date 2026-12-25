<img src="logo.png" width="110" alt="Logo Cocorico : un coq gaulois">

# Cocorico

La France, ses départements et (bientôt) ses terroirs, à apprendre sur une vraie carte. Menus : **les vins**, **les départements**, **les vaches** et **les fromages**. À venir : plats régionaux.

Application web pour apprendre les 101 départements français : leurs numéros, leurs préfectures et les 18 régions.

- **Explorer & Apprendre** : une carte interactive (D3.js) avec les vrais contours, la fiche de chaque département et une liste à trier par numéro ou par région.
- **Jouer** : trois modes de quiz (trouver sur la carte, fiches en QCM ou en saisie, tri des régions), par région ou sur toute la France.
- La progression est enregistrée dans le navigateur (localStorage), et dans le compte des joueurs connectés (fusionnée entre appareils).

## Jeux thématiques
`vins.html` utilise un moteur commun (`jeu.js`, `jeu.css`) et un fichier de données (`data/vins.js`), plus les contours (`data/vins-carte.js` : délimitation parcellaire des AOC de l'INAO du 30/11/2026, lissée ; Champagne et Cassis d'après OpenStreetMap, ODbL). Pour ajouter un jeu : copier ces deux fichiers (par exemple `plats.html`, `data/plats.js`) et changer le contenu. Les parties comptent au classement (`classement.js`), mais la progression (fiches maîtrisées) reste dans le navigateur. Ces pages chargent la carte avec `fetch` : elles ont besoin d'un serveur et ne marchent pas en `file://`.

`vaches.html` et `fromages.html` ajoutent deux options au moteur : `JEU.photos` (vignettes, fiches avec photo et quiz « Qui est cette vache ? », crédits dans `data/vaches-photos.js` et `data/fromages-photos.js`) et des zones dessinées en réunissant des départements (`deps`). `JEU.parRegion` (vins) permet de jouer sur une seule région. Après un changement de `jeu.js`, `jeu.css` ou d'un fichier `data/<jeu>.js`, augmenter le `?v=` dans les pages.

## Hors ligne / webview
Ce dossier fonctionne sans connexion. D3.js, topojson-client, les polices et les contours détaillés de la carte sont inclus (`vendor/`, et carte intégrée à `index.html`). Il suffit d'ouvrir `index.html`, y compris depuis les fichiers de l'app (`file://`).

À activer dans la webview :
- **Android (WebView)** : `settings.javaScriptEnabled = true` et `settings.domStorageEnabled = true`. Sans le second, la progression n'est pas sauvegardée.
- **iOS (WKWebView)** : `loadFileURL(url, allowingReadAccessTo: dossier)`, où `dossier` est le dossier `cocorico` entier.

## Lancer en local
Ouvrez `index.html` directement, ou passez par un petit serveur :

    python3 -m http.server 8000

Ouvrez ensuite http://localhost:8000.

## Comptes et classement (Supabase)
Facultatif : tant que `SB` est vide en haut de `classement.js`, le site marche sans compte ni classement.

1. Coller `supabase/schema.sql` dans Supabase → SQL Editor → Run.
2. Mettre l'URL du projet et la clé **publique** (publishable / anon) dans `SB`. Jamais la clé secret / service_role.
3. Authentication → URL Configuration : ajouter l'adresse du site (et les adresses de test) aux Redirect URLs.
4. Authentication → Providers : activer Email et Google. Le bouton Google n'apparaît que s'il est activé.
5. Coller `supabase/comptes-inactifs.sql` dans le SQL Editor → Run : les comptes sans activité depuis deux ans sont supprimés chaque nuit, comme l'annonce `confidentialite.html`.

Les points sont calculés par la base : 100 par bonne réponse sur toute la France, 50 sur une région, plus jusqu'à la moitié en rapidité ; le tout divisé par deux si un seul type de question est choisi au lieu de « Mixte ». Les vins, les vaches et les fromages rapportent autant que toute la France (10 ou 20 questions). Par jour, seule la meilleure partie compte pour chaque zone et chaque jeu ; le tout s'additionne. Le classement affiche aussi le meilleur jeu de chacun : celui où son taux de bonnes réponses est le plus haut, dès 10 questions.

Après un changement de `supabase/schema.sql`, le relancer dans Supabase **avant** de publier le site. Après un changement de `classement.js` ou `classement.css`, augmenter leur `?v=` dans les quatre pages.

## Publier avec GitHub Pages
Dans le dépôt : Settings → Pages → Source « Deploy from a branch » → branche `main`, dossier `/ (root)`.

## Sources
Contours : [france-geojson](https://github.com/gregoiredavid/france-geojson) (Grégoire David), simplifiés et convertis en TopoJSON avec mapshaper.
Bibliothèques : D3.js 7.9.0 et topojson-client 3.1.0. Polices : Sora et Atkinson Hyperlegible (SIL Open Font License), via Fontsource.
