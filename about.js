// About page: loads collection stats and updates the page
(function () {
  const statSets = document.getElementById("aboutStatSets");
  const statPieces = document.getElementById("aboutStatPieces");
  const statWishlist = document.getElementById("aboutStatWishlist");

  function parseCSV(text) {
    const lines = [];
    let current = "";
    let row = [];
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') inQuotes = !inQuotes;
      else if (inQuotes) current += c;
      else if (c === ",") { row.push(current); current = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(current);
        if (row.some((cell) => cell !== "")) lines.push(row);
        row = [];
        current = "";
      } else current += c;
    }
    if (current || row.length) {
      row.push(current);
      if (row.some((cell) => cell !== "")) lines.push(row);
    }
    return lines;
  }

  function loadData() {
    const MY_SETS = window.MY_SETS || {};
    const WISHLIST_SETS = window.WISHLIST_SETS || {};
    const MY_SET_QUANTITIES = window.MY_SET_QUANTITIES || {};
    const MY_SET_PIECES_OVERRIDE = window.MY_SET_PIECES_OVERRIDE || {};

    return fetch("sets.csv").then((r) => r.text()).then((csvText) => {
      const rows = parseCSV(csvText);
      const header = rows[0];
      const setNumIdx = header.indexOf("set_num");
      const nameIdx = header.indexOf("name");
      const yearIdx = header.indexOf("year");
      const numPartsIdx = header.indexOf("num_parts");

      const seen = {};
      const sets = [];
      rows.slice(1).forEach((r) => {
        const baseNum = (r[setNumIdx] || "").split("-")[0];
        if (!baseNum || !MY_SETS[baseNum] || seen[baseNum]) return;
        seen[baseNum] = true;
        sets.push({
          pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? (parseInt(r[numPartsIdx], 10) || 0),
          quantity: MY_SET_QUANTITIES[baseNum] || 1,
        });
      });
      Object.keys(MY_SETS).forEach((num) => {
        const baseNum = String(num).split("-")[0];
        if (!baseNum || seen[baseNum]) return;
        seen[baseNum] = true;
        sets.push({
          pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? 0,
          quantity: MY_SET_QUANTITIES[baseNum] || 1,
        });
      });

      const wishSeen = {};
      const wishlistSets = [];
      rows.slice(1).forEach((r) => {
        const baseNum = (r[setNumIdx] || "").split("-")[0];
        if (!baseNum || !WISHLIST_SETS[baseNum] || wishSeen[baseNum]) return;
        wishSeen[baseNum] = true;
        wishlistSets.push(r);
      });
      Object.keys(WISHLIST_SETS).forEach((num) => {
        const baseNum = String(num).split("-")[0];
        if (!baseNum || wishSeen[baseNum]) return;
        wishSeen[baseNum] = true;
        wishlistSets.push([baseNum]);
      });

      return { sets, wishlistSets };
    });
  }

  function loadParts() {
    var url = (typeof window !== "undefined" && window.LEGO_LOOSE_PARTS_URL) || "loose_parts.csv";
    return fetch(url)
      .then((r) => r.text())
      .then((text) => {
        const rows = parseCSV(text);
        const qtyIdx = rows[0].indexOf("Quantity");
        return rows.slice(1).reduce((sum, r) => sum + (parseInt(r[qtyIdx], 10) || 1), 0);
      })
      .catch(() => 0);
  }

  function setProfileAge() {
    const el = document.getElementById("aboutProfileAge");
    if (!el) return;
    const birth = new Date(1992, 3, 11); // April 11, 1992
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age--;
    el.textContent = age;
  }

  setProfileAge();

  var dataReady = (typeof window !== "undefined" && window.LEGO_DATA_READY) || Promise.resolve();
  Promise.all([dataReady, loadData(), loadParts()]).then(function (results) {
    var sets = results[1].sets;
    var wishlistSets = results[1].wishlistSets;
    var partsTotal = results[2];
    const totalSets = sets.reduce((a, b) => a + b.quantity, 0);
    const piecesFromSets = sets.reduce((a, b) => a + b.pieces * b.quantity, 0);
    const totalPieces = piecesFromSets + partsTotal;

    if (statSets) statSets.textContent = totalSets;
    if (statPieces) statPieces.textContent = totalPieces.toLocaleString();
    if (statWishlist) statWishlist.textContent = wishlistSets.length;
  });
})();

// Gallery lightbox: open image + caption on click, close with X or backdrop or Escape
(function () {
  var lightbox = document.getElementById("galleryLightbox");
  var lightboxImg = lightbox && lightbox.querySelector(".lightbox__img");
  var lightboxCaption = lightbox && lightbox.querySelector(".lightbox__caption");
  var lightboxClose = lightbox && lightbox.querySelector(".lightbox__close");
  var lightboxBackdrop = lightbox && lightbox.querySelector(".lightbox__backdrop");

  function openLightbox(src, alt, captionText) {
    if (!lightbox || !lightboxImg || !lightboxCaption) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || "";
    lightboxCaption.textContent = captionText || "";
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        lightbox.classList.add("lightbox--open");
      });
    });
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("lightbox--open");
    setTimeout(function () {
      lightbox.hidden = true;
      document.body.style.overflow = "";
    }, 500);
  }

  function handleGalleryClick(e) {
    var item = e.target.closest(".builds-gallery__item");
    if (!item) return;
    var img = item.querySelector("img");
    if (img) openLightbox(img.src, img.alt, img.alt || "");
  }

  function handleFavoriteSetImageClick(e) {
    var wrap = e.target.closest(".favorite-set__img-wrap");
    if (!wrap) return;
    var img = wrap.querySelector("img");
    if (!img) return;
    var card = wrap.closest(".favorite-set__card");
    var nameEl = card && card.querySelector(".favorite-set__name");
    var caption = nameEl ? nameEl.textContent.trim() : "";
    openLightbox(img.src, img.alt, caption);
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
  });

  var gallery = document.querySelector(".builds-gallery__masonry");
  if (gallery) gallery.addEventListener("click", handleGalleryClick);

  var favoriteSetWrap = document.querySelector(".favorite-set__img-wrap");
  if (favoriteSetWrap) favoriteSetWrap.addEventListener("click", handleFavoriteSetImageClick);
})();
