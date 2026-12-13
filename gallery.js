// Gallery page: lightbox + photo count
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

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
  });

  var gallery = document.querySelector(".builds-gallery__masonry");
  if (gallery) gallery.addEventListener("click", handleGalleryClick);

  var countEl = document.getElementById("galleryPhotoCount");
  if (countEl && gallery) {
    countEl.textContent = gallery.querySelectorAll(".builds-gallery__item").length;
  }
})();
