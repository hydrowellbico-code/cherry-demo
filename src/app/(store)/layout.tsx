import { RawHtml } from "@/components/RawHtml";
import { LooxRatings } from "@/components/LooxRatings";
import { BASE } from "@/lib/base";
import { readSection } from "@/lib/sections";
import { emptyCart } from "@/lib/cart";
import { patchHeaderCount } from "@/lib/render/cart";
import { renderPepperCartDrawer } from "@/lib/render/pepper-cart";
import { withPepperMenu } from "@/lib/render/pepper-menu";
import "./pepper-cart.css";
import "./pepper-menu.css";

const group = (name: string) => readSection(`_group__${name}.html`);

/**
 * Store chrome in the original document order: drawer templates, header-group, overlay-group,
 * then <main> holding the template sections followed by the footer-group (Impact puts the footer inside <main>).
 */
export default function StoreLayout({ children }: { children: React.ReactNode }) {
  // static export: rendered empty; src/shim/ShopifyShim.tsx restores the localStorage cart after load
  const cart = emptyCart();
  return (
    <>
      <LooxRatings />
      <RawHtml html={readSection("_body_prelude.html")} />
      <RawHtml html={group("announcement-bar")} />
      <RawHtml html={withPepperMenu(patchHeaderCount(group("header"), cart))} />
      <RawHtml html={renderPepperCartDrawer(cart)} />
      <RawHtml html={group("search-drawer")} />
      <main role="main" id="main" className="anchor">
        {children}
        <RawHtml html={group("footer")} />
      </main>
      <RawHtml html={readSection("_body_tail.html")} />
      {/* newsletter / contact forms: local success state (no network)*/}
      <script src={`${BASE}/js/store-forms.js`} async />
      {/* Pepper-style cart drawer + /cart page behaviour (render/pepper-cart.ts markup) */}
      <script src={`${BASE}/cart/pepper-cart.js`} defer />
      {/* Pepper-style mobile menu (render/pepper-menu.ts markup) */}
      <script src={`${BASE}/menu/pepper-menu.js`} defer />
    </>
  );
}
