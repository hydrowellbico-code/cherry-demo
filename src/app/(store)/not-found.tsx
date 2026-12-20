import type { Metadata } from "next";
import { RawHtml } from "@/components/RawHtml";

export const metadata: Metadata = { title: { absolute: "404 Not Found – Cherry" } };

/** Impact `main-not-found` section (big faded "404" behind the message, via theme.css `.not-found`). */
const html = `<section id="shopify-section-template--404__main" class="shopify-section shopify-section--main-not-found"><div class="container">
  <div class="not-found">
    <div class="prose text-center">
      <p class="h2">Page not found</p>
      <p>The page you are looking for does not exist.</p>
<a class="button button--xl"
  
  
  
  
  
  href="/collections/all"
  
  
 >Continue shopping</a></div>
  </div>
</div>
</section>`;

export default function NotFound() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="404";` }} />
      <RawHtml html={html} />
    </>
  );
}
