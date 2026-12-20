import { hasDataFile, readDataFile } from "@/lib/files";
import { capturedPages, readSection, type SectionRef } from "@/lib/sections";

/**
 * Product page rendering: the captured `main-product` section re-rendered for another variant, the way
 * Shopify renders `/products/<h>?variant=<id>` or `?option_values=<ids>` (selected inputs, hidden id,
 * data-variant JSON, prices, stock, buy buttons — main form, sticky bar and quick-buy template alike).
 */

export type JsVariant = {
  id: number;
  title: string;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  sku: string | null;
  requires_shipping: boolean;
  taxable: boolean;
  featured_image: unknown;
  available: boolean;
  name: string;
  public_title: string | null;
  options: string[];
  price: number;
  weight: number;
  compare_at_price: number | null;
  inventory_management: string | null;
  barcode: string | null;
  requires_selling_plan: boolean;
  selling_plan_allocations: unknown[];
  quantity_rule: unknown;
};

export type JsProduct = {
  id: number;
  handle: string;
  title: string;
  options: { name: string; position: number; values: string[] }[];
  variants: JsVariant[];
  [key: string]: unknown;
};

const jsCache = new Map<string, JsProduct | null>();

/** Raw `/products/<handle>.js` payload captured from the original store. */
export function productJs(handle: string): JsProduct | null {
  if (!/^[a-z0-9-]+$/.test(handle)) return null;
  if (!jsCache.has(handle)) {
    const name = `product-js/${handle}.json`;
    jsCache.set(handle, hasDataFile(name) ? (JSON.parse(readDataFile(name)) as JsProduct) : null);
  }
  return jsCache.get(handle) ?? null;
}

const SHOPIFY_FILES = /(?:https?:)?\/\/cdn\.shopify\.com\/s\/files\/1\/0909\/8113\/8769\/files\/([^?"\s]+)(?:\?[^"\s]*)?/g;

/** cdn.shopify.com file URLs -> the local copies under /cdn/shop/files (served from public/). */
export function localizeShopifyUrls(json: string): string {
  return json.replace(SHOPIFY_FILES, (_, file: string) => `/cdn/shop/files/${file}`);
}

export const pageKeyOf = (handle: string) => `products__${handle}`;

export function mainSectionRef(handle: string): SectionRef | undefined {
  return capturedPages[pageKeyOf(handle)]?.sections.find((s) => !s.group && s.type === "main");
}

type OptionValue = { id: string; position: number; value: string };

const OPTION_INPUT =
  /<input class="sr-only" type="radio" name="[^"]+-option(\d)" id="[^"]+" value="(\d+)" form="[^"]+"[^>]*?data-option-position="\d"[^>]*><label class="block-swatch[^"]*" for="[^"]+"><span>([^<]*)<\/span>/g;

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Option value ids (Shopify `product_option_value` ids, used by `?option_values=`) read from the captured inputs. */
function optionValues(html: string): Map<string, OptionValue> {
  const map = new Map<string, OptionValue>();
  for (const m of html.matchAll(OPTION_INPUT)) {
    map.set(m[2], { id: m[2], position: Number(m[1]), value: decode(m[3]) });
  }
  return map;
}

const money = (cents: number) => `£${(cents / 100).toFixed(2)}`;

/** Shopify's `variant | json` key order (as printed in `<script data-variant>`), `/` escaped like Liquid does. */
function variantJson(v: JsVariant): string {
  const keys: (keyof JsVariant)[] = [
    "id", "title", "option1", "option2", "option3", "sku", "requires_shipping", "taxable", "featured_image",
    "available", "name", "public_title", "options", "price", "weight", "compare_at_price", "inventory_management",
    "barcode", "requires_selling_plan", "selling_plan_allocations", "quantity_rule",
  ];
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = v[k] ?? (k === "selling_plan_allocations" ? [] : null);
  return JSON.stringify(out).replace(/\//g, "\\/");
}

/**
 * Variant Shopify would select: `option_values` (exact combination, even when sold out) > `variant` id >
 * null (captured default = selected_or_first_available_variant).
 */
export function resolveVariant(
  handle: string,
  params: { variant?: string | null; optionValues?: string | null },
): JsVariant | null {
  const product = productJs(handle);
  const ref = mainSectionRef(handle);
  if (!product || !ref) return null;
  if (params.optionValues) {
    const values = optionValues(readSection(ref.file));
    const wanted: (string | undefined)[] = [];
    for (const id of params.optionValues.split(",")) {
      const ov = values.get(id.trim());
      if (ov) wanted[ov.position - 1] = ov.value;
    }
    if (wanted.length) {
      const matches = product.variants.filter((v) => wanted.every((w, i) => w === undefined || v.options[i] === w));
      const hit = matches.find((v) => v.available) ?? matches[0];
      if (hit) return hit;
    }
  }
  if (params.variant) {
    const hit = product.variants.find((v) => String(v.id) === params.variant);
    if (hit) return hit;
  }
  return null;
}

/** Shopify's `product_option_value.available`: some available variant with the options selected before it. */
function valueAvailable(product: JsProduct, selected: string[], position: number, value: string) {
  return product.variants.some(
    (v) => v.available && v.options[position - 1] === value && selected.slice(0, position - 1).every((s, i) => v.options[i] === s),
  );
}

/** The captured main-product section, re-rendered for `variant` (null = as captured). */
export function renderMainSection(handle: string, variant: JsVariant | null): string | null {
  const ref = mainSectionRef(handle);
  if (!ref) return null;
  let html = readSection(ref.file);
  const product = productJs(handle);
  if (!variant || !product) return html;

  const values = optionValues(html);
  const selected = variant.options;

  // option radios: checked state + crossed-out (is-disabled) labels
  html = html.replace(
    /(<input class="sr-only" type="radio" name="[^"]+-option(\d)" id="[^"]+" value="(\d+)" form="[^"]+")( checked="checked")?(\s+data-option-position="\d"[^>]*><label class=")block-swatch(?: is-disabled)? +(")/g,
    (_m, head: string, pos: string, id: string, _checked: string | undefined, mid: string, tail: string) => {
      const ov = values.get(id);
      const position = Number(pos);
      const isChecked = ov ? selected[position - 1] === ov.value : false;
      const available = ov ? valueAvailable(product, selected, position, ov.value) : true;
      const space = isChecked ? ' checked="checked"' : " ";
      return `${head}${space}${mid.replace(/^\s+/, "   ")}block-swatch ${available ? " " : "is-disabled "}${tail}`;
    },
  );

  // "Band Size: 30" selected value next to each legend
  product.options.forEach((option, i) => {
    const legend = `<legend class="text-subdued">${option.name}:</legend>`;
    html = html.split(legend).map((chunk, j) =>
      j === 0 ? chunk : chunk.replace(/^(\s*<span>)[^<]*(<\/span>)/, `$1${selected[i] ?? ""}$2`),
    ).join(legend);
  });

  html = html.replace(
    /(<script data-variant type="application\/json">)[\s\S]*?(<\/script>)/g,
    (_m, a: string, b: string) => `${a}${variantJson(variant)}${b}`,
  );
  html = html.replace(/(<input type="hidden" disabled name="id" value=")\d+(")/g, `$1${variant.id}$2`);

  // stock block (server-rendered state; later changes are handled by the inline StockStatusUpdater)
  html = html.replace(
    /(<div class="stock-status-container" data-variant-id=")\d+(">\s*<div class="flex-div )(?:in-stock|out-of-stock)(">\s*<span class="status-dot"><\/span>\s*<span class="status-text">)[^<]*/,
    `$1${variant.id}$2${variant.available ? "in-stock" : "out-of-stock"}$3${variant.available ? "In stock, ready for shipping" : "Out of stock"}`,
  );

  // prices (main, sticky bar, quick buy)
  const onSale = variant.compare_at_price != null && variant.compare_at_price > variant.price;
  html = html.replace(
    /(<price-list class="[^"]*">)([\s\S]*?)(<\/price-list>)/g,
    (_m, open: string, inner: string, close: string) => {
      const lg = /<sale-price class="text-lg/.test(inner) ? "text-lg" : "";
      const cls = [lg, onSale ? "text-on-sale" : ""].filter(Boolean).join(" ");
      let body = `<sale-price class="${cls}">\n      <span class="sr-only">Sale price</span>${money(variant.price)}</sale-price>`;
      if (onSale) {
        body += `<compare-at-price class="text-subdued line-through">\n        <span class="sr-only">Regular price</span>${money(variant.compare_at_price!)}</compare-at-price>`;
      }
      return open + body + close;
    },
  );

  // buy buttons: enabled "Add to cart" / disabled subdued "Sold out", price in the custom ATC label
  html = html.replace(
    /(<button type="submit" class=")([^"]*)("\r?\n {2}\r?\n {2}\r?\n {2})(?:disabled)?(\r?\n[\s\S]*?is="custom-button"\r?\n >)(Add to cart|\+ Add|Sold out)(<div class="onlyatcdrawer">[\s\S]*?<\/button>)/g,
    (_m, a: string, cls: string, b: string, c: string, label: string, rest: string) => {
      const base = cls.replace(/\s*button--subdued/, "");
      const isSticky = label === "+ Add" || /button--secondary/.test(cls);
      const newCls = variant.available ? base : `${base} button--subdued`;
      const newLabel = variant.available ? (isSticky ? "+ Add" : "Add to cart") : "Sold out";
      const newRest = rest.replace(
        /(<div class="onlyatc">\s*<span class="buttonprice">-<\/span>\s*)£[\d.,]+/,
        `$1${money(variant.price)}`,
      );
      return `${a}${newCls}${b}${variant.available ? "" : "disabled"}${c}${newLabel}${newRest}`;
    },
  );
  return html;
}
