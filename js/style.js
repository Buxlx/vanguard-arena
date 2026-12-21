/* NOIR PLUSH grade: dark studio, desaturated, bone-white accents, bloodshot red.
   OFF by default: the bright, saturated look is the standard look of the game (gore.js turns it
   grim only while the Mimic is close). Press N to switch this permanent noir grade on or off. */
(function () {
  'use strict';
  var KEY = 'va_noir2', on = false;                  // new key: older saved choices no longer force the dark look
  try { if (localStorage.getItem(KEY) === '1') on = true; } catch (e) { /* storage unavailable */ }

  var css = document.createElement('style');
  css.textContent =
    /* world: desaturate, crush shadows, keep reds alive */
    'body.noir #game{filter:saturate(.22) contrast(1.28) brightness(.78) sepia(.14) hue-rotate(-14deg);}' +
    'body.noir #ui{filter:saturate(.3) contrast(1.08) brightness(.92) sepia(.2) hue-rotate(-14deg);}' +
    'body.noir,body.noir #boot{background:#0b0a0e !important;}' +
    /* UI palette: charcoal, bone white, blood red, dusty violet */
    'body.noir #ui{--navy:#0d0b10;--coral:#c4152f;--teal:#d9d3d6;--sun:#efe9ea;--violet:#6a4a78;}' +
    'body.noir #ui *{text-shadow:none;}' +
    'body.noir #ui .va-disp,body.noir #boot{letter-spacing:.12em;}' +
    /* studio vignette + fine grain */
    '#noirVig{position:fixed;inset:0;pointer-events:none;z-index:3;display:none;' +
      'background:radial-gradient(ellipse at 50% 55%,rgba(40,30,48,0) 35%,rgba(6,4,10,.55) 75%,rgba(2,1,4,.9) 100%);}' +
    '#noirGrain{position:fixed;inset:-50%;pointer-events:none;z-index:3;display:none;opacity:.09;mix-blend-mode:overlay;' +
      'background-image:url(GRAIN);animation:noirGrain .9s steps(6) infinite;}' +
    '@keyframes noirGrain{0%{transform:translate(0,0)}20%{transform:translate(-3%,2%)}40%{transform:translate(2%,-3%)}60%{transform:translate(-2%,-1%)}80%{transform:translate(3%,3%)}100%{transform:translate(0,0)}}' +
    'body.noir #noirVig,body.noir #noirGrain{display:block;}';

  function grainUrl() {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 96;
      var g = c.getContext('2d'), d = g.createImageData(96, 96);
      for (var i = 0; i < d.data.length; i += 4) { var v = (Math.random() * 255) | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      g.putImageData(d, 0, 0); return 'url(' + c.toDataURL() + ')';
    } catch (e) { return 'none'; }
  }
  css.textContent = css.textContent.replace('url(GRAIN)', grainUrl());
  document.head.appendChild(css);

  var vig = document.createElement('div'); vig.id = 'noirVig';
  var grain = document.createElement('div'); grain.id = 'noirGrain';
  document.body.appendChild(vig); document.body.appendChild(grain);

  /* darker fog and lighting, applied once the scene exists and re-applied on restart */
  var applied = false, saved = null;
  function tune() {
    var sc = window.VA && VA.scene; if (!sc || !window.THREE) return;
    if (!saved) {
      saved = { fog: sc.fog ? sc.fog.color.clone() : null, lights: [] };
      sc.traverse(function (o) { if (o.isLight) saved.lights.push([o, o.intensity]); });
    }
    if (sc.fog && saved.fog) sc.fog.color.set(on ? 0x2b2330 : saved.fog.getHex());
    saved.lights.forEach(function (p) { p[0].intensity = on ? p[1] * 0.9 : p[1]; });
    applied = true;
  }
  function apply() { document.body.classList.toggle('noir', on); tune(); }

  window.addEventListener('keydown', function (e) {
    if (e.code !== 'KeyN' || e.repeat) return;
    on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (err) { /* ignore */ }
    apply();
  });

  window.VA = window.VA || {};
  VA.Noir = { toggle: function () { on = !on; apply(); }, isOn: function () { return on; }, tune: tune };
  apply();
  if (VA.bus && VA.bus.on) VA.bus.on('start', function () { if (!applied) tune(); });
  var tries = 0, iv = setInterval(function () { tune(); if (applied || ++tries > 40) clearInterval(iv); }, 250);
})();
