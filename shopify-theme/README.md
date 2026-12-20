# CHERRY — Shopify Online Store 2.0 theme

Installable reproduction of **wearcherry.com** (Shopify theme *Impact 6.5.0* customised by the agency *Kopstorm*).
The theme ships the original Impact runtime (`theme.js`, `vendor.min.js`, `theme.css`, photoswipe, es-module-shims) plus
the Kopstorm stylesheet (`kopstorm.css`), and every Liquid file outputs the same markup as the live store. Drawers,
mega menus, carousels, variant picker, quick buy, cart drawer, accordions and reveal animations therefore behave exactly
like the original, without any build step.

Package: **`CHERRY-1.0.0.zip`** (theme folders at the root of the zip).

---

## 1. Install

1. Shopify admin → **Online Store → Themes → Add theme → Upload zip file** → `CHERRY-1.0.0.zip`.
2. **Content → Files → Upload files**: upload everything in `../shopify-files/` (keep the file names — the templates
   reference them as `shopify://shop_images/<file name>`; this includes the Pepper product page images `bundle-*.jpg`, `review-*.jpg`, `SVG_01_-_big-01_750x750.svg`). The 5 UGC videos (89 MB, not duplicated) are in
   `../public/cdn/shop/videos/c/vp/*/` — upload them too if you use the *Product videos* section.
3. Create the catalogue, collections, menus, pages and metafields below, then **Customize** → **Publish**.
4. Store settings expected by the theme: currency **GBP** (money format `£{{amount}}`), languages **English** + **Dutch**
   (`locales/nl.json` is included), markets **United Kingdom** (+ **United States** for the footer country selector).

> No Shopify CLI was available while building the theme; it was validated with `python shopify-theme/check-theme.py`
> (Liquid tag balance, schemas, template/section-group references, setting ids, translation keys, assets) and every
> Liquid file was parsed with python-liquid. The main sections were also rendered with mocked Shopify objects and diffed
> against the captured live HTML (≥ 98 % identical markup; remaining differences are Shopify's own section wrappers,
> `{% form %}` hidden inputs and app-rendered Loox stars). The Pepper product page sections were diffed the same way against
> the Next.js clone's rendered product page (see § 8).

## 2. Products, collections, metafields

| Product handle | Collection(s) | Group tag | Notes |
| --- | --- | --- | --- |
| `lift-up-bra-black` | Bestsellers, Lift Up Bra, Shop All | `group1` | options *Band Size* (30–42) / *Cup Size* (AA, A, B), £39.95 (compare-at £51.00) |
| `lift-up-bra-ecru` | idem | `group1` | |
| `lift-up-bra-nude` | idem | `group1` | |
| `lift-up-bra-trio-3-pack` | Bestsellers, Lift Up Bra, Shop All, Bundles & Sets | — | £55.95 (compare-at £102.00) |
| `multiway-strapless-bra-black` / `-black-copy` (ecru) / `-nude` | Bestsellers, Multiway Strapless Bra, Shop All | `group2` | |

Collections (handles): `bestsellers` (manual, order: Black, Ecru, Nude, Trio, Multiway…), `lift-up-bra`, `multiway-strapless-bra`,
`bundles-sets`, `shop-all`. The home "Best Sellers" carousel, fit guide carousel, product page carousel and the cart drawer
"Trending this month" upsell all read **bestsellers**.

**Product metafields** (Settings → Custom data → Products) — the Kopstorm features read them:

| Namespace.key | Type | Used for | Live values |
| --- | --- | --- | --- |
| `custom.badges` | List of single line text | Badges on product cards **and** product page | `BUY 1 GET 1 FREE` (Lift Up), `BUNDLE & SAVE` (Trio), `COMING SOON` (Multiway) |
| `custom.pdp_badges` | List of single line text | Extra badges shown first on the product page only | `NEW` (Lift Up colours) |
| `custom.card_text` | Single line text | Small text under the card price | `The push up bra reimagined` / `… - get the bundle & save` / Multiway: `A strapless bra with lightly lined balconette cups for a reliable, snug fit. No slips, ever.` |
| `custom.swatch_color` | Color | Colour swatch linking sibling products | Black `#000000`, Ecru `#f2eae2`, Nude `#dcc5b7` |
| `custom.color_name` | Single line text | Label next to "Color:" (falls back to the product title) | `Black`, `Ecru`, `Nude` |
| `loox.avg_rating` / `loox.num_reviews` | written by Loox | Stars + count on cards (`.loox-rating`) and on the Pepper product page (title stars, reviews summary, bundle cards) | Lift Up 4.6 (329 / 337 / 304), Trio 4.6 (96) |
| `loox.reviews` | written by Loox | Reviews section with *Source: Loox when available* prints the Loox widget instead of the review blocks | |
| `custom.subtitle` | Single line text (optional) | Line under the price on the product page (falls back to `custom.card_text`) | |
| `custom.what_is_it` | Multi-line text (optional) | Per-product "What Is It?" text (falls back to the section setting) | |
| `custom.fit_note` | Single line text (optional) | Per-product fit note under the sizes (falls back to the section setting) | |
| `custom.product_upsells` | List of products (optional) | "Complete Your Collection" manual picks, shown first (Pepper's Rebuy rule 0); Search & Discovery complementary products are read next | |

Product templates: Lift Up Bra colours → `product` (default), the 3 Multiway products → **`product.multiway`**, the Trio →
**`product.trio`** (same sections, the Cherry copy of each line), and a placeholder product **Buy 1 Get 1 Free Bundle**
(handle `buy-1-get-1-free-bundle`, not in any collection) → **`product.bundle`** (bundle builder, § 5b).

Badge colours are matched by text in **Theme settings → Kopstorm badges** (pre-filled with the 4 live badges + one spare).

Sibling colour swatches: products sharing the same `group…` tag are linked together (block *Color swatches*, prefix
configurable). Sold-out siblings get the `outOfStock` class like on the original.

**Product page variant picker** (Pepper's variant-radios): "Size: 32A" summary row, Style, Color (round swatches: sibling
products sharing the group tag, or a *Color* product option — colours from Shopify swatches, else the section's *Colour option
swatches* list), Band Size and Cup Size pills (separate options, or one combined *Size* option such as `32AA` split into Band +
Cup), then any other option. **Complete Your Collection** follows Pepper's Rebuy rules (`reference/pepper/rebuy-goes-great-with.json`):
`custom.product_upsells` → Search & Discovery complementary products → *Complementary collection* (e.g. Knickers) when the title
contains "Bra", matching colour first → the fallback product list (same colour in another style, packs, other colours).

## 3. Navigation (Online Store → Navigation)

| Menu handle | Links |
| --- | --- |
| `main-menu` | **Shop** `/collections/all` → *All Products* `/collections/all`, *Lift Up Bra* `/collections/lift-up-bra`, *Multiway Strapless Bra* `/collections/multiway-strapless-bra` · **Best Sellers** `/collections/bestsellers` · **Fit Guide** `/pages/size-quiz` · **Our Story** `/pages/our-story` |
| `shop` (title "Shop") | Shop All `/collections/shop-all`, Lift Up Bra, Multiway Strapless Bra, Bundles & Sets `/collections/bundles-sets` |
| `here-to-help` (title "Here to help") | About Us `/pages/our-story`, Return Policy `/pages/return-policy`, Shipping Policy `/pages/shipping-policy`, Privacy Policy `/pages/privacy-policy`, Terms & Conditions `/pages/terms-conditions`, Contact Us `/pages/contact-us` |

Mega menus are **Header → Mega menu** blocks whose *Menu item* matches a top-level title: "Shop" (2 images: Multiway Strapless
Bra / Lift Up Bra collections) and "Best Sellers" (3 images: Lift Up Bra Ecru / Black / Nude). Each image has its own heading,
description and link. Menu items with a mega menu but no child links (Best Sellers) open a promo-only panel, also in the
mobile drawer. The mobile menu is Pepper's (snippet `pepper-menu-drawer`, assets `pepper-menu.css/js`): the header setting
*Mobile menu: featured first link* ("Fit Guide") is shown first as a black row, every parent link is an accordion with its
child links and its mega menu images as cards.

## 4. Pages

Create the pages with the live content (Online Store → Pages): `our-story`, `contact-us`, `shipping-policy`, `return-policy`,
`privacy-policy`, `terms-conditions`, `data-sharing-opt-out`, `announcement`, `collection-bundle` (title "Mix and Match"),
and **`size-quiz`** (title "Fit Guide") with the template **`page.size-quiz`** — it contains the Kopstorm fit guide:
hero, anchor pills, before/after slider, measuring steps, **size calculator** (CM/IN, underbust + bust → Cherry size),
bras size chart (CM/IN, one block per row) and international conversion chart. `page.contact` adds a contact form under the
page content (optional — the live contact page is a plain page).

## 5. Sections overview

| Area | Sections |
| --- | --- |
| Header group | `announcement-bar` (2 rotating messages, 6 s), `header` (logo, menu, mega menus with image blocks, language selector, search/account/cart, mobile drawer with sub-panels) |
| Overlay group | **`pepper-cart-drawer`** *Cart drawer (Pepper)* (§ 5c; the original Impact `cart-drawer` section is kept in the theme), `search-drawer` (predictive search via the Section Rendering API) |
| Footer group | `footer` (newsletter "Join the Community", 2 menus, Cherry text + Shop follow button, social icons, country + language selectors, payment icons, copyright) |
| Home | `slideshow`, `scrolling-text`, `featured-collection`, `kopstorm_bar`, `collection-list`, `media-with-text` (with stat cells), `multi-column`, `faq` (with support avatar block + FAQPage JSON-LD), `kopstorm_instagram` |
| Product (default) | **Pepper-style page** (§ 5a): `pepper-main-product`, `pepper-best-sellers`, `pepper-faq`, `pepper-shipping-returns`, `pepper-reviews`, `pepper-recently-viewed`; bundle builder `pepper-bundle` (§ 5b) |
| Product (`product.classic`) | `main-product` (gallery with thumbnails/zoom, Kopstorm badges, rating link, icons with text, colour swatches, variant picker with *Fit Guide* link, stock status, notice box, buy buttons with price, shipping country widget, payment icons, offer box, complementary products, USP icons, description/collapsible tabs, sticky add to cart, quick-buy template), `loox-reviews`, `apps`, `ss_product_reviews` (photo testimonials slider), `ss_product_videos` (UGC video slider + modal) |
| Collection / search | `image-with-text-overlay`, `main-collection` (filters sidebar + drawer, price range, sort popover, pagination), `main-search`, `main-list-collections` |
| Other | **`pepper-main-cart`** *Cart page (Pepper)* (template `cart`, § 5c; Impact `main-cart` kept), `main-page`, `main-blog`, `main-article`, `main-404`, `main-password`, `contact-form`, customer account sections (`main-login`, `main-register`, `main-account`, `main-order`, `main-addresses`, `main-activate-account`, `main-reset-password`), `gift_card.liquid` |

All Kopstorm sections keep their per-section paddings (desktop / mobile ≤ 1000 px) as range settings.

`ss_product_reviews` / `ss_product_videos` are injected into the product info column at the *Reviews/videos slot* blocks
(ids `#ss-reviews`, `#ss-product-videos`) — on the live store their height is 0, the theme reproduces that behaviour.
For the videos, upload the 5 mp4 files of `public/cdn/shop/videos/c/vp/` (order: 18f87f…, bf57e8…, ba0ba2…, 108e33…, e2e8ac…)
and paste each file URL in the *Video* blocks (thumbnails are already set).

## 5a. Pepper-style product page (templates `product`, `product.multiway`, `product.trio`)

The product page uses the layout, design system and scroll behaviour of wearpepper.com product pages with Cherry's
content: the same markup, CSS and JS as the Next.js clone (`src/components/pdp/PepperPdp.tsx`). Assets:
**`pepper-pdp.css`** (everything scoped under `.pdp-p`, plus `--pinned-header-height` = announcement bar + header, also
defined in `layout/theme.liquid`) and **`pepper-pdp.js`** (vanilla: Swiper-like gallery with loop / dots / thumbnails /
arrows, Flickity-like carousels, sticky add to cart with IntersectionObserver + scroll fallback (slides up from the bottom
on mobile, drops under the header on desktop), accordions, variant pills with `?variant=` URL updates, quick add, reviews
search / filter / sort / pagination + photo lightbox, recently viewed in `localStorage`, bundle builder). Every Pepper
section includes both files; the script runs once and initialises every `.pdp-p` root, also after a section reload in the
theme editor.

Add to cart: `POST /cart/add.js` with `items[]` and the `sections` / `sections_url` parameters collected through Impact's
`cart:prepare-bundled-sections` event, then the same `variant:add` + `cart:change` events as Impact's product form: the
cart drawer re-renders and opens and the header count updates exactly as with the theme's own buttons (cart type "page"
redirects to /cart). Prices use the shop's money format.

| Section | Editable |
| --- | --- |
| `pepper-main-product` *Product page (Pepper)* | breadcrumb (home label, middle collection, last = active style's collection), rating fallback + link, wishlist heart, style label, colour swatches (group tag prefix, source collection, label, badge), size-guide label / link, fit note, promo banner, returns line + link, labels (add to cart, sold out, stock), sticky bar (on/off, message, button), **Complete Your Collection** (heading, product list, max, smart order, button label), **bundle card** (title, badge with `[percent]`, image, builder link, price reference product, items / free items, button), "What Is It?" (heading, text, open). Blocks: **Style** (label + product-line collection, or a single product such as the Trio; links to the same colour in the other line), **Feature tile** (icon + label), **Accordion** (product description or rich text, open by default) |
| `pepper-best-sellers` *Best sellers (Pepper)* | heading, collection (bestsellers), number of products, hide current product, labels |
| `pepper-faq` *FAQ (Pepper)* | heading; blocks *Question* (question, rich-text answer) |
| `pepper-shipping-returns` *Shipping cards (Pepper)* | blocks *Card* (drawn parcel / returns icon or custom image, title, rich text) |
| `pepper-reviews` *Reviews (Pepper)* | heading, source (Loox when available / Loox widget / review blocks), fallback average + count, count text, write button label + optional link, reviews per page; blocks *Review* (name, rating, date YYYY-MM-DD, text, size, verified, photo) and **app blocks** (e.g. the Loox reviews widget, rendered in the layout instead of the list). The templates ship the clone's 41 Loox reviews as blocks (photos `review-*.jpg` in `shopify-files/`) |
| `pepper-recently-viewed` *Recently viewed (Pepper)* | heading, number of products (filled from the visitor's `localStorage`, hidden when empty) |

Colours come from the sibling products (`custom.swatch_color`, `custom.color_name`, `group…` tags) and the size pills
from the product options; values sold out given the options selected before them are struck through. The original
Impact / Kopstorm product page is kept as the alternate template **`product.classic`** (section `main-product` and its
companion sections, unchanged).

## 5b. Bundle builder (`product.bundle`)

1. Create the product **Buy 1 Get 1 Free Bundle** (handle `buy-1-get-1-free-bundle`, any price, active, in no collection)
   and assign it the template **`product.bundle`**.
2. Customize → that product → *Bundle builder (Pepper)*: title (defaults to the product title), intro, save badge, 5 gallery
   images (pre-set to `bundle-1…5-*.jpg` from `shopify-files/`; empty = the product's own images), step texts, and one
   **Bundle item** block per bra: title, **products = its colours** (default Lift Up Bra Black / Ecru / Nude), *Free item*
   (excluded from the bundle price) and the description shown under the headline (first item).
3. Flow: *1. What's my size?* (one pill row per option of the first item's first product; values sold out in every item
   are disabled; **Next**) → *2. Pick my colors* (swatches available in that size; the gallery switches to the picked
   colour) → **Add Bundle To Cart - ~~£79.90~~ £39.95** adds one line per item (`/cart/add.js` `items[]`, line properties
   `_bundle_items_ids`, `_line_item_index`, `_from_bundle_kit`) and opens the cart drawer; the *Buy 1 Get 1 Free* automatic
   discount makes the second bra free.
4. The product page's bundle card links to it (*Bundle builder link* = `shopify://products/buy-1-get-1-free-bundle`) and
   shows *reference product price × paid items* vs *× items* (Lift Up Bra Black: £39.95 vs £79.90, "Bundle & Save 50%").

## 5c. Pepper-style cart (drawer + cart page)

The cart drawer and the cart page use the design, layout and behaviour of wearpepper.com's cart drawer with Cherry's
content — same markup, CSS and JS as the Next.js clone (`src/lib/render/pepper-cart.ts`). Assets: **`pepper-cart.css`**
(scoped under `.ppc`) and **`pepper-cart.js`** (vanilla), included by both sections.

- **Drawer** (`sections/pepper-cart-drawer.liquid`, overlay group key `cart-drawer`): 496 px panel (full width under
  750 px) sliding in from the right (`transform` .3 s ease + `visibility` .3 s ease, 50 % dark overlay, page scroll
  locked, closes on ✕ / overlay / Escape, `#cart-open` in the URL opens it); "CART" header; free shipping message +
  progress bar (threshold editable, £79.90); line items (image, name, price with struck compare-at, size | colour,
  `- 1 +` stepper, Remove — the line fades to 50 % until `/cart/change.js` answers); **"Trending this month"** upsell
  carousel on the beige band (product list or collection, products in the cart / sold out skipped, variant select
  defaulting to the size of the first line, *Save xx%* badge, ADD TO CART → *Adding...* → *Added!*); sticky footer with
  Subtotal, the discount rows in red, Shipping (FREE / Calculated at checkout), **CHECKOUT - £xx** and a secondary
  button (*View cart*); empty state (serif text + *Continue shopping*). The whole panel scrolls, the footer stays.
- **Cart page** (`sections/pepper-main-cart.liquid`, template `cart`): the same components laid out as a page — items +
  free shipping bar on the left, sticky summary card (totals, Total, tax text, order note, checkout + continue shopping,
  payment icons) on the right, upsells band below; stacked under 990 px. wearpepper.com has no cart page (its `/cart`
  redirects to `/#cart-open`): tick *Redirect to the cart drawer* to reproduce that.
- **Buy 1, Get 1 FREE**: Shopify's automatic discount objects — each `line_item.line_level_discount_allocations`
  entry is printed under the line (*Buy 1, Get 1 FREE (-£39.95)*, the free line shows £0.00 in red with the struck
  price), the footer prints one red row per line-level discount application (`cart.discount_applications` not in
  `cart.cart_level_discount_applications`) then one per `cart.cart_level_discount_applications`.
- **Wiring**: `pepper-cart.js` answers Impact's cart events — it adds its section ids to `cart:prepare-bundled-sections`
  (so every `/cart/add.js` from theme.js product forms, quick buy, the Pepper product page, sticky bar, cross-sell
  and bundle builder returns the drawer markup), opens on `variant:add` (and closes Impact's quick buy drawer),
  re-renders from `cart:change` (header count bubble included), re-fetches on `cart:refresh` / back-forward cache. The
  header cart icon (`aria-controls="cart-drawer"`) opens it. Quantity changes and removals send `/cart/change.js` with
  `sections` and swap the drawer and the cart page in place.
- Quick buy: the Pepper product page now also prints Impact's `<template id="quick-buy-content">` (snippet
  `quick-buy-template`, shared with `main-product`), which the product cards' quick buy drawers read.

Editable (both sections): heading, free shipping (on/off, threshold, messages with `[amount]`), remove label, upsells
(on/off, heading, products, collection, count, button labels for the 3 states), totals labels, checkout / secondary
buttons, empty state texts and link; cart page: count labels, total label, tax text, order note, payment icons, redirect.

## 6. Apps

- **Loox** (reviews): install the app and enable its **app embed**. Product cards render `.loox-rating` placeholders
  from the `loox.*` metafields; the product page has a `loox-reviews` section (`#looxReviews`, limit 20, 1080 px) — or add
  the Loox *Reviews widget* block to an **Apps** section. Star colour `#F4B6B6` is in Theme settings → Loox reviews.
- **Klaviyo**: install the app and enable the Klaviyo onsite embed (the live store loads `klaviyo.js`; no popup is shown).
  The footer newsletter posts a regular Shopify customer form with the tag `newsletter`.
- **Shop** "Follow on Shop" button: rendered by `{{ shop | login_button: action: 'follow' }}` when Shop Pay is enabled.
- **Search & Discovery**: configure the filters (Price, Band Size, Cup Size, Availability) and complementary products.
- **BOGO**: "BUY 1 GET 1 FREE" is an *automatic discount* (Buy X get Y, 2 items, mix & match) to create in Discounts.

## 7. Theme settings (defaults = live values)

Colours (`#f9f8f7` background, `#333333` text, `#1e1e1e` buttons with Kopstorm black hover), Playfair Display 400 headings
(−2 % letter spacing) and Inter body (14 px mobile / 16 px desktop), 1440 px container, 10 px block radius, Google Fonts
stylesheet used by the Kopstorm sections, Font Awesome (rating stars), product card options, badges, cart type (drawer),
social links (Facebook, Instagram, TikTok), favicon and share image.

## 8. Approximations / notes

- Pepper product page vs the Next.js clone: the sections were rendered with mocked Shopify objects built from
  `src/data/catalog.json` and diffed tag by tag (with attributes) against `http://localhost:3100/products/<handle>`:
  98.9–99.4 % identical tokens for the 7 products, **100 %** for the bundle builder. What remains: the store's product
  descriptions contain invisible `data-start` / `data-end` attributes and a `<meta>` tag (pasted content) that the clone
  strips; each Shopify section has its own `.pdp-p` root, so the variant JSON sits at the end of the main section instead of
  the end of the page, and the reviews section carries its own JSON + star gradient; `data-pp-limit` on the recently-viewed
  section. Image URLs are Shopify CDN URLs (`image_url`) instead of local copies.
- "Complete Your Collection" is a fixed product list (current and sold-out products skipped; *smart order* reproduces the
  clone's order: same line → same colour → packs → rest). Shopify's complementary-product recommendations are not used.
- Recently viewed stores a small card per product (title, image, price at the time of the visit) in `localStorage`.

- Section wrappers, `{% form %}` markup, payment icons and `font_face` output are generated by Shopify itself.
- The live theme printed a broken inline `variant:change` script in the body (syntax error, never executed) — omitted;
  the `inv_qty` inventory map it relied on is kept.
- Predictive search results (not captured on the live site) use a simple Impact-styled list (products, suggestions, pages).
- Classic customer account templates are included; the live store uses Shopify's new customer accounts (hosted pages).
- The fit guide "measurements" tab of the international chart and the size calculator ranges are static markup/JS, as on
  the original (edit them in `kopstorm_fit_tab_v2.liquid` / `kopstorm_calculator.liquid`).

## 9. Development

```
python shopify-theme/check-theme.py             # static validation (exit 1 on error)
python -I shopify-theme/tools/parse_liquid.py   # parse every Liquid file with python-liquid
python -I shopify-theme/tools/render_cart.py    # render-diff of the Pepper cart against the running clone (localhost:3100)
```
`render_cart.py` fills the clone's cookie cart for 4 states (1 item, qty 2 with the BOGO split, 2 products, empty),
builds Shopify-like `cart` objects from its `/cart.js`, renders `pepper-cart-drawer` / `pepper-main-cart` and diffs the
markup token by token against the clone's sections: **100 %** identical for the 8 renders (SVG paths, `<script>` /
`<link>` tags and whitespace ignored; the quantity `max` comes from the variant inventory, mocked from the clone).
Zip again from inside the folder: `assets config layout locales sections snippets templates` at the zip root.
