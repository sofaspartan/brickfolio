// Collection analytics page: full sets, wishlist, and loose parts.
(function () {
  var THEME_COLORS = [
    "#006cb7",
    "#e30613",
    "#ffd500",
    "#00a944",
    "#d35400",
    "#7b2cbf",
    "#00a8e8",
    "#ff4f81",
    "#1abc9c",
    "#c9a000",
    "#8b5a2b",
    "#6c5ce7",
    "#155347", "#943766", "#81b52f", "#5d7289", "#ef9076",
  ];

  var PART_COLORS = {
    Yellows: "#f5c400",
    Grays: "#9aa0a6",
    Blacks: "#1a1a1a",
    Whites: "#eceae4",
    Blues: "#006cb7",
    Browns: "#8b5a2b",
    Reds: "#e30613",
    Greens: "#00a944",
    Pinks: "#ff4f81",
    Oranges: "#ff6a00",
    Purples: "#7b2cbf",
    Turquoises: "#00a8e8",
  };

  function parseCSV(text) {
    var lines = [];
    var current = "";
    var row = [];
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c === '"') inQuotes = !inQuotes;
      else if (inQuotes) current += c;
      else if (c === ",") {
        row.push(current);
        current = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(current);
        if (row.some(function (cell) { return cell !== ""; })) lines.push(row);
        row = [];
        current = "";
      } else current += c;
    }
    if (current || row.length) {
      row.push(current);
      if (row.some(function (cell) { return cell !== ""; })) lines.push(row);
    }
    return lines;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function themeKey(theme) {
    return String(theme || "")
      .toLowerCase()
      .replace(/®/g, "")
      .replace(/^lego\s+/, "")
      .trim();
  }

  function sizeBand(pieces) {
    if (pieces < 100) return "Mini";
    if (pieces < 400) return "Small";
    if (pieces < 1000) return "Medium";
    if (pieces < 2000) return "Large";
    return "Huge";
  }

  function partFamily(name) {
    var n = String(name || "").toLowerCase();
    if (n.indexOf("slope") !== -1) return "Slopes";
    if (n.indexOf("tile") !== -1) return "Tiles";
    if (n.indexOf("plate") !== -1) return "Plates";
    if (n.indexOf("brick") !== -1) return "Bricks";
    if (/round|cone|cylinder|dish/.test(n)) return "Rounds";
    return "Other";
  }

  function addCount(map, key, amount) {
    map[key] = (map[key] || 0) + amount;
  }

  function sortedEntries(map) {
    return Object.keys(map)
      .map(function (k) { return { label: k, value: map[k] }; })
      .sort(function (a, b) { return b.value - a.value || a.label.localeCompare(b.label); });
  }

  function animateValue(el, end, format, duration) {
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = format(end);
      return;
    }
    var startTime = null;
    function easeOutExpo(t) {
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    }
    function tick(now) {
      if (startTime == null) startTime = now;
      var progress = Math.min((now - startTime) / duration, 1);
      var current = end * easeOutExpo(progress);
      el.textContent = format(progress < 1 ? current : end);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function headerIndex(header, name) {
    for (var i = 0; i < header.length; i++) {
      if (String(header[i]).trim().toLowerCase() === name.toLowerCase()) return i;
    }
    return -1;
  }

  function loadCatalog() {
    return fetch("sets.csv")
      .then(function (r) { return r.text(); })
      .then(function (text) {
        var rows = parseCSV(text);
        var header = rows[0] || [];
        var setNumIdx = headerIndex(header, "set_num");
        var nameIdx = headerIndex(header, "name");
        var yearIdx = headerIndex(header, "year");
        var partsIdx = headerIndex(header, "num_parts");
        var imageIdx = headerIndex(header, "img_url");
        var map = {};
        rows.slice(1).forEach(function (row) {
          var base = String(row[setNumIdx] || "").split("-")[0];
          if (!base || map[base]) return;
          map[base] = {
            name: row[nameIdx] || "",
            image: row[imageIdx] || "",
            year: parseInt(row[yearIdx], 10) || 0,
            pieces: parseInt(row[partsIdx], 10) || 0,
          };
        });
        return map;
      });
  }

  function loadParts() {
    var url = window.LEGO_LOOSE_PARTS_URL || "loose_parts.csv";
    return fetch(url)
      .then(function (r) { return r.text(); })
      .then(function (text) {
        var rows = parseCSV(text);
        var header = rows[0] || [];
        var scanIdx = headerIndex(header, "Scan");
        var partIdx = headerIndex(header, "Part");
        var nameIdx = headerIndex(header, "PartName");
        var colorIdx = headerIndex(header, "Color");
        var qtyIdx = headerIndex(header, "Quantity");
        return rows.slice(1).map(function (row) {
          return {
            scan: row[scanIdx] || "",
            part: row[partIdx] || "",
            name: row[nameIdx] || "",
            color: row[colorIdx] || "Unknown",
            quantity: parseInt(row[qtyIdx], 10) || 1,
          };
        });
      })
      .catch(function () { return []; });
  }

  function enrichSets(ids, catalog, themes) {
    var qtyMap = window.MY_SET_QUANTITIES || {};
    var piecesOv = window.MY_SET_PIECES_OVERRIDE || {};
    var nameOv = window.MY_SET_NAME_OVERRIDE || {};
    return ids.map(function (raw) {
      var num = String(raw).split("-")[0];
      var cat = catalog[num] || {};
      var pieces = piecesOv[num] != null ? piecesOv[num] : (piecesOv[raw] != null ? piecesOv[raw] : cat.pieces || 0);
      return {
        setNum: num,
        image: cat.image || window.LegoSetModal.catalogImageUrl(num),
        name: nameOv[num] || nameOv[raw] || cat.name || ("#" + num),
        theme: themes[raw] || themes[num] || "Other",
        year: cat.year || 0,
        pieces: pieces,
        quantity: qtyMap[num] || qtyMap[raw] || 1,
        rating: window.MY_SET_STAR_RATINGS && (window.MY_SET_STAR_RATINGS[num] != null ? window.MY_SET_STAR_RATINGS[num] : window.MY_SET_STAR_RATINGS[raw]),
        favorite: !!(window.MY_SET_FAVORITES && (window.MY_SET_FAVORITES[num] || window.MY_SET_FAVORITES[raw])),
        favoritePart: (window.MY_SET_FAVORITE_PARTS && (window.MY_SET_FAVORITE_PARTS[num] || window.MY_SET_FAVORITE_PARTS[raw])) || "",
        review: (window.MY_SET_REVIEWS && (window.MY_SET_REVIEWS[num] || window.MY_SET_REVIEWS[raw])) || "",
      };
    });
  }

  function donutSlicePath(cx, cy, outer, inner, start, end) {
    var sweep = end - start;
    if (sweep >= Math.PI * 2 - 0.0001) {
      return (
        "M " + (cx + outer) + " " + cy +
        " A " + outer + " " + outer + " 0 1 1 " + (cx - outer) + " " + cy +
        " A " + outer + " " + outer + " 0 1 1 " + (cx + outer) + " " + cy +
        " M " + (cx + inner) + " " + cy +
        " A " + inner + " " + inner + " 0 1 0 " + (cx - inner) + " " + cy +
        " A " + inner + " " + inner + " 0 1 0 " + (cx + inner) + " " + cy +
        " Z"
      );
    }
    var large = sweep > Math.PI ? 1 : 0;
    var x1 = cx + outer * Math.cos(start);
    var y1 = cy + outer * Math.sin(start);
    var x2 = cx + outer * Math.cos(end);
    var y2 = cy + outer * Math.sin(end);
    var x3 = cx + inner * Math.cos(end);
    var y3 = cy + inner * Math.sin(end);
    var x4 = cx + inner * Math.cos(start);
    var y4 = cy + inner * Math.sin(start);
    return (
      "M " + x1 + " " + y1 +
      " A " + outer + " " + outer + " 0 " + large + " 1 " + x2 + " " + y2 +
      " L " + x3 + " " + y3 +
      " A " + inner + " " + inner + " 0 " + large + " 0 " + x4 + " " + y4 +
      " Z"
    );
  }

  function donutSvg(entries, total, colors, label, centerValue) {
    var cx = 110;
    var cy = 110;
    var outer = 102;
    var inner = 64;
    var angle = -Math.PI / 2;
    var slices = entries.map(function (entry, i) {
      if (!entry.value || !total) return "";
      var sweep = (entry.value / total) * Math.PI * 2;
      var start = angle;
      var end = angle + sweep;
      angle = end;
      var color = (colors && colors[entry.label]) || THEME_COLORS[i % THEME_COLORS.length];
      var pct = total ? (entry.value / total) * 100 : 0;
      var pctLabel = pct > 0 && pct < 1 ? pct.toFixed(1) : String(Math.round(pct));
      var full = sweep >= Math.PI * 2 - 0.0001;
      return (
        '<path class="stats-donut__slice" data-index="' + i + '" d="' + donutSlicePath(cx, cy, outer, inner, start, end) +
        '" fill="' + color + '" stroke="white" stroke-width="' + Math.min(1.2, sweep * 20) + '"' +
        (full ? ' fill-rule="evenodd"' : "") +
        ' data-label="' + escapeHtml(entry.label) +
        '" data-detail="' + entry.value.toLocaleString() + " · " + pctLabel + '%"></path>'
      );
    }).join("");
    var center = centerValue != null ? centerValue : total;
    return (
      '<svg class="stats-donut" viewBox="0 0 220 220" role="img" aria-label="' + escapeHtml(label || "Chart") + '">' +
      (slices || '<circle cx="110" cy="110" r="83" fill="none" stroke="#eeeae3" stroke-width="38"></circle>') +
      '<text class="stats-donut__total" x="110" y="106" text-anchor="middle">' + Number(center || 0).toLocaleString() + "</text>" +
      '<text class="stats-donut__caption" x="110" y="128" text-anchor="middle">' + escapeHtml(label || "") + "</text>" +
      "</svg>"
    );
  }

  function bindDonutTooltips() {
    if (bindDonutTooltips.bound) return;
    bindDonutTooltips.bound = true;
    var tip = document.createElement("div");
    tip.className = "stats-tooltip";
    tip.id = "statsTooltip";
    tip.hidden = true;
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);

    function hide() {
      if (tip.hidden) return;
      tip.hidden = true;
      document.querySelectorAll("#statsPage .is-active").forEach(function (el) {
        el.classList.remove("is-active");
      });
    }

    function place(x, y) {
      var pad = 12;
      tip.hidden = false;
      var rect = tip.getBoundingClientRect();
      var left = x + 14;
      var top = y + 14;
      if (left + rect.width + pad > window.innerWidth) left = x - rect.width - 14;
      if (top + rect.height + pad > window.innerHeight) top = y - rect.height - 14;
      tip.style.left = Math.max(pad, left) + "px";
      tip.style.top = Math.max(pad, top) + "px";
    }

    function show(slice, x, y) {
      if (!slice.classList.contains("is-active")) {
        hide();
        var chart = slice.closest(".stats-split");
        if (chart) {
          chart.querySelectorAll('[data-index="' + slice.dataset.index + '"]').forEach(function (el) {
            el.classList.add("is-active");
          });
        } else slice.classList.add("is-active");
        tip.innerHTML = "<strong>" + escapeHtml(slice.dataset.label) + "</strong>" +
          escapeHtml(slice.dataset.detail);
      }
      place(x, y);
    }

    function inspect(e) {
      var slice = e.target.closest("#statsPage [data-detail]");
      if (!slice) hide();
      else show(slice, e.clientX, e.clientY);
    }
    document.addEventListener("pointermove", inspect);
    document.addEventListener("pointerdown", inspect);
    document.addEventListener("keydown", hide);
    document.addEventListener("pointerleave", hide);
    window.addEventListener("scroll", hide, true);
  }

  function contrastingText(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000" : "#fff";
  }

  function metricCards(rows) {
    return '<dl class="stats-metrics">' + rows.map(([label, value, tone]) =>
      '<div class="metric-' + tone + '"><dt>' + escapeHtml(label) + '</dt><dd>' +
      escapeHtml(value) + '</dd></div>'
    ).join("") + '</dl>';
  }

  function insightCard(entry, total, color, unit, badge, shareLabel, partId) {
    var count = entry.value.toLocaleString();
    var share = Math.round(entry.value / total * 100) + '%';
    return '<div class="stats-highlight" style="--swatch:' + color + ';--ink:' + contrastingText(color) + '">' +
      '<span class="stats-kicker">' + badge + '</span>' +
      partThumbnail(partId) +
      '<span class="stats-highlight__name"><span class="stats-swatch" style="background:var(--swatch)"></span>' +
      escapeHtml(entry.label) + '</span>' +
      (shareLabel ? metricCards([[unit === "sets" ? "Sets" : "Pieces", count, "count"], [shareLabel, share, "share"]]) :
        '<strong>' + count + ' ' + (entry.value === 1 ? unit.slice(0, -1) : unit) +
        ' <small>' + share + '</small></strong>') + '</div>';
  }

  function donutChart(entries, total, colors, label, centerValue, cards) {
    var legend = legendHtml(entries, total, colors);
    return (
      '<div class="stats-split">' +
      donutSvg(entries, total, colors, label, centerValue) +
      (cards ? '<div class="stats-chart-side"><div class="stats-insights">' +
        cards + '</div>' + legend + '</div>' : legend) +
      "</div>"
    );
  }

  function legendHtml(entries, total, colors) {
    return (
      '<ul class="stats-legend">' +
      entries.map(function (entry, i) {
        var share = total ? entry.value / total * 100 : 0;
        var pct = share && share < 1 ? share.toFixed(1) : Math.round(share);
        var color = (colors && colors[entry.label]) || THEME_COLORS[i % THEME_COLORS.length];
        return (
          '<li data-index="' + i + '" data-label="' + escapeHtml(entry.label) + '" data-detail="' +
          entry.value.toLocaleString() + ' · ' + pct + '%"><span class="stats-swatch" style="background:' + color + '"></span>' +
          "<span class=\"stats-legend__label\">" + escapeHtml(entry.label) + "</span>" +
          "<span class=\"stats-legend__value\">" + entry.value.toLocaleString() + " · " + pct + "%</span></li>"
        );
      }).join("") +
      "</ul>"
    );
  }

  function partThumbnail(id) {
    if (!id) return "";
    if (/^https?:\/\//.test(id)) {
      return '<img loading="lazy" alt="" src="' + escapeHtml(id) + '" onerror="this.hidden=true">';
    }
    return '<img loading="lazy" alt="" src="parts images/' + encodeURIComponent(id) +
      '.png" onerror="this.hidden=true">';
  }

  function colorFamily(name) {
    if (PART_COLORS[name]) return name;
    var n = String(name || "").toLowerCase();
    if (/gray|grey|silver/.test(n)) return "Grays";
    if (/black/.test(n)) return "Blacks";
    if (/white/.test(n)) return "Whites";
    if (/turquoise|aqua/.test(n)) return "Turquoises";
    if (/pink|magenta/.test(n)) return "Pinks";
    if (/purple|lavender|violet/.test(n)) return "Purples";
    if (/orange/.test(n)) return "Oranges";
    if (/brown|tan|nougat/.test(n)) return "Browns";
    if (/yellow/.test(n)) return "Yellows";
    if (/green|lime|olive/.test(n)) return "Greens";
    if (/red/.test(n)) return "Reds";
    if (/blue|azure/.test(n)) return "Blues";
    return name || "Other";
  }

  function loadInventories() {
    return fetch("data/set-inventories.json")
      .then(function (r) { return r.ok ? r.json() : { sets: {}, parts: {} }; })
      .catch(function () { return { sets: {}, parts: {} }; });
  }

  function buildSetParts(owned, inventory) {
    var rows = [];
    var coverage = { owned: owned.length, imported: 0, pieces: 0, spares: 0, missing: [] };
    var sets = (inventory && inventory.sets) || {};
    var catalog = (inventory && inventory.parts) || {};
    owned.forEach(function (set) {
      var record = sets[set.setNum] || sets[set.setNum + "-1"];
      if (!record || record.status !== "ok") {
        coverage.missing.push(set.name || ("#" + set.setNum));
        return;
      }
      coverage.imported += 1;
      (record.items || []).forEach(function (item) {
        var quantity = (item[2] || 0) * set.quantity;
        if (!quantity) return;
        if (item[3]) {
          coverage.spares += quantity;
          return;
        }
        coverage.pieces += quantity;
        var info = catalog[item[0]] || {};
        rows.push({
          scan: "",
          part: item[0],
          name: info.name || item[0],
          color: colorFamily(item[1]),
          quantity: quantity,
          image: item[4] || "",
          setNum: set.setNum,
          source: "set",
        });
      });
    });
    coverage.generatedAt = inventory && inventory.generatedAt;
    return { rows: rows, coverage: coverage };
  }

  function barsHtml(entries, maxValue) {
    var max = maxValue || Math.max.apply(null, entries.map(function (e) { return e.value; }).concat([1]));
    return (
      '<div class="stats-bars">' +
      entries.map(function (entry, i) {
        var pct = entry.value / max * 100;
        var color = entry.color || "#006cb7";
        return (
          '<div class="stats-bar">' + partThumbnail(entry.partId) +
          '<div class="stats-bar__meta"><span>' + escapeHtml(entry.label) + "</span><strong>" +
          entry.value.toLocaleString() + (entry.suffix || "") + "</strong></div>" +
          '<div class="stats-bar__track"><span class="stats-bar__fill" style="width:' + pct + "%;background:" + color + '"></span></div>' +
          "</div>"
        );
      }).join("") +
      "</div>"
    );
  }

  function stackedHtml(entries, total, colors) {
    return (
      '<div class="stats-stack" role="img" aria-label="Share breakdown">' +
      entries.map(function (entry, i) {
        var pct = total ? (entry.value / total) * 100 : 0;
        var color = (colors && colors[entry.label]) || THEME_COLORS[i % THEME_COLORS.length];
        return '<span class="stats-stack__seg" style="width:' + pct + "%;background-color:" + color + '" title="' +
          escapeHtml(entry.label) + '"></span>';
      }).join("") +
      "</div>"
    );
  }

  function statIcon(kind) {
    if (kind === "pairs") return '<svg viewBox="0 0 24 24" fill="none" stroke="#006cb7" stroke-width="1.1"><circle cx="8.5" cy="12" r="6.5" fill="#d9edff"/><circle cx="15.5" cy="12" r="6.5" fill="#ffd500" fill-opacity=".55"/></svg>';
    if (kind === "year") return '<svg viewBox="0 0 24 24" fill="none" stroke="#006cb7" stroke-width="1.1" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/></svg>';
    if (kind === "sets" || kind === "largest") return '<img src="images/set.svg" alt="" />';
    if (kind === "pieces" || kind === "avg" || kind === "loose") return '<img src="images/lego_pieces.svg" alt="" />';
    if (kind === "wish") return '<img src="images/wishlist.svg" alt="" />';
    if (kind === "themes") {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="#006cb7" stroke-width="0.9" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="#006cb7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M22 19H2"/></svg>';
  }

  function statBlock(kind, valueHtml, label, className) {
    return (
      '<div class="' + className + ' stat">' +
      '<span class="stat__icon" aria-hidden="true">' + statIcon(kind) + "</span>" +
      '<div class="stat__content">' + valueHtml +
      (label ? '<span class="stat__label">' + label + "</span>" : "") + "</div></div>"
    );
  }

  function ratingStars(rating) {
    return '<span class="stats-stars" role="img" aria-label="' + rating +
      ' out of 5 stars" style="--filled:' + (rating * 20) + '%">★★★★★</span>';
  }

  function highlightCard(label, set, detail, showRating) {
    if (!set) return "";
    return (
      '<button class="stats-highlight" data-set="' + escapeHtml(set.setNum) + '">' +
      '<span class="stats-kicker">' + escapeHtml(label) + "</span>" +
      '<img loading="lazy" alt="" src="' + escapeHtml(set.image) + '" onerror="this.hidden=true">' +
      '<strong>' + (showRating && set.rating != null ? ratingStars(set.rating) : escapeHtml(detail)) + '</strong>' +
      '<span class="stats-highlight__name">' + escapeHtml(set.name) + "</span>" +
      '<span class="stats-highlight__meta">#' + escapeHtml(set.setNum) + "</span></button>"
    );
  }

  function scanTimeline(entries) {
    var max = Math.max(1, ...entries.map(entry => entry.value));
    function bar(count, kind) {
      return '<span class="scan-bar scan-' + kind + '" style="--size:' + (count / max * 100) +
        '%"><b>' + count.toLocaleString() + '</b></span>';
    }
    return '<div class="scan-key"><span class="scan-total">Total pieces</span>' +
      '<span class="scan-unique">Unique parts</span></div>' +
      '<ol class="scan-timeline" aria-label="Pieces and distinct part numbers by scan">' +
      entries.map(function (entry) {
        var label = escapeHtml(entry.label);
        var detail = entry.value.toLocaleString() + ' pieces · ' + entry.unique.toLocaleString() +
          ' unique parts · ' + entry.percent + '% of inventory';
        return '<li data-label="' + label + '" data-detail="' + detail + '">' +
          '<div class="scan-pair" role="img" aria-label="' + detail + '">' +
          bar(entry.value, "total") + bar(entry.unique, "unique") + '</div>' +
          '<span class="scan-label">' + label + '</span></li>';
      }).join("") + '</ol>';
  }

  function scanIcon(kind) {
    var symbols = {
      largest: '<path d="M12 18V6m-5 5 5-5 5 5"/>',
      smallest: '<path d="M12 6v12m-5-5 5 5 5-5"/>',
      unique: '<circle cx="9" cy="9" r="2.5"/><path d="M14 7h4v4h-4zM7 14h4v4H7zM16 13l3 5h-6z"/>'
    };
    return '<span class="stat__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#006cb7" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/>' + symbols[kind] + '</svg></span>';
  }

  function scanRecord(title, entries, metric, compare, icon) {
    var best = compare(...entries.map(entry => entry[metric]));
    return entries.filter(entry => entry[metric] === best).map(function (entry) {
      return '<li class="stats-highlight">' + scanIcon(icon) + '<span class="stats-kicker">' + title + '</span>' +
        '<strong>' + escapeHtml(entry.label) + '</strong>' +
        metricCards([
          ["Pieces", entry.value.toLocaleString(), "count"],
          ["Unique parts", entry.unique.toLocaleString(), "detail"],
          ["Inventory share", entry.percent + "%", "share"]
        ]) + '</li>';
    }).join("");
  }

  function renderOverlap(groups) {
    var host = document.getElementById("statsOverlap");
    // Two circles of radius 125 meet at (210,30) and (210,230).
    var regions = [
      { x: 87, path: "M210 30 A125 125 0 1 0 210 230 A125 125 0 0 1 210 30Z" },
      { x: 210, path: "M210 30 A125 125 0 0 1 210 230 A125 125 0 0 1 210 30Z" },
      { x: 333, path: "M210 30 A125 125 0 1 1 210 230 A125 125 0 0 0 210 30Z" }
    ];
    host.innerHTML =
      '<div class="stats-overlap"><svg class="stats-venn" viewBox="0 0 420 260" aria-hidden="true">' +
      groups.map(function (group, i) {
        var region = regions[i];
        return '<g data-group="' + i + '"><path d="' + region.path + '"/>' +
          '<text x="' + region.x + '" y="136" class="venn-count">' + group.names.length + '</text>' +
          '<text x="' + region.x + '" y="161">' + group.label + '</text></g>';
      }).join("") + '</svg><div class="overlap-cards">' +
      groups.map(function (group, i) {
        var chips = group.names.sort((a, b) => a.localeCompare(b)).map(function (name) {
          return '<span class="stats-chip">' + escapeHtml(name) + '</span>';
        }).join("");
        return '<button type="button" data-group="' + i + '" aria-pressed="false">' +
          '<span class="overlap-heading"><span>' + group.names.length + '</span>' + group.title +
          '</span><span class="stats-chips">' + (chips || "None yet") + '</span></button>';
      }).join("") + '</div></div>';

    var selected = null;
    var items = host.querySelectorAll("[data-group]");
    function highlight(id) {
      items.forEach(function (item) {
        item.classList.toggle("is-muted", id !== null && item.dataset.group !== id);
        item.classList.toggle("is-emphasized", item.dataset.group === id);
      });
    }
    items.forEach(function (item) {
      var id = item.dataset.group;
      item.onpointerenter = event => { if (event.pointerType !== "touch") highlight(id); };
      item.onpointerleave = () => highlight(selected);
      item.onclick = function () {
        selected = selected === id ? null : id;
        host.querySelectorAll("button").forEach(button =>
          button.setAttribute("aria-pressed", button.dataset.group === selected));
        highlight(selected);
      };
    });
  }

  function render(owned, wish, parts, inventory) {
    var totalSets = owned.reduce(function (a, s) { return a + s.quantity; }, 0);
    var setPieces = owned.reduce(function (a, s) { return a + s.pieces * s.quantity; }, 0);
    var looseTotal = parts.reduce(function (a, p) { return a + p.quantity; }, 0);
    var themes = {};
    owned.forEach(function (s) { addCount(themes, s.theme, s.quantity); });
    var uniqueThemes = Object.keys(themes).length;
    var avgPieces = totalSets ? Math.round(setPieces / totalSets) : 0;
    var sized = owned.filter(s => s.pieces > 0).sort((a, b) => a.pieces - b.pieces);
    var largest = sized[sized.length - 1];
    var smallest = sized[0];
    var newest = owned.filter(s => s.year).sort(function (a, b) { return b.year - a.year || a.name.localeCompare(b.name); })[0];
    var oldest = owned.slice().filter(function (s) { return s.year; }).sort(function (a, b) { return a.year - b.year || a.name.localeCompare(b.name); })[0];

    var hero = document.getElementById("statsHero");
    hero.innerHTML = [
      ["heroSets", "Full sets", "sets"],
      ["heroPieces", "Total pieces", "pieces"],
      ["heroThemes", "Unique themes", "themes"],
      ["heroWish", "Wishlist", "wish"],
      ["heroAvg", "Avg pieces / set", "avg"],
      ["heroLargest", "Largest set (pcs)", "largest"],
    ].map(function (item) {
      return statBlock(
        item[2],
        '<span class="stat__value" id="' + item[0] + '">0</span>',
        item[1],
        "stats-hero__item"
      );
    }).join("");

    animateValue(document.getElementById("heroSets"), totalSets, function (n) { return Math.round(n).toLocaleString(); }, 700);
    animateValue(document.getElementById("heroPieces"), setPieces + looseTotal, function (n) { return Math.round(n).toLocaleString(); }, 900);
    animateValue(document.getElementById("heroThemes"), uniqueThemes, function (n) { return Math.round(n).toLocaleString(); }, 650);
    animateValue(document.getElementById("heroWish"), wish.length, function (n) { return Math.round(n).toLocaleString(); }, 600);
    animateValue(document.getElementById("heroAvg"), avgPieces, function (n) { return Math.round(n).toLocaleString(); }, 750);
    animateValue(document.getElementById("heroLargest"), largest ? largest.pieces : 0, function (n) { return Math.round(n).toLocaleString(); }, 850);

    var themeEntries = sortedEntries(themes);
    var palette = Object.fromEntries(themeEntries.map((e, i) => [e.label, THEME_COLORS[i % THEME_COLORS.length]]));
    var themeTotal = themeEntries.reduce(function (a, e) { return a + e.value; }, 0);

    var themePieces = {};
    owned.forEach(function (s) { addCount(themePieces, s.theme, s.pieces * s.quantity); });
    var pieceEntries = sortedEntries(themePieces);
    var pieceTotal = pieceEntries.reduce(function (a, e) { return a + e.value; }, 0);

    var switches = document.querySelectorAll(".stats-switch button");
    function switchTheme(button) {
      switches.forEach(function (item) {
        item.setAttribute("aria-pressed", item === button);
      });
      var bySets = button === switches[0];
      var entries = bySets ? themeEntries : pieceEntries;
      var total = bySets ? themeTotal : pieceTotal;
      var leaders = entries.filter(e => e.value === entries[0].value);
      var unit = bySets ? "sets" : "pieces";
      document.getElementById("statsThemeChart").innerHTML = donutSvg(entries, total, palette, unit, total);
      document.getElementById("statsThemeLegend").innerHTML = legendHtml(entries, total, palette);
      document.getElementById("themeInsight").innerHTML = total ? leaders.map(function (entry) {
        return insightCard(entry, total, palette[entry.label], unit,
          leaders.length > 1 ? "Tied for first" : "Top theme", "Collection share");
      }).join("") : "No data yet";
    }
    switches.forEach(button => { button.onclick = () => switchTheme(button); });
    switchTheme(document.querySelector('.stats-switch [aria-pressed="true"]'));

    var years = {};
    owned.forEach(function (s) { if (s.year) addCount(years, String(s.year), s.quantity); });
    var yearKeys = Object.keys(years).map(Number).sort(function (a, b) { return a - b; });
    var yearEntries = [];
    if (yearKeys.length) {
      for (var year = yearKeys[0]; year <= yearKeys[yearKeys.length - 1]; year++) {
        yearEntries.push({ label: String(year), value: years[String(year)] || 0 });
      }
    }
    var maxYear = Math.max.apply(null, yearEntries.map(function (e) { return e.value; }).concat([1]));
    var peaks = yearEntries.filter(e => e.value === maxYear).map(e => e.label);
    document.getElementById("yearInsight").innerHTML = peaks.length
      ? statBlock("year",
          '<span class="stats-kicker">Most represented release year' + (peaks.length > 1 ? "s" : "") + '</span>' +
          '<span class="stat__value">' + peaks.join(", ") + '</span>' +
          metricCards([
            [peaks.length > 1 ? "Sets per year" : "Sets", maxYear.toLocaleString(), "count"],
            [peaks.length > 1 ? "Share per year" : "Collection share", Math.round(maxYear / totalSets * 100) + "%", "share"]
          ]), null, "stats-growth__item")
      : "No release years recorded";
    document.getElementById("statsYears").innerHTML =
      '<div class="stats-years" role="img" aria-label="Sets by release year">' +
      yearEntries.map(function (e) {
        var h = e.value ? Math.max(10, Math.round((e.value / maxYear) * 180)) : 4;
        return '<div class="stats-year' + (e.value === maxYear ? ' stats-year--peak' : '') + '" data-label="' + escapeHtml(e.label) +
          '" data-detail="' + e.value + " set" + (e.value === 1 ? "" : "s") + '">' +
          '<span class="stats-year__count">' + e.value + "</span>" +
          '<span class="stats-year__bar" style="height:' + h + 'px"></span>' +
          '<span class="stats-year__label">' + escapeHtml(e.label) + "</span></div>";
      }).join("") +
      "</div>";

    var bands = { Mini: 0, Small: 0, Medium: 0, Large: 0, Huge: 0 };
    sized.forEach(function (s) { addCount(bands, sizeBand(s.pieces), s.quantity); });
    var ranges = { Mini: "<100", Small: "100–399", Medium: "400–999", Large: "1,000–1,999", Huge: "2,000+" };
    var topCount = Math.max(...Object.values(bands));
    var bandEntries = Object.keys(bands).map(function (k) {
      return {
        label: k + " · " + ranges[k],
        value: bands[k],
        color: topCount > 0 && bands[k] === topCount ? "#ffd500" : null
      };
    });
    var bandTotal = bandEntries.reduce(function (a, e) { return a + e.value; }, 0);
    document.getElementById("sizeNote").textContent = "Grouped by pieces per set · " + bandTotal + " of " + totalSets + " sets have a known piece count";
    var topSizes = Object.keys(bands).filter(size => bands[size] === topCount);
    var sizeCard = topCount ? statBlock("sets",
      '<span class="stats-kicker">' + (topSizes.length > 1 ? "Tied for most common" : "Most common size") + '</span>' +
      '<span class="stat__value">' + topSizes.join(" & ") + '</span>' +
      metricCards([
        [topSizes.length > 1 ? "Sets per size" : "Sets", topCount.toLocaleString(), "count"],
        ["Pieces", topSizes.map(size => ranges[size]).join(", "), "detail"]
      ]), null,
      "stats-growth__item") : "";
    document.getElementById("statsSizes").innerHTML = sizeCard + barsHtml(bandEntries);

    var dupes = owned.filter(function (s) { return s.quantity > 1; });
    document.getElementById("statsDupes").innerHTML = dupes.length
      ? dupes.map(s => highlightCard("Multiple copies", s, s.quantity + " copies")).join("")
      : '<p class="stats-empty-note">Every owned set is a single copy.</p>';

    document.getElementById("statsHighlights").innerHTML =
      highlightCard("Largest set", largest, largest ? largest.pieces.toLocaleString() + " pcs" : "") +
      highlightCard("Smallest set", smallest, smallest ? smallest.pieces.toLocaleString() + " pcs" : "") +
      highlightCard("Newest set", newest, newest ? String(newest.year) : "") +
      highlightCard("Oldest set", oldest, oldest ? String(oldest.year) : "");
    document.getElementById("highlights").onclick = function (event) {
      var card = event.target.closest("[data-set]");
      if (card) window.LegoSetModal.open(owned.find(s => s.setNum === card.dataset.set));
    };

    var ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    var rated = 0;
    owned.forEach(function (s) {
      if (s.rating == null || s.rating === "") return;
      rated += 1;
      addCount(ratingCounts, s.rating, 1);
    });
    var favs = owned.filter(function (s) { return s.favorite; });
    document.getElementById("statsFavorites").innerHTML = favs.length
      ? favs.map(s => highlightCard("Favorite", s, "Not rated", true)).join("")
      : '<p class="stats-empty-note">No favorites yet.</p>';
    document.getElementById("statsRatings").innerHTML =
      '<p class="stats-lead">' + rated + ' of ' + owned.length + ' unique sets rated</p>' +
      '<ul class="stats-rating-grid">' +
      Object.keys(ratingCounts).map(Number).sort((a, b) => b - a).map(function (rating) {
        var count = ratingCounts[rating];
        return '<li>' + ratingStars(rating) + '<strong>' + count + '</strong>' +
          '<span>' + (count === 1 ? "set" : "sets") + '</span></li>';
      }).join("") + '</ul>';

    var notes = owned.filter(function (s) { return s.favoritePart; });
    document.getElementById("statsNotes").innerHTML = notes.length
      ? notes.map(function (s) {
          return '<blockquote class="stats-note"><p>' + escapeHtml(s.favoritePart) +
            "</p><footer>" + escapeHtml(s.name) + "</footer></blockquote>";
        }).join("")
      : '<p class="stats-empty-note">Favorite-part notes will show here when the sheet has them.</p>';

    var wishThemes = {};
    wish.forEach(function (s) { addCount(wishThemes, s.theme, 1); });
    var wishThemeEntries = sortedEntries(wishThemes);
    var comparison = wishThemeEntries.map(function (entry) {
      var count = owned.reduce((sum, s) => sum + (themeKey(s.theme) === themeKey(entry.label) ? s.quantity : 0), 0);
      return [
        { label: "Wishlist", value: entry.value, color: "#00838f" },
        { label: "Owned", value: count, color: "#006cb7" }
      ];
    });
    var scale = Math.max(1, ...comparison.flat().map(e => e.value));
    document.getElementById("statsWishThemes").innerHTML =
      comparison.map((pair, i) => '<div class="stats-match"><strong>' + escapeHtml(wishThemeEntries[i].label) +
        '</strong>' + barsHtml(pair, scale) + '</div>').join("") || "No wishlist sets yet.";

    var ownedKeys = {};
    owned.forEach(function (s) { ownedKeys[themeKey(s.theme)] = s.theme; });
    var wishKeys = {};
    wish.forEach(function (s) { wishKeys[themeKey(s.theme)] = s.theme; });
    var shared = Object.keys(wishKeys).filter(function (k) { return ownedKeys[k]; });
    var chasing = Object.keys(wishKeys).filter(function (k) { return !ownedKeys[k]; });
    var onlyOwned = Object.keys(ownedKeys).filter(function (k) { return !wishKeys[k]; });
    renderOverlap([
      { label: "Owned only", title: "Owned only", names: onlyOwned.map(k => ownedKeys[k]) },
      { label: "Both", title: "Owned &amp; on the wishlist", names: shared.map(k => ownedKeys[k]) },
      { label: "Wishlist only", title: "Wishlist only", names: chasing.map(k => wishKeys[k]) }
    ]);

    var wishPieces = wish.reduce(function (a, s) { return a + s.pieces; }, 0);
    var growth = setPieces ? Math.round((wishPieces / setPieces) * 100) : 0;
    document.getElementById("statsWishPieces").innerHTML =
      '<div class="stats-growth">' +
      statBlock("wish", '<span class="stat__value">' + wishPieces.toLocaleString() + "</span>", "Wishlist pieces", "stats-growth__item") +
      statBlock("growth", '<span class="stat__value">' + growth + "%</span>", "Growth vs owned set pieces", "stats-growth__item") +
      statBlock("sets", '<span class="stat__value">' + (setPieces + wishPieces).toLocaleString() + "</span>", "Combined set pieces", "stats-growth__item") +
      "</div>";

    var built = buildSetParts(owned, inventory || { sets: {}, parts: {} });
    var setParts = built.rows;
    var coverage = built.coverage;
    var viewParts = partsView === "sets" ? setParts : partsView === "loose" ? parts : setParts.concat(parts);
    var viewTotal = viewParts.reduce(function (a, p) { return a + p.quantity; }, 0);
    var note = document.getElementById("partsViewNote");
    if (note) {
      note.textContent = partsView === "sets"
        ? "Pieces that belong to the sets you own, including extra copies."
        : partsView === "loose"
          ? "Pieces from your loose-part scans."
          : "Every piece from your sets and loose scans.";
    }
    document.querySelectorAll("[data-parts-view]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-parts-view") === partsView);
    });

    var coveragePct = coverage.owned ? Math.round((coverage.imported / coverage.owned) * 100) : 0;
    document.getElementById("statsInventoryCoverage").innerHTML =
      '<div class="stats-growth">' +
      statBlock("sets", '<span class="stat__value">' + coverage.imported + " / " + coverage.owned + "</span>", "Sets with inventories", "stats-growth__item") +
      statBlock("pieces", '<span class="stat__value">' + coverage.pieces.toLocaleString() + "</span>", "Inventoried set pieces", "stats-growth__item") +
      statBlock("loose", '<span class="stat__value">' + coverage.spares.toLocaleString() + "</span>", "Spare pieces in sets", "stats-growth__item") +
      "</div>" +
      (coverage.missing.length
        ? '<p class="stats-lead">Waiting on inventories for ' + coverage.missing.map(escapeHtml).join(", ") + ".</p>"
        : '<p class="stats-lead">Inventory coverage is ' + coveragePct + "% of owned sets. Spare pieces are counted separately from the charts.</p>");

    var insights = [];
    if (partsView !== "loose" && setParts.length) {
      var setsByPart = {};
      var qtyByPart = {};
      var namesByPart = {};
      setParts.forEach(function (part) {
        if (!setsByPart[part.part]) setsByPart[part.part] = {};
        setsByPart[part.part][part.setNum] = true;
        qtyByPart[part.part] = (qtyByPart[part.part] || 0) + part.quantity;
        namesByPart[part.part] = part.name;
      });
      var versatile = Object.keys(setsByPart).sort(function (a, b) {
        return Object.keys(setsByPart[b]).length - Object.keys(setsByPart[a]).length || namesByPart[a].localeCompare(namesByPart[b]);
      })[0];
      var exclusive = Object.keys(setsByPart).filter(function (id) { return Object.keys(setsByPart[id]).length === 1; }).length;
      var singles = Object.keys(qtyByPart).filter(function (id) { return qtyByPart[id] === 1; }).length;
      insights.push(["Most versatile part", namesByPart[versatile], Object.keys(setsByPart[versatile]).length + " sets"]);
      insights.push(["Exclusive parts", exclusive.toLocaleString(), "Found in only one owned set"]);
      insights.push(["Single pieces", singles.toLocaleString(), "Parts you own exactly one of"]);
    } else {
      var looseQty = {};
      parts.forEach(function (part) {
        var key = part.part || part.name;
        looseQty[key] = (looseQty[key] || 0) + part.quantity;
      });
      insights.push(["Loose scans", parts.length.toLocaleString(), "Recorded part rows"]);
      insights.push(["Unique loose parts", Object.keys(looseQty).length.toLocaleString(), "Different part numbers"]);
      insights.push(["Single loose pieces", Object.keys(looseQty).filter(function (id) { return looseQty[id] === 1; }).length.toLocaleString(), "Parts scanned exactly once"]);
    }
    document.getElementById("statsPartInsights").innerHTML =
      '<div class="stats-insight-grid">' + insights.map(function (item) {
        return '<div class="stats-growth__item stat"><div class="stat__content"><span class="stats-kicker">' +
          escapeHtml(item[0]) + '</span><span class="stat__value">' + escapeHtml(item[1]) +
          '</span><span class="stats-highlight__name">' + escapeHtml(item[2]) + "</span></div></div>";
      }).join("") + "</div>";

    var colors = {};
    viewParts.forEach(function (p) { addCount(colors, p.color, p.quantity); });
    var colorEntries = sortedEntries(colors);
    var colorCards = viewTotal ? colorEntries.slice(0, 3).map(function (entry, i) {
      var color = PART_COLORS[entry.label] || THEME_COLORS[i];
      return insightCard(entry, viewTotal, color, "pieces", "#" + (i + 1));
    }).join("") : "";
    document.getElementById("statsColors").innerHTML = viewTotal
      ? donutChart(colorEntries, viewTotal, PART_COLORS, "pieces", viewTotal, colorCards)
      : '<p class="stats-empty-note">No pieces in this view yet.</p>';

    var partNames = Object.create(null);
    var partIds = new Map();
    viewParts.forEach(function (p) {
      var label = p.name || p.part;
      addCount(partNames, label, p.quantity);
      if (!partIds.has(label)) {
        if (p.source === "set" && p.image) partIds.set(label, p.image);
        else if (p.part) partIds.set(label, p.part);
      }
    });
    var rankedParts = sortedEntries(partNames);
    var topParts = rankedParts.slice(0, 10);
    topParts.forEach(entry => { entry.partId = partIds.get(entry.label); });
    document.getElementById("statsTopParts").innerHTML = topParts.length
      ? '<ol class="stats-part-podium">' + topParts.slice(0, 3).map(function (entry, i) {
          return '<li><span class="stats-rank">#' + (i + 1) + '</span>' + partThumbnail(entry.partId) +
            '<strong>' + escapeHtml(entry.label) + '</strong>' +
            metricCards([["Pieces", entry.value.toLocaleString(), "count"]]) + '</li>';
        }).join("") + '</ol>' + barsHtml(topParts.slice(3), topParts[0].value)
      : '<p class="stats-empty-note">No parts in this view yet.</p>';

    var families = {};
    viewParts.forEach(function (p) { addCount(families, partFamily(p.name), p.quantity); });
    var familyEntries = sortedEntries(families);
    var representative = rankedParts.find(part =>
      partIds.has(part.label) && partFamily(part.label) === (familyEntries[0] && familyEntries[0].label)
    );
    var familyCard = viewTotal && familyEntries[0]
      ? insightCard(familyEntries[0], viewTotal, THEME_COLORS[0], "pieces", "Top part family",
          "Inventory share", representative && partIds.get(representative.label))
      : "";
    document.getElementById("statsFamilies").innerHTML = viewTotal
      ? donutChart(familyEntries, viewTotal, null, "pieces", viewTotal, familyCard)
      : '<p class="stats-empty-note">No parts in this view yet.</p>';


    var scans = new Map();
    var uniqueParts = {};
    var uniquePairs = {};
    parts.forEach(function (p) {
      if (p.part) uniqueParts[p.part] = true;
      uniquePairs[p.part + "|" + p.color] = true;
      var number = p.scan.trim();
      if (!number) return;
      if (!scans.has(number)) {
        scans.set(number, { label: "Scan " + number, value: 0, partIds: new Set() });
      }
      var scan = scans.get(number);
      scan.value += p.quantity;
      if (p.part) scan.partIds.add(p.part);
    });
    var scanEntries = Array.from(scans.values()).sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
    scanEntries.forEach(function (entry) {
      entry.unique = entry.partIds.size;
      entry.percent = (looseTotal ? entry.value / looseTotal * 100 : 0).toFixed(1);
    });
    document.getElementById("statsScans").innerHTML =
      '<div class="stats-growth stats-lead">' +
      statBlock("themes", '<span class="stat__value">' + Object.keys(uniqueParts).length.toLocaleString() + "</span>", "Unique parts", "stats-growth__item") +
      statBlock("pairs", '<span class="stat__value">' + Object.keys(uniquePairs).length.toLocaleString() + "</span>", "Part/color pairs", "stats-growth__item") +
      statBlock("loose", '<span class="stat__value">' + looseTotal.toLocaleString() + "</span>", "Total pieces", "stats-growth__item") +
      "</div>" +
      (scanEntries.length ? '<ul class="stats-scan-records">' +
      scanRecord("Largest scan", scanEntries, "value", Math.max, "largest") +
      scanRecord("Smallest scan", scanEntries, "value", Math.min, "smallest") +
      scanRecord("Most unique parts", scanEntries, "unique", Math.max, "unique") +
      '</ul><details class="stats-all-scans" open><summary>All scans (' + scanEntries.length + ')</summary>' +
      scanTimeline(scanEntries) + '</details>' : '<p class="stats-empty-note">No scans recorded yet.</p>');

    var allPieces = setPieces + looseTotal;
    var looseShare = allPieces ? Math.round((looseTotal / allPieces) * 100) : 0;
    var setShare = allPieces ? 100 - looseShare : 0;
    var shareEntries = [
      { label: "Set pieces", value: setPieces },
      { label: "Loose pieces", value: looseTotal },
    ];
    document.getElementById("statsLooseShare").innerHTML =
      stackedHtml(shareEntries, allPieces, { "Set pieces": "#006cb7", "Loose pieces": "#ffd500" }) +
      '<div class="stats-growth stats-growth--pair">' +
      statBlock("sets", '<span class="stat__value">' + setShare + "%</span>", setPieces.toLocaleString() + " set pieces", "stats-growth__item") +
      statBlock("loose", '<span class="stat__value">' + looseShare + "%</span>", looseTotal.toLocaleString() + " loose pieces", "stats-growth__item") +
      "</div>";

    document.getElementById("statsStatus").hidden = true;
    document.getElementById("statsPage").hidden = false;
  }

  var partsView = "all";
  var lastStats = null;

  function boot() {
    var catalogP = loadCatalog();
    var partsP = loadParts();
    var inventoryP = loadInventories();
    return Promise.all([catalogP, partsP, inventoryP]).then(function (pair) {
      var catalog = pair[0];
      var parts = pair[1];
      var owned = enrichSets(Object.keys(window.MY_SETS || {}), catalog, window.MY_SETS || {});
      var wish = enrichSets(Object.keys(window.WISHLIST_SETS || {}), catalog, window.WISHLIST_SETS || {});
      lastStats = { owned: owned, wish: wish, parts: parts, inventory: pair[2] };
      render(owned, wish, parts, pair[2]);
    }).catch(function (err) {
      console.error("Failed to load stats:", err);
      var status = document.getElementById("statsStatus");
      if (status) status.textContent = "Could not load collection statistics.";
    });
  }

  document.querySelectorAll("[data-parts-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      partsView = button.getAttribute("data-parts-view") || "all";
      if (lastStats) render(lastStats.owned, lastStats.wish, lastStats.parts, lastStats.inventory);
    });
  });

  bindDonutTooltips();

  const tabs = Array.from(document.querySelectorAll(".stats-tabs button"));
  const page = document.getElementById("statsPage");
  function selectTab(tab) {
    const scrolled = page.getBoundingClientRect().top < 0;
    tabs.forEach(item => {
      item.tabIndex = item === tab ? 0 : -1;
      item.setAttribute("aria-selected", item === tab);
      document.getElementById(item.getAttribute("aria-controls")).hidden = item !== tab;
    });
    if (scrolled) page.scrollIntoView({ block: "start" });
  }
  function readTab() {
    selectTab(tabs.find(tab => location.hash === "#stats-" + tab.getAttribute("aria-controls")) || tabs[0]);
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      const hash = "#stats-" + tab.getAttribute("aria-controls");
      if (location.hash !== hash) history.pushState(null, "", hash);
      selectTab(tab);
    };
    tab.onkeydown = event => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next == null) return;
      event.preventDefault();
      const target = tabs[(next + tabs.length) % tabs.length];
      target.focus({ preventScroll: true });
      target.click();
    };
  });
  window.addEventListener("hashchange", readTab);
  readTab();

  var ready = window.LEGO_DATA_READY || Promise.resolve();
  ready.then(boot);
  window.addEventListener("lego-data-updated", boot);
})();
