// Load collection data from published Google Sheet CSVs.
// Caches in localStorage; revalidates in background and dispatches 'lego-data-updated' when sheets change.
// Sets window.MY_SETS, MY_SET_QUANTITIES, MY_SET_PIECES_OVERRIDE, MY_SET_NAME_OVERRIDE, MY_SET_PRICES,
// MY_SET_STAR_RATINGS, MY_SET_REVIEWS, MY_SET_FAVORITES, MY_SET_FAVORITE_PARTS,
// WISHLIST_SETS, LEGO_LOOSE_PARTS_URL. Use window.LEGO_DATA_READY to wait before using the data.

(function () {
  var CACHE_KEY = "lego_sheets_cache";
  var FULL_SETS_CSV =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSBkxErg4cdDX-5ky3I7IP--P7odoE2f-ddiJscZXPUJpm5wwXBeDQYLEiOEV8322ozlfNepC5z7GJp/pub?gid=1550040090&single=true&output=csv";
  var WISHLIST_CSV =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSBkxErg4cdDX-5ky3I7IP--P7odoE2f-ddiJscZXPUJpm5wwXBeDQYLEiOEV8322ozlfNepC5z7GJp/pub?gid=1739481788&single=true&output=csv";
  var LOOSE_PARTS_CSV =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSBkxErg4cdDX-5ky3I7IP--P7odoE2f-ddiJscZXPUJpm5wwXBeDQYLEiOEV8322ozlfNepC5z7GJp/pub?gid=1535745842&single=true&output=csv";

  function parseCSV(text) {
    var lines = [];
    var current = "";
    var row = [];
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if (inQuotes) {
        current += c;
      } else if (c === ",") {
        row.push(current);
        current = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(current);
        if (row.some(function (cell) { return cell !== ""; })) lines.push(row);
        row = [];
        current = "";
      } else {
        current += c;
      }
    }
    if (current || row.length) {
      row.push(current);
      if (row.some(function (cell) { return cell !== ""; })) lines.push(row);
    }
    return lines;
  }

  function indexOfHeader(header, name) {
    for (var i = 0; i < header.length; i++) {
      if (String(header[i]).trim().toLowerCase() === name.toLowerCase()) return i;
    }
    return -1;
  }

  function cell(row, idx) {
    if (idx < 0 || row[idx] == null) return "";
    return String(row[idx]).trim();
  }

  function isFavoriteYes(value) {
    var s = String(value || "").trim().toLowerCase();
    return s === "yes" || s === "y" || s === "true" || s === "1";
  }

  function parseStarRating(value) {
    var s = String(value || "").trim();
    if (!s) return null;
    var n = parseFloat(s);
    if (isNaN(n)) return null;
    return Math.max(0, Math.min(5, n));
  }

  function applySheetsData(fullCsv, wishCsv) {
    var fullRows = parseCSV(fullCsv);
    var wishRows = parseCSV(wishCsv);
    var fullHeader = fullRows[0] || [];
    var wishHeader = wishRows[0] || [];

    var setNumIdx = indexOfHeader(fullHeader, "set_num");
    var themeIdx = indexOfHeader(fullHeader, "theme");
    var qtyIdx = indexOfHeader(fullHeader, "quantity");
    var nameOvIdx = indexOfHeader(fullHeader, "name_override");
    var piecesOvIdx = indexOfHeader(fullHeader, "pieces_override");
    var priceIdx = indexOfHeader(fullHeader, "price");
    var ratingIdx = indexOfHeader(fullHeader, "lego_star_rating");
    var reviewIdx = indexOfHeader(fullHeader, "lego_review");
    var favoriteIdx = indexOfHeader(fullHeader, "favorite_set");
    var favoritePartIdx = indexOfHeader(fullHeader, "favorite_part");

    var MY_SETS = {};
    var MY_SET_QUANTITIES = {};
    var MY_SET_PIECES_OVERRIDE = {};
    var MY_SET_NAME_OVERRIDE = {};
    var MY_SET_PRICES = {};
    var MY_SET_STAR_RATINGS = {};
    var MY_SET_REVIEWS = {};
    var MY_SET_FAVORITES = {};
    var MY_SET_FAVORITE_PARTS = {};
    var WISHLIST_SETS = {};

    function addFullRow(row) {
      var setNum = cell(row, setNumIdx);
      if (!setNum) return;
      var theme = cell(row, themeIdx);
      if (theme) MY_SETS[setNum] = theme;
      var qty = parseInt(row[qtyIdx], 10);
      if (!isNaN(qty) && qty !== 1) MY_SET_QUANTITIES[setNum] = qty;
      var piecesOv = cell(row, piecesOvIdx);
      if (piecesOv) MY_SET_PIECES_OVERRIDE[setNum] = parseInt(piecesOv, 10) || 0;
      var nameOv = cell(row, nameOvIdx);
      if (nameOv) MY_SET_NAME_OVERRIDE[setNum] = nameOv;
      var price = cell(row, priceIdx);
      if (price) MY_SET_PRICES[setNum] = price;
      var rating = parseStarRating(cell(row, ratingIdx));
      if (rating != null) MY_SET_STAR_RATINGS[setNum] = rating;
      var review = cell(row, reviewIdx);
      if (review) MY_SET_REVIEWS[setNum] = review;
      if (isFavoriteYes(cell(row, favoriteIdx))) MY_SET_FAVORITES[setNum] = true;
      var favoritePart = cell(row, favoritePartIdx);
      if (favoritePart) MY_SET_FAVORITE_PARTS[setNum] = favoritePart;
    }

    function addWishRow(row) {
      var setNum = cell(row, indexOfHeader(wishHeader, "set_num"));
      if (!setNum) return;
      var theme = cell(row, indexOfHeader(wishHeader, "theme"));
      if (theme) WISHLIST_SETS[setNum] = theme;
      var piecesOv = cell(row, indexOfHeader(wishHeader, "pieces_override"));
      if (piecesOv) MY_SET_PIECES_OVERRIDE[setNum] = parseInt(piecesOv, 10) || 0;
      var nameOv = cell(row, indexOfHeader(wishHeader, "name_override"));
      if (nameOv) MY_SET_NAME_OVERRIDE[setNum] = nameOv;
      var price = cell(row, indexOfHeader(wishHeader, "price"));
      if (price) MY_SET_PRICES[setNum] = price;
    }

    for (var i = 1; i < fullRows.length; i++) addFullRow(fullRows[i]);
    for (var j = 1; j < wishRows.length; j++) addWishRow(wishRows[j]);

    window.MY_SETS = MY_SETS;
    window.MY_SET_QUANTITIES = MY_SET_QUANTITIES;
    window.MY_SET_PIECES_OVERRIDE = MY_SET_PIECES_OVERRIDE;
    window.MY_SET_NAME_OVERRIDE = MY_SET_NAME_OVERRIDE;
    window.MY_SET_PRICES = MY_SET_PRICES;
    window.MY_SET_STAR_RATINGS = MY_SET_STAR_RATINGS;
    window.MY_SET_REVIEWS = MY_SET_REVIEWS;
    window.MY_SET_FAVORITES = MY_SET_FAVORITES;
    window.MY_SET_FAVORITE_PARTS = MY_SET_FAVORITE_PARTS;
    window.WISHLIST_SETS = WISHLIST_SETS;
    window.LEGO_LOOSE_PARTS_URL = LOOSE_PARTS_CSV;
  }

  function run() {
    var cached = null;
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.fullSetsCsv != null && parsed.wishlistCsv != null) cached = parsed;
      }
    } catch (e) {}

    if (cached) {
      applySheetsData(cached.fullSetsCsv, cached.wishlistCsv);
    }

    var fetchPromise = Promise.all([
      fetch(FULL_SETS_CSV).then(function (r) { return r.text(); }),
      fetch(WISHLIST_CSV).then(function (r) { return r.text(); }),
    ]).then(function (results) {
      var fullCsv = results[0];
      var wishCsv = results[1];
      var changed = !cached || cached.fullSetsCsv !== fullCsv || cached.wishlistCsv !== wishCsv;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          fullSetsCsv: fullCsv,
          wishlistCsv: wishCsv,
          cachedAt: Date.now(),
        }));
      } catch (e) {}
      applySheetsData(fullCsv, wishCsv);
      if (changed && cached) {
        try {
          window.dispatchEvent(new CustomEvent("lego-data-updated"));
        } catch (err) {}
        return;
      }
    }).catch(function (err) {
      if (!cached) throw err;
    });

    if (cached) {
      fetchPromise.catch(function () {});
      return Promise.resolve();
    }
    return fetchPromise;
  }

  window.LEGO_DATA_READY = run();
})();
