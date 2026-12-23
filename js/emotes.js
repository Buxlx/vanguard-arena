/* EMOTES in the match.
   Press E (or tap EMOTE), then 1-6 or tap one. The camera swings round to the front and the character
   performs it: Wave, Bow, Clap, Cheer, Thumbs Up, Dance. Moving, shooting, aiming, jumping, ducking,
   reloading or taking a hit cancels it. Dance loops until you do something else.
   The poses live in player.js (procedural rig, plus Ara clips when the online character is loaded). */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var LIST = [
    { id: 'wave', label: 'Wave', icon: '\uD83D\uDC4B' },
    { id: 'bow', label: 'Bow', icon: '\uD83D\uDE47' },
    { id: 'clap', label: 'Clap', icon: '\uD83D\uDC4F' },
    { id: 'cheer', label: 'Cheer', icon: '\uD83C\uDF89' },
    { id: 'thumbs_up', label: 'Thumbs Up', icon: '\uD83D\uDC4D' },
    { id: 'dance_groove', label: 'Dance', icon: '\uD83D\uDC83' }
  ];
  var menu = null, isOpen = false;

  var css = document.createElement('style');
  css.textContent = [
    '.va-emotemenu{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;display:none;gap:8px;padding:10px;',
    'background:rgba(20,16,43,.82);border:3px solid #ffd23f;border-radius:20px;box-shadow:0 6px 0 rgba(0,0,0,.35);pointer-events:auto;z-index:6;max-width:96vw;flex-wrap:wrap;justify-content:center}',
    '.va-emotemenu.show,body.va-hudedit .va-emotemenu{display:flex}',
    '.va-emotemenu button{position:relative;width:clamp(58px,13vmin,84px);height:clamp(58px,13vmin,84px);border:0;border-radius:16px;cursor:pointer;',
    'background:linear-gradient(180deg,#fff3c4,#ffd23f);color:#14102b;font:800 clamp(9px,1.8vmin,12px)/1.1 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;',
    'touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-shadow:0 4px 0 rgba(0,0,0,.35)}',
    '.va-emotemenu button:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.35)}',
    '.va-emotemenu .ic{font-size:clamp(22px,5vmin,32px);line-height:1}',
    '.va-emotemenu .nm{position:absolute;top:3px;left:6px;font-size:10px;opacity:.55}',
    'body.va-emoting .va-cross{opacity:0 !important}'
  ].join('\n');
  document.head.appendChild(css);

  function ensure() {
    if (menu && menu.isConnected) return menu;
    var host = document.querySelector('#ui .va-hud') || document.body;
    menu = document.createElement('div');
    menu.className = 'va-emotemenu';
    menu.setAttribute('role', 'menu');
    LIST.forEach(function (e, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-emote', e.id);
      b.innerHTML = '<span class="nm">' + (i + 1) + '</span><span class="ic">' + e.icon + '</span><span>' + e.label + '</span>';
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); pick(i); });
      menu.appendChild(b);
    });
    host.appendChild(menu);
    if (VA.HudEdit && VA.HudEdit.apply) VA.HudEdit.apply();   // restore the player's saved HUD layout
    return menu;
  }
  function open() {
    if (!VA.state || !VA.state.playing || VA.state.paused) return;
    ensure().classList.add('show'); isOpen = true;
  }
  function close() { if (menu) menu.classList.remove('show'); isOpen = false; }
  function toggle() { if (isOpen) close(); else open(); }
  function pick(i) {
    var e = LIST[i]; if (!e) return false;
    close();
    var P = VA.Player, ok = !!(P && P.emote && P.emote(e.id));
    if (!ok && VA.state && VA.state.playing && !VA.state.paused) VA.bus.emit('toast', 'STAND STILL TO EMOTE', '#ffd23f');
    return ok;
  }

  VA.bus.on('emote', function (id) { document.body.classList.toggle('va-emoting', !!id); });
  VA.bus.on('start', function () { close(); document.body.classList.remove('va-emoting'); });
  VA.bus.on('gameover', function () { close(); document.body.classList.remove('va-emoting'); });
  VA.Emotes = { build: ensure, list: LIST, open: open, close: close, toggle: toggle, isOpen: function () { return isOpen; }, pick: pick };
})();
