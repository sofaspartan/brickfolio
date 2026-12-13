// Shared page nav: hamburger super-menu + collection spotlight
(function () {
  var toggle = document.querySelector(".page-nav-toggle");
  var nav = document.getElementById("pageNav");
  if (!toggle || !nav) return;

  // slideImage = cropped hero for the home slider only.
  // image = regular listing photo for supermenu + modal.
  var SPOTLIGHT_CANDIDATES = [
    {
      setNum: "71426",
      name: "Piranha Plant",
      theme: "LEGO Super Mario",
      year: 2023,
      pieces: 540,
      slideImage: "images/close_shot_pirhana.png",
      image: "set images/71426_alt1.webp",
    },
    {
      setNum: "21345",
      name: "Polaroid OneStep SX-70",
      theme: "LEGO Ideas",
      year: 2024,
      pieces: 516,
      slideImage: "images/close_shot_Polaroid.png",
      image: "set images/21345_alt1.png",
    },
    {
      setNum: "31216",
      name: "Keith Haring – Dancing Figures",
      theme: "LEGO® Art",
      year: 2025,
      pieces: 1773,
      slideImage: "images/close_shot_Dancing.png",
      image: "set images/31216_boxprod_v39_en-gb.png",
    },
    {
      setNum: "31208",
      name: "Hokusai - The Great Wave",
      theme: "LEGO® Art",
      year: 2023,
      pieces: 1810,
      slideImage: "images/close_shot_Wave.png",
      image: "set images/31208_alt1.png",
    },
    {
      setNum: "21333",
      name: "The Starry Night",
      theme: "LEGO Ideas",
      year: 2022,
      pieces: 2316,
      slideImage: "images/close_shot_Starry.png",
      image: "set images/21333_alt1.png",
    },
    {
      setNum: "10309",
      name: "Succulents",
      theme: "Botanicals",
      year: 2022,
      pieces: 771,
      slideImage: "images/close_shot_Succulents.png",
      image: "set images/10309_alt1.png",
    },
  ];

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setOpen(open) {
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    nav.classList.toggle("page-nav--open", open);
    document.body.classList.toggle("nav-open", open);
  }

  function listingImage(s) {
    if (!s) return "";
    // Never use cropped slider heroes for cards/modals.
    if (s.image && !/close_shot/i.test(s.image)) return s.image;
    return "";
  }

  function toModalSet(s) {
    var base = String(s.setNum || "").split("-")[0];
    var setNum = String(s.setNum || "");
    if (setNum && setNum.indexOf("-") < 0) setNum = setNum + "-1";
    var qty =
      (window.MY_SET_QUANTITIES && window.MY_SET_QUANTITIES[base]) ||
      s.quantity ||
      1;
    return {
      setNum: setNum,
      name:
        (window.MY_SET_NAME_OVERRIDE && window.MY_SET_NAME_OVERRIDE[base]) ||
        s.name ||
        "",
      theme: (window.MY_SETS && window.MY_SETS[base]) || s.theme || "",
      year: s.year || "",
      pieces:
        (window.MY_SET_PIECES_OVERRIDE && window.MY_SET_PIECES_OVERRIDE[base]) ||
        s.pieces ||
        0,
      image: listingImage(s),
      quantity: qty,
      price: (window.MY_SET_PRICES && window.MY_SET_PRICES[base]) || s.price || "",
      starRating:
        window.MY_SET_STAR_RATINGS && window.MY_SET_STAR_RATINGS[base] != null
          ? window.MY_SET_STAR_RATINGS[base]
          : s.starRating != null
            ? s.starRating
            : null,
      review:
        (window.MY_SET_REVIEWS && window.MY_SET_REVIEWS[base]) || s.review || "",
      favorite: !!(window.MY_SET_FAVORITES && window.MY_SET_FAVORITES[base]),
      favoritePart:
        (window.MY_SET_FAVORITE_PARTS && window.MY_SET_FAVORITE_PARTS[base]) ||
        s.favoritePart ||
        "",
    };
  }

  function openSpotlightSet(s) {
    if (!window.LegoSetModal || !s) return;
    setOpen(false);
    window.LegoSetModal.open(toModalSet(s));
  }

  window.LegoOpenSpotlightSet = openSpotlightSet;
  window.LEGO_SPOTLIGHT_CANDIDATES = SPOTLIGHT_CANDIDATES;

  function renderSpotlight() {
    var host = document.getElementById("pageNavSpotlight");
    if (!host) return;
    var pick = SPOTLIGHT_CANDIDATES[Math.floor(Math.random() * SPOTLIGHT_CANDIDATES.length)];
    if (!pick) {
      host.hidden = true;
      return;
    }
    var baseNum = String(pick.setNum).split("-")[0];
    var thumb = listingImage(pick);
    host.hidden = false;
    host.innerHTML =
      '<p class="page-nav__spotlight-label">' +
      '<span class="page-nav__spotlight-label-icon" aria-hidden="true">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14 18.18 21.02 12 17.77 5.82 21.02 7 14 2 9.27 8.91 8.26 12 2"/></svg>' +
      "</span>" +
      "Spotlight</p>" +
      '<button type="button" class="page-nav__spotlight-card" data-spotlight-open>' +
      '<span class="page-nav__spotlight-media">' +
      (thumb
        ? '<img src="' +
          escapeHtml(thumb) +
          '" alt="" loading="lazy" onerror="this.style.display=\'none\'">'
        : "") +
      "</span>" +
      '<span class="page-nav__spotlight-body">' +
      '<span class="page-nav__spotlight-title"><span class="card__set-num">#' +
      escapeHtml(baseNum) +
      "</span> " +
      escapeHtml(pick.name) +
      "</span>" +
      '<span class="page-nav__spotlight-cta">Go to set <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></span>' +
      "</span>" +
      "</button>";

    var btn = host.querySelector("[data-spotlight-open]");
    if (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openSpotlightSet(pick);
      });
    }
  }

  var closeBtn = nav.querySelector(".page-nav__close");

  toggle.addEventListener("click", function (e) {
    e.stopPropagation();
    var willOpen = toggle.getAttribute("aria-expanded") !== "true";
    setOpen(willOpen);
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    });
  }

  document.addEventListener("click", function (e) {
    if (!nav.classList.contains("page-nav--open")) return;
    if (nav.contains(e.target) || toggle.contains(e.target)) return;
    setOpen(false);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setOpen(false);
  });

  nav.querySelectorAll("a.page-nav__link").forEach(function (link) {
    link.addEventListener("click", function () {
      setOpen(false);
    });
  });

  renderSpotlight();
})();
