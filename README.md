# Cherry — Shopify store rebuild (Next.js + Liquid theme)

**Live demo: https://hydrowellbico-code.github.io/cherry-demo/**

![Home page](docs/home.jpg)

A faithful rebuild of a Shopify lingerie store (push-up bras for small cup sizes), based on the customized *Impact 6.5* theme. Made for my portfolio, in two versions:

1. **Next.js front end** (`src/`): the store rebuilt with the original section markup and the theme's JavaScript (Impact web components). This is the demo above, exported as a static site.
2. **Shopify Online Store 2.0 theme** (`shopify-theme/`): the same site converted into an installable Liquid theme (`CHERRY-1.0.0.zip`). Its detailed documentation is in `shopify-theme/README.md`.

## What was built

**Next.js site**
- Home, collections (sorting + size and price filters), search (predictive + results page), content pages (Our Story, size guide with calculator, FAQ, policies), customer login.
- **Product page rebuilt "Pepper"-style**: gallery, style / color / band size / cup selector, badges, customer reviews (sorting, filters), "Complete Your Collection", recently viewed products, sticky add-to-cart bar, instant color switching without a reload.
- **"Buy 1 Get 1 Free" bundle configurator** (`/products/buy-1-get-1-free-bundle`).
- **Cart drawer + cart page**: automatic "Buy 1, Get 1 FREE" discount (line splitting like Shopify), free-shipping bar, upsells, order note.
- A **Shopify-compatible mini backend** answers the theme's calls (`/cart/add.js`, `/cart/change.js`, `/cart.js`, Section Rendering API `?section_id=`, `/products/<handle>.js`, `/search/suggest`). For GitHub Pages (no server), this same code runs in the browser (`src/shim/`), with the cart in `localStorage`.

**Shopify Liquid theme (OS 2.0)**
- **55 sections**, including the Impact sections (`header`, `slideshow`, `featured-collection`, `main-product`, `main-collection`, `main-search`, `cart-drawer`, `faq`, `media-with-text`…), the agency's custom sections (`kopstorm_calculator`, `kopstorm_fit_tab`, `kopstorm_usp_before_after`, `kopstorm_instagram`…) and the "Pepper" sections (`pepper-main-product`, `pepper-bundle`, `pepper-cart-drawer`, `pepper-main-cart`, `pepper-reviews`, `pepper-recently-viewed`…).
- JSON section groups (`header-group`, `footer-group`, `overlay-group`).
- **52 snippets**: `product-card`, `price-list`, `variant-picker`, `buy-buttons`, `facets-form`, `line-item`, `free-shipping-bar`, `kopstorm-swatches`, `kopstorm-badges`, `pepper-gallery`, `pepper-cart-line`, `pepper-cart-upsells`, `loox-rating`, `microdata-schema`…
- **25 templates** (including `product.json`, `product.multiway`, `product.trio`, `product.bundle`, `collection`, `search`, `cart`, `page.size-quiz`, `page.contact`, customer accounts, password, 404).
- Product metafields (badges, color swatches across sibling products, card texts), `en` + `nl` translations, full `settings_schema.json`, `check-theme.py` verification script (Liquid tags, schemas, section references, translation keys).

## Stack

Next.js 16 (App Router, static export) · React 19 · TypeScript · Impact theme JavaScript (web components) · Shopify Liquid · Online Store 2.0 (sections, blocks, JSON templates, metafields)

## Run locally

```bash
npm ci
npm run dev      # generates src/data/files.generated.json, then starts Next
npm run build    # static export to out/
```

## Demo notes

- Checkout disabled: the checkout button shows "Portfolio demo: checkout disabled". No form sends any data (newsletter, contact and login stay local).
- No tracking scripts (pixels, analytics) or API keys.
- Pages not indexed (`noindex`, `robots.txt`).

---

> Rebuilt for portfolio purposes only; the brand and its content belong to their respective owners.
