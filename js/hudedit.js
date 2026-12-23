/* HUD LAYOUT EDITOR.
   HUD LAYOUT button on the main menu and on the pause menu. Drag any HUD piece to move it, size it with the
   slider (or + / -), hide it, reset one piece or everything. Works with finger or mouse; on a keyboard the arrows
   nudge the selected piece (Shift = bigger steps), H hides, R resets it, Esc is DONE.
   The layout is kept per orientation (landscape / portrait) in localStorage as fractions of the screen, so it
   survives resizes and reloads. Pieces are moved with the CSS `translate` / `scale` properties, which stack on top of
   the transforms the HUD already uses. PAUSE can be moved and resized but never hidden, so a touch player can't lock
   themselves out of the menu. In the pause menu the game stays frozen behind the editor. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;

  var SUPPORTED = !!(window.CSS && CSS.supports && CSS.supports('translate', '1px 1px') && CSS.supports('scale', '1.2'));

  // key, label, selector. Round buttons exist twice (touch layer + desktop layer); only the visible copy counts.
  var DEFS = [
    { k: 'pause', n: 'PAUSE', s: '.va-hud .va-pause', keep: 1 },
    { k: 'view', n: 'VIEW', s: '.va-hud .va-viewchip:not(.va-emotechip)' },
    { k: 'emote', n: 'EMOTE', s: '.va-hud .va-emotechip' },
    { k: 'wave', n: 'WAVE', s: '.va-hud .va-wave' },
    { k: 'score', n: 'SCORE', s: '.va-hud .va-score' },
    { k: 'ammo', n: 'AMMO', s: '.va-hud .va-ammo' },
    { k: 'health', n: 'HEALTH', s: '.va-hud .va-health' },
    { k: 'wbar', n: 'WEAPONS', s: '.va-hud .va-wbar' },
    { k: 'toasts', n: 'ALERTS', s: '.va-hud .va-toasts' },
    { k: 'pets', n: 'PETS', s: '#vaPetHud' },
    { k: 'emotemenu', n: 'EMOTE MENU', s: '.va-hud .va-emotemenu' },
    { k: 'fire', n: 'FIRE', s: '.va-fire' },
    { k: 'aim', n: 'AIM', s: '.va-aim' },
    { k: 'jump', n: 'JUMP', s: '.va-jump' },
    { k: 'crouch', n: 'CROUCH', s: '.va-crouch' },
    { k: 'reload', n: 'RELOAD', s: '.va-reloadb' },
    { k: 'sw', n: 'SWITCH', s: '.va-sw' },
    { k: 'gren', n: 'GRENADE', s: '.va-gren' }
  ];
  var BYKEY = {};
  DEFS.forEach(function (d) { BYKEY[d.k] = d; });

  var model = {};            // key -> { x, y (fractions of the screen), s (scale), h (hidden) }
  var storeKey = '';
  var isOpen = false, from = 'home', selKey = null;
  var root = null, bar = null, grip = null, body = null, hintEl = null, chipBox = null, nameEl = null, slider = null, valEl = null;
  var hideBtn = null, resetOneBtn = null, resetAllBtn = null, doneBtn = null, foldBtn = null;
  var chips = [], samples = [], drag = null, bdrag = null, barPos = null, hintT = 0, armT = 0, rafT = 0;

  // ------------------------------------------------------------------ storage
  function orient() { return window.innerWidth >= window.innerHeight ? 'va_hud_l' : 'va_hud_p'; }
  function num(v, lo, hi, def) { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; }
  function load() {
    storeKey = orient();
    model = {};
    var raw = null;
    try { raw = window.localStorage.getItem(storeKey); } catch (e) { raw = null; }
    if (!raw) return;
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      for (var k in o) {
        var v = o[k];
        if (!BYKEY[k] || !v || typeof v !== 'object') continue;
        model[k] = { x: num(v.x, -1, 1, 0), y: num(v.y, -1, 1, 0), s: num(v.s, 0.5, 2, 1), h: v.h && !BYKEY[k].keep ? 1 : 0 };
      }
    } catch (e) { model = {}; }
  }
  function save() {
    var out = {}, n = 0;
    for (var k in model) {
      var m = model[k];
      if (!m.x && !m.y && m.s === 1 && !m.h) continue;
      out[k] = { x: Math.round(m.x * 10000) / 10000, y: Math.round(m.y * 10000) / 10000, s: Math.round(m.s * 100) / 100, h: m.h ? 1 : 0 };
      n++;
    }
    try {
      if (n) window.localStorage.setItem(storeKey, JSON.stringify(out));
      else window.localStorage.removeItem(storeKey);
    } catch (e) { /* storage blocked: the layout just lasts this session */ }
  }
  function mOf(k) { return model[k] || (model[k] = { x: 0, y: 0, s: 1, h: 0 }); }

  // ------------------------------------------------------------------ applying a layout
  function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function applyKey(d) {
    var m = model[d.k], W = window.innerWidth, H = window.innerHeight, nodes = qsa(d.s);
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute('data-hud') !== d.k) n.setAttribute('data-hud', d.k);
      if (m && (m.x || m.y)) n.style.translate = (Math.round(m.x * W * 10) / 10) + 'px ' + (Math.round(m.y * H * 10) / 10) + 'px';
      else if (n.style.translate) n.style.removeProperty('translate');
      if (m && m.s !== 1) n.style.scale = String(m.s);
      else if (n.style.scale) n.style.removeProperty('scale');
      n.classList.toggle('va-hud-hidden', !!(m && m.h && !d.keep));
    }
  }
  function apply() {
    if (orient() !== storeKey) load();
    DEFS.forEach(applyKey);
  }
  function visNode(d) {
    var nodes = qsa(d.s);
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return nodes[i];
    }
    return null;
  }
  function rectOf(d) { var n = visNode(d); return n ? n.getBoundingClientRect() : null; }
  // keep a piece fully on the screen (it may have been scaled up or the window may have shrunk)
  function clampDef(d) {
    var r = rectOf(d); if (!r) return;
    var W = window.innerWidth, H = window.innerHeight, dx = 0, dy = 0, pad = 2;
    if (r.width <= W - pad * 2) { if (r.left < pad) dx = pad - r.left; else if (r.right > W - pad) dx = W - pad - r.right; }
    if (r.height <= H - pad * 2) { if (r.top < pad) dy = pad - r.top; else if (r.bottom > H - pad) dy = H - pad - r.bottom; }
    if (!dx && !dy) return;
    var m = mOf(d.k);
    m.x = num(m.x + dx / W, -1, 1, 0); m.y = num(m.y + dy / H, -1, 1, 0);
    applyKey(d);
  }
  function clampAll() { DEFS.forEach(clampDef); }

  // ------------------------------------------------------------------ edit-mode scaffolding
  function addSamples() {
    var l = document.querySelector('.va-wave .l');
    if (l && !l.textContent.trim()) { l.textContent = '4 ENEMIES LEFT'; samples.push(function () { l.textContent = ''; }); }
    var t = document.querySelector('.va-toasts');
    if (t && !t.firstChild) {
      var s = document.createElement('div');
      s.className = 'va-toast'; s.style.animation = 'none'; s.style.opacity = '1';
      s.innerHTML = '<s style="background:#ffd23f"></s>ALERTS SHOW HERE';
      t.appendChild(s);
      samples.push(function () { if (s.parentNode) s.parentNode.removeChild(s); });
    }
  }
  function removeSamples() { while (samples.length) { try { samples.pop()(); } catch (e) { /* ignore */ } } }

  function el(tag, cls, parent, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }

  var STYLE = [
    /* the pieces themselves */
    '.va-hud-hidden{visibility:hidden !important;pointer-events:none !important}',
    '.va-hud .va-emotemenu{transform-origin:0 0}',
    '.va-hud .va-wave,.va-hud .va-wbar{transform-origin:0 50%}',
    '.va-hud .va-toasts{transform-origin:0 100%}',
    '.va-hud .va-health,#vaPetHud{transform-origin:0 100%}',
    '.va-hud .va-ammo,.va-hud .va-score{transform-origin:100% 0}',
    /* edit mode */
    'body.va-hudedit #ui .va-hud{opacity:1 !important;transition:none}',
    'body.va-hudedit.va-touch #ui .va-touch-layer{display:block}',
    'body.va-hudedit:not(.va-touch) #ui .va-desk{display:block}',
    'body.va-hudedit #ui .va-pause,body.va-hudedit #ui .va-viewchip{display:flex}',
    'body.va-hudedit #vaPetHud{display:flex !important;pointer-events:none !important}',
    'body.va-hudedit #vaPetHud>div{display:block !important;opacity:.9 !important}',
    'body.va-hudedit [data-hud]{outline:2px dashed rgba(255,255,255,.8);outline-offset:3px}',
    'body.va-hudedit [data-hud].va-he-sel{outline:3px solid #ffd23f;outline-offset:3px}',
    'body.va-hudedit .va-hud-hidden{visibility:visible !important;opacity:.28 !important}',
    /* overlay + toolbar */
    '.va-he{--navy:#14102b;--coral:#ff5d5d;--teal:#19d3c5;--sun:#ffd23f;--violet:#8a5cff;position:fixed;left:0;top:0;right:0;bottom:0;z-index:80;display:none;',
    'background:rgba(8,5,20,.4);touch-action:none;cursor:grab;font-family:Rajdhani,system-ui,sans-serif;color:#fff;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '.va-he.show{display:block}',
    '.va-he *{box-sizing:border-box;touch-action:manipulation}',
    '.va-he-bar{position:fixed;width:min(96vw,720px);padding:7px 9px 9px;background:rgba(20,16,43,.95);border:3px solid var(--violet);border-radius:16px;box-shadow:0 6px 0 rgba(0,0,0,.4);cursor:default}',
    '.va-he-head{display:flex;align-items:center;gap:8px}',
    '.va-he-grip{flex:1;min-height:34px;display:flex;align-items:center;gap:8px;cursor:grab;touch-action:none !important;font-family:Bungee,Impact,system-ui,sans-serif;font-size:14px;letter-spacing:.06em;color:var(--teal)}',
    '.va-he-grip i{font-style:normal;color:#a9a2d0;letter-spacing:-2px}',
    '.va-he button{min-height:34px;padding:0 12px;font-family:Bungee,Impact,system-ui,sans-serif;font-size:12px;color:#e9e5ff;background:#2b2450;border:3px solid var(--navy);border-radius:10px;cursor:pointer;',
    'box-shadow:0 0 0 2px rgba(255,255,255,.35),0 3px 0 rgba(0,0,0,.4)}',
    '.va-he button:active:not(:disabled){transform:translateY(2px);box-shadow:0 0 0 2px rgba(255,255,255,.35),0 1px 0 rgba(0,0,0,.4)}',
    '.va-he button:disabled{opacity:.4;cursor:default}',
    '.va-he button.done{color:var(--navy);background:linear-gradient(180deg,#ffe680,var(--sun));box-shadow:0 0 0 2px #fff,0 3px 0 #c98f00}',
    '.va-he button.warn{background:linear-gradient(180deg,#ff9a9a,var(--coral));color:var(--navy)}',
    '.va-he-fold{min-width:36px;padding:0 !important}',
    '.va-he-hint{margin:2px 0 6px;min-height:16px;font-weight:700;font-size:12px;letter-spacing:.04em;color:#a9a2d0}',
    '.va-he-hint.flash{color:var(--sun)}',
    '.va-he-chips{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}',
    '.va-he-chips button{min-height:28px;padding:0 9px;font-size:10px;border-radius:9px;border-width:2px}',
    '.va-he-chips button.on{color:var(--navy);background:linear-gradient(180deg,#ffe680,var(--sun));box-shadow:0 0 0 2px #fff,0 3px 0 #c98f00}',
    '.va-he-chips button.off{opacity:.55;text-decoration:line-through}',
    '.va-he-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}',
    '.va-he-row .nm{min-width:84px;font-family:Bungee,Impact,system-ui,sans-serif;font-size:12px;color:var(--sun)}',
    '.va-he-row .sz{flex:1 1 150px;min-width:120px;display:flex;align-items:center;gap:8px}',
    '.va-he-row .sz .va-range{flex:1;touch-action:none !important}',
    '.va-he-row .val{min-width:3.4em;text-align:right;font-family:Bungee,Impact,system-ui,sans-serif;font-size:12px;color:var(--sun)}',
    '.va-he-bar.fold .va-he-body{display:none}',
    '@media (max-height:480px){.va-he-hint{display:none}.va-he-bar{padding:4px 8px 6px}.va-he-grip,.va-he button{min-height:30px}.va-he-chips{gap:4px;margin:2px 0 4px}.va-he-chips button{min-height:24px;padding:0 7px;font-size:9px}.va-he-row{margin-top:2px}.va-he-row .va-range{height:30px}}'
  ].join('\n');

  (function injectStyle() {
    var st = document.createElement('style');
    st.textContent = STYLE;
    document.head.appendChild(st);
  })();

  function buildDom() {
    if (root) return;
    root = el('div', 'va-he', document.body);
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'HUD layout editor');
    bar = el('div', 'va-he-bar', root);
    var head = el('div', 'va-he-head', bar);
    grip = el('div', 'va-he-grip', head, '<i>\u22EE\u22EE</i>HUD LAYOUT');
    foldBtn = el('button', 'va-he-fold', head, '\u25BE'); foldBtn.type = 'button'; foldBtn.setAttribute('aria-label', 'Fold toolbar');
    doneBtn = el('button', 'done', head, 'DONE'); doneBtn.type = 'button';
    body = el('div', 'va-he-body', bar);
    hintEl = el('div', 'va-he-hint', body, '');
    chipBox = el('div', 'va-he-chips', body);
    var r1 = el('div', 'va-he-row', body);
    nameEl = el('span', 'nm', r1, 'TAP A PIECE');
    var sz = el('div', 'sz', r1);
    slider = el('input', 'va-range', sz);
    slider.type = 'range'; slider.min = '50'; slider.max = '200'; slider.step = '5'; slider.value = '100'; slider.setAttribute('aria-label', 'Piece size');
    valEl = el('span', 'val', sz, '100%');
    hideBtn = el('button', '', r1, 'HIDE'); hideBtn.type = 'button';
    resetOneBtn = el('button', '', r1, 'RESET PIECE'); resetOneBtn.type = 'button';
    resetAllBtn = el('button', 'warn', r1, 'RESET ALL'); resetAllBtn.type = 'button';

    // ---- stage: drag a piece
    root.addEventListener('pointerdown', function (e) {
      if (e.target !== root || e.button > 0) return;
      e.preventDefault();
      var d = hitTest(e.clientX, e.clientY);
      select(d ? d.k : null);
      if (!d) return;
      var m = mOf(d.k);
      drag = { k: d.k, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: m.x * window.innerWidth, oy: m.y * window.innerHeight };
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      root.style.cursor = 'grabbing';
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var W = window.innerWidth, H = window.innerHeight, m = mOf(drag.k), d = BYKEY[drag.k];
      m.x = num((drag.ox + e.clientX - drag.sx) / W, -1, 1, 0);
      m.y = num((drag.oy + e.clientY - drag.sy) / H, -1, 1, 0);
      applyKey(d); clampDef(d);
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag = null; root.style.cursor = ''; save();
    }
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);

    // ---- toolbar: drag it out of the way
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      bdrag = { id: e.pointerId, dx: e.clientX - bar.offsetLeft, dy: e.clientY - bar.offsetTop };
      try { grip.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    grip.addEventListener('pointermove', function (e) {
      if (!bdrag || e.pointerId !== bdrag.id) return;
      barPos = { x: e.clientX - bdrag.dx, y: e.clientY - bdrag.dy };
      placeBar();
    });
    function endBar(e) { if (bdrag && (!e || e.pointerId === bdrag.id)) bdrag = null; }
    grip.addEventListener('pointerup', endBar);
    grip.addEventListener('pointercancel', endBar);

    foldBtn.addEventListener('click', function () {
      var f = bar.classList.toggle('fold');
      foldBtn.textContent = f ? '\u25B4' : '\u25BE';
      placeBar();
    });
    doneBtn.addEventListener('click', close);
    slider.addEventListener('input', function () {
      if (!selKey) return;
      setScale(selKey, +slider.value / 100);
    });
    hideBtn.addEventListener('click', toggleHide);
    resetOneBtn.addEventListener('click', resetOne);
    resetAllBtn.addEventListener('click', function () {
      if (!resetAllBtn.getAttribute('data-armed')) {
        resetAllBtn.setAttribute('data-armed', '1'); resetAllBtn.textContent = 'TAP AGAIN';
        clearTimeout(armT);
        armT = setTimeout(disarm, 2500);
        return;
      }
      disarm(); resetAll();
    });
  }
  function disarm() { clearTimeout(armT); if (resetAllBtn) { resetAllBtn.removeAttribute('data-armed'); resetAllBtn.textContent = 'RESET ALL'; } }

  // ------------------------------------------------------------------ toolbar state
  function hitTest(x, y) {
    var best = null, bestA = Infinity;
    for (var i = 0; i < DEFS.length; i++) {
      var r = rectOf(DEFS[i]); if (!r) continue;
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) {
        var a = r.width * r.height;
        if (a < bestA) { bestA = a; best = DEFS[i]; }
      }
    }
    return best;
  }
  // after picking a piece from a chip, slide the toolbar off it so it can be dragged
  function avoid() {
    var d = selKey && BYKEY[selKey], r = d && rectOf(d); if (!r || !bar) return;
    var H = window.innerHeight, pad = 10, bh = bar.offsetHeight, br = bar.getBoundingClientRect();
    function clear(y) { return y + bh < r.top - pad || y > r.bottom + pad; }
    if (br.right < r.left - pad || br.left > r.right + pad || br.bottom < r.top - pad || br.top > r.bottom + pad) return;
    var cands = [8, H - bh - 8, (H - bh) / 2].filter(function (y) { return y >= 4 && y + bh <= H - 4 && clear(y); });
    if (!cands.length && !bar.classList.contains('fold')) {          // no room for the full toolbar: fold it
      bar.classList.add('fold'); foldBtn.textContent = '\u25B4';
      bh = bar.offsetHeight;
      cands = [8, H - bh - 8].filter(function (y) { return clear(y); });
    }
    if (!cands.length) return;
    cands.sort(function (a, b) { return Math.abs(a - br.top) - Math.abs(b - br.top); });
    barPos = { x: br.left, y: cands[0] };
    placeBar();
  }
  function select(k) {
    selKey = k && BYKEY[k] ? k : null;
    var all = qsa('[data-hud]');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('va-he-sel', all[i].getAttribute('data-hud') === selKey);
    refreshBar();
  }
  function refreshBar() {
    var d = selKey && BYKEY[selKey], m = d ? (model[selKey] || { s: 1, h: 0 }) : null;
    for (var i = 0; i < chips.length; i++) {
      var h = model[chips[i].k];
      chips[i].btn.classList.toggle('on', chips[i].k === selKey);
      chips[i].btn.classList.toggle('off', !!(h && h.h));
    }
    nameEl.textContent = d ? d.n : 'TAP A PIECE';
    slider.disabled = !d; resetOneBtn.disabled = !d; hideBtn.disabled = !d || !!d.keep;
    hideBtn.title = d && d.keep ? 'PAUSE always stays on screen' : '';
    var s = m ? m.s : 1;
    slider.value = String(Math.round(s * 100));
    slider.style.setProperty('--pct', (((s * 100) - 50) / 150 * 100) + '%');
    valEl.textContent = Math.round(s * 100) + '%';
    hideBtn.textContent = m && m.h ? 'SHOW' : 'HIDE';
  }
  function buildChips() {
    chipBox.innerHTML = ''; chips = [];
    DEFS.forEach(function (d) {
      if (!visNode(d)) return;           // not on this device / not built yet
      var b = el('button', '', chipBox, d.n); b.type = 'button';
      b.addEventListener('click', function () { select(d.k); avoid(); });
      chips.push({ k: d.k, btn: b });
    });
    refreshBar();
  }
  function say(t) {
    if (!hintEl) return;
    hintEl.textContent = t; hintEl.classList.add('flash');
    clearTimeout(hintT);
    hintT = setTimeout(defaultHint, 2200);
  }
  function defaultHint() {
    if (!hintEl) return;
    hintEl.classList.remove('flash');
    hintEl.textContent = document.body.classList.contains('va-touch')
      ? 'DRAG A PIECE TO MOVE IT \u00B7 TAP TO SELECT'
      : 'DRAG A PIECE \u00B7 ARROWS NUDGE \u00B7 +/- SIZE \u00B7 H HIDE \u00B7 R RESET \u00B7 ESC DONE';
  }
  function placeBar(reset) {
    if (!bar) return;
    var W = window.innerWidth, H = window.innerHeight, bw = bar.offsetWidth, bh = bar.offsetHeight, x, y;
    if (barPos && !reset) { x = barPos.x; y = barPos.y; }
    else { x = (W - bw) / 2; y = (H - bh) / 2; }
    x = Math.max(4, Math.min(W - bw - 4, x));
    y = Math.max(4, Math.min(H - bh - 4, y));
    if (barPos) { barPos.x = x; barPos.y = y; }
    bar.style.left = x + 'px'; bar.style.top = y + 'px';
  }

  // ------------------------------------------------------------------ edits
  function setScale(k, s) {
    var d = BYKEY[k]; if (!d) return;
    s = Math.round(num(s, 0.5, 2, 1) * 20) / 20;
    mOf(k).s = s;
    applyKey(d); clampDef(d); save(); refreshBar();
  }
  function nudge(dx, dy) {
    var d = selKey && BYKEY[selKey]; if (!d) return;
    var m = mOf(selKey);
    m.x = num(m.x + dx / window.innerWidth, -1, 1, 0); m.y = num(m.y + dy / window.innerHeight, -1, 1, 0);
    applyKey(d); clampDef(d); save();
  }
  function toggleHide() {
    var d = selKey && BYKEY[selKey]; if (!d) return;
    if (d.keep) { say('PAUSE ALWAYS STAYS ON SCREEN'); return; }
    var m = mOf(selKey); m.h = m.h ? 0 : 1;
    applyKey(d); save(); refreshBar();
    say(m.h ? d.n + ' HIDDEN (TAP IT TO BRING IT BACK)' : d.n + ' SHOWN');
  }
  function resetOne() {
    var d = selKey && BYKEY[selKey]; if (!d) return;
    delete model[selKey];
    applyKey(d); save(); refreshBar();
  }
  function resetAll() {
    model = {};
    DEFS.forEach(applyKey);
    save(); refreshBar();
    say('LAYOUT RESET');
  }

  function onKey(e) {
    if (!isOpen) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;           // leave browser shortcuts alone
    var c = e.code, step = e.shiftKey ? 10 : 1, handled = true;
    if (e.target === slider && c.indexOf('Arrow') === 0) { e.stopImmediatePropagation(); return; }
    if (c === 'Escape') close();
    else if (c === 'ArrowLeft') nudge(-step, 0);
    else if (c === 'ArrowRight') nudge(step, 0);
    else if (c === 'ArrowUp') nudge(0, -step);
    else if (c === 'ArrowDown') nudge(0, step);
    else if (c === 'Equal' || c === 'NumpadAdd') { if (selKey) setScale(selKey, mOf(selKey).s + 0.05); }
    else if (c === 'Minus' || c === 'NumpadSubtract') { if (selKey) setScale(selKey, mOf(selKey).s - 0.05); }
    else if (c === 'KeyH' || c === 'Delete' || c === 'Backspace') toggleHide();
    else if (c === 'KeyR') resetOne();
    else handled = false;
    if (handled) e.preventDefault();
    e.stopImmediatePropagation();                              // nothing reaches the game while editing
  }
  function onResize() {
    if (rafT) return;
    rafT = requestAnimationFrame(function () {
      rafT = 0;
      apply();
      if (isOpen) { clampAll(); placeBar(); buildChips(); }
      else clampAll();
    });
  }

  // ------------------------------------------------------------------ open / close
  function open(src) {
    if (isOpen) return;
    if (!SUPPORTED) { VA.bus.emit('toast', 'HUD LAYOUT NEEDS A NEWER BROWSER', '#ff5d5d'); return; }
    from = src === 'pause' ? 'pause' : 'home';
    try { if (VA.Emotes && VA.Emotes.close) VA.Emotes.close(); } catch (e) { /* ignore */ }
    try { if (VA.Emotes && VA.Emotes.build) VA.Emotes.build(); } catch (e) { /* ignore */ }
    try { if (VA.Pets && VA.Pets.ensureHud) VA.Pets.ensureHud(); } catch (e) { /* ignore */ }
    isOpen = true;
    if (VA.UI && VA.UI.showPanel) VA.UI.showPanel('');
    document.body.classList.add('va-hudedit');
    addSamples();
    buildDom();
    root.classList.add('show');
    apply();
    clampAll();
    bar.classList.remove('fold'); foldBtn.textContent = '\u25BE';
    defaultHint();
    buildChips();
    select(null);
    placeBar(true);
    window.addEventListener('keydown', onKey, true);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false; drag = null; bdrag = null;
    window.removeEventListener('keydown', onKey, true);
    disarm(); clearTimeout(hintT);
    save();
    select(null);
    root.classList.remove('show');
    removeSamples();
    document.body.classList.remove('va-hudedit');
    if (from === 'pause' && VA.state && VA.state.playing) { if (VA.UI && VA.UI.showPanel) VA.UI.showPanel('pause'); }
    else if (VA.UI && VA.UI.showMenu) VA.UI.showMenu();
    else if (VA.UI && VA.UI.showPanel) VA.UI.showPanel('home');
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    load();
    var tries = 0;
    (function wait() {
      if (document.querySelector('#ui .va-hud')) { apply(); return; }
      if (tries++ < 100) setTimeout(wait, 100);
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  VA.bus.on('start', function () { apply(); requestAnimationFrame(clampAll); });

  VA.HudEdit = {
    supported: SUPPORTED,
    open: open,
    close: close,
    apply: apply,
    isOpen: function () { return isOpen; },
    reset: resetAll,
    layout: function () { return JSON.parse(JSON.stringify(model)); }
  };
})();
