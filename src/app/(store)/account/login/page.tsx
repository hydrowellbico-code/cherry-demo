import type { Metadata } from "next";
import { RawHtml } from "@/components/RawHtml";

export const metadata: Metadata = { title: { absolute: "Account – Cherry" } };

/**
 * The original redirects to Shopify's hosted customer-accounts sign-in. The clone renders the Impact theme's own
 * login template (`main-login`: customer-form box, floating-label inputs) inside the store chrome instead.
 * Submitting stays local: public/js/store-forms.js is not involved, the form simply has no backend.
 */
const field = (id: string, type: string, name: string, label: string, extra = "") => `<div class="form-control"><input id="${id}" class="input is-floating" type="${type}" name="${name}" placeholder=" " ${extra}><label for="${id}" class="floating-label">${label}</label></div>`;

const html = `<section id="shopify-section-template--login__main" class="shopify-section shopify-section--main-customers-login"><div class="container">
  <div class="customer-form">
    <div class="customer-form__box bg-secondary">
      <div class="customer-form__box-inner text-center">
        <div class="v-stack gap-8">
          <div class="v-stack gap-4">
            <h1 class="h2">Login</h1>
            <p>Sign in or create an account to manage your orders.</p>
          </div>
          <form method="post" action="/account/login" id="customer_login" accept-charset="UTF-8" class="form" data-local-login><input type="hidden" name="form_type" value="customer_login"><div class="fieldset">${field("customer-login-email", "email", "customer[email]", "E-mail", 'autocomplete="email" required')}${field("customer-login-password", "password", "customer[password]", "Password", 'autocomplete="current-password" required')}</div>
            <div class="v-stack gap-4">
              <p class="text-sm"><a href="/account/login#recover" class="link text-subdued">Forgot your password?</a></p>
              <button type="submit" class="button button--xl w-full">Login</button>
              <p class="text-sm">Don't have an account? <a href="/account/login#register" class="link">Create one</a></p>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</div>
</section>`;

export default function LoginPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="customers/login";` }} />
      <RawHtml html={html} />
    </>
  );
}
