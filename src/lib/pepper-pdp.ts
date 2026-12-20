import { BASE } from "@/lib/base";
import { readSection, capturedPages, type SectionRef } from "@/lib/sections";
import { getCollection, getProduct, products, type Product, type Variant } from "@/lib/products";
import { looxReviewList, type LooxReviewItem } from "@/lib/loox";

/**
 * View model of the Pepper-style product page (wearpepper.com PDP layout, Cherry content).
 * Every text comes from Cherry's captured sections / catalog; only the layout and behaviour are Pepper's.
 * Measurements of the original are in reference/pepper/*.
 */

export const BUNDLE_HANDLE = "buy-1-get-1-free-bundle";

export type Swatch = { handle: string; color: string; name: string; active: boolean };
export type StyleOption = { label: string; href: string; active: boolean };
export type Accordion = { title: string; html: string };
export type Card = {
  handle: string;
  title: string;
  image: string;
  image2: string | null;
  price: number;
  compareAt: number | null;
  variants: { id: number; title: string; available: boolean }[];
  defaultVariant: number;
  available: boolean;
};

const LINES = [
  { key: "lift", label: "Lift Up Bra", prefix: "lift-up-bra-", collection: "lift-up-bra", collectionTitle: "Lift Up Bra" },
  { key: "multiway", label: "Multiway Strapless", prefix: "multiway-strapless-bra-", collection: "multiway-strapless-bra", collectionTitle: "Multiway Strapless Bra" },
  { key: "trio", label: "Trio (3 Pack)", prefix: "lift-up-bra-trio-3-pack", collection: "bundles-sets", collectionTitle: "Bundles & Sets" },
] as const;

/** Same colour in each product line (the "Fabric" row of Pepper becomes Cherry's style switch). */
const COLOR_HANDLES: Record<string, Record<string, string>> = {
  lift: { black: "lift-up-bra-black", ecru: "lift-up-bra-ecru", nude: "lift-up-bra-nude" },
  multiway: { black: "multiway-strapless-bra-black", ecru: "multiway-strapless-bra-black-copy", nude: "multiway-strapless-bra-nude" },
};

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");

function lineOf(handle: string) {
  if (handle === "lift-up-bra-trio-3-pack") return LINES[2];
  return handle.startsWith("multiway") ? LINES[1] : LINES[0];
}

function sectionFile(handle: string, type: string): SectionRef | undefined {
  // section types are "main" or "<type>_<id>" (e.g. "faq_g6t3WQ")
  return capturedPages[`products__${handle}`]?.sections.find((s) => !s.group && (s.type === type || s.type.startsWith(`${type}_`)));
}

function mainHtml(handle: string) {
  const ref = sectionFile(handle, "main");
  return ref ? readSection(ref.file) : "";
}

/** Role of a product option in Pepper's variant picker (same rules as pepper-pdp.js `optionKind`). */
export type OptionKind = "color" | "band" | "cup" | "size" | "other";
export function optionKind(name: string): OptionKind {
  const n = name.toLowerCase();
  if (/colou?r/.test(n)) return "color";
  if (/band/.test(n)) return "band";
  if (/cup/.test(n)) return "cup";
  if (/size/.test(n)) return "size";
  return "other";
}

export function colorName(product: Product) {
  return product.title.split(" - ").slice(1).join(" - ").trim() || "";
}

function colorKey(product: Product) {
  return colorName(product).toLowerCase();
}

/** `<details>` accordions of a captured section: summary title + `.prose` content. */
function detailsBlocks(html: string): Accordion[] {
  const out: Accordion[] = [];
  for (const m of html.matchAll(/<details[\s\S]*?<summary>([\s\S]*?)<\/summary>\s*<div class="accordion__content"><div class="prose">([\s\S]*?)<\/div><\/div>\s*<\/details>/g)) {
    const title = decode(m[1].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").trim());
    if (!title) continue;
    const body = m[2].replace(/<meta[^>]*>/g, "").replace(/ data-(?:start|end|is-only-node|is-last-node)="[^"]*"/g, "");
    out.push({ title, html: body.trim() });
  }
  return out;
}

const SUBTITLES: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  const html = readSection("collections__all__06_main.html");
  for (const m of html.matchAll(/<div class="product-card-text">\s*<p>([^<]*)<\/p>/g)) {
    const handle = [...html.slice(0, m.index).matchAll(/\/products\/([a-z0-9-]+)/g)].pop()?.[1];
    if (handle && !out[handle]) out[handle] = decode(m[1].trim());
  }
  return out;
})();

/** Loox star ratings as printed on the captured product cards (data-rating / data-raters). */
const RATINGS: Record<string, { value: number; count: number }> = (() => {
  const out: Record<string, { value: number; count: number }> = {};
  const html = readSection("collections__all__06_main.html") + readSection("products__lift-up-bra-black__05_featured_collection_cmfkgk.html");
  for (const m of html.matchAll(/loox-rating" data-id="(\d+)" data-rating="([\d.]+)" data-raters="(\d+)"/g)) {
    out[m[1]] = { value: Number(m[2]), count: Number(m[3]) };
  }
  return out;
})();

export function ratingOf(product: Product) {
  // products without Loox stars show the "Rated 4.8 / 5 based on 173+ reviews" line of their main section
  return RATINGS[String(product.id)] ?? { value: 4.8, count: 173 };
}

export function cardOf(product: Product): Card {
  const v = product.variants.find((x) => x.available) ?? product.variants[0];
  return {
    handle: product.handle,
    title: product.title,
    image: product.images[0]?.src ?? "",
    image2: product.images[1]?.src ?? null,
    price: v.price,
    compareAt: v.compareAtPrice,
    variants: product.variants.map((x) => ({ id: x.id, title: x.title, available: x.available })),
    defaultVariant: v.id,
    available: product.variants.some((x) => x.available),
  };
}

export type FaqItem = { q: string; html: string };

export function faqItems(): FaqItem[] {
  const ref = sectionFile("lift-up-bra-black", "faq");
  return ref ? detailsBlocks(readSection(ref.file)).map((a) => ({ q: a.title, html: a.html })) : [];
}

export type ReviewsModel = { average: number; count: number; reviews: LooxReviewItem[] };

export function reviewsModel(product: Product): ReviewsModel {
  // "Most Relevant" (default sort of the reviews block): 4-5 star reviews first, newest first
  const reviews = looxReviewList().sort((a, b) => Number(b.rating >= 4) - Number(a.rating >= 4) || b.time - a.time);
  const r = ratingOf(product);
  return { average: r.value, count: r.count, reviews };
}

/* ------------------------------------------------------------------ "Complete Your Collection" */

/**
 * Pepper's "Goes Great With" block is a Rebuy widget (id 284944) fed by the Rebuy custom data source 286752. Its rules
 * (read on wearpepper.com/products/lift-up-bra-buff from `Rebuy.widgets[0].data.metadata`, see
 * reference/pepper/rebuy-goes-great-with.json) are evaluated in order, every matching rule adds products (exit_if_matched: false)
 * until the widget limit of 4, the viewed product and sold out products are filtered out:
 *   0. product tag `manual_goes_great_with`  -> products of the metafield custom.product_upsells
 *   5. product title contains "Bra"          -> collection 262831112275 (Pepper's underwear: no-show thongs / hiphuggers),
 *                                               Rebuy smart sort "also bought" (90 days) - matching colour came first
 *   6. product type contains "Underwear"     -> collection 261717753939 (bras)
 *  11. anything                              -> Rebuy AI `/products/recommended` (fills the remaining slots)
 * So a bra is completed with matching underwear, not with other bras.
 *
 * Cherry's catalogue (wearcherry.com and our capture) has no knickers / thongs: the same chain runs on Cherry's data:
 * the complementary collection rule finds nothing until a `knickers` / `underwear` / `briefs` collection exists, and the
 * fallback is Cherry's equivalent of Rebuy's recommendations without repeating the product itself: the same colour in
 * the other product line first (the "matching" item), then the pack, then the other colours.
 */
export const GGW_LIMIT = 4;
export const COMPLEMENTARY_COLLECTIONS = ["knickers", "underwear", "briefs", "thongs"];

export function completeYourCollection(product: Product): Product[] {
  const key = colorKey(product);
  const out: Product[] = [];
  const add = (list: Product[]) => {
    for (const p of list) {
      if (out.length >= GGW_LIMIT) return;
      if (p.handle === product.handle || out.includes(p) || !p.variants.some((v) => v.available)) continue;
      out.push(p);
    }
  };
  const sameColourFirst = (list: Product[]) =>
    [...list].sort((a, b) => Number(colorKey(b) === key) - Number(colorKey(a) === key));

  // rule 5: a bra -> the complementary (underwear) collection, matching colour first
  if (/bra/i.test(product.title)) {
    for (const handle of COMPLEMENTARY_COLLECTIONS) {
      const c = getCollection(handle);
      if (c) add(sameColourFirst(c.products.map((h) => getProduct(h)).filter((p): p is Product => !!p)));
    }
  }
  // rule 11: recommendations (Cherry equivalent), never the same product
  const line = lineOf(product.handle).key;
  const rank = (p: Product) => {
    const otherLine = lineOf(p.handle).key !== line;
    if (otherLine && p.handle !== "lift-up-bra-trio-3-pack" && colorKey(p) === key) return 0; // matching colour, other style
    if (p.handle === "lift-up-bra-trio-3-pack") return 1;
    if (!otherLine) return 2; // other colours of this style
    return 3;
  };
  add([...products].sort((a, b) => rank(a) - rank(b)));
  return out;
}

export type PdpModel = NonNullable<ReturnType<typeof pdpModel>>;

export function pdpModel(handle: string, variantId: number | null) {
  const product = getProduct(handle);
  if (!product) return null;
  const variant: Variant =
    product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.available) ?? product.variants[0];
  const html = mainHtml(handle);
  const line = lineOf(handle);
  const key = colorKey(product);

  const swatches: Swatch[] = [...html.matchAll(/<a href="\/products\/([a-z0-9-]+)"\s*class="[^"]*">\s*<div style="background: ([^;]+);/g)].map(
    (m) => ({ handle: m[1], color: m[2], name: colorName(getProduct(m[1])!), active: m[1] === handle }),
  );

  const styles: StyleOption[] = LINES.map((l) => {
    const href =
      l.key === "trio" ? "/products/lift-up-bra-trio-3-pack" : `/products/${COLOR_HANDLES[l.key][key] ?? COLOR_HANDLES[l.key].black}`;
    return { label: l.label, href, active: l.key === line.key };
  });

  // "What is it" usps block -> Pepper's open "What Is It?" accordion with its 2x2 feature tiles
  const usps = html.match(/data-block-type="usps"[\s\S]*?<p class="usps-text">([\s\S]*?)<\/p>([\s\S]*?)<\/div><\/div>/);
  const tiles = usps
    ? [...usps[2].matchAll(/<img[^>]*src="([^"]+)"[^>]*>\s*<p>([^<]*)<\/p>/g)].map((m) => ({ icon: m[1], label: decode(m[2].trim()) }))
    : [];
  const whatIsIt = { text: usps ? decode(usps[1].trim()) : "", tiles };

  const accordions = detailsBlocks(html.slice(html.indexOf('data-group-type="accordion-group"')));

  // fit note under the sizes: the description's sizing paragraph
  const desc = accordions.find((a) => a.title === "Description")?.html ?? "";
  const fitNote =
    desc.match(/<p>((?:(?!<\/p>)[\s\S])*?(?:true to size|fit guide|Fit Guide)[\s\S]*?)<\/p>/)?.[1] ??
    'Fits true to size. We recommend your usual bra size. Not sure? <a href="/pages/size-quiz">Check our fit guide</a> for the best match.';

  const ggw = completeYourCollection(product).map(cardOf);
  const moreToLove = ["lift-up-bra-black", "lift-up-bra-ecru", "lift-up-bra-nude", "lift-up-bra-trio-3-pack", "multiway-strapless-bra-black", "multiway-strapless-bra-black-copy", "multiway-strapless-bra-nude"]
    .filter((h) => h !== handle)
    .map((h) => cardOf(getProduct(h)!));

  const collection = { href: `/collections/${line.collection}`, title: line.collectionTitle };

  return {
    product,
    variant,
    line: line.key,
    colorName: colorName(product),
    subtitle: SUBTITLES[handle] ?? "",
    rating: ratingOf(product),
    breadcrumb: [
      { label: "Home", href: `${BASE}/` },
      { label: "Shop All", href: "/collections/shop-all" },
      { label: collection.title, href: collection.href },
    ],
    swatches,
    styles,
    whatIsIt,
    accordions,
    fitNote,
    ggw,
    moreToLove,
    faq: faqItems(),
    reviews: reviewsModel(product),
    bundle: bundleCard(),
  };
}

/* ------------------------------------------------------------------ BOGO bundle (Pepper's bundle card + builder) */

// Two Lift Up Bras, the second one free (the Multiway line is entirely sold out in the captured catalog).
export const BUNDLE_LINES = [
  { title: "Lift Up Bra", handles: ["lift-up-bra-black", "lift-up-bra-ecru", "lift-up-bra-nude"] },
  { title: "Lift Up Bra - 2nd bra FREE", handles: ["lift-up-bra-black", "lift-up-bra-ecru", "lift-up-bra-nude"] },
];

export function bundleCard() {
  const lift = getProduct("lift-up-bra-black")!;
  const full = lift.variants[0].price * 2;
  // "Buy 1, Get 1 FREE": the second bra is free in the cart
  const price = lift.variants[0].price;
  return {
    title: "Buy 1 Get 1 Free Bundle",
    href: `/products/${BUNDLE_HANDLE}`,
    image: "/cdn/shop/files/TrioPack.jpg",
    price,
    compareAt: full,
    save: Math.round(((full - price) / full) * 100),
  };
}

export function bundleModel() {
  const card = bundleCard();
  const lines = BUNDLE_LINES.map((l) => {
    const items = l.handles.map((h) => getProduct(h)!);
    const first = items[0];
    const html = mainHtml(first.handle);
    const usps = html.match(/<p class="usps-text">([\s\S]*?)<\/p>/);
    return {
      title: l.title,
      subtitle: SUBTITLES[first.handle] ?? "",
      rating: ratingOf(first),
      description: usps ? decode(usps[1].trim()) : "",
      colors: items.map((p) => ({
        handle: p.handle,
        name: colorName(p),
        color: (html.match(new RegExp(`<a href="/products/${p.handle}"\\s*class="[^"]*">\\s*<div style="background: ([^;]+);`))?.[1]) ?? "#ccc",
        images: p.images.slice(0, 5).map((i) => i.src),
        variants: p.variants.map((v) => ({ id: v.id, options: v.options, available: v.available })),
      })),
    };
  });
  const images = ["/cdn/shop/files/TrioPack.jpg", "/cdn/shop/files/LiftUpBra-Black4.jpg", "/cdn/shop/files/LiftUpBra-Nude4_ab539cde-d840-4364-b5f2-38c5ed255cb2.jpg", "/cdn/shop/files/MultiwayStrapless-Ecru4_c88969a0-3765-4d52-80c0-2040b559519c.jpg", "/cdn/shop/files/Trio_Pack_2.jpg"];
  return { ...card, lines, images, bands: getProduct("lift-up-bra-black")!.options[0].values, cups: getProduct("lift-up-bra-black")!.options[1].values };
}

/** Messages of Cherry's announcement bar ("SUMMER SALE: BUY 1, GET 1 FREE!", "FREE shipping on all orders above £80,-"). */
export function announcementMessages(): string[] {
  const html = readSection("_group__announcement-bar.html");
  return [...html.matchAll(/<p class="bold text-xs[^"]*"\s*>([\s\S]*?)<\/p>/g)]
    .map((m) => decode(m[1].replace(/<[^>]+>/g, "").trim()))
    .filter(Boolean);
}
