<img src="logo.png" width="110" alt="Logo Cocorico : un coq gaulois">

# Cocorico

La France, ses départements et (bientôt) ses terroirs, à apprendre sur une vraie carte. Premier menu : **les départements**. À venir : fromages et plats régionaux.

Application web pour apprendre les 101 départements français : leurs numéros, leurs préfectures et les 18 régions.

- **Explorer & Apprendre** : une carte interactive (D3.js) avec les vrais contours, la fiche de chaque département et une liste à trier par numéro ou par région.
- **S'entraîner** : trois modes de quiz (trouver sur la carte, fiches en QCM ou en saisie, tri des régions), par région ou sur toute la France.
- La progression est enregistrée dans le navigateur (localStorage).

## Hors ligne / webview
Ce dossier fonctionne sans connexion. D3.js, topojson-client, les polices et les contours détaillés de la carte sont inclus (`vendor/`, et carte intégrée à `index.html`). Il suffit d'ouvrir `index.html`, y compris depuis les fichiers de l'app (`file://`).

À activer dans la webview :
- **Android (WebView)** : `settings.javaScriptEnabled = true` et `settings.domStorageEnabled = true`. Sans le second, la progression n'est pas sauvegardée.
- **iOS (WKWebView)** : `loadFileURL(url, allowingReadAccessTo: dossier)`, où `dossier` est le dossier `cocorico` entier.

## Lancer en local
Ouvrez `index.html` directement, ou passez par un petit serveur :

    python3 -m http.server 8000

Ouvrez ensuite http://localhost:8000.

## Publier avec GitHub Pages
Dans le dépôt : Settings → Pages → Source « Deploy from a branch » → branche `main`, dossier `/ (root)`.

## Sources
Contours : [france-geojson](https://github.com/gregoiredavid/france-geojson) (Grégoire David), simplifiés et convertis en TopoJSON avec mapshaper.
Bibliothèques : D3.js 7.9.0 et topojson-client 3.1.0. Polices : Sora et Atkinson Hyperlegible (SIL Open Font License), via Fontsource.
