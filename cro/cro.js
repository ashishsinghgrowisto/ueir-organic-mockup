/* Ueir Organic — CRO layer (mockup). Active only when <html> has .cro-on (toggle bottom-left).
   Data: /cro/data.json (sizes, prices, ratings, real Judge.me reviews, PDP copy) built from the live store. */
(function () {
  'use strict';
  var ON = document.documentElement.classList.contains('cro-on');
  var FREE = 899;                       // live store: "Unlock free delivery for orders above ₹899"
  var CART_KEY = 'ueir_cro_cart';
  var D = null;

  /* ---------- tiny helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function inr(n) { n = Math.round(n * 100) / 100; return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function after(ref, node) { ref.parentNode.insertBefore(node, ref.nextSibling); return node; }
  var ICON = {
    farm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c0-6 3-9 8-10-1 6-4 9-8 10Z"/><path d="M12 21c0-5-2.5-8-7-9 .8 5.2 3.4 8 7 9Z"/><path d="M12 21V9"/><circle cx="12" cy="5" r="2"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c8 0 14-6 14-15C10 4 5 9 5 15v4Z"/><path d="M5 19 13 11"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13l-3-3"/><path d="M20 17H7l3 3"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8.5" r="1.3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    cart: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17.5" cy="20" r="1.3"/></svg>'
  };
  function stars(score) {
    var h = '', s = Math.round(score * 2) / 2;
    for (var i = 1; i <= 5; i++) {
      var fill = s >= i ? '100%' : (s >= i - .5 ? '50%' : '0%'), id = 'g' + Math.random().toString(36).slice(2, 8);
      h += '<svg viewBox="0 0 20 20"><defs><linearGradient id="' + id + '"><stop offset="' + fill + '" stop-color="#FFD40C"/><stop offset="' + fill + '" stop-color="#ddd"/></linearGradient></defs><path fill="url(#' + id + ')" d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8 4.8 17.6l1-5.8L1.5 7.7l5.9-.8z"/></svg>';
    }
    return '<span class="cro-stars">' + h + '</span>';
  }
  var toastT;
  function toast(msg) {
    var t = $('.cro-toast') || document.body.appendChild(el('<div class="cro-toast"></div>'));
    t.textContent = msg; t.classList.add('show'); clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------- mode toggle (always shown) ---------- */
  function toggle() {
    var t = el('<div class="cro-toggle" role="group" aria-label="Mockup version"><button type="button" data-m="0">Original</button><button type="button" data-m="1">CRO version</button></div>');
    t.querySelector('[data-m="' + (ON ? 1 : 0) + '"]').classList.add('on');
    t.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      try { if (b.dataset.m === '1') localStorage.setItem('ueir_cro', '1'); else localStorage.removeItem('ueir_cro'); } catch (x) {}
      var u = new URL(location.href); u.searchParams.delete('cro'); location.href = u.toString();
    });
    document.body.appendChild(t);
  }

  /* ---------- sizes & unit prices ---------- */
  function amount(s) {
    var m;
    s = String(s || '');
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|ltr|l)\s*[x×]\s*(\d+)/i))) return mk(+m[1], m[2], +m[3]);
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|ltr|l)\b/i))) { var k = s.match(/pack\s*of\s*(\d+)/i); return mk(+m[1], m[2], k ? +k[1] : 1); }
    return null;
  }
  function mk(n, u, k) {
    u = u.toLowerCase(); var liquid = /^(ml|l|ltr)$/.test(u);
    var base = (u === 'kg' || u === 'l' || u === 'ltr') ? n * 1000 : n;
    var nice = (u === 'kg' ? n + ' kg' : u === 'l' || u === 'ltr' ? n + ' L' : u === 'ml' ? n + ' ml' : n + ' g');
    return { amt: base * k, unit: liquid ? 'ml' : 'g', label: k > 1 ? nice + ' × ' + k : nice };
  }
  function variantAmount(p, v) { return amount(/default/i.test(v[1]) ? p.t : v[1]) || (/default/i.test(v[1]) ? null : amount(p.t)); }
  function unitPrice(price, a) {
    if (!a || !a.amt) return '';
    var big = a.amt >= 500, per = big ? price / a.amt * 1000 : price / a.amt * 100;
    var lab = a.unit === 'g' ? (big ? 'kg' : '100 g') : (big ? 'L' : '100 ml');
    return '₹' + (per >= 100 ? Math.round(per).toLocaleString('en-IN') : per.toFixed(1)) + '/' + lab;
  }
  function sizeName(v, p) { if (!/default/i.test(v[1])) return v[1].replace(/\s*-\s*\d+%\s*off/i, ''); var a = amount(p.t); return a ? a.label : 'Standard'; }
  function pct(price, cmp) { return cmp > price ? Math.round((1 - price / cmp) * 100) : 0; }
  function cheapest(p) { var av = p.v.filter(function (v) { return v[5]; }); var list = av.length ? av : p.v; return list.reduce(function (a, b) { return b[2] < a[2] ? b : a; }); }
  function bestValueId(p) {
    var best = null, bestPer = 1e9, n = 0;
    p.v.forEach(function (v) { var a = variantAmount(p, v); if (!a || !v[5]) return; n++; var per = v[2] / a.amt; if (per < bestPer - 1e-9) { bestPer = per; best = v[0]; } });
    return n > 1 ? best : null;
  }
  function chips(h, p) {
    var c = [];
    if (D.best.indexOf(h) > -1) c.push(['Bestseller', 'best']);
    if (/combo|pack of|starter pack/i.test(p.t) || p.tags.some(function (t) { return /combo|bundle/i.test(t); })) c.push(['Combo', '']);
    if (/millet|ragi|thinai|kambu|samai/i.test(p.t) || p.tags.some(function (t) { return /millet/i.test(t); })) c.push(['Millet', '']);
    if (p.gf) c.push(['Gluten-free', '']);
    return c.slice(0, 2);
  }
  function localUrl(h) { return D.local.indexOf(h) > -1 ? '/products/' + h + '.html' : 'https://ueirorganic.com/products/' + h; }

  /* ---------- CRO cart (stored locally; checkout not connected) ---------- */
  function cart() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
  function saveCart(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) {} updateCount(); }
  function findV(h, vid) { var p = D.p[h]; if (!p) return null; for (var i = 0; i < p.v.length; i++) if (String(p.v[i][0]) === String(vid)) return p.v[i]; return null; }
  function add(h, vid, q) {
    var p = D.p[h]; if (!p) { toast('This product is not in the mockup data'); return; }
    var v = findV(h, vid) || cheapest(p); q = Math.max(1, q || 1);
    var c = cart(), hit = c.filter(function (x) { return x.h === h && String(x.v) === String(v[0]); })[0];
    if (hit) hit.q += q; else c.push({ h: h, v: v[0], q: q });
    saveCart(c); closeSheet(); openCart(); toast('Added to cart · ' + p.t.slice(0, 40));
  }
  function totals() {
    var sub = 0, mrp = 0, n = 0;
    cart().forEach(function (x) { var v = findV(x.h, x.v); if (!v) return; sub += v[2] * x.q; mrp += Math.max(v[3], v[2]) * x.q; n += x.q; });
    return { sub: sub, mrp: mrp, save: mrp - sub, n: n };
  }
  function updateCount() {
    var n = totals().n;
    $$('.t4s-count-box, [data-cart-count]').forEach(function (b) { b.textContent = n; });
  }
  var cartEl, bgEl;
  function ensureBg() {
    if (!bgEl) { bgEl = document.body.appendChild(el('<div class="cro-bg"></div>')); bgEl.addEventListener('click', function () { closeSheet(); closeCart(); }); }
    return bgEl;
  }
  function openCart() {
    ensureBg();
    if (!cartEl) {
      cartEl = document.body.appendChild(el('<aside class="cro-cart" aria-label="Cart"></aside>'));
      cartEl.addEventListener('click', onCartClick);
    }
    renderCart(); cartEl.classList.add('show'); bgEl.classList.add('show'); document.documentElement.style.overflow = 'hidden'; document.documentElement.classList.add('cro-modal');
  }
  function closeCart() { document.documentElement.classList.remove('cro-modal'); if (cartEl) cartEl.classList.remove('show'); if (bgEl && !(sheetEl && sheetEl.classList.contains('show'))) bgEl.classList.remove('show'); document.documentElement.style.overflow = ''; }
  function miniCard(h, label) {
    var p = D.p[h], v = cheapest(p), a = variantAmount(p, v), off = pct(v[2], v[3]);
    return '<div class="cro-card" data-h="' + h + '"><a class="cro-img" href="' + localUrl(h) + '">' + (off ? '<span class="cro-off">' + off + '% OFF</span>' : '') +
      '<img loading="lazy" src="' + esc(p.img || '') + '" alt=""></a><a class="cro-t" href="' + localUrl(h) + '">' + esc(p.t) + '</a>' +
      '<div class="cro-pr">' + inr(v[2]) + (v[3] > v[2] ? '<del>' + inr(v[3]) + '</del>' : '') + '</div>' +
      (a ? '<div class="cro-size">' + esc(p.v.length > 1 ? 'From ' + sizeName(v, p) : a.label) + ' · ' + unitPrice(v[2], a) + '</div>' : '') +
      '<div class="cro-rt">' + (p.r ? stars(p.r[0]) + ' ' + p.r[0].toFixed(1) + ' (' + p.r[1] + ')' : '') + '</div>' +
      '<button type="button" class="cro-btn cro-add" data-add="' + h + '">' + (label || (p.v.length > 1 ? 'Choose size' : '+ Add')) + '</button></div>';
  }
  function suggestions(sub) {
    var inCart = cart().map(function (x) { return x.h; }), need = FREE - sub;
    var pool = Object.keys(D.p).filter(function (h) { var p = D.p[h]; return inCart.indexOf(h) < 0 && p.img && cheapest(p)[5]; });
    if (need > 0) {
      pool.sort(function (a, b) {
        var pa = cheapest(D.p[a])[2], pb = cheapest(D.p[b])[2];
        var sa = (pa >= need ? pa - need : (need - pa) * 3) - (D.p[a].r ? D.p[a].r[1] / 4 : 0);
        var sb = (pb >= need ? pb - need : (need - pb) * 3) - (D.p[b].r ? D.p[b].r[1] / 4 : 0);
        return sa - sb;
      });
    } else {
      pool = D.best.filter(function (h) { return pool.indexOf(h) > -1; }).concat(pool.filter(function (h) { return D.p[h].r && D.p[h].r[1] > 50; }));
    }
    return pool.filter(function (h, i) { return pool.indexOf(h) === i; }).slice(0, 8);
  }
  var couponMsg = '';
  function renderCart() {
    var c = cart(), t = totals(), need = Math.max(0, FREE - t.sub), body = '';
    if (!c.length) {
      body = '<div class="cro-empty"><div class="ic">' + ICON.cart + '</div><h4>Your cart is empty</h4><p>Start with what other families buy most.</p></div>' +
        '<div class="cro-upsell"><div class="cro-sec-h"><h2>Bestsellers</h2><a href="/collections/best-selling.html">View all</a></div><div class="cro-rail">' +
        D.best.filter(function (h) { return D.p[h]; }).slice(0, 8).map(function (h) { return miniCard(h); }).join('') + '</div></div>' +
        '<div style="padding:16px"><a class="cro-btn ghost" style="width:100%" href="/collections/all-products.html">Shop all products</a></div>';
      cartEl.innerHTML = '<header><h3>Your cart</h3><button class="cro-x" data-close aria-label="Close">×</button></header><div class="cro-body">' + body + '</div>';
      return;
    }
    body += '<div class="cro-ship">' + (need > 0 ? 'Add <b>' + inr(need) + '</b> more for <b>FREE delivery</b>' : '🎉 You\'ve unlocked <b>FREE delivery</b>') +
      '<div class="bar"><i style="width:' + Math.min(100, t.sub / FREE * 100) + '%"></i></div></div>';
    body += c.map(function (x, i) {
      var p = D.p[x.h], v = findV(x.h, x.v); if (!p || !v) return '';
      var a = variantAmount(p, v);
      return '<div class="cro-line"><img src="' + esc(p.img || '') + '" alt=""><div class="i"><div class="t">' + esc(p.t) + '</div>' +
        '<div class="s">' + esc(sizeName(v, p)) + (a ? ' · ' + unitPrice(v[2], a) : '') + '</div><div class="row">' +
        '<span class="cro-qty sm"><button data-q="' + i + '" data-d="-1" aria-label="Decrease">−</button><span>' + x.q + '</span><button data-q="' + i + '" data-d="1" aria-label="Increase">+</button></span>' +
        '<div class="pr">' + inr(v[2] * x.q) + (v[3] > v[2] ? '<del>' + inr(v[3] * x.q) + '</del>' : '') + '</div></div>' +
        '<button class="rm" data-rm="' + i + '">Remove</button></div></div>';
    }).join('');
    var sug = suggestions(t.sub);
    if (sug.length) body += '<div class="cro-upsell"><div class="cro-sec-h"><h2>' + (need > 0 ? 'Add ' + inr(need) + ' more for free delivery' : 'You may also like') + '</h2></div><div class="cro-rail">' + sug.map(function (h) { return miniCard(h); }).join('') + '</div></div>';
    body += '<form class="cro-coupon" data-coupon><input name="code" placeholder="Have a coupon code?" autocomplete="off" aria-label="Coupon code"><button>Apply</button></form>' + (couponMsg ? '<div class="cro-coupon-msg">' + esc(couponMsg) + '</div>' : '');
    body += '<div class="cro-sum"><div><span>Item total (MRP)</span><span>' + inr(t.mrp) + '</span></div>' +
      (t.save > 0 ? '<div class="save"><span>Discount</span><span>− ' + inr(t.save) + '</span></div>' : '') +
      '<div><span>Delivery</span><span>' + (need > 0 ? 'Free above ' + inr(FREE) : '<b style="color:#358f23">FREE</b>') + '</span></div>' +
      '<div class="tot"><span>To pay</span><span>' + inr(t.sub) + '</span></div></div>' +
      (t.save > 0 ? '<div class="cro-saved">You save ' + inr(t.save) + ' on this order</div>' : '');
    cartEl.innerHTML = '<header><h3>Your cart (' + t.n + ')</h3><button class="cro-x" data-close aria-label="Close">×</button></header><div class="cro-body">' + body + '</div>' +
      '<footer><button class="cro-btn" data-checkout>Checkout · ' + inr(t.sub) + '</button><div class="cro-assure">' +
      '<div>' + ICON.lock + 'Secure payments</div><div>' + ICON.swap + 'Replacement for damaged items</div><div>' + ICON.truck + 'Delivered in 3–7 days</div></div></footer>';
    var f = $('[data-coupon]', cartEl);
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = f.code.value.trim(); couponMsg = v ? 'Code “' + v.toUpperCase() + '” will be applied at checkout.' : 'Enter a code first.'; renderCart(); });
  }
  function onCartClick(e) {
    var b = e.target.closest('button,a'); if (!b) return;
    var c = cart();
    if (b.hasAttribute('data-close')) { closeCart(); return; }
    if (b.dataset.q != null) { var i = +b.dataset.q; c[i].q += +b.dataset.d; if (c[i].q < 1) c.splice(i, 1); saveCart(c); renderCart(); return; }
    if (b.dataset.rm != null) { c.splice(+b.dataset.rm, 1); saveCart(c); renderCart(); return; }
    if (b.hasAttribute('data-checkout')) { toast('Checkout is not connected in this mockup'); return; }
  }

  /* ---------- P3 size sheet ---------- */
  var sheetEl, sheet = {};
  function closeSheet() { if (!(cartEl && cartEl.classList.contains('show'))) document.documentElement.classList.remove('cro-modal'); if (sheetEl) sheetEl.classList.remove('show'); if (bgEl && !(cartEl && cartEl.classList.contains('show'))) bgEl.classList.remove('show'); }
  function openSheet(h, vid) {
    var p = D.p[h]; if (!p) { toast('This product is not in the mockup data'); return; }
    ensureBg();
    if (!sheetEl) {
      sheetEl = document.body.appendChild(el('<div class="cro-sheet" role="dialog" aria-modal="true" aria-label="Choose size"></div>'));
      sheetEl.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-close')) return closeSheet();
        if (b.dataset.vid) { sheet.vid = b.dataset.vid; drawSheet(); }
        if (b.dataset.d) { sheet.q = Math.max(1, sheet.q + +b.dataset.d); drawSheet(); }
        if (b.hasAttribute('data-go')) add(sheet.h, sheet.vid, sheet.q);
      });
    }
    var bv = bestValueId(p), first = cheapest(p);
    sheet = { h: h, vid: vid || (bv || first[0]), q: 1 };
    drawSheet(); sheetEl.classList.add('show'); bgEl.classList.add('show'); document.documentElement.classList.add('cro-modal');
  }
  function drawSheet() {
    var p = D.p[sheet.h], v = findV(sheet.h, sheet.vid) || cheapest(p), bv = bestValueId(p);
    var sizes = p.v.map(function (x) {
      var a = variantAmount(p, x), off = pct(x[2], x[3]);
      return '<button class="cro-sz' + (String(x[0]) === String(v[0]) ? ' sel' : '') + '" data-vid="' + x[0] + '"' + (x[5] ? '' : ' disabled') + '>' +
        (String(x[0]) === String(bv) ? '<span class="tag">Best value</span>' : (off >= 15 && p.v.length > 1 ? '<span class="tag">Save ' + off + '%</span>' : '')) +
        '<span class="n">' + esc(sizeName(x, p)) + '</span><span class="p">' + inr(x[2]) + (x[3] > x[2] ? '<del>' + inr(x[3]) + '</del>' : '') + '</span>' +
        (a ? '<span class="u">' + unitPrice(x[2], a) + '</span>' : '') + (x[5] ? '' : '<span class="u">Sold out</span>') + '</button>';
    }).join('');
    sheetEl.innerHTML = '<button class="cro-x" data-close aria-label="Close">×</button><div class="cro-sh-head"><img src="' + esc(p.img || '') + '" alt=""><div><h3>' + esc(p.t) + '</h3>' +
      (p.r ? '<div class="cro-card"><div class="cro-rt">' + stars(p.r[0]) + ' ' + p.r[0].toFixed(1) + ' · ' + p.r[1] + ' reviews</div></div>' : '') + '</div></div>' +
      '<div class="cro-lbl">' + (p.v.length > 1 ? 'Choose size' : 'Quantity') + '</div>' + (p.v.length > 1 ? '<div class="cro-sizes">' + sizes + '</div>' : '') +
      '<div class="cro-sh-row"><span class="cro-qty"><button data-d="-1" aria-label="Decrease">−</button><span>' + sheet.q + '</span><button data-d="1" aria-label="Increase">+</button></span>' +
      '<button class="cro-btn" data-go' + (v[5] ? '' : ' disabled') + '>Add to cart · ' + inr(v[2] * sheet.q) + '</button></div>' +
      '<a class="cro-sh-link" href="' + localUrl(sheet.h) + '">View full product details</a>';
  }

  /* ---------- intercept add-to-cart / cart icons (capture phase, before theme) ---------- */
  function cardHandle(node) {
    var c = node.closest('[data-product-options]'); if (!c) return null;
    try { return JSON.parse(c.getAttribute('data-product-options')).handle; } catch (e) { var m = c.getAttribute('data-product-options').match(/"handle":"([^"]+)"/); return m && m[1]; }
  }
  function pageHandle() { var m = location.pathname.match(/\/products\/([^\/.]+)/); return m && m[1]; }
  function isQtyBtn(b) { return /minus|plus|quantity|qty/i.test((b.className || '') + ' ' + (b.getAttribute('data-action') || '') + ' ' + (b.name || '')) || /^[−\-+]$/.test((b.textContent || '').trim()); }
  function intercept() {
    window.addEventListener('click', function (e) {
      if (e.target.closest('.cro-cart,.cro-sheet,.cro-toggle,.cro-story')) {
        var ad = e.target.closest('[data-add]');
        if (ad && e.target.closest('.cro-cart')) { e.preventDefault(); var hh = ad.dataset.add; if (D.p[hh].v.length > 1) openSheet(hh); else add(hh, null, 1); }
        return;
      }
      var b = e.target.closest('a,button,input[type=submit],[role=button]'); if (!b) return;
      // our own cards / buttons
      if (b.dataset && b.dataset.add) { e.preventDefault(); var h0 = b.dataset.add; if (D.p[h0] && D.p[h0].v.length > 1) openSheet(h0); else add(h0, null, 1); return; }
      if (b.hasAttribute('data-sheet')) { e.preventDefault(); openSheet(b.getAttribute('data-sheet')); return; }
      // cart icons (header, bottom bar)
      var href = b.getAttribute('href') || '', opt = (b.getAttribute('data-drawer-options') || '') + (b.getAttribute('data-id') || '');
      if (/(^|\/)cart(\.html)?$/.test(href.split('?')[0]) || /mini_cart/.test(opt)) { e.preventDefault(); e.stopImmediatePropagation(); openCart(); return; }
      if (isQtyBtn(b) || b.closest('.t4s-swatch')) return;
      // quick shop on cards -> size sheet
      var txt = (b.textContent || '').trim().toLowerCase(), cls = (b.className || '') + ' ' + Object.keys(b.dataset || {}).join(' ');
      var hc = cardHandle(b);
      if (hc && (/quick ?shop|choose size|select size/.test(txt) || /quickshop|quick-shop|quickview/i.test(cls))) { e.preventDefault(); e.stopImmediatePropagation(); openSheet(hc); return; }
      // any add-to-cart / buy-now inside a cart form
      var form = b.closest('form[action*="cart/add"]');
      if (form && (b.type === 'submit' || /add to cart|buy|cart/i.test(txt + ' ' + cls))) {
        e.preventDefault(); e.stopImmediatePropagation();
        var h = hc || pageHandle(), idI = form.querySelector('[name="id"]'), qI = form.querySelector('[name="quantity"]');
        if (!idI && pageHandle()) { var mf = document.querySelector('form.t4s-form__product [name="id"]'); idI = mf; }
        if (!qI && pageHandle()) qI = document.querySelector('form.t4s-form__product [name="quantity"]');
        var vid = idI ? idI.value : null;
        if (hc && !vid && D.p[hc] && D.p[hc].v.length > 1) { openSheet(hc); return; }
        add(h, vid, qI ? parseInt(qI.value, 10) || 1 : 1);
      }
    }, true);
    window.addEventListener('submit', function (e) {
      var f = e.target; if (f.matches && f.matches('form[action*="cart/add"]')) e.preventDefault();
    }, true);
  }

  /* ---------- theme product cards: P1 P2 P4 P6 ---------- */
  function enhanceCards() {
    $$('.t4s-product[data-product-options]:not([data-cro])').forEach(function (card) {
      card.setAttribute('data-cro', '1');
      var o; try { o = JSON.parse(card.getAttribute('data-product-options')); } catch (e) { return; }
      var p = D.p[o.handle], inner = $('.t4s-product-inner', card), info = $('.t4s-product-info__inner', card), title = $('.t4s-product-title', card);
      var off = pct(o.price, o.compare_at_price);
      if (off && inner) inner.appendChild(el('<span class="cro-off">' + off + '% OFF</span>'));
      if (!p || !info) return;
      var ch = chips(o.handle, p);
      if (ch.length && title) title.parentNode.insertBefore(el('<div class="cro-chips">' + ch.map(function (c) { return '<span class="cro-chip ' + c[1] + '">' + c[0] + '</span>'; }).join('') + '</div>'), title);
      var v = cheapest(p), a = variantAmount(p, v);
      if (a && title) after(title, el('<div class="cro-size"><b>' + esc(p.v.length > 1 ? sizeName(v, p) + ' +' + (p.v.length - 1) + ' more' : a.label) + '</b> · ' + unitPrice(v[2], a) + '</div>'));
    });
    // P3 label: one consistent action
    $$('.t4s-product[data-cro] .t4s-product-btns a, .t4s-product[data-cro] .t4s-product-btns button').forEach(function (b) {
      if (/quick ?shop/i.test(b.textContent || '') && !b.dataset.croLabel) {
        b.dataset.croLabel = '1';
        var s = b.querySelector('span:not([class*=icon])') || b; if (s.childElementCount === 0) s.textContent = 'Choose size';
      }
    });
  }

  /* ---------- sitewide: H1 ---------- */
  function offerBar() {
    var five = Object.keys(D.p).some(function (h) { return D.p[h].v.some(function (v) { return /5\s*kg.*20%/i.test(v[1]); }); });
    var bar = el('<div class="cro-offer" role="region" aria-label="Offers"><div class="cro-offer-track">' +
      '<a class="cro-offer-item" href="/collections/all-products.html">🚚 <span><b>FREE delivery</b> on orders above ' + inr(FREE) + '</span></a>' +
      (five ? '<a class="cro-offer-item" href="/collections/rice.html">🌾 <span>Save <b>20%</b> on 5 kg family packs →</span></a>' : '<a class="cro-offer-item" href="/collections/best-selling.html">⭐ <span>Shop our <b>bestsellers</b> →</span></a>') +
      '</div></div>');
    var hdr = $('#shopify-section-header-inline') || $('header');
    var top = $('#shopify-section-top-bar');
    var ref = top || hdr;
    if (ref) ref.parentNode.insertBefore(bar, ref); else document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------- home: H2 H3 H4 H5 ---------- */
  function sectionByHeading(re) {
    return $$('main [id^="shopify-section"], #MainContent [id^="shopify-section"]').filter(function (s) {
      var h = s.querySelector('h1,h2,h3,.t4s-section-title'); return h && re.test(h.textContent);
    })[0];
  }
  function isHome() { return /^\/(index\.html)?$/.test(location.pathname); }
  function home() {
    var main = $('main') || $('#MainContent'); if (!main) return;
    var first = $$('[id^="shopify-section"]', main)[0];
    if (first) after(first, el('<div class="cro-trust">' +
      '<div>' + ICON.farm + '<span>Direct from 8,500+ farmers</span></div>' +
      '<div>' + ICON.leaf + '<span>Pesticide-free produce</span></div>' +
      '<div>' + ICON.truck + '<span>Free delivery above ' + inr(FREE) + '</span></div>' +
      '<div>' + ICON.lock + '<span>Secure payments</span></div></div>'));
    var np = sectionByHeading(/new products/i);
    var bestSec = el('<section class="cro-sec" id="cro-best"><div class="cro-sec-h"><div><h2>Bestsellers</h2><p>What Ueir families reorder most</p></div><a href="/collections/best-selling.html">View all ›</a></div><div class="cro-rail">' +
      D.best.filter(function (h) { return D.p[h]; }).slice(0, 10).map(function (h) { return miniCard(h); }).join('') +
      '<a class="cro-viewall" href="/collections/best-selling.html"><span>›</span>View all bestsellers</a></div></section>');
    if (np) {
      np.parentNode.insertBefore(bestSec, np);
      var grid = $('.t4s-products, .t4s-row.t4s-row-cols-2', np) || $('.t4s-row', np);
      if (grid) {
        var items = $$('.t4s-col-item', grid);
        items.slice(12).forEach(function (it) { it.classList.add('cro-hide'); });
        grid.classList.add('cro-gridrail');
        grid.appendChild(el('<div class="t4s-col-item"><a class="cro-viewall" href="/collections/all-products.html"><span>›</span>View all new products</a></div>'));
        $$('.t4s-col-item', grid).forEach(function (x) { x.style.removeProperty('display'); });
        var btns = $$('a,button', np).filter(function (x) { return /load more|view all|show more/i.test(x.textContent) && !x.closest('.cro-gridrail'); });
        btns.forEach(function (x) { x.classList.add('cro-hide'); });
        var head = np.querySelector('h1,h2,h3,.t4s-section-title');
        if (head && !np.querySelector('.cro-inline-all')) head.parentNode.appendChild(el('<div class="cro-inline-all" style="text-align:center;margin:-4px 0 12px"><a href="/collections/all-products.html" style="font:600 13px Poppins,sans-serif;color:#30a227;text-decoration:none">View all new products ›</a></div>'));
      }
    } else if (first) after(first.nextElementSibling || first, bestSec);
    // H4 reviews
    var good = D.reviews.filter(function (r) { return r.s >= 4 && r.b.length >= 15 && !/mistake|change|but /i.test(r.b); });
    if (good.length) {
      var rv = el('<section class="cro-sec cro-revs" id="cro-reviews-home"><div class="cro-sec-h"><div><h2>Loved by our customers</h2></div></div>' +
        '<div class="cro-agg">' + stars(D.stats.avg) + ' ' + D.stats.avg.toFixed(1) + '/5 <small>from ' + D.stats.count.toLocaleString('en-IN') + ' reviews on ' + D.stats.products + ' products</small></div>' +
        '<div class="cro-rail">' + good.slice(0, 8).map(function (r) {
          var p = D.p[r.p];
          return '<div class="cro-rv">' + stars(r.s) + (r.ti ? '<h4>' + esc(r.ti) + '</h4>' : '') + '<p>' + esc(r.b) + '</p><div class="who">' + esc(r.n) + (p ? ' · on <a href="' + localUrl(r.p) + '">' + esc(p.t.split('/')[0].trim()) + '</a>' : '') + '</div></div>';
        }).join('') + '</div></section>');
      var why = sectionByHeading(/why ueir/i);
      if (why) why.parentNode.insertBefore(rv, why); else if (np) after(np, rv);
    }
    // H5 countdown (ends at local midnight — replace with the real deal end date)
    var deals = sectionByHeading(/limited time deals/i);
    if (deals) {
      var h = deals.querySelector('h1,h2,h3,.t4s-section-title');
      var cd = el('<div class="cro-cd-wrap"><span class="cro-cd">⏱ Deal ends in <b data-cd>--</b></span></div>');
      var head2 = h.closest('.t4s-section-head, .t4s-top-heading, .t4s-container') || h.parentNode;
      after(h, cd);
      var tick = function () {
        var now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
        var s = Math.max(0, Math.floor((end - now) / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
        cd.querySelector('[data-cd]').textContent = (hh < 10 ? '0' : '') + hh + 'h : ' + (mm < 10 ? '0' : '') + mm + 'm : ' + (ss < 10 ? '0' : '') + ss + 's';
      };
      tick(); setInterval(tick, 1000);
    }
  }

  /* ---------- category pages: P5 ---------- */
  function headerBottom() {
    var h = $('#shopify-section-header-inline'); if (!h) return 0;
    var r = h.getBoundingClientRect(); return Math.max(0, Math.round(r.bottom));
  }
  function collection() {
    var bar = $('.t4s-collection-header'); if (!bar) return;
    var n = $$('.t4s-products .t4s-product[data-product-options], .t4s-row .t4s-product[data-product-options]').filter(function (c) { return !c.closest('.t4s-section-header,.cro-rail'); }).length;
    var f = $('.t4s-btn-filter', bar), sortBtn = $('.t4s-dropdown__sortby button, [data-dropdown-open], .t4s-dropdown__sortby', bar);
    if (f && n) f.parentNode.appendChild(el('<span class="cro-count">' + n + ' products</span>'));
    var tool = document.body.appendChild(el('<div class="cro-ptool"><button type="button" data-f>' + (f ? f.querySelector('svg').outerHTML : '') + 'Filter</button><span>' + n + ' products</span><button type="button" data-s>Sort ▾</button></div>'));
    tool.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      window.scrollTo({ top: bar.getBoundingClientRect().top + scrollY - headerBottom() - 10, behavior: 'smooth' });
      setTimeout(function () { (b.hasAttribute('data-f') ? f : sortBtn) && (b.hasAttribute('data-f') ? f : sortBtn).click(); }, 350);
    });
    var onScroll = function () {
      var past = bar.getBoundingClientRect().bottom < headerBottom();
      tool.style.top = headerBottom() + 'px'; tool.classList.toggle('show', past);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- product page: D1–D9 ---------- */
  function deliveryDate(days, workingOnly) {
    var d = new Date(), n = 0;
    while (n < days) { d.setDate(d.getDate() + 1); if (!workingOnly || d.getDay() !== 0) n++; }
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function pdp() {
    var h = pageHandle(), p = D.p[h]; if (!p) return;
    var main = $('.t4s-product__title'); if (!main) return;
    var mainSec = main.closest('[id^="shopify-section"]');
    // D5 rating under title
    if (p.r) {
      var rt = el('<a class="cro-prate" href="#cro-reviews">' + stars(p.r[0]) + '<b>' + p.r[0].toFixed(1) + '</b><u>' + p.r[1] + ' reviews</u></a>');
      after(main, rt);
      rt.addEventListener('click', function (e) { e.preventDefault(); goTo('cro-reviews'); var d = $('#cro-reviews details'); if (d) d.open = true; });
    }
    // D1 offers
    var priceBox = $('.t4s-product__price-review');
    var five = p.v.filter(function (v) { return /%\s*off/i.test(v[1]) && v[5]; })[0];
    var offers = ['<li><span>FREE delivery on orders above ' + inr(FREE) + '</span></li>'];
    if (five) offers.push('<li><span>Save ' + (five[1].match(/\d+%/) || [''])[0] + ' with the ' + esc(sizeName(five, p)) + ' pack (' + unitPrice(five[2], variantAmount(p, five)) + ')</span> <a data-pick="' + five[0] + '">Select</a></li>');
    var cmp = cheapest(p); if (cmp[3] > cmp[2]) offers.push('<li><span>Already ' + pct(cmp[2], cmp[3]) + '% below MRP on every size</span></li>');
    if (priceBox) {
      var of = after(priceBox, el('<div class="cro-offers"><h4>' + ICON.tag + 'Offers for you</h4><ul>' + offers.join('') + '</ul></div>'));
      of.addEventListener('click', function (e) {
        var a = e.target.closest('[data-pick]'); if (!a) return;
        var v = findV(h, a.dataset.pick), sw = $$('.t4s-swatch__item').filter(function (s) { return s.getAttribute('data-value') === v[1]; })[0];
        if (sw) { sw.click(); sw.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      });
    }
    // D3 per-unit price + best value on size buttons
    var bv = bestValueId(p);
    $$('.t4s-form__product .t4s-swatch__item, .t4s-swatch__item').forEach(function (sw) {
      if (sw.dataset.cro) return; var v = p.v.filter(function (x) { return x[1] === sw.getAttribute('data-value'); })[0]; if (!v) return;
      sw.dataset.cro = '1'; sw.classList.add('cro-swx');
      var a = variantAmount(p, v);
      sw.innerHTML = '<span>' + esc(sizeName(v, p)) + '</span><span class="cro-sw-p">' + inr(v[2]) + '</span>' + (a ? '<span class="cro-sw-u">' + unitPrice(v[2], a) + '</span>' : '') +
        (String(v[0]) === String(bv) ? '<span class="cro-sw-tag">Best value</span>' : '');
    });
    // D2 pincode check (delivery windows from the store's Delivery Information page)
    var btns = $$('.t4s-product-form__buttons, .t4s-product-form__submit').filter(function (b) { return !b.closest('.t4s-sticky-atc') && b.offsetParent !== null && b.getBoundingClientRect().height > 0; })[0];
    var anchor = $$('div,p').filter(function (x) { return /order now to get it/i.test(x.textContent) && x.children.length < 6 && x.textContent.length < 160; }).pop() || (btns && btns.closest('form'));
    if (anchor) {
      var pin = after(anchor, el('<div class="cro-pin"><h4>' + ICON.pin + 'Check delivery date</h4><form><input inputmode="numeric" maxlength="6" placeholder="Enter 6-digit pincode" aria-label="Pincode"><button>Check</button></form><div class="res" aria-live="polite"></div></div>'));
      try { var saved = localStorage.getItem('ueir_pin'); if (saved) pin.querySelector('input').value = saved; } catch (x) {}
      pin.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault(); var v = pin.querySelector('input').value.trim(), r = pin.querySelector('.res');
        if (!/^[1-9]\d{5}$/.test(v)) { r.className = 'res err'; r.textContent = 'Please enter a valid 6-digit pincode.'; return; }
        try { localStorage.setItem('ueir_pin', v); } catch (x) {}
        var tn = /^6[0-4]/.test(v);
        r.className = 'res';
        r.innerHTML = tn ? 'Delivery by <b>' + deliveryDate(3, true) + '</b> · Tamil Nadu orders arrive within 3 days.' :
          'Delivery between <b>' + deliveryDate(5, true) + '</b> and <b>' + deliveryDate(7, true) + '</b> · 5–7 working days.';
        r.innerHTML += '<br>' + (totals().sub + cheapest(p)[2] >= FREE ? 'This order qualifies for <b>FREE delivery</b>.' : 'FREE delivery on orders above ' + inr(FREE) + '.');
      });
    }
    // D4 trust strip right under the buttons (replaces the 3 small icons)
    var oldTrust = $('.t4s-pr_trust_seal');  // theme's trust image (icons + labels baked into one image)
    // the theme's own one-line free-delivery note is now inside the Offers box
    $$('p,div,span').filter(function (x) { var t = x.textContent.replace(/\s+/g, ' ').trim(); return /^unlock free delivery for orders above/i.test(t) && t.length < 80; }).forEach(function (x) { x.classList.add('cro-hide'); });
    var trust = el('<div class="cro-ptrust"><div>' + ICON.farm + 'Direct from farms</div><div>' + ICON.leaf + 'Pesticide-free</div><div>' + ICON.truck + 'Free delivery above ' + inr(FREE) + '</div><div>' + ICON.lock + 'Secure payment</div></div>');
    if (oldTrust) { oldTrust.classList.add('cro-hide'); oldTrust.parentNode.insertBefore(trust, oldTrust); }
    else if (btns) after(btns, trust);
    // D6 details accordions (product copy + store policies)
    var c = D.pdp[h] || {}, tabs = $('.t4s-product-tabs-wrapper');
    var acc = el('<div class="cro-acc" id="cro-details">' +
      (c.about ? '<details open><summary>About this product</summary><div class="c"><p>' + esc(c.about) + '</p></div></details>' : '') +
      (c.use ? '<details><summary>How to cook</summary><div class="c"><p>' + esc(c.use) + '</p></div></details>' : '') +
      (c['for'] ? '<details><summary>Perfect for</summary><div class="c"><p>' + esc(c['for']) + '</p></div></details>' : '') +
      '<details><summary>Delivery &amp; returns</summary><div class="c"><p><b>Tamil Nadu:</b> within 3 days. <b>Rest of India:</b> 5–7 working days. Delivery times exclude Sundays and public holidays.</p><p>FREE delivery on orders above ' + inr(FREE) + '. Packed in an unbreakable box, a tough carton sleeve and a sealed courier cover.</p><p>Items delivered damaged or different from what you ordered can be returned or replaced within 7 days, in their original packaging. Email <a href="mailto:care@ueirorganic.com">care@ueirorganic.com</a> on the day you receive them.</p></div></details>' +
      '<details><summary>FAQs</summary><div class="c"><dl><dt>Is delivery free?</dt><dd>Yes, on every order above ' + inr(FREE) + '.</dd><dt>How soon will my order arrive?</dt><dd>Within 3 days in Tamil Nadu and 5–7 working days elsewhere in India.</dd><dt>What if something arrives damaged?</dt><dd>Email us the same day; damaged or wrong items are eligible for return or replacement within 7 days.</dd><dt>Can I buy in bulk?</dt><dd>Yes, see <a href="/pages/bulk-order.html">Bulk Order</a> for larger quantities.</dd></dl></div></details></div>');
    var reviewsWidget = $('#judgeme_product_reviews') || $('.jdgm-review-widget');
    // D8 frequently bought together
    var fbtHs = [];
    $$('a[href*="/products/"]', mainSec).forEach(function (a) { var m = a.getAttribute('href').match(/products\/([^\/?#.]+)/); if (m && m[1] !== h && D.p[m[1]] && fbtHs.indexOf(m[1]) < 0 && cheapest(D.p[m[1]])[5]) fbtHs.push(m[1]); });
    $$('a[href*="/products/"]').forEach(function (a) { if (fbtHs.length >= 2) return; var m = a.getAttribute('href').match(/products\/([^\/?#.]+)/); if (m && m[1] !== h && D.p[m[1]] && fbtHs.indexOf(m[1]) < 0 && cheapest(D.p[m[1]])[5]) fbtHs.push(m[1]); });
    fbtHs = fbtHs.slice(0, 2);
    var fbt = null;
    if (fbtHs.length) {
      var items = [[h, null]].concat(fbtHs.map(function (x) { return [x, null]; }));
      fbt = el('<div class="cro-fbt" id="cro-fbt"><h3>Frequently bought together</h3><div class="imgs"></div><div class="list"></div><div class="tot"></div><button class="cro-btn" type="button" data-fbt>Add selected to cart</button></div>');
      var on = items.map(function () { return true; });
      var draw = function () {
        var sum = 0, mrp = 0, k = 0;
        $('.imgs', fbt).innerHTML = items.map(function (it, i) { return (i ? '<i>+</i>' : '') + '<img class="' + (on[i] ? '' : 'off') + '" src="' + esc(D.p[it[0]].img || '') + '" alt="">'; }).join('');
        $('.list', fbt).innerHTML = items.map(function (it, i) {
          var pp = D.p[it[0]], v = i === 0 ? (findV(h, ($('form.t4s-form__product [name="id"]') || {}).value) || cheapest(pp)) : cheapest(pp);
          it[1] = v[0]; if (on[i]) { sum += v[2]; mrp += Math.max(v[2], v[3]); k++; }
          return '<label><input type="checkbox" data-i="' + i + '"' + (on[i] ? ' checked' : '') + '><span>' + (i === 0 ? '<b>This item: </b>' : '') + esc(pp.t) + ' <span style="color:#6f6f6f">(' + esc(sizeName(v, pp)) + ')</span></span><span class="p">' + inr(v[2]) + '</span></label>';
        }).join('');
        $('.tot', fbt).innerHTML = '<span>Total for ' + k + ' item' + (k === 1 ? '' : 's') + (mrp > sum ? '<small>You save ' + inr(mrp - sum) + '</small>' : '') + '</span><span>' + inr(sum) + '</span>';
        $('[data-fbt]', fbt).textContent = k ? 'Add ' + k + ' item' + (k === 1 ? '' : 's') + ' to cart' : 'Select an item';
      };
      fbt.addEventListener('change', function (e) { var i = e.target.dataset.i; if (i != null) { on[+i] = e.target.checked; draw(); } });
      fbt.addEventListener('click', function (e) {
        if (!e.target.closest('[data-fbt]')) return; e.preventDefault(); e.stopPropagation();
        var c2 = cart(); items.forEach(function (it, i) { if (!on[i]) return; var hit = c2.filter(function (x) { return x.h === it[0] && String(x.v) === String(it[1]); })[0]; if (hit) hit.q++; else c2.push({ h: it[0], v: it[1], q: 1 }); });
        saveCart(c2); openCart(); toast('Bundle added to cart');
      });
      draw();
    }
    var rvSec = el('<section class="cro-rvsec" id="cro-reviews"><h3>Customer reviews</h3></section>');
    if (p.r) rvSec.appendChild(el('<div class="cro-prate" style="cursor:default">' + stars(p.r[0]) + '<b>' + p.r[0].toFixed(2) + ' out of 5</b><u style="text-decoration:none">· ' + p.r[1] + ' reviews</u></div>'));
    if (reviewsWidget) rvSec.appendChild(reviewsWidget);
    var host = tabs || (btns && btns.closest('.t4s-product__info-container, .t4s-product__info-wrapper, .t4s-col-item')) || mainSec;
    if (tabs) { tabs.parentNode.insertBefore(acc, tabs); if (fbt) after(acc, fbt); after(fbt || acc, rvSec); tabs.classList.add('cro-hide'); }
    else if (host) { host.appendChild(acc); if (fbt) host.appendChild(fbt); host.appendChild(rvSec); }
    // D7 sticky section tabs
    var nextSec = mainSec && mainSec.nextElementSibling;
    while (nextSec && (nextSec.offsetHeight < 80 || !/shopify-section/.test(nextSec.id || ''))) nextSec = nextSec.nextElementSibling;
    if (nextSec) nextSec.id = nextSec.id || 'cro-more';
    var links = [['cro-top', 'Overview'], ['cro-details', 'Details']];
    if (fbt) links.push(['cro-fbt', 'Bundle']);
    links.push(['cro-reviews', 'Reviews' + (p.r ? ' (' + p.r[1] + ')' : '')]);
    if (nextSec) links.push([nextSec.id, 'You may like']);
    if (mainSec) { var tAnchor = el('<span id="cro-top"></span>'); mainSec.insertBefore(tAnchor, mainSec.firstChild); }
    var nav = document.body.appendChild(el('<nav class="cro-subnav" aria-label="Product sections">' + links.map(function (l) { return '<a href="#' + l[0] + '" data-t="' + l[0] + '">' + l[1] + '</a>'; }).join('') + '</nav>'));
    nav.addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); goTo(a.dataset.t); });
    var trigger = btns || main;
    var spy = function () {
      var hb = headerBottom(); nav.style.top = hb + 'px';
      nav.classList.toggle('show', trigger.getBoundingClientRect().bottom < hb);
      var cur = links[0][0], line = hb + nav.offsetHeight + 30;
      links.forEach(function (l) { var t = document.getElementById(l[0]); if (t && t.getBoundingClientRect().top <= line) cur = l[0]; });
      $$('a', nav).forEach(function (a) { var is = a.dataset.t === cur; if (is && !a.classList.contains('on')) a.scrollIntoView({ block: 'nearest', inline: 'center' }); a.classList.toggle('on', is); });
    };
    addEventListener('scroll', spy, { passive: true }); spy(); setTimeout(spy, 800); setTimeout(spy, 2500);
    // D9 stories from the product gallery
    var media = $('.t4s-product__media-wrapper, .t4s-product__media, [data-product-single-media-group]');
    var imgs = [];
    $$('img', mainSec).forEach(function (im) {
      var s = im.getAttribute('data-master') || im.getAttribute('data-src') || im.currentSrc || im.getAttribute('src') || '';
      if (!s || /^data:/.test(s) || !/\/(files|products)\//.test(s) || im.closest('.t4s-swatch, a[href*="/products/"]')) return;
      s = s.replace(/[?&]width=\d+/, '').replace(/_\d+x\d*(\.)/, '$1');
      if (imgs.indexOf(s) < 0) imgs.push(s);
    });
    if (media && imgs.length > 1) {
      var mb = el('<button class="cro-story-btn" type="button" aria-label="Watch product story"><span style="background-image:url(\'' + imgs[0] + '\')"></span><em>Story</em></button>');
      var mw = media.closest('.t4s-product__media-wrapper') || media; mw.style.position = 'relative'; mw.appendChild(mb);
      mb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); story(h, imgs.slice(0, 6)); });
    }
  }
  function goTo(id) {
    var t = document.getElementById(id); if (!t) return;
    var nav = $('.cro-subnav'), off = headerBottom() + (nav ? nav.offsetHeight : 0) + 8;
    window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - off, behavior: 'smooth' });
  }
  function story(h, imgs) {
    var p = D.p[h], v = cheapest(p), i = 0, timer, dur = 4000;
    var s = document.body.appendChild(el('<div class="cro-story show" role="dialog" aria-label="Product story"><div class="frame"><img alt=""></div><div class="bars">' + imgs.map(function () { return '<i><b></b></i>'; }).join('') + '</div>' +
      '<div class="top"><img src="' + esc(p.img || imgs[0]) + '" alt=""><span>Ueir Organic</span><button class="cro-x" data-close aria-label="Close">×</button></div><div class="tap l"></div><div class="tap r"></div>' +
      '<div class="bot"><div class="i"><b>' + esc(p.t) + '</b><span>' + (p.v.length > 1 ? 'From ' : '') + inr(v[2]) + (p.r ? ' · ★ ' + p.r[0].toFixed(1) : '') + '</span></div><button class="cro-btn" data-sheet="' + h + '">Add to cart</button></div></div>'));
    document.documentElement.style.overflow = 'hidden'; document.documentElement.classList.add('cro-modal');
    var show = function (k) {
      i = k; if (i >= imgs.length) return close(); if (i < 0) i = 0;
      s.querySelector('.frame img').src = imgs[i];
      $$('.bars b', s).forEach(function (b, j) { b.style.transition = 'none'; b.style.width = j < i ? '100%' : '0%'; });
      var cur = $$('.bars b', s)[i]; requestAnimationFrame(function () { requestAnimationFrame(function () { cur.style.transition = 'width ' + dur + 'ms linear'; cur.style.width = '100%'; }); });
      clearTimeout(timer); timer = setTimeout(function () { show(i + 1); }, dur);
    };
    var close = function () { clearTimeout(timer); s.remove(); document.documentElement.style.overflow = ''; document.documentElement.classList.remove('cro-modal'); };
    s.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return close();
      if (e.target.closest('.tap.l')) return show(i - 1);
      if (e.target.closest('.tap.r')) return show(i + 1);
      if (e.target.closest('[data-sheet]')) { close(); }
    });
    show(0);
  }

  /* ---------- boot ---------- */
  function boot() {
    toggle();
    if (!ON) return;
    fetch('/cro/data.json').then(function (r) { return r.json(); }).then(function (data) {
      D = data; D.local = D.local || ['karuppu-kavuni-rice', 'millet-noodles-combo'];
      intercept(); updateCount();
      try { offerBar(); } catch (e) { console.warn('cro offer', e); }
      try { if (isHome()) home(); } catch (e) { console.warn('cro home', e); }
      try { if (/\/collections\//.test(location.pathname)) collection(); } catch (e) { console.warn('cro plp', e); }
      try { if (pageHandle()) pdp(); } catch (e) { console.warn('cro pdp', e); }
      enhanceCards();
      var mo = new MutationObserver(function () { clearTimeout(mo.t); mo.t = setTimeout(enhanceCards, 150); });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(enhanceCards, 1500); setTimeout(updateCount, 1500);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
