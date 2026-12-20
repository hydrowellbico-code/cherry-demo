/**
 * GitHub Pages serves the demo under /cherry-demo/. The captured markup, the catalogue and the theme scripts use
 * root-absolute URLs (/cdn/…, /products/…): withBase() prefixes them (idempotent).
 */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const SEG =
  "cdn|products|collections|pages|policies|search|account|cart|blogs|contact|localization|customer_authentication|recommendations|css|js|vendor|loox|menu|pdp|demo";
const PATH_RE = new RegExp(`(^|[\\s"'(,=;])\\/(${SEG})(?=[\\/?#"'\\s).,;&<\\\\]|$)`, "g");
const ROOT_RE = /((?:href|action)=)(["'])\/(?=\2|[?#])/g;

export function withBase(s: string): string {
  if (!BASE || !s) return s;
  return s.replace(PATH_RE, `$1${BASE}/$2`).replace(ROOT_RE, `$1$2${BASE}/`);
}

/** Deep copy of a JSON-able value with every root-absolute URL string prefixed. */
export function withBaseJson<T>(value: T): T {
  if (!BASE) return value;
  return JSON.parse(withBase(JSON.stringify(value))) as T;
}

/** Request path without the base and the trailing slash ("/cherry-demo/products/x/" -> "/products/x"). */
export function stripBase(pathname: string): string {
  let p = pathname;
  if (BASE && (p === BASE || p.startsWith(BASE + "/"))) p = p.slice(BASE.length) || "/";
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p || "/";
}
