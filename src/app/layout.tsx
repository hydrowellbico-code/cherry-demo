import type { Metadata } from "next";
import document from "@/data/document.json";
import { THEME_ASSETS, importMap, shopifyGlobals, themeVariablesScript } from "@/lib/document";
import { BASE, withBase } from "@/lib/base";
import PortfolioBanner from "@/components/PortfolioBanner";
import ShopifyShim from "@/shim/ShopifyShim";
import { shimHeadScript } from "@/shim/head-script";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Cherry", template: "%s – Cherry" },
  description: "Cherry – push-up bras designed for small cups. Front-end recreation (portfolio demo).",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        {document.externalStylesheets.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {/* Original theme CSS, served from public/css (built by scripts/prepare.py): Next's CSS pipeline
            can't parse theme.css (`::part():not()`), so these stay plain stylesheet links like on the original */}
        {/* eslint-disable @next/next/no-css-tags */}
        <link rel="stylesheet" href={`${BASE}/css/theme-settings.css`} />
        <link rel="stylesheet" href={`${BASE}/css/theme-impact.css`} />
        <link rel="stylesheet" href={`${BASE}/css/theme-kopstorm.css`} />
        {/* eslint-enable @next/next/no-css-tags */}
        {/* Original Impact runtime: web components for drawers, carousels, variant pickers, cart… */}
        <script dangerouslySetInnerHTML={{ __html: shimHeadScript }} />
        <script dangerouslySetInnerHTML={{ __html: withBase(themeVariablesScript("index")) }} />
        <script type="importmap" dangerouslySetInnerHTML={{ __html: importMap }} />
        {/* module scripts are deferred, not synchronous; they must stay plain tags for the importmap */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script type="module" src={`${THEME_ASSETS}/vendor.min.js`} />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script type="module" src={`${THEME_ASSETS}/theme.js`} />
        <script dangerouslySetInnerHTML={{ __html: shopifyGlobals }} />
        {/* predictive-search reads this to pick the predictive API */}
        <script id="shopify-features" type="application/json" dangerouslySetInnerHTML={{ __html: '{"predictiveSearch":true,"locale":"en"}' }} />
      </head>
      <body className="zoom-image--enabled">
        <PortfolioBanner />
        {children}
        <ShopifyShim />
      </body>
    </html>
  );
}
