import fs from "node:fs";
import path from "node:path";

/**
 * Loox reviews, rebuilt locally (no request to loox.io):
 * - the PDP app block is upgraded to `<iframe id="looxReviewsFrame">` the way loox.js does it, pointing at
 *   /loox/reviews/<productId> (the captured widget document, served by src/app/loox/reviews/[productId]);
 * - that document keeps Loox's own scripts (masonry grid, sort menu, rating filter, "Show more reviews"),
 *   whose fetches of `<same url>?page=…&sort=…&rating=…` are answered from the captured reviews;
 * - the parent page side (iframe auto-height, review quick view popup) lives in /loox/parent.js.
 */

const REF = path.join(process.cwd(), "src", "data", "ref");
const PAGE_SIZE = 20;

type Review = { id: string; rating: number; time: number; html: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const IMG_RE = /(?:https?:)?\/\/images\.loox\.io\/uploads\/\d+\/\d+\/\d+\/([^"'\s)]+?)(?:_mid)?\.jpg/g;
const localImg = (s: string) => s.replace(IMG_RE, "/loox/img/$1.jpg");

const STAR = (fill: string, size = "1em") =>
  `<svg viewBox="0 0 24 24" data-lx-fill="${fill}" role="presentation" aria-hidden="true" class="loox-icon star" style="display: block; width: ${size}; height: ${size};"><use href="#looxicons-rating-icon"></use></svg>`;

const VERIFIED =
  '<span style="display: flex; align-items: center; gap: 4px" class="verified-badge-and-text"><svg viewBox="0 0 24 24" aria-label="Verified purchase" role="img" class="loox-icon loox-verified-badge" style="width: 14px; height: 14px; vertical-align: middle; flex-shrink: 0; overflow: visible; undefined;"><use href="#loox-ic-verified-icon"></use></svg><span style="font-style: normal; font-weight: 400; font-size: 12px; line-height: 18px; white-space: nowrap;">Verified</span></span>';

type Widget = { head: string; tail: string; reviews: Review[] };
let widgetCache: Widget | null = null;

/** Grid item markup Loox prints for one review (same structure as the captured items). */
function gridItem(r: { id: string; name: string; rating: number; time: number; text: string; verified: boolean; img?: { src: string; ratio: number; alt: string } }) {
  const d = new Date(r.time);
  const us = `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  const stars = Array.from({ length: 5 }, (_, i) => STAR(i < r.rating ? "full" : "empty")).join("");
  const media = r.img
    ? `<div style="position:relative;" data-testid="review-${r.id}-media" class="item-img box"><div class="image-aspect-ratio-wrapper"><div style="padding-bottom: ${Math.round(r.img.ratio * 100)}%;" class="image-aspect-ratio"></div><img src="${r.img.src}" alt="${esc(r.img.alt)}" data-img-ratio="${r.img.ratio}" style="background:rgb(72, 72, 72);" onerror="this.parentElement.removeChild(this)" onload="this.loaded = true;" class="action"></div></div>`
    : "";
  return `<div data-id="${r.id}" data-media-type="${r.img ? "photo" : "none"}" class="grid-item-wrap ${r.img ? "has-img" : "no-img"}"><div tabindex="0" role="button" aria-haspopup="dialog" aria-label="Product Review by ${esc(r.name)}, ${us}, rating ${r.rating}/5 stars, ${esc(r.text)}" class="grid-item clearfix">${media}<div class="main action"><div class="box"><div data-verified-notification="data-verified-notification" data-testid="review-${r.id}-title" class="block title">${esc(r.name)}${r.verified ? VERIFIED : ""}</div><div class="clearfix"></div><div data-time="${r.time}" data-testid="review-${r.id}-date" class="block time"></div><div data-testid="review-${r.id}-stars" class="block stars"><span style="display: inline-flex; margin: unset; padding: unset; text-indent: unset; list-style-type: none; gap: 2px;" aria-label="Rating icons:  ${r.rating} / 5 star review" role="img">${stars}</span></div><div class="block"><div data-testid="review-${r.id}-text" class="pre-wrap main-text">${esc(r.text)}</div></div><div style="padding-top: 0" class="block"><style>.incentivized-badge-container {display: flex; gap: 4px; width: fit-content; background-color: #F0F1F1; padding: 2px 8px; margin-top: 8px; border-radius: 8px;}
</style></div></div></div></div></div>`;
}

/** Reviews of the server-rendered Loox SEO feed (`loox-ssr-reviews-feed`) on the captured product page. */
function ssrReviews(file: string) {
  if (!fs.existsSync(file)) return [];
  const h = fs.readFileSync(file, "utf8");
  const out: Parameters<typeof gridItem>[0][] = [];
  for (const m of h.matchAll(/<article\s+class="loox-review"\s+data-review-id="([^"]+)"[\s\S]*?<\/article>/g)) {
    const a = m[0];
    const img = a.match(/<img\s+class="loox-review-image"\s+src="([^"]+)"\s+alt="([^"]*)"[\s\S]*?width="(\d+)"\s+height="(\d+)"/);
    const body = a.match(/<p class="loox-review-body">([\s\S]*?)<\/p>/)?.[1] ?? "";
    out.push({
      id: m[1],
      name: unesc(a.match(/<span class="loox-reviewer-name">([\s\S]*?)<\/span>/)?.[1].trim() ?? ""),
      rating: Number(a.match(/<span class="loox-review-rating">(\d)\/5<\/span>/)?.[1] ?? 5),
      time: Date.parse(a.match(/<time datetime="([^"]+)"/)?.[1] ?? "") || 0,
      text: unesc(body.trim()),
      verified: a.includes("loox-review-verified"),
      img: img
        ? { src: localImg(img[1]), alt: unesc(img[2]), ratio: Math.round((Number(img[4]) / Number(img[3])) * 100) / 100 }
        : undefined,
    });
  }
  return out;
}

function widget(): Widget {
  if (widgetCache && process.env.NODE_ENV === "production") return widgetCache;
  let s = fs.readFileSync(path.join(REF, "loox-widget.html"), "utf8");
  s = localImg(s)
    .replace('<link href="/img/favicon_bw.png" rel="icon" type="image/png">', "")
    .replace(/<link rel="dns-prefetch"[^>]*>/g, "")
    .replace("https://fonts.loox.io/css?family=Inter", "https://fonts.googleapis.com/css?family=Inter:400,500,600,700")
    .replace('src="/js/feed/masonry-4-2-2.pkgd.min.js"', 'src="/loox/masonry.pkgd.min.js"');
  const gridOpen = s.indexOf('<div id="grid"');
  const gridOpenEnd = s.indexOf(">", gridOpen) + 1;
  const footer = s.indexOf('<div style="text-align:center;padding:20px 0 10px;">');
  const gridClose = s.lastIndexOf("</div>", footer);
  const items = s.slice(gridOpenEnd, gridClose);
  const reviews: Review[] = [];
  const starts = [...items.matchAll(/<div style="position: absolute;[^"]*" data-id="([^"]+)"/g)];
  starts.forEach((m, i) => {
    const html = items.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : items.length);
    const rating = (html.match(/data-lx-fill="full" role="presentation" aria-hidden="true" class="loox-icon star" style="display: block; width: 1em/g) ?? []).length;
    const time = Number(html.match(/data-time="(\d+)"/)?.[1] ?? 0);
    reviews.push({ id: m[1], rating, time, html });
  });
  const known = new Set(reviews.map((r) => r.id));
  for (const r of ssrReviews(path.join(REF, "products__lift-up-bra-black.html"))) {
    if (!known.has(r.id)) reviews.push({ id: r.id, rating: r.rating, time: r.time, html: gridItem(r) });
  }
  const head = s.slice(0, gridOpen) + '<div id="grid" data-sample="false" class="grid-col-6" style="position: relative;">';
  widgetCache = { head, tail: "</div>" + s.slice(footer), reviews };
  return widgetCache;
}

/** The widget document (or, for Loox's load-more/sort/filter fetches, the next page of it). */
export function renderLooxWidget(params: URLSearchParams): string {
  const { head, tail, reviews } = widget();
  let list = [...reviews];
  const sort = params.get("sort");
  if (sort === "newest") list.sort((a, b) => b.time - a.time);
  else if (sort === "highest_ratings") list.sort((a, b) => b.rating - a.rating || b.time - a.time);
  else if (sort === "lowest_ratings") list.sort((a, b) => a.rating - b.rating || b.time - a.time);
  const rating = Number(params.get("rating"));
  if (rating >= 1 && rating <= 5) list = list.filter((r) => r.rating === rating);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const more = list.length > page * PAGE_SIZE;
  const next = new URLSearchParams(params);
  next.set("page", String(page + 1));
  next.delete("changed");
  next.delete("dist");
  let foot = tail.replace(/ data-url="[^"]*"/, ` data-url="${esc(next.toString())}"`);
  if (!more) foot = foot.replace(/<button id="loadMore"[\s\S]*?<\/button>/, "");
  return "<!DOCTYPE html>" + head + slice.map((r) => r.html).join("") + foot;
}

/** Review data for the quick view popup opened from the widget. */
export function looxReview(id: string) {
  const r = widget().reviews.find((x) => x.id === id);
  if (!r) return null;
  const pick = (re: RegExp) => unesc(r.html.match(re)?.[1] ?? "");
  return {
    id: r.id,
    rating: r.rating,
    time: r.time,
    name: pick(/class="block title">([^<]*)/),
    text: pick(/class="pre-wrap main-text">([\s\S]*?)<\/div>/),
    verified: r.html.includes("loox-verified-badge"),
    image: r.html.match(/<img src="([^"]+)"/)?.[1] ?? null,
    itemType: pick(/<div class="small text-muted">Item type:<\/div><div class="value">([^<]*)<\/div>/) || null,
  };
}

/** PDP apps section: the Loox app block upgraded to its iframe, as loox.js leaves it (1080 wide, 2013px tall). */
export function looxReviewsSection(html: string): string {
  if (!html.includes('id="looxReviews"')) return html;
  const productId = html.match(/data-product-id="(\d+)"/)?.[1] ?? "";
  const start = html.search(/<div\s+id="looxReviews"/);
  const end = html.indexOf("</div>", html.indexOf("<!-- END app snippet", start));
  if (start < 0 || end < 0) return html;
  const src = `/loox/reviews/${productId}?h=1792135128077&amp;limit=20&amp;default_tab=automatic`;
  const block =
    `<div id="looxReviews" class="loox-widget" data-limit="20" data-product-id="${productId}" data-reviews-to-display="" data-default-tab="automatic" style="margin: 0px auto; max-width: 1080px; height: 2013px;" data-upgraded="true">` +
    `<iframe id="looxReviewsFrame" title="Reviews widget" src="${src}" height="2013px" width="100%" frameborder="0" scrolling="no" margin="0" style="overflow: hidden; height: 2013px; width: 100%; box-shadow: unset; outline: unset; color-scheme: none;"></iframe></div>` +
    `<script src="/loox/parent.js" defer></script>`;
  return html.slice(0, start) + block + html.slice(end + "</div>".length);
}

export type LooxReviewItem = NonNullable<ReturnType<typeof looxReview>>;

/** Every captured review, parsed (newest first) — used by the Pepper-style PDP reviews block. */
export function looxReviewList(): LooxReviewItem[] {
  return widget()
    .reviews.map((r) => looxReview(r.id))
    .filter((r): r is LooxReviewItem => !!r)
    .sort((a, b) => b.time - a.time);
}
