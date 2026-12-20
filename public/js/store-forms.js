/*
 * Local stand-ins for the Shopify customer / contact form posts (no network):
 * the footer newsletter form (POST /contact, form_type=customer) and any contact form show the
 * success state Shopify renders after `?customer_posted=true` / `?contact_posted=true`.
 */
(function () {
  var ICON =
    '<svg role="presentation" focusable="false" width="16" height="16" class="icon icon-success" viewBox="0 0 16 16">' +
    '<path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Z" fill="currentColor"></path>' +
    '<path d="m5 8.255 2.133 2.133L11.5 5.5" stroke="rgb(var(--success-background))" stroke-width="2" fill="none"></path></svg>';

  function message(form) {
    var type = form.querySelector('input[name="form_type"]');
    return type && type.value === "customer"
      ? "You have been subscribed to our newsletter."
      : "Thanks for contacting us. We'll get back to you as soon as possible.";
  }

  function showSuccess(form) {
    var banner = document.createElement("p");
    banner.className = "banner banner--success";
    banner.setAttribute("role", "alert");
    banner.innerHTML = ICON + "<span>" + message(form) + "</span>";
    form.replaceChildren(banner);
  }

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      var action = form.getAttribute("action") || "";
      if (form.hasAttribute("data-local-login")) {
        // account login: no customer accounts backend in the clone
        event.preventDefault();
        if (form.reportValidity && !form.reportValidity()) return;
        var note = form.querySelector(".banner") || document.createElement("p");
        note.className = "banner banner--error";
        note.setAttribute("role", "alert");
        note.textContent = "Incorrect email or password.";
        form.prepend(note);
        return;
      }
      if (!/^(?:\/[a-z0-9-]+)?\/contact(?:[#?]|$)/.test(action)) return;
      event.preventDefault();
      if (!form.reportValidity || form.reportValidity()) showSuccess(form);
    },
    true,
  );

  // No-JS / direct POST fallback: /contact redirects back with Shopify's success flag.
  function fromQuery() {
    var params = new URLSearchParams(location.search);
    if (params.get("customer_posted") !== "true" && params.get("contact_posted") !== "true") return;
    var form = document.querySelector(location.hash && location.hash.length > 1 ? location.hash : 'form[action*="/contact"]');
    if (form instanceof HTMLFormElement) showSuccess(form);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fromQuery);
  else fromQuery();
})();
