import { capturedPages } from "@/lib/sections";

/** URL segments -> key of the captured page ("products/lift-up-bra-black" -> "products__lift-up-bra-black"). */
export function pageKeyFor(segments: string[] = [], query?: string): string {
  if (segments.length === 0) return "index";
  const key = segments.join("__");
  if (key === "search" && query) return capturedPages["search__q_q-bra"] ? "search__q_q-bra" : key;
  return key;
}

/** `themeVariables.settings.pageType` / Shopify template name the original prints for each page. */
export function pageTypeFor(key: string): string {
  if (key === "index") return "index";
  if (key.startsWith("products__")) return "product";
  if (key === "collections") return "list-collections";
  if (key.startsWith("collections__")) return "collection";
  if (key.startsWith("blogs__")) return "blog";
  if (key.startsWith("search")) return "search";
  if (key === "cart") return "cart";
  if (key.startsWith("account__")) return "customers/login";
  if (key.startsWith("policies__")) return "policy";
  return "page";
}
