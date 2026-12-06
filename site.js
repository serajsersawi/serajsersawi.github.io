// Shared English/Arabic switch for every page.
//
// English text is whatever is written in the HTML: edit it there.
// Arabic text lives in the AR list at the bottom of each page, matched by name:
//   <p data-i18n="tagline">English…</p>      ->  AR.tagline
//   data-i18n-title / -aria-label / -content / -alt  translate those attributes.
// If an Arabic entry is missing, the English text is shown instead.
(function () {
  var root = document.documentElement;

  // Pick the language before the page draws, so the layout never flips after loading.
  // Order: ?lang=ar / ?lang=en in the address, then the visitor's last choice.
  var start = new URLSearchParams(location.search).get('lang');
  if (start !== 'ar' && start !== 'en') {
    try { start = localStorage.getItem('lang'); } catch (e) {}
  }
  if (start !== 'ar') start = 'en';
  root.lang = start;
  root.dir = start === 'ar' ? 'rtl' : 'ltr';

  var SWITCH = {
    en: { text: 'العربية', label: 'اقرأ الصفحة بالعربية', lang: 'ar' },
    ar: { text: 'English', label: 'Read this page in English', lang: 'en' }
  };
  var ATTRS = ['title', 'aria-label', 'content', 'alt'];

  document.addEventListener('DOMContentLoaded', function () {
    var AR = window.AR || {};
    var EN = {};
    var items = [];

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      EN[key] = el.innerHTML;
      items.push({ el: el, key: key });
    });
    ATTRS.forEach(function (attr) {
      document.querySelectorAll('[data-i18n-' + attr + ']').forEach(function (el) {
        var key = el.getAttribute('data-i18n-' + attr);
        EN[key] = el.getAttribute(attr);
        items.push({ el: el, key: key, attr: attr });
      });
    });

    var btn = document.getElementById('lang-switch');

    function setLanguage(lang, remember) {
      var t = lang === 'ar' ? AR : EN;
      root.lang = lang;
      root.dir = lang === 'ar' ? 'rtl' : 'ltr';
      items.forEach(function (item) {
        var value = t[item.key] != null ? t[item.key] : EN[item.key];
        if (item.attr) item.el.setAttribute(item.attr, value);
        else item.el.innerHTML = value;
      });
      if (btn) {
        btn.textContent = SWITCH[lang].text;
        btn.lang = SWITCH[lang].lang;
        btn.setAttribute('aria-label', SWITCH[lang].label);
      }
      if (remember) {
        try { localStorage.setItem('lang', lang); } catch (e) {}
      }
    }

    setLanguage(start, false);
    if (btn) {
      btn.addEventListener('click', function () {
        setLanguage(root.lang === 'ar' ? 'en' : 'ar', true);
      });
    }

    // Top bar (navigation + language pills): pinned to the screen, hidden while scrolling
    // down so it doesn't cover the text, shown again as soon as the visitor scrolls up.
    var lastY = window.scrollY, ticking = false;
    function updateBar() {
      var y = Math.max(0, window.scrollY), delta = y - lastY;
      if (y < 80) root.classList.remove('bar-hidden');
      else if (delta > 8) root.classList.add('bar-hidden');
      else if (delta < -8) root.classList.remove('bar-hidden');
      if (Math.abs(delta) > 8 || y < 80) lastY = y;
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(updateBar); }
    }, { passive: true });

    // Lightbox: clicking a photo in a .timeline-gallery or .photo-grid opens it full-size
    // in an overlay, with its description as a caption. Arrows, arrow keys and swiping move
    // between the photos of the same row (or, on the photos page, the whole page).
    var galleryLinks = document.querySelectorAll('.timeline-gallery a, .photo-grid a');
    if (galleryLinks.length) {
      var box = document.createElement('div');
      box.className = 'lightbox';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<button class="lightbox-close" type="button">×</button>' +
        '<button class="lightbox-prev" type="button">‹</button>' +
        '<img alt=""><p class="lightbox-caption"></p>' +
        '<button class="lightbox-next" type="button">›</button>';
      document.body.appendChild(box);
      var boxImg = box.querySelector('img');
      var boxCaption = box.querySelector('.lightbox-caption');
      var boxClose = box.querySelector('.lightbox-close');
      var boxPrev = box.querySelector('.lightbox-prev');
      var boxNext = box.querySelector('.lightbox-next');
      var gridLinks = document.querySelectorAll('.photo-grid a');
      var group = [], index = 0, opener = null;

      function show(i) {
        index = (i + group.length) % group.length;
        var link = group[index], img = link.querySelector('img');
        boxImg.src = link.getAttribute('href');
        boxImg.alt = img ? img.alt : '';
        boxCaption.textContent = img ? img.alt : '';
      }
      function openLightbox(link) {
        group = Array.prototype.slice.call(link.closest('.photo-grid') ? gridLinks :
          link.closest('.timeline-gallery').querySelectorAll('a'));
        var ar = root.lang === 'ar';
        boxClose.setAttribute('aria-label', ar ? 'إغلاق' : 'Close');
        boxPrev.setAttribute('aria-label', ar ? 'الصورة السابقة' : 'Previous photo');
        boxNext.setAttribute('aria-label', ar ? 'الصورة التالية' : 'Next photo');
        boxPrev.hidden = boxNext.hidden = group.length < 2;
        opener = link;
        show(group.indexOf(link));
        box.hidden = false;
        boxClose.focus();
      }
      function closeLightbox() {
        box.hidden = true;
        boxImg.src = '';
        if (opener) opener.focus();
      }

      galleryLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          openLightbox(link);
        });
      });
      boxClose.addEventListener('click', closeLightbox);
      boxPrev.addEventListener('click', function () { show(index - 1); });
      boxNext.addEventListener('click', function () { show(index + 1); });
      box.addEventListener('click', function (e) {
        if (e.target === box) closeLightbox();
      });
      document.addEventListener('keydown', function (e) {
        if (box.hidden) return;
        var rtl = root.dir === 'rtl';
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowRight' && group.length > 1) show(index + (rtl ? -1 : 1));
        else if (e.key === 'ArrowLeft' && group.length > 1) show(index + (rtl ? 1 : -1));
      });
      // Swipe left/right on phones.
      var touchX = null;
      box.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
      box.addEventListener('touchend', function (e) {
        if (touchX === null || group.length < 2) return;
        var dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) < 50) return;
        var forward = dx < 0;            // swiping left shows the next photo...
        if (root.dir === 'rtl') forward = !forward;  // ...and in Arabic, the opposite.
        show(index + (forward ? 1 : -1));
      });
    }
  });
})();
