// Shared profile + stats banner (about, faq, gallery — mirrors library/canvas)
(function () {
  var banner = document.querySelector(".hero--collapsible");
  if (!banner) return;

  var lastHeroStats = null;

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

  function setProfileAge() {
    var el = document.getElementById("profileAge");
    if (!el) return;
    var birth = new Date(1992, 3, 11);
    var today = new Date();
    var age = today.getFullYear() - birth.getFullYear();
    if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age--;
    el.textContent = age;
  }

  function rPlaceholder(baseNum) {
    return [baseNum];
  }

  function loadData() {
    var MY_SETS = window.MY_SETS || {};
    var WISHLIST_SETS = window.WISHLIST_SETS || {};
    var MY_SET_QUANTITIES = window.MY_SET_QUANTITIES || {};
    var MY_SET_PIECES_OVERRIDE = window.MY_SET_PIECES_OVERRIDE || {};

    return fetch("sets.csv")
      .then(function (r) { return r.text(); })
      .then(function (csvText) {
        var rows = parseCSV(csvText);
        var header = rows[0];
        var setNumIdx = header.indexOf("set_num");
        var numPartsIdx = header.indexOf("num_parts");

        var seen = {};
        var sets = [];
        rows.slice(1).forEach(function (r) {
          var baseNum = (r[setNumIdx] || "").split("-")[0];
          if (!baseNum || !MY_SETS[baseNum] || seen[baseNum]) return;
          seen[baseNum] = true;
          sets.push({
            pieces: MY_SET_PIECES_OVERRIDE[baseNum] != null
              ? MY_SET_PIECES_OVERRIDE[baseNum]
              : (parseInt(r[numPartsIdx], 10) || 0),
            quantity: MY_SET_QUANTITIES[baseNum] || 1,
          });
        });
        Object.keys(MY_SETS).forEach(function (num) {
          var baseNum = String(num).split("-")[0];
          if (!baseNum || seen[baseNum]) return;
          seen[baseNum] = true;
          sets.push({
            pieces: MY_SET_PIECES_OVERRIDE[baseNum] != null ? MY_SET_PIECES_OVERRIDE[baseNum] : 0,
            quantity: MY_SET_QUANTITIES[baseNum] || 1,
          });
        });

        var wishSeen = {};
        var wishlistSets = [];
        rows.slice(1).forEach(function (r) {
          var baseNum = (r[setNumIdx] || "").split("-")[0];
          if (!baseNum || !WISHLIST_SETS[baseNum] || wishSeen[baseNum]) return;
          wishSeen[baseNum] = true;
          wishlistSets.push(r);
        });
        Object.keys(WISHLIST_SETS).forEach(function (num) {
          var baseNum = String(num).split("-")[0];
          if (!baseNum || wishSeen[baseNum]) return;
          wishSeen[baseNum] = true;
          wishlistSets.push(rPlaceholder(baseNum));
        });

        return { sets: sets, wishlistSets: wishlistSets };
      });
  }

  function loadParts() {
    var url = (typeof window !== "undefined" && window.LEGO_LOOSE_PARTS_URL) || "loose_parts.csv";
    return fetch(url)
      .then(function (r) { return r.text(); })
      .then(function (text) {
        var rows = parseCSV(text);
        var qtyIdx = rows[0].indexOf("Quantity");
        return rows.slice(1).reduce(function (sum, r) {
          return sum + (parseInt(r[qtyIdx], 10) || 1);
        }, 0);
      })
      .catch(function () { return 0; });
  }

  function isHeroCollapsed() {
    return banner.getAttribute("data-collapsed") === "true";
  }

  function applyCompactStats(totalSets, totalPieces, wishlistCount) {
    var setsEl = document.getElementById("statSetsCompact");
    var piecesEl = document.getElementById("statPiecesCompact");
    var wishEl = document.getElementById("statWishlistCompact");
    if (setsEl) setsEl.textContent = String(totalSets);
    if (piecesEl) piecesEl.textContent = Number(totalPieces).toLocaleString();
    if (wishEl) wishEl.textContent = String(wishlistCount);
  }

  function animateValue(el, end, format, duration, delay) {
    if (!el) return;
    var start = 0;
    var startTime = null;
    function easeOutExpo(t) {
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    }
    function tick(now) {
      if (startTime == null) startTime = now;
      var elapsed = now - startTime - (delay || 0);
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

  function tickerExpandedStats(totalSets, totalPieces, wishlistCount) {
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
    animateValue(statWishlist, wishlistCount, function (n) { return n.toString(); }, 600, 400);
  }

  function applyStats(totalSets, totalPieces, wishlistCount) {
    lastHeroStats = {
      totalSets: totalSets,
      totalPieces: totalPieces,
      wishlistCount: wishlistCount,
    };
    applyCompactStats(totalSets, totalPieces, wishlistCount);
    var statSets = document.getElementById("statSets");
    var statPieces = document.getElementById("statPieces");
    var statWishlist = document.getElementById("statWishlist");
    if (isHeroCollapsed()) {
      if (statSets) statSets.textContent = String(totalSets);
      if (statPieces) statPieces.textContent = Number(totalPieces).toLocaleString();
      if (statWishlist) statWishlist.textContent = String(wishlistCount);
    } else {
      tickerExpandedStats(totalSets, totalPieces, wishlistCount);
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

  setProfileAge();

  var dataReady = (typeof window !== "undefined" && window.LEGO_DATA_READY) || Promise.resolve();
  Promise.all([dataReady, loadData(), loadParts()]).then(function (results) {
    var sets = results[1].sets;
    var wishlistSets = results[1].wishlistSets;
    var partsTotal = results[2];
    var totalSets = sets.reduce(function (a, b) { return a + b.quantity; }, 0);
    var piecesFromSets = sets.reduce(function (a, b) { return a + b.pieces * b.quantity; }, 0);
    applyStats(totalSets, piecesFromSets + partsTotal, wishlistSets.length);
  }).catch(function (err) {
    console.error("Failed to load profile stats:", err);
  });
})();
