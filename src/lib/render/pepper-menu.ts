
/**
 * Mobile menu with the design and behaviour of wearpepper.com's mobile navigation drawer (measured in
 * reference/pepper/menu/: Dawn "menu-drawer" — panel under the pinned header, 90% wide (400px from 750px), fades in
 * over 0.3s with a 50% ink overlay, black "featured" first row, one accordion per parent link with its sub links and a
 * promo card, small utility links at the bottom, hamburger icon turning into a cross).
 *
 * The links, texts and images stay Cherry's: they are read from the captured Impact header (navigation drawer + mega
 * menus) and the Impact `<navigation-drawer id="header-sidebar-menu">` is replaced by `<pepper-menu>` (same id, so the
 * header's hamburger button `aria-controls="header-sidebar-menu"` drives it). Behaviour: public/menu/pepper-menu.js,
 * styles: src/app/(store)/pepper-menu.css (scoped under `.ppm`). The Shopify theme prints the same markup
 * (shopify-theme/snippets/pepper-menu-drawer.liquid).
 */

/** Pepper shows its "Fit Guide" link first, as a black row: Cherry has the same link. */
export const FEATURED_LINK_TITLE = "Fit Guide";

type Link = { title: string; url: string };
type Card = { url: string; image: string; title: string; text: string };
type Item = Link & { children: Link[]; cards: Card[]; parent: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export const CHEVRON_SVG =
  '<svg class="ppm__chev-icon" aria-hidden="true" focusable="false" width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2.5 5.25 7.5 10.25 12.5 5.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const CLOSE_SVG =
  '<svg class="icon ppm-icon-close" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M2.5 2.5l15 15M17.5 2.5l-15 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

function parseHeader(html: string) {
  const drawerStart = html.indexOf("<navigation-drawer");
  const drawerEnd = html.indexOf("</navigation-drawer>") + "</navigation-drawer>".length;
  const drawer = html.slice(drawerStart, drawerEnd);

  // mega menu promo images of the desktop header, by top-level title
  const cardsByTitle = new Map<string, Card[]>();
  const desktop = html.slice(0, drawerStart);
  const disclosures = desktop.split('<details is="mega-menu-disclosure"').slice(1);
  for (const d of disclosures) {
    const title = text(d.match(/<summary[^>]*>([\s\S]*?)<svg/)?.[1] ?? "");
    const cards = [...d.matchAll(/<a href="([^"]*)" class="mega-block">[\s\S]*?<img src="([^"]*)"[\s\S]*?<p class="megalink bold"[^>]*>([\s\S]*?)<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => ({
      url: m[1],
      image: m[2],
      title: text(m[3]),
      text: text(m[4]),
    }));
    cardsByTitle.set(title.toLowerCase(), cards);
  }

  // top-level items (first panel) and their sub links (second panel, one wrapper per parent, same order)
  const [mainPanel, ...rest] = drawer.split('<div class="panel gap-8">');
  const subPanel = rest.join("");
  const wrappers = subPanel.split('<div class="panel__wrapper"').slice(1);
  const mainList = mainPanel.slice(mainPanel.indexOf('<ul class="v-stack gap-4">'), mainPanel.indexOf('<div class="panel-footer'));
  let parentIndex = 0;
  const items: Item[] = [...mainList.matchAll(/<li class="h3 sm:h4">([\s\S]*?)<\/li>/g)].map((m) => {
    const li = m[1];
    if (li.includes("data-panel=")) {
      const title = text(li.match(/<span>([\s\S]*?)<\/span>/)?.[1] ?? "");
      const w = wrappers[parentIndex++] ?? "";
      const children = [...w.matchAll(/<a class="group block w-full" href="([^"]*)"><span><span class="reversed-link">([\s\S]*?)<\/span>/g)].map((c) => ({ url: c[1], title: text(c[2]) }));
      const url = desktop.match(new RegExp(`data-url="([^"]*)"[^>]*>${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))?.[1] ?? "#";
      return { title, url, children, cards: cardsByTitle.get(title.toLowerCase()) ?? [], parent: true };
    }
    return { title: text(li), url: li.match(/href="([^"]*)"/)?.[1] ?? "#", children: [], cards: [], parent: false };
  });

  const footer = mainPanel.slice(mainPanel.indexOf('<div class="panel-footer'));
  const social = footer.match(/<ul class="social-media[\s\S]*?<\/ul>/)?.[0] ?? "";
  const locale = footer.match(/<div class="relative">[\s\S]*?<\/x-popover>\s*<\/div>/)?.[0] ?? "";
  const account = footer.match(/<a href="([^"]*)" class="panel-footer__account-link[^"]*">([\s\S]*?)<\/a>/);
  return { drawerStart, drawerEnd, items, social, locale, account: account ? { url: account[1], title: text(account[2]) } : null };
}

function cardHtml(c: Card) {
  return `<a class="ppm__card" href="${esc(c.url)}"><span class="ppm__card-img"><img src="${esc(c.image)}" alt="" width="400" height="400" loading="lazy"></span><span class="ppm__card-info"><span class="ppm__card-title">${esc(c.title)}</span><span class="ppm__card-cta">${esc(c.text)}</span></span></a>`;
}

export function renderPepperMenu(items: Item[], footer: { social: string; locale: string; account: Link | null }) {
  const featured = items.find((i) => !i.parent && i.title.toLowerCase() === FEATURED_LINK_TITLE.toLowerCase());
  const ordered = featured ? [featured, ...items.filter((i) => i !== featured)] : items;
  const rows = ordered
    .map((item, index) => {
      if (item === featured) return `<li class="ppm__item ppm__item--main"><a class="ppm__link" href="${esc(item.url)}">${esc(item.title)}</a></li>`;
      if (!item.parent) return `<li class="ppm__item"><a class="ppm__link" href="${esc(item.url)}">${esc(item.title)}</a></li>`;
      const id = `ppm-sub-${index}`;
      // a parent with only promo images still links to its own page (Pepper's "All Bras" first row)
      const children = item.children.length ? item.children : [{ title: `All ${item.title}`, url: item.url }];
      const links = children.map((c) => `<a class="ppm__sublink" href="${esc(c.url)}">${esc(c.title)}</a>`).join("");
      const cards = item.cards.length ? `<div class="ppm__cards">${item.cards.map(cardHtml).join("")}</div>` : "";
      return `<li class="ppm__item ppm__item--parent"><button type="button" class="ppm__head" aria-expanded="false" aria-controls="${id}"><span>${esc(item.title)}</span><span class="ppm__chev">${CHEVRON_SVG}</span></button><div class="ppm__more" id="${id}" hidden><div class="ppm__sub">${links}${cards}</div></div></li>`;
    })
    .join("");
  const utility = [
    footer.account ? `<li class="ppm__util"><a href="${esc(footer.account.url)}">${esc(footer.account.title)}</a></li>` : "",
    footer.locale ? `<li class="ppm__util ppm__util--locale">${footer.locale}</li>` : "",
    footer.social ? `<li class="ppm__util ppm__util--social">${footer.social}</li>` : "",
  ].join("");
  return `<pepper-menu id="header-sidebar-menu" class="ppm"><div class="ppm__overlay" data-ppm-close></div><div class="ppm__drawer" role="dialog" aria-modal="true" aria-label="Menu" tabindex="-1"><nav class="ppm__nav" aria-label="Main"><ul class="ppm__menu" role="list">${rows}${utility}</ul></nav></div></pepper-menu>`;
}

/** Captured header group HTML with the Impact navigation drawer swapped for the Pepper menu. */
export function withPepperMenu(headerHtml: string) {
  if (!headerHtml.includes("<navigation-drawer")) return headerHtml;
  const { drawerStart, drawerEnd, items, social, locale, account } = parseHeader(headerHtml);
  let out = headerHtml.slice(0, drawerStart) + renderPepperMenu(items, { social, locale, account }) + headerHtml.slice(drawerEnd);
  // hamburger -> cross while the menu is open (Pepper swaps the two icons in the same button)
  out = out.replace(/(<button type="button" class="tap-area lg:hidden" aria-controls="header-sidebar-menu">[\s\S]*?)<\/button>/, `$1${CLOSE_SVG}</button>`);
  return out;
}
