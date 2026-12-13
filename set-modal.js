/**
 * Shared set detail modal with left/right image gallery.
 * Sources: Rebrickable catalog image + local "set images" files (+ Brickset extras if keyed).
 */
(function (global) {
  var modal = null;
  var modalCard = null;
  var lightbox = null;
  var lightboxImg = null;
  var lightboxCaption = null;
  var lightboxPrevBtn = null;
  var lightboxNextBtn = null;
  var lightboxItems = [];
  var lightboxIndex = 0;
  var activeSet = null;
  var images = [];
  var index = 0;
  var localManifest = {};
  var bricksetCache = {};
  var BRICKSET_STORE_KEY = "lego_brickset_sets_v2";
  var BRICKSET_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
  var bound = false;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPrice(price) {
    if (price == null || price === "") return "";
    var s = String(price).trim();
    if (!s) return "";
    var n = parseFloat(s.replace(/[^0-9.-]/g, ""));
    if (!isNaN(n)) {
      return "$" + n.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return s;
  }

  function asImageList(entry) {
    if (!entry) return [];
    if (Array.isArray(entry)) return entry.filter(Boolean);
    return [entry];
  }

  function uniqueUrls(list) {
    var seen = {};
    var out = [];
    list.forEach(function (url) {
      if (!url || seen[url]) return;
      seen[url] = true;
      out.push(url);
    });
    return out;
  }

  function primaryFromManifest(entry) {
    var list = asImageList(entry);
    for (var i = 0; i < list.length; i++) {
      if (isBoxSrc(list[i])) return list[i];
    }
    for (var j = 0; j < list.length; j++) {
      if (!isAltOrBuildSrc(list[j]) && !isSlideHeroSrc(list[j])) return list[j];
    }
    return list[0] || "";
  }

  /** PNG/WebP can show the yellow intro card through; JPG catalog shots stay matted. */
  function isAlphaCapableSrc(url) {
    return /\.(png|webp)(?:$|\?)/i.test(String(url || ""));
  }

  /** Cropped home-slider heroes — never use these as the modal/listing primary. */
  function isSlideHeroSrc(url) {
    return /close_shot/i.test(String(url || ""));
  }

  /** Local packaging filenames, e.g. boxprod / Box1 / Prod. */
  function isBoxSrc(url) {
    var s = String(url || "");
    return (
      /boxprod/i.test(s) ||
      /(?:^|[\/_\-])box(?:prod|art)?(?:[\/_\-.]|$)/i.test(s) ||
      /_Box\d/i.test(s) ||
      /(?:^|[\/_\-])prod(?:[\/_\-.]|$)/i.test(s)
    );
  }

  /** Alternate / lifestyle shots — not for library or canvas thumbnails. */
  function isAltOrBuildSrc(url) {
    var s = String(url || "");
    return /(?:^|[\/_\-])alt\d*(?:[\/_\-.]|$)/i.test(s) || /close_shot/i.test(s);
  }

  /** Rebrickable / Brickset catalog art is usually the box. */
  function isCatalogSrc(url) {
    return /(?:cdn\.)?rebrickable\.com|brickset\.com/i.test(String(url || ""));
  }

  /**
   * Prefer packaging/box art for library cards and canvas tiles.
   * Order: local box file → catalog CSV URL → other non-alt local → last resort.
   */
  function catalogImageUrl(baseNum) {
    var num = String(baseNum || "").split("-")[0];
    if (!num) return "";
    return "https://cdn.rebrickable.com/media/sets/" + num + "-1.jpg";
  }

  function listingImage(csvImage, manifestEntry) {
    var local = asImageList(manifestEntry);
    var i;
    for (i = 0; i < local.length; i++) {
      if (isBoxSrc(local[i])) return local[i];
    }
    if (csvImage) return csvImage;
    for (i = 0; i < local.length; i++) {
      if (!isAltOrBuildSrc(local[i]) && !isSlideHeroSrc(local[i])) return local[i];
    }
    return local[0] || "";
  }

  /**
   * Intro card primary: prefer box art (local box file or catalog URL),
   * then any remaining candidate. Skip cropped slider heroes and alt shots.
   */
  function pickPrimarySrc(set, gallery, manifest) {
    var baseNum = String((set && set.setNum) || "").split("-")[0];
    var candidates = [];
    function add(url) {
      if (url && !isSlideHeroSrc(url)) candidates.push(url);
    }
    add(set && set.image);
    asImageList(manifest && manifest[baseNum]).forEach(add);
    if (Array.isArray(set && set.images)) {
      set.images.forEach(add);
    }
    if (Array.isArray(gallery)) {
      gallery.forEach(add);
    }
    for (var i = 0; i < candidates.length; i++) {
      if (isBoxSrc(candidates[i])) return candidates[i];
    }
    for (var j = 0; j < candidates.length; j++) {
      if (isCatalogSrc(candidates[j])) return candidates[j];
    }
    for (var k = 0; k < candidates.length; k++) {
      if (!isAltOrBuildSrc(candidates[k])) return candidates[k];
    }
    return candidates[0] || "";
  }

  function buildGallery(set, manifest) {
    var baseNum = String(set.setNum || "").split("-")[0];
    var urls = [];
    if (set.image) urls.push(set.image);
    asImageList(manifest && manifest[baseNum]).forEach(function (u) {
      urls.push(u);
    });
    if (Array.isArray(set.images)) {
      set.images.forEach(function (u) {
        urls.push(u);
      });
    }
    return uniqueUrls(urls);
  }

  function ensureLightboxDom() {
    if (lightbox) return lightbox;
    lightbox = document.getElementById("setModalLightbox");
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "setModalLightbox";
      lightbox.className = "lightbox";
      lightbox.setAttribute("role", "dialog");
      lightbox.setAttribute("aria-modal", "true");
      lightbox.setAttribute("aria-label", "Photo viewer");
      lightbox.hidden = true;
      lightbox.innerHTML =
        '<button type="button" class="lightbox__close" aria-label="Close">' +
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
        "</button>" +
        '<button type="button" class="lightbox__nav lightbox__nav--prev" aria-label="Previous photo" hidden>' +
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>' +
        "</button>" +
        '<button type="button" class="lightbox__nav lightbox__nav--next" aria-label="Next photo" hidden>' +
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>' +
        "</button>" +
        '<div class="lightbox__backdrop" data-close-lightbox></div>' +
        '<div class="lightbox__content">' +
        '<div class="lightbox__frame">' +
        '<img class="lightbox__img" src="" alt="" />' +
        "</div>" +
        '<p class="lightbox__caption"></p>' +
        "</div>";
      document.body.appendChild(lightbox);
    }
    lightboxImg = lightbox.querySelector(".lightbox__img");
    lightboxCaption = lightbox.querySelector(".lightbox__caption");
    lightboxPrevBtn = lightbox.querySelector(".lightbox__nav--prev");
    lightboxNextBtn = lightbox.querySelector(".lightbox__nav--next");
    return lightbox;
  }

  function isLightboxOpen() {
    return lightbox && !lightbox.hidden && lightbox.classList.contains("lightbox--open");
  }

  function syncLightboxNav() {
    var multi = lightboxItems.length > 1;
    if (lightboxPrevBtn) {
      lightboxPrevBtn.hidden = !multi;
      lightboxPrevBtn.disabled = !multi;
    }
    if (lightboxNextBtn) {
      lightboxNextBtn.hidden = !multi;
      lightboxNextBtn.disabled = !multi;
    }
    if (lightbox) {
      lightbox.classList.toggle("lightbox--has-nav", multi);
      if (multi) {
        lightbox.setAttribute(
          "aria-roledescription",
          "Photo " + (lightboxIndex + 1) + " of " + lightboxItems.length
        );
      } else {
        lightbox.removeAttribute("aria-roledescription");
      }
    }
  }

  function showLightboxItem(i) {
    if (!lightboxItems.length || !lightboxImg) return;
    lightboxIndex = ((i % lightboxItems.length) + lightboxItems.length) % lightboxItems.length;
    var item = lightboxItems[lightboxIndex];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt || "";
    if (lightboxCaption) lightboxCaption.textContent = item.caption || item.alt || "";
    syncLightboxNav();
  }

  function openLightbox(src, alt, caption, items, startIndex) {
    if (!src && !(items && items.length)) return;
    ensureLightboxDom();
    if (!lightboxImg) return;
    if (items && items.length) {
      lightboxItems = items.slice();
      lightboxIndex = typeof startIndex === "number" ? startIndex : 0;
    } else {
      lightboxItems = [{ src: src, alt: alt || "", caption: caption || alt || "" }];
      lightboxIndex = 0;
    }
    showLightboxItem(lightboxIndex);
    lightbox.hidden = false;
    requestAnimationFrame(function () {
      lightbox.classList.add("lightbox--open");
    });
    var closeBtn = lightbox.querySelector(".lightbox__close");
    if (closeBtn) closeBtn.focus();
  }

  function stepLightbox(delta) {
    if (!isLightboxOpen() || lightboxItems.length < 2) return;
    showLightboxItem(lightboxIndex + delta);
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("lightbox--open");
    lightboxItems = [];
    lightboxIndex = 0;
    syncLightboxNav();
    setTimeout(function () {
      if (!lightbox.classList.contains("lightbox--open")) {
        lightbox.hidden = true;
        if (lightboxImg) lightboxImg.src = "";
      }
    }, 200);
  }

  function collectGalleryLightboxItems(fromEl) {
    var root = fromEl && fromEl.closest && fromEl.closest(".set-gallery");
    if (!root) return null;
    var nodes = root.querySelectorAll("[data-lightbox-src]");
    if (!nodes.length) return null;
    var items = [];
    var startIndex = 0;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var src = node.getAttribute("data-lightbox-src");
      if (!src) continue;
      if (node === fromEl) startIndex = items.length;
      items.push({
        src: src,
        alt: node.getAttribute("data-lightbox-alt") || "",
        caption: node.getAttribute("data-lightbox-caption") || "",
      });
    }
    return items.length ? { items: items, startIndex: startIndex } : null;
  }

  function ensureDom() {
    modal = document.getElementById("setModal");
    modalCard = document.getElementById("setModalCard");
    if (!modal || !modalCard || bound) return !!modal;
    bound = true;
    ensureLightboxDom();

    modal.addEventListener("click", function (e) {
      var closer = e.target && e.target.closest && e.target.closest("[data-close-modal]");
      if (closer) close();
      var photo = e.target && e.target.closest && e.target.closest("[data-lightbox-src]");
      if (photo) {
        e.preventDefault();
        e.stopPropagation();
        var gallery = collectGalleryLightboxItems(photo);
        if (gallery) {
          openLightbox(null, null, null, gallery.items, gallery.startIndex);
        } else {
          openLightbox(
            photo.getAttribute("data-lightbox-src"),
            photo.getAttribute("data-lightbox-alt") || "",
            photo.getAttribute("data-lightbox-caption") || ""
          );
        }
      }
    });

    if (lightbox) {
      lightbox.addEventListener("click", function (e) {
        var closer =
          e.target &&
          e.target.closest &&
          (e.target.closest("[data-close-lightbox]") || e.target.closest(".lightbox__close"));
        if (closer) {
          closeLightbox();
          return;
        }
        var prev = e.target && e.target.closest && e.target.closest(".lightbox__nav--prev");
        if (prev) {
          e.preventDefault();
          stepLightbox(-1);
          return;
        }
        var next = e.target && e.target.closest && e.target.closest(".lightbox__nav--next");
        if (next) {
          e.preventDefault();
          stepLightbox(1);
        }
      });
    }

    document.addEventListener("keydown", function (e) {
      if (isLightboxOpen()) {
        if (e.key === "Escape") {
          e.stopPropagation();
          closeLightbox();
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepLightbox(-1);
          return;
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          stepLightbox(1);
          return;
        }
        return;
      }
      if (e.key !== "Escape") return;
      if (!isOpen()) return;
      close();
    });

    return true;
  }

  function isOpen() {
    return modal && !modal.hidden && modal.classList.contains("set-modal--open");
  }

  function galleryHtml(set, urls) {
    var safeName = escapeHtml(set.name || "LEGO set");
    var list = urls && urls.length ? urls.filter(Boolean) : [];
    if (!list.length) list = [""];
    var iconCamera =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
    var html =
      '<div class="set-modal__gallery-head">' +
      sectionHeading(iconCamera, "Photo gallery") +
      "</div>" +
      '<div class="set-gallery-scroll">' +
      '<div class="set-gallery set-gallery--masonry" role="list" aria-label="' +
      safeName +
      ' gallery">';
    for (var i = 0; i < list.length; i++) {
      var src = list[i];
      if (!src) {
        html +=
          '<div class="set-gallery__item set-gallery__item--empty" role="listitem">' +
          '<span class="card__placeholder" style="display:flex">🧱</span>' +
          "</div>";
        continue;
      }
      var alt = safeName + " — photo " + (i + 1);
      html +=
        '<figure class="set-gallery__item" role="listitem">' +
        '<button type="button" class="set-gallery__open is-img-loading" data-lightbox-src="' +
        escapeHtml(src) +
        '" data-lightbox-alt="' +
        alt +
        '" data-lightbox-caption="' +
        alt +
        '" aria-label="Click to expand: ' +
        alt +
        '">' +
        '<span class="img-skeleton" aria-hidden="true"></span>' +
        '<img src="' +
        escapeHtml(src) +
        '" alt="' +
        alt +
        '" loading="' +
        (i < 4 ? "eager" : "lazy") +
        '" decoding="async" onload="this.closest(\'.is-img-loading\')&&this.closest(\'.is-img-loading\').classList.remove(\'is-img-loading\')" onerror="this.onerror=null;this.closest(\'.set-gallery__item\').style.display=\'none\'">' +
        '<span class="set-gallery__overlay" aria-hidden="true">' +
        '<span class="set-gallery__overlay-label">Click to expand</span>' +
        "</span>" +
        "</button>" +
        "</figure>";
    }
    html += "</div></div>";
    return html;
  }

  function starsHtml(rating) {
    if (rating == null || rating === "") return "";
    var n = Number(rating);
    if (isNaN(n)) return "";
    n = Math.max(0, Math.min(5, n));
    var filled = Math.round(n);
    var display = String(Math.round(n * 10) / 10);
    var label = display + " out of 5 stars";
    var html =
      '<div class="set-modal__stars" role="img" aria-label="' +
      escapeHtml(label) +
      '">';
    for (var i = 1; i <= 5; i++) {
      html +=
        '<span class="set-modal__star' +
        (i <= filled ? " set-modal__star--filled" : "") +
        '" aria-hidden="true">' +
        '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.7.7-5 4.6 1.4 6.6L12 17.8 5.9 20.5l1.4-6.6-5-4.6 6.7-.7L12 2.5z"/></svg>' +
        "</span>";
    }
    html += '<span class="set-modal__stars-value">' + escapeHtml(display) + " / 5</span>";
    html += "</div>";
    return html;
  }

  function sectionHeading(iconSvg, title) {
    return (
      '<h3 class="set-modal__section-label">' +
      '<span class="set-modal__section-icon" aria-hidden="true">' +
      iconSvg +
      "</span>" +
      '<span>' +
      escapeHtml(title) +
      "</span>" +
      "</h3>"
    );
  }

  function bodyHtml(set) {
    var baseNum = String(set.setNum || "").split("-")[0];
    var legoUrl = "https://www.lego.com/en-us/product/" + baseNum;
    var piecesStr =
      set.quantity > 1
        ? (set.pieces * set.quantity).toLocaleString() + " pcs (×" + set.quantity + ")"
        : (set.pieces || 0).toLocaleString() + " pcs";
    var priceStr = formatPrice(set.price);
    var qtyBadge = set.quantity > 1 ? '<span class="card__qty">×' + set.quantity + "</span>" : "";
    var favBadge = set.favorite
      ? '<span class="set-fav-badge" data-tooltip="A favorite set" title="A favorite set" aria-label="A favorite set"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.7.7-5 4.6 1.4 6.6L12 17.8 5.9 20.5l1.4-6.6-5-4.6 6.7-.7L12 2.5z"/></svg></span>'
      : "";
    var safeName = escapeHtml(set.name);
    var primarySrc = pickPrimarySrc(set, images, localManifest);
    var iconSeries =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';
    var iconYear =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    var iconPieces =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="10" rx="1"/><circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="6" r="1.5" fill="currentColor" stroke="none"/></svg>';
    var iconExternal =
      '<svg class="card__lego-link-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
    var iconStar =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
    var iconFavoritePart =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
    var iconReview =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
    var iconShop =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';

    function emptyNote(message) {
      return '<p class="set-modal__empty">' + escapeHtml(message) + "</p>";
    }

    function introStat(iconSvg, label, value) {
      return (
        '<div class="set-modal__stat">' +
        '<span class="set-modal__stat-icon" aria-hidden="true">' +
        iconSvg +
        "</span>" +
        '<span class="set-modal__stat-label">' +
        escapeHtml(label) +
        "</span>" +
        '<span class="set-modal__stat-value">' +
        escapeHtml(value) +
        "</span>" +
        "</div>"
      );
    }

    var hasRating = set.starRating != null && set.starRating !== "";
    var ratingBlock =
      '<section class="set-modal__panel-card set-modal__section set-modal__section--rating' +
      (hasRating ? "" : " set-modal__section--empty") +
      '">' +
      sectionHeading(iconStar, "My rating") +
      (hasRating ? starsHtml(set.starRating) : emptyNote("No rating yet")) +
      "</section>";

    var hasFavoritePart = !!(set.favoritePart && String(set.favoritePart).trim());
    var favoritePartBlock =
      '<section class="set-modal__panel-card set-modal__section set-modal__section--favorite-part' +
      (hasFavoritePart ? "" : " set-modal__section--empty") +
      '">' +
      sectionHeading(iconFavoritePart, "Favorite part") +
      (hasFavoritePart
        ? '<p class="set-modal__favorite-part">' + escapeHtml(set.favoritePart) + "</p>"
        : emptyNote("Favorite part not noted yet")) +
      "</section>";

    var hasReview = !!(set.review && String(set.review).trim());
    var reviewBlock =
      '<section class="set-modal__panel-card set-modal__section set-modal__section--review' +
      (hasReview ? "" : " set-modal__section--empty") +
      '">' +
      sectionHeading(iconReview, "Review") +
      (hasReview
        ? '<p class="set-modal__review">' +
          escapeHtml(set.review).replace(/\n/g, "<br>") +
          "</p>"
        : emptyNote("Review not written yet")) +
      "</section>";

    var primaryIsAlpha = isAlphaCapableSrc(primarySrc);
    var introCard =
      '<div class="set-modal__panel-card set-modal__panel-card--intro">' +
        '<div class="set-modal__primary">' +
          (primarySrc
            ? '<div class="set-modal__primary-frame' +
              (primaryIsAlpha ? " set-modal__primary-frame--png" : " set-modal__primary-frame--matte") +
              '">' +
              '<img class="set-modal__primary-img" src="' +
              escapeHtml(primarySrc) +
              '" alt="' +
              safeName +
              '" onerror="this.style.display=\'none\'">' +
              "</div>"
            : '<span class="card__placeholder" style="display:flex;position:relative;height:100%">🧱</span>') +
          favBadge +
          qtyBadge +
        "</div>" +
        '<div class="set-modal__intro-body">' +
          '<div class="card__title-block">' +
            '<div class="card__title" id="setModalTitle"><span class="card__set-num">#' +
            escapeHtml(baseNum) +
            "</span> " +
            safeName +
            "</div>" +
            (priceStr ? '<div class="card__price">' + escapeHtml(priceStr) + "</div>" : "") +
          "</div>" +
          '<div class="set-modal__stats" role="list">' +
            introStat(iconSeries, "Series", set.theme || "—") +
            introStat(iconYear, "Year", set.year ? String(set.year) : "—") +
            introStat(iconPieces, "Pieces", piecesStr) +
          "</div>" +
        "</div>" +
      "</div>";

    return (
      '<div class="set-modal__layout">' +
        '<div class="set-modal__info-col">' +
          '<div class="set-modal__info-stack">' +
            introCard +
            ratingBlock +
            favoritePartBlock +
            reviewBlock +
            '<div class="set-modal__panel-card set-modal__section set-modal__section--link">' +
              sectionHeading(iconShop, "Official page") +
              '<a class="card__lego-link" href="' +
              legoUrl +
              '" target="_blank" rel="noopener noreferrer">See on LEGO.com ' +
              iconExternal +
              "</a>" +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="set-modal__gallery-col">' +
          '<div class="set-modal__panel-card set-modal__panel-card--gallery">' +
            galleryHtml(set, images) +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function render() {
    if (!modalCard || !activeSet) return;
    modalCard.innerHTML = bodyHtml(activeSet);
  }

  /** Local serve.py proxies this path so the browser avoids Brickset CORS. */
  function bricksetApiUrl(method, query) {
    return "/api/brickset/" + method + "?" + query;
  }

  function retailPriceFromBricksetSet(set) {
    var legoCom = (set && (set.LEGOCom || set.legoCom)) || {};
    var us = legoCom.US || legoCom.us || {};
    var retail = us.retailPrice;
    if (retail == null || retail === "") return "";
    return String(retail);
  }

  /** Brickset wants {number}-{variant}, e.g. 60442-1. */
  function bricksetSetNumber(setOrNum) {
    var raw = typeof setOrNum === "string" ? setOrNum : String((setOrNum && setOrNum.setNum) || "");
    raw = raw.trim();
    if (!raw) return "";
    if (raw.indexOf("-") >= 0) return raw;
    return raw + "-1";
  }

  function readBricksetStore() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(BRICKSET_STORE_KEY);
      if (!raw) return {};
      var data = JSON.parse(raw);
      return data && typeof data === "object" ? data : {};
    } catch (e) {
      return {};
    }
  }

  function writeBricksetStore(data) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(BRICKSET_STORE_KEY, JSON.stringify(data));
      }
    } catch (e) {
      // Quota or private mode — memory cache still works for this session.
    }
  }

  function normalizeBricksetEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    var cachedAt = Number(entry.cachedAt) || 0;
    if (!cachedAt || Date.now() - cachedAt > BRICKSET_CACHE_MS) return null;
    return {
      urls: Array.isArray(entry.urls) ? entry.urls.filter(Boolean) : [],
      price: entry.price != null ? String(entry.price) : "",
      // Only use Brickset URLs for the gallery after additional images succeeded.
      galleryComplete: !!entry.galleryComplete,
      cachedAt: cachedAt,
    };
  }

  function getCachedBrickset(baseNum) {
    if (bricksetCache[baseNum]) return bricksetCache[baseNum];
    var stored = normalizeBricksetEntry(readBricksetStore()[baseNum]);
    if (stored) {
      bricksetCache[baseNum] = stored;
      return stored;
    }
    return null;
  }

  function saveBricksetCache(baseNum, result, persist) {
    var entry = {
      urls: uniqueUrls((result && result.urls) || []),
      price: (result && result.price) || "",
      galleryComplete: !!(result && result.galleryComplete),
      cachedAt: Date.now(),
    };
    bricksetCache[baseNum] = entry;
    if (persist) {
      var store = readBricksetStore();
      store[baseNum] = entry;
      writeBricksetStore(store);
    }
    return entry;
  }

  function bricksetGalleryUrls(entry) {
    if (!entry || !entry.galleryComplete) return [];
    return uniqueUrls(entry.urls || []);
  }

  function fetchBricksetForSet(setOrNum) {
    var fullNum = bricksetSetNumber(setOrNum);
    var baseNum = fullNum.split("-")[0];
    if (!baseNum) return Promise.resolve({ urls: [], price: "", galleryComplete: false });

    var cached = getCachedBrickset(baseNum);
    // Reuse complete gallery caches; retry incomplete ones so extras can load.
    if (cached && cached.galleryComplete) return Promise.resolve(cached);

    var config = global.LEGO_CONFIG || {};
    // Local: key from config.js (serve.py proxies as-is).
    // Netlify: BRICKSET_API_KEY is injected by the function; client key optional.
    var key = config.bricksetApiKey || "";

    // userHash is required by the ASMX endpoint even when unused (omit => HTTP 500).
    var params = encodeURIComponent(JSON.stringify({ setNumber: fullNum }));
    var auth = key ? "apiKey=" + encodeURIComponent(key) + "&" : "";
    var url = bricksetApiUrl("getSets", auth + "userHash=&params=" + params);

    return fetch(url)
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (!(data && data.status === "success" && data.sets && data.sets[0])) {
          // Soft-fail for this session only — allow retry later / next visit.
          return saveBricksetCache(
            baseNum,
            { urls: [], price: "", galleryComplete: false },
            false
          );
        }
        var set = data.sets[0];
        var urls = [];
        var price = retailPriceFromBricksetSet(set);
        if (set.image && set.image.imageURL) urls.push(set.image.imageURL);
        var setID = set.setID;
        if (!setID) {
          // Main image only — treat as complete (no extras endpoint to call).
          return saveBricksetCache(
            baseNum,
            { urls: uniqueUrls(urls), price: price, galleryComplete: true },
            true
          );
        }
        var extraUrl = bricksetApiUrl(
          "getAdditionalImages",
          auth + "setID=" + encodeURIComponent(String(setID))
        );
        return fetch(extraUrl)
          .then(function (r2) {
            return r2.json();
          })
          .then(function (extra) {
            if (extra && extra.additionalImages) {
              extra.additionalImages.forEach(function (img) {
                if (img && img.imageURL) urls.push(img.imageURL);
              });
            }
            return saveBricksetCache(
              baseNum,
              { urls: uniqueUrls(urls), price: price, galleryComplete: true },
              true
            );
          })
          .catch(function () {
            // Keep price for this session; do not lock in a partial gallery.
            return saveBricksetCache(
              baseNum,
              { urls: uniqueUrls(urls), price: price, galleryComplete: false },
              false
            );
          });
      })
      .catch(function () {
        return saveBricksetCache(
          baseNum,
          { urls: [], price: "", galleryComplete: false },
          false
        );
      });
  }

  function open(set, options) {
    if (!ensureDom()) return;
    options = options || {};
    if (options.localManifest) localManifest = options.localManifest;
    activeSet = set;
    var baseNum = String(set.setNum || "").split("-")[0];
    var cachedBrickset = getCachedBrickset(baseNum);
    var cachedGallery = bricksetGalleryUrls(cachedBrickset);
    // Prefer a complete Brickset gallery so local/catalog images don't duplicate.
    if (cachedGallery.length) {
      images = cachedGallery.slice();
    } else {
      images = buildGallery(set, localManifest);
    }
    if (!images.length) images = [""];
    index = 0;
    render();
    modal.hidden = false;
    requestAnimationFrame(function () {
      modal.classList.add("set-modal--open");
    });
    document.body.classList.add("modal-open");
    if (options.bodyClass) document.body.classList.add(options.bodyClass);

    try {
      global.dispatchEvent(
        new CustomEvent("lego-set-modal-open", {
          detail: { setNum: set && set.setNum },
        })
      );
    } catch (e) {}

    var openedFor = baseNum;
    fetchBricksetForSet(set).then(function (result) {
      if (!activeSet || String(activeSet.setNum || "").split("-")[0] !== openedFor) return;
      var gallery = bricksetGalleryUrls(result);
      var price = (result && result.price) || "";
      var changed = false;
      if (price && !activeSet.price) {
        activeSet.price = price;
        changed = true;
        try {
          global.dispatchEvent(
            new CustomEvent("lego-brickset-price", {
              detail: { baseNum: openedFor, price: price },
            })
          );
        } catch (e) {}
      }
      if (gallery.length) {
        var same =
          gallery.length === images.length &&
          gallery.every(function (url, i) {
            return url === images[i];
          });
        if (!same) {
          images = gallery;
          changed = true;
        }
      }
      if (changed) render();
    });
  }

  function close() {
    if (!modal) return;
    closeLightbox();
    modal.classList.remove("set-modal--open");
    document.body.classList.remove("modal-open");
    try {
      global.dispatchEvent(new CustomEvent("lego-set-modal-close"));
    } catch (e) {}
    setTimeout(function () {
      if (!modal.classList.contains("set-modal--open")) modal.hidden = true;
    }, 200);
  }

  global.LegoSetModal = {
    open: open,
    close: close,
    isOpen: isOpen,
    primaryFromManifest: primaryFromManifest,
    listingImage: listingImage,
    catalogImageUrl: catalogImageUrl,
    asImageList: asImageList,
    buildGallery: buildGallery,
  };
})(typeof window !== "undefined" ? window : this);
