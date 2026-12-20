"use client";

import { useEffect } from "react";

type Handler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response | null>;
declare global {
  interface Window {
    __shimResolve?: (handler: Handler) => void;
    __BASE?: string;
    Shopify?: { routes?: { root?: string } };
  }
}

/** Replaces the element carrying the same id as the top element of `markup`. */
function swapSection(markup: string) {
  const fresh = new DOMParser().parseFromString(markup, "text/html").body.firstElementChild;
  const current = fresh?.id ? document.getElementById(fresh.id) : null;
  if (fresh && current) current.replaceWith(document.importNode(fresh, true));
}

/** Restores the localStorage cart into the header count + cart drawer/page once theme.js is listening. */
async function restoreCart() {
  const root = window.Shopify?.routes?.root ?? "/";
  const cart = await (await fetch(`${root}cart.js`)).json();
  if (!cart.item_count) return;
  const ids = [...document.querySelectorAll<HTMLElement>("[data-ppc-root]")].map((el) => el.dataset.sectionId).filter(Boolean);
  if (ids.length) cart.sections = await (await fetch(`${location.pathname}?sections=${ids.join(",")}`)).json();
  document.documentElement.dispatchEvent(new CustomEvent("cart:change", { bubbles: true, detail: { baseEvent: "cart:restore", cart } }));
}

/**
 * Loads the in-browser Shopify backend (src/shim/backend.ts) and hands it to the fetch() router installed in the
 * <head> (layout.tsx): requests the theme made before this point were queued and are answered now.
 */
export default function ShopifyShim() {
  useEffect(() => {
    import("./backend").then((m) => {
      window.__shimResolve?.(m.handle);
      const params = new URLSearchParams(location.search);
      if (/\/search\/?$/.test(location.pathname) && params.get("q")) swapSection(m.searchMainHtml(params));
      const run = () => restoreCart().catch(() => {});
      if (document.readyState === "complete") setTimeout(run, 0);
      else window.addEventListener("load", run, { once: true });
    });
  }, []);
  return null;
}
