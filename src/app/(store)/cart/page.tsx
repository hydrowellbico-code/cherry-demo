import type { Metadata } from "next";
import { RawHtml } from "@/components/RawHtml";
import { emptyCart } from "@/lib/cart";
import { PPC_MAIN_SECTION_ID, renderPepperCartPage } from "@/lib/render/pepper-cart";
import { capturedPages, readSection, templateSections } from "@/lib/sections";

export const metadata: Metadata = { title: { absolute: capturedPages.cart?.title ?? "Your Shopping Cart" } };

/** /cart: the captured cart template with its main section rendered from the cookie cart (Pepper-style cart page). */
export default function CartPage() {
  const cart = emptyCart(); // filled client-side from localStorage (ShopifyShim)
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="cart";` }} />
      {templateSections("cart").map((s) => (
        <RawHtml key={s.id} html={s.id === PPC_MAIN_SECTION_ID ? renderPepperCartPage(cart) : readSection(s.file)} />
      ))}
    </>
  );
}
