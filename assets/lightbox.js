// Photo viewer: click or tap any photo to see it large.
// Desktop: arrows or ← → keys, Esc to close, click the photo to zoom in.
// Phone: swipe left/right, tap the photo to zoom in, drag to look around.
// Works on photos added later by gallery.js. Add data-no-zoom to any image to leave it out.
(function () {
  var MIN = 120; // photos shown smaller than this (icons, logos) are ignored
  var css = [
    'img.lb-z{cursor:zoom-in}',
    // floor plans and multi-photo images: show the whole picture, not a crop
    'img[src*="floor-plan"],img[data-src*="floor-plan"],img[src*="layout-"],img[data-src*="layout-"],img[src*="/plan-"],img[src*="sitebox-01"]{object-fit:contain!important;background:#fff}',
    '.lb{position:fixed;inset:0;z-index:2147483000;background:rgba(10,15,28,.96);display:none;flex-direction:column;color:#fff;font-family:inherit}',
    '.lb.open{display:flex}',
    '.lb-stage{flex:1;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;touch-action:pan-y}',
    '.lb-stage.zoomed{overflow:auto;display:block;touch-action:auto;cursor:grab}',
    '.lb-stage.zoomed.drag{cursor:grabbing}',
    '.lb-img{max-width:94vw;max-height:calc(100vh - 120px);object-fit:contain;user-select:none;-webkit-user-drag:none;cursor:zoom-in;transition:opacity .15s}',
    '.lb-stage.zoomed .lb-img{max-width:none;max-height:none;cursor:inherit}',
    '.lb-img.loading{opacity:.35}',
    '.lb-btn{position:absolute;border:none;background:rgba(255,255,255,.12);color:#fff;width:48px;height:48px;border-radius:50%;font-size:1.6rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2}',
    '.lb-btn:hover,.lb-btn:focus-visible{background:rgba(255,255,255,.25);outline:none}',
    '.lb-close{top:12px;right:12px}',
    '.lb-prev{left:14px;top:50%;margin-top:-24px}',
    '.lb-next{right:14px;top:50%;margin-top:-24px}',
    '.lb-bar{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px 20px 16px;font-size:.9375rem;min-height:56px}',
    '.lb-cap{color:rgba(255,255,255,.85);line-height:1.45}',
    '.lb-count{color:rgba(255,255,255,.55);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.lb-hint{position:absolute;top:18px;left:50%;transform:translateX(-50%);font-size:.8125rem;color:rgba(255,255,255,.6);background:rgba(0,0,0,.35);padding:4px 10px;border-radius:12px;pointer-events:none;z-index:2}',
    '.lb.single .lb-prev,.lb.single .lb-next,.lb.single .lb-count{display:none}',
    '@media(max-width:700px){.lb-prev,.lb-next{display:none}.lb-img{max-width:100vw;max-height:calc(100vh - 110px)}.lb-close{top:8px;right:8px}}'
  ].join('');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box, stage, pic, cap, count, hint, prevBtn, nextBtn, closeBtn;
  var group = [], idx = 0, lastFocus = null, zoomed = false;

  function build() {
    box = document.createElement('div');
    box.className = 'lb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = '<div class="lb-stage"><img class="lb-img" alt=""/><div class="lb-hint"></div>' +
      '<button class="lb-btn lb-prev" aria-label="Previous photo">‹</button>' +
      '<button class="lb-btn lb-next" aria-label="Next photo">›</button>' +
      '<button class="lb-btn lb-close" aria-label="Close photo viewer">×</button></div>' +
      '<div class="lb-bar"><div class="lb-cap"></div><div class="lb-count"></div></div>';
    document.body.appendChild(box);
    stage = box.querySelector('.lb-stage'); pic = box.querySelector('.lb-img');
    cap = box.querySelector('.lb-cap'); count = box.querySelector('.lb-count'); hint = box.querySelector('.lb-hint');
    prevBtn = box.querySelector('.lb-prev'); nextBtn = box.querySelector('.lb-next'); closeBtn = box.querySelector('.lb-close');
    prevBtn.onclick = function (e) { e.stopPropagation(); go(-1); };
    nextBtn.onclick = function (e) { e.stopPropagation(); go(1); };
    closeBtn.onclick = function (e) { e.stopPropagation(); close(); };
    stage.addEventListener('click', function (e) {
      if (moved) { moved = false; return; }
      if (e.target === pic) toggleZoom(e); else if (!zoomed) close();
    });
    box.querySelector('.lb-bar').addEventListener('click', close);
    // swipe (phone)
    var sx = 0, sy = 0;
    stage.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (zoomed || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { moved = true; go(dx < 0 ? 1 : -1); setTimeout(function () { moved = false; }, 400); }
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) { close(); }
    });
    // drag to look around when zoomed (mouse)
    var down = false, px = 0, py = 0, moved = false;
    stage.addEventListener('mousedown', function (e) { if (!zoomed) return; down = true; moved = false; px = e.clientX; py = e.clientY; stage.classList.add('drag'); e.preventDefault(); });
    window.addEventListener('mousemove', function (e) {
      if (!down) return;
      var dx = e.clientX - px, dy = e.clientY - py;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      stage.scrollLeft -= dx; stage.scrollTop -= dy; px = e.clientX; py = e.clientY;
    });
    window.addEventListener('mouseup', function () { down = false; if (stage) stage.classList.remove('drag'); });
    document.addEventListener('keydown', function (e) {
      if (!box.classList.contains('open')) return;
      if (e.key === 'Escape') { if (zoomed) setZoom(false); else close(); }
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Tab') { // keep focus inside the viewer
        var f = [prevBtn, nextBtn, closeBtn].filter(function (b) { return b.offsetParent; });
        var i = f.indexOf(document.activeElement);
        e.preventDefault(); (f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length] || closeBtn).focus();
      }
    });
  }

  // ---- choosing which images can open ----
  function zoomable(img) {
    if (!img || img.tagName !== 'IMG' || img.hasAttribute('data-no-zoom') || img.classList.contains('lb-img')) return false;
    if (img.closest('nav,footer,button,.mob-nav,.nav-mobile,.mobile-cta,.lb')) return false;
    var a = img.closest('a');
    if (a && !isImageLink(a)) return false; // image is a link to another page: leave it alone
    return true;
  }
  function isImageLink(a) { return /\.(jpe?g|png|webp|gif)(\?|$)/i.test(a.getAttribute('href') || ''); }
  function shown(img) { var r = img.getBoundingClientRect(); return r.width >= MIN && r.height >= MIN * 0.6; }

  function largest(set) {
    if (!set) return '';
    var best = '', bw = 0;
    set.split(',').forEach(function (part) {
      var p = part.trim().split(/\s+/), w = parseInt(p[1], 10) || 0;
      if (p[0] && w >= bw) { bw = w; best = p[0]; }
    });
    return best;
  }
  function sources(img) {
    var out = [], a = img.closest('a'), src = img.getAttribute('src') || img.dataset.src || '';
    var link = a && isImageLink(a) ? a.getAttribute('href') : '';
    var set = largest(img.getAttribute('srcset') || img.dataset.srcset);
    var base = set || src;
    var m = base.match(/^(.*)images\/web\/(.+)-(320|640|1200)\.webp$/);
    if (m) {
      out.push(m[1] + 'images/web/' + m[2] + '-1200.webp');
      // original upload, e.g. images/freedom-40ft/exterior-01.jpg
      ['jpg', 'jpeg', 'png', 'webp'].forEach(function (x) { out.push(m[1] + 'images/' + m[2] + '.' + x); });
    }
    if (link) out.push(link);
    if (set) out.push(set);
    if (src) out.push(src);
    return out.filter(function (u, i) { return u && out.indexOf(u) === i; });
  }

  function groupFor(img) {
    var root = img.closest('.model-gallery,.layout-preview,.sb-strip,.gallery-pair,.inside-photos,section') || document.body;
    var inCarousel = !!img.closest('.model-gallery,.layout-preview');
    var list = Array.prototype.slice.call(root.querySelectorAll('img')).filter(function (i) {
      if (!zoomable(i)) return false;
      var c = !!i.closest('.model-gallery,.layout-preview');
      if (c !== inCarousel) return false; // keep slideshows and standalone photos apart
      return c ? true : shown(i); // slideshow photos are hidden until shown
    });
    return list.length ? list : [img];
  }

  // ---- opening and moving ----
  function open(img) {
    if (!box) build();
    group = groupFor(img); idx = Math.max(0, group.indexOf(img));
    lastFocus = document.activeElement;
    box.classList.toggle('single', group.length < 2);
    box.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
    show();
    closeBtn.focus({ preventScroll: true });
  }
  function close() {
    if (!box) return;
    setZoom(false);
    box.classList.remove('open');
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function go(d) { if (group.length < 2) return; idx = (idx + d + group.length) % group.length; show(); }

  function show() {
    setZoom(false);
    var img = group[idx], list = sources(img), k = 0;
    var alt = img.getAttribute('alt') || '';
    var fig = img.closest('figure'), fc = fig && fig.querySelector('figcaption');
    cap.textContent = alt || (fc ? fc.textContent : '');
    count.textContent = (idx + 1) + ' / ' + group.length;
    pic.alt = alt;
    pic.classList.add('loading');
    hint.textContent = '';
    function attempt() {
      if (k >= list.length) { pic.classList.remove('loading'); return; }
      var url = list[k++], probe = new Image();
      probe.onload = function () {
        if (group[idx] !== img) return; // moved on meanwhile
        pic.src = url; pic.classList.remove('loading');
        requestAnimationFrame(function () {
          var z = canZoom();
          pic.style.cursor = z ? '' : 'default';
          hint.textContent = z ? ('ontouchstart' in window ? 'Tap photo to zoom' : 'Click photo to zoom') : '';
        });
      };
      probe.onerror = attempt;
      probe.src = url;
    }
    attempt();
    // load neighbours so arrows feel instant
    [1, -1].forEach(function (d) {
      var n = group[(idx + d + group.length) % group.length];
      if (n && n !== img) { var u = sources(n)[0]; if (u) { var p = new Image(); p.src = u; } }
    });
  }

  // ---- zoom ----
  function setZoom(on, e) {
    zoomed = !!on;
    if (!stage) return;
    stage.classList.toggle('zoomed', zoomed);
    if (!zoomed) { pic.style.width = ''; stage.scrollTop = stage.scrollLeft = 0; return; }
    var rect = pic.getBoundingClientRect();
    var fx = e ? (e.clientX - rect.left) / rect.width : 0.5, fy = e ? (e.clientY - rect.top) / rect.height : 0.5;
    var w = Math.max(pic.naturalWidth, rect.width * 2);
    pic.style.width = w + 'px';
    hint.textContent = '';
    requestAnimationFrame(function () {
      stage.scrollLeft = Math.max(0, fx * pic.offsetWidth - stage.clientWidth / 2);
      stage.scrollTop = Math.max(0, fy * pic.offsetHeight - stage.clientHeight / 2);
    });
  }
  function canZoom() { return pic.naturalWidth > pic.clientWidth * 1.15 || pic.naturalHeight > pic.clientHeight * 1.15; }
  function toggleZoom(e) { if (zoomed) setZoom(false); else if (canZoom()) setZoom(true, e); }

  // ---- page hooks ----
  function mark() {
    document.querySelectorAll('img:not(.lb-z)').forEach(function (img) {
      if (zoomable(img)) { img.classList.add('lb-z'); if (!img.hasAttribute('tabindex') && !img.closest('a')) img.setAttribute('tabindex', '0'); }
    });
  }
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img');
    if (!img || !zoomable(img) || !img.classList.contains('lb-z')) return;
    var car = img.closest('.model-gallery,.layout-preview');
    if (car) img = car.querySelector('img.active') || img; // slides are stacked: open the one on show
    if (!img.closest('.model-gallery,.layout-preview') && !shown(img)) return;
    e.preventDefault(); e.stopPropagation();
    open(img);
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('lb-z')) { e.preventDefault(); open(e.target); }
  });
  function start() {
    mark();
    if (window.MutationObserver) new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
