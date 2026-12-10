# Accessibilité : compte rendu

Ce document accompagne les rapports Lighthouse de [`docs/lighthouse/`](lighthouse/). Un score de 100 ne
prouve pas qu'un site est accessible : Lighthouse ne détecte qu'une partie des problèmes. Les vérifications
au clavier et au lecteur d'écran comptent autant que le score.

## 1. Lighthouse (mode mobile)

Rapport complet : [`lighthouse/rapport-accessibilite.html`](lighthouse/rapport-accessibilite.html) (à ouvrir dans
un navigateur), résumé et éléments fautifs : [`lighthouse/resume.json`](lighthouse/resume.json).
Régénérer : `npm run build`, lancer l'application (voir « Reproduire » ci-dessous), puis `npm run lighthouse`.

| Page | Mode | Accessibilité |
| :--- | :--- | :---: |
| Accueil | navigation | 100 |
| Catalogue | navigation | 100 |
| Fiche produit (62 avis) | navigation | 100 |
| Fiche produit, avis filtrés | navigation | 100 |
| Comparateur | navigation | 100 |
| Connexion | navigation | 100 |
| Étape 1 : Panier | navigation | 100 |
| Étape 2 : Connexion (depuis le tunnel) | navigation | 100 |
| Étape 3 : Coordonnées | instantané | 100 |
| Étape 3 : Coordonnées, avec erreurs | instantané | 100 |
| Étape 4 : Livraison et paiement | instantané | 100 |
| Étape 5 : Confirmation | instantané | 100 |

**Conditions de mesure, à connaître :**

- Les mesures ont été faites sur le **build de production** branché sur la fausse API locale
  (`tests/e2e/mock-api.mjs`), pas sur le site déployé : l’environnement de mesure n’avait pas accès à
  `dummyjson.com`. **À refaire sur le site déployé** avant la soutenance : `LH_BASE_URL=https://champashop.vercel.app npm run lighthouse`.
- Les étapes 3 à 5 du tunnel vivent dans l'état de l'application (coordonnées saisies, commande passée) :
  un rechargement les perdrait, donc Lighthouse ne peut pas les « naviguer ». Elles sont auditées en mode
  **instantané** (la page telle que l'utilisateur la voit, y compris le récapitulatif d'erreurs).
- Seule la catégorie accessibilité est mesurée ici (c'est le critère du sujet).

### Thème sombre

Mêmes 12 pages et étapes, mesurées avec `LH_THEME=dark npm run lighthouse` : **100 partout**. Rapport :
[`lighthouse/rapport-accessibilite-sombre.html`](lighthouse/rapport-accessibilite-sombre.html), résumé :
[`lighthouse/resume-sombre.json`](lighthouse/resume-sombre.json). La première mesure avait donné 96 sur
l'accueil (audit `color-contrast` : accent trop sombre pour du texte sur fond sombre, corrigé avec la variable
`--color-accent-text`). Limites : le contraste n'est mesuré que sur les éléments visibles au moment de la
mesure, et les états `:hover` n'ont pas été mesurés ; le mode « contraste forcé » de Windows n'a pas été testé.

## 2. Problèmes trouvés et corrigés

| Trouvé par | Problème | Correction |
| :--- | :--- | :--- |
| Lighthouse (`color-contrast`) | Libellé « 5 ★ » de l'histogramme en ocre sur le fond bleuté d'une ligne sélectionnée : contraste insuffisant | Libellé en couleur de texte (`--color-text`) |
| Lighthouse (`label-content-name-mismatch`) | `aria-label` du logo et du lien Panier qui ne reprenaient pas le texte visible | Nom accessible porté par le contenu (texte masqué visuellement), plus d'`aria-label` |
| Relecture du sujet (pendant le développement) | Pourcentage de l’histogramme masqué sur petit écran | Pourcentage conservé en texte à toutes les largeurs |
| Relecture du sujet | Ancien tunnel : saisie d'un numéro de carte alors que le sujet interdit toute saisie | Paiement fictif « Carte » ou « Virement » sans aucun champ de saisie |
| Relecture du sujet | Adresses e-mail des avis présentes dans le HTML (payload Nuxt) même si non affichées | Retrait de `reviewerEmail` dès la réponse de l'API (testé : aucune occurrence dans le HTML, sans JavaScript) |

## 3. Parcours clavier

### Vérifié automatiquement (Playwright, `tests/e2e/checkout.spec.ts`)

Le test « invité → connexion → fusion du panier → commande » remplit les coordonnées **uniquement au clavier**
(Tab, saisie, Entrée) et vérifie à chaque changement d'étape :

- le focus arrive sur le titre `<h1>` de la nouvelle étape (`tabindex="-1"`) ;
- le `<title>` de la page est mis à jour (« Étape 3 sur 5 – Coordonnées · ChampaShop ») ;
- le bouton « Retour » conserve les données saisies ;
- à la soumission invalide, le récapitulatif d'erreurs reçoit le focus et chaque lien place le focus sur le champ.

### À réaliser à la main (non fait par l'outil qui a produit ce document)

Un test automatisé ne remplace pas un vrai parcours. À faire sur le site déployé, sans souris, et à
consigner ici :

- [ ] Lien d'évitement « Aller au contenu » : premier élément atteint avec Tab sur chaque page.
- [ ] Catalogue : recherche, filtres, tri, cartes, bouton « Comparer », pagination.
- [ ] Fiche produit : galerie, bouton d'ajout, boutons de l'histogramme d'avis (Espace/Entrée), tri.
- [ ] Tunnel complet de l'étape 1 à l'étape 5 : aucun piège au clavier, ordre de tabulation logique.
- [ ] Focus toujours visible (contraste ≥ 3:1 : `outline: 3px solid var(--color-focus)`, #4f46e5 sur fond clair).
- Date et navigateur du test : _à compléter_

## 4. Lecteur d'écran

**Non réalisé par l'outil qui a produit ce document : à faire avec NVDA (Windows) ou VoiceOver (macOS).**
Points à écouter, puis à noter ci-dessous :

- [ ] Changement d'étape : le titre de la nouvelle étape est annoncé.
- [ ] Récapitulatif d'erreurs : annoncé au focus, chaque lien lisible.
- [ ] Champ en erreur : le message est lu avec le champ (`aria-describedby`), « invalide » annoncé (`aria-invalid`).
- [ ] Échec de l'envoi de la commande / identifiants invalides : message annoncé sans déplacer le focus.
- [ ] Histogramme : chaque ligne est lue « 5 étoiles : 23 avis (37 %) », état enfoncé annoncé.
- [ ] Fusion du panier à la connexion : « 2 articles de votre compte ont été ajoutés à votre panier » annoncé.
- Outil, version et date du test : _à compléter_
- Problèmes constatés et corrigés : _à compléter_

## 5. Ce qui a été mis en place pour l'accessibilité du tunnel

- Indicateur d'étapes : `<nav aria-label="Étapes de la commande">` contenant un `<ol>`, `aria-current="step"` sur l'étape en cours.
- Chaque champ : `<label>` associé, `autocomplete` adapté (`given-name`, `family-name`, `street-address`,
  `postal-code`, `address-level2`, `tel`), caractère obligatoire écrit en texte (« (obligatoire) »).
- Erreurs : récapitulatif en haut du formulaire (focus + liens vers les champs), `aria-invalid="true"` et
  `aria-describedby` vers le message ; erreurs asynchrones dans une région `aria-live="assertive"`.
- Avis : filtre par de vrais `<button aria-pressed>`, résultat annoncé dans une région `role="status"`.

## 6. Reproduire les mesures

```bash
npm run build
node tests/e2e/mock-api.mjs &                                                   # API simulée, port 4010
NUXT_PUBLIC_API_BASE=http://localhost:4010 PORT=3100 node .output/server/index.mjs &
CHROME_PATH=/chemin/vers/chrome npm run lighthouse
```
