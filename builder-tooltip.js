// Keep LEGO Builder Scale tooltips fully inside the viewport (mobile + desktop)
(function () {
  var PAD = 12;
  var activeTip = null;
  var activeTag = null;
  var placeholder = null;

  function vv() {
    var v = window.visualViewport;
    if (v) {
      return {
        left: v.offsetLeft || 0,
        top: v.offsetTop || 0,
        width: v.width,
        height: v.height,
      };
    }
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function ensureOpenStyles(tip) {
    tip.classList.add("heroCard__tooltip--open");
    tip.style.position = "fixed";
    tip.style.zIndex = "100000";
    tip.style.opacity = "1";
    tip.style.visibility = "visible";
    tip.style.pointerEvents = "none";
    tip.style.transform = "none";
    tip.style.right = "auto";
    tip.style.bottom = "auto";
    tip.style.margin = "0";
  }

  function positionTooltip(tag) {
    var tip = tag.querySelector(".heroCard__tooltip") || (activeTag === tag ? activeTip : null);
    if (!tip) return;

    // Portal to body so overflow/transform ancestors can't clip it
    if (tip.parentElement !== document.body) {
      placeholder = document.createComment("tooltip-placeholder");
      tip.parentNode.insertBefore(placeholder, tip);
      document.body.appendChild(tip);
      activeTip = tip;
      activeTag = tag;
    }

    ensureOpenStyles(tip);
    tip.classList.remove("heroCard__tooltip--below");

    var view = vv();
    var maxW = Math.min(560, view.width - PAD * 2);
    tip.style.width = maxW + "px";
    tip.style.maxWidth = maxW + "px";
    tip.style.maxHeight = "";
    tip.style.overflowY = "";
    tip.style.left = view.left + PAD + "px";
    tip.style.top = view.top + PAD + "px";

    // Force layout, then measure
    var tipRect = tip.getBoundingClientRect();
    var tagRect = tag.getBoundingClientRect();
    var width = Math.min(tipRect.width || maxW, maxW);
    var height = tipRect.height;

    // If still taller than viewport, scroll inside tooltip
    var maxH = view.height - PAD * 2;
    if (height > maxH) {
      tip.style.maxHeight = maxH + "px";
      tip.style.overflowY = "auto";
      tipRect = tip.getBoundingClientRect();
      height = tipRect.height;
      width = Math.min(tipRect.width || width, maxW);
    }

    tip.style.width = width + "px";

    var left = tagRect.left + tagRect.width / 2 - width / 2;
    var minL = view.left + PAD;
    var maxL = view.left + view.width - PAD - width;
    left = Math.min(Math.max(left, minL), Math.max(minL, maxL));

    var top = tagRect.top - height - 12;
    var below = false;
    var minT = view.top + PAD;
    var maxT = view.top + view.height - PAD - height;

    if (top < minT) {
      top = tagRect.bottom + 12;
      below = true;
    }
    if (top > maxT) {
      top = Math.max(minT, maxT);
    }
    if (top < minT) top = minT;

    tip.style.left = left + "px";
    tip.style.top = top + "px";
    tip.classList.toggle("heroCard__tooltip--below", below);

    var arrowPct = ((tagRect.left + tagRect.width / 2 - left) / width) * 100;
    tip.style.setProperty("--tooltip-arrow-left", Math.max(8, Math.min(92, arrowPct)) + "%");
  }

  function hideTooltip(tag) {
    var tip = activeTip;
    if (!tip) {
      tip = tag && tag.querySelector(".heroCard__tooltip");
    }
    if (!tip) return;

    tip.classList.remove("heroCard__tooltip--open", "heroCard__tooltip--below");
    tip.style.position = "";
    tip.style.left = "";
    tip.style.top = "";
    tip.style.right = "";
    tip.style.bottom = "";
    tip.style.transform = "";
    tip.style.width = "";
    tip.style.maxWidth = "";
    tip.style.maxHeight = "";
    tip.style.overflowY = "";
    tip.style.opacity = "";
    tip.style.visibility = "";
    tip.style.zIndex = "";
    tip.style.margin = "";
    tip.style.pointerEvents = "";

    if (placeholder && placeholder.parentNode) {
      placeholder.parentNode.insertBefore(tip, placeholder);
      placeholder.parentNode.removeChild(placeholder);
    }
    placeholder = null;
    activeTip = null;
    activeTag = null;
  }

  function bind(tag) {
    if (!tag.querySelector(".heroCard__tooltip")) return;

    tag.addEventListener("mouseenter", function () {
      positionTooltip(tag);
    });
    tag.addEventListener("focus", function () {
      positionTooltip(tag);
    });
    tag.addEventListener("mouseleave", function () {
      hideTooltip(tag);
    });
    tag.addEventListener("blur", function () {
      hideTooltip(tag);
    });
  }

  document.querySelectorAll(".heroCard__tag").forEach(bind);

  function repositionActive() {
    if (activeTag) positionTooltip(activeTag);
  }

  window.addEventListener("resize", repositionActive);
  window.addEventListener("scroll", repositionActive, true);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", repositionActive);
    window.visualViewport.addEventListener("scroll", repositionActive);
  }
})();
