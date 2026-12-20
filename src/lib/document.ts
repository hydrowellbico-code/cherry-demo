import head from "@/data/head.json";
import { BASE } from "@/lib/base";

/** Theme asset URLs (local copies of the original Impact 6.5 bundle). */
export const THEME_ASSETS = `${BASE}/cdn/shop/t/10/assets`;

/** `window.themeVariables` exactly as the original layout prints it, for a given template (index, product, collection…). */
export const themeVariablesScript = (pageType: string) => head.themeVariables.replace("__PAGE_TYPE__", pageType);

export const importMap = JSON.stringify({
  imports: {
    vendor: `${THEME_ASSETS}/vendor.min.js`,
    theme: `${THEME_ASSETS}/theme.js`,
    photoswipe: `${THEME_ASSETS}/photoswipe.min.js`,
  },
});

/** Minimal `window.Shopify` the theme scripts read (routes, currency); no analytics. */
export const shopifyGlobals = `var Shopify = Shopify || {};
Shopify.locale = "en";
Shopify.currency = {"active":"GBP","rate":"1.0"};
Shopify.country = "GB";
Shopify.theme = {"name":"Cherry","schema_name":"Impact","schema_version":"6.5.0","role":"main"};
Shopify.routes = Shopify.routes || {};
Shopify.routes.root = "${BASE}/";`;
