import { readDataFile } from "@/lib/files";
import { registerSectionRenderer } from "./registry";
import { formatPrice, getProduct, products, savePercent } from "@/lib/products";
import { mainSectionRef, renderMainSection, resolveVariant } from "@/lib/product-page";

/**
 * `/products/<handle>?option_values=<ids>&section_id=<main section id>` (VariantPicker, product page and
 * quick buy) and `?variant=<id>&section_id=…`: the main-product section rendered for that variant.
 */
registerSectionRenderer(({ sectionId, path, searchParams }) => {
  const handle = path.match(/^\/products\/([^/.]+)\/?$/)?.[1];
  if (!handle) return null;
  const ref = mainSectionRef(handle);
  if (!ref || ref.id !== sectionId) return null;
  const variant = resolveVariant(handle, {
    optionValues: searchParams.get("option_values"),
    variant: searchParams.get("variant"),
  });
  return renderMainSection(handle, variant);
}, "product");

/* ------------------------------------------------------------ complementary products ("Complete Your Collection") */

const COMPLEMENTARY_TEMPLATE = readDataFile("complementary-template");

/** Search & Discovery "pinned" complementary product per product page, as seen on the live store. */
function complementaryFor(handle: string): string | null {
  if (handle.startsWith("multiway-strapless-bra")) return null;
  if (handle === "lift-up-bra-trio-3-pack") return "lift-up-bra-nude";
  return "lift-up-bra-trio-3-pack";
}

/**
 * `/recommendations/products?product_id=<id>&limit=1&section_id=<main>&intent=complementary` (ProductRecommendations):
 * the section with a filled `<product-recommendations>`, built from the captured black PDP block (pinned Trio).
 * An empty element makes theme.js remove the block, like the multiway pages on the original.
 */
registerSectionRenderer(({ sectionId, path: reqPath, searchParams }) => {
  if (!reqPath.startsWith("/recommendations/products")) return null;
  const productId = searchParams.get("product_id") ?? "";
  const source = products.find((p) => String(p.id) === productId);
  const intent = searchParams.get("intent") ?? "related";
  const wrap = (inner: string) => `<div id="shopify-section-${sectionId}" class="shopify-section">${inner}</div>`;
  const recHandle = source && intent === "complementary" ? complementaryFor(source.handle) : null;
  const rec = recHandle ? getProduct(recHandle) : undefined;
  if (!source || !rec) {
    return wrap(`<product-recommendations class="block" product="${productId}" limit="1" intent="${intent}"></product-recommendations>`);
  }
  const variant = rec.variants.find((v) => v.available) ?? rec.variants[0];
  const image = rec.images[0];
  const save = savePercent(variant);
  let html = COMPLEMENTARY_TEMPLATE;
  html = html.replace(/\/\/wearcherry\.com\/cdn\/shop\/files\/TrioPack\.jpg\?v=\d+&amp;width=\d+/g, image.src);
  html = html.replace(/ width="3000" height="3750"/, ` width="${image.width}" height="${image.height}"`);
  html = html.split("Lift Up Bra - Trio (3 Pack)").join(rec.title.replace(/&/g, "&amp;"));
  html = html.replace(/\/products\/lift-up-bra-trio-3-pack\?/, `/products/${rec.handle}?`);
  html = html.replace("pr_rec_pid=9982237704529", `pr_rec_pid=${rec.id}`).replace("pr_ref_pid=9978389234001", `pr_ref_pid=${source.id}`);
  html = html.replace(`product="9978389234001"`, `product="${source.id}"`);
  html = html.replace("Save 45%", `Save ${save}%`);
  html = html.replace(/(<span class="sr-only">Sale price<\/span>)£55\.95/, `$1${formatPrice(variant.price)}`);
  html = html.replace(/(<span class="sr-only">Regular price<\/span>)£102\.00/, `$1${variant.compareAtPrice ? formatPrice(variant.compareAtPrice) : ""}`);
  html = html.replace(/(<div class="onlyatc">\s*<span class="buttonprice">-<\/span>\s*)£[\d.]+/, `$1${formatPrice(source.variants[0].price)}`);
  html = html.split("quick-buy-horizontal-template--24815514976593__main-9982237704529").join(`quick-buy-horizontal-${sectionId}-${rec.id}`);
  html = html.replace(`handle="lift-up-bra-trio-3-pack?variant=51293824450897"`, `handle="${rec.handle}?variant=${variant.id}"`);
  return wrap(html);
}, "product-recommendations");
