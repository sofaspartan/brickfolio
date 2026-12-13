// Shelf view: pannable/zoomable canvas of collection set images + detail modal
(function () {
  var TILE = 168;
  var PAD = 72;
  var CELL_GAP = 64;
  var DRAG_THRESHOLD = 6;
  var MIN_SCALE = 0.35;
  var MAX_SCALE = 2.75;

  var sets = [];
  var setImages = {};
  var viewport = document.getElementById("shelfViewport");
  var canvas = document.getElementById("shelfCanvas");
  var hint = document.getElementById("shelfHint");
  var modal = document.getElementById("setModal");
  var modalCard = document.getElementById("setModalCard");
  var zoomSlider = document.getElementById("shelfZoomSlider");
  var zoomInBtn = document.getElementById("shelfZoomIn");
  var zoomOutBtn = document.getElementById("shelfZoomOut");
  var zoomBar = document.getElementById("shelfZoom");
  var shelfStage = document.getElementById("shelfStage");
  var expandBtn = document.getElementById("shelfExpand");
  var closeBtn = document.getElementById("shelfClose");
  var shelfGrid = document.getElementById("shelfGrid");
  var zoomSliderUpdating = false;
  var isShelfFullscreen = false;

  var offsetX = 0;
  var offsetY = 0;
  var scale = 1;
  var dragging = false;
  var didDrag = false;
  var pinching = false;
  var startX = 0;
  var startY = 0;
  var originX = 0;
  var originY = 0;
  var pinchStartDist = 0;
  var pinchStartScale = 1;
  var pinchOriginX = 0;
  var pinchOriginY = 0;
  var pinchWorldX = 0;
  var pinchWorldY = 0;
  var canvasW = 0;
  var canvasH = 0;
  var GRID_STEP = 24;
  // Parallax multipliers by depth (-1 back, 0 mid, 1 front). Front moves fastest.
  var PARALLAX_BY_DEPTH = { "-1": 0.22, "0": 0.55, "1": 1 };
  var TILE_BORDER_COLORS = [
    "#e30613", // LEGO red
    "#0055a4", // LEGO blue
    "#ffd500", // LEGO yellow
    "#00a944", // green
    "#ff6a00", // orange
    "#9b2d8d", // purple
    "#00a8e8", // sky
    "#ff4f81", // pink
    "#1abc9c", // teal
    "#6c5ce7", // indigo
  ];

  function tileBorderColor(setNum) {
    var h = hashSeed(String(setNum || "") + ":border");
    return TILE_BORDER_COLORS[h % TILE_BORDER_COLORS.length];
  }
  var velX = 0;
  var velY = 0;
  var lastMoveT = 0;
  var lastMoveX = 0;
  var lastMoveY = 0;
  var inertiaRaf = 0;
  var INERTIA_FRICTION = 0.94;
  var INERTIA_MIN = 0.35;
  var INERTIA_MAX = 48;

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

  function formatPrice(price) {
    if (price == null || price === "") return "";
    var s = String(price).trim();
    if (!s) return "";
    var n = parseFloat(s.replace(/[^0-9.-]/g, ""));
    if (!isNaN(n)) return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return s;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadCollection() {
    var loadSets = fetch("sets.csv").then(function (r) { return r.text(); });
    var loadImages = Promise.all([
      fetch("set-images.json").then(function (r) { return r.json(); }).catch(function () { return {}; }),
      fetch("set-images-overrides.json").then(function (r) { return r.json(); }).catch(function () { return {}; }),
    ]).then(function (pair) {
      setImages = Object.assign({}, pair[0], pair[1]);
    });

    return Promise.all([loadSets, loadImages]).then(function (results) {
      var csvText = results[0];
      var rows = parseCSV(csvText);
      var header = rows[0];
      var setNumIdx = header.indexOf("set_num");
      var nameIdx = header.indexOf("name");
      var yearIdx = header.indexOf("year");
      var numPartsIdx = header.indexOf("num_parts");
      var imgUrlIdx = header.indexOf("img_url");
      var mySets = typeof MY_SETS !== "undefined" ? MY_SETS : {};
      var qtyMap = typeof MY_SET_QUANTITIES !== "undefined" ? MY_SET_QUANTITIES : {};
      var piecesOv = typeof MY_SET_PIECES_OVERRIDE !== "undefined" ? MY_SET_PIECES_OVERRIDE : {};
      var nameOv = typeof MY_SET_NAME_OVERRIDE !== "undefined" ? MY_SET_NAME_OVERRIDE : {};
      var prices = (typeof window !== "undefined" && window.MY_SET_PRICES) || {};
      var ratings = (typeof window !== "undefined" && window.MY_SET_STAR_RATINGS) || {};
      var reviews = (typeof window !== "undefined" && window.MY_SET_REVIEWS) || {};
      var favorites = (typeof window !== "undefined" && window.MY_SET_FAVORITES) || {};
      var favoriteParts = (typeof window !== "undefined" && window.MY_SET_FAVORITE_PARTS) || {};

      var seenSets = {};
      sets = [];
      rows.slice(1).forEach(function (row) {
        var setNum = row[setNumIdx] || "";
        var baseNum = setNum.split("-")[0];
        if (!mySets[baseNum] || seenSets[baseNum]) return;
        seenSets[baseNum] = true;
        var csvImage = row[imgUrlIdx] || "";
        sets.push({
          setNum: setNum,
          name: nameOv[baseNum] != null ? nameOv[baseNum] : (row[nameIdx] || ""),
          year: parseInt(row[yearIdx], 10) || 0,
          theme: mySets[baseNum],
          pieces: piecesOv[baseNum] != null ? piecesOv[baseNum] : (parseInt(row[numPartsIdx], 10) || 0),
          quantity: qtyMap[baseNum] || 1,
          image: window.LegoSetModal
            ? window.LegoSetModal.listingImage(csvImage, setImages[baseNum])
            : csvImage || "",
          catalogImage: csvImage || "",
          localImages: Array.isArray(setImages[baseNum])
            ? setImages[baseNum].slice()
            : setImages[baseNum]
              ? [setImages[baseNum]]
              : [],
          price: prices[baseNum] || "",
          starRating: ratings[baseNum] != null ? ratings[baseNum] : null,
          review: reviews[baseNum] || "",
          favorite: !!favorites[baseNum],
          favoritePart: favoriteParts[baseNum] || "",
        });
      });
      Object.keys(mySets).forEach(function (num) {
        var baseNum = String(num).split("-")[0];
        if (!baseNum || seenSets[baseNum]) return;
        seenSets[baseNum] = true;
        var localImages = Array.isArray(setImages[baseNum])
          ? setImages[baseNum].slice()
          : setImages[baseNum]
            ? [setImages[baseNum]]
            : [];
        var catalogImage = window.LegoSetModal && window.LegoSetModal.catalogImageUrl
          ? window.LegoSetModal.catalogImageUrl(baseNum)
          : "https://cdn.rebrickable.com/media/sets/" + baseNum + "-1.jpg";
        sets.push({
          setNum: baseNum,
          name: nameOv[baseNum] != null ? nameOv[baseNum] : (mySets[baseNum] || mySets[num] || "Set"),
          year: 0,
          theme: mySets[baseNum] || mySets[num] || "",
          pieces: piecesOv[baseNum] != null ? piecesOv[baseNum] : 0,
          quantity: qtyMap[baseNum] || 1,
          image: window.LegoSetModal
            ? window.LegoSetModal.listingImage(catalogImage, setImages[baseNum])
            : catalogImage,
          catalogImage: catalogImage,
          localImages: localImages,
          price: prices[baseNum] || "",
          starRating: ratings[baseNum] != null ? ratings[baseNum] : null,
          review: reviews[baseNum] || "",
          favorite: !!favorites[baseNum],
          favoritePart: favoriteParts[baseNum] || "",
        });
      });

      sets.sort(function (a, b) {
        var t = a.theme.localeCompare(b.theme);
        if (t !== 0) return t;
        return a.name.localeCompare(b.name);
      });
    });
  }

  function updateParallax() {
    var vw = viewport.clientWidth;
    var vh = viewport.clientHeight;
    var centerX = (vw - canvasW * scale) / 2;
    var centerY = (vh - canvasH * scale) / 2;
    var driftX = offsetX - centerX;
    var driftY = offsetY - centerY;
    var strength = 0.085;
    var tiles = canvas.querySelectorAll(".shelf-tile");
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      var depth = Number(tile.dataset.depth);
      if (isNaN(depth)) depth = 0;
      var factor = PARALLAX_BY_DEPTH[String(depth)];
      if (factor == null) factor = 0.55;
      // Same direction for all layers; nearer tiles travel farther/faster.
      var sx = (-driftX / scale) * factor * strength;
      var sy = (-driftY / scale) * factor * strength;
      tile.style.setProperty("--tile-px", sx.toFixed(2) + "px");
      tile.style.setProperty("--tile-py", sy.toFixed(2) + "px");
    }
  }

  function applyTransform() {
    canvas.style.transform =
      "translate(" + offsetX + "px, " + offsetY + "px) scale(" + scale + ")";
    if (shelfGrid) {
      // World-locked dots: same origin as canvas translate/scale from 0,0.
      var step = GRID_STEP * scale;
      shelfGrid.style.backgroundSize = step + "px " + step + "px";
      shelfGrid.style.backgroundPosition = offsetX + "px " + offsetY + "px";
    }
    updateParallax();
    syncZoomUI();
  }

  function scaleToSlider(s) {
    return Math.round(((s - MIN_SCALE) / (MAX_SCALE - MIN_SCALE)) * 100);
  }

  function sliderToScale(v) {
    return MIN_SCALE + (Number(v) / 100) * (MAX_SCALE - MIN_SCALE);
  }

  function syncZoomUI() {
    if (!zoomSlider || zoomSliderUpdating) return;
    var next = String(scaleToSlider(scale));
    if (zoomSlider.value !== next) zoomSlider.value = next;
  }

  function zoomTowardViewportCenter(newScale) {
    var rect = viewport.getBoundingClientRect();
    setScaleAt(newScale, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  /**
   * When zoomed out (content fits), keep the shelf centered.
   * When zoomed in, clamp so some content stays in view — never pin to top-left.
   */
  function clampOffset() {
    var vw = viewport.clientWidth;
    var vh = viewport.clientHeight;
    var w = canvasW * scale;
    var h = canvasH * scale;
    var pad = 48;

    if (w <= vw) {
      offsetX = (vw - w) / 2;
    } else {
      var minX = vw - w - pad;
      var maxX = pad;
      if (minX > maxX) {
        offsetX = (vw - w) / 2;
      } else {
        offsetX = Math.max(minX, Math.min(maxX, offsetX));
      }
    }

    if (h <= vh) {
      offsetY = (vh - h) / 2;
    } else {
      var minY = vh - h - pad;
      var maxY = pad;
      if (minY > maxY) {
        offsetY = (vh - h) / 2;
      } else {
        offsetY = Math.max(minY, Math.min(maxY, offsetY));
      }
    }
  }

  function centerCanvas() {
    var vw = viewport.clientWidth;
    var vh = viewport.clientHeight;
    offsetX = (vw - canvasW * scale) / 2;
    offsetY = (vh - canvasH * scale) / 2;
    clampOffset();
    applyTransform();
  }

  function animateZoomToCenter(fromScale, toScale, durationMs) {
    var start = performance.now();
    var vw = viewport.clientWidth;
    var vh = viewport.clientHeight;
    scale = fromScale;
    centerCanvas();

    function frame(now) {
      var t = Math.min(1, (now - start) / durationMs);
      // ease-out cubic
      var eased = 1 - Math.pow(1 - t, 3);
      scale = fromScale + (toScale - fromScale) * eased;
      offsetX = (vw - canvasW * scale) / 2;
      offsetY = (vh - canvasH * scale) / 2;
      clampOffset();
      applyTransform();
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function setScaleAt(newScale, clientX, clientY) {
    stopInertia();
    var rect = viewport.getBoundingClientRect();
    var cx = clientX - rect.left;
    var cy = clientY - rect.top;
    var worldX = (cx - offsetX) / scale;
    var worldY = (cy - offsetY) / scale;
    scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, newScale));
    offsetX = cx - worldX * scale;
    offsetY = cy - worldY * scale;
    clampOffset();
    applyTransform();
  }

  function touchDistance(t0, t1) {
    var dx = t0.clientX - t1.clientX;
    var dy = t0.clientY - t1.clientY;
    return Math.hypot(dx, dy);
  }

  function touchMidpoint(t0, t1) {
    return {
      x: (t0.clientX + t1.clientX) / 2,
      y: (t0.clientY + t1.clientY) / 2,
    };
  }

  // Random-but-even scatter: poisson-ish rejection + relaxation (no grid).
  function layoutOrganic(count) {
    var rand = mulberry32(hashSeed("shelf-v3-" + count + "-" + (sets[0] && sets[0].setNum || "x")));
    var minDist = TILE * 1.12 + CELL_GAP * 0.7;
    var areaPer = minDist * minDist * 1.5;
    var aspect = 1.28;
    var innerW = Math.sqrt(count * areaPer * aspect);
    var innerH = (count * areaPer) / innerW;

    var points = [];
    var tries = 0;
    var maxTries = count * 80;
    while (points.length < count && tries < maxTries) {
      tries++;
      var x = rand() * Math.max(8, innerW - TILE);
      var y = rand() * Math.max(8, innerH - TILE);
      var ok = true;
      for (var i = 0; i < points.length; i++) {
        var dx0 = points[i].x - x;
        var dy0 = points[i].y - y;
        if (dx0 * dx0 + dy0 * dy0 < minDist * minDist * 0.82) {
          ok = false;
          break;
        }
      }
      if (ok) points.push({ x: x, y: y });
    }
    while (points.length < count) {
      points.push({
        x: rand() * Math.max(8, innerW - TILE),
        y: rand() * Math.max(8, innerH - TILE),
      });
    }

    // Push overlapping points apart so spacing stays even without a grid.
    var iters = Math.min(70, 28 + Math.floor(count / 4));
    for (var iter = 0; iter < iters; iter++) {
      for (var a = 0; a < points.length; a++) {
        for (var b = a + 1; b < points.length; b++) {
          var dx = points[b].x - points[a].x;
          var dy = points[b].y - points[a].y;
          var d2 = dx * dx + dy * dy;
          if (d2 < 0.0001) {
            points[b].x += (rand() - 0.5) * 6;
            points[b].y += (rand() - 0.5) * 6;
            continue;
          }
          if (d2 < minDist * minDist) {
            var d = Math.sqrt(d2);
            var push = (minDist - d) * 0.52;
            var ux = dx / d;
            var uy = dy / d;
            points[a].x -= ux * push;
            points[a].y -= uy * push;
            points[b].x += ux * push;
            points[b].y += uy * push;
          }
        }
      }
      for (var p = 0; p < points.length; p++) {
        points[p].x = Math.max(0, Math.min(innerW - TILE, points[p].x));
        points[p].y = Math.max(0, Math.min(innerH - TILE, points[p].y));
      }
    }

    var order = [];
    for (var oi = 0; oi < count; oi++) order.push(oi);
    for (var s = order.length - 1; s > 0; s--) {
      var j = Math.floor(rand() * (s + 1));
      var tmp = order[s];
      order[s] = order[j];
      order[j] = tmp;
    }

    var placed = new Array(count);
    var maxX = 0;
    var maxY = 0;
    for (var n = 0; n < count; n++) {
      var setIndex = order[n];
      var setRand = mulberry32(hashSeed(sets[setIndex].setNum + ":scatter:" + n));
      var pt = points[n];
      var px = PAD + pt.x;
      var py = PAD + pt.y;
      placed[setIndex] = {
        x: px,
        y: py,
        rot: (setRand() - 0.5) * 5.5,
        scale: 0.97 + setRand() * 0.05,
        depth: Math.floor(setRand() * 3) - 1,
      };
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }

    return {
      positions: placed,
      width: Math.ceil(maxX + TILE + PAD),
      height: Math.ceil(maxY + TILE + PAD),
    };
  }

  function tileImageFallbacks(s) {
    var out = [];
    var seen = {};
    function add(url) {
      if (!url || seen[url] || url === s.image) return;
      seen[url] = true;
      out.push(url);
    }
    add(s.catalogImage);
    (s.localImages || []).forEach(add);
    return out;
  }

  window.LegoShelfImageError = function (img) {
    if (!img) return;
    var next = String(img.getAttribute("data-fallbacks") || "")
      .split("|")
      .filter(Boolean);
    if (next.length) {
      img.setAttribute("data-fallbacks", next.slice(1).join("|"));
      img.src = next[0];
      return;
    }
    img.onerror = null;
    img.style.display = "none";
    var p = img.closest(".is-img-loading");
    if (p) p.classList.remove("is-img-loading");
    if (img.nextElementSibling) img.nextElementSibling.style.display = "flex";
  };

  function buildShelf() {
    if (!sets.length) {
      canvas.innerHTML = '<div class="shelf__loading"><span class="shelf__loading-icon" aria-hidden="true">🧱</span>No sets in the collection yet.</div>';
      canvas.setAttribute("aria-busy", "false");
      return;
    }

    var layout = layoutOrganic(sets.length);
    canvasW = layout.width;
    canvasH = layout.height;

    canvas.style.width = canvasW + "px";
    canvas.style.height = canvasH + "px";
    canvas.style.transformOrigin = "0 0";
    canvas.innerHTML = "";
    canvas.setAttribute("aria-busy", "false");

    var frag = document.createDocumentFragment();
    sets.forEach(function (s, i) {
      var pos = layout.positions[i];
      var baseNum = s.setNum.split("-")[0];
      var depth = pos.depth != null ? pos.depth : 0;
      // Farther = smaller. Back ~82%, mid ~96%, front ~108%.
      var layerScale = depth < 0 ? 0.82 : depth > 0 ? 1.08 : 0.96;
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "shelf-tile shelf-tile--depth-" + (depth + 1);
      tile.style.left = pos.x + "px";
      tile.style.top = pos.y + "px";
      tile.style.setProperty("--tile-rot", pos.rot + "deg");
      tile.style.setProperty("--tile-scale", String(pos.scale * layerScale));
      tile.style.setProperty("--tile-px", "0px");
      tile.style.setProperty("--tile-py", "0px");
      tile.style.setProperty("--tile-border", tileBorderColor(s.setNum));
      tile.dataset.index = String(i);
      tile.dataset.depth = String(depth);
      tile.setAttribute("aria-label", "#" + baseNum + " " + s.name);
      var safeName = escapeHtml(s.name);
      var qtyBadge = s.quantity > 1 ? '<span class="shelf-tile__qty">×' + s.quantity + "</span>" : "";
      var favBadge = s.favorite
        ? '<span class="set-fav-badge" data-tooltip="A favorite set" title="A favorite set" aria-label="A favorite set"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.7.7-5 4.6 1.4 6.6L12 17.8 5.9 20.5l1.4-6.6-5-4.6 6.7-.7L12 2.5z"/></svg></span>'
        : "";
      tile.innerHTML =
        '<span class="shelf-tile__media is-img-loading">' +
          '<span class="img-skeleton" aria-hidden="true"></span>' +
          '<img src="' + escapeHtml(s.image || "") + '" alt="" loading="lazy" draggable="false" data-fallbacks="' + escapeHtml(tileImageFallbacks(s).join("|")) + '" onload="this.closest(\'.is-img-loading\')&&this.closest(\'.is-img-loading\').classList.remove(\'is-img-loading\')" onerror="window.LegoShelfImageError&&window.LegoShelfImageError(this)">' +
          '<span class="shelf-tile__placeholder" aria-hidden="true">🧱</span>' +
          favBadge +
          qtyBadge +
        "</span>" +
        '<span class="shelf-tile__overlay">' +
          '<span class="shelf-tile__num">#' + baseNum + "</span>" +
          '<span class="shelf-tile__name">' + safeName + "</span>" +
        "</span>";

      frag.appendChild(tile);
    });
    canvas.appendChild(frag);

    // Start fitted, then zoom in toward the center so the shelf feels exploratory
    var vw = viewport.clientWidth || 800;
    var vh = viewport.clientHeight || 600;
    var fit = Math.min(vw / canvasW, vh / canvasH) * 0.92;
    var fromScale = Math.max(MIN_SCALE, Math.min(1, fit));
    // Zoom in enough to show roughly 4–5 cards across
    var zoomed = (vw * 0.9) / (TILE * 4.5);
    var toScale = Math.max(fromScale * 1.85, Math.min(MAX_SCALE, Math.max(1.15, zoomed)));
    toScale = Math.min(MAX_SCALE, toScale);
    animateZoomToCenter(fromScale, toScale, 900);
  }

  var selectedTile = null;

  function setPanning(active) {
    if (!canvas) return;
    canvas.classList.toggle("shelf__canvas--panning", !!active);
  }

  function clearSelectedTile() {
    if (selectedTile) {
      selectedTile.classList.remove("shelf-tile--selected");
      selectedTile = null;
    }
  }

  function selectTile(tile) {
    clearSelectedTile();
    if (!tile) return;
    selectedTile = tile;
    selectedTile.classList.add("shelf-tile--selected");
  }

  function openModal(set, tile) {
    if (tile) selectTile(tile);
    if (window.LegoSetModal) {
      window.LegoSetModal.open(set, { localManifest: setImages });
      return;
    }
    // Fallback if set-modal.js failed to load
    var baseNum = set.setNum.split("-")[0];
    var legoUrl = "https://www.lego.com/en-us/product/" + baseNum;
    var piecesStr = set.quantity > 1
      ? (set.pieces * set.quantity).toLocaleString() + " pcs (×" + set.quantity + ")"
      : set.pieces.toLocaleString() + " pcs";
    var priceStr = formatPrice(set.price);
    var qtyBadge = set.quantity > 1 ? '<span class="card__qty">×' + set.quantity + "</span>" : "";
    var safeName = escapeHtml(set.name);
    var safeTheme = escapeHtml(set.theme);
    modalCard.innerHTML =
      '<div class="card__image">' +
        '<img src="' + (set.image || "") + '" alt="' + safeName + '">' +
        '<span class="card__placeholder">🧱</span>' +
        qtyBadge +
      "</div>" +
      '<div class="card__body">' +
        '<div class="card__title-block">' +
          '<div class="card__title" id="setModalTitle"><span class="card__set-num">#' + baseNum + "</span> " + safeName + "</div>" +
          (priceStr ? '<div class="card__price">' + escapeHtml(priceStr) + "</div>" : "") +
        "</div>" +
        '<div class="card__meta">' +
          '<span class="card__meta-item"><span>' + safeTheme + "</span></span>" +
          (set.year ? '<span class="card__meta-item"><span>' + set.year + "</span></span>" : "") +
          '<span class="card__meta-item card__pieces"><span>' + piecesStr + "</span></span>" +
        "</div>" +
        '<a class="card__lego-link" href="' + legoUrl + '" target="_blank" rel="noopener noreferrer">See on LEGO.com</a>' +
      "</div>";
    modal.hidden = false;
    requestAnimationFrame(function () {
      modal.classList.add("set-modal--open");
    });
    document.body.classList.add("modal-open");
  }

  function closeModal() {
    if (window.LegoSetModal) {
      window.LegoSetModal.close();
      return;
    }
    modal.classList.remove("set-modal--open");
    document.body.classList.remove("modal-open");
    clearSelectedTile();
    setTimeout(function () {
      if (!modal.classList.contains("set-modal--open")) modal.hidden = true;
    }, 200);
  }

  function pointerPos(e) {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (e.changedTouches && e.changedTouches[0]) return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  }

  function modalOpen() {
    if (window.LegoSetModal) return window.LegoSetModal.isOpen();
    return modal && !modal.hidden && modal.classList.contains("set-modal--open");
  }

  function stopInertia() {
    if (inertiaRaf) {
      cancelAnimationFrame(inertiaRaf);
      inertiaRaf = 0;
    }
    velX = 0;
    velY = 0;
    setPanning(false);
  }

  function tickInertia() {
    inertiaRaf = 0;
    setPanning(true);
    velX *= INERTIA_FRICTION;
    velY *= INERTIA_FRICTION;
    if (Math.hypot(velX, velY) < INERTIA_MIN) {
      velX = 0;
      velY = 0;
      setPanning(false);
      return;
    }
    var nextX = offsetX + velX;
    var nextY = offsetY + velY;
    offsetX = nextX;
    offsetY = nextY;
    clampOffset();
    if (Math.abs(offsetX - nextX) > 0.01) velX = 0;
    if (Math.abs(offsetY - nextY) > 0.01) velY = 0;
    applyTransform();
    if (Math.hypot(velX, velY) >= INERTIA_MIN) {
      inertiaRaf = requestAnimationFrame(tickInertia);
    } else {
      setPanning(false);
    }
  }

  function startInertia() {
    if (inertiaRaf) cancelAnimationFrame(inertiaRaf);
    inertiaRaf = 0;
    if (Math.hypot(velX, velY) < INERTIA_MIN * 2) {
      velX = 0;
      velY = 0;
      return;
    }
    velX = Math.max(-INERTIA_MAX, Math.min(INERTIA_MAX, velX));
    velY = Math.max(-INERTIA_MAX, Math.min(INERTIA_MAX, velY));
    inertiaRaf = requestAnimationFrame(tickInertia);
  }

  function sampleDragVelocity(p) {
    var now = performance.now();
    if (lastMoveT) {
      var dt = now - lastMoveT;
      if (dt > 0 && dt < 64) {
        var ivx = ((p.x - lastMoveX) / dt) * 16;
        var ivy = ((p.y - lastMoveY) / dt) * 16;
        velX = velX * 0.55 + ivx * 0.45;
        velY = velY * 0.55 + ivy * 0.45;
      } else if (dt >= 64) {
        velX *= 0.3;
        velY *= 0.3;
      }
    }
    lastMoveT = now;
    lastMoveX = p.x;
    lastMoveY = p.y;
  }

  function onPointerDown(e) {
    if (modalOpen()) return;
    stopInertia();
    if (e.touches && e.touches.length >= 2) {
      pinching = true;
      dragging = false;
      pinchStartDist = touchDistance(e.touches[0], e.touches[1]);
      pinchStartScale = scale;
      var mid = touchMidpoint(e.touches[0], e.touches[1]);
      var rect = viewport.getBoundingClientRect();
      pinchOriginX = mid.x - rect.left;
      pinchOriginY = mid.y - rect.top;
      pinchWorldX = (pinchOriginX - offsetX) / scale;
      pinchWorldY = (pinchOriginY - offsetY) / scale;
      viewport.classList.add("shelf__viewport--dragging");
      return;
    }
    if (e.button != null && e.button !== 0) return;
    if (e.touches && e.touches.length > 1) return;
    var p = pointerPos(e);
    dragging = true;
    pinching = false;
    didDrag = false;
    startX = p.x;
    startY = p.y;
    originX = offsetX;
    originY = offsetY;
    lastMoveT = performance.now();
    lastMoveX = p.x;
    lastMoveY = p.y;
    velX = 0;
    velY = 0;
    setPanning(true);
    viewport.classList.add("shelf__viewport--dragging");
  }

  function onPointerMove(e) {
    if (modalOpen()) return;

    if (pinching && e.touches && e.touches.length >= 2) {
      stopInertia();
      var dist = touchDistance(e.touches[0], e.touches[1]);
      if (pinchStartDist > 0) {
        var next = pinchStartScale * (dist / pinchStartDist);
        scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
        offsetX = pinchOriginX - pinchWorldX * scale;
        offsetY = pinchOriginY - pinchWorldY * scale;
        // Keep zoom anchored to live midpoint as fingers move
        var mid = touchMidpoint(e.touches[0], e.touches[1]);
        var rect = viewport.getBoundingClientRect();
        var liveX = mid.x - rect.left;
        var liveY = mid.y - rect.top;
        offsetX += liveX - pinchOriginX;
        offsetY += liveY - pinchOriginY;
        pinchOriginX = liveX;
        pinchOriginY = liveY;
        pinchWorldX = (pinchOriginX - offsetX) / scale;
        pinchWorldY = (pinchOriginY - offsetY) / scale;
        clampOffset();
        applyTransform();
      }
      didDrag = true;
      if (e.cancelable) e.preventDefault();
      return;
    }

    if (!dragging) return;
    var p = pointerPos(e);
    var dx = p.x - startX;
    var dy = p.y - startY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) didDrag = true;
    offsetX = originX + dx;
    offsetY = originY + dy;
    sampleDragVelocity(p);
    clampOffset();
    applyTransform();
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    if (e.touches && e.touches.length >= 2) {
      // Still pinching with remaining fingers — re-baseline
      pinching = true;
      dragging = false;
      pinchStartDist = touchDistance(e.touches[0], e.touches[1]);
      pinchStartScale = scale;
      var mid = touchMidpoint(e.touches[0], e.touches[1]);
      var rect = viewport.getBoundingClientRect();
      pinchOriginX = mid.x - rect.left;
      pinchOriginY = mid.y - rect.top;
      pinchWorldX = (pinchOriginX - offsetX) / scale;
      pinchWorldY = (pinchOriginY - offsetY) / scale;
      return;
    }
    if (e.touches && e.touches.length === 1) {
      // Transition pinch → single-finger pan
      pinching = false;
      dragging = true;
      didDrag = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      originX = offsetX;
      originY = offsetY;
      lastMoveT = performance.now();
      lastMoveX = startX;
      lastMoveY = startY;
      velX = 0;
      velY = 0;
      return;
    }
    var wasDragging = dragging && didDrag;
    pinching = false;
    dragging = false;
    viewport.classList.remove("shelf__viewport--dragging");
    if (wasDragging) startInertia();
    else {
      velX = 0;
      velY = 0;
      setPanning(false);
    }
  }

  function onWheel(e) {
    if (modalOpen()) return;

    // Trackpad pinch (and ctrl+wheel) zooms the canvas.
    // Regular two-finger scroll should move the page, not get captured.
    if (!e.ctrlKey) return;

    e.preventDefault();
    var factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    if (Math.abs(e.deltaY) < 4) factor = e.deltaY < 0 ? 1.03 : 1 / 1.03;
    setScaleAt(scale * factor, e.clientX, e.clientY);
    didDrag = true;
  }

  function onTileClick(e) {
    var tile = e.target && e.target.closest && e.target.closest(".shelf-tile");
    if (!tile) {
      didDrag = false;
      return;
    }
    if (didDrag) {
      e.preventDefault();
      e.stopPropagation();
      didDrag = false;
      return;
    }
    var idx = parseInt(tile.dataset.index, 10);
    if (!isNaN(idx) && sets[idx]) openModal(sets[idx], tile);
  }

  window.addEventListener("lego-set-modal-close", clearSelectedTile);

  viewport.addEventListener("mousedown", onPointerDown);
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);

  viewport.addEventListener("touchstart", onPointerDown, { passive: false });
  window.addEventListener("touchmove", onPointerMove, { passive: false });
  window.addEventListener("touchend", onPointerUp);
  window.addEventListener("touchcancel", onPointerUp);

  viewport.addEventListener("wheel", onWheel, { passive: false });

  canvas.addEventListener("click", onTileClick);

  viewport.addEventListener("dragstart", function (e) { e.preventDefault(); });

  modal.addEventListener("click", function (e) {
    var closer = e.target && e.target.closest && e.target.closest("[data-close-modal]");
    if (closer) closeModal();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modalOpen()) {
      // set-modal.js handles Escape for the gallery modal
      return;
    }
    if (e.key === "Escape" && isShelfFullscreen) {
      exitShelfFullscreen();
    }
  });

  window.addEventListener("resize", function () {
    clampOffset();
    applyTransform();
  });

  function refreshViewportAfterLayout() {
    requestAnimationFrame(function () {
      clampOffset();
      applyTransform();
    });
  }

  function enterShelfFullscreen() {
    if (!shelfStage || isShelfFullscreen) return;
    isShelfFullscreen = true;
    shelfStage.classList.add("shelf--fullscreen");
    document.body.classList.add("shelf-fullscreen-open");
    if (expandBtn) expandBtn.hidden = true;
    if (closeBtn) {
      closeBtn.hidden = false;
      closeBtn.focus();
    }
    refreshViewportAfterLayout();
  }

  function exitShelfFullscreen() {
    if (!shelfStage || !isShelfFullscreen) return;
    isShelfFullscreen = false;
    shelfStage.classList.remove("shelf--fullscreen");
    document.body.classList.remove("shelf-fullscreen-open");
    if (closeBtn) closeBtn.hidden = true;
    if (expandBtn) {
      expandBtn.hidden = false;
      expandBtn.focus();
    }
    refreshViewportAfterLayout();
  }

  if (expandBtn) {
    expandBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      enterShelfFullscreen();
    });
    ["mousedown", "touchstart", "pointerdown"].forEach(function (evt) {
      expandBtn.addEventListener(evt, function (e) { e.stopPropagation(); });
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      exitShelfFullscreen();
    });
    ["mousedown", "touchstart", "pointerdown"].forEach(function (evt) {
      closeBtn.addEventListener(evt, function (e) { e.stopPropagation(); });
    });
  }

  function hideIntroChrome() {
    if (hint) {
      hint.classList.add("shelf__hint--fade");
      setTimeout(function () {
        if (hint) hint.hidden = true;
      }, 400);
    }
    viewport.removeEventListener("mousedown", hideIntroChrome);
    viewport.removeEventListener("touchstart", hideIntroChrome);
    viewport.removeEventListener("wheel", hideIntroChrome);
  }

  if (hint) {
    viewport.addEventListener("mousedown", hideIntroChrome);
    viewport.addEventListener("touchstart", hideIntroChrome, { passive: true });
    viewport.addEventListener("wheel", hideIntroChrome, { passive: true });
  }

  function onZoomSliderInput() {
    zoomSliderUpdating = true;
    zoomTowardViewportCenter(sliderToScale(zoomSlider.value));
    zoomSliderUpdating = false;
  }

  if (zoomSlider) {
    zoomSlider.addEventListener("input", onZoomSliderInput);
    zoomSlider.addEventListener("change", onZoomSliderInput);
  }

  if (zoomInBtn) {
    zoomInBtn.addEventListener("click", function () {
      zoomTowardViewportCenter(scale * 1.15);
    });
  }

  if (zoomOutBtn) {
    zoomOutBtn.addEventListener("click", function () {
      zoomTowardViewportCenter(scale / 1.15);
    });
  }

  if (zoomBar) {
    // Keep pan/drag from stealing events while using zoom controls
    ["mousedown", "touchstart", "pointerdown", "wheel"].forEach(function (evt) {
      zoomBar.addEventListener(evt, function (e) {
        e.stopPropagation();
      });
    });
  }

  function setProfileAge() {
    var el = document.getElementById("profileAge");
    if (!el) return;
    var birth = new Date(1992, 3, 11);
    var today = new Date();
    var age = today.getFullYear() - birth.getFullYear();
    if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age--;
    el.textContent = age;
  }

  function sumPartsQuantity(csvText) {
    var rows = parseCSV(csvText);
    if (rows.length < 2) return 0;
    var header = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    var qtyIdx = header.indexOf("quantity");
    if (qtyIdx < 0) qtyIdx = header.indexOf("qty");
    if (qtyIdx < 0) return 0;
    var total = 0;
    for (var i = 1; i < rows.length; i++) {
      var q = parseInt(rows[i][qtyIdx], 10);
      if (!isNaN(q)) total += q;
    }
    return total;
  }

  function animateValue(el, end, format, duration, delay) {
    if (!el) return;
    var start = 0;
    var startTime = performance.now() + (delay || 0);
    duration = duration || 600;
    format = format || function (n) { return n.toString(); };

    function easeOutExpo(t) {
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    }

    function tick(now) {
      var elapsed = now - startTime;
      if (elapsed < 0) {
        requestAnimationFrame(tick);
        return;
      }
      var progress = Math.min(elapsed / duration, 1);
      var eased = easeOutExpo(progress);
      var current = Math.floor(start + (end - start) * eased);
      el.textContent = format(current);
      if (progress < 1) requestAnimationFrame(tick);
      else el.classList.add("stat__value--done");
    }

    requestAnimationFrame(tick);
  }

  var lastHeroStats = null;
  var lastPartsTotal = 0;

  function isHeroCollapsed() {
    var banner = document.querySelector(".hero--collapsible");
    return !!(banner && banner.getAttribute("data-collapsed") === "true");
  }

  function applyCompactStats(totalSets, totalPieces, wishlist) {
    var statSetsCompact = document.getElementById("statSetsCompact");
    var statPiecesCompact = document.getElementById("statPiecesCompact");
    var statWishlistCompact = document.getElementById("statWishlistCompact");
    if (statSetsCompact) statSetsCompact.textContent = String(totalSets);
    if (statPiecesCompact) statPiecesCompact.textContent = Number(totalPieces).toLocaleString();
    if (statWishlistCompact) statWishlistCompact.textContent = String(wishlist);
  }

  function tickerExpandedStats(totalSets, totalPieces, wishlist) {
    var statSets = document.getElementById("statSets");
    var statPieces = document.getElementById("statPieces");
    var statWishlist = document.getElementById("statWishlist");
    if (!statSets || !statPieces || !statWishlist) return;
    statSets.classList.remove("stat__value--done");
    statPieces.classList.remove("stat__value--done");
    statWishlist.classList.remove("stat__value--done");
    statSets.textContent = "0";
    statPieces.textContent = "0";
    statWishlist.textContent = "0";
    animateValue(statSets, totalSets, function (n) { return n.toString(); }, 700, 100);
    animateValue(statPieces, totalPieces, function (n) { return n.toLocaleString(); }, 800, 250);
    animateValue(statWishlist, wishlist, function (n) { return n.toString(); }, 600, 400);
  }

  function updateStats(partsTotal) {
    var statSets = document.getElementById("statSets");
    var statPieces = document.getElementById("statPieces");
    var statWishlist = document.getElementById("statWishlist");
    if (!statSets || !statPieces || !statWishlist) return;

    var totalSets = sets.reduce(function (a, b) { return a + (b.quantity || 1); }, 0);
    var piecesFromSets = sets.reduce(function (a, b) { return a + (b.pieces || 0) * (b.quantity || 1); }, 0);
    var wishlist = (typeof WISHLIST_SETS !== "undefined" && WISHLIST_SETS) ? Object.keys(WISHLIST_SETS).length : 0;
    lastPartsTotal = partsTotal || 0;
    var totalPieces = piecesFromSets + lastPartsTotal;

    lastHeroStats = {
      totalSets: totalSets,
      totalPieces: totalPieces,
      wishlistCount: wishlist,
    };

    applyCompactStats(totalSets, totalPieces, wishlist);

    if (isHeroCollapsed()) {
      statSets.textContent = String(totalSets);
      statPieces.textContent = totalPieces.toLocaleString();
      statWishlist.textContent = String(wishlist);
    } else {
      tickerExpandedStats(totalSets, totalPieces, wishlist);
    }
  }

  window.LegoReplayHeroStats = function () {
    if (!lastHeroStats) return;
    tickerExpandedStats(
      lastHeroStats.totalSets,
      lastHeroStats.totalPieces,
      lastHeroStats.wishlistCount
    );
  };

  function loadPartsTotal() {
    var partsUrl = (typeof window !== "undefined" && window.LEGO_LOOSE_PARTS_URL) || "loose_parts.csv";
    return fetch(partsUrl)
      .then(function (r) { return r.text(); })
      .then(sumPartsQuantity)
      .catch(function () { return 0; });
  }

  setProfileAge();

  function boot() {
    scale = 1;
    return loadCollection()
      .then(function () {
        buildShelf();
        return loadPartsTotal();
      })
      .then(function (partsTotal) {
        updateStats(partsTotal);
      })
      .catch(function (err) {
        console.error("Failed to load shelf:", err);
        canvas.innerHTML = '<div class="shelf__loading"><span class="shelf__loading-icon" aria-hidden="true">⚠️</span>Could not load collection.</div>';
        canvas.setAttribute("aria-busy", "false");
      });
  }

  var dataReady = (typeof window !== "undefined" && window.LEGO_DATA_READY) || Promise.resolve();
  dataReady.then(boot);

  window.addEventListener("lego-data-updated", function () {
    boot();
  });
})();
