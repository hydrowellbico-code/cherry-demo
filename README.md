# Cherry — reproduction de boutique Shopify (Next.js + thème Liquid)

**Démo en ligne : https://hydrowellbico-code.github.io/cherry-demo/**

![Page d'accueil](docs/home.jpg)

Reproduction fidèle d'une boutique Shopify de lingerie (soutiens-gorge push-up pour petits bonnets), basée sur le thème *Impact 6.5* personnalisé. Réalisée pour mon portfolio, en deux versions :

1. **Front-end Next.js** (`src/`) : la boutique reconstruite avec le markup d'origine des sections et le JavaScript du thème (web components Impact). C'est la démo ci-dessus, exportée en site statique.
2. **Thème Shopify Online Store 2.0** (`shopify-theme/`) : le même site converti en thème Liquid installable (`CHERRY-1.0.0.zip`). Sa documentation détaillée est dans `shopify-theme/README.md`.

## Ce qui a été réalisé

**Site Next.js**
- Accueil, collections (tri + filtres par taille et prix), recherche (prédictive + page de résultats), pages de contenu (Our Story, guide des tailles avec calculateur, FAQ, politiques), connexion client.
- **Fiche produit refaite façon « Pepper »** : galerie, sélecteur style / couleur / tour de dos / bonnet, badges, avis clients (tri, filtres), « Complete Your Collection », produits récemment vus, barre d'ajout collante, changement de couleur instantané sans rechargement.
- **Configurateur de bundle** « Buy 1 Get 1 Free » (`/products/buy-1-get-1-free-bundle`).
- **Panier tiroir + page panier** : remise automatique « Buy 1, Get 1 FREE » (découpage des lignes comme Shopify), barre de livraison offerte, upsells, note de commande.
- Un **mini-backend compatible Shopify** répond aux appels du thème (`/cart/add.js`, `/cart/change.js`, `/cart.js`, Section Rendering API `?section_id=`, `/products/<handle>.js`, `/search/suggest`). Pour GitHub Pages (sans serveur), ce même code tourne dans le navigateur (`src/shim/`), avec le panier dans le `localStorage`.

**Thème Shopify Liquid (OS 2.0)**
- **55 sections**, dont les sections Impact (`header`, `slideshow`, `featured-collection`, `main-product`, `main-collection`, `main-search`, `cart-drawer`, `faq`, `media-with-text`…), les sections sur mesure de l'agence (`kopstorm_calculator`, `kopstorm_fit_tab`, `kopstorm_usp_before_after`, `kopstorm_instagram`…) et les sections « Pepper » (`pepper-main-product`, `pepper-bundle`, `pepper-cart-drawer`, `pepper-main-cart`, `pepper-reviews`, `pepper-recently-viewed`…).
- Groupes de sections JSON (`header-group`, `footer-group`, `overlay-group`).
- **52 snippets** : `product-card`, `price-list`, `variant-picker`, `buy-buttons`, `facets-form`, `line-item`, `free-shipping-bar`, `kopstorm-swatches`, `kopstorm-badges`, `pepper-gallery`, `pepper-cart-line`, `pepper-cart-upsells`, `loox-rating`, `microdata-schema`…
- **25 templates** (dont `product.json`, `product.multiway`, `product.trio`, `product.bundle`, `collection`, `search`, `cart`, `page.size-quiz`, `page.contact`, comptes client, mot de passe, 404).
- Métafields produit (badges, nuancier couleur entre produits frères, textes de carte), traductions `en` + `nl`, `settings_schema.json` complet, script de contrôle `check-theme.py` (balises Liquid, schémas, références de sections, clés de traduction).

## Stack

Next.js 16 (App Router, export statique) · React 19 · TypeScript · JavaScript du thème Impact (web components) · Shopify Liquid · Online Store 2.0 (sections, blocs, templates JSON, metafields)

## Lancer en local

```bash
npm ci
npm run dev      # génère src/data/files.generated.json puis lance Next
npm run build    # export statique dans out/
```

## Notes sur la démo

- Paiement désactivé : le bouton de commande affiche « Démo portfolio : paiement désactivé ». Aucun formulaire n'envoie de données (newsletter, contact, connexion restent locaux).
- Aucun script de suivi (pixels, analytics) ni clé d'API.
- Pages non indexées (`noindex`, `robots.txt`).

---

> Reproduction réalisée à des fins de portfolio ; ce n'est pas le site officiel de la marque. La marque, les textes et les images appartiennent à leurs propriétaires respectifs.
