(function () {
  var NUM_SET_SLIDES = 3;
  var NUM_LOGICAL = 5; // welcome, stats, 3 sets
  var slider = document.getElementById("splash-spotlight");
  if (!slider) return;

  var track = slider.querySelector(".splash-spotlight-slider__track");
  var prevBtn = slider.querySelector(".splash-spotlight-slider__prev");
  var nextBtn = slider.querySelector(".splash-spotlight-slider__next");
  var dots = slider ? [].slice.call(slider.querySelectorAll(".splash-spotlight-slider__dot")) : [];
  var autoplayBtn = slider.querySelector(".splash-spotlight-slider__autoplay");
  var slides = slider ? [].slice.call(slider.querySelectorAll(".splash-slide")) : [];
  var sets = [];
  var index = 0;
  var domIndex = 1;
  var AUTO_ADVANCE_MS = 5000;
  var SLIDE_PCT = 100 / (NUM_LOGICAL + 2);
  var autoAdvanceTimer = null;
  var manualControl = false;
  var pendingJumpFromClone = null;
  var splashStats = { sets: 0, pieces: 0, wishlist: 0 };
  var statsReady = false;
  var lastLogicalIndex = -1;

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
    return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pickRandom(arr, n) {
    var copy = arr.slice();
    var out = [];
    for (var i = 0; i < n && copy.length; i++) {
      var j = Math.floor(Math.random() * copy.length);
      out.push(copy.splice(j, 1)[0]);
    }
    return out;
  }

  function getLogicalIndex(d) {
    if (d === 0) return NUM_LOGICAL - 1;
    if (d === NUM_LOGICAL + 1) return 0;
    return d - 1;
  }

  function setPosition(d, noTransition) {
    if (!track) return;
    if (noTransition) track.classList.add("splash-spotlight-slider__track--no-transition");
    track.style.transform = "translateX(-" + d * SLIDE_PCT + "%)";
    if (noTransition) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          track.classList.remove("splash-spotlight-slider__track--no-transition");
        });
      });
    }
  }

  function clearDotProgress() {
    dots.forEach(function (dot) {
      dot.classList.remove("splash-spotlight-slider__dot--progressing");
    });
  }

  function restartDotProgress() {
    clearDotProgress();
    if (manualControl) return;
    var active = dots[index];
    if (!active) return;
    void active.offsetWidth;
    active.classList.add("splash-spotlight-slider__dot--progressing");
  }

  function maybePlayStatsTicker() {
    var becameStats = index === 1 && lastLogicalIndex !== 1;
    lastLogicalIndex = index;
    if (!becameStats || !statsReady) return;
    playStatsTicker(true);
  }

  function updateDotsAndActive() {
    index = getLogicalIndex(domIndex);
    dots.forEach(function (dot, d) {
      var selected = d === index;
      dot.setAttribute("aria-selected", selected);
      dot.classList.toggle("splash-spotlight-slider__dot--active", selected);
      if (!selected) dot.classList.remove("splash-spotlight-slider__dot--progressing");
    });
    slides.forEach(function (slide, s) {
      slide.classList.toggle("splash-slide--active", s === domIndex);
    });
    maybePlayStatsTicker();
    if (!manualControl) restartDotProgress();
  }

  function showSlideByDom(d, noTransition) {
    domIndex = d;
    setPosition(domIndex, noTransition);
    updateDotsAndActive();
  }

  function showSlide(logicalI) {
    showSlideByDom(logicalI + 1, false);
  }

  function onTransitionEnd(e) {
    if (e.target !== track || e.propertyName !== "transform") return;
    if (pendingJumpFromClone === "next") {
      pendingJumpFromClone = null;
      domIndex = 1;
      setPosition(1, true);
      updateDotsAndActive();
    } else if (pendingJumpFromClone === "prev") {
      pendingJumpFromClone = null;
      domIndex = NUM_LOGICAL;
      setPosition(NUM_LOGICAL, true);
      updateDotsAndActive();
    }
  }

  function go(delta) {
    var lastReal = NUM_LOGICAL;
    var firstClone = NUM_LOGICAL + 1;
    if (delta === 1) {
      if (domIndex === lastReal) {
        showSlideByDom(firstClone, false);
        pendingJumpFromClone = "next";
      } else if (domIndex === firstClone) {
        showSlideByDom(1, true);
        requestAnimationFrame(function () {
          showSlideByDom(2, false);
        });
      } else {
        showSlideByDom(domIndex + 1, false);
      }
    } else {
      if (domIndex === 1) {
        showSlideByDom(0, false);
        pendingJumpFromClone = "prev";
      } else if (domIndex === 0) {
        showSlideByDom(lastReal, true);
        requestAnimationFrame(function () {
          showSlideByDom(lastReal - 1, false);
        });
      } else {
        showSlideByDom(domIndex - 1, false);
      }
    }
  }

  function stopAutoAdvance() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    manualControl = true;
    clearDotProgress();
    syncAutoplayButton();
  }

  function resumeAutoAdvance() {
    manualControl = false;
    syncAutoplayButton();
    startAutoAdvance();
  }

  function syncAutoplayButton() {
    if (!autoplayBtn) return;
    var playing = !manualControl;
    autoplayBtn.setAttribute("data-playing", playing ? "true" : "false");
    autoplayBtn.setAttribute("aria-pressed", playing ? "false" : "true");
    autoplayBtn.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
  }

  function scheduleNextAdvance() {
    if (manualControl) return;
    if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = setTimeout(function () {
      autoAdvanceTimer = null;
      if (manualControl) return;
      go(1);
      scheduleNextAdvance();
    }, AUTO_ADVANCE_MS);
  }

  function startAutoAdvance() {
    if (manualControl) return;
    if (slider) {
      slider.style.setProperty("--splash-auto-ms", AUTO_ADVANCE_MS + "ms");
    }
    restartDotProgress();
    scheduleNextAdvance();
    syncAutoplayButton();
  }

  function animateValue(el, end, format, duration, delay) {
    if (!el) return;
    var start = 0;
    var startTime = performance.now() + (delay || 0);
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
      var current = Math.floor(start + (end - start) * easeOutExpo(progress));
      el.textContent = format(current);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function playStatsTicker(animate) {
    var setsEl = slider.querySelector('[data-splash-stat="sets"]');
    var piecesEl = slider.querySelector('[data-splash-stat="pieces"]');
    var wishEl = slider.querySelector('[data-splash-stat="wishlist"]');
    if (!setsEl || !piecesEl || !wishEl) return;
    if (!animate) {
      setsEl.textContent = String(splashStats.sets);
      piecesEl.textContent = Number(splashStats.pieces).toLocaleString();
      wishEl.textContent = String(splashStats.wishlist);
      return;
    }
    setsEl.textContent = "0";
    piecesEl.textContent = "0";
    wishEl.textContent = "0";
    animateValue(setsEl, splashStats.sets, function (n) { return String(n); }, 800, 80);
    animateValue(piecesEl, splashStats.pieces, function (n) { return n.toLocaleString(); }, 1000, 180);
    animateValue(wishEl, splashStats.wishlist, function (n) { return String(n); }, 700, 320);
  }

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

  function loadSplashStats() {
    var ready = (typeof window !== "undefined" && window.LEGO_DATA_READY) || Promise.resolve();
    return ready.then(function () {
      var mySets = typeof MY_SETS !== "undefined" ? MY_SETS : {};
      var qtyMap = typeof MY_SET_QUANTITIES !== "undefined" ? MY_SET_QUANTITIES : {};
      var piecesOv = typeof MY_SET_PIECES_OVERRIDE !== "undefined" ? MY_SET_PIECES_OVERRIDE : {};
      var wishlist = typeof WISHLIST_SETS !== "undefined" ? WISHLIST_SETS : {};
      return fetch("sets.csv")
        .then(function (r) { return r.text(); })
        .then(function (csvText) {
          var rows = parseCSV(csvText);
          var header = rows[0] || [];
          var setNumIdx = header.indexOf("set_num");
          var numPartsIdx = header.indexOf("num_parts");
          var totalSets = 0;
          var piecesFromSets = 0;
          var seen = {};
          for (var i = 1; i < rows.length; i++) {
            var row = rows[i];
            var baseNum = String(row[setNumIdx] || "").split("-")[0];
            if (!mySets[baseNum] || seen[baseNum]) continue;
            seen[baseNum] = true;
            var qty = qtyMap[baseNum] || 1;
            var pieces =
              piecesOv[baseNum] != null
                ? piecesOv[baseNum]
                : parseInt(row[numPartsIdx], 10) || 0;
            totalSets += qty;
            piecesFromSets += pieces * qty;
          }
          Object.keys(mySets).forEach(function (num) {
            var missing = String(num).split("-")[0];
            if (!missing || seen[missing]) return;
            seen[missing] = true;
            var missingQty = qtyMap[missing] || 1;
            var missingPieces = piecesOv[missing] != null ? piecesOv[missing] : 0;
            totalSets += missingQty;
            piecesFromSets += missingPieces * missingQty;
          });
          splashStats.sets = totalSets;
          splashStats.pieces = piecesFromSets;
          splashStats.wishlist = Object.keys(wishlist).length;
          statsReady = true;
          if (index === 1) playStatsTicker(true);
        })
        .catch(function () {
          splashStats.sets = Object.keys(mySets).length;
          splashStats.wishlist = Object.keys(wishlist).length;
          statsReady = true;
          if (index === 1) playStatsTicker(true);
        });
    });
  }

  function buildSetSlideContent(s) {
    var baseNum = (s.setNum || "").split("-")[0];
    var piecesStr = (s.pieces || 0).toLocaleString() + " pcs";
    var slideSrc = s.image || s.slideImage;
    var imgHtml = slideSrc
      ? '<img src="' +
        escapeHtml(slideSrc) +
        "\" alt=\"\" loading=\"lazy\" onerror=\"this.style.display='none'; this.nextElementSibling.style.display='flex';\" /><span class=\"splash-set-slide__placeholder\" aria-hidden=\"true\"></span>"
      : '<span class="splash-set-slide__placeholder" aria-hidden="true"></span>';
    var iconSeries =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';
    var iconYear =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    var iconPieces =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="10" rx="1"/><circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="6" r="1.5" fill="currentColor" stroke="none"/></svg>';
    function slideStat(iconSvg, label, value) {
      return (
        '<div class="card__stat" role="listitem">' +
        '<span class="card__stat-icon" aria-hidden="true">' +
        iconSvg +
        "</span>" +
        '<span class="card__stat-label">' +
        escapeHtml(label) +
        "</span>" +
        '<span class="card__stat-value">' +
        escapeHtml(value) +
        "</span>" +
        "</div>"
      );
    }
    return (
      '<button type="button" class="splash-set-slide" data-spotlight-num="' +
      escapeHtml(baseNum) +
      '">' +
      '<div class="splash-set-slide__info card__body">' +
      '<span class="splash-set-slide__label">From my collection</span>' +
      '<div class="card__title"><span class="card__set-num">#' +
      escapeHtml(baseNum) +
      "</span> " +
      escapeHtml(s.name) +
      "</div>" +
      '<div class="card__stats" role="list">' +
      slideStat(iconSeries, "Series", s.theme || "—") +
      slideStat(iconYear, "Year", s.year ? String(s.year) : "—") +
      slideStat(iconPieces, "Pieces", piecesStr) +
      "</div>" +
      '<span class="splash-set-slide__link">View set details <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg></span>' +
      "</div>" +
      '<div class="splash-set-slide__image">' +
      imgHtml +
      "</div>" +
      "</button>"
    );
  }

  function findCandidate(num) {
    var base = String(num || "").split("-")[0];
    for (var i = 0; i < SPOTLIGHT_CANDIDATES.length; i++) {
      if (String(SPOTLIGHT_CANDIDATES[i].setNum).split("-")[0] === base) return SPOTLIGHT_CANDIDATES[i];
    }
    return null;
  }

  function fillSetSlides() {
    sets = pickRandom(SPOTLIGHT_CANDIDATES, NUM_SET_SLIDES);
    for (var i = 0; i < NUM_SET_SLIDES && i < sets.length; i++) {
      var el = document.getElementById("splash-set-slide-" + (i + 1));
      if (el) el.innerHTML = buildSetSlideContent(sets[i]);
    }
  }

  function bindSetSlideClicks(root) {
    (root || document).addEventListener("click", function (e) {
      var btn = e.target && e.target.closest && e.target.closest(".splash-set-slide[data-spotlight-num]");
      if (!btn || !(root || document).contains(btn)) return;
      e.preventDefault();
      stopAutoAdvance();
      var data = findCandidate(btn.getAttribute("data-spotlight-num"));
      if (window.LegoOpenSpotlightSet) window.LegoOpenSpotlightSet(data);
      else if (window.LegoSetModal && data) {
        window.LegoSetModal.open({
          setNum: String(data.setNum).indexOf("-") >= 0 ? data.setNum : data.setNum + "-1",
          name: data.name,
          theme: data.theme || "",
          year: data.year || "",
          pieces: data.pieces || 0,
          image: data.image || "",
          quantity: 1,
          price: "",
        });
      }
    });
  }

  if (prevBtn) prevBtn.addEventListener("click", function () { stopAutoAdvance(); go(-1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { stopAutoAdvance(); go(1); });
  dots.forEach(function (dot, d) {
    dot.addEventListener("click", function () { stopAutoAdvance(); showSlide(d); });
  });
  if (autoplayBtn) {
    autoplayBtn.addEventListener("click", function () {
      if (manualControl) resumeAutoAdvance();
      else stopAutoAdvance();
    });
  }

  function setupInfiniteTrack() {
    if (!track || track.children.length !== NUM_LOGICAL) return;
    var first = track.children[0].cloneNode(true);
    var last = track.children[NUM_LOGICAL - 1].cloneNode(true);
    track.insertBefore(last, track.firstChild);
    track.appendChild(first);
    track.classList.add("splash-spotlight-slider__track--infinite");
    slides = [].slice.call(track.children);
    track.addEventListener("transitionend", onTransitionEnd);
  }

  fillSetSlides();
  setupInfiniteTrack();
  bindSetSlideClicks(slider);
  loadSplashStats();
  showSlideByDom(1, false);
  startAutoAdvance();
})();
