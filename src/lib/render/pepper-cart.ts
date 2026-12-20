import { readDataFile } from "@/lib/files";
import {
  FREE_SHIPPING_THRESHOLD,
  cartTotals,
  featuredImage,
  formatMoney,
  quantityMax,
  segmentPrices,
  segments,
  upsellProducts,
  variantCompareAt,
  variantPrice,
  type CartSegment,
  type CartState,
} from "@/lib/cart";
import { savePercent, type Product, type Variant } from "@/lib/products";

/**
 * Cherry cart with the design, layout and behaviour of the wearpepper.com cart drawer (measured in
 * reference/pepper/cart/*): drawer section (same section id as Impact's cart-drawer so the Section Rendering
 * API, add.js `sections` and theme.js events keep driving it) and the /cart page main section.
 * Behaviour: public/cart/pepper-cart.js. Styles: src/app/(store)/pepper-cart.css (scoped under `.ppc`).
 * The Shopify theme port prints the same markup (shopify-theme/sections/pepper-cart-drawer.liquid, main-cart.liquid).
 */
export const PPC_DRAWER_SECTION_ID = "sections--24815511634257__cart-drawer";
export const PPC_MAIN_SECTION_ID = "template--24815514386769__main";

const DISCOUNT_TITLE = "Buy 1, Get 1 FREE";
const UPSELL_HEADING = "Trending this month";
const EMPTY_TITLE = "Your cart is empty";
/** Upsell button states (pepper-cart.js reads them from the root). */
const LABELS = `data-ppc-adding="Adding..." data-ppc-added="Added!"`;
const EMPTY_BUTTON = { label: "Continue shopping", href: "/collections/bestsellers" };
const SHIPPING_REACHED = "You are eligible for free shipping.";
const SHIPPING_UNREACHED = "Spend <b>[amount]</b> more and get free shipping!";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fragment = (name: string) => readDataFile(`cart/${name}`);

const CLOSE_ICON = `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" class="ppc-icon-close"><path d="M1 1L20 20" stroke="currentColor"></path><path d="M20 1L1 20" stroke="currentColor"></path></svg>`;
const MINUS_ICON = `<svg viewBox="0 0 10 2" fill="none" aria-hidden="true" focusable="false"><path d="M0 1h10" stroke="currentColor" stroke-width="1.2"></path></svg>`;
const PLUS_ICON = `<svg viewBox="0 0 10 10" fill="none" aria-hidden="true" focusable="false"><path d="M0 5h10M5 0v10" stroke="currentColor" stroke-width="1.2"></path></svg>`;
const TAG_ICON = `<svg viewBox="0 0 14 13" fill="none" aria-hidden="true" focusable="false"><path d="M7.25 11.383a1.74 1.74 0 0 0 2.195.105c.478-.35.957-.722 1.39-1.155.433-.433.804-.912 1.154-1.39.486-.662.45-1.588-.104-2.195a65.945 65.945 0 0 0-4.97-4.896 1.588 1.588 0 0 0-.75-.377c-1.017-.197-3.552-.613-4.177.012-.625.624-.208 3.16-.011 4.176.055.28.186.537.376.75a65.976 65.976 0 0 0 4.896 4.97Z" stroke="currentColor" stroke-width="1.3"></path><path d="M5.729 5.227a1.036 1.036 0 1 0-1.466-1.466 1.036 1.036 0 0 0 1.466 1.466Z" fill="currentColor"></path></svg>`;
const ARROW_ICON = (dir: "prev" | "next") =>
  `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="${dir === "prev" ? "M14.5 6.5 9 12l5.5 5.5" : "M9.5 6.5 15 12l-5.5 5.5"}" stroke="currentColor" stroke-width="2.2"></path></svg>`;

/** "Lift Up Bra - Black" -> name "Lift Up Bra", colour "Black" (products of a colour group); packs keep their title. */
function nameParts(product: Product) {
  const grouped = product.tags.some((t) => t.startsWith("group"));
  const [name, ...rest] = product.title.split(" - ");
  return grouped && rest.length ? { name, color: rest.join(" - ") } : { name: product.title, color: "" };
}

/** Band + cup like Pepper prints sizes ("34A"): "30 / AA" -> "30AA". */
const sizeLabel = (variant: Variant) => (variant.title === "Default Title" ? "" : variant.options.join(""));

const progressPercent = (total: number) => Math.min(100, (total / FREE_SHIPPING_THRESHOLD) * 100);

export function shippingBar(total: number) {
  const reached = total >= FREE_SHIPPING_THRESHOLD;
  const message = reached ? SHIPPING_REACHED : SHIPPING_UNREACHED.replace("[amount]", formatMoney(FREE_SHIPPING_THRESHOLD - total));
  return `<div class="ppc-progress"><p class="ppc-bar${reached ? " is-reached" : ""}" style="--ppc-progress: ${progressPercent(total).toFixed(1)}%;">${message}</p></div>`;
}

function itemPrice(seg: CartSegment) {
  const { price, final } = segmentPrices(seg);
  const compareAt = variantCompareAt(seg.variant);
  const struck = final < price ? price : compareAt && compareAt > price ? compareAt : null;
  return `<div class="ppc-item-price"><span class="ppc-price${final < price ? " ppc-price--free" : ""}"><span class="ppc-sr-only">${struck ? "Sale price" : "Regular price"}</span>${formatMoney(final)}</span>${
    struck ? `<s class="ppc-price-compare"><span class="ppc-sr-only">Regular price</span>${formatMoney(struck)}</s>` : ""
  }</div>`;
}

function itemDiscount(seg: CartSegment) {
  const { discount, hasAllocation } = segmentPrices(seg);
  if (!hasAllocation) return "";
  return `<p class="ppc-item-discount">${TAG_ICON}<span>${DISCOUNT_TITLE} (-${formatMoney(discount)})</span></p>`;
}

function itemProperties(seg: CartSegment) {
  return Object.entries(seg.line.properties)
    .filter(([k, v]) => v && !k.startsWith("_"))
    .map(([k, v]) => `<p class="ppc-item-prop">${esc(k)}: ${esc(v)}</p>`)
    .join("");
}

function lineItem(cart: CartState, seg: CartSegment, index: number) {
  const image = featuredImage(seg.product, seg.variant);
  const url = `/products/${seg.product.handle}?variant=${seg.variant.id}`;
  const { name, color } = nameParts(seg.product);
  const size = sizeLabel(seg.variant);
  const options = [size, color].filter(Boolean);
  const label = esc(`${seg.product.title}${size ? ` - ${seg.variant.title}` : ""}`);
  return `<div class="ppc-item" data-ppc-line="${seg.key}" data-ppc-index="${index + 1}" data-ppc-kind="${seg.kind}">
  <a href="${url}" class="ppc-item-media" tabindex="-1" aria-hidden="true">${
    image.src ? `<img src="${image.src}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" sizes="114px">` : ""
  }</a>
  <div class="ppc-item-details">
    <div class="ppc-item-content">
      <a href="${url}" class="ppc-item-name">${esc(name)}</a>${itemPrice(seg)}
      ${options.length ? `<div class="ppc-item-options">${options.map((o) => `<span class="ppc-item-option">${esc(o)}</span>`).join("")}</div>` : ""}${itemProperties(seg)}${itemDiscount(seg)}
    </div>
    <div class="ppc-item-footer">
      <div class="ppc-qty">
        <button type="button" class="ppc-qty-btn" data-ppc-step="-1"><span class="ppc-sr-only">Decrease quantity for ${label}</span>${MINUS_ICON}</button>
        <input class="ppc-qty-input" type="number" inputmode="numeric" min="0" step="1" max="${quantityMax(cart, seg.variant.id) + seg.qty}" value="${seg.qty}" aria-label="Quantity for ${label}" data-ppc-qty>
        <button type="button" class="ppc-qty-btn" data-ppc-step="1"><span class="ppc-sr-only">Increase quantity for ${label}</span>${PLUS_ICON}</button>
      </div>
      <button type="button" class="ppc-remove" data-ppc-remove aria-label="Remove ${label}">Remove</button>
    </div>
  </div>
</div>`;
}

/** Variant picked by default in an upsell card: same size as the first line of the cart (Rebuy does the same). */
function defaultUpsellVariant(product: Product, cart: CartState) {
  const first = segments(cart)[0];
  const same = first && product.variants.find((v) => v.available && v.options.join("|") === first.variant.options.join("|"));
  return same ?? product.variants.find((v) => v.available) ?? product.variants[0];
}

function upsellCard(product: Product, cart: CartState) {
  const picked = defaultUpsellVariant(product, cart);
  const image = product.images[0];
  const { color } = nameParts(product);
  const price = variantPrice(picked);
  const compareAt = variantCompareAt(picked);
  const save = savePercent(picked);
  const options = product.variants
    .filter((v) => v.available)
    .map((v) => {
      const text = [sizeLabel(v), color].filter(Boolean).join(" / ") || v.title;
      return `<option value="${v.id}" data-price="${formatMoney(variantPrice(v))}" data-compare="${(variantCompareAt(v) ?? 0) > variantPrice(v) ? formatMoney(variantCompareAt(v)!) : ""}"${v.id === picked.id ? " selected" : ""}>${esc(text)}</option>`;
    })
    .join("");
  return `<div class="ppc-card">
  <a href="/products/${product.handle}" class="ppc-card-media" tabindex="-1" aria-hidden="true">${
    image ? `<img src="${image.src}" alt="${esc(image.alt || product.title)}" width="${image.width}" height="${image.height}" loading="lazy" sizes="150px">` : ""
  }${save ? `<span class="ppc-card-badge">Save ${save}%</span>` : ""}</a>
  <a href="/products/${product.handle}" class="ppc-card-title">${esc(product.title)}</a>
  <select class="ppc-card-select" aria-label="Size for ${esc(product.title)}" data-ppc-variant>${options}</select>
  <div class="ppc-card-price" data-ppc-card-price><span>${formatMoney(price)}</span>${compareAt && compareAt > price ? `<s>${formatMoney(compareAt)}</s>` : ""}</div>
  <button type="button" class="ppc-card-add" data-ppc-add><span>Add to cart</span></button>
</div>`;
}

export function upsells(cart: CartState) {
  const list = upsellProducts(cart);
  if (!list.length) return "";
  return `<div class="ppc-recs" data-ppc-recs>
  <h3 class="ppc-recs-title">${UPSELL_HEADING}</h3>
  <div class="ppc-carousel" data-ppc-carousel>
    <div class="ppc-track" data-ppc-track>${list.map((p) => upsellCard(p, cart)).join("")}</div>
    <button type="button" class="ppc-arrow ppc-arrow--prev" data-ppc-arrow="-1" aria-label="Previous">${ARROW_ICON("prev")}</button>
    <button type="button" class="ppc-arrow ppc-arrow--next" data-ppc-arrow="1" aria-label="Next">${ARROW_ICON("next")}</button>
  </div>
</div>`;
}

function totalsRows(cart: CartState) {
  const { original, total, discount } = cartTotals(cart);
  const reached = total >= FREE_SHIPPING_THRESHOLD;
  return `<div class="ppc-totals">
    <div class="ppc-row"><p>Subtotal:</p><p>${formatMoney(original)}</p></div>${
      discount > 0 ? `\n    <div class="ppc-row ppc-row--discount"><p>${DISCOUNT_TITLE}:</p><p>- ${formatMoney(discount)}</p></div>` : ""
    }
    <div class="ppc-row ppc-row--shipping"><p>Shipping:</p><p>${reached ? "FREE" : "Calculated at checkout"}</p></div>
  </div>`;
}

const checkoutButton = (total: number) =>
  `<button type="submit" name="checkout" class="ppc-checkout">Checkout - ${formatMoney(total)}</button>`;

function emptyState(asPage: boolean) {
  const tag = asPage ? "h1" : "h2";
  return `<div class="ppc-empty"><div class="ppc-empty-inner"><${tag} class="ppc-empty-title">${EMPTY_TITLE}</${tag}><a class="ppc-btn" href="${EMPTY_BUTTON.href}">${EMPTY_BUTTON.label}</a></div></div>`;
}

/** Content of `.ppc-inner` (what pepper-cart.js swaps after a cart change). */
export function drawerInner(cart: CartState) {
  const { segs, total, count } = cartTotals(cart);
  const head = `<div class="ppc-head"><h2 class="ppc-heading">Cart</h2><button type="button" class="ppc-close" data-ppc-close aria-label="Close cart">${CLOSE_ICON}</button></div>`;
  if (!count) return `${head}${emptyState(false)}`;
  return `${head}
${shippingBar(total)}
<div class="ppc-content"><div class="ppc-items">${segs.map((s, i) => lineItem(cart, s, i)).join("\n")}</div></div>
${upsells(cart)}
<div class="ppc-foot">
  ${totalsRows(cart)}
  <form action="/cart" method="POST" class="ppc-ctas">${checkoutButton(total)}<a href="/cart" class="ppc-secondary">View cart</a></form>
</div>`;
}

/** Full drawer section, as the layout prints it and `?section_id=` / add.js `sections` return it. */
export function renderPepperCartDrawer(cart: CartState) {
  const { count } = cartTotals(cart);
  return `<div id="shopify-section-${PPC_DRAWER_SECTION_ID}" class="shopify-section shopify-section-group-overlay-group"><div id="cart-drawer" class="ppc ppc-drawer${count ? "" : " is-empty"}" data-ppc-root="drawer" data-section-id="${PPC_DRAWER_SECTION_ID}" ${LABELS} role="dialog" aria-modal="true" aria-label="Cart" aria-hidden="true">
<div class="ppc-overlay" data-ppc-close></div>
<div class="ppc-inner" tabindex="-1">${drawerInner(cart)}</div>
</div></div>`;
}

/** /cart main section: the drawer's components laid out as a page (items + sticky summary, upsells band). */
export function renderPepperCartPage(cart: CartState) {
  const { segs, total, count } = cartTotals(cart);
  const body = !count
    ? emptyState(true)
    : `<div class="ppc-page-head"><h1 class="ppc-page-title">Cart</h1><p class="ppc-page-count">${count} ${count === 1 ? "item" : "items"}</p></div>
  <div class="ppc-page-grid">
    <div class="ppc-page-main">${shippingBar(total)}<div class="ppc-items">${segs.map((s, i) => lineItem(cart, s, i)).join("\n")}</div></div>
    <aside class="ppc-page-summary">
      <form action="/cart" method="POST" class="ppc-summary-form">
        ${totalsRows(cart)}
        <div class="ppc-row ppc-row--total"><p>Total:</p><p>${formatMoney(total)} GBP</p></div>
        <p class="ppc-tax">Tax included and shipping calculated at checkout</p>
        <label class="ppc-note"><span>Order note</span><textarea name="note" rows="3" data-ppc-note>${esc(cart.note)}</textarea></label>
        <div class="ppc-ctas">${checkoutButton(total)}<a href="${EMPTY_BUTTON.href}" class="ppc-secondary">${EMPTY_BUTTON.label}</a></div>
      </form>
      <div class="ppc-accept">${fragment("page-we-accept.html")}</div>
    </aside>
  </div>
  ${upsells(cart)}`;
  return `<section id="shopify-section-${PPC_MAIN_SECTION_ID}" class="shopify-section shopify-section--main-cart"><div class="ppc ppc-page${count ? "" : " is-empty"}" data-ppc-root="page" data-section-id="${PPC_MAIN_SECTION_ID}" ${LABELS}><div class="ppc-page-inner">${body}</div></div></section>`;
}
