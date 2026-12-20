/* Loox star ratings for markup inserted after load (section re-renders, quick buy, cart drawer, predictive
 * search): upgrades `<div class="loox-rating" data-rating data-raters>` placeholders like loox.js does. */
(function () {
  if (window.__cherryLooxRatings) return;
  window.__cherryLooxRatings = true;

  function star(fill, title) {
    return (
      '<svg class="loox-icon" viewBox="0 0 24 24" data-lx-fill="' + fill + '" aria-hidden="true"' +
      (title ? ' role="presentation"><title>' + title + "</title>" : ">") +
      '<use href="#looxicons-rating-icon"></use></svg>'
    );
  }

  function upgrade(el) {
    if (el.hasAttribute("data-rating-upgraded")) return;
    var rating = parseFloat(el.getAttribute("data-rating") || "0");
    var raters = el.getAttribute("data-raters") || "0";
    var label = raters + " reviews";
    var html = "";
    for (var i = 1; i <= 5; i++) {
      var fill = rating >= i - 0.5 ? "full" : rating >= i - 0.75 ? "half" : "empty";
      html += star(fill, i === 1 ? label : "");
    }
    el.setAttribute("title", label);
    el.setAttribute("aria-label", label);
    el.setAttribute("role", "figure");
    el.setAttribute("data-rating-upgraded", "1");
    el.innerHTML =
      '<div class="loox-rating-content">' + html + '<span class="loox-rating-label" aria-hidden="true">&nbsp;(' + raters + ")</span></div>";
  }

  function scan(root) {
    if (root.matches && root.matches(".loox-rating")) upgrade(root);
    if (root.querySelectorAll) root.querySelectorAll(".loox-rating:not([data-rating-upgraded])").forEach(upgrade);
    // quick buy / drawers keep their content in <template>s until opened
    if (root.querySelectorAll) root.querySelectorAll("template").forEach(function (t) { scan(t.content); });
  }

  scan(document);
  new MutationObserver(function (records) {
    records.forEach(function (r) {
      r.addedNodes.forEach(function (n) {
        if (n.nodeType === 1) scan(n);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
