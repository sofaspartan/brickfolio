/**
 * Reveal animation: add .reveal--visible when .reveal elements enter the viewport.
 * Watches for dynamically added .reveal elements (e.g. grid cards) via MutationObserver.
 */
(function () {
  var observer;
  var seen = new WeakSet();

  function observeEl(el) {
    if (!el || typeof el.classList === "undefined" || !el.classList.contains("reveal") || seen.has(el)) return;
    seen.add(el);
    observer.observe(el);
  }

  function init() {
    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal--visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0 }
    );

    document.querySelectorAll(".reveal").forEach(observeEl);

    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) {
            if (node.classList && node.classList.contains("reveal")) observeEl(node);
            node.querySelectorAll && node.querySelectorAll(".reveal").forEach(observeEl);
          }
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
