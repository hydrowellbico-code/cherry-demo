/**
 * Static-export stand-in for the clone's Next.js route handlers (Shopify AJAX Cart API, Section Rendering API,
 * /products/<handle>.js, predictive search). GitHub Pages has no server, so the same renderers run here in the
 * browser; the cart lives in localStorage instead of a cookie. Loaded on demand by src/shim/ShopifyShim.tsx,
 * which routes the theme scripts' fetch() calls here.
 */
import "@/lib/render";
import { renderSection } from "@/lib/render/registry";
import { renderPredictiveSearch, renderSearchMain, searchPages, searchProducts } from "@/lib/render/listing";
import { localizeShopifyUrls, productJs } from "@/lib/product-page";
import { formatPrice } from "@/lib/products";
import { stripBase, withBase } from "@/lib/base";
import {
  CART_COOKIE,
  addLine,
  cartCookieHeader,
  cartJson,
  cartTotals,
  changeLine,
  emptyCart,
  findVariant,
  itemJson,
  parseCart,
  segments,
  serializeCart,
  setVariantQuantity,
  type CartState,
  type StoredLine,
} from "@/lib/cart";

type Body = Record<string, unknown>;

const loadCart = (): CartState => {
  try {
    return parseCart(localStorage.getItem(CART_COOKIE));
  } catch {
    return emptyCart();
  }
};
const saveCart = (cart: CartState) => {
  try {
    localStorage.setItem(CART_COOKIE, serializeCart(cart));
  } catch {
    /* storage unavailable: the cart lasts for this page only */
  }
};

function formToObject(entries: Iterable<[string, FormDataEntryValue]>): Body {
  const out: Body = {};
  for (const [rawKey, value] of entries) {
    if (typeof value !== "string") continue;
    const parts = rawKey.replace(/\]/g, "").split("[");
    let node: Record<string, unknown> = out;
    parts.forEach((part, i) => {
      const key = part === "" ? String(Object.keys(node).length) : part;
      if (i === parts.length - 1) node[key] = value;
      else node = (node[key] ??= {}) as Record<string, unknown>;
    });
  }
  return out;
}

async function readBody(url: URL, method: string, body: BodyInit | null | undefined): Promise<Body> {
  const query = formToObject(url.searchParams.entries());
  if (method !== "POST" || body == null) return query;
  try {
    if (body instanceof FormData) return { ...query, ...formToObject(body.entries()) };
    if (body instanceof URLSearchParams) return { ...query, ...formToObject(body.entries()) };
    const text = typeof body === "string" ? body : await new Response(body).text();
    if (text.trim().startsWith("{")) return { ...query, ...(JSON.parse(text) as Body) };
    return { ...query, ...formToObject(new URLSearchParams(text).entries()) };
  } catch {
    return query;
  }
}

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []);
const int = (v: unknown, fallback: number) => {
  const n = parseInt(String(v), 10);
  return Number.isFinite(n) ? n : fallback;
};
const strings = (v: unknown): Record<string, string> =>
  v && typeof v === "object"
    ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, String(x)]))
    : {};

const json = (payload: unknown, status = 200) =>
  new Response(withBase(JSON.stringify(payload)), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
const html = (markup: string, status = 200) =>
  new Response(withBase(markup), { status, headers: { "content-type": "text/html; charset=utf-8" } });
const error = (status: number, description: string, message = "Cart Error") => json({ status, message, description }, status);

async function renderSections(body: Body, cart: CartState) {
  const ids = (Array.isArray(body.sections) ? body.sections.map(String) : String(body.sections ?? "").split(","))
    .map((s) => s.trim())
    .filter(Boolean);
  if (!ids.length) return undefined;
  let sectionsPath = typeof body.sections_url === "string" ? body.sections_url : "/";
  try {
    sectionsPath = stripBase(new URL(sectionsPath, location.origin).pathname);
  } catch {
    sectionsPath = "/";
  }
  const out: Record<string, string | null> = {};
  for (const id of ids) {
    out[id] = await renderSection({
      sectionId: id,
      type: id.split("__").pop() ?? id,
      path: sectionsPath,
      searchParams: new URLSearchParams(),
      cookieHeader: cartCookieHeader(cart),
    });
  }
  return out;
}

function applyUpdates(cart: CartState, updates: unknown) {
  if (!updates || typeof updates !== "object") return;
  const segs = segments(cart);
  const targets = new Map<string, number>();
  if (Array.isArray(updates) || Object.keys(updates).every((k) => /^\d+$/.test(k) && Number(k) < 1000)) {
    list(updates).forEach((q, i) => segs[i] && targets.set(segs[i].key, int(q, segs[i].qty)));
  } else {
    for (const [ref, q] of Object.entries(updates as Record<string, unknown>)) {
      if (ref.includes(":")) targets.set(ref, int(q, 0));
      else setVariantQuantity(cart, int(ref, -1), int(q, 0));
    }
  }
  const totals = new Map<StoredLine, number>();
  for (const s of segs) totals.set(s.line, (totals.get(s.line) ?? 0) + Math.max(0, targets.get(s.key) ?? s.qty));
  if (targets.size) for (const [line, q] of totals) line.qty = q;
  cart.lines = cart.lines.filter((l) => l.qty > 0);
}

async function respondWithCart(body: Body, cart: CartState) {
  saveCart(cart);
  const payload: Body = cartJson(cart);
  const sections = await renderSections(body, cart);
  if (sections) payload.sections = sections;
  return json(payload);
}

async function cartAction(action: string, body: Body): Promise<Response> {
  const cart = loadCart();
  switch (action) {
    case "get":
      return json(cartJson(cart));
    case "add": {
      const requested = body.items
        ? list(body.items).map((it) => it as Body)
        : body.id != null
          ? [{ id: body.id, quantity: body.quantity, properties: body.properties }]
          : [];
      if (!requested.length)
        return error(400, "Parameter Missing or Invalid: Required parameter missing or invalid: items", "Parameter Missing or Invalid");
      const addedUids: string[] = [];
      for (const it of requested) {
        const found = findVariant(int(it.id, -1));
        if (!found) return error(404, "Cannot find variant", "Cart Error");
        if (!found.variant.available)
          return error(422, `The product '${found.product.title} - ${found.variant.title}' is already sold out.`);
        addedUids.push(addLine(cart, found.variant.id, Math.max(1, int(it.quantity, 1)), strings(it.properties)).uid);
      }
      saveCart(cart);
      const segs = segments(cart);
      const { discount } = cartTotals(cart);
      const added = addedUids.map((uid) => itemJson(segs.find((s) => s.line.uid === uid)!, discount));
      const payload: Body = body.items ? { items: added } : { ...added[0] };
      const sections = await renderSections(body, cart);
      if (sections) payload.sections = sections;
      return json(payload);
    }
    case "change": {
      const quantity = int(body.quantity, NaN);
      if (Number.isNaN(quantity))
        return error(400, "Parameter Missing or Invalid: Required parameter missing or invalid: quantity", "Parameter Missing or Invalid");
      const ok = changeLine(cart, { id: body.id as string | undefined, line: body.line != null ? int(body.line, 0) : undefined }, quantity);
      if (!ok) return error(400, "Cannot find line item to update", "Cart Error");
      if (typeof body.note === "string") cart.note = body.note;
      return respondWithCart(body, cart);
    }
    case "update": {
      if (typeof body.note === "string") cart.note = body.note;
      if (body.attributes) cart.attributes = { ...cart.attributes, ...strings(body.attributes) };
      applyUpdates(cart, body.updates);
      return respondWithCart(body, cart);
    }
    case "clear":
      return respondWithCart(body, { ...emptyCart(), token: cart.token });
  }
  return error(404, "Not found", "Not Found");
}

/** Section Rendering API against the current localStorage cart. */
async function sectionsApi(path: string, params: URLSearchParams): Promise<Response> {
  const cookieHeader = cartCookieHeader(loadCart());
  const render = (sectionId: string) =>
    renderSection({ sectionId, type: sectionId.split("__").pop() ?? sectionId, path, searchParams: params, cookieHeader });
  const single = params.get("section_id");
  if (single) {
    const markup = await render(single);
    return markup == null ? new Response("Section not found", { status: 404 }) : html(markup);
  }
  const out: Record<string, string | null> = {};
  for (const id of (params.get("sections") ?? "").split(",").filter(Boolean)) out[id] = await render(id);
  return json(out);
}

function predictive(params: URLSearchParams): Response {
  const q = params.get("q") ?? "";
  const limit = Math.min(10, Math.max(1, parseInt(params.get("resources[limit]") ?? "10", 10) || 10));
  if (params.get("section_id")) return html(renderPredictiveSearch(q, limit));
  const products = searchProducts(q)
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      title: p.title,
      handle: p.handle,
      url: `/products/${p.handle}`,
      image: p.images[0]?.src ?? null,
      price: formatPrice(Math.min(...p.variants.map((v) => v.price))).slice(1),
      available: p.variants.some((v) => v.available),
    }));
  const pages = searchPages(q)
    .slice(0, limit)
    .map((p) => ({ title: p.title, handle: p.handle, url: p.url }));
  return json({ resources: { results: { products, pages, collections: [], articles: [], queries: [] } } });
}

/** Returns the emulated response, or null when the request should go to the network (static files). */
export async function handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response | null> {
  const req = input instanceof Request ? input : null;
  const url = new URL(req ? req.url : String(input), location.href);
  if (url.origin !== location.origin) return null;
  const method = (init?.method ?? req?.method ?? "GET").toUpperCase();
  const path = stripBase(url.pathname);
  const body = () => readBody(url, method, init?.body ?? (req && method === "POST" ? req.clone().body : null));

  if (path === "/cart.js" || path === "/cart.json") return cartAction("get", await body());
  const cartMatch = path.match(/^\/cart\/(add|change|update|clear)(?:\.js|\.json)?$/);
  if (cartMatch) return cartAction(cartMatch[1], await body());
  if (/^\/cart\/(prepare_shipping_rates|async_shipping_rates)\.json$/.test(path))
    return json(path.includes("async") ? { shipping_rates: [] } : null);
  const productMatch = path.match(/^\/products\/([^/]+)\.js$/);
  if (productMatch) {
    const product = productJs(productMatch[1]);
    return product
      ? new Response(withBase(localizeShopifyUrls(JSON.stringify(product))), { headers: { "content-type": "application/json" } })
      : json({ status: 404, message: "Not Found", description: "Not Found" }, 404);
  }
  if (path.startsWith("/search/suggest")) return predictive(url.searchParams);
  if (url.searchParams.has("section_id") || url.searchParams.has("sections")) return sectionsApi(path, url.searchParams);
  return null;
}

/** /search?q=… on a static host: the main search section rendered for the query. */
export const searchMainHtml = (params: URLSearchParams) => withBase(renderSearchMain(params));
