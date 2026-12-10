# ChampaShop - Vitrine en ligne

Boutique fictive développée en équipe avec **Nuxt 4.5**, Vue 3.5, TypeScript 6 (strict), Pinia 4, Zod, Vitest 5 et Playwright.

**Version actuelle : v1.0.0** (fin de semaine 3, voir [CHANGELOG.md](CHANGELOG.md)) · Site : https://champashop.vercel.app/

Liens : [rapports Lighthouse](docs/lighthouse/rapport-accessibilite.html) · [compte rendu d'accessibilité](docs/accessibilite.md) · [suivi d'usage de l'IA](docs/ai-usage/)

## Stack technique

Versions installées (verrouillées par `package-lock.json`) :

| Outil | Version | Rôle |
| :--- | :--- | :--- |
| Node.js | 22 (CI) | Environnement d'exécution |
| **Nuxt** | **4.5.2** | Framework (SSR, routage, `useFetch`, `useCookie`) |
| Vue | 3.5.43 | Composants `<script setup>` |
| Vue Router | 5.3.1 | Routage (via Nuxt) |
| Pinia / @pinia/nuxt | 4.0.3 / 1.0.2 | Stores (panier, authentification, comparateur, vus récemment, commande) |
| TypeScript / vue-tsc | 6.0.3 / 3.3.11 | Typage strict, `nuxi typecheck` |
| Vitest / @vitest/coverage-v8 | 5.0.1 | Tests unitaires et couverture |
| @nuxt/test-utils | 4.3.2 | Environnement de test Nuxt |
| ESLint / @nuxt/eslint | 10.11.0 / 1.17.0 | Lint (`no-explicit-any` en erreur) |
| Prettier | 3.9.9 | Formatage |
| Zod | 4.x | Validation typée des formulaires (tunnel de commande) |
| Playwright (`@playwright/test`) | 1.x | Tests de bout en bout sur le build de production |
| Lighthouse / puppeteer-core | 13.x | Rapports d'accessibilité (`npm run lighthouse`) |

## Répartition des rôles

* **Ethan** : initialisation du projet (dépôt, CI, déploiement Vercel, template de PR), F1 - Catalogue, F2 - Fiche produit
* **Roman** : F3 - Panier, F4 - Moteur de promotions, F5 - Authentification, mise en conformité F1/F2, refonte design et page d'accueil

Semaine 3 : les issues #37 à #42 (milestone « Semaine 3 ») portent l'assignation de chacun : F8 avis (#38), fusion du panier (#39), tunnel de commande (#40), tests Playwright et CI (#41), documentation d'accessibilité et release (#42).

Semaine 2 :

* **Ethan** : F6 - Comparateur (sélection et barre #26, page `/comparer` #27)
* **Roman** : F7 - Produits vus récemment (#25), en-tête mobile (#28), tunnel de commande fictif (#32)

> **Note sur la version de Nuxt** : le sujet impose Nuxt 3. Le projet a été initialisé avec `npx nuxi@latest init`, qui installe aujourd'hui **Nuxt 4** (version **4.5.2** ici ; code dans le dossier `app/`, API `useFetch`, `useCookie`, `definePageMeta`… identiques à Nuxt 3). Cet écart est connu de l'équipe.

## Choix Techniques & Justifications

### F1 (Catalogue) - Stratégie de filtrage, recherche et pagination
L'API DummyJSON ne propose ni filtre par prix, ni combinaison recherche + catégorie. Le catalogue charge donc en **une seule requête** tous les produits de la catégorie sélectionnée (`limit=0`), en ne demandant que les champs utiles à l'affichage et à la recherche (`select=title,description,category,price,…`), ce qui réduit fortement le poids de la réponse (les avis, dimensions, QR codes… ne sont pas transférés).
La recherche plein texte, le filtre de prix, le tri et la pagination (12 par page) sont ensuite faits en mémoire par des **fonctions pures** (`app/utils/catalog.ts`, testées dans `tests/unit/catalog.spec.ts`).

* **Appels réseau** : 1 requête par catégorie (plus 1 pour la liste des catégories). Taper une recherche, changer le prix, le tri ou la page ne déclenche **aucune** requête.
* **Performance** : environ 200 produits au maximum, filtrés en quelques millisecondes. Le coût est une réponse initiale plus lourde qu'une page de 12 produits, compensé par le `select`.
* **Pagination** : calculée après filtrage, donc jamais de « fausse » page vide ; une page hors limites est ramenée à la dernière page.
* **Recherche** : debounce de 300 ms (composable `useDebouncedCallback`). Comme la recherche ne fait pas de requête, aucune ancienne réponse ne peut écraser une plus récente. Seul le changement de catégorie fait une requête, et `useFetch` annule la requête précédente si une nouvelle part.
* **URL source de vérité** : `q`, `category`, `sortBy`, `order`, `minPrice`, `maxPrice` et `page` sont dans l'URL ; la page est rendue côté serveur, et la pagination utilise de vrais liens (fonctionne sans JavaScript).

### F2 (Fiche produit)
`/produits/[id]` affiche une galerie (`ProductGallery`, miniatures utilisables au clavier), la description, la marque, la note, le stock, la garantie, la livraison et les avis. Le message de stock (« Plus que X en stock » sous 5, « Rupture de stock » à 0) vient de la fonction pure `getStockStatus` (`app/utils/stock.ts`, testée). Le bouton d'ajout est le composant partagé `AddToCartButton`, désactivé à 0.
SEO : `useSeoMeta` (titre, description, Open Graph avec image). Un identifiant inexistant ou non numérique renvoie une **vraie 404** via `createError` ; une panne de l'API renvoie une 503, pas une fausse 404. La page `app/error.vue` affiche ces erreurs.

### F4 (Moteur de promotions)
`app/utils/promotions.ts` expose `computeCart(lines, promoCode?)`, une **fonction pure** (sans Vue ni Pinia) appelée par le store du panier. Tous les montants sont en **centimes entiers** ; l'arrondi commercial (demi vers le haut) est fait en arithmétique entière (`app/utils/money.ts`) pour éviter les erreurs de flottants.
Chaque règle (remise beauté, code TROYES10, plafond de 25 %, livraison) est une petite fonction exportée et testée séparément ; `computeCart` ne fait que les enchaîner dans l'ordre du sujet.
Les 8 scénarios d'acceptation sont dans `tests/unit/promotions.spec.ts`. Un seuil de couverture de 90 % (lignes et branches) sur ce fichier est imposé dans `vitest.config.ts` : la CI échoue en dessous.
> DummyJSON ne gère pas les promotions : ce calcul est fait côté front pour l'exercice. En production il devrait être refait côté serveur.

### F3 (Panier) - Persistance par cookie
Le panier est un store Pinia (`app/stores/cart.ts`) persisté avec `useCookie` : le cookie est lu côté serveur, donc le panier (et le compteur du header) est présent dès le rendu SSR.
**Stratégie pour la limite de 4 Ko :** le cookie `champashop_cart` ne contient que le strict nécessaire, l'identifiant et la quantité de chaque produit, dans un format compact `id-quantité` séparé par `_` (ex. `12-3_45-1`, environ 8 octets par ligne). Le panier est limité à 50 produits différents, soit moins de 500 octets. Le code promo est dans un second cookie, `champashop_promo`.
Le titre, le prix, la catégorie, le stock et l'image ne sont **pas** stockés : sur `/panier`, ils sont rechargés côté serveur depuis DummyJSON (`/products/{id}?select=...`, uniquement pour les produits inconnus du store). Avantages : cookie minuscule, prix et stock toujours à jour (un prix modifié dans le cookie n'a aucun effet), et le stock est revérifié à chaque chargement (la quantité est ramenée au stock, avec un message, s'il a baissé).
La logique (ajout, quantité, stock, lecture/écriture du cookie) est faite par des fonctions pures dans `app/utils/cart.ts`, testées dans `tests/unit/cart.spec.ts`. Le store ne fait que les appeler et persister le résultat.
Le composant `AddToCartButton` est réutilisable : il est branché sur les cartes du catalogue et peut être inséré dans la fiche produit (F2) avec `<AddToCartButton :product="product" />`. Il gère déjà l'état « Rupture de stock » (bouton désactivé).

### F5 (Authentification DummyJSON)
* **Endpoints** (vérifiés sur dummyjson.com/docs/auth) : `POST /auth/login` (`username`, `password`, `expiresInMins`), `GET /auth/me` (`Authorization: Bearer`), `POST /auth/refresh` (`refreshToken`, `expiresInMins`).
* **Jetons en cookies** (`champashop_access`, `champashop_refresh`) via `useCookie` : ils sont lisibles côté serveur, donc le plugin `app/plugins/auth.server.ts` charge l'utilisateur (`GET /auth/me`) pendant le rendu SSR et l'état Pinia arrive déjà rempli dans le navigateur : pas de « flash » de l'état déconnecté.
* **Middleware `auth`** (`app/middleware/auth.ts`) sur `/compte` : redirection vers `/connexion?redirect=/compte`, puis retour à la page demandée après connexion. Le paramètre `redirect` est validé (`sanitizeRedirect`) pour éviter une redirection vers un site externe.
* **Rafraîchissement single-flight** : toutes les requêtes authentifiées passent par `authFetch` (store `app/stores/auth.ts`). En cas de 401, le jeton est rafraîchi par `createSingleFlight` : si plusieurs requêtes reçoivent une 401 en même temps, un seul `POST /auth/refresh` part, puis toutes les requêtes sont rejouées (`createAuthRequest`, `app/utils/auth.ts`, testé dans `tests/unit/auth.spec.ts`). Le store étant créé par requête côté serveur, le single-flight n'est jamais partagé entre deux visiteurs.
* **Tester avec `expiresInMins: 1`** : sur `/connexion`, cocher « Session de test (1 minute) », attendre une minute, puis sur `/compte` cliquer « Lancer 3 requêtes simultanées » : le panneau affiche le nombre d'appels à `/auth/refresh` (1 attendu).
* **Déconnexion** : suppression des cookies et de l'état, retour à l'accueil.
* **Limite assumée** : les cookies ne sont pas `httpOnly`, car le navigateur doit lire le jeton pour l'en-tête `Authorization`. En production, on passerait par un proxy serveur (BFF) avec des cookies `httpOnly`, inaccessibles à un script injecté (XSS).

### F6 (Comparateur de produits) - Sélection et cookie `compare`
La logique est dans des fonctions pures (`app/utils/compare.ts`, testées dans `tests/unit/compare.spec.ts`) : `parseCompareIds(raw, max = 3)` et `toggleCompare(ids, id, max = 3)`. Le store Pinia `compare` gère l'état et le cookie.

* **Bouton « Comparer »** (`CompareButton`) sur chaque carte du catalogue et sur la fiche produit : bouton bascule avec `aria-pressed` (son libellé ne change pas, c'est l'état « activé » qui est annoncé).
* **3 produits maximum** : au 4ᵉ, `toggleCompare` renvoie `rejected: true`, rien n'est ajouté et « Comparateur plein : retirez un produit pour en ajouter un autre » est annoncé (`role="status"`, `aria-live="polite"`). Le message disparaît dès qu'une place se libère.
* **Barre « Comparer (n/3) »** (`CompareBar`, dans le layout) : miniatures, bouton de retrait par produit (le focus revient sur le titre de la barre) et lien vers `/comparer?ids=…`. Elle est en `position: sticky` en bas de l'écran : visible pendant toute la navigation, mais en fin de page elle prend sa propre place et ne masque jamais le pied de page.
* **Cookie `compare`** : identifiants uniquement, dans l'ordre de sélection, séparés par des virgules et encodés (`3%2C17%2C42`, la virgule n'étant pas autorisée dans une valeur de cookie), 30 jours, `sameSite: lax`. Il est lu par `useCookie` côté serveur : la barre et l'état des boutons sont dans le HTML initial. Un cookie modifié à la main (`abc`, doublons, plus de 3 identifiants) est nettoyé par `parseCompareIds` puis réécrit propre ; il ne fait jamais planter la page.
* **Miniatures** : le produit cliqué est mémorisé directement. Après un rechargement, les produits inconnus sont chargés côté serveur en parallèle (3 requêtes au plus, `select=title,thumbnail`) ; un produit supprimé (404) est retiré de la sélection.

### F6 (Comparateur de produits) - Page `/comparer?ids=3,17,42`
* **URL source de vérité** : la page ne lit que le paramètre `ids` (jamais le cookie) ; un lien partagé affiche donc les mêmes produits chez n'importe qui, rendus côté serveur (testable JavaScript désactivé, en fenêtre privée). `definePageMeta({ key: route => route.fullPath })` recrée la page à chaque changement d'URL.
* **URL invalide** : identifiants non numériques, dupliqués ou au-delà de 3 sont ignorés par `parseCompareIds`, les inexistants (404) sont retirés après chargement, puis l'URL est normalisée avec `navigateTo(…, { replace: true })` (redirection 302 côté serveur, sans entrée d'historique côté client). Exemples : `?ids=5,5,5` → `?ids=5`, `?ids=1,,2` → `?ids=1,2`, `?ids=abc` → `/comparer`. Aucune erreur 500 (`isCanonicalCompareQuery`, testée).
* **Chargement en parallèle** : une requête par produit (`select` limité aux 13 champs du tableau), avec `Promise.allSettled`. `splitCompareResults` (testée) sépare les produits chargés, les inexistants (404, retirés de l'URL) et les échecs (réseau : gardés dans l'URL, message et bouton « Réessayer ») : l'échec d'un produit n'empêche pas l'affichage des autres.
* **Cookie ≠ URL** (lien reçu d'un tiers) : la page affiche l'URL et propose « Remplacer ma sélection par celle-ci » ; la sélection du visiteur n'est jamais modifiée sans ce clic. Les sélections sont comparées sans tenir compte de l'ordre (`isSameSelection`).
* **Copier le lien** (`CopyLinkButton`) : `navigator.clipboard.writeText`, confirmation annoncée (`role="status"`). Repli si l'API est absente ou refusée (contexte non sécurisé, permission) : le lien s'affiche dans un champ en lecture seule, sélectionné, à copier avec Ctrl+C.
* **Tableau** (`CompareTable`) : vrai `<table>` avec `<caption>`, produits en `<th scope="col">` (image et titre), caractéristiques en `<th scope="row">` : prix, remise, note, disponibilité (`availabilityStatus` traduit), stock, marque, catégorie, poids, dimensions (l × h × p), garantie, livraison. DummyJSON ne donne pas d'unités : poids affiché en kg et dimensions en cm. Les lignes sont construites par `buildCompareRows` (testée).
* **Meilleure valeur** : prix le plus bas, remise la plus haute, note la plus haute (comparée telle qu'affichée, à 1 décimale), stock le plus élevé, avec un libellé texte (« Meilleur prix », « Meilleure remise », « Meilleure note », « Plus grand stock ») en plus de la couleur. Ex aequo : tous sont mis en évidence ; valeurs toutes égales : aucun.
* **« Afficher uniquement les différences »** : masque les lignes dont la valeur est identique pour tous les produits (`filterCompareRows`) ; la légende du tableau l'indique.
* **Mobile (≤ 640 px)** : le tableau défile horizontalement dans sa propre zone (`overflow-x: auto`, focusable au clavier et nommée par la légende), la première colonne est figée (`position: sticky; left: 0`) et la page elle-même ne déborde pas.
* **État vide** : « Aucun produit à comparer » avec un lien vers le catalogue (et vers sa propre sélection si elle existe).

### F7 (Produits vus récemment) - Cookie et chargement des produits
Chaque visite d'une fiche produit **existante** place son identifiant en tête de l'historique (sans doublon, 10 au maximum). La logique est dans des fonctions pures (`app/utils/recentlyViewed.ts`, testées dans `tests/unit/recentlyViewed.spec.ts`) ; le store Pinia `recentlyViewed` gère l'état et le cookie.

* **Cookie `recently_viewed`** : identifiants uniquement, tableau JSON encodé (`%5B17%2C3%5D` pour `[17,3]`), 30 jours, `sameSite: lax`. Il est lu par `useCookie` côté serveur : la liste est dans le HTML initial, et l'état Pinia est transmis au client (pas de flash, pas d'erreur d'hydratation).
* **Cookie corrompu** (JSON invalide, valeurs non numériques, doublons, plus de 10 identifiants) : `parseRecentlyViewedCookie` ne lève jamais d'erreur, ne garde que les entiers positifs, et le cookie est réécrit propre (ou supprimé s'il ne reste rien).
* **404** : le suivi est appelé après les vérifications de la fiche, donc un produit inexistant n'est jamais ajouté. Un produit de l'historique supprimé depuis (404 au rechargement) en est retiré.
* **Stratégie de chargement** : DummyJSON ne sait pas renvoyer plusieurs produits par identifiants. On fait **une requête par produit manquant, en parallèle** (`Promise.allSettled`), avec `select=title,price,thumbnail,category` (≈ 200 octets par produit). Le produit de la fiche visitée est mémorisé directement, sans requête. Au pire 10 petites requêtes simultanées côté serveur, dont la durée est celle de la plus lente ; l'échec de l'une n'empêche pas l'affichage des autres. Alternative écartée : charger tout le catalogue (`limit=0`, ≈ 37 Ko même avec `select`) pour en afficher 10, coût qui grandit avec le catalogue.
* **Affichage** : sur l'accueil et en bas de la fiche produit (sans le produit en cours), liste défilante horizontalement. « Effacer l'historique » supprime le cookie, annonce « Votre historique de navigation a été effacé » (`role="status"`) et replace le focus sur le titre de la section.

### F8 (Avis produits)
Section « Avis clients » de la fiche produit : note moyenne (1 décimale), nombre d'avis, liste, dates en français (`Intl.DateTimeFormat`, fuseau UTC fixé pour un rendu identique serveur et client).

* **Logique en fonctions pures** (`app/utils/reviews.ts`, testées dans `tests/unit/reviews.spec.ts`) : `computeRatingDistribution`, `sortReviews` (ne modifie pas le tableau d'origine), `filterReviews`, et la lecture / écriture des paramètres d'URL.
* **Pourcentages qui totalisent 100 %** : méthode du *plus fort reste* (Hamilton). Chaque part reçoit d'abord la partie entière de `nombre × 100 / total`, puis les points manquants vont aux parts dont la décimale perdue est la plus grande (calcul en entiers, sans flottants) ; à égalité, la note la plus haute passe en premier, donc le résultat est déterministe. Un `Math.round()` par barre peut donner 99 % ou 101 % (ex. trois avis de notes différentes : 33 + 33 + 33). Un test vérifie la somme pour toutes les tailles de 1 à 200 avis.
* **Tri** : plus récents (défaut), plus anciens, meilleure note, moins bonne note ; à note égale, le plus récent d'abord. Une date illisible est considérée comme la plus ancienne.
* **Filtre** par une ou plusieurs notes, bouton « Réinitialiser », message explicite quand aucun avis ne correspond.
* **URL source de vérité** : `?avis_tri=note_desc&avis_notes=4,5`. Tout est calculé à partir des avis déjà chargés : changer le tri ou le filtre ne fait **aucun appel de données** et ne fait pas remonter la page (`router.replace` sur la même page, sans entrée d'historique ; vérifié par Playwright). Un lien partagé donne la même vue, rendue côté serveur.
* **RGPD** : l'adresse e-mail des auteurs n'est jamais affichée **ni présente dans le HTML**. Ne pas l'afficher ne suffirait pas : tout ce que `useFetch` récupère côté serveur est sérialisé dans le payload Nuxt. Elle est donc retirée dès la réponse de l'API (`toProductDetail`). Vérifié par un test Playwright sur le HTML brut, JavaScript désactivé.
* **Histogramme** (`ReviewHistogram.vue`) : SVG « fait main » sans librairie, une barre par note (`viewBox`, aucune largeur fixe en pixels). Chaque ligne est un vrai `<button aria-pressed>` qui filtre la liste (un clic sur un `<rect>` ne serait ni focusable ni annoncé) ; le texte « 23 avis (37 %) » est l'équivalent textuel de la barre. Les barres utilisent `currentColor` : lisibles sur fond clair comme sombre. Elles suivent donc le thème clair comme le thème sombre.
* **Jeu de données** : `tests/fixtures/reviews.json` (62 avis variés, avec e-mails pour vérifier qu'ils ne fuient pas), servi aussi par la fausse API pour le produit n° 1.

### Thème sombre
Trois choix : **Automatique** (suit le réglage du système via `prefers-color-scheme`), **Clair**, **Sombre**, par un bouton de l'en-tête qui parcourt les trois (`ThemeToggle.vue`).

* Toutes les couleurs sont des variables CSS (`app/assets/css/main.css`) : le thème sombre redéfinit ces variables, les composants ne changent pas. Quelques variables dédiées évitent les pièges d'un simple « inverser » : `--color-on-strong` (texte posé sur un fond `--color-text`, qui change de sens), `--color-accent-text` (accent lisible comme *texte* sur fond sombre) et `--color-solid-*` (fonds pleins à texte blanc, identiques dans les deux thèmes).
* Le choix est mémorisé dans le cookie `theme` (`useTheme`), lu côté serveur : l'attribut `data-theme` est déjà dans le HTML, donc **pas de flash** au chargement. En mode automatique, aucun attribut n'est posé et la media query CSS décide.
* Contrastes vérifiés par Lighthouse sur les deux thèmes (`npm run lighthouse` et `LH_THEME=dark npm run lighthouse`, rapports dans `docs/lighthouse/`).

### F9 (Tunnel de commande et fusion du panier)
Cinq étapes : **1 Panier** (`/panier`), **2 Connexion** (`/connexion?redirect=/commande`), **3 Coordonnées**, **4 Livraison et paiement**, **5 Confirmation** (`/commande?etape=3|4|5`). Un invité qui ouvre `/commande` est renvoyé vers `/connexion?redirect=/commande` (middleware `checkout`) et revient automatiquement au tunnel.

* **Étapes dans l'URL** : le bouton précédent du navigateur revient à l'étape d'avant. Une étape inaccessible (étape 4 sans coordonnées valides, étape 5 sans commande) est remplacée par l'étape réellement affichée.
* **Données conservées** : les champs sont liés directement au store Pinia `checkout` (non persisté : des coordonnées n'ont rien à faire dans un cookie). « Retour » et le bouton précédent retrouvent donc la saisie.
* **Coordonnées** pré-remplies depuis `GET /auth/me`. Validation par **Zod** (`contactSchema`, messages en français) : code postal de 5 chiffres, téléphone français. Les données de DummyJSON ont un téléphone américain : il est pré-rempli mais refusé, l'utilisateur doit le corriger.
* **Paiement fictif** : « Carte bancaire » ou « Virement », sans aucune saisie de numéro. Confirmation par `POST /carts/add` (via `authFetch` : jeton rafraîchi si besoin). Le numéro de commande est dérivé de l'identifiant du panier renvoyé par l'API (`CS-2026-000051`) ; le panier est vidé.
* **Accessibilité** : focus sur le `<h1>` de chaque étape (`tabindex="-1"`), `<title>` mis à jour (« Étape 3 sur 5 – Coordonnées · ChampaShop »), `<nav aria-label="Étapes de la commande">` + `<ol>` + `aria-current="step"`, lien d'évitement, `<label>` et `autocomplete` sur chaque champ, obligatoire écrit en texte, récapitulatif d'erreurs focalisé avec liens vers les champs, `aria-invalid` + `aria-describedby`, erreurs asynchrones dans une région `aria-live`. Détail et vérifications : [docs/accessibilite.md](docs/accessibilite.md).

#### Fusion du panier invité et du compte à la connexion
`mergeCarts(guest, account, stockById)` (`app/utils/cart.ts`, fonction pure testée) :

* produit des deux côtés : la **plus grande** des deux quantités (pas la somme : fusionner deux fois ne change rien), plafonnée au stock ;
* produit d'un seul côté : conservé (plafonné au stock s'il est connu ; un produit en rupture n'est pas gardé) ;
* le panier du compte est lu par `GET /carts/user/{id}` ; si le compte a plusieurs paniers, leurs lignes sont regroupées (les quantités d'un même produit s'additionnent) ;
* les paniers DummyJSON n'ont **ni catégorie ni stock** : le store récupère `/products/{id}?select=title,price,category,stock,thumbnail` pour les produits du compte, ce qui garde le plafond de stock et le moteur de promotions (remise beauté, livraison meuble) exacts ;
* si le panier du compte est injoignable, celui de l'invité reste intact ;
* le message (« 2 articles de votre compte ont été ajoutés à votre panier. ») est annoncé par une région `aria-live` du layout, qui persiste pendant la navigation.

### Design, accessibilité et référencement
* **Design « moderne minimal » en CSS pur**, sans dépendance supplémentaire : `app/assets/css/main.css` définit les variables (couleurs, espacements, rayons), la base typographique (police Inter), les boutons (`.btn`), les champs (`.input`, `.select`) et les états (`.state`, `.notice`). Les composants n'utilisent que ces variables.
* **Accessibilité** : `lang="fr"`, lien d'évitement, focus visible partout, champs tous associés à un label, contrastes AA, annonces `aria-live` (résultats, ajout au panier), galerie et quantités utilisables au clavier.
* **Référencement** : rendu serveur, `useSeoMeta` sur chaque page (titre, description, Open Graph), page d'accueil, pagination en vrais liens, `robots.txt` et plan du site généré à la demande (`/sitemap.xml`, `server/routes/sitemap.xml.ts`) à partir de `NUXT_PUBLIC_SITE_URL`.

## Architecture

```
app/
  pages/        index, produits/ (catalogue, fiche), comparer, panier, connexion, compte, commande/
  layouts/      default (en-tête, lien d'évitement, annonces aria-live, barre de comparaison)
  components/   cartes, galerie, histogramme SVG (ReviewHistogram), CheckoutSteps, FormErrorSummary…
  composables/  useApiBase (URL de l'API), useDebouncedCallback
  middleware/   auth (/compte), checkout (/commande)
  plugins/      auth.server (utilisateur chargé côté serveur)
  stores/       Pinia : cart, auth, checkout, compare, recentlyViewed (état + cookies, sans règle métier)
  utils/        fonctions PURES, sans Vue ni Pinia : promotions, cart, checkout, reviews, catalog, compare…
  types/        types exportés (dummyjson.ts : réponses de l'API, écrits à la main)
tests/
  unit/         Vitest sur les fonctions pures
  e2e/          Playwright + fausse API DummyJSON (mock-api.mjs)
  fixtures/     reviews.json (62 avis)
```

Principe : la logique métier (prix, promotions, listes, fusion, validation) vit dans `utils/` en fonctions pures testables ; les stores ne font qu'appeler ces fonctions et persister le résultat ; les composants n'affichent que.

## Tests

* **Vitest** (`npm run test:coverage`) : fonctions pures. Seuil imposé dans `vitest.config.ts` sur `app/utils/promotions.ts` : 90 % en lignes, branches **et fonctions** (la CI échoue en dessous). Les 8 scénarios de promotions de la semaine 1 passent toujours.
* **Playwright** (`npm run test:e2e`, `tests/e2e/`) : lancé en CI sur le **build de production** (`node .output/server/index.mjs`). Parcours « invité → connexion → fusion du panier → commande » rempli **au clavier**, avec focus vérifié à chaque étape ; test d'erreur sur les identifiants invalides (`getByRole('alert')`) ; récapitulatif d'erreurs ; avis (URL, aucun appel réseau, e-mail absent du HTML). Sélecteurs par rôle et libellé.
* **Fausse API** (`tests/e2e/mock-api.mjs`) : l'application est lancée avec `NUXT_PUBLIC_API_BASE=http://localhost:4010`, ce qui rend les tests déterministes (mêmes produits et stocks) et indépendants de `dummyjson.com`. Le panier du compte est en plus simulé dans le test avec `page.route()`. Limite assumée : ces tests ne détectent pas un changement de format de la vraie API ; la vérification sur `dummyjson.com` reste manuelle.

## Installation

1. Cloner le dépôt.
2. Installer les dépendances en tapant `npm install` dans le terminal.
3. Pour les tests de bout en bout : `npx playwright install chromium`, puis `npm run build` et `npm run test:e2e` (ou `PW_CHROME_PATH=/chemin/vers/chrome` pour utiliser un Chrome déjà installé).

## Scripts utiles

* `npm run dev` : Lancer le serveur de développement local.
* `npm run lint` : Vérifier le code avec ESLint (règle `@typescript-eslint/no-explicit-any` en erreur).
* `npm run format` / `npm run format:check` : Formater / vérifier le formatage avec Prettier (`.prettierrc.json`).
* `npm run typecheck` : Vérifier strictement les types TypeScript.
* `npm run test` : Lancer les tests unitaires avec Vitest.
* `npm run test:coverage` : Générer le rapport de couverture des tests.
* `npm run build` : Compiler l'application pour la production.
* `npm run test:e2e` : Tests de bout en bout Playwright (après `npm run build`).
* `npm run lighthouse` : Rapports d'accessibilité Lighthouse, thème clair ; `LH_THEME=dark npm run lighthouse` pour le thème sombre (voir [docs/accessibilite.md](docs/accessibilite.md)).

## Conventions Git (GitFlow)

Nous suivons un modèle GitFlow strict :

* **main** : Branche de production protégée.
* **develop** : Branche d'intégration protégée. Merge autorisé uniquement via Pull Request approuvée.
* **Branches de fonctionnalités** : `feature/<id>-<description>` créées depuis `develop`.
* **Commits** : Format Conventional Commits imposé (`feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`).
* **Pull Requests** : une issue = une branche = une PR vers `develop`, template rempli, `Closes #<n°>`, CI verte et une review approuvée d'un coéquipier ; merge en « Create a merge commit », branche supprimée après merge.
* **Releases** : `release/vX.Y.Z` créée depuis `develop` (seulement corrections, version, CHANGELOG), mergée dans `main` et `develop`, tag annoté `vX.Y.Z` sur `main` et GitHub Release.
* **Hotfix** : `hotfix/<desc>` depuis `main`, mergée dans `main` et `develop`, version patch (ex. `v0.1.1`).

## Déploiement

https://champashop.vercel.app/