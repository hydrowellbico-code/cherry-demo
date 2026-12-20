import { getProduct, products, type Product, type Variant } from "@/lib/products";

/**
 * Local "mini Shopify" cart. State lives in the `cherry_cart` cookie (underlying lines, newest first);
 * everything Shopify computes (line splitting by discount allocation, BOGO, totals, keys) is derived here.
 */
export const CART_COOKIE = "cherry_cart";
export const FREE_SHIPPING_THRESHOLD = 7990;
const DISCOUNT_TITLE = "Buy 1, Get 1 FREE ";

export type StoredLine = { uid: string; variantId: number; qty: number; properties: Record<string, string> };
export type CartState = { token: string; note: string; attributes: Record<string, string>; lines: StoredLine[] };

type Kind = "plain" | "buy" | "free";

/** One displayed line (a stored line split by its discount allocations, like Shopify does for the BOGO). */
export type CartSegment = {
  key: string;
  kind: Kind;
  qty: number;
  line: StoredLine;
  product: Product;
  variant: Variant;
};

export type CartItemJson = ReturnType<typeof itemJson>;
export type CartJson = ReturnType<typeof cartJson>;

const pence = (pounds: number) => Math.round(pounds * 100);
export const variantPrice = (v: Variant) => pence(v.price);
export const variantCompareAt = (v: Variant) => (v.compareAtPrice ? pence(v.compareAtPrice) : null);

/** Shopify money format `£{{amount}}`. */
export function formatMoney(cents: number) {
  const [whole, dec] = (Math.abs(cents) / 100).toFixed(2).split(".");
  return `${cents < 0 ? "-" : ""}£${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${dec}`;
}

/** Stable 32-hex-char hash of a string (line keys; stands in for Shopify's md5, no node:crypto so it runs in the browser). */
const md5 = (s: string) => {
  let out = "";
  for (let seed = 0; seed < 4; seed++) {
    let h = 0x811c9dc5 ^ (seed * 0x9e3779b1);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out;
};
const randomHex = (bytes: number) => Array.from({ length: bytes }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");
const newToken = () => `${randomHex(12)}?key=${randomHex(16)}`;

export function emptyCart(): CartState {
  return { token: newToken(), note: "", attributes: {}, lines: [] };
}

export function findVariant(variantId: number): { product: Product; variant: Variant } | null {
  for (const product of products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

/** Cart from a whole Cookie header. */
export function parseCartCookieHeader(header: string | undefined | null): CartState {
  const match = (header ?? "").split(/;\s*/).find((c) => c.startsWith(`${CART_COOKIE}=`));
  return parseCart(match?.slice(CART_COOKIE.length + 1));
}

/** Parses the cookie value (URI-encoded or already decoded) into a cart, dropping unknown variants. */
export function parseCart(raw: string | undefined | null): CartState {
  if (!raw) return emptyCart();
  try {
    let value = raw;
    // tolerate one or two levels of URI encoding (cookie header vs. already-decoded cookie store value)
    for (let i = 0; i < 2 && !value.startsWith("{"); i++) value = decodeURIComponent(value);
    const data = JSON.parse(value) as Partial<CartState>;
    const lines = Array.isArray(data.lines)
      ? data.lines.filter(
          (l): l is StoredLine =>
            !!l && typeof l.variantId === "number" && typeof l.qty === "number" && l.qty > 0 && !!findVariant(l.variantId),
        )
      : [];
    return {
      token: typeof data.token === "string" ? data.token : newToken(),
      note: typeof data.note === "string" ? data.note : "",
      attributes: data.attributes && typeof data.attributes === "object" ? data.attributes : {},
      lines: lines.map((l) => ({ ...l, uid: l.uid || randomHex(6), properties: l.properties ?? {} })),
    };
  } catch {
    return emptyCart();
  }
}

/** Raw JSON: Next's `response.cookies.set` URI-encodes it. */
export const serializeCart = (cart: CartState) => JSON.stringify(cart);

/** Cookie header carrying this cart, for rendering sections against a state that is not yet in the request. */
export const cartCookieHeader = (cart: CartState) => `${CART_COOKIE}=${encodeURIComponent(serializeCart(cart))}`;

const sameProps = (a: Record<string, string>, b: Record<string, string>) => JSON.stringify(a) === JSON.stringify(b);

/** Adds a variant: same variant + properties increments the existing line, otherwise a new line goes on top. */
export function addLine(cart: CartState, variantId: number, qty: number, properties: Record<string, string> = {}) {
  const existing = cart.lines.find((l) => l.variantId === variantId && sameProps(l.properties, properties));
  if (existing) existing.qty += qty;
  else cart.lines.unshift({ uid: randomHex(6), variantId, qty, properties });
  return existing ?? cart.lines[0];
}

/**
 * Splits the stored lines into displayed segments. Automatic discount "Buy 1, Get 1 FREE": for every
 * 2 units one unit is free — the cheapest units (earliest in cart order on ties) are the "get" side, the
 * most expensive remaining units (latest on ties) the "buy" side (allocation of £0.00). A line whose units
 * fall in different groups is split in the order plain, buy, free — as in the captured states.
 */
export function segments(cart: CartState): CartSegment[] {
  type Unit = { lineIndex: number; order: number; price: number; kind: Kind };
  const units: Unit[] = [];
  const resolved = cart.lines.map((line) => findVariant(line.variantId)!);
  cart.lines.forEach((line, lineIndex) => {
    for (let i = 0; i < line.qty; i++)
      units.push({ lineIndex, order: units.length, price: variantPrice(resolved[lineIndex].variant), kind: "plain" });
  });
  const free = Math.floor(units.length / 2);
  [...units].sort((a, b) => a.price - b.price || a.order - b.order).slice(0, free).forEach((u) => (u.kind = "free"));
  units
    .filter((u) => u.kind === "plain")
    .sort((a, b) => b.price - a.price || b.order - a.order)
    .slice(0, free)
    .forEach((u) => (u.kind = "buy"));

  const out: CartSegment[] = [];
  cart.lines.forEach((line, lineIndex) => {
    const { product, variant } = resolved[lineIndex];
    for (const kind of ["plain", "buy", "free"] as Kind[]) {
      const qty = units.filter((u) => u.lineIndex === lineIndex && u.kind === kind).length;
      if (qty) out.push({ key: `${line.variantId}:${md5(`${line.uid}:${kind}`)}`, kind, qty, line, product, variant });
    }
  });
  return out;
}

/** Applies a cart/change by line key (or variant id, or 1-based line index). Returns false if no such line. */
export function changeLine(cart: CartState, ref: { id?: string | number; line?: number }, quantity: number) {
  const segs = segments(cart);
  let seg: CartSegment | undefined;
  if (ref.line) seg = segs[ref.line - 1];
  else if (ref.id != null) {
    const id = String(ref.id);
    seg = id.includes(":") ? segs.find((s) => s.key === id) : segs.find((s) => String(s.variant.id) === id);
  }
  if (!seg) return false;
  const line = seg.line;
  line.qty = Math.max(0, line.qty - seg.qty + Math.max(0, quantity));
  cart.lines = cart.lines.filter((l) => l.qty > 0);
  return true;
}

/** Sets the total quantity of a variant (cart/update `updates`). */
export function setVariantQuantity(cart: CartState, variantId: number, quantity: number) {
  const lines = cart.lines.filter((l) => l.variantId === variantId);
  if (!lines.length) {
    if (quantity > 0) addLine(cart, variantId, quantity);
    return;
  }
  lines[0].qty = Math.max(0, quantity);
  cart.lines = cart.lines.filter((l) => l.qty > 0 && (l === lines[0] || !lines.includes(l)));
}

/** Stock shown in the quantity input `max` (captured values for the variants seen live, stable fallback otherwise). */
const STOCK: Record<number, number> = { 50642332713297: 83, 50647517888849: 119 };
export function quantityMax(cart: CartState, variantId: number) {
  const stock = STOCK[variantId] ?? 60 + (variantId % 61);
  const inCart = cart.lines.filter((l) => l.variantId === variantId).reduce((s, l) => s + l.qty, 0);
  return Math.max(1, stock - inCart);
}

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

export const featuredImage = (product: Product, variant: Variant) => {
  const src = variant.image ?? product.images[0]?.src ?? null;
  const img = product.images.find((i) => i.src === src) ?? product.images[0];
  return { src, width: img?.width ?? 3000, height: img?.height ?? 3750, alt: img?.alt ?? product.title };
};

const discountApplication = {
  type: "automatic",
  key: "cf213faf-de05-4640-acaf-d93989279e6c",
  title: DISCOUNT_TITLE,
  description: null,
  value: "100.0",
  value_type: "percentage",
  allocation_method: "each",
  target_selection: "entitled",
  target_type: "line_item",
};

export const segmentPrices = (seg: CartSegment) => {
  const price = variantPrice(seg.variant);
  const final = seg.kind === "free" ? 0 : price;
  return { price, final, discount: (price - final) * seg.qty, hasAllocation: seg.kind !== "plain" };
};

export function itemJson(seg: CartSegment, totalAllocated: number) {
  const { product, variant } = seg;
  const { price, final, discount, hasAllocation } = segmentPrices(seg);
  const img = featuredImage(product, variant);
  const title = `${product.title} - ${variant.title}`;
  const optionsWithValues = product.options.map((o, i) => ({ name: o.name, value: variant.options[i] }));
  return {
    id: variant.id,
    properties: seg.line.properties,
    quantity: seg.qty,
    variant_id: variant.id,
    key: seg.key,
    title,
    price,
    original_price: price,
    presentment_price: price / 100,
    discounted_price: final,
    line_price: final * seg.qty,
    original_line_price: price * seg.qty,
    total_discount: discount,
    discounts: hasAllocation ? [{ amount: discount, title: DISCOUNT_TITLE }] : [],
    sku: (variant as Variant & { sku?: string }).sku ?? "",
    grams: 127,
    vendor: "Cherry",
    taxable: true,
    product_id: product.id,
    product_has_only_default_variant: product.variants.length === 1 && variant.title === "Default Title",
    gift_card: false,
    final_price: final,
    final_line_price: final * seg.qty,
    url: `/products/${product.handle}?variant=${variant.id}`,
    featured_image: img.src
      ? { aspect_ratio: img.width / img.height, alt: product.title, height: img.height, url: img.src, width: img.width }
      : null,
    image: img.src,
    handle: product.handle,
    requires_shipping: true,
    product_type: product.type ?? "",
    product_title: product.title,
    product_description: stripHtml(product.bodyHtml ?? ""),
    variant_title: variant.title === "Default Title" ? null : variant.title,
    variant_options: variant.options,
    options_with_values: optionsWithValues,
    line_level_discount_allocations: hasAllocation
      ? [{ amount: discount, discount_application: { ...discountApplication, total_allocated_amount: totalAllocated } }]
      : [],
    line_level_total_discount: discount,
    quantity_rule: { min: 1, max: null, increment: 1 },
    has_components: false,
  };
}

/** Totals shared by cart.js and the rendered drawer/page. */
export function cartTotals(cart: CartState) {
  const segs = segments(cart);
  const original = segs.reduce((s, x) => s + segmentPrices(x).price * x.qty, 0);
  const total = segs.reduce((s, x) => s + segmentPrices(x).final * x.qty, 0);
  const compareAt = segs.reduce((s, x) => s + (variantCompareAt(x.variant) ?? variantPrice(x.variant)) * x.qty, 0);
  const count = segs.reduce((s, x) => s + x.qty, 0);
  return { segs, original, total, discount: original - total, compareAt, count };
}

export function cartJson(cart: CartState) {
  const { segs, original, total, discount, count } = cartTotals(cart);
  return {
    token: cart.token,
    note: cart.note,
    attributes: cart.attributes,
    original_total_price: original,
    total_price: total,
    total_discount: discount,
    total_weight: count * 127,
    item_count: count,
    items: segs.map((s) => itemJson(s, discount)),
    requires_shipping: count > 0,
    currency: "GBP",
    items_subtotal_price: total,
    cart_level_discount_applications: [] as unknown[],
    discount_codes: [] as unknown[],
  };
}

/** "Trending this month" upsells: these products, minus the ones already in the cart. */
const UPSELLS = ["lift-up-bra-black", "lift-up-bra-ecru", "lift-up-bra-nude", "lift-up-bra-trio-3-pack"];
export function upsellProducts(cart: CartState) {
  const inCart = new Set(segments(cart).map((s) => s.product.handle));
  return UPSELLS.filter((h) => !inCart.has(h))
    .map((h) => getProduct(h))
    .filter((p): p is Product => !!p && p.variants.some((v) => v.available));
}
