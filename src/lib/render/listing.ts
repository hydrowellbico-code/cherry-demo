import { registerSectionRenderer } from "./registry";
import { capturedPages, readSection, templateSections } from "@/lib/sections";
import {
  type Product,
  type Variant,
  formatPrice,
  getCollection,
  getCollectionProducts,
  products,
} from "@/lib/products";

/**
 * Collection + search listings (Impact `main-collection` / `main-search` / `search-drawer` predictive results).
 * The captured section markup is the template: facets state, sort, counts and the product grid are rewritten
 * for the requested `sort_by` / `filter.*` / `q` params, re-using the original product card markup.
 */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ------------------------------------------------------------------ catalog ordering data */

/** Shopify "best-selling" order, as captured on /collections/shop-all (sorted best-selling). */
const BEST_SELLING = [
  "lift-up-bra-black",
  "lift-up-bra-nude",
  "lift-up-bra-ecru",
  "lift-up-bra-trio-3-pack",
  "multiway-strapless-bra-nude",
  "multiway-strapless-bra-black-copy",
  "multiway-strapless-bra-black",
];

/** Search relevance tie-break, as captured on /search?q=bra. */
const RELEVANCE = [
  "lift-up-bra-nude",
  "lift-up-bra-black",
  "lift-up-bra-trio-3-pack",
  "lift-up-bra-ecru",
  "multiway-strapless-bra-black-copy",
  "multiway-strapless-bra-black",
  "multiway-strapless-bra-nude",
];

/** products.json created_at */
const CREATED: Record<string, string> = {
  "lift-up-bra-trio-3-pack": "2025-02-26T02:43:34Z",
  "multiway-strapless-bra-nude": "2025-02-25T20:50:57Z",
  "multiway-strapless-bra-black-copy": "2025-02-25T20:50:32Z",
  "multiway-strapless-bra-black": "2025-02-25T20:49:18Z",
  "lift-up-bra-nude": "2025-02-24T20:30:53Z",
  "lift-up-bra-ecru": "2025-02-24T19:57:51Z",
  "lift-up-bra-black": "2025-02-24T03:35:40Z",
};

const SORT_LABELS: Record<string, string> = {
  manual: "Featured",
  "most-relevant": "Most relevant",
  relevance: "Relevance",
  "best-selling": "Best selling",
  "title-ascending": "Alphabetically, A-Z",
  "title-descending": "Alphabetically, Z-A",
  "price-ascending": "Price, low to high",
  "price-descending": "Price, high to low",
  "created-ascending": "Date, old to new",
  "created-descending": "Date, new to old",
};

const minVariant = (p: Product) => p.variants.reduce((a, b) => (b.price < a.price ? b : a));

function sortProducts(list: Product[], sortBy: string, baseOrder: string[]): Product[] {
  const idx = (order: string[]) => (p: Product) => {
    const i = order.indexOf(p.handle);
    return i === -1 ? 999 : i;
  };
  const base = idx(baseOrder);
  const by = (key: (p: Product) => number | string, dir = 1) =>
    [...list].sort((a, b) => {
      const ka = key(a);
      const kb = key(b);
      if (ka < kb) return -dir;
      if (ka > kb) return dir;
      return base(a) - base(b);
    });
  switch (sortBy) {
    case "best-selling":
      return by(idx(BEST_SELLING));
    case "title-ascending":
      return by((p) => p.title.toLowerCase());
    case "title-descending":
      return by((p) => p.title.toLowerCase(), -1);
    case "price-ascending":
      return by((p) => minVariant(p).price);
    case "price-descending":
      return by((p) => minVariant(p).price, -1);
    case "created-ascending":
      return by((p) => CREATED[p.handle] ?? "");
    case "created-descending":
      return by((p) => CREATED[p.handle] ?? "", -1);
    default:
      return by(base);
  }
}

/* ------------------------------------------------------------------ filters */

type OptionFilter = { param: string; optionName: string; values: string[] };

type Filters = {
  options: OptionFilter[];
  gte: number | null;
  lte: number | null;
  available: boolean;
};

const OPTION_FILTERS = [
  { param: "filter.v.option.band size", optionName: "Band Size" },
  { param: "filter.v.option.cup size", optionName: "Cup Size" },
];

function parseFilters(params: URLSearchParams): Filters {
  const num = (key: string) => {
    const v = params.get(key);
    if (v == null || v.trim() === "") return null;
    const n = parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  return {
    options: OPTION_FILTERS.map((f) => ({ ...f, values: params.getAll(f.param).filter(Boolean) })),
    gte: num("filter.v.price.gte"),
    lte: num("filter.v.price.lte"),
    available: params.get("filter.v.availability") === "1",
  };
}

const optionValue = (p: Product, v: Variant, optionName: string) => {
  const i = p.options.findIndex((o) => o.name.toLowerCase() === optionName.toLowerCase());
  return i === -1 ? undefined : v.options[i];
};

/** Variant-level filters (options, price, availability) must all hold on one variant. `skip` ignores one option filter (facet counts). */
function matches(p: Product, f: Filters, skip?: string): boolean {
  return p.variants.some((v) => {
    if (f.available && !v.available) return false;
    if (f.gte != null && v.price < f.gte) return false;
    if (f.lte != null && v.price > f.lte) return false;
    return f.options.every(
      (o) => o.param === skip || o.values.length === 0 || o.values.includes(optionValue(p, v, o.optionName) ?? ""),
    );
  });
}

function activeCount(f: Filters) {
  return f.options.reduce((n, o) => n + o.values.length, 0) + (f.gte != null || f.lte != null ? 1 : 0) + (f.available ? 1 : 0);
}

/* ------------------------------------------------------------------ markup helpers */

const CLOSE_ICON = `<svg role="presentation" stroke-width="2" focusable="false" width="10" height="10" class="icon icon-close" viewBox="0 0 24 24">
        <path d="M17.658 6.343 6.344 17.657M17.658 17.657 6.344 6.343" stroke="currentColor"></path>
      </svg>`;

const FILTER_ICON = `<svg role="presentation" fill="none" focusable="false" stroke-width="2" width="20" height="14" class="icon icon-filter" viewBox="0 0 20 14">
        <path d="M1 2C0.447715 2 0 2.44772 0 3C0 3.55228 0.447715 4 1 4V2ZM1 4H5V2H1V4Z" fill="currentColor"></path>
        <path d="M1 10C0.447715 10 0 10.4477 0 11C0 11.5523 0.447715 12 1 12V10ZM1 12H11V10H1V12Z" fill="currentColor"></path>
        <path d="M10 2H9V4H10V2ZM19 4C19.5523 4 20 3.55228 20 3C20 2.44772 19.5523 2 19 2V4ZM10 4H19V2H10V4Z" fill="currentColor"></path>
        <path d="M16 10H15V12H16V10ZM19 12C19.5523 12 20 11.5523 20 11C20 10.4477 19.5523 10 19 10V12ZM16 12H19V10H16V12Z" fill="currentColor"></path>
        <circle cx="7" cy="3" r="2" stroke="currentColor"></circle>
        <circle cx="13" cy="11" r="2" stroke="currentColor"></circle>
      </svg>`;

function urlWithout(path: string, params: URLSearchParams, drop: (key: string, value: string) => boolean) {
  const out = new URLSearchParams();
  params.forEach((value, key) => {
    if (["path", "section_id", "sections", "page"].includes(key) || drop(key, value)) return;
    out.append(key, value);
  });
  const qs = out.toString();
  return esc(qs ? `${path}?${qs}` : path);
}

function activeFacetsHtml(path: string, params: URLSearchParams, f: Filters, priceMax: number) {
  if (activeCount(f) === 0) return "";
  const links: string[] = [];
  const link = (href: string, label: string) =>
    `<a href="${href}" class="removable-facet" is="facet-link">${label}${CLOSE_ICON}</a>`;
  if (f.gte != null || f.lte != null) {
    links.push(
      link(
        urlWithout(path, params, (k) => k === "filter.v.price.gte" || k === "filter.v.price.lte"),
        `${formatPrice(f.gte ?? 0)} - ${formatPrice(f.lte ?? priceMax)}`,
      ),
    );
  }
  for (const o of f.options)
    for (const v of o.values) links.push(link(urlWithout(path, params, (k, val) => k === o.param && val === v), esc(v)));
  if (f.available) links.push(link(urlWithout(path, params, (k) => k === "filter.v.availability"), "In stock only"));
  const clear = urlWithout(path, params, (k) => k.startsWith("filter."));
  return `<div class="active-facets">${links.join("")}<a href="${clear}" class="facet-clear-all link text-sm" is="facet-link">Clear all</a></div>`;
}

/** Rewrites the facet forms (drawer + sidebar), the sort popover and the summary of a captured listing section. */
function applyFacetState(html: string, opts: {
  sortBy: string;
  filters: Filters;
  counts: Record<string, Record<string, number>>;
  activeFacets: string;
}) {
  const { sortBy, filters: f, counts } = opts;

  // sort radios + hidden sort input + popover listbox + visible label
  html = html.replace(
    /(type="radio" name="sort_by" value="([^"]+)")\s*(?:checked)?>/g,
    (_m, head: string, value: string) => `${head}    ${value === sortBy ? "checked" : ""}>`,
  );
  html = html.replace(/(<input type="hidden" name="sort_by" value=")[^"]*(">)/g, `$1${esc(sortBy)}$2`);
  html = html.replace(
    /(role="option" value="([^"]+)")\s*(?:aria-selected="true")?\s*>/g,
    (_m, head: string, value: string) => `${head} ${value === sortBy ? 'aria-selected="true"' : ""}>`,
  );
  html = html.replace(
    /(<span id="popover-sort-by-[^"]+-value" class="reversed-link">)[^<]*(<\/span>)/g,
    `$1${SORT_LABELS[sortBy] ?? SORT_LABELS.manual}$2`,
  );

  // option checkboxes: checked state + counts + disabled when empty
  html = html.replace(
    /(<input id="[^"]+" class="checkbox" type="checkbox" name="([^"]+)" value="([^"]*)")[^>]*>(<label for="[^"]+">)([^<]*?) \(\d+\)(<\/label>)/g,
    (_m, head: string, name: string, value: string, labelOpen: string, label: string, labelClose: string) => {
      const filter = f.options.find((o) => o.param === name);
      const checked = filter?.values.includes(value) ?? false;
      const count = counts[name]?.[value] ?? 0;
      const attrs = `${checked ? "checked" : ""}${!checked && count === 0 ? " disabled" : ""}`;
      return `${head}    ${attrs}>${labelOpen}${label} (${count})${labelClose}`;
    },
  );

  // open the accordions holding active option filters
  for (const o of f.options) {
    if (!o.values.length) continue;
    const id = `accordion-${o.param.replace(/[. ]/g, "-")}`;
    html = html.replace(
      new RegExp(`(<details id="${id}" class=" accordion  group") aria-expanded="false" is="accordion-disclosure"\\s*>`, "g"),
      `$1 aria-expanded="true" is="accordion-disclosure" open >`,
    );
  }

  // price range
  const max = parseInt(/name="filter\.v\.price\.gte"[^>]*max="(\d+)"/.exec(html)?.[1] ?? "0", 10);
  if (f.gte != null || f.lte != null) {
    const lo = Math.max(0, Math.min(Math.round(f.gte ?? 0), max));
    const hi = Math.max(0, Math.min(Math.round(f.lte ?? max), max));
    html = html.replace(
      /<div class="range-group" style="--range-min: [^;]*; --range-max: [^"]*">/g,
      `<div class="range-group" style="--range-min: ${(lo / max) * 100}%; --range-max: ${(hi / max) * 100}%">`,
    );
    html = html.replace(/(aria-label="From price" class="range" min="0" max="\d+" value=")\d+"/g, `$1${lo}"`);
    html = html.replace(/(aria-label="To price" class="range" min="0" max="\d+" value=")\d+"/g, `$1${hi}"`);
    if (f.gte != null)
      html = html.replace(/(name="filter\.v\.price\.gte" id="filter\.v\.price\.gte")/g, `$1 value="${lo}"`);
    if (f.lte != null)
      html = html.replace(/(name="filter\.v\.price\.lte" id="filter\.v\.price\.lte")/g, `$1 value="${hi}"`);
  }

  // availability switch
  html = html.replace(
    /(name="filter\.v\.availability" value="1")\s*(?:checked)?\s*>/g,
    `$1 ${f.available ? "checked" : ""}>`,
  );

  // active filters: top bar (desktop) + above the grid (mobile)
  if (opts.activeFacets) {
    html = html.replace(/<div class="facets-summary">/, `<div class="facets-summary">${opts.activeFacets}`);
  }
  return html;
}

/* ------------------------------------------------------------------ product cards */

type Card = { sectionId: string; html: string };

const cardCache = new Map<string, Map<string, Card>>();

/** Original `<style>` + `<product-card>` pairs of a captured listing section, keyed by product handle. */
function cardsOf(file: string): Map<string, Card> {
  const cached = cardCache.get(file);
  if (cached) return cached;
  const html = readSection(file);
  const sectionId = /id="shopify-section-([^"]+)"/.exec(html)?.[1] ?? "";
  const map = new Map<string, Card>();
  const re = /(<style>\s*\.product-card:hover \.kopstorm-badge[\s\S]*?<\/style>)?(<product-card handle="([^"]+)"[\s\S]*?<\/product-card>)/g;
  for (const m of html.matchAll(re)) map.set(m[3], { sectionId, html: (m[1] ?? "") + m[2] });
  cardCache.set(file, map);
  return map;
}

const mainFileOf = (pageKey: string) => templateSections(pageKey).find((s) => s.type === "main" || s.id.endsWith("__main"))?.file;

function cardFor(handle: string, sectionId: string, sources: string[]): string {
  for (const file of sources) {
    const card = cardsOf(file).get(handle);
    if (card) return card.sectionId ? card.html.split(card.sectionId).join(sectionId) : card.html;
  }
  return "";
}

function setProductList(html: string, cards: string, emptyState: string): string {
  if (!cards) {
    // no product matches the filters: Impact shows an empty state in place of the grid
    return html.replace(/<reveal-items selector="\.product-list > \*">[\s\S]*?<\/reveal-items>/, emptyState);
  }
  return html.replace(/(<product-list class="product-list" role="region" aria-live="polite">)[\s\S]*?(<\/product-list>)/, (_m, a: string, b: string) => `${a}${cards}${b}`);
}

const filteredEmptyState = (clearUrl: string) => `<div class="empty-state">
              <div class="empty-state__icon-wrapper">${FILTER_ICON}</div>
              <div class="prose">
                <p class="h4">No products found</p>
                <p>Use fewer filters or remove all</p>
<a class="button button--xl" href="${clearUrl}" is="facet-link">Remove all filters</a></div>
            </div>`;

function computeCounts(list: Product[], f: Filters) {
  const counts: Record<string, Record<string, number>> = {};
  for (const o of OPTION_FILTERS) {
    counts[o.param] = {};
    for (const p of list) {
      if (!matches(p, f, o.param)) continue;
      const values = new Set<string>();
      for (const v of p.variants) {
        if (f.available && !v.available) continue;
        if (f.gte != null && v.price < f.gte) continue;
        if (f.lte != null && v.price > f.lte) continue;
        const val = optionValue(p, v, o.optionName);
        if (val) values.add(val);
      }
      for (const val of values) counts[o.param][val] = (counts[o.param][val] ?? 0) + 1;
    }
  }
  return counts;
}

/* ------------------------------------------------------------------ collections */

export function collectionPageKey(handle: string) {
  const key = `collections__${handle}`;
  return capturedPages[key] ? key : null;
}

/** `main` section of /collections/<handle> for the given query (sort_by, filter.*). */
export function renderCollectionMain(handle: string, params: URLSearchParams): string | null {
  const collection = getCollection(handle);
  const key = collectionPageKey(handle);
  const file = key && mainFileOf(key);
  if (!collection || !file) return null;
  let html = readSection(file);
  const sectionId = /id="shopify-section-([^"]+)"/.exec(html)?.[1] ?? "";
  const defaultSort = /type="radio" name="sort_by" value="([^"]+)"\s*checked/.exec(html)?.[1] ?? "manual";
  const requested = params.get("sort_by") ?? "";
  const sortBy = SORT_LABELS[requested] && requested !== "relevance" ? requested : defaultSort;
  const filters = parseFilters(params);
  const all = getCollectionProducts(collection);
  const list = sortProducts(all.filter((p) => matches(p, filters)), sortBy, collection.products);
  const path = `/collections/${handle}`;
  const priceMax = parseInt(/name="filter\.v\.price\.gte"[^>]*max="(\d+)"/.exec(html)?.[1] ?? "0", 10);

  html = applyFacetState(html, {
    sortBy,
    filters,
    counts: computeCounts(all, filters),
    activeFacets: activeFacetsHtml(path, params, filters, priceMax),
  });
  html = html.replace(
    /(<div class="v-stack gap-4 md:hidden">)<p class="text-center">[^<]*<\/p>/,
    `$1<p class="text-center">${list.length} ${list.length === 1 ? "product" : "products"}</p>${activeFacetsHtml(path, params, filters, priceMax)}`,
  );
  const sources = [file, mainFileOf("collections__shop-all"), mainFileOf("collections__all")].filter(
    (x): x is string => Boolean(x),
  );
  const cards = list.map((p) => cardFor(p.handle, sectionId, sources)).join("");
  return setProductList(html, cards, filteredEmptyState(urlWithout(path, params, (k) => k.startsWith("filter."))));
}

/* ------------------------------------------------------------------ search */

const stripTags = (html: string) =>
  html
    .replace(/<(script|style|svg|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .toLowerCase();

const words = (text: string) => text.toLowerCase().split(/[^a-z0-9À-ɏ]+/).filter(Boolean);

/** Shopify-like matching: every term must prefix-match a word of the searchable text. */
function termScore(terms: string[], title: string, body: string): number {
  if (!terms.length) return 0;
  const titleWords = words(title);
  const bodyWords = words(body);
  let score = 0;
  for (const t of terms) {
    if (titleWords.some((w) => w.startsWith(t))) score += 10;
    // body text: whole words only, plus simple plurals ("bra" finds "bras", not "brand"), like Shopify's index
    else if (bodyWords.some((w) => w === t || w === `${t}s` || w === `${t}es`)) score += 1;
    else return 0;
  }
  return score;
}

const searchTerms = (q: string) => words(q);

type PageHit = { handle: string; title: string; url: string; score: number };

let pageIndex: { handle: string; title: string; text: string }[] | null = null;

function searchablePages() {
  if (pageIndex) return pageIndex;
  pageIndex = Object.entries(capturedPages)
    .filter(([key]) => key.startsWith("pages__"))
    .map(([key, page]) => {
      const main = templateSections(key).find((s) => s.id.endsWith("__main"));
      return { handle: key.slice("pages__".length), title: page.title, text: main ? stripTags(readSection(main.file)) : "" };
    });
  return pageIndex;
}

export function searchProducts(q: string): Product[] {
  const terms = searchTerms(q);
  if (!terms.length) return [];
  const scored = products
    .map((p) => {
      const body = [stripTags(p.bodyHtml), p.tags.join(" "), p.type, ...p.variants.map((v) => v.title)].join(" ");
      return { p, score: termScore(terms, p.title, body) };
    })
    .filter((x) => x.score > 0);
  const rank = (h: string) => (RELEVANCE.indexOf(h) === -1 ? 999 : RELEVANCE.indexOf(h));
  scored.sort((a, b) => b.score - a.score || rank(a.p.handle) - rank(b.p.handle));
  return scored.map((x) => x.p);
}

export function searchPages(q: string): PageHit[] {
  const terms = searchTerms(q);
  if (!terms.length) return [];
  return searchablePages()
    .map((page) => ({ handle: page.handle, title: page.title, url: `/pages/${page.handle}`, score: termScore(terms, page.title, page.text) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Shopify search result tracking params (`_pos`, `_sid`, `_ss`), as on the original result links (raw `&`, like Shopify prints them). */
const SID = "f8114637b";
const withPos = (url: string, pos: number) => `${url}?_pos=${pos}&_sid=${SID}&_ss=r`;

export function searchTitle(q: string) {
  if (!q.trim()) return "Search";
  const count = searchProducts(q).length + searchPages(q).length;
  return `Search: ${count} results found for "${q}"`;
}

/** `main` section of /search for the given query (q, sort_by, filter.*). */
export function renderSearchMain(params: URLSearchParams): string {
  const q = (params.get("q") ?? "").trim();
  const emptyFile = mainFileOf("search");
  const resultsFile = mainFileOf("search__q_q-bra");
  if (!q || !resultsFile) return emptyFile ? readSection(emptyFile) : "";

  const found = searchProducts(q);
  const pages = searchPages(q);
  if (found.length + pages.length === 0 && emptyFile) {
    // no results: the empty "Search" state with the query kept in the field and a "No results" title
    return readSection(emptyFile)
      .replace('<h1 class="h2">Search</h1>', `<h1 class="h2">No results for &quot;${esc(q)}&quot;</h1>`)
      .replace(/(<input type="search" name="q") value=""/, `$1 value="${esc(q)}"`);
  }

  let html = readSection(resultsFile);
  const sectionId = /id="shopify-section-([^"]+)"/.exec(html)?.[1] ?? "";
  const requested = params.get("sort_by") ?? "relevance";
  const sortBy = ["relevance", "price-ascending", "price-descending"].includes(requested) ? requested : "relevance";
  const filters = parseFilters(params);
  const relevanceOrder = found.map((p) => p.handle);
  const list = sortProducts(found.filter((p) => matches(p, filters)), sortBy, relevanceOrder);
  const priceMax = parseInt(/name="filter\.v\.price\.gte"[^>]*max="(\d+)"/.exec(html)?.[1] ?? "0", 10);

  html = applyFacetState(html, {
    sortBy,
    filters,
    counts: computeCounts(found, filters),
    activeFacets: activeFacetsHtml("/search", params, filters, priceMax),
  });
  const total = found.length + pages.length;
  html = html
    .replace(/<h1 class="h2 text-center">[^<]*<\/h1>/, `<h1 class="h2 text-center">${total} ${total === 1 ? "result" : "results"} for &quot;${esc(q)}&quot;</h1>`)
    .replace(/(<input type="search" name="q") value="[^"]*"/, `$1 value="${esc(q)}"`)
    .replace(/(<input type="hidden" name="q") value="[^"]*"/g, `$1 value="${esc(q)}"`);
  html = html.replace(
    /(<div class="v-stack gap-4 md:hidden">)(<\/div>)/,
    `$1${activeFacetsHtml("/search", params, filters, priceMax)}$2`,
  );
  const cards = list
    .map((p, i) => {
      const pos = relevanceOrder.indexOf(p.handle) + 1 || i + 1;
      return cardFor(p.handle, sectionId, [resultsFile, mainFileOf("collections__shop-all") ?? ""])
        .replace(/href="\/products\/([^"?]+)(?:\?[^"]*)?"/g, (_m, h: string) => `href="${withPos(`/products/${h}`, pos)}"`);
    })
    .join("");
  return setProductList(html, cards, filteredEmptyState(urlWithout("/search", params, (k) => k.startsWith("filter."))));
}

/* ------------------------------------------------------------------ predictive search (search drawer) */

function priceListHtml(p: Product) {
  const v = minVariant(p);
  if (v.compareAtPrice && v.compareAtPrice > v.price) {
    return `<price-list class="price-list  "><sale-price class="text-on-sale">
        <span class="sr-only">Sale price</span>${formatPrice(v.price)}</sale-price>

      <compare-at-price class="text-subdued line-through">
        <span class="sr-only">Regular price</span>${formatPrice(v.compareAtPrice)}</compare-at-price></price-list>`;
  }
  return `<price-list class="price-list  "><sale-price class="text-subdued">
        <span class="sr-only">Sale price</span>${formatPrice(v.price)}</sale-price></price-list>`;
}

function predictiveProduct(p: Product, pos: number) {
  const img = p.images[0];
  const image = img
    ? `<img src="${img.src}" alt="${esc(img.alt || p.title)}" srcset="${img.src} 96w, ${img.src} 192w" width="${img.width}" height="${img.height}" sizes="96px">`
    : "";
  return `<a href="${withPos(`/products/${p.handle}`, pos)}" data-instant class="predictive-search-result group">${image}<div class="v-stack gap-1 sm:gap-1.5"><div class="v-stack justify-items-start gap-0.5">
          <span class="bold">
            <span class="reversed-link">${esc(p.title)}</span>
          </span>${priceListHtml(p)}</div>
      </div>
    </a>`;
}

/** The `[slot="results"]` content PredictiveSearch swaps in (Impact search-drawer, products + pages tabs). */
export function predictiveResultsHtml(q: string, limit = 10): string {
  const found = searchProducts(q).slice(0, limit);
  const pages = searchPages(q).slice(0, limit);
  if (!found.length && !pages.length) {
    return `<div slot="results"><p class="h5">No results could be found for &quot;${esc(q)}&quot;</p></div>`;
  }
  let tabs = "";
  if (found.length) {
    tabs += `<div class="predictive-search__tab-item" slot="title">
                  <button type="button" class="h5">Products</button>
                </div>

                <div class="predictive-search__tab-content v-stack gap-4 sm:gap-6" slot="content">${found.map((p, i) => predictiveProduct(p, i + 1)).join("")}</div>`;
  }
  if (pages.length) {
    tabs += `<div class="predictive-search__tab-item" slot="title">
                  <button type="button" class="h5">Pages</button>
                </div>

                <div slot="content" class="predictive-search__tab-content v-stack gap-2 justify-start">${pages
                  .map(
                    (page, i) => `<a href="${withPos(page.url, found.length + i + 1)}" data-instant class="bold">
      <span class="reversed-link hover:show">${esc(page.title)}</span>
    </a>`,
                  )
                  .join("")}</div>`;
  }
  return `<div slot="results"><x-tabs class="predictive-search__tabs">
              <template>
                <style>
                  [role="tablist"]::-webkit-scrollbar {display: none;}

                  :host {
                    --predictive-search-column-width: 400px;
                  }
                </style>

                <slot role="tablist" part="tab-list" name="title"></slot>
                <slot part="tab-panels" name="content"></slot>
              </template>${tabs}</x-tabs></div>`;
}

/** Search drawer section with its results slot filled (what /search/suggest?section_id=… returns). */
export function renderPredictiveSearch(q: string, limit = 10): string {
  const section = readSection("_group__search-drawer.html");
  return section.replace(/<div slot="results"><\/div>/, predictiveResultsHtml(q, limit));
}

/* ------------------------------------------------------------------ registration */

registerSectionRenderer((req) => {
  if (req.type === "search-drawer" && req.path.startsWith("/search")) {
    const q = req.searchParams.get("q") ?? "";
    return q.trim() ? renderPredictiveSearch(q) : null;
  }
  if (req.type !== "main") return null;
  const collection = /^\/collections\/([^/]+)\/?$/.exec(req.path);
  if (collection) return renderCollectionMain(decodeURIComponent(collection[1]), req.searchParams);
  if (req.path === "/search" || req.path === "/search/") return renderSearchMain(req.searchParams);
  return null;
}, "listing");

