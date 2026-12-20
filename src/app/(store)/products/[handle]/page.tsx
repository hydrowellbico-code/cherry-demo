import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PepperBundle } from "@/components/pdp/PepperBundle";
import { PepperPdp } from "@/components/pdp/PepperPdp";
import { pageKeyOf, renderMainSection, resolveVariant } from "@/lib/product-page";
import { RawHtml } from "@/components/RawHtml";
import { BUNDLE_HANDLE, announcementMessages, bundleModel, pdpModel } from "@/lib/pepper-pdp";
import { capturedPages } from "@/lib/sections";
import { BASE, withBaseJson } from "@/lib/base";
import { products } from "@/lib/products";
import "./pepper-pdp.css";

type Props = PageProps<"/products/[handle]">;

export const dynamicParams = false;

/** Static export: every captured product page + the bundle builder. */
export function generateStaticParams() {
  const handles = products.map((p) => p.handle).filter((h) => capturedPages[pageKeyOf(h)]);
  return [...handles, BUNDLE_HANDLE].map((handle) => ({ handle }));
}

/**
 * Impact's quick buy drawers (product cards on other pages, `quick-buy-drawer`) fetch `/products/<handle>` and read
 * `<template id="quick-buy-content">` from it: the Pepper page keeps that template from the classic main section.
 */
function quickBuyTemplate(html: string | null) {
  if (!html) return "";
  const start = html.indexOf('<template id="quick-buy-content"');
  if (start < 0) return "";
  let depth = 0;
  for (const m of html.slice(start).matchAll(/<template\b|<\/template>/g)) {
    depth += m[0] === "</template>" ? -1 : 1;
    if (depth === 0) return html.slice(start, start + m.index + m[0].length);
  }
  return "";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  if (handle === BUNDLE_HANDLE) return { title: { absolute: "Buy 1 Get 1 Free Bundle – Cherry" } };
  const page = capturedPages[pageKeyOf(handle)];
  return page ? { title: { absolute: page.title } } : {};
}

/**
 * `/products/<handle>[?variant=<id>|?option_values=<ids>]`: Cherry's product, laid out and behaving like the
 * wearpepper.com product page (src/components/pdp, public/pdp/pepper-pdp.js). The chrome (announcement bar,
 * header, cart drawer, footer) and theme.js keep running around it; the cart goes through the local
 * Shopify-compatible /cart/add.js like the theme's own forms. `/products/buy-1-get-1-free-bundle` is the
 * bundle builder opened by the "Customize This Bundle" card.
 */
export default async function ProductPage({ params }: Props) {
  const { handle } = await params;
  const script = <script src={`${BASE}/pdp/pepper-pdp.js`} defer />;
  const pageType = <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="product";` }} />;

  if (handle === BUNDLE_HANDLE) {
    return (
      <>
        {pageType}
        <PepperBundle m={withBaseJson(bundleModel())} />
        {script}
      </>
    );
  }

  if (!capturedPages[pageKeyOf(handle)]) notFound();
  const variant = resolveVariant(handle, { variant: null, optionValues: null });
  const raw = pdpModel(handle, variant?.id ?? null);
  const m = raw && withBaseJson(raw);
  if (!m) notFound();
  const messages = announcementMessages();
  return (
    <>
      {pageType}
      <PepperPdp m={m} stickyMessage={messages[1] ?? messages[0] ?? ""} />
      <RawHtml html={quickBuyTemplate(renderMainSection(handle, variant))} />
      {script}
    </>
  );
}
