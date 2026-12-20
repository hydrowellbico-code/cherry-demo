import type { Metadata } from "next";
import { RawHtml } from "@/components/RawHtml";
import { renderSearchMain, searchTitle } from "@/lib/render/listing";

export const metadata: Metadata = { title: { absolute: searchTitle("") } };

/** /search: rendered empty at build time; with ?q=… the results are rendered in the browser (src/shim/ShopifyShim.tsx). */
export default function SearchPage() {
  const html = renderSearchMain(new URLSearchParams());
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="search";` }} />
      <RawHtml html={html} />
    </>
  );
}
