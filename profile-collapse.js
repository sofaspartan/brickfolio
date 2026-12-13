// Shared collapsible profile banner (library, shelf, about, faq, gallery)
(function () {
  var banner = document.querySelector(".hero--collapsible");
  var toggle = document.querySelector(".hero--collapsible .hero__toggle");
  if (!banner || !toggle) return;

  var pageKey = banner.id || "profile";
  var key = "lego_profile_collapsed_" + pageKey;
  var compactTag = banner.querySelector(".hero__compact-tag");

  function applyCollapsed(collapsed) {
    banner.setAttribute("data-collapsed", collapsed ? "true" : "false");
    toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    toggle.title = collapsed ? "Expand" : "Minimize";
    if (compactTag) {
      if (collapsed) compactTag.removeAttribute("tabindex");
      else compactTag.setAttribute("tabindex", "0");
    }
  }

  // Always start minimized; Expand only lasts for the current visit.
  applyCollapsed(true);
  try {
    localStorage.setItem(key, "1");
  } catch (e) {}

  toggle.addEventListener("click", function () {
    var collapsing = banner.getAttribute("data-collapsed") !== "true";
    applyCollapsed(collapsing);
    try {
      localStorage.setItem(key, collapsing ? "1" : "0");
    } catch (err) {}
    // Replay expanded number ticker when opening the full banner.
    if (!collapsing && typeof window.LegoReplayHeroStats === "function") {
      window.LegoReplayHeroStats();
    }
  });
})();
