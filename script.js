// Collection data loaded from Google Sheets via data-loader.js (or fallback data.js)
let sets = [];
let wishlistSets = [];
let parts = [];
let setImages = {};

const grid = document.getElementById("grid");
const search = document.getElementById("searchInput");
const themeSelect = document.getElementById("themeSelect");
const colorSelect = document.getElementById("colorSelect");
const sortSelect = document.getElementById("sortSelect");
const statSets = document.getElementById("statSets");
const statPieces = document.getElementById("statPieces");
const statWishlist = document.getElementById("statWishlist");
const resultsCount = document.getElementById("resultsCount");
const tabCollection = document.getElementById("tabCollection");
const tabWishlist = document.getElementById("tabWishlist");
const tabParts = document.getElementById("tabParts");
const tabCollectionCount = document.getElementById("tabCollectionCount");
const tabWishlistCount = document.getElementById("tabWishlistCount");
const tabPartsCount = document.getElementById("tabPartsCount");
const filterThemeWrap = document.getElementById("filterThemeWrap");
const filterColorWrap = document.getElementById("filterColorWrap");

function parseCSV(text) {
  const lines = [];
  let current = "";
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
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
      if (row.some((cell) => cell !== "")) lines.push(row);
      row = [];
      current = "";
    } else {
      current += c;
    }
  }
  if (current || row.length) {
    row.push(current);
    if (row.some((cell) => cell !== "")) lines.push(row);
  }
  return lines;
}

function loadCollection() {
  const loadSets = fetch("sets.csv").then((r) => r.text());
  const loadImages = Promise.all([
    fetch("set-images.json").then((r) => r.json()).catch(() => ({})),
    fetch("set-images-overrides.json").then((r) => r.json()).catch(() => ({})),
  ]).then(([manifest, overrides]) => {
    setImages = { ...manifest, ...overrides };
  });

  return Promise.all([loadSets, loadImages]).then(([csvText]) => {
    const rows = parseCSV(csvText);
    const header = rows[0];
    const setNumIdx = header.indexOf("set_num");
    const nameIdx = header.indexOf("name");
    const yearIdx = header.indexOf("year");
    const numPartsIdx = header.indexOf("num_parts");
    const imgUrlIdx = header.indexOf("img_url");

    const seenSets = {};
    sets = [];
    rows.slice(1).forEach((row) => {
      const setNum = row[setNumIdx] || "";
      const baseNum = setNum.split("-")[0];
      if (!MY_SETS[baseNum] || seenSets[baseNum]) return;
      seenSets[baseNum] = true;
      const csvImage = row[imgUrlIdx] || "";
      const localPrimary = window.LegoSetModal
        ? window.LegoSetModal.listingImage(csvImage, setImages[baseNum])
        : csvImage || "";
      sets.push({
        setNum,
        name: MY_SET_NAME_OVERRIDE[baseNum] ?? (row[nameIdx] || ""),
        year: parseInt(row[yearIdx], 10) || 0,
        theme: MY_SETS[baseNum],
        pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? (parseInt(row[numPartsIdx], 10) || 0),
        quantity: MY_SET_QUANTITIES[baseNum] || 1,
        image: localPrimary,
        price: (typeof window !== "undefined" && window.MY_SET_PRICES && window.MY_SET_PRICES[baseNum]) || "",
        starRating: (window.MY_SET_STAR_RATINGS && window.MY_SET_STAR_RATINGS[baseNum] != null)
          ? window.MY_SET_STAR_RATINGS[baseNum]
          : null,
        review: (window.MY_SET_REVIEWS && window.MY_SET_REVIEWS[baseNum]) || "",
        favorite: !!(window.MY_SET_FAVORITES && window.MY_SET_FAVORITES[baseNum]),
        favoritePart: (window.MY_SET_FAVORITE_PARTS && window.MY_SET_FAVORITE_PARTS[baseNum]) || "",
      });
    });
    Object.keys(MY_SETS).forEach((num) => {
      const baseNum = String(num).split("-")[0];
      if (!baseNum || seenSets[baseNum]) return;
      seenSets[baseNum] = true;
      const catalogImage = window.LegoSetModal && window.LegoSetModal.catalogImageUrl
        ? window.LegoSetModal.catalogImageUrl(baseNum)
        : "https://cdn.rebrickable.com/media/sets/" + baseNum + "-1.jpg";
      const localPrimary = window.LegoSetModal
        ? window.LegoSetModal.listingImage(catalogImage, setImages[baseNum])
        : catalogImage;
      sets.push({
        setNum: baseNum,
        name: MY_SET_NAME_OVERRIDE[baseNum] || MY_SETS[baseNum] || MY_SETS[num] || "Set",
        year: 0,
        theme: MY_SETS[baseNum] || MY_SETS[num] || "",
        pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? 0,
        quantity: MY_SET_QUANTITIES[baseNum] || 1,
        image: localPrimary,
        price: (typeof window !== "undefined" && window.MY_SET_PRICES && window.MY_SET_PRICES[baseNum]) || "",
        starRating: (window.MY_SET_STAR_RATINGS && window.MY_SET_STAR_RATINGS[baseNum] != null)
          ? window.MY_SET_STAR_RATINGS[baseNum]
          : null,
        review: (window.MY_SET_REVIEWS && window.MY_SET_REVIEWS[baseNum]) || "",
        favorite: !!(window.MY_SET_FAVORITES && window.MY_SET_FAVORITES[baseNum]),
        favoritePart: (window.MY_SET_FAVORITE_PARTS && window.MY_SET_FAVORITE_PARTS[baseNum]) || "",
      });
    });

    const seenWish = {};
    wishlistSets = [];
    rows.slice(1).forEach((row) => {
      const setNum = row[setNumIdx] || "";
      const baseNum = setNum.split("-")[0];
      if (!WISHLIST_SETS[baseNum] || seenWish[baseNum]) return;
      seenWish[baseNum] = true;
      const csvImage = row[imgUrlIdx] || "";
      const localPrimary = window.LegoSetModal
        ? window.LegoSetModal.listingImage(csvImage, setImages[baseNum])
        : csvImage || "";
      wishlistSets.push({
        setNum,
        name: row[nameIdx] || "",
        year: parseInt(row[yearIdx], 10) || 0,
        theme: WISHLIST_SETS[baseNum],
        pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? (parseInt(row[numPartsIdx], 10) || 0),
        quantity: 1,
        image: localPrimary,
        price: (typeof window !== "undefined" && window.MY_SET_PRICES && window.MY_SET_PRICES[baseNum]) || "",
      });
    });
    Object.keys(WISHLIST_SETS).forEach((num) => {
      const baseNum = String(num).split("-")[0];
      if (!baseNum || seenWish[baseNum]) return;
      seenWish[baseNum] = true;
      const catalogImage = window.LegoSetModal && window.LegoSetModal.catalogImageUrl
        ? window.LegoSetModal.catalogImageUrl(baseNum)
        : "https://cdn.rebrickable.com/media/sets/" + baseNum + "-1.jpg";
      const localPrimary = window.LegoSetModal
        ? window.LegoSetModal.listingImage(catalogImage, setImages[baseNum])
        : catalogImage;
      wishlistSets.push({
        setNum: baseNum,
        name: MY_SET_NAME_OVERRIDE[baseNum] || WISHLIST_SETS[baseNum] || WISHLIST_SETS[num] || "Set",
        year: 0,
        theme: WISHLIST_SETS[baseNum] || WISHLIST_SETS[num] || "",
        pieces: MY_SET_PIECES_OVERRIDE[baseNum] ?? 0,
        quantity: 1,
        image: localPrimary,
        price: (typeof window !== "undefined" && window.MY_SET_PRICES && window.MY_SET_PRICES[baseNum]) || "",
      });
    });
  });
}

function formatPrice(price) {
  if (price == null || price === "") return "";
  var s = String(price).trim();
  if (!s) return "";
  var n = parseFloat(s.replace(/[^0-9.-]/g, ""));
  if (!isNaN(n)) return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return s;
}

var BRICKSET_PRICES_CACHE_KEY = "lego_brickset_prices";
var BRICKSET_SETS_CACHE_KEY = "lego_brickset_sets";
var BRICKSET_CACHE_DAYS = 7;

function getBricksetPricesCache() {
  try {
    var raw = localStorage.getItem(BRICKSET_PRICES_CACHE_KEY);
    if (raw) {
      var data = JSON.parse(raw);
      if (data && typeof data === "object") return data;
    }
  } catch (e) {}
  return {};
}

function getBricksetSetsCache() {
  try {
    var raw = localStorage.getItem(BRICKSET_SETS_CACHE_KEY);
    if (raw) {
      var data = JSON.parse(raw);
      if (data && typeof data === "object") return data;
    }
  } catch (e) {}
  return {};
}

function setBricksetPriceCache(setNum, price) {
  var data = getBricksetPricesCache();
  data[setNum] = price;
  data._cachedAt = Date.now();
  try {
    localStorage.setItem(BRICKSET_PRICES_CACHE_KEY, JSON.stringify(data));
  } catch (e) {}
}

function applyBricksetPricesFromCache() {
  var data = getBricksetPricesCache();
  var setsCache = getBricksetSetsCache();
  var cachedAt = data._cachedAt || 0;
  var expiry = BRICKSET_CACHE_DAYS * 24 * 60 * 60 * 1000;
  var now = Date.now();
  function priceFor(baseNum) {
    var setEntry = setsCache[baseNum];
    if (setEntry && setEntry.price && setEntry.cachedAt && now - setEntry.cachedAt <= expiry) {
      return String(setEntry.price);
    }
    var p = data[baseNum];
    if (p == null || p === "") return "";
    if (now - cachedAt > expiry) return "";
    return p;
  }
  sets.forEach(function (s) {
    var baseNum = s.setNum.split("-")[0];
    if (!s.price) s.price = priceFor(baseNum);
  });
  wishlistSets.forEach(function (s) {
    var baseNum = s.setNum.split("-")[0];
    if (!s.price) s.price = priceFor(baseNum);
  });
}

/** Apply cached Brickset prices only — never bulk-fetch (CORS + rate limits). */
function fetchBricksetPricesIfNeeded() {
  applyBricksetPricesFromCache();
  return Promise.resolve();
}

function applyBricksetPriceToCollections(baseNum, price) {
  if (!price) return;
  setBricksetPriceCache(baseNum, price);
  sets.forEach(function (s) {
    if (s.setNum.split("-")[0] === baseNum && !s.price) s.price = price;
  });
  wishlistSets.forEach(function (s) {
    if (s.setNum.split("-")[0] === baseNum && !s.price) s.price = price;
  });
  if (typeof updateStats === "function") updateStats();
  if (typeof render === "function") render();
}

if (typeof window !== "undefined") {
  window.addEventListener("lego-brickset-price", function (e) {
    var detail = (e && e.detail) || {};
    if (detail.baseNum && detail.price) {
      applyBricksetPriceToCollections(String(detail.baseNum), String(detail.price));
    }
  });
}

var LEGO_PARTS_CACHE_KEY = "lego_loose_parts_cache";

function parsePartsFromCsv(text) {
  var rows = parseCSV(text);
  var header = rows[0];
  var partIdx = header.indexOf("Part");
  var partNameIdx = header.indexOf("PartName");
  var colorIdx = header.indexOf("Color");
  var qtyIdx = header.indexOf("Quantity");
  return rows.slice(1).map(function (row) {
    return {
      part: row[partIdx] || "",
      name: row[partNameIdx] || "",
      color: row[colorIdx] || "",
      quantity: parseInt(row[qtyIdx], 10) || 1,
      image: "parts images/" + (row[partIdx] || "") + ".png",
    };
  });
}

function loadParts() {
  var partsUrl = (typeof window !== "undefined" && window.LEGO_LOOSE_PARTS_URL) || "loose_parts.csv";
  var cached = null;
  try {
    var raw = localStorage.getItem(LEGO_PARTS_CACHE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.csv != null) {
        cached = parsed;
        parts = parsePartsFromCsv(parsed.csv);
      }
    }
  } catch (e) {}

  var fetchPromise = fetch(partsUrl)
    .then(function (r) { return r.text(); })
    .then(function (text) {
      var changed = !cached || cached.csv !== text;
      try {
        localStorage.setItem(LEGO_PARTS_CACHE_KEY, JSON.stringify({ csv: text, cachedAt: Date.now() }));
      } catch (e) {}
      parts = parsePartsFromCsv(text);
      if (changed && cached && typeof window !== "undefined") {
        try {
          window.dispatchEvent(new CustomEvent("lego-data-updated"));
        } catch (err) {}
      }
    })
    .catch(function (err) {
      if (!cached) {
        console.warn("Could not load loose_parts.csv:", err);
        parts = [];
      }
    });

  if (cached) {
    fetchPromise.catch(function () {});
    return Promise.resolve();
  }
  return fetchPromise;
}

function animateValue(el, end, format = (n) => n.toString(), duration = 600, delay = 0) {
  if (!el) return;
  const start = 0;
  const startTime = performance.now() + delay;
  function easeOutExpo(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }
  function tick(now) {
    const elapsed = now - startTime;
    if (elapsed < 0) {
      requestAnimationFrame(tick);
      return;
    }
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutExpo(progress);
    const current = Math.floor(start + (end - start) * eased);
    el.textContent = format(current);
    if (progress < 1) requestAnimationFrame(tick);
    else el.classList.add("stat__value--done");
  }
  requestAnimationFrame(tick);
}

var lastHeroStats = null;

function isHeroCollapsed() {
  var banner = document.querySelector(".hero--collapsible");
  return !!(banner && banner.getAttribute("data-collapsed") === "true");
}

function applyCompactStats(totalSets, totalPieces, wishlistCount) {
  var statSetsCompact = document.getElementById("statSetsCompact");
  var statPiecesCompact = document.getElementById("statPiecesCompact");
  var statWishlistCompact = document.getElementById("statWishlistCompact");
  if (statSetsCompact) statSetsCompact.textContent = String(totalSets);
  if (statPiecesCompact) statPiecesCompact.textContent = Number(totalPieces).toLocaleString();
  if (statWishlistCompact) statWishlistCompact.textContent = String(wishlistCount);
}

function tickerExpandedStats(totalSets, totalPieces, wishlistCount) {
  if (!statSets || !statPieces || !statWishlist) return;
  statSets.classList.remove("stat__value--done");
  statPieces.classList.remove("stat__value--done");
  statWishlist.classList.remove("stat__value--done");
  statSets.textContent = "0";
  statPieces.textContent = "0";
  statWishlist.textContent = "0";
  animateValue(statSets, totalSets, (n) => n.toString(), 700, 100);
  animateValue(statPieces, totalPieces, (n) => n.toLocaleString(), 800, 250);
  animateValue(statWishlist, wishlistCount, (n) => n.toString(), 600, 400);
}

function updateStats() {
  const totalSets = sets.reduce((a, b) => a + b.quantity, 0);
  const piecesFromSets = sets.reduce((a, b) => a + b.pieces * b.quantity, 0);
  const partsTotal = parts.reduce((a, b) => a + b.quantity, 0);
  const totalPieces = piecesFromSets + partsTotal;
  const wishlistCount = wishlistSets.length;
  lastHeroStats = {
    totalSets: totalSets,
    totalPieces: totalPieces,
    wishlistCount: wishlistCount,
  };

  // Collapsed strip: final values only, never ticker.
  applyCompactStats(totalSets, totalPieces, wishlistCount);

  if (isHeroCollapsed()) {
    if (statSets) statSets.textContent = String(totalSets);
    if (statPieces) statPieces.textContent = totalPieces.toLocaleString();
    if (statWishlist) statWishlist.textContent = String(wishlistCount);
  } else {
    tickerExpandedStats(totalSets, totalPieces, wishlistCount);
  }

  tabCollectionCount.textContent = totalSets;
  tabWishlistCount.textContent = wishlistCount;
  tabPartsCount.textContent = partsTotal.toLocaleString();
  updateCategoryHeaderCount();
}

window.LegoReplayHeroStats = function () {
  if (!lastHeroStats) return;
  tickerExpandedStats(
    lastHeroStats.totalSets,
    lastHeroStats.totalPieces,
    lastHeroStats.wishlistCount
  );
};

let activeTab = "collection";

function initFilters() {
  if (activeTab === "parts") {
    filterThemeWrap.style.display = "none";
    filterColorWrap.style.display = "flex";
    colorSelect.innerHTML = '<option value="all">All</option>';
    const colors = [...new Set(parts.map((p) => p.color))].sort();
    colors.forEach((c) => {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      colorSelect.appendChild(o);
    });
    // Loose Pieces: show Color and Qty sort options
    const partsSortOptions = [
      { value: "default-asc", label: "Default" },
      { value: "name-asc", label: "Name (A → Z)" },
      { value: "name-desc", label: "Name (Z → A)" },
      { value: "color-asc", label: "Color (A → Z)" },
      { value: "color-desc", label: "Color (Z → A)" },
      { value: "pieces-desc", label: "Pieces (High → Low)" },
      { value: "pieces-asc", label: "Pieces (Low → High)" },
      { value: "qty-desc", label: "Qty (High → Low)" },
      { value: "qty-asc", label: "Qty (Low → High)" },
    ];
    populateSortOptions(partsSortOptions);
  } else {
    filterThemeWrap.style.display = "flex";
    filterColorWrap.style.display = "none";
    themeSelect.innerHTML = '<option value="all">All</option>';
    const source = activeTab === "collection" ? sets : wishlistSets;
    const themes = [...new Set(source.map((s) => s.theme))].sort();
    themes.forEach((t) => {
      const o = document.createElement("option");
      o.value = t;
      o.textContent = t;
      themeSelect.appendChild(o);
    });
    // Full Sets/Wishlist: hide Color (no color data), include Qty
    const setsSortOptions = [
      { value: "default-asc", label: "Default" },
      { value: "name-asc", label: "Name (A → Z)" },
      { value: "name-desc", label: "Name (Z → A)" },
      { value: "series-asc", label: "Series (A → Z)" },
      { value: "series-desc", label: "Series (Z → A)" },
      { value: "pieces-desc", label: "Pieces (High → Low)" },
      { value: "pieces-asc", label: "Pieces (Low → High)" },
      { value: "qty-desc", label: "Qty (High → Low)" },
      { value: "qty-asc", label: "Qty (Low → High)" },
    ];
    populateSortOptions(setsSortOptions);
  }
}

function populateSortOptions(options) {
  const currentValue = sortSelect.value;
  const validValues = options.map((o) => o.value);
  sortSelect.innerHTML = "";
  options.forEach(({ value, label }) => {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = label;
    sortSelect.appendChild(o);
  });
  sortSelect.value = validValues.includes(currentValue) ? currentValue : options[0].value;
}

function sortSets(arr) {
  const [field, dir] = sortSelect.value.split("-");
  const sorted = [...arr];

  if (field === "name" || field === "default") {
    sorted.sort((a, b) =>
      dir === "asc"
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name)
    );
  } else if (field === "series") {
    sorted.sort((a, b) =>
      dir === "asc"
        ? a.theme.localeCompare(b.theme)
        : b.theme.localeCompare(a.theme)
    );
  } else if (field === "pieces") {
    const total = (s) => (s.pieces || 0) * (s.quantity || 1);
    sorted.sort((a, b) =>
      dir === "asc" ? total(a) - total(b) : total(b) - total(a)
    );
  } else if (field === "qty") {
    sorted.sort((a, b) =>
      dir === "asc"
        ? (a.quantity || 1) - (b.quantity || 1)
        : (b.quantity || 1) - (a.quantity || 1)
    );
  } else {
    sorted.sort((a, b) =>
      dir === "asc" ? a.pieces - b.pieces : b.pieces - a.pieces
    );
  }
  return sorted;
}

function sortParts(arr) {
  const [field, dir] = sortSelect.value.split("-");
  const sorted = [...arr];
  const mult = dir === "asc" ? 1 : -1;

  if (field === "name" || field === "default") {
    sorted.sort((a, b) => mult * a.name.localeCompare(b.name));
  } else if (field === "color") {
    sorted.sort((a, b) => mult * a.color.localeCompare(b.color));
  } else if (field === "qty" || field === "pieces") {
    sorted.sort((a, b) => mult * (a.quantity - b.quantity));
  } else {
    sorted.sort((a, b) => mult * a.part.localeCompare(b.part));
  }
  return sorted;
}

function groupSetsForDisplay(arr) {
  const [field] = sortSelect.value.split("-");
  if (field !== "series" && field !== "name") return null;
  const groups = [];
  let currentKey = null;
  let currentItems = [];
  for (const item of arr) {
    const key = field === "series" ? item.theme : ((item.name[0] || "#").toUpperCase());
    const sortKey = /[A-Za-z0-9]/.test(key) ? key : "#";
    if (sortKey !== currentKey) {
      if (currentItems.length) groups.push({ label: currentKey, items: currentItems });
      currentKey = sortKey;
      currentItems = [];
    }
    currentItems.push(item);
  }
  if (currentItems.length) groups.push({ label: currentKey, items: currentItems });
  return groups;
}

function groupPartsForDisplay(arr) {
  const [field] = sortSelect.value.split("-");
  if (field !== "color" && field !== "name") return null;
  const groups = [];
  let currentKey = null;
  let currentItems = [];
  for (const item of arr) {
    const key = field === "color" ? item.color : ((item.name[0] || "#").toUpperCase());
    const sortKey = /[A-Za-z0-9]/.test(key) ? key : "#";
    const groupKey = field === "color" ? item.color : sortKey;
    if (groupKey !== currentKey) {
      if (currentItems.length) groups.push({ label: currentKey, items: currentItems });
      currentKey = groupKey;
      currentItems = [];
    }
    currentItems.push(item);
  }
  if (currentItems.length) groups.push({ label: currentKey, items: currentItems });
  return groups;
}

function render() {
  const q = search.value.toLowerCase().trim();
  grid.innerHTML = "";
  let filtered;

  if (activeTab === "parts") {
    const color = colorSelect.value;
    filtered = parts.filter(
      (p) =>
        (color === "all" || p.color === color) &&
        (p.name.toLowerCase().includes(q) ||
          p.part.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q))
    );
    filtered = sortParts(filtered);
  } else {
    const theme = themeSelect.value;
    const source = activeTab === "collection" ? sets : wishlistSets;
    filtered = source.filter(
      (s) =>
        (theme === "all" || s.theme === theme) &&
        (s.name.toLowerCase().includes(q) || s.theme.toLowerCase().includes(q))
    );
    filtered = sortSets(filtered);
  }

  grid.classList.toggle("grid--pieces", activeTab === "parts");
  if (resultsCount) resultsCount.textContent = filtered.length;

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    let emptyMsg = "Try adjusting your search or filters to find what you're looking for.";
    let icon = "🧱";
    if (activeTab === "wishlist") {
      emptyMsg = "No sets on your wishlist yet. Add set numbers to WISHLIST_SETS in script.js!";
      icon = "💫";
    } else if (activeTab === "parts") {
      emptyMsg = "No loose parts found. Add entries to loose_parts.csv.";
      icon = "🔩";
    }
    empty.innerHTML = `
      <div class="empty-state__icon">${icon}</div>
      <div class="empty-state__title">No ${activeTab === "parts" ? "loose pieces" : "full sets"} found</div>
      <div class="empty-state__text">${emptyMsg}</div>
    `;
    grid.appendChild(empty);
    return;
  }

  if (activeTab === "parts") {
    const groups = groupPartsForDisplay(filtered);
    const wrap = (svg) => `<span class="card__meta-icon-wrap">${svg}</span>`;
    const iconPart = wrap(`<svg class="card__meta-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg>`);
    const iconColor = wrap(`<svg class="card__meta-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>`);
    const iconPcs = wrap(`<svg class="card__meta-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="10" rx="1"/><circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="6" r="1.5" fill="currentColor" stroke="none"/></svg>`);
    const renderPartCard = (p) => {
      const c = document.createElement("div");
      c.className = "card reveal";
      const qtyBadge = p.quantity > 1 ? `<span class="card__qty">×${p.quantity}</span>` : "";
      const pcsStr = p.quantity.toLocaleString() + " " + (p.quantity === 1 ? "pc" : "pcs");
      c.innerHTML = `
        <div class="card__image">
          <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.style.display='flex';">
          <span class="card__placeholder">🔩</span>
          ${qtyBadge}
        </div>
        <div class="card__body">
          <div class="card__title">${p.name}</div>
          <div class="card__meta">
            <span class="card__meta-item">${iconPart}<span>${p.part}</span></span>
            <span class="card__meta-item">${iconColor}<span>${p.color}</span></span>
            <span class="card__meta-item card__pieces">${iconPcs}<span>${pcsStr}</span></span>
          </div>
        </div>`;
      grid.appendChild(c);
    };
    if (groups) {
      groups.forEach(({ label, items }) => {
        const header = document.createElement("div");
        header.className = "section-header reveal";
        header.textContent = label;
        grid.appendChild(header);
        items.forEach(renderPartCard);
      });
    } else {
      filtered.forEach(renderPartCard);
    }
  } else {
    const groups = groupSetsForDisplay(filtered);
    const iconSeriesSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`;
    const iconYearSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
    const iconPiecesSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="10" rx="1"/><circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="6" r="1.5" fill="currentColor" stroke="none"/></svg>`;
    const renderCard = (s) => {
      const baseNum = s.setNum.split("-")[0];
      const c = document.createElement("div");
      c.className = "card card--set reveal is-clickable";
      c.tabIndex = 0;
      c.setAttribute("role", "button");
      c.setAttribute("aria-label", `View details for ${s.name}`);
      const qtyBadge = s.quantity > 1 ? `<span class="card__qty">×${s.quantity}</span>` : "";
      const favBadge = s.favorite
        ? `<span class="set-fav-badge" data-tooltip="A favorite set" title="A favorite set" aria-label="A favorite set"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.7.7-5 4.6 1.4 6.6L12 17.8 5.9 20.5l1.4-6.6-5-4.6 6.7-.7L12 2.5z"/></svg></span>`
        : "";
      const piecesStr = s.quantity ? (s.quantity > 1 ? (s.pieces * s.quantity).toLocaleString() + " pcs (×" + s.quantity + ")" : s.pieces.toLocaleString() + " pcs") : s.pieces.toLocaleString() + " pcs";
      const priceStr = s.price ? formatPrice(s.price) : "";
      const stat = (icon, label, value) =>
        `<div class="card__stat" role="listitem"><span class="card__stat-icon" aria-hidden="true">${icon}</span><span class="card__stat-label">${label}</span><span class="card__stat-value">${value}</span></div>`;
      c.innerHTML = `
        <div class="card__image is-img-loading">
          <span class="img-skeleton" aria-hidden="true"></span>
          <img src="${s.image}" alt="${s.name}" loading="lazy" onload="this.closest('.is-img-loading')&&this.closest('.is-img-loading').classList.remove('is-img-loading')" onerror="this.onerror=null;this.style.display='none';var p=this.closest('.is-img-loading');if(p)p.classList.remove('is-img-loading');this.nextElementSibling.style.display='flex';">
          <span class="card__placeholder">🧱</span>
          ${favBadge}
          ${qtyBadge}
          <span class="card__hover-hint" aria-hidden="true"><span class="card__hover-hint__btn">Click to view more <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></span></span>
        </div>
        <div class="card__body">
          <div class="card__title-block">
            <div class="card__title"><span class="card__set-num">#${baseNum}</span> ${s.name}</div>
            ${priceStr ? `<div class="card__price">${priceStr}</div>` : ""}
          </div>
          <div class="card__stats" role="list">
            ${stat(iconSeriesSvg, "Series", s.theme || "—")}
            ${stat(iconYearSvg, "Year", s.year ? String(s.year) : "—")}
            ${stat(iconPiecesSvg, "Pieces", piecesStr)}
          </div>
        </div>`;
      const openSet = () => {
        if (window.LegoSetModal) window.LegoSetModal.open(s, { localManifest: setImages });
      };
      c.addEventListener("click", () => {
        openSet();
      });
      c.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openSet();
        }
      });
      grid.appendChild(c);
    };
    if (groups) {
      groups.forEach(({ label, items }) => {
        const header = document.createElement("div");
        header.className = "section-header reveal";
        header.textContent = label;
        grid.appendChild(header);
        items.forEach(renderCard);
      });
    } else {
      filtered.forEach(renderCard);
    }
  }
}

const categoryHeaderIcon = document.getElementById("categoryHeaderIcon");
const categoryHeaderLabel = document.getElementById("categoryHeaderLabel");
const categoryHeaderCountEl = document.getElementById("categoryHeaderCount");

function updateCategoryHeaderCount() {
  if (!categoryHeaderCountEl) return;
  const totalSets = sets.reduce((a, b) => a + b.quantity, 0);
  const partsTotal = parts.reduce((a, b) => a + b.quantity, 0);
  if (activeTab === "collection") categoryHeaderCountEl.textContent = totalSets.toString();
  else if (activeTab === "wishlist") categoryHeaderCountEl.textContent = wishlistSets.length.toString();
  else categoryHeaderCountEl.textContent = partsTotal.toLocaleString();
}

const SECTION_CONFIG = {
  collection: { label: "Full Sets", icon: "images/set.svg" },
  wishlist: { label: "Wishlist", icon: "images/wishlist.svg" },
  parts: { label: "Loose Pieces", icon: "images/lego_pieces.svg" },
};

function switchTab(tab) {
  activeTab = tab;
  tabCollection.setAttribute("aria-selected", tab === "collection");
  tabWishlist.setAttribute("aria-selected", tab === "wishlist");
  tabParts.setAttribute("aria-selected", tab === "parts");
  const config = SECTION_CONFIG[tab];
  if (config) {
    if (categoryHeaderIcon) categoryHeaderIcon.src = config.icon;
    if (categoryHeaderLabel) categoryHeaderLabel.textContent = config.label;
  }
  updateCategoryHeaderCount();
  initFilters();
  themeSelect.value = "all";
  colorSelect.value = "all";
  search.value = "";
  search.placeholder = tab === "parts" ? "Search loose pieces by name, part #, or color…" : tab === "wishlist" ? "Search wishlist…" : "Search full sets…";
  render();
}

const tabDropdown = document.getElementById("tabDropdown");
const filtersDetails = document.getElementById("filtersDetails");

document.addEventListener("click", (e) => {
  if (tabDropdown?.open && !tabDropdown.contains(e.target)) {
    tabDropdown.open = false;
  }
  if (filtersDetails?.open && !filtersDetails.contains(e.target)) {
    filtersDetails.open = false;
  }
});

function handleTabClick(tab) {
  switchTab(tab);
  if (tabDropdown) tabDropdown.open = false;
}

tabCollection.addEventListener("click", (e) => { e.preventDefault(); handleTabClick("collection"); });
tabWishlist.addEventListener("click", (e) => { e.preventDefault(); handleTabClick("wishlist"); });
tabParts.addEventListener("click", (e) => { e.preventDefault(); handleTabClick("parts"); });

search.oninput = render;
themeSelect.onchange = render;
colorSelect.onchange = render;
sortSelect.onchange = render;

grid.innerHTML = `<div class="empty-state"><div class="empty-state__icon">⏳</div><div class="empty-state__title">Loading collection…</div></div>`;

function setProfileAge() {
  const el = document.getElementById("profileAge");
  if (!el) return;
  const birth = new Date(1992, 3, 11); // April 11, 1992 (month 0-indexed)
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age--;
  el.textContent = age;
}

setProfileAge();

function refreshFromSheets() {
  return Promise.all([loadCollection(), loadParts()]).then(function () {
    return fetchBricksetPricesIfNeeded();
  }).then(function () {
    initFilters();
    updateStats();
    render();
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("lego-data-updated", function () {
    refreshFromSheets();
  });
}

var dataReady = (typeof window !== "undefined" && window.LEGO_DATA_READY) || Promise.resolve();
Promise.all([dataReady]).then(function () {
  return Promise.all([loadCollection(), loadParts()]);
}).then(function () {
  return fetchBricksetPricesIfNeeded();
}).then(function () {
  initFilters();
  updateStats();
  render();
}).catch(function (err) {
  console.error("Failed to load collection:", err);
  grid.innerHTML = `
    <div class="empty-state">
      <div class="empty-state__icon">⚠️</div>
      <div class="empty-state__title">Could not load collection</div>
      <div class="empty-state__text">Collection data is loaded from Google Sheets. If you're offline or the sheet is unavailable, check the console. For local files use a server (e.g. <code>npx serve .</code>).</div>
    </div>
  `;
});
