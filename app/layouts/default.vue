<template>
  <div class="layout">
    <a href="#contenu" class="skip-link">Aller au contenu</a>

    <header class="site-header">
      <div class="site-header__inner">
        <NuxtLink to="/" class="brand">
          <span class="brand__mark" aria-hidden="true">C</span>
          <span class="brand__name">ChampaShop</span>
          <span class="visually-hidden">, accueil</span>
        </NuxtLink>

        <nav aria-label="Navigation principale">
          <ul class="nav">
            <li><NuxtLink to="/produits" class="nav__link">Catalogue</NuxtLink></li>
            <li v-if="auth.user">
              <NuxtLink to="/compte" class="nav__link nav__account">
                <img :src="auth.user.image" alt="" class="nav__avatar" width="24" height="24">
                <span class="nav__account-name">{{ auth.user.firstName }}</span>
              </NuxtLink>
            </li>
            <li v-else>
              <NuxtLink to="/connexion" class="nav__link">Connexion</NuxtLink>
            </li>
            <li><ThemeToggle /></li>
            <li><CartLink /></li>
          </ul>
        </nav>
      </div>
    </header>

    <!-- Annonce persistante (reste dans le DOM pendant la navigation) : fusion du panier à la connexion. -->
    <p class="visually-hidden" role="status" aria-live="polite">{{ cart.mergeMessage }}</p>

    <div id="contenu" class="layout__content" tabindex="-1">
      <slot />
    </div>

    <footer class="site-footer">
      <div class="site-footer__inner">
        <div>
          <p class="site-footer__brand">ChampaShop</p>
          <p class="site-footer__text">La boutique en ligne troyenne. Projet pédagogique, données fournies par DummyJSON.</p>
        </div>
        <ul class="site-footer__perks">
          <li>{{ FREE_SHIPPING_SHORT }}</li>
          <li>−10 % dès 3 produits beauté</li>
          <li>Code <strong>TROYES10</strong> dès 50 € d'achat</li>
        </ul>
      </div>
    </footer>

    <!-- Comparateur (F6) : visible pendant toute la navigation dès qu'un
         produit est sélectionné. -->
    <CompareBar />
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { FREE_SHIPPING_SHORT } from '~/utils/promotions'

const auth = useAuthStore()
const cart = useCartStore()
</script>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.layout__content {
  flex: 1;
}

.layout__content:focus {
  outline: none;
}

.skip-link {
  position: absolute;
  left: var(--space-4);
  top: -100px;
  z-index: 100;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-sm);
  background: var(--color-text);
  color: var(--color-on-strong);
  font-weight: 600;
}

.skip-link:focus {
  top: var(--space-3);
  color: var(--color-on-strong);
}

/* ---- En-tête ---------------------------------------------------------- */

.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--color-header-bg);
  backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid var(--color-border);
}

.site-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  max-width: var(--container-width);
  height: var(--header-height);
  margin: 0 auto;
  padding: 0 var(--space-5);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text);
  text-decoration: none;
  font-weight: 800;
  font-size: var(--text-lg);
  letter-spacing: -0.03em;
}

.brand:hover {
  color: var(--color-text);
}

.brand__mark {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  background: var(--color-text);
  color: var(--color-on-strong);
  font-size: var(--text-base);
}

.nav {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-full);
  color: var(--color-text-muted);
  font-weight: 500;
  text-decoration: none;
  transition: background-color var(--transition), color var(--transition);
}

.nav__link:hover,
.nav__link.router-link-active {
  background: var(--color-surface-muted);
  color: var(--color-text);
}

.nav__account {
  gap: var(--space-2);
}

.nav__avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-surface-muted);
}

/*
 * Petits écrans : la navigation ne doit jamais faire déborder la page
 * (aucun défilement horizontal entre 320 et 640 px), même connecté avec
 * un prénom long et un panier rempli. Les zones cliquables gardent 40 px
 * de haut.
 */
@media (max-width: 640px) {
  .site-header__inner {
    gap: var(--space-2);
    padding: 0 var(--space-4);
  }

  /* Le lien garde son nom accessible (aria-label « ChampaShop, accueil »). */
  .brand__name {
    display: none;
  }

  .nav {
    gap: var(--space-1);
  }

  .nav__link {
    padding: 0 var(--space-2);
    font-size: var(--text-sm);
  }

  /* Prénom long : tronqué à l'écran, lu en entier par les lecteurs d'écran. */
  .nav__account-name {
    max-width: 6rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (max-width: 400px) {
  /* Avatar décoratif (alt="") masqué pour laisser la place au prénom. */
  .nav__avatar {
    display: none;
  }

  .nav__account-name {
    max-width: 4rem;
  }
}

/* ---- Pied de page ----------------------------------------------------- */

.site-footer {
  margin-top: var(--space-8);
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
}

.site-footer__inner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-5);
  max-width: var(--container-width);
  margin: 0 auto;
  padding: var(--space-6) var(--space-5);
}

.site-footer__brand {
  margin-bottom: var(--space-1);
  font-weight: 800;
}

.site-footer__text {
  max-width: 420px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.site-footer__perks {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
</style>
