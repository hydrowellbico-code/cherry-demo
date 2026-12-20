import { readDataFile } from "@/lib/files";
import {
  FREE_SHIPPING_THRESHOLD,
  cartTotals,
  featuredImage,
  formatMoney,
  parseCartCookieHeader,
  quantityMax,
  segmentPrices,
  upsellProducts,
  variantCompareAt,
  variantPrice,
  type CartSegment,
  type CartState,
} from "@/lib/cart";
import { readSection } from "@/lib/sections";
import { savePercent, type Product } from "@/lib/products";
import { registerSectionRenderer, type SectionRequest } from "./registry";
import { renderPepperCartDrawer, renderPepperCartPage } from "./pepper-cart";

/**
 * Cart markup for the current cookie state, reproducing the original Impact/Kopstorm Liquid output
 * (reference/states/cart-drawer*.html, cart-page-with-items.html): cart drawer section, /cart main section
 * and the header count bubble.
 */
export const CART_DRAWER_SECTION_ID = "sections--24815511634257__cart-drawer";
export const CART_MAIN_SECTION_ID = "template--24815514386769__main";

const fragment = (name: string) => readDataFile(`cart/${name}`);

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const img = (src: string | null, widths: number[]) =>
  src ? { src, srcset: widths.map((w) => `${src} ${w}w`).join(", ") } : { src: "", srcset: "" };

const DISCOUNT_ICON = `<svg role="presentation" fill="none" focusable="false" stroke-width="1.5" width="14" height="13" class="icon icon-discount" viewBox="0 0 14 13">
        <path d="M7.25 11.383a1.74 1.74 0 0 0 2.195.105c.478-.35.957-.722 1.39-1.155.433-.433.804-.912 1.154-1.39.486-.662.45-1.588-.104-2.195a65.945 65.945 0 0 0-4.97-4.896 1.588 1.588 0 0 0-.75-.377c-1.017-.197-3.552-.613-4.177.012-.625.624-.208 3.16-.011 4.176.055.28.186.537.376.75a65.976 65.976 0 0 0 4.896 4.97Z" fill="none" stroke="currentColor"></path>
        <path d="M5.729 5.227a1.036 1.036 0 1 0-1.466-1.466 1.036 1.036 0 0 0 1.466 1.466Z" fill="currentColor"></path>
      </svg>`;

const PILL_LOADER = `<pill-loader class="pill-loader">
      <div class="loader-dots">
        <span></span>
        <span></span>
        <span></span>
      </div>

      <svg class="loader-checkmark" fill="none" width="9" height="8" viewBox="0 0 9 8">
        <path d="M1 3.5 3.3 6 8 1" stroke="currentColor" stroke-width="2"></path>
      </svg>
    </pill-loader>`;

const CLOSE_ICON = `<svg role="presentation" stroke-width="2" focusable="false" width="24" height="24" class="icon icon-close" viewBox="0 0 24 24">
        <path d="M17.658 6.343 6.344 17.657M17.658 17.657 6.344 6.343" stroke="currentColor"></path>
      </svg>`;

const BUTTON_LOADER = `<span class="button__loader">
        <span></span>
        <span></span>
        <span></span>
      </span>`;

/** Kopstorm's button inner: label + "- £total" (only visible in the drawer). */
const priceButtonInner = (label: string, total: number) => `<div>${label}<div class="onlyatcdrawer">
    <span class="buttonprice">-</span>
               <b class="">${formatMoney(total)}</b>
      </div>

  </div>${BUTTON_LOADER}`;

export function freeShippingBar(total: number) {
  const reached = total >= FREE_SHIPPING_THRESHOLD;
  const message = reached
    ? "You are eligible for free shipping."
    : `Spend <span class="bold text-accent">${formatMoney(FREE_SHIPPING_THRESHOLD - total)}</span> more and get free shipping!`;
  const progress = Math.min(1, total / FREE_SHIPPING_THRESHOLD);
  return `<free-shipping-bar class="free-shipping-bar" threshold="${FREE_SHIPPING_THRESHOLD}" total-price="${total}" reached-message="You are eligible for free shipping." unreached-message="Spend {{ remaining_amount }} more and get free shipping!"><span>${message}</span>

    <progress-bar class="progress-bar" role="progressbar" aria-valuemin="0" style="--progress: ${progress};" aria-valuemax="${FREE_SHIPPING_THRESHOLD}" aria-valuenow="${total}"></progress-bar>
  </free-shipping-bar>`;
}

const lineTitle = (seg: CartSegment) => `${seg.product.title} - ${seg.variant.title}`;

function linePriceList(seg: CartSegment) {
  const { price, final } = segmentPrices(seg);
  const compareAt = variantCompareAt(seg.variant);
  const sale =
    final < price
      ? `<sale-price class="text-on-sale">
      <span class="sr-only">Sale price</span>${formatMoney(final)}</sale-price><compare-at-price class="text-subdued line-through">
        <span class="sr-only">Regular price</span>${formatMoney(price)}</compare-at-price>`
      : `<sale-price class="text-subdued">
      <span class="sr-only">Sale price</span>${formatMoney(final)}</sale-price>`;
  const extra =
    compareAt && compareAt > price
      ? `<compare-at-price class="text-subdued line-through">${formatMoney(compareAt)}</compare-at-price>`
      : "";
  return `<price-list class="price-list  ">${sale}${extra}</price-list>`;
}

function lineProperties(seg: CartSegment) {
  return Object.entries(seg.line.properties)
    .filter(([k, v]) => v && !k.startsWith("_"))
    .map(([k, v]) => `<p class="text-sm text-subdued">${esc(k)}: ${esc(v)}</p>`)
    .join("");
}

function lineBadges(seg: CartSegment) {
  const { discount, hasAllocation } = segmentPrices(seg);
  if (!hasAllocation) return "";
  return `<ul class="contents" role="list"><li class="badge">${DISCOUNT_ICON}Buy 1, Get 1 FREE  (-${formatMoney(discount)})
          </li></ul>`;
}

const quantityInput = (cart: CartState, seg: CartSegment) =>
  `<input class="quantity-input" type="number" is="quantity-input" inputmode="numeric" min="1" step="1" max="${quantityMax(cart, seg.variant.id)}" data-line-key="${seg.key}" aria-label="Change quantity" value="${seg.qty}">`;

const removeLink = (seg: CartSegment) =>
  `<a href="/cart/change?id=${seg.key}&amp;quantity=0" class="link" aria-label="Remove ${esc(lineTitle(seg))}">Remove</a>`;

/** `<line-item>` as the drawer prints it (`withActions`) or as the /cart table's first cell. */
function lineItem(cart: CartState, seg: CartSegment, withActions: boolean) {
  const image = featuredImage(seg.product, seg.variant);
  const { src, srcset } = img(image.src, [80, 96, 160, 192]);
  const url = `/products/${seg.product.handle}?variant=${seg.variant.id}`;
  const actions = withActions
    ? `<div class="line-item__actions text-subdued hidden sm:block">
      <line-item-quantity class="v-stack gap-2">
        ${quantityInput(cart, seg)}

        <span class="text-xs text-center">
          ${removeLink(seg)}
        </span>
      </line-item-quantity>
    </div>`
    : "";
  return `<line-item class="line-item"><div class="line-item__media-wrapper"><img src="${src}" alt="" srcset="${srcset}" width="${image.width}" height="${image.height}" loading="lazy" sizes="(max-width: 740px) 80px, 96px" class="line-item__media rounded-xs">${PILL_LOADER}
    </div><div class="line-item__info">
    <div class="v-stack gap-0.5"><a href="${url}" class="bold">
          <span class="reversed-link hover:show">${esc(seg.product.title)}</span>
        </a>${linePriceList(seg)}</div><p class="text-sm text-subdued">${esc(seg.variant.title)}</p>${lineProperties(seg)}<div class="text-sm text-subdued sm:hidden"><line-item-quantity class="h-stack justify-center gap-3">
          ${quantityInput(cart, seg)}

          <span class="text-xs">
            ${removeLink(seg)}
          </span>
        </line-item-quantity></div>${lineBadges(seg)}</div>${actions}</line-item>`;
}

function upsellCard(product: Product, index: number, cartTotal: number) {
  const variant = product.variants.find((v) => v.available) ?? product.variants[0];
  const image = img(product.images[0]?.src ?? null, [64, 128, 80, 160]);
  const price = variantPrice(variant);
  const compareAt = variantCompareAt(variant);
  const onSale = !!compareAt && compareAt > price;
  const save = savePercent(variant);
  const drawerId = `quick-buy-horizontal-${CART_DRAWER_SECTION_ID}-${product.id}`;
  const prices = onSale
    ? `<sale-price class="text-on-sale text-sm">
        <span class="sr-only">Sale price</span>${formatMoney(price)}</sale-price>

      <compare-at-price class="text-subdued text-sm line-through">
        <span class="sr-only">Regular price</span>${formatMoney(compareAt)}</compare-at-price>`
    : `<sale-price class="text-subdued text-sm">
        <span class="sr-only">Sale price</span>${formatMoney(price)}</sale-price>`;
  return `<div class="horizontal-product  rounded-xs snap-start bg-custom" style="--background: 255 255 255;"><div class="image-wrap">
    ${save ? `\n    <div class="yellow-badge">Save ${save}%</div>\n    ` : "\n    \n    "}
<img src="${image.src}" alt="${esc(product.title)}" srcset="${image.srcset}" width="${product.images[0]?.width ?? 3000}" height="${product.images[0]?.height ?? 3750}"${index > 1 ? ' loading="lazy"' : ""} sizes="(max-width: 740px) 64px, 80px" class="horizontal-product__image rounded-xs"></div><div class="horizontal-product__info">
    <div class="v-stack gap-0.5"><a href="/products/${product.handle}" data-instant="" class="text-sm bold">
          <span class="reversed-link hover:show">${esc(product.title)}</span>
        </a><price-list class="price-list  ">${prices}</price-list></div><div class="horizontal-product__cta">
<button type="button" class="button button--sm button--subdued" aria-controls="${drawerId}" aria-expanded="false" is="custom-button">${priceButtonInner("+ Add", cartTotal)}</button><quick-buy-drawer id="${drawerId}" header-bordered open-from="bottom" handle="${product.handle}?variant=${variant.id}" role="region" aria-live="polite" class="quick-buy-drawer drawer"></quick-buy-drawer></div></div>
</div>
`;
}

function recommendations(cart: CartState, total: number) {
  const upsells = upsellProducts(cart);
  if (!upsells.length) return "";
  return `<div class="cart-drawer__recommendations">
            <div class="v-stack gap-2.5 sm:gap-4"><div class="h-stack justify-between gap-4"><p class="h6">Trending this month</p>
                </div><scroll-carousel selector=".horizontal-product" id="cart-drawer-recommendations" class="horizontal-product-list-carousel scroll-area bleed">
                  <div class="horizontal-product-list divide-x">${upsells.map((p, i) => upsellCard(p, i, total)).join("")}</div>
                </scroll-carousel></div>
          </div>`;
}

const EMPTY_DRAWER = () => readSection("_group__cart-drawer.html");

/** Full cart drawer section (wrapper div included), as `?section_id=` and add.js `sections` return it. */
export function renderCartDrawer(cart: CartState) {
  const { segs, total, compareAt, count } = cartTotals(cart);
  if (!count) return EMPTY_DRAWER();
  const savings = compareAt - total;
  const totals = `
          <div class="subtotalrow h-stack gap-4 justify-between bigger-font">
          <span class="">Discount</span>
          <span class="">              ${formatMoney(savings)}</span>
          </div>

          <div class="totalcart h-stack gap-4 justify-between bigger-font">
             <b class="">Total</b>
            <div class="pricewrap">
              ${compareAt > total ? `<span class="compared">${formatMoney(compareAt)}</span>` : ""}
             <b class="">${formatMoney(total)}</b>
            </div>
          </div>
`;
  return `<div id="shopify-section-${CART_DRAWER_SECTION_ID}" class="shopify-section shopify-section-group-overlay-group">




<cart-drawer  class="cart-drawer drawer drawer--lg" id="cart-drawer"><div class="cart-drawer__inner">
      <div class="cart-drawer__top">
        <div class="carthero h-stack items-center justify-between">
          <div class="h-stack grow gap-2 sm:gap-2.5">
            <p class="h5">Cart</p>
            <cart-count class="count-bubble count-bubble--md">${count}</cart-count>
          </div>

          <button type="button" is="close-button" class="drawer__close-icon">
            <span class="sr-only">Close</span>${CLOSE_ICON}</button>
        </div>${freeShippingBar(total)}</div>

      <div class="cartscroll v-stack gap-6 sm:gap-8">
        <div class="cart-drawer__line-items">
${segs.map((s) => `\n${lineItem(cart, s, true)}`).join("\n")}${recommendations(cart, total)}</div>


      </div>
    </div>

    <div class="v-stack gap-4 sm:gap-6" slot="footer">
      <div class="v-stack gap-1">








${savings > 0 ? totals : totals.replace(/<div class="subtotalrow[\s\S]*?<\/div>\n/, "")}


</div>

      <form action="/cart" method="POST" class="buy-buttons buy-buttons--compact">
<button type="submit" class="button button--xl" name="checkout" is="custom-button">${priceButtonInner("Checkout", total)}</button></form>



        ${fragment("drawer-payment-icons.html")}


    </div></cart-drawer>


</div>`;
}

/** Header `<cart-count>` bubble for the current count (the captured header has the empty-cart one). */
export function patchHeaderCount(headerHtml: string, cart: CartState) {
  const { count } = cartTotals(cart);
  if (!count) return headerHtml;
  return headerHtml.replace(
    /<cart-count class="count-bubble opacity-0">\s*<span class="sr-only">0 items<\/span>\s*<span aria-hidden="true">0<\/span>\s*<\/cart-count>/,
    `<cart-count class="count-bubble">
                  <span class="sr-only">${count} ${count === 1 ? "item" : "items"}</span>
                  <span aria-hidden="true">${count}</span>
                </cart-count>`,
  );
}

/** /cart main section: captured empty state, or the order-summary table + recap for a filled cart. */
export function renderCartMain(cart: CartState) {
  const { segs, total, count } = cartTotals(cart);
  if (!count) return readSection("cart__04_main.html");
  const rows = segs
    .map(
      (seg) => `

                  <tr>
                    <td>

${lineItem(cart, seg, false)}</td>

                    <td class="hidden align-center text-center text-subdued sm:table-cell">
                      <line-item-quantity class="v-stack justify-center gap-2">
                        ${quantityInput(cart, seg)}

                        <span class="text-xs">
                          ${removeLink(seg)}
                        </span>
                      </line-item-quantity>
                    </td>

                    <td class="hidden align-center text-subdued text-end sm:table-cell">${formatMoney(segmentPrices(seg).final * seg.qty)}</td>
                  </tr>`,
    )
    .join("");
  return `<section id="shopify-section-${CART_MAIN_SECTION_ID}" class="shopify-section shopify-section--main-cart"><div class="container"><div class="page-spacer">
      <div class="cart">
        <div class="cart-header">
          <h1 class="h2">Cart</h1>${freeShippingBar(total)}</div>

        <div class="cart-order">
          <div class="cart-order__summary"><table class="order-summary">
              <thead class="order-summary__header">
                <tr>
                  <th>Product</th>
                  <th class="w-0">Quantity</th>
                  <th class="text-end">Total</th>
                </tr>
              </thead>

              <tbody class="order-summary__body">${rows}</tbody>
            </table>${fragment("page-estimate-shipping.html").replace("{{TOTAL}}", formatMoney(total))}</div>

          <safe-sticky class="cart-order__recap v-stack gap-6">
            <form action="/cart" method="POST" class="cart-form rounded"><div class="cart-form__totals v-stack gap-2"><div class="h-stack gap-4 justify-between">
                        <span class="text-subdued">Subtotal</span>
                        <span class="text-subdued">${formatMoney(total)}</span>
                      </div>



                      <div class="h-stack gap-4 justify-between">
                        <span class="h5">Total</span>
                        <span class="h5">${formatMoney(total)} GBP</span>
                      </div><span class="text-subdued text-sm">Tax included and shipping calculated at checkout</span></div><cart-note class="cart-form__note block"><div class="form-control"><textarea id="input-${CART_MAIN_SECTION_ID}--note" class="textarea is-floating" is="resizable-textarea" name="note" placeholder=" " rows="3">${esc(cart.note)}</textarea><label for="input-${CART_MAIN_SECTION_ID}--note" class="floating-label">Order note</label></div></cart-note>
<button type="submit" class="button button--xl w-full" name="checkout" is="custom-button"><div>
    <div class="text-with-icon justify-center">${fragment("page-lock-icon.html")}<span>Checkout</span>
    </div><div class="onlyatcdrawer">
    <span class="buttonprice">-</span>
               <b class="">${formatMoney(total)}</b>
      </div>

  </div>${BUTTON_LOADER}</button></form>${fragment("page-we-accept.html")}</safe-sticky>
        </div>
      </div>
    </div></div>

</section>`;
}

/**
 * `variant-added` section (Impact): add.js always asks for it with `sections_url=/variants/<id>`; the quick buy
 * drawer swaps its content for the section's children after a successful add
 * (reference/states/quick-add-added.json).
 */
export function renderVariantAdded(cart: CartState, variantId: number) {
  const { segs, total } = cartTotals(cart);
  const seg = segs.find((s) => s.variant.id === variantId);
  if (!seg) return null;
  const image = featuredImage(seg.product, seg.variant);
  const { src, srcset } = img(image.src, [80, 160]);
  const price = variantPrice(seg.variant);
  const compareAt = variantCompareAt(seg.variant);
  const priceList = `<price-list class="price-list  "><sale-price class="text-subdued">
      <span class="sr-only">Sale price</span>${formatMoney(price)}</sale-price>${
    compareAt && compareAt > price
      ? `<compare-at-price class="text-subdued line-through">${formatMoney(compareAt)}</compare-at-price>`
      : ""
  }</price-list>`;
  return `<div id="shopify-section-variant-added" class="shopify-section"><div class="quick-buy-drawer__info"><div class="banner banner--success  justify-center"><svg role="presentation" focusable="false" stroke-width="2" width="18" height="18" class="offset-icon icon icon-success" style="--icon-height: 18px" viewBox="0 0 18 18">
        <path d="M0 9C0 4.02944 4.02944 0 9 0C13.9706 0 18 4.02944 18 9C18 13.9706 13.9706 18 9 18C4.02944 18 0 13.9706 0 9Z" fill="currentColor"></path>
        <path d="M5 8.8L7.62937 11.6L13 6" stroke="#ffffff" fill="none"></path>
      </svg>Added to your cart!</div><div class="quick-buy-drawer__variant text-start h-stack gap-6"><img src="${src}" alt="${esc(seg.product.title)}" srcset="${srcset}" width="${image.width}" height="${image.height}" loading="lazy" sizes="80px" class="quick-buy-drawer__media rounded-xs"><div class="v-stack gap-1">
      <div class="v-stack gap-0.5">
        <a href="/products/${seg.product.handle}?variant=${seg.variant.id}" class="bold justify-self-start">${esc(seg.product.title)}</a>${priceList}</div><p class="text-sm text-subdued">${esc(seg.variant.title)}</p></div>
  </div>

  <form action="/cart" method="post" class="buy-buttons buy-buttons--compact">
<a class="button button--secondary" href="/cart">View cart</a>
<button type="submit" class="button" name="checkout" is="custom-button">${priceButtonInner("Checkout", total)}</button></form>
</div></div>`;
}

/** Cart section renderer (keyed registration: HMR replaces it instead of stacking stale copies). */
function renderCartSection(req: SectionRequest): string | null {
  if (req.type === "variant-added") {
    const variantId = Number(req.path.match(/^\/variants\/(\d+)/)?.[1] ?? req.searchParams.get("variant"));
    return renderVariantAdded(parseCartCookieHeader(req.cookieHeader), variantId);
  }
  // the Pepper-style cart (render/pepper-cart.ts) replaces Impact's drawer and /cart main section; the Impact
  // markup functions above stay available (renderCartDrawer / renderCartMain) for reference and diffing
  if (req.type === "cart-drawer") return renderPepperCartDrawer(parseCartCookieHeader(req.cookieHeader));
  if (req.type === "main" && req.path.replace(/\/$/, "") === "/cart")
    return renderPepperCartPage(parseCartCookieHeader(req.cookieHeader));
  return null;
}

registerSectionRenderer(renderCartSection, "cart");
