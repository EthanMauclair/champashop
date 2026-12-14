# Changelog

Toutes les évolutions notables de ChampaShop sont listées ici.
Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

## [1.0.1] - 2026-12-14

### Corrigé
- Les textes de livraison offerte (bandeau de l'accueil, pied de page, balises meta) annoncent tous la règle réelle du moteur de promotions : dès 80 € d'achat, **hors mobilier** (#54). Les textes viennent d'une source unique (`FREE_SHIPPING_SHORT`, `FREE_SHIPPING_DETAIL` dans `app/utils/promotions.ts`) et un test vérifie leur cohérence avec le moteur.

## [1.0.0] - 2026-12-10

Fonctionnalités de la semaine 3 : avis produits, tunnel de commande accessible, tests de bout en bout.

### Ajouté
- **F8 — Avis produits** : note moyenne, tri (plus récents, plus anciens, meilleure et moins bonne note) et filtre multiple reflétés dans l'URL (`?avis_tri=…&avis_notes=4,5`) sans appel réseau ni saut de page, histogramme de répartition en SVG « fait main » dont chaque barre est un bouton, pourcentages totalisant toujours 100 % (méthode du plus fort reste), jeu de test de 62 avis (#38).
- **F9a — Fusion du panier** à la connexion : `mergeCarts` (plus grande quantité plafonnée au stock), lecture de `GET /carts/user/{id}`, catégorie et stock rechargés pour garder le moteur de promotions juste, message annoncé aux lecteurs d'écran (#39).
- **F9b — Tunnel de commande en 5 étapes** : panier, connexion, coordonnées (pré-remplies, validation Zod en français), livraison et paiement fictif sans saisie de numéro, confirmation par `POST /carts/add` ; focus sur le titre de chaque étape, titre de page mis à jour, indicateur d'étapes `aria-current="step"`, récapitulatif d'erreurs focalisé, erreurs asynchrones annoncées (#40).
- **Tests de bout en bout Playwright** sur le build de production (parcours invité → connexion → fusion → commande au clavier, identifiants invalides, avis) avec une fausse API DummyJSON déterministe ; job CI dédié ; seuil de couverture de 90 % aussi sur les fonctions de `promotions.ts` (#41).
- **Accessibilité** : rapports Lighthouse mobile (`docs/lighthouse/`, script `npm run lighthouse`) et compte rendu `docs/accessibilite.md` (#42).
- **Thème sombre** : choix Automatique / Clair / Sombre mémorisé par cookie (sans flash au chargement), contrastes vérifiés par Lighthouse sur les deux thèmes (#49).
- URL de l'API configurable (`NUXT_PUBLIC_API_BASE`) (#37).

### Modifié
- Le tunnel de commande fictif de la v0.2.0 (3 étapes, saisie de carte bancaire et PayPal) est remplacé par le tunnel en 5 étapes : le sujet interdit toute saisie de numéro de carte.
- Le nom accessible du logo et du lien Panier est porté par le contenu (plus d'`aria-label` qui ne reprend pas le texte visible).

### Sécurité et vie privée
- L'adresse e-mail des auteurs d'avis est retirée dès la réponse de l'API : elle n'apparaît plus dans le HTML (payload Nuxt compris).

## [0.2.0] - 2026-10-12

Fonctionnalités de la semaine 2 : comparateur, produits vus récemment et tunnel de commande.

### Ajouté
- **F6 — Comparateur, sélection** : bouton bascule « Comparer » (`aria-pressed`) sur les cartes et la fiche produit, 3 produits maximum avec message annoncé au 4ᵉ, barre « Comparer (n/3) » persistante, sélection dans le cookie `compare` lue côté serveur (#26, #30).
- **F6 — Page `/comparer?ids=`** : URL source de vérité rendue côté serveur, normalisation des URL invalides sans erreur 500, chargement des produits en parallèle, proposition « Remplacer ma sélection par celle-ci », bouton « Copier le lien » avec repli, tableau comparatif accessible (meilleures valeurs signalées par un libellé, option « Afficher uniquement les différences », colonne figée sur mobile) (#27, #31).
- **F7 — Produits vus récemment** : historique de 10 produits sans doublon dans le cookie `recently_viewed`, présent dès le HTML serveur, tolérant aux cookies corrompus, affiché sur l'accueil et la fiche produit avec « Effacer l'historique » (#25, #29).
- **Tunnel de commande fictif** `/commande` : coordonnées, paiement simulé (carte ou PayPal), vérification et confirmation ; validation en fonctions pures testées (#32, #34).
- Fonctions pures testées : `parseCompareIds`, `toggleCompare`, `pushRecentlyViewed`, `parseRecentlyViewedCookie`, et la logique du tableau comparatif et de la commande.

### Corrigé
- En-tête sans débordement horizontal sur mobile (≤ 400 px) (#28, #33).
- Barre de comparaison compacte sur mobile (#30).
- Impossible de passer commande depuis le panier (#32, #34).

### Modifié
- README : versions exactes de la stack (#24), sections F6, F7 et tunnel de commande, répartition des rôles de la semaine 2.

## [0.1.0] - 2026-10-02

Première version : socle du projet et fonctionnalités de la semaine 1.

### Ajouté
- **Socle** : projet Nuxt + TypeScript strict, Pinia, ESLint, Vitest, CI GitHub Actions (lint, typecheck, tests, build) sur chaque PR, template de PR, déploiement Vercel depuis `main` (#6).
- **F1 — Catalogue `/produits`** : 12 produits par page, recherche plein texte (debounce 300 ms), filtres catégorie et prix, tri, URL source de vérité rendue côté serveur, états chargement / vide / erreur (#6, #11).
- **F2 — Fiche produit `/produits/[id]`** : galerie, stock (« Plus que X en stock », « Rupture de stock »), avis, SEO avec Open Graph, vraie 404 (#7, #12).
- **F3 — Panier** : store Pinia persisté par cookie compact lu côté serveur, contrôle du stock, page `/panier` avec code promo et détail des remises (#8).
- **F4 — Moteur de promotions** `utils/promotions.ts` : remise beauté, code TROYES10, plafond 25 %, livraison ; 8 scénarios d'acceptation testés, seuil de couverture 90 % (#9).
- **F5 — Authentification DummyJSON** : `/connexion`, jetons en cookies, utilisateur chargé côté serveur, middleware `auth` sur `/compte`, rafraîchissement du jeton en single-flight, déconnexion (#15).
- **Design et accessibilité** : refonte « moderne minimal » en CSS pur, page d'accueil, en-tête et pied de page, `lang="fr"`, focus visible, `sitemap.xml` et `robots.txt` (#14).
- Fichiers de suivi IA `docs/ai-usage/` (#10).

### Modifié
- Logique du catalogue, du stock, du panier et de l'authentification déplacée en fonctions pures dans `utils/`, avec tests unitaires (#11, #12).
- Release : règle ESLint `no-explicit-any` explicite, configuration Prettier et scripts `format`, version 0.1.0, README complété.

### Corrigé
- CI : étape `nuxt prepare` avant ESLint, Node 22, transmission de `--run` à Vitest (#7, #11).
- Typage du retour de `$fetch` dans `authFetch` (#15).

### Remarques
- La PR #13 a été mergée par erreur dans `main` au lieu de `develop` ; elle a été refaite vers `develop` (#14). Cette release réaligne `main` sur `develop`.

[1.0.1]: https://github.com/EthanMauclair/champashop/releases/tag/v1.0.1
[1.0.0]: https://github.com/EthanMauclair/champashop/releases/tag/v1.0.0
[0.2.0]: https://github.com/EthanMauclair/champashop/releases/tag/v0.2.0
[0.1.0]: https://github.com/EthanMauclair/champashop/releases/tag/v0.1.0
