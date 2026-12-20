/* Parent-page side of the local Loox reviews widget (what loox.js does on the store page):
 * auto-height of #looxReviewsFrame from the iframe's "resize" messages, "scroll_to_view", and the
 * review quick view popup opened when a review card is clicked inside the iframe. */
(function () {
  if (window.__cherryLooxParent) return;
  window.__cherryLooxParent = true;

  var STYLE =
    ".cherry-loox-qv{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);opacity:0;transition:opacity .2s ease;font-family:Inter,sans-serif}" +
    ".cherry-loox-qv.is-open{opacity:1}" +
    ".cherry-loox-qv__box{position:relative;display:flex;background:#fff;color:#282828;width:min(900px,calc(100vw - 32px));max-height:calc(100vh - 64px);overflow:auto;border-radius:4px;box-shadow:0 10px 40px rgba(0,0,0,.25)}" +
    ".cherry-loox-qv__img{flex:0 0 55%;background:#000;display:flex;align-items:center;justify-content:center}" +
    ".cherry-loox-qv__img img{display:block;width:100%;height:auto;max-height:calc(100vh - 64px);object-fit:contain}" +
    ".cherry-loox-qv__main{flex:1 1 auto;padding:32px 28px;min-width:0}" +
    ".cherry-loox-qv__name{font-size:16px;font-weight:600;display:flex;align-items:center;gap:8px}" +
    ".cherry-loox-qv__verified{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:400}" +
    ".cherry-loox-qv__verified svg{width:14px;height:14px}" +
    ".cherry-loox-qv__date{color:#73777B;font-size:12px;margin-top:4px}" +
    ".cherry-loox-qv__stars{display:flex;gap:2px;margin:12px 0;color:#000}" +
    ".cherry-loox-qv__stars svg{width:18px;height:18px}" +
    ".cherry-loox-qv__text{font-size:14px;line-height:21px;white-space:pre-wrap}" +
    ".cherry-loox-qv__meta{margin-top:16px;font-size:12px;color:#a3a3a3}.cherry-loox-qv__meta b{display:block;color:#282828;font-weight:400;font-size:13px}" +
    ".cherry-loox-qv__close{position:absolute;top:8px;right:14px;font-size:30px;line-height:30px;cursor:pointer;background:none;border:0;color:#282828;z-index:1}" +
    "@media (max-width:644px){.cherry-loox-qv__box{flex-direction:column}.cherry-loox-qv__img{flex:none}.cherry-loox-qv__main{padding:20px}}";

  var STAR_FULL =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 9.425c0 .212-.125.443-.375.693l-5.236 5.105 1.24 7.212c.01.067.015.164.015.289a.85.85 0 0 1-.151.511.51.51 0 0 1-.44.21c-.183 0-.375-.058-.577-.174L12 19.869l-6.476 3.404c-.212.115-.404.173-.577.173-.202 0-.353-.07-.454-.21a.85.85 0 0 1-.152-.511c0-.058.01-.154.03-.289l1.24-7.211-5.25-5.106C.12 9.858 0 9.628 0 9.425c0-.355.27-.577.808-.663l7.24-1.053 3.245-6.562c.183-.395.418-.592.707-.592s.524.197.707.592l3.245 6.562 7.24 1.053c.539.086.808.308.808.663Z"/></svg>';
  var STAR_LINE =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m16.399 14.574 4.413-4.283-6.086-.894L12 3.887l-2.726 5.51-6.086.894L7.6 14.574l-1.053 6.072L12 17.776l5.438 2.87-1.039-6.072ZM24 9.425c0 .212-.125.443-.375.693l-5.236 5.105 1.24 7.212c.01.067.015.164.015.289 0 .48-.197.72-.591.72-.183 0-.375-.057-.577-.172L12 19.867l-6.476 3.404c-.212.115-.404.173-.577.173-.202 0-.353-.07-.454-.21a.85.85 0 0 1-.152-.511c0-.058.01-.154.03-.289l1.24-7.211-5.25-5.106C.12 9.858 0 9.628 0 9.425c0-.355.27-.577.808-.663l7.24-1.053 3.245-6.562c.183-.395.418-.592.707-.592s.524.197.707.592l3.245 6.562 7.24 1.053c.539.086.808.308.808.663Z"/></svg>';
  var VERIFIED =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m10.6 16.6 7.05-7.05-1.4-1.4-5.65 5.65-2.85-2.85-1.4 1.4 4.25 4.25ZM12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20Z"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function frameFor(source) {
    var frames = document.querySelectorAll("iframe#looxReviewsFrame");
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === source) return frames[i];
    return frames[0] || null;
  }

  function setHeight(frame, h) {
    if (!frame || !h) return;
    frame.style.height = h + "px";
    frame.setAttribute("height", h + "px");
    var wrap = frame.closest("#looxReviews");
    if (wrap) wrap.style.height = h + "px";
  }

  var styleAdded = false;
  function openQuickview(frame, postId) {
    var productId = (frame && frame.closest("#looxReviews") && frame.closest("#looxReviews").getAttribute("data-product-id")) || "0";
    fetch("/loox/reviews/" + productId + "?review=" + encodeURIComponent(postId))
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (rv) {
        if (!rv) return;
        if (!styleAdded) {
          var st = document.createElement("style");
          st.textContent = STYLE;
          document.head.appendChild(st);
          styleAdded = true;
        }
        var stars = "";
        for (var i = 1; i <= 5; i++) stars += i <= rv.rating ? STAR_FULL : STAR_LINE;
        var date = new Date(rv.time).toLocaleDateString();
        var el = document.createElement("div");
        el.className = "cherry-loox-qv";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        el.innerHTML =
          '<div class="cherry-loox-qv__box">' +
          '<button type="button" class="cherry-loox-qv__close" aria-label="Close">&times;</button>' +
          (rv.image ? '<div class="cherry-loox-qv__img"><img src="' + esc(rv.image) + '" alt=""></div>' : "") +
          '<div class="cherry-loox-qv__main"><div class="cherry-loox-qv__name">' + esc(rv.name) +
          (rv.verified ? '<span class="cherry-loox-qv__verified">' + VERIFIED + "Verified</span>" : "") +
          '</div><div class="cherry-loox-qv__date">' + esc(date) + '</div><div class="cherry-loox-qv__stars">' + stars +
          '</div><div class="cherry-loox-qv__text">' + esc(rv.text) + "</div>" +
          (rv.itemType ? '<div class="cherry-loox-qv__meta">Item type:<b>' + esc(rv.itemType) + "</b></div>" : "") +
          "</div></div>";
        var prevOverflow = document.documentElement.style.overflow;
        document.documentElement.style.overflow = "hidden";
        function close() {
          el.classList.remove("is-open");
          document.documentElement.style.overflow = prevOverflow;
          document.removeEventListener("keydown", onKey);
          setTimeout(function () {
            el.remove();
          }, 200);
        }
        function onKey(e) {
          if (e.key === "Escape") close();
        }
        el.addEventListener("click", function (e) {
          if (e.target === el || e.target.closest(".cherry-loox-qv__close")) close();
        });
        document.addEventListener("keydown", onKey);
        document.body.appendChild(el);
        requestAnimationFrame(function () {
          el.classList.add("is-open");
        });
        el.querySelector(".cherry-loox-qv__close").focus();
      });
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin) return;
    var data = event.data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }
    if (!data || typeof data !== "object") return;
    var frame = frameFor(event.source);
    if (data.type === "resize") setHeight(frame, Number(data.height));
    else if (data.type === "scroll_to_view" && frame) frame.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (data.type === "quickview" && data.postId) openQuickview(frame, data.postId);
  });

  // "resize" messages posted before this script ran are lost (the widget only re-posts on height changes):
  // the frame is same-origin, so measure it directly once its masonry layout has settled.
  function measure(frame) {
    try {
      var doc = frame.contentDocument;
      if (doc && doc.readyState === "complete" && doc.body && doc.body.className === "grid-active") {
        setHeight(frame, doc.documentElement.offsetHeight);
      }
    } catch {
      /* cross-origin: rely on messages */
    }
  }
  document.querySelectorAll("iframe#looxReviewsFrame").forEach(function (frame) {
    frame.addEventListener("load", function () {
      setTimeout(function () { measure(frame); }, 500);
    });
    var tries = 0;
    var timer = setInterval(function () {
      measure(frame);
      if (++tries >= 10) clearInterval(timer);
    }, 300);
  });
})();
