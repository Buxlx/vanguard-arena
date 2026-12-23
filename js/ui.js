/* Vanguard Arena UI: HUD, menus, keyboard / mouse / touch input. Classic script, attaches VA.UI. */
(function () {
  'use strict';
  var VA = window.VA;
  var UI = VA.UI = {};

  var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  var els = { crouchBtns: [] };
  var root, canvas;
  var keys = {};
  var locked = false;
  var dragging = false, dragId = null; // mouse drag fallback
  var lockRefused = false;
  var dmgTimer = 0, dmgAngle = 0, dmgDirX = 0, dmgDirZ = 0;
  var hitTimer = 0, vignetteAlpha = 0;
  var popPool = [], popIdx = 0;
  var lastHealth = 150, maxHealth = 150;
  var stickR = 56, prevLocked = false, stamp = 0, settingsFrom = 'home';
  var panels = {}, setCtl = [], toasts = [], chips = {}, chipTimer = 0, chipLast = 0;
  var rafOn = false;
  var comboN = 0, comboLeft = 0, COMBO_WINDOW = 3.5;

  var CSS = [
    '#ui{--navy:#14102b;--coral:#ff5d5d;--teal:#19d3c5;--sun:#ffd23f;--violet:#8a5cff;',
    '--disp:Bungee,Impact,system-ui,sans-serif;--body:Rajdhani,system-ui,sans-serif;',
    '--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);',
    'font-family:var(--body);color:#fff;touch-action:none;-webkit-tap-highlight-color:transparent;overflow:hidden}',
    '#ui *{box-sizing:border-box;-webkit-user-select:none;user-select:none;touch-action:none}',
    '#ui .va-hud{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s}',
    '#ui.playing .va-hud{opacity:1}',
    '#ui .va-disp{font-family:var(--disp);letter-spacing:.04em;text-shadow:0 3px 0 var(--navy),0 0 12px rgba(20,16,43,.8)}',
    /* top */
    '.va-top{position:absolute;left:0;right:0;top:calc(var(--st) + 8px);display:flex;justify-content:space-between;align-items:flex-start;padding:0 calc(var(--sr) + 14px) 0 calc(var(--sl) + 14px)}',
    '.va-wave{position:absolute;left:50%;top:0;transform:translateX(-50%);text-align:center;white-space:nowrap;display:flex;flex-direction:column;align-items:center;gap:5px}',
    '.va-wave .t{font-size:clamp(13px,2.8vmin,22px);color:#fff;background:linear-gradient(180deg,#2f55e0,#1b2f9a);border:3px solid #0d1a5c;border-radius:14px;box-shadow:0 0 0 2px rgba(120,220,255,.75),0 4px 0 rgba(0,0,0,.35);padding:2px 26px;letter-spacing:.06em}',
    '.va-wave .t em{font-style:normal;color:#35e0ff}',
    '.va-wave .w{font-size:clamp(15px,3.4vmin,26px);color:#35e0ff;background:linear-gradient(180deg,#2f55e0,#1b2f9a);border:3px solid #0d1a5c;border-radius:14px;box-shadow:0 0 0 2px rgba(120,220,255,.75),0 4px 0 rgba(0,0,0,.35);padding:2px 26px}',
    '.va-wave .l{font-weight:700;font-size:clamp(11px,2.2vmin,16px);color:#fff;letter-spacing:.06em;background:linear-gradient(180deg,#2a49c8,#182a8a);border:2px solid #0d1a5c;border-radius:999px;box-shadow:0 0 0 2px rgba(120,220,255,.55);padding:1px 16px;text-shadow:none}',
    '.va-score{margin-left:auto;text-align:right}',
    '.va-score .k{font-weight:700;font-size:clamp(11px,2.2vmin,15px);letter-spacing:.2em;color:#c9c2ee;text-shadow:0 2px 0 var(--navy)}',
    '.va-score .v{font-size:clamp(22px,5.4vmin,42px);color:#fff}',
    /* health */
    '.va-health{position:absolute;left:calc(var(--sl) + 14px);bottom:calc(var(--sb) + 14px);width:min(36vw,280px)}',
    '.va-health .k b{font-weight:700;font-family:var(--body);font-size:1.35em;color:#fff;letter-spacing:.02em}',
    '.va-health .k{font-family:var(--disp);font-size:clamp(11px,2.4vmin,16px);color:var(--teal);display:flex;justify-content:space-between;margin-bottom:3px;text-shadow:0 2px 0 var(--navy)}',
    '.va-bar{height:clamp(14px,3vmin,22px);background:rgba(20,16,43,.82);border:3px solid var(--navy);border-radius:12px;overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.85),0 4px 0 rgba(0,0,0,.35);position:relative}',
    '.va-bar i{display:block;height:100%;width:100%;background:linear-gradient(180deg,#8dff9a,#2fd45a);transition:width .15s,background .2s;border-radius:8px}',
    '.va-bar.mid i{background:linear-gradient(180deg,#ffe380,var(--sun))}',
    '.va-bar.low i{background:linear-gradient(180deg,#ff8f8f,var(--coral))}',
    '.va-bar.low{animation:vaPulse .55s infinite alternate}',
    '.va-bar.low i{animation:vaFlash .55s infinite alternate}',
    '@keyframes vaFlash{to{filter:brightness(1.4)}}',
    '@keyframes vaPulse{to{box-shadow:0 0 0 2px var(--coral),0 0 18px var(--coral)}}',
    /* ammo */
    '.va-ammo{position:absolute;right:calc(var(--sr) + 14px);top:calc(var(--st) + 92px);text-align:right}',
    '.va-ammo .wn{font-family:var(--disp);font-size:clamp(11px,2.4vmin,16px);color:var(--violet);text-shadow:0 2px 0 var(--navy);-webkit-text-stroke:0}',
    '.va-ammo .wn{color:#b79bff}',
    '.va-ammo .n{font-family:var(--disp);font-size:clamp(28px,7vmin,54px);line-height:1;color:var(--sun)}',
    '.va-ammo .n small{font-size:.5em;color:#c9c2ee;margin-left:4px}',
    '.va-ammo.empty .n{color:var(--coral)}',
    '.va-reload{font-family:var(--disp);font-size:clamp(12px,2.6vmin,18px);color:var(--coral);height:1.3em;opacity:0;text-shadow:0 2px 0 var(--navy)}',
    '.va-reload.on{opacity:1;animation:vaBlink .5s infinite alternate}',
    '@keyframes vaBlink{to{opacity:.35}}',
    /* crosshair */
    '.va-cross{position:absolute;left:50%;top:50%;width:0;height:0}',
    '.va-cross b{position:absolute;background:#fff;border-radius:2px;box-shadow:0 0 0 2px rgba(20,16,43,.85)}',
    '.va-cross .a{left:-1px;top:-15px;width:3px;height:9px}.va-cross .b{left:-1px;top:6px;width:3px;height:9px}',
    '.va-cross .c{top:-1px;left:-15px;height:3px;width:9px}.va-cross .d{top:-1px;left:6px;height:3px;width:9px}',
    '.va-cross .dot{left:-2px;top:-2px;width:4px;height:4px;border-radius:50%}',
    '.va-hit{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0;transform:scale(1)}',
    '.va-hit u{position:absolute;width:11px;height:4px;background:#fff;border-radius:2px;box-shadow:0 0 0 2px rgba(20,16,43,.85);left:-5px;top:-2px;text-decoration:none}',
    '.va-hit u:nth-child(1){transform:rotate(45deg) translate(15px,0)}.va-hit u:nth-child(2){transform:rotate(135deg) translate(15px,0)}',
    '.va-hit u:nth-child(3){transform:rotate(225deg) translate(15px,0)}.va-hit u:nth-child(4){transform:rotate(315deg) translate(15px,0)}',
    '.va-hit.kill u{background:var(--coral);width:15px;height:5px}',
    '.va-hit.go{animation:vaHit .22s ease-out}',
    '@keyframes vaHit{0%{opacity:1;transform:scale(.7)}100%{opacity:0;transform:scale(1.35)}}',
    /* damage */
    '.va-vig{position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(255,40,60,0) 45%,rgba(255,40,60,.55) 85%,rgba(200,0,30,.85) 100%)}',
    '.va-vig.low{animation:vaLow 1s infinite alternate}',
    '@keyframes vaLow{from{opacity:.0}to{opacity:.35}}',
    '.va-arrow{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0;transition:opacity .25s}',
    '.va-arrow.on{opacity:1;transition:none}',
    '.va-arrow i{position:absolute;left:-22px;top:-34vmin;width:0;height:0;border-left:22px solid transparent;border-right:22px solid transparent;border-bottom:38px solid var(--coral);filter:drop-shadow(0 0 8px rgba(255,60,60,.9)) drop-shadow(0 3px 0 var(--navy))}',
    '.va-arrow{transform-origin:0 0}',
    /* popups */
    '.va-pop{position:absolute;left:0;top:0;font-family:var(--disp);font-size:clamp(18px,4.4vmin,32px);color:var(--sun);opacity:0;pointer-events:none;white-space:nowrap;text-shadow:0 3px 0 var(--navy),0 0 10px rgba(255,210,63,.7);will-change:transform,opacity}',
    '.va-pop.go{animation:vaPop .9s ease-out forwards}',
    '@keyframes vaPop{0%{opacity:0;transform:translate(var(--px),var(--py)) translate(-50%,-50%) scale(.4)}15%{opacity:1;transform:translate(var(--px),var(--py)) translate(-50%,-50%) scale(1.25)}100%{opacity:0;transform:translate(var(--px),calc(var(--py) - 90px)) translate(-50%,-50%) scale(1)}}',
    /* panels */
    '.va-panel{position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:auto;overflow:auto;padding:calc(var(--st) + 12px) calc(var(--sr) + 14px) calc(var(--sb) + 12px) calc(var(--sl) + 14px);background:radial-gradient(ellipse at 50% 30%,rgba(138,92,255,.28),rgba(20,16,43,.78) 70%),rgba(20,16,43,.5);touch-action:pan-y}',
    '#ui .va-panel,#ui .va-panel *{touch-action:pan-y}',
    '#ui .va-panel button{touch-action:manipulation}',
    '#ui .va-panel input.va-range{touch-action:none}',
    '.va-panel.show{display:flex}',
    '.va-card{position:relative;z-index:1;margin:auto;width:min(94vw,640px);text-align:center;display:flex;flex-direction:column;align-items:center;gap:clamp(8px,2vh,18px)}',
    '.va-title{font-family:var(--disp);font-size:clamp(34px,10.5vmin,84px);line-height:.95;color:var(--sun);text-shadow:0 5px 0 var(--coral),0 10px 0 var(--navy),0 0 30px rgba(255,210,63,.45);transform:rotate(-2deg)}',
    '.va-title span{display:block;color:var(--teal);text-shadow:0 5px 0 var(--violet),0 10px 0 var(--navy),0 0 30px rgba(25,211,197,.45)}',
    '.va-sub{font-weight:700;letter-spacing:.35em;font-size:clamp(12px,2.6vmin,18px);color:#cfc8f5;text-transform:uppercase}',
    '.va-btn{pointer-events:auto;cursor:pointer;font-family:var(--disp);font-size:clamp(22px,5.5vmin,36px);color:var(--navy);background:linear-gradient(180deg,#ffe680,var(--sun));border:4px solid var(--navy);border-radius:18px;padding:.45em 1.8em;box-shadow:0 0 0 3px #fff,0 8px 0 #c98f00,0 14px 24px rgba(0,0,0,.45);transition:transform .08s,box-shadow .08s;touch-action:manipulation}',
    '.va-btn:hover{filter:brightness(1.08)}',
    '.va-btn:active{transform:translateY(6px);box-shadow:0 0 0 3px #fff,0 2px 0 #c98f00,0 6px 12px rgba(0,0,0,.45)}',
    '.va-btn.coral{background:linear-gradient(180deg,#ff9a9a,var(--coral));box-shadow:0 0 0 3px #fff,0 8px 0 #b32b3a,0 14px 24px rgba(0,0,0,.45)}',
    '.va-btn.coral:active{box-shadow:0 0 0 3px #fff,0 2px 0 #b32b3a,0 6px 12px rgba(0,0,0,.45)}',
    '.va-ctrl{width:100%;background:rgba(20,16,43,.78);border:3px solid var(--violet);border-radius:16px;padding:10px 14px;text-align:left;box-shadow:0 6px 0 rgba(0,0,0,.35)}',
    '.va-ctrl h3{margin:0 0 6px;font-family:var(--disp);font-weight:400;font-size:clamp(12px,2.6vmin,16px);color:var(--teal);letter-spacing:.08em}',
    '.va-ctrl ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 16px}',
    '.va-ctrl li{font-weight:700;font-size:clamp(13px,2.8vmin,18px);color:#e9e5ff;display:flex;align-items:center;gap:8px}',
    '.va-ctrl kbd{font-family:var(--disp);font-size:.8em;background:var(--sun);color:var(--navy);border-radius:6px;padding:1px 7px;min-width:1.8em;text-align:center;box-shadow:0 2px 0 #c98f00}',
    '.va-stats{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}',
    '.va-stat{background:rgba(20,16,43,.85);border:3px solid var(--teal);border-radius:14px;padding:8px 18px;min-width:120px}',
    '.va-stat.best{border-color:var(--sun)}',
    '.va-stat .k{font-weight:700;letter-spacing:.2em;font-size:12px;color:#c9c2ee}',
    '.va-stat .v{font-family:var(--disp);font-size:clamp(24px,6vmin,40px);color:#fff}',
    '.va-new{font-family:var(--disp);color:var(--sun);font-size:clamp(14px,3vmin,22px);animation:vaBlink .5s infinite alternate;height:1.2em}',
    '.va-over-t{font-family:var(--disp);font-size:clamp(34px,10vmin,76px);color:var(--coral);text-shadow:0 5px 0 var(--navy),0 0 30px rgba(255,93,93,.5)}',
    '.va-note{font-weight:500;font-size:13px;color:#a9a2d0;min-height:1em}',
    /* v2: shield, chips, toasts, pause, settings */
    '.va-chips{display:flex;gap:6px;margin-bottom:5px;flex-wrap:wrap}',
    '.va-chip{display:none;align-items:center;gap:4px;font-family:var(--disp);font-size:clamp(11px,2.3vmin,15px);padding:2px 9px 2px 5px;border-radius:999px;border:3px solid var(--navy);box-shadow:0 0 0 2px rgba(255,255,255,.85);color:var(--navy)}',
    '.va-chip.on{display:inline-flex}.va-chip svg{width:1.3em;height:1.3em;display:block}',
    '.va-chip.regen{background:linear-gradient(180deg,#9dffb0,#35d56b)}.va-chip.boost{background:linear-gradient(180deg,#8ffcf3,var(--teal))}',
    '.va-shield{display:none;position:relative;margin-bottom:5px;height:clamp(11px,2.2vmin,15px);border-radius:10px}',
    '.va-shield.on{display:block}',
    '.va-shield i{background:linear-gradient(180deg,#8fd0ff,#3a8dff)!important}',
    '.va-shield em{position:absolute;inset:0;font-style:normal;font-family:var(--disp);font-size:clamp(8px,1.7vmin,11px);line-height:clamp(5px,1.4vmin,9px);text-align:center;color:#fff;text-shadow:0 1px 0 var(--navy);display:flex;align-items:center;justify-content:center}',
    '.va-toasts{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sb) + 96px);display:flex;flex-direction:column-reverse;align-items:center;gap:6px;pointer-events:none;width:max-content;max-width:60vw}',
    '.va-toast{display:flex;align-items:center;gap:8px;font-family:var(--disp);font-size:clamp(13px,2.8vmin,19px);padding:5px 14px 5px 9px;background:rgba(20,16,43,.88);border:3px solid var(--navy);border-radius:999px;box-shadow:0 0 0 2px rgba(255,255,255,.85);animation:vaToast 1.6s ease-out forwards;white-space:nowrap}',
    '.va-toast s{display:block;width:.9em;height:.9em;border-radius:50%;border:2px solid #fff;text-decoration:none}',
    '@keyframes vaToast{0%{opacity:0;transform:translateY(12px) scale(.8)}10%{opacity:1;transform:translateY(0) scale(1.06)}20%{transform:scale(1)}75%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}',
    '.va-pause{position:absolute;z-index:3;pointer-events:auto;left:calc(var(--sl) + 14px);top:calc(var(--st) + 8px);width:clamp(40px,8vmin,52px);height:clamp(40px,8vmin,52px);border-radius:50%;border:3px solid var(--navy);background:linear-gradient(180deg,#cdb8ff,var(--violet));box-shadow:0 0 0 2px rgba(255,255,255,.85),0 4px 0 rgba(0,0,0,.4);display:none;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:0;touch-action:manipulation}',
    '#ui.playing .va-pause{display:flex}.va-pause b{display:block;width:6px;height:40%;background:var(--navy);border-radius:2px}',
    '.va-pause:active{transform:translateY(3px)}',
    '.va-viewchip{position:absolute;z-index:4;pointer-events:auto;left:calc(var(--sl) + 14px);top:calc(var(--st) + 68px);min-width:clamp(40px,8vmin,52px);height:30px;padding:0 10px;border-radius:999px;border:3px solid var(--navy);background:linear-gradient(180deg,#9ff5ec,var(--teal));color:var(--navy);font-family:var(--disp);font-size:13px;line-height:1;box-shadow:0 0 0 2px rgba(255,255,255,.85),0 3px 0 rgba(0,0,0,.4);display:none;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation;opacity:var(--to);transform:scale(var(--ts));transform-origin:top left}',
    '#ui.playing .va-viewchip{display:flex}.va-viewchip:active{transform:scale(var(--ts)) translateY(3px)}',
    '.va-top{padding-left:calc(var(--sl) + 14px + clamp(40px,8vmin,52px) + 8px)}',
    '.va-btn.sm{font-size:clamp(15px,3.6vmin,22px);padding:.5em 1.1em;border-radius:14px;box-shadow:0 0 0 3px #fff,0 6px 0 var(--sh,#c98f00),0 10px 18px rgba(0,0,0,.4)}',
    '.va-btn.sm:active{box-shadow:0 0 0 3px #fff,0 1px 0 var(--sh,#c98f00),0 4px 8px rgba(0,0,0,.4)}',
    '.va-btn.teal{--sh:#0a8f86;background:linear-gradient(180deg,#8ffcf3,var(--teal))}.va-btn.violet{--sh:#4b2fb0;color:#fff;background:linear-gradient(180deg,#b79bff,var(--violet))}',
    '.va-btn.coral.sm{--sh:#b32b3a}',
    '.va-row{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;align-items:center}',
    '.va-col{display:flex;flex-direction:column;gap:14px;align-items:center;width:100%}',
    '.va-hd{font-family:var(--disp);font-size:clamp(30px,8vmin,60px);color:var(--teal);text-shadow:0 5px 0 var(--violet),0 10px 0 var(--navy),0 0 30px rgba(25,211,197,.4)}',
    '.va-hd.pz{color:var(--sun);text-shadow:0 5px 0 var(--coral),0 10px 0 var(--navy)}',
    '.va-set{width:100%;background:rgba(20,16,43,.82);border:3px solid var(--violet);border-radius:16px;padding:6px 14px;text-align:left;box-shadow:0 6px 0 rgba(0,0,0,.35)}',
    '.va-s{padding:9px 0;border-bottom:2px dashed rgba(138,92,255,.4)}.va-s:last-child{border-bottom:0}',
    '.va-s .t{display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700;font-size:clamp(15px,3vmin,19px);color:#e9e5ff;min-height:34px}',
    '.va-s .t span.v{font-family:var(--disp);font-size:.85em;color:var(--sun);min-width:3.5em;text-align:right}',
    '.va-s .h{font-weight:500;font-size:12px;color:#a9a2d0;margin-top:2px}',
    '.va-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:34px;background:transparent;margin:0;cursor:pointer;outline:none}',
    '.va-range::-webkit-slider-runnable-track{box-sizing:border-box;height:20px;border-radius:10px;border:3px solid var(--navy);background:linear-gradient(90deg,var(--teal) var(--pct,50%),#2b2450 var(--pct,50%));box-shadow:0 0 0 2px rgba(255,255,255,.8)}',
    '.va-range::-webkit-slider-thumb{-webkit-appearance:none;box-sizing:border-box;width:32px;height:32px;margin-top:-9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff0a8,var(--sun));border:4px solid var(--navy);box-shadow:0 0 0 2px #fff,0 4px 0 rgba(0,0,0,.4)}',
    '.va-range::-moz-range-track{box-sizing:border-box;height:20px;border-radius:10px;border:3px solid var(--navy);background:linear-gradient(90deg,var(--teal) var(--pct,50%),#2b2450 var(--pct,50%));box-shadow:0 0 0 2px rgba(255,255,255,.8)}',
    '.va-range::-moz-range-thumb{box-sizing:border-box;width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff0a8,var(--sun));border:4px solid var(--navy);box-shadow:0 0 0 2px #fff,0 4px 0 rgba(0,0,0,.4)}',
    '.va-range:focus-visible::-webkit-slider-thumb{outline:3px solid #fff}',
    '.va-seg{display:flex;gap:6px;margin-top:4px}',
    '.va-seg button{flex:1;min-height:44px;font-family:var(--disp);font-size:clamp(12px,2.8vmin,16px);color:#e9e5ff;background:#2b2450;border:3px solid var(--navy);border-radius:12px;box-shadow:0 0 0 2px rgba(255,255,255,.35),0 4px 0 rgba(0,0,0,.4);cursor:pointer;padding:0 6px}',
    '.va-seg button.on{color:var(--navy);background:linear-gradient(180deg,#ffe680,var(--sun));box-shadow:0 0 0 2px #fff,0 4px 0 #c98f00}',
    '.va-sw2{min-width:84px;min-height:44px;font-family:var(--disp);font-size:15px;border-radius:999px;border:3px solid var(--navy);cursor:pointer;color:#e9e5ff;background:#2b2450;box-shadow:0 0 0 2px rgba(255,255,255,.35),0 4px 0 rgba(0,0,0,.4);padding:0 14px}',
    '.va-sw2.on{color:var(--navy);background:linear-gradient(180deg,#8ffcf3,var(--teal));box-shadow:0 0 0 2px #fff,0 4px 0 #0a8f86}',
    '.va-best{font-weight:700;letter-spacing:.2em;font-size:clamp(12px,2.6vmin,16px);color:var(--sun);text-shadow:0 2px 0 var(--navy)}',
    /* touch */
    '.va-touch-layer{position:absolute;inset:0;pointer-events:none;display:none}',
    'body.va-touch #ui.playing .va-touch-layer{display:block}',
    /* fallback look: hide the system cursor during play when pointer lock failed */
    'body.va-fallback-look #game,body.va-fallback-look #ui{cursor:none}',
    'body.va-fallback-look #ui.playing #game,body.va-fallback-look #ui.playing{cursor:none}',
    '.va-zone{position:absolute;top:0;bottom:0;pointer-events:auto}',
    '.va-zone.l{left:0;width:45%}.va-zone.r{right:0;width:55%}',
    '.va-stick{position:absolute;opacity:var(--to);width:calc(132px * var(--ts));height:calc(132px * var(--ts));margin:calc(-66px * var(--ts)) 0 0 calc(-66px * var(--ts));border-radius:50%;border:4px solid rgba(25,211,197,.85);background:rgba(25,211,197,.14);display:none;pointer-events:none}',
    '.va-stick.on{display:block}',
    '.va-stick i{position:absolute;left:50%;top:50%;width:calc(62px * var(--ts));height:calc(62px * var(--ts));margin:calc(-31px * var(--ts)) 0 0 calc(-31px * var(--ts));border-radius:50%;background:radial-gradient(circle at 35% 30%,#8ffcf3,var(--teal));border:3px solid var(--navy);box-shadow:0 4px 0 rgba(0,0,0,.35)}',
    '.va-hintL{position:absolute;left:calc(var(--sl) + 18px);bottom:calc(var(--sb) + 80px);font-family:var(--disp);font-size:11px;letter-spacing:.1em;color:rgba(255,255,255,.28);pointer-events:none}',
    '.va-tb{position:absolute;pointer-events:auto;border-radius:50%;border:4px solid var(--navy);color:var(--navy);font-family:var(--disp);display:flex;align-items:center;justify-content:center;text-align:center;line-height:1;box-shadow:0 0 0 3px rgba(255,255,255,.9),0 6px 0 rgba(0,0,0,.4);opacity:var(--to);transition:transform .06s,opacity .06s;padding:0;cursor:pointer}',
    /* desktop: same round-button cluster as touch, no weapon bar / grenade chips */
    '.va-desk{position:absolute;inset:0;pointer-events:none;display:none}',
    'body:not(.va-touch) #ui.playing .va-desk{display:block}',
    'body:not(.va-touch) .va-wbar{display:none}',
    'body:not(.va-touch) .va-gr{display:none}',
    '.va-tb.press{transform:scale(.9);opacity:1;filter:brightness(1.15)}',
    '.va-fire{width:var(--fs);height:var(--fs);right:calc(var(--sr) + 18px);bottom:calc(var(--sb) + 22px);font-size:calc(var(--fs) * .21);background:radial-gradient(circle at 35% 30%,#ffb0b0,var(--coral))}',
    '.va-jump{width:var(--bs);height:var(--bs);right:calc(var(--cx) + var(--fs) / 2 + 8px);bottom:calc(var(--cy) - var(--fs) * .18 - var(--bs) / 2);font-size:calc(var(--bs) * .2);background:radial-gradient(circle at 35% 30%,#fff0a8,var(--sun))}',
    '.va-gren{width:var(--bs);height:var(--bs);right:calc(var(--cx) + var(--fs) / 2 + var(--bs) + 16px);bottom:calc(var(--cy) - var(--fs) * .18 - var(--bs) / 2);font-size:calc(var(--bs) * .2);background:radial-gradient(circle at 35% 30%,#fff,var(--gc,#ff9a3c))}',
    '.va-gren em{position:absolute;right:-6px;top:-6px;min-width:1.7em;height:1.7em;padding:0 .3em;border-radius:999px;background:var(--navy);color:#fff;font-style:normal;font-size:.85em;display:flex;align-items:center;justify-content:center;border:2px solid #fff;pointer-events:none}',
    '.va-aim{width:var(--bs);height:var(--bs);right:calc(var(--cx) + (var(--fs) / 2 + var(--bs) / 2 + 8px) * .7071 - var(--bs) / 2);bottom:calc(var(--cy) + (var(--fs) / 2 + var(--bs) / 2 + 8px) * .7071 - var(--bs) / 2);font-size:calc(var(--bs) * .24);background:radial-gradient(circle at 35% 30%,#f2f8ff,#7db8ff)}',
    '.va-reloadb{width:var(--bs2);height:var(--bs2);right:calc(var(--cx) - var(--bs2) / 2);bottom:calc(var(--cy) + var(--fs) / 2 + 8px);font-size:calc(var(--bs2) * .21);background:radial-gradient(circle at 35% 30%,#8ffcf3,var(--teal))}',
    '.va-crouch{width:var(--bs);height:var(--bs);right:calc(var(--cx) + var(--fs) / 2 + var(--bs) * 2 + 24px);bottom:calc(var(--cy) - var(--fs) * .18 - var(--bs) / 2);font-size:calc(var(--bs) * .19);background:radial-gradient(circle at 35% 30%,#ffd9f0,#ff7fc8)}',
    '.va-crouch.on{box-shadow:0 0 0 3px var(--sun),0 6px 0 rgba(0,0,0,.4);filter:brightness(1.12)}',
    '.va-emotechip{top:calc(var(--st) + 104px);background:linear-gradient(180deg,#ffe29a,var(--sun))}',
    '.va-sw{width:var(--bs2);height:var(--bs2);right:calc(var(--cx) + var(--fs) / 2 + var(--bs) + 16px + var(--bs) / 2 - var(--bs2) / 2);bottom:calc(var(--cy) - var(--fs) * .18 + var(--bs) / 2 + 8px);font-size:calc(var(--bs2) * .19);background:radial-gradient(circle at 35% 30%,#cdb8ff,var(--violet))}',
    '#ui{--ts:1;--to:.85;--fs:calc(clamp(84px,20vmin,128px) * var(--ts));--bs:calc(clamp(56px,13vmin,84px) * var(--ts));--bs2:calc(clamp(48px,11vmin,70px) * var(--ts));--cx:calc(var(--sr) + 18px + var(--fs) / 2);--cy:calc(var(--sb) + 22px + var(--fs) / 2)}',
    /* v3: weapon bar, grenades, scope, banner */
    '.va-wbar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sb) + 12px);width:min(40vw,520px);display:flex;gap:4px}',
    '.va-ws{flex:1 1 0;min-width:0;text-align:center;padding:3px 2px 4px;border:3px solid var(--navy);border-radius:10px;background:rgba(20,16,43,.78);box-shadow:0 0 0 2px rgba(255,255,255,.3);color:#cfc8f5;font-family:var(--disp);line-height:1.05;opacity:.8}',
    '.va-ws b{display:block;font-size:clamp(10px,2vmin,13px);color:var(--sun);font-weight:400}',
    '.va-ws span{display:block;font-size:clamp(7px,1.5vmin,10px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.va-ws .ab{display:none}',
    '.va-ws.on{background:linear-gradient(180deg,#ffe680,var(--sun));color:var(--navy);box-shadow:0 0 0 2px #fff,0 0 14px rgba(255,210,63,.7);opacity:1;transform:translateY(-4px)}',
    '.va-ws.on b{color:var(--coral)}',
    'body.va-touch .va-wbar{bottom:auto;top:calc(var(--st) + 52px);width:min(66vw,300px);pointer-events:auto;z-index:3}',
    'body.va-touch .va-ammo{z-index:3;pointer-events:none}',
    'body.va-touch .va-ws .fu{display:none}body.va-touch .va-ws .ab{display:block}',
    '.va-gr{display:flex;gap:5px;justify-content:flex-end;margin-top:4px}',
    'body.va-touch .va-gr{pointer-events:auto}',
    '.va-g{display:flex;align-items:center;gap:4px;padding:1px 8px 1px 4px;border-radius:999px;border:3px solid var(--navy);background:rgba(20,16,43,.8);font-family:var(--disp);font-size:clamp(10px,2.1vmin,14px);color:#cfc8f5;opacity:.65}',
    '.va-g s{display:block;width:.95em;height:.95em;border-radius:50%;border:2px solid #fff;text-decoration:none}',
    '.va-g.on{opacity:1;color:#fff;box-shadow:0 0 0 2px #fff;background:rgba(20,16,43,.95)}',
    '.va-g.zero{opacity:.35}',
    '.va-scope{position:absolute;inset:0;display:none;pointer-events:none;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) 33vmin,#05030f 33.6vmin)}',
    '.va-scope.on{display:block}',
    '.va-scope:before,.va-scope:after{content:"";position:absolute;background:rgba(20,16,43,.9)}',
    '.va-scope:before{left:50%;top:calc(50% - 33vmin);width:2px;height:66vmin;margin-left:-1px}',
    '.va-scope:after{top:50%;left:calc(50% - 33vmin);height:2px;width:66vmin;margin-top:-1px}',
    '.va-scope i{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:var(--coral);box-shadow:0 0 6px var(--coral);z-index:1}',
    '.va-hud.scoped .va-cross{opacity:0}',
    '.va-banner{position:absolute;left:0;right:0;top:calc(var(--st) + 22%);text-align:center;opacity:0;pointer-events:none}',
    '.va-banner.go{animation:vaBan 2.6s ease-out forwards}',
    '.va-banner .a{font-family:var(--disp);font-size:clamp(30px,9vmin,70px);color:#fff;text-shadow:0 5px 0 var(--navy),0 0 24px rgba(0,0,0,.6)}',
    '.va-banner .b{display:inline-block;margin-top:6px;font-family:var(--disp);font-size:clamp(13px,3.2vmin,22px);letter-spacing:.12em;color:var(--navy);padding:3px 18px;border-radius:999px;border:3px solid var(--navy);box-shadow:0 0 0 2px #fff;background:var(--bc,var(--teal))}',
    '.va-banner.boss .a{color:var(--coral);animation:vaBlink .25s infinite alternate}',
    '@keyframes vaBan{0%{opacity:0;transform:scale(1.5)}12%{opacity:1;transform:scale(1)}78%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}',
    /* v3: home */
    '.va-card.wide{width:min(96vw,1000px)}',
    '.va-title.sm{font-size:clamp(28px,8vmin,64px)}',
    /* moody lit backdrop for the operator-select / lobby screen only */
    '.va-lobby{background:radial-gradient(ellipse at 50% 120%,transparent 40%,rgba(0,0,0,.55) 100%),radial-gradient(ellipse at 50% 14%,rgba(45,180,255,.22),rgba(8,6,20,.95) 60%),#07061499}',
    '.va-lobby:before,.va-lobby:after{content:"";position:fixed;z-index:0;top:-30%;width:42%;height:180%;pointer-events:none;opacity:.65;background:linear-gradient(100deg,transparent 44%,rgba(120,195,255,.4) 49%,rgba(120,195,255,.1) 54%,transparent 60%)}',
    '.va-lobby:before{left:-10%;transform:rotate(9deg)}',
    '.va-lobby:after{right:-10%;left:auto;transform:rotate(-9deg);background:linear-gradient(80deg,transparent 44%,rgba(255,93,93,.3) 49%,rgba(255,93,93,.08) 54%,transparent 60%)}',
    '.va-sec{align-self:stretch;text-align:left;font-family:var(--disp);font-size:clamp(12px,2.6vmin,16px);letter-spacing:.14em;color:var(--teal);text-shadow:0 2px 0 var(--navy);margin-bottom:-4px}',
    '.va-snap{align-self:stretch;display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:8px 8px 14px;margin:0 -8px;-webkit-overflow-scrolling:touch;scrollbar-width:none}',
    '.va-snap::-webkit-scrollbar{display:none}',
    '#ui .va-panel .va-snap,#ui .va-panel .va-snap *{touch-action:pan-x pan-y}',
    '.va-mc,.va-oc{position:relative;flex:0 0 min(64vw,230px);scroll-snap-align:center;text-align:center;cursor:pointer;color:#fff;font-family:var(--body);background:rgba(20,16,43,.82);border:4px solid var(--navy);border-radius:18px;box-shadow:0 0 0 2px rgba(255,255,255,.28),0 6px 0 rgba(0,0,0,.4);padding:10px 10px 12px;transition:transform .12s,box-shadow .12s;outline:none}',
    '.va-mc{flex-basis:min(62vw,230px)}',
    '.va-mc.sel,.va-oc.sel{transform:translateY(-4px) scale(1.03);border-color:#fff;box-shadow:0 0 0 3px var(--c,var(--sun)),0 0 26px var(--c,var(--sun)),0 8px 0 rgba(0,0,0,.4);background:linear-gradient(180deg,rgba(20,16,43,.9),rgba(20,16,43,.82) 60%,var(--cd,rgba(138,92,255,.4)))}',
    '.va-mc:focus-visible,.va-oc:focus-visible{outline:3px solid #fff}',
    '.va-mc.sel:after,.va-oc.sel:after{content:"";position:absolute;right:-8px;top:-10px;width:26px;height:26px;border-radius:50%;border:3px solid var(--navy);background:var(--sun) url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 20 20\'><path d=\'M4 10.5l4 4 8-9\' fill=\'none\' stroke=\'%2314102b\' stroke-width=\'3.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/></svg>") center/80% no-repeat;box-shadow:0 0 0 2px #fff}',
    '.va-mc .ic{width:38px;height:38px;margin:0 auto 2px;display:block}',
    '.va-mc h4,.va-oc h4{margin:0;font-family:var(--disp);font-weight:400;font-size:clamp(16px,3.4vmin,22px);color:var(--c,var(--sun));text-shadow:0 3px 0 var(--navy)}',
    '.va-mc p{margin:4px 0 6px;font-weight:600;font-size:clamp(13px,2.6vmin,16px);color:#d9d3f7;line-height:1.15}',
    '.va-mc .x{display:inline-block;font-family:var(--disp);font-size:12px;color:var(--navy);background:var(--c,var(--sun));border-radius:999px;padding:1px 10px;border:2px solid var(--navy)}',
    '.va-oc{background:linear-gradient(180deg,rgba(8,7,20,.95),rgba(20,16,43,.88) 72%)}',
    '.va-oc.sel{background:linear-gradient(180deg,rgba(8,7,20,.95),rgba(20,16,43,.82) 60%,var(--cd,rgba(138,92,255,.4)))}',
    '.va-oc.sel:before{content:"";position:absolute;left:14px;right:14px;top:-2px;height:3px;z-index:2;background:linear-gradient(90deg,transparent,var(--c,var(--sun)),transparent);box-shadow:0 0 10px var(--c,var(--sun))}',
    '.va-oc .fig{position:relative;height:clamp(130px,26vh,230px);display:flex;align-items:flex-end;justify-content:center;margin-bottom:2px}',
    '.va-oc .fig:before{content:"";position:absolute;left:-10%;right:-10%;bottom:-6px;top:35%;z-index:-1;opacity:.48;filter:blur(3px);background:radial-gradient(ellipse at 50% 100%,var(--c,var(--sun)) 0%,transparent 72%)}',
    '.va-oc .fig svg{height:100%;width:auto;display:block;overflow:visible;filter:drop-shadow(0 0 10px rgba(0,0,0,.5))}',
    '.va-oc.sel .fig svg,.va-oc.sel .fig canvas{animation:vaBob 1.4s ease-in-out infinite alternate}',
    '.va-oc .fig canvas{filter:drop-shadow(0 0 10px rgba(0,0,0,.5))}',
    '@keyframes vaBob{from{transform:translateY(0)}to{transform:translateY(-5px)}}',
    '.va-oc h4{letter-spacing:.05em;font-size:clamp(18px,3.8vmin,26px)}',
    '.va-oc .role{font-weight:700;font-size:clamp(11px,2.2vmin,14px);letter-spacing:.22em;color:var(--teal);margin:1px 0 6px;text-transform:uppercase}',
    '.va-st{display:flex;align-items:center;gap:6px;margin:3px 0;font-family:var(--disp);font-size:10px;color:#cfc8f5;text-align:left}',
    '.va-st span{flex:0 0 3.2em}',
    '.va-st div{flex:1;height:9px;border-radius:6px;background:#2b2450;border:2px solid var(--navy);overflow:hidden}',
    '.va-st i{display:block;height:100%;border-radius:4px}',
    '.va-oc .perk{margin-top:6px;font-family:var(--disp);font-size:clamp(10px,2vmin,12px);color:var(--sun);line-height:1.15}',
    '.va-oc .desc{margin-top:3px;font-weight:600;font-size:clamp(12px,2.3vmin,14px);color:#bdb6e3;line-height:1.15}',
    /* v4: one big actual full-body figure on stage, instead of a small figure inside a busy card */
    '.va-stage{position:relative;align-self:stretch;display:flex;align-items:stretch;gap:16px;min-height:min(54vh,420px);margin-bottom:4px}',
    '.va-stage .stage-fig{position:relative;flex:1 1 56%;display:flex;align-items:flex-end;justify-content:center;min-width:0;cursor:grab;touch-action:pan-y}',
    '.va-stage .stage-fig.dragging{cursor:grabbing}',
    '.va-stage .stage-fig:before{content:"";position:absolute;left:4%;right:4%;bottom:0;top:18%;z-index:-1;opacity:.55;filter:blur(6px);background:radial-gradient(ellipse at 50% 100%,var(--c,var(--sun)) 0%,transparent 70%)}',
    '.va-stage .stage-fig canvas{height:100%;width:100%;display:block;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55))}',
    '.va-stage .stage-info{flex:0 0 min(38%,230px);display:flex;flex-direction:column;justify-content:center;text-align:left;padding:10px 6px}',
    '.va-stage .stage-name{margin:0;font-family:var(--disp);font-weight:400;font-size:clamp(22px,5vmin,34px);color:var(--c,var(--sun));text-shadow:0 3px 0 var(--navy)}',
    '.va-stage .stage-role{font-weight:700;font-size:clamp(12px,2.4vmin,15px);letter-spacing:.22em;color:var(--teal);margin:2px 0 10px;text-transform:uppercase}',
    '.va-stage .stage-perk{margin-top:8px;font-family:var(--disp);font-size:clamp(11px,2.2vmin,13px);color:var(--sun)}',
    '.va-stage .stage-desc{margin-top:4px;font-weight:600;font-size:clamp(12px,2.4vmin,15px);color:#bdb6e3;line-height:1.3}',
    '@media (max-width:640px){.va-stage{flex-direction:column;min-height:min(60vh,520px)}.va-stage .stage-info{flex:0 0 auto;text-align:center;align-items:center}.va-stage .stage-fig{flex:1 1 auto}}',
    '.va-opstrip{gap:8px}',
    '.va-op-pill{position:relative;flex:0 0 auto;min-width:92px;scroll-snap-align:center;text-align:center;cursor:pointer;color:#fff;font-family:var(--body);background:rgba(20,16,43,.82);border:3px solid var(--navy);border-radius:14px;box-shadow:0 0 0 2px rgba(255,255,255,.22),0 4px 0 rgba(0,0,0,.4);padding:8px 12px;transition:transform .12s,box-shadow .12s;outline:none}',
    '.va-op-pill.sel{transform:translateY(-3px);border-color:#fff;box-shadow:0 0 0 3px var(--c,var(--sun)),0 0 18px var(--c,var(--sun)),0 6px 0 rgba(0,0,0,.4);background:linear-gradient(180deg,rgba(20,16,43,.9),var(--cd,rgba(138,92,255,.4)))}',
    '.va-op-pill:focus-visible{outline:3px solid #fff}',
    '.va-op-pill h4{margin:0;font-family:var(--disp);font-weight:400;font-size:clamp(13px,2.6vmin,16px);color:var(--c,var(--sun));text-shadow:0 2px 0 var(--navy)}',
    '.va-op-pill .role{font-weight:700;font-size:10px;letter-spacing:.14em;color:#cfc8f5;text-transform:uppercase;margin-top:2px}',
    '.va-emotes{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:2px 0 12px}',
    '.va-emote-btn{cursor:pointer;color:#fff;font-family:var(--body);font-weight:700;font-size:12px;letter-spacing:.04em;background:rgba(20,16,43,.82);border:2px solid var(--navy);border-radius:10px;padding:7px 13px;transition:transform .1s,background .1s;outline:none}',
    '.va-emote-btn:hover,.va-emote-btn:focus-visible{background:rgba(138,92,255,.4);border-color:#fff}',
    '.va-emote-btn:active{transform:translateY(1px) scale(.97)}',
    '.va-playbar{position:sticky;bottom:0;z-index:2;align-self:stretch;display:flex;gap:12px;flex-wrap:wrap;justify-content:center;align-items:center;padding:10px 0 4px;background:linear-gradient(0deg,rgba(20,16,43,.95) 55%,rgba(20,16,43,0))}',
    '.va-hint{font-weight:500;font-size:12px;color:#a9a2d0;margin-top:3px}',
    '.va-hint.warn{color:var(--sun);font-weight:700}',
    '@media (min-width:900px){.va-snap{justify-content:center;overflow:visible}.va-mc,.va-oc{flex:1 1 0;max-width:230px}}',
    '@media (max-height:480px){.va-oc .fig{height:112px}.va-title{font-size:clamp(26px,9vh,48px)}}',
    '@media (orientation:portrait){#ui{--fs:calc(clamp(84px,24vw,120px) * var(--ts));--bs:calc(clamp(56px,16vw,80px) * var(--ts));--bs2:calc(clamp(48px,14vw,66px) * var(--ts))}',
    '.va-health{width:min(46vw,260px)}}',
    '@media (max-height:420px){.va-card{gap:6px}.va-title{font-size:clamp(28px,12vh,60px)}.va-ctrl{padding:6px 10px}}',
    '.va-combo{position:absolute;left:calc(var(--sl) + 14px);top:calc(var(--st) + 108px);width:min(30vw,150px);font-family:var(--disp);font-size:clamp(12px,2.6vmin,17px);color:var(--sun);text-shadow:0 2px 0 var(--navy);opacity:0;transition:opacity .2s;pointer-events:none}',
    '.va-combo.on{opacity:1}.va-combo.hot{color:var(--coral)}',
    '.va-combo .cb{height:8px;margin-top:3px;border-radius:6px;border:2px solid var(--navy);background:rgba(20,16,43,.82);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.55)}',
    '.va-combo .cb i{display:block;height:100%;width:100%;background:linear-gradient(90deg,var(--teal),var(--sun),var(--coral));transform-origin:left}',
    '.va-callout{position:absolute;left:50%;top:23%;transform:translateX(-50%);font-family:var(--disp);font-size:clamp(22px,6vmin,44px);color:var(--sun);text-shadow:0 4px 0 var(--navy),0 0 20px rgba(255,210,63,.6);opacity:0;pointer-events:none;white-space:nowrap}',
    '.va-callout.go{animation:vaCall .8s ease-out forwards}',
    '@keyframes vaCall{0%{opacity:0;transform:translateX(-50%) scale(.5) rotate(-4deg)}15%{opacity:1;transform:translateX(-50%) scale(1.2) rotate(-3deg)}30%{transform:translateX(-50%) scale(1) rotate(-2deg)}75%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-20px) scale(1) rotate(-2deg)}}',
    '.va-fear{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;pointer-events:none;background:rgba(8,5,20,.74);font-family:var(--disp);font-size:clamp(40px,13vmin,112px);color:var(--coral);text-shadow:3px 0 #ff2d55,-3px 0 #19d3c5,0 6px 0 var(--navy);letter-spacing:.04em;animation:vaFear .42s steps(2,end) forwards}',
    '@keyframes vaFear{0%{opacity:0;transform:translateX(-10px) scale(1.08)}20%{opacity:1;transform:translateX(7px) scale(1)}45%{transform:translateX(-5px)}70%{opacity:1;transform:translateX(3px)}100%{opacity:0;transform:translateX(0) scale(.98)}}',
    '@media (prefers-reduced-motion:reduce){.va-pop.go,.va-hit.go,.va-banner.go,.va-callout.go,.va-oc.sel .fig svg{animation-duration:.01s}}'
  ].join('\n');

  function el(tag, cls, parent, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function pad(n) { return String(Math.max(0, Math.floor(n))); }

  // ---------------------------------------------------------------- v3 HUD helpers
  var GTYPES = ['frag', 'stun', 'fire'];
  var gEls = {}, wSlots = [], gCounts = { frag: 0, stun: 0, fire: 0 }, gSel = 'frag';
  var DEF_WEAPONS = ['ASSAULT RIFLE', 'SMG', 'SHOTGUN', 'SNIPER', 'REVOLVER'];
  function abbr(n) {
    n = String(n || '').toUpperCase().trim();
    var w = n.split(/\s+/);
    if (w.length > 1) return w.map(function (x) { return x.charAt(0); }).join('');
    return n.length > 4 ? n.slice(0, 4) : n;
  }
  function setWeapons(names, active) {
    for (var i = 0; i < wSlots.length; i++) {
      var nm = (names && names[i]) ? String(names[i]).toUpperCase() : '';
      var sl = wSlots[i];
      sl.children[1].textContent = nm;
      sl.children[2].textContent = abbr(nm);
      sl.style.visibility = nm ? '' : 'hidden';
      sl.classList.toggle('on', i === active);
    }
  }
  function setGrenades(counts, type) {
    if (counts) for (var i = 0; i < GTYPES.length; i++) gCounts[GTYPES[i]] = Math.max(0, Math.floor(+counts[GTYPES[i]] || 0));
    if (type && gEls[type]) gSel = type;
    var GR = VA.GRENADES || {};
    for (var j = 0; j < GTYPES.length; j++) {
      var k = GTYPES[j], g = gEls[k];
      if (!g) continue;
      g.n.textContent = ((GR[k] && GR[k].label) || k.toUpperCase()) + ' ' + gCounts[k];
      g.box.classList.toggle('on', k === gSel);
      g.box.classList.toggle('zero', gCounts[k] <= 0);
    }
    if (els.grenBtn) {
      els.grenBtn.style.setProperty('--gc', (GR[gSel] && GR[gSel].color) || '#ff9a3c');
      if (els.grenCount) els.grenCount.textContent = gCounts[gSel];
    }
  }
  function setScope(on) {
    if (!els.scope) return;
    els.scope.classList.toggle('on', !!on);
    els.hud.classList.toggle('scoped', !!on);
  }
  function tierInfo(n) {
    if (n > 0 && (n % 5 === 0 || (VA.profile && VA.profile.mode === 'bossrush'))) return { cls: 'boss', a: 'WAVE ' + n, b: 'BOSS INCOMING', c: '#ff5d5d' };
    if (n <= 2) return { cls: '', a: 'WAVE ' + n, b: 'TIER 1 / EASY', c: '#19d3c5' };
    if (n <= 6) return { cls: '', a: 'WAVE ' + n, b: 'TIER 2 / MEDIUM', c: '#ffd23f' };
    return { cls: '', a: 'WAVE ' + n, b: 'TIER 3 / HARD', c: '#ff5d5d' };
  }
  function showBanner(n) {
    var t = tierInfo(n), b = els.banner;
    b.classList.remove('go', 'boss');
    if (t.cls) b.classList.add(t.cls);
    b.children[0].textContent = t.a;
    b.children[1].textContent = t.b;
    b.style.setProperty('--bc', t.c);
    void b.offsetWidth;
    b.classList.add('go');
  }

  // ---------------------------------------------------------------- DOM build
  function build() {
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    if (isTouch) document.body.classList.add('va-touch');

    // HUD
    var hud = els.hud = el('div', 'va-hud', root);
    var vig = els.vig = el('div', 'va-vig', hud);
    var arrow = els.arrow = el('div', 'va-arrow', hud);
    el('i', '', arrow);

    var top = el('div', 'va-top', hud);
    var wave = el('div', 'va-wave', top);
    el('div', 't va-disp', wave, 'VANGUARD <em>ARENA</em>');
    els.wave = el('div', 'w va-disp', wave, 'WAVE 1');
    els.left = el('div', 'l', wave, '');
    var sc = el('div', 'va-score', top);
    el('div', 'k', sc, 'SCORE');
    els.score = el('div', 'v va-disp', sc, '0');

    var hp = el('div', 'va-health', hud);
    var chipRow = el('div', 'va-chips', hp);
    chips.regen = { box: el('div', 'va-chip regen', chipRow, '<svg viewBox="0 0 20 20"><path d="M7 2h6v5h5v6h-5v5H7v-5H2V7h5z" fill="#14102b"/></svg>'), t: el('span', '', null), left: 0 };
    chips.boost = { box: el('div', 'va-chip boost', chipRow, '<svg viewBox="0 0 20 20"><path d="M11.5 1L3 11.5h5.5L7.5 19 17 8h-5.8z" fill="#14102b"/></svg>'), t: el('span', '', null), left: 0 };
    chips.regen.box.appendChild(chips.regen.t); chips.boost.box.appendChild(chips.boost.t);
    els.shBar = el('div', 'va-bar va-shield', hp);
    els.shFill = el('i', '', els.shBar);
    els.shNum = el('em', '', els.shBar, '');
    var hk = el('div', 'k', hp);
    el('span', '', hk, 'HEALTH');
    els.hpNum = el('span', '', hk, '<b>150</b> / 150');
    els.hpBar = el('div', 'va-bar', hp);
    els.hpFill = el('i', '', els.hpBar);
    els.toasts = el('div', 'va-toasts', hud);
    var pb = el('button', 'va-pause', hud, '<b></b><b></b>');
    pb.type = 'button'; pb.setAttribute('aria-label', 'Pause');
    bindPress(pb, function () { UI.pause(); });
    // VIEW chip is shown on every device (reference HUD has it under pause).
    var vb = el('button', 'va-viewchip', hud, 'VIEW');
    vb.type = 'button'; vb.setAttribute('aria-label', 'Switch camera view');
    bindPress(vb, function () { if (VA.state.playing && !VA.state.paused) VA.input.viewToggle = true; });
    var eb = el('button', 'va-viewchip va-emotechip', hud, 'EMOTE');
    eb.type = 'button'; eb.setAttribute('aria-label', 'Emotes');
    bindPress(eb, function () { if (VA.state.playing && !VA.state.paused && VA.Emotes) VA.Emotes.toggle(); });

    var am = els.ammoBox = el('div', 'va-ammo', hud);
    els.weapon = el('div', 'wn', am, 'ASSAULT RIFLE');
    els.ammo = el('div', 'n', am, '30<small>/ 150</small>');
    els.reload = el('div', 'va-reload', am, 'RELOADING...');
    var gr = el('div', 'va-gr', am);
    var GR = VA.GRENADES || { frag: { label: 'FRAG', color: '#ff5d5d' }, stun: { label: 'STUN', color: '#8a5cff' }, fire: { label: 'FIRE', color: '#ff9f1c' } };
    GTYPES.forEach(function (k) {
      var g = el('div', 'va-g', gr, '<s></s><span></span>');
      g.firstChild.style.background = (GR[k] && GR[k].color) || '#fff';
      g.setAttribute('data-k', k);
      gEls[k] = { box: g, n: g.lastChild };
      g.addEventListener('click', function (ev) { ev.stopPropagation(); if (VA.state.playing && !VA.state.paused) VA.input.grenadeSwitch = true; });
    });
    setGrenades({ frag: 2, stun: 1, fire: 1 }, 'frag');

    var wb = els.wbar = el('div', 'va-wbar', hud);
    for (var w = 0; w < 5; w++) {
      (function (idx) {
        var sl = el('div', 'va-ws', wb, '<b>' + (idx + 1) + '</b><span class="fu"></span><span class="ab"></span>');
        sl.addEventListener('click', function (ev) { ev.stopPropagation(); if (VA.state.playing && !VA.state.paused) VA.input.weaponSlot = idx; });
        wSlots.push(sl);
      })(w);
    }
    setWeapons(DEF_WEAPONS, 0);

    els.scope = el('div', 'va-scope', hud, '<i></i>');
    els.banner = el('div', 'va-banner', hud, '<div class="a"></div><div class="b"></div>');
    els.banner.addEventListener('animationend', function () { els.banner.classList.remove('go'); });
    els.combo = el('div', 'va-combo', hud, '<span class="cl">CHAIN x2</span><div class="cb"><i></i></div>');
    els.comboN = els.combo.firstChild;
    els.comboBar = els.combo.querySelector('i');
    els.callout = el('div', 'va-callout', hud, '');

    var cross = el('div', 'va-cross', hud);
    el('b', 'a', cross); el('b', 'b', cross); el('b', 'c', cross); el('b', 'd', cross); el('b', 'dot', cross);
    els.hit = el('div', 'va-hit', hud);
    for (var i = 0; i < 4; i++) el('u', '', els.hit);

    for (var p = 0; p < 8; p++) {
      var pe = el('div', 'va-pop', hud, '');
      pe.addEventListener('animationend', function (ev) { ev.target.classList.remove('go'); });
      popPool.push(pe);
    }

    // Touch layer (touch devices) or the same round buttons driven by mouse (desktop)
    if (isTouch) buildTouch(hud); else buildDeskButtons(hud);
    setGrenades();

    // Home
    var menu = els.menu = panels.home = el('div', 'va-panel show va-lobby', root);
    var mc = el('div', 'va-card wide', menu);
    el('div', 'va-title sm', mc, 'VANGUARD<span>ARENA</span>');
    el('div', 'va-sub', mc, 'Preview build');
    els.homeBest = el('div', 'va-best', mc, '');
    buildHomePickers(mc);
    var bar = el('div', 'va-playbar', mc);
    var play = el('button', 'va-btn', bar, 'PLAY');
    play.type = 'button';
    bindPress(play, startGame);
    var sb1 = el('button', 'va-btn sm violet', bar, 'SETTINGS'); sb1.type = 'button';
    bindPress(sb1, function () { openSettings('home'); });
    var hl1 = el('button', 'va-btn sm', bar, 'HUD LAYOUT'); hl1.type = 'button';
    bindPress(hl1, function () { if (VA.HudEdit) VA.HudEdit.open('home'); });
    var hb = el('button', 'va-btn sm teal', bar, 'HOW TO PLAY'); hb.type = 'button';
    var ctrl = els.ctrl = el('div', 'va-ctrl', mc);
    ctrl.style.display = 'none';
    bindPress(hb, function () { ctrl.style.display = ctrl.style.display === 'none' ? '' : 'none'; });
    var fnote = document.createElement('input');
    fnote.id = 'va-fridge-note';
    fnote.type = 'text';
    fnote.maxLength = 40;
    fnote.placeholder = 'Leave a note on the fridge (Adventure)';
    fnote.setAttribute('aria-label', 'Fridge note');
    fnote.style.cssText = 'pointer-events:auto;width:100%;box-sizing:border-box;margin:6px 0 4px;padding:8px 10px;border-radius:10px;border:2px solid rgba(191,233,255,.4);background:rgba(10,12,24,.7);color:#fff;font-family:inherit;font-size:14px;outline:none;';
    try { fnote.value = localStorage.getItem('va_fridge_note') || ''; } catch (e) { /* ignore */ }
    fnote.addEventListener('input', function () {
      try { localStorage.setItem('va_fridge_note', fnote.value.slice(0, 40)); } catch (e) { /* ignore */ }
    });
    mc.appendChild(fnote);
    if (isTouch) {
      el('h3', '', ctrl, 'TOUCH CONTROLS');
      el('ul', '', ctrl,
        '<li><kbd>LEFT</kbd> Drag to move (stick)</li><li><kbd>RIGHT</kbd> Drag to aim</li>' +
        '<li><kbd>FIRE</kbd> Hold to shoot, drag to look</li><li><kbd>AIM</kbd> Hold to zoom / scope</li>' +
        '<li><kbd>GREN</kbd> Tap throw, hold to change type</li><li><kbd>JUMP</kbd> Hop over crates</li>' +
        '<li><kbd>RELOAD</kbd> Reload weapon</li><li><kbd>SWITCH</kbd> Next weapon (or tap the top bar)</li>' +
        '<li><kbd>CROUCH</kbd> Tap to duck, tap while running to slide</li><li><kbd>EMOTE</kbd> Wave, bow, clap, cheer, dance</li>');
    } else {
      el('h3', '', ctrl, 'CONTROLS');
      el('ul', '', ctrl,
        '<li><kbd>W A S D</kbd> Move</li><li><kbd>MOUSE</kbd> Aim</li>' +
        '<li><kbd>CLICK</kbd> Fire</li><li><kbd>RMB</kbd> Hold to aim / scope</li>' +
        '<li><kbd>SPACE</kbd> Jump</li><li><kbd>R</kbd> Reload</li>' +
        '<li><kbd>G</kbd> Throw grenade</li><li><kbd>T</kbd> Change grenade type</li>' +
        '<li><kbd>1</kbd>-<kbd>5</kbd> Select weapon</li><li><kbd>Q</kbd> <kbd>WHEEL</kbd> Next weapon</li>' +
        '<li><kbd>V</kbd> Switch camera view</li><li><kbd>ESC</kbd> Pause</li>' +
        '<li><kbd>C</kbd> / <kbd>CTRL</kbd> Hold to crouch</li><li><kbd>C</kbd> while running Slide</li>' +
        '<li><kbd>E</kbd> Emote menu, then <kbd>1</kbd>-<kbd>6</kbd></li>' +
        '<li><kbd>B</kbd> Gawker STARE (when awake)</li><li><kbd>Z</kbd> Fuzzo ROAR (when awake)</li>' +
        '<li><kbd>F</kbd> Pet drone</li>');
    }
    els.menuNote = el('div', 'va-note', mc, isTouch ? '' : 'Click PLAY to capture the mouse. Esc pauses. Press F to pet the drone.');

    // Pause
    var pz = panels.pause = el('div', 'va-panel', root);
    var pc = el('div', 'va-card', pz);
    el('div', 'va-hd pz', pc, 'PAUSED');
    var pcol = el('div', 'va-col', pc);
    var rb = el('button', 'va-btn', pcol, 'RESUME'); rb.type = 'button'; bindPress(rb, function () { UI.resume(); });
    var pr = el('div', 'va-row', pcol);
    var ps = el('button', 'va-btn sm violet', pr, 'SETTINGS'); ps.type = 'button'; bindPress(ps, function () { openSettings('pause'); });
    var phl = el('button', 'va-btn sm', pr, 'HUD LAYOUT'); phl.type = 'button'; bindPress(phl, function () { if (VA.HudEdit) VA.HudEdit.open('pause'); });
    var pq = el('button', 'va-btn sm coral', pr, 'QUIT TO HOME'); pq.type = 'button'; bindPress(pq, quitHome);

    // Settings
    buildSettings();

    // Game over
    var go = els.over = el('div', 'va-panel', root);
    var gc = el('div', 'va-card', go);
    el('div', 'va-over-t', gc, 'GAME OVER');
    var stats = el('div', 'va-stats', gc);
    var s1 = el('div', 'va-stat', stats); el('div', 'k', s1, 'SCORE'); els.goScore = el('div', 'v', s1, '0');
    var s2 = el('div', 'va-stat', stats); el('div', 'k', s2, 'WAVE'); els.goWave = el('div', 'v', s2, '0');
    var s3 = el('div', 'va-stat best', stats); el('div', 'k', s3, 'BEST'); els.goBest = el('div', 'v', s3, '0');
    els.newBest = el('div', 'va-new', gc, '');
    var retry = el('button', 'va-btn coral', gc, 'RETRY');
    retry.type = 'button';
    bindPress(retry, startGame);
    var gh = el('button', 'va-btn sm violet', gc, 'HOME'); gh.type = 'button';
    bindPress(gh, function () { quitHome(); });
    panels.over = go;
  }

  // ---------------------------------------------------------------- home: mode + operator pickers
  var MODE_COL = { survival: ['#19d3c5', 'rgba(25,211,197,.35)'], blitz: ['#ff5d5d', 'rgba(255,93,93,.35)'], bossrush: ['#8a5cff', 'rgba(138,92,255,.45)'], unplugged: ['#bfe9ff', 'rgba(191,233,255,.35)'], adventure: ['#ffd23f', 'rgba(255,210,63,.45)'] };
  var MODE_ICON = {
    survival: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" fill="#19d3c5" stroke="#14102b" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="#14102b" stroke-width="2.2" stroke-linecap="round"/>',
    blitz: '<path d="M13.5 2L4.5 13.5h6L9.5 22l10-12.5h-6.3z" fill="#ffd23f" stroke="#14102b" stroke-width="2" stroke-linejoin="round"/>',
    bossrush: '<path d="M4 18l-1-11 5 4 4-7 4 7 5-4-1 11z" fill="#ff5d5d" stroke="#14102b" stroke-width="2" stroke-linejoin="round"/><circle cx="8.6" cy="14" r="1.2" fill="#14102b"/><circle cx="15.4" cy="14" r="1.2" fill="#14102b"/>',
    unplugged: '<path d="M9 3v6M15 3v6" stroke="#bfe9ff" stroke-width="2.4" stroke-linecap="round"/><path d="M6 9h12v3a6 6 0 0 1-12 0z" fill="#bfe9ff" stroke="#14102b" stroke-width="2" stroke-linejoin="round"/>',
    adventure: '<path d="M5 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z" fill="#ffd23f" stroke="#14102b" stroke-width="2" stroke-linejoin="round"/><path d="M7 8h8M7 11h8M7 14h5" stroke="#14102b" stroke-width="1.6" stroke-linecap="round"/>'
  };
  var homeMode = {}, homeOp = {}, snapMode, snapOp;
  function shade(hex, amt) {
    var h = String(hex || '#888888').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16); if (isNaN(n)) n = 0x888888;
    function ch(v) { v = amt < 0 ? v * (1 + amt) : v + (255 - v) * amt; return Math.max(0, Math.min(255, Math.round(v))); }
    var r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  // Stylised full-body human figure from a character's colours.
  function figureSVG(c) {
    var NV = '#14102b', sk = c.skin, skd = shade(sk, -0.18), hr = c.hair, hrd = shade(hr, -0.3);
    var of = c.outfit, ofd = shade(of, -0.28), ofl = shade(of, 0.18), ac = c.accent;
    var pants = shade(of, -0.45), boot = '#241d3d';
    var id = c.id, o = 'stroke="' + NV + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
    var h = [];
    h.push('<svg viewBox="0 0 120 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + c.name + '">');
    h.push('<ellipse cx="60" cy="230" rx="38" ry="7" fill="rgba(0,0,0,.35)"/>');
    // hair behind head (long / ponytail)
    if (id === 'mara') h.push('<path d="M38 36c-6 18-4 38 2 52l40 0c6-14 8-34 2-52z" fill="' + hr + '" ' + o + '/>');
    if (id === 'vega') h.push('<path d="M78 30c14 2 18 16 12 34-2-8-6-12-12-14z" fill="' + hr + '" ' + o + '/>');
    // legs and boots
    h.push('<path d="M40 128h18l-1 78H41z" fill="' + pants + '" ' + o + '/>');
    h.push('<path d="M62 128h18l-1 78H63z" fill="' + pants + '" ' + o + '/>');
    h.push('<rect x="38" y="160" width="22" height="14" rx="4" fill="' + ofd + '" ' + o + '/>');
    h.push('<rect x="62" y="160" width="22" height="14" rx="4" fill="' + ofd + '" ' + o + '/>');
    h.push('<path d="M36 204h24l2 10c0 6-4 10-10 10H36c-4 0-6-3-6-6v-4c0-6 3-10 6-10z" fill="' + boot + '" ' + o + '/>');
    h.push('<path d="M60 204h24l2 10c0 6-4 10-10 10H60c-4 0-6-3-6-6v-4c0-6 3-10 6-10z" fill="' + boot + '" transform="translate(6 0)" ' + o + '/>');
    h.push('<rect x="36" y="214" width="26" height="4" rx="2" fill="' + ac + '"/>');
    h.push('<rect x="66" y="214" width="26" height="4" rx="2" fill="' + ac + '"/>');
    // arms (behind torso edge) with sleeves + gloves
    h.push('<path d="M26 66c-8 2-12 8-12 18l2 36h14l2-34z" fill="' + of + '" ' + o + '/>');
    h.push('<path d="M94 66c8 2 12 8 12 18l-2 36H90l-2-34z" fill="' + of + '" ' + o + '/>');
    h.push('<rect x="14" y="94" width="16" height="8" rx="3" fill="' + ac + '" ' + o + '/>');
    h.push('<rect x="90" y="94" width="16" height="8" rx="3" fill="' + ac + '" ' + o + '/>');
    h.push('<rect x="15" y="116" width="15" height="14" rx="6" fill="' + sk + '" ' + o + '/>');
    h.push('<rect x="90" y="116" width="15" height="14" rx="6" fill="' + sk + '" ' + o + '/>');
    // torso, vest, trim, belt
    h.push('<path d="M30 62c10-6 50-6 60 0l4 70H26z" fill="' + of + '" ' + o + '/>');
    h.push('<path d="M38 64c8-3 36-3 44 0l3 48H35z" fill="' + ofl + '" ' + o + '/>');
    h.push('<path d="M38 64l10 6v40H35zM82 64l-10 6v40h13z" fill="' + ofd + '" ' + o + '/>');
    h.push('<rect x="52" y="76" width="16" height="12" rx="3" fill="' + ofd + '" ' + o + '/>');
    h.push('<path d="M40 70l8 5M80 70l-8 5" stroke="' + ac + '" stroke-width="4" stroke-linecap="round"/>');
    h.push('<rect x="27" y="122" width="66" height="12" rx="3" fill="' + NV + '"/><rect x="54" y="120" width="12" height="16" rx="3" fill="' + ac + '" ' + o + '/>');
    if (id === 'mara') h.push('<rect x="56" y="92" width="8" height="24" rx="2" fill="#fff" ' + o + '/><rect x="48" y="100" width="24" height="8" rx="2" fill="' + ac + '" ' + o + '/>');
    else h.push('<rect x="40" y="102" width="14" height="10" rx="2" fill="' + ac + '" ' + o + '/><rect x="66" y="102" width="14" height="10" rx="2" fill="' + ac + '" ' + o + '/>');
    // neck + head
    h.push('<rect x="52" y="48" width="16" height="16" rx="4" fill="' + skd + '" ' + o + '/>');
    h.push('<ellipse cx="60" cy="34" rx="22" ry="25" fill="' + sk + '" ' + o + '/>');
    h.push('<ellipse cx="38" cy="38" rx="4" ry="6" fill="' + sk + '" ' + o + '/><ellipse cx="82" cy="38" rx="4" ry="6" fill="' + sk + '" ' + o + '/>');
    // hair on top
    if (id === 'rook') h.push('<path d="M38 30c0-16 10-22 22-22s24 6 22 24c-4-8-10-12-22-12s-18 4-22 10z" fill="' + hr + '" ' + o + '/>');
    else if (id === 'vega') h.push('<path d="M37 32c-2-18 10-26 24-24s22 10 20 24c-6-8-12-12-24-10s-16 4-20 10z" fill="' + hr + '" ' + o + '/><circle cx="82" cy="36" r="5" fill="' + ac + '" ' + o + '/>');
    else if (id === 'brick') h.push('<path d="M38 28c2-14 12-18 22-18s20 4 22 18c-4-4-10-6-22-6s-18 2-22 6z" fill="' + hr + '" ' + o + '/><path d="M42 48c4 10 12 14 18 14s14-4 18-14c-4 4-10 6-18 6s-14-2-18-6z" fill="' + hr + '"/>');
    else if (id === 'mara') h.push('<path d="M36 36c-4-20 8-30 24-30s28 10 24 30c-2-12-8-18-14-20-6 8-20 10-34 20z" fill="' + hr + '" ' + o + '/>');
    else h.push('<path d="M38 30c0-16 10-22 22-22s24 6 22 24c-4-8-10-12-22-12s-18 4-22 10z" fill="' + hr + '" ' + o + '/>');
    // face
    h.push('<ellipse cx="51" cy="37" rx="3.4" ry="4.2" fill="' + NV + '"/><ellipse cx="69" cy="37" rx="3.4" ry="4.2" fill="' + NV + '"/>');
    h.push('<circle cx="52.2" cy="35.6" r="1.2" fill="#fff"/><circle cx="70.2" cy="35.6" r="1.2" fill="#fff"/>');
    h.push('<path d="M45 30l10-2M65 28l10 2" stroke="' + hrd + '" stroke-width="3" stroke-linecap="round"/>');
    h.push('<path d="M54 48q6 4 12 0" fill="none" stroke="' + NV + '" stroke-width="2.6" stroke-linecap="round"/>');
    h.push('<ellipse cx="46" cy="44" rx="4" ry="2.4" fill="#ff5d5d" opacity=".25"/><ellipse cx="74" cy="44" rx="4" ry="2.4" fill="#ff5d5d" opacity=".25"/>');
    // headband / cap accent
    if (id === 'rook') h.push('<path d="M38 26q22-8 44 0l0 5q-22-8-44 0z" fill="' + ac + '" ' + o + '/>');
    if (id === 'vega') h.push('<path d="M38 28q22-8 44 0l0 4q-22-8-44 0z" fill="' + ac + '" ' + o + '/>');
    h.push('</svg>');
    return h.join('');
  }
  function statBar(parent, label, pct, col) {
    var r = el('div', 'va-st', parent, '<span>' + label + '</span><div><i></i></div>');
    var f = r.querySelector('i');
    f.style.width = Math.round(Math.max(6, Math.min(100, pct))) + '%';
    f.style.background = col;
  }
  // ---------------------------------------------------------------- operator preview figures (real 3D, one per card)
  // Each operator card gets its own tiny independent three.js scene showing
  // the actual in-game chibi rig (VA.Player.buildFigure), recoloured to that
  // operator and slowly rotating - a real full-body view per character
  // instead of the old flat SVG icon. Kept fully separate from the main game
  // renderer/scene (own canvas, own lights, own materials) so it can't
  // affect, or be affected by, gameplay rendering.
  var figPreviews = [];
  var figRafStarted = false;
  var DEFAULT_FIG_HALF_H = 0.97;
  function figSize(entry) {
    var container = entry.container, renderer = entry.renderer, camera = entry.camera;
    var w = container.clientWidth || 140, h = container.clientHeight || 200;
    renderer.setSize(w, h, false);
    var halfH = entry.halfH || DEFAULT_FIG_HALF_H, aspect = w / h;
    camera.left = -halfH * aspect; camera.right = halfH * aspect;
    camera.top = halfH; camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }
  // Throttled to ~11 fps: the skinned hero figure is the most expensive thing
  // in the lobby on a slow GPU, and a slowly turning character does not need
  // a full 60 fps render.
  var figLastPaint = 0;
  function figRenderLoop() {
    var home = panels.home;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (home && home.classList.contains('show') && now - figLastPaint >= 150) {
      figLastPaint = now;
      for (var i = 0; i < figPreviews.length; i++) {
        var fp = figPreviews[i];
        if (fp.container && fp.container.clientWidth === 0) continue;
        if (fp.autoRotate === false && fp.resumeAt && now >= fp.resumeAt) { fp.autoRotate = true; fp.resumeAt = 0; }
        if (fp.figure && fp.autoRotate !== false) fp.figure.rotation.y += 0.03;
        if (fp.mixer) fp.mixer.update(Math.min(0.25, (now - (fp._lastT || now)) / 1000));
        fp._lastT = now;
        fp.renderer.render(fp.scene, fp.camera);
      }
    }
    requestAnimationFrame(figRenderLoop);
  }
  function mountFigure(container, c, gen) {
    if (!container || typeof THREE === 'undefined' || !VA.Player || !VA.Player.buildFigure) return null;
    var canvasEl = document.createElement('canvas');
    canvasEl.style.cssText = 'width:100%;height:100%;display:block';
    container.appendChild(canvasEl);
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: false }); }
    catch (e) { return null; }
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    if (renderer.outputEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    if (renderer.toneMapping !== undefined) { renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1.0; }
    var scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xcfeaff, 0xf2d9b8, 1.1));
    var sun = new THREE.DirectionalLight(0xfff1d6, 1.1);
    sun.position.set(1.2, 2, 1.6);
    scene.add(sun);
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.set(0, 0.9, 3);
    camera.lookAt(0, 0.9, 0);
    var figure = VA.Player.buildFigure(c);
    scene.add(figure);
    var entry = { container: container, scene: scene, camera: camera, renderer: renderer, figure: figure, halfH: DEFAULT_FIG_HALF_H, ro: null, autoRotate: true };
    figSize(entry);
    if (window.ResizeObserver) {
      try { entry.ro = new ResizeObserver(function () { figSize(entry); }); entry.ro.observe(container); } catch (e) { entry.ro = null; }
    }
    figPreviews.push(entry);
    if (!figRafStarted) { figRafStarted = true; requestAnimationFrame(figRenderLoop); }
    upgradeToAra(entry, c, gen);
    return entry;
  }
  function disposeFigureEntry(entry) {
    if (!entry) return;
    var idx = figPreviews.indexOf(entry);
    if (idx >= 0) figPreviews.splice(idx, 1);
    if (entry.ro) { try { entry.ro.disconnect(); } catch (e) { /* ignore */ } }
    try { entry.renderer.dispose(); if (entry.renderer.forceContextLoss) entry.renderer.forceContextLoss(); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- optional upgrade: real Ara 3D Gen characters
  // Swaps the chibi placeholder above for a real, realistic-tactical character
  // from the free Ara 3D Gen library (ara3dgen.com) - matching the lobby's
  // realistic-tactical reference art far more closely than a hand-built
  // primitive rig can. Loaded live, from jsDelivr, by the PLAYER'S OWN
  // browser at runtime (see the import map in index.html) - this has nothing
  // to do with any server-side network limits, since none of this fetching
  // happens anywhere but the person's own machine while they play.
  //
  // It needs its own, modern three.js build (Ara's character meshes are built
  // against three.js >=0.160; the game's main renderer is still r128 and the
  // two cannot safely share a WebGLRenderer), so a successful upgrade replaces
  // this card's entire mini renderer/scene/camera with ones made from that
  // modern build, in place, on the same figPreviews entry.
  //
  // Best-effort only: ANY failure (offline, a blocked CDN, a changed Ara API)
  // is swallowed and leaves the chibi figure exactly as it was - the lobby
  // never breaks because of this.
  var araModulePromise = null;
  var stageGen = 0; // bumped every time the stage switches operators, so a slow-loading
                    // Ara character for an operator the player has since switched away
                    // from can detect it's stale and quietly skip applying itself
  // Idle plus a curated, verified set of Ara's built-in Emotes-category clip
  // ids (checked directly against the installed package, not guessed).
  // Also carries the in-game rifle clips so the live player body can reuse this
  // operator's already-generated GLB (see VA.araCharacterGLB below).
  var ARA_ANIMATIONS = ['idle', 'wave', 'bow', 'clap', 'cheer', 'thumbs_up', 'dance_groove']
    .concat((VA.Player && VA.Player.ARA_GAME_ANIMS) || []);
  function loadAraModule() {
    if (!araModulePromise) araModulePromise = Promise.all([import('three'), import('ara3d')]);
    return araModulePromise;
  }
  // Gives the realistic Ara human the same comic finish as the in-game hero:
  // banded toon shading through a 4-step gradient map, plus an inverted-hull
  // ink outline on every skinned mesh. Best-effort: on any error the Ara
  // character simply keeps its original realistic materials.
  function spiderStyleAra(hero, T, c) {
    try {
      var grad = new T.DataTexture(new Uint8Array([70, 140, 215, 255]), 4, 1, T.RedFormat);
      grad.minFilter = T.NearestFilter; grad.magFilter = T.NearestFilter; grad.generateMipmaps = false;
      grad.needsUpdate = true;
      // Bold ink line, about 3 px wide at lobby size (0.026 m on a 1.75 m figure).
      // The offset is divided by the mesh's world scale so each part gets the same line width.
      var outlineMat = new T.MeshBasicMaterial({ color: 0x0b0820, side: T.BackSide });
      outlineMat.onBeforeCompile = function (sh) {
        sh.uniforms.uThick = { value: 0.026 };
        sh.vertexShader = 'uniform float uThick;\n' + sh.vertexShader.replace('#include <skinning_vertex>', [
          '#include <skinning_vertex>',
          '  vec3 vaSc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));',
          '  transformed += normalize(objectNormal) * uThick / max(max(vaSc.x, vaSc.y), max(vaSc.z, 0.0001));'
        ].join('\n'));
      };
      var cache = [], meshes = [];
      hero.scene.traverse(function (o) { if (o.isMesh || o.isSkinnedMesh) meshes.push(o); });
      meshes.forEach(function (o) {
        var src = o.material;
        if (!src || !src.color) return;
        var tm = null;
        for (var i = 0; i < cache.length; i++) { if (cache[i].src === src) { tm = cache[i].mat; break; } }
        if (!tm) {
          var clothMap = (VA.Player && VA.Player.araClothTexture) ? VA.Player.araClothTexture(src.map, src.name, c, T) : null;
          tm = new T.MeshToonMaterial({ color: src.map ? 0xffffff : src.color.clone(), map: clothMap || src.map || null, gradientMap: grad });
          cache.push({ src: src, mat: tm });
        }
        o.material = tm;
        if (o.isSkinnedMesh && o.skeleton) {
          var out = new T.SkinnedMesh(o.geometry, outlineMat);
          out.bind(o.skeleton, o.bindMatrix);
          out.frustumCulled = false;
          o.add(out);
        } else if (!o.isSkinnedMesh) {
          // Rigid parts (rifle, gear) get the same ink line as plain meshes.
          var outR = new T.Mesh(o.geometry, outlineMat);
          outR.frustumCulled = false;
          o.add(outR);
        }
      });
      // Merge the 23 skinned parts into one body mesh + one outline mesh.
      if (VA.Player && VA.Player.mergeSkinnedBody) {
        VA.Player.mergeSkinnedBody(T, hero.scene, { gradientMap: grad, outlineMat: outlineMat });
      }
    } catch (e) { if (window.console) console.warn('Ara comic style skipped', e); }
  }
  function upgradeToAra(entry, c, gen) {
    try {
      loadAraModule().then(function (mods) {
        var T = mods[0], ara = mods[1];
        var colors = { outfit: c.outfit, top: c.outfit, jacket: c.accent, bottom: '#1c1c22', shoes: '#1c1c22' };
        // 'medium' keeps the full-detail body (eyes, nose, mouth, ears, separate
        // fingers); 'low' swaps in a simplified low-poly body mesh instead, and
        // 'high' only spends more on texture resolution we don't need here.
        return ara.createCharacter('The Soldier', { detail: 'medium', animations: ARA_ANIMATIONS, weapon: 'rifle', colors: colors })
          .then(function (hero) { return { T: T, hero: hero }; });
      }).then(function (r) {
        var T = r.T, hero = r.hero;
        if (!entry.container || !entry.container.isConnected) return; // card is gone already
        if (gen !== undefined && gen !== stageGen) return; // player already switched to another operator
        // Share this operator's Ara GLB with the game so the live player body is the same character.
        try { VA.araCharacterGLB = { id: c.id, glb: hero.glb }; } catch (e) { /* ignore */ }
        var newCanvas = document.createElement('canvas');
        newCanvas.style.cssText = 'width:100%;height:100%;display:block';
        try { entry.renderer.dispose(); if (entry.renderer.forceContextLoss) entry.renderer.forceContextLoss(); } catch (e) { /* ignore */ }
        entry.container.innerHTML = '';
        entry.container.appendChild(newCanvas);
        var     renderer = new T.WebGLRenderer({ canvas: newCanvas, alpha: true, antialias: false });
        renderer.setPixelRatio(1);
        renderer.setClearColor(0x000000, 0);
        if (renderer.outputColorSpace !== undefined) renderer.outputColorSpace = T.SRGBColorSpace;
                renderer.toneMapping = T.NoToneMapping;
        renderer.toneMappingExposure = 1.0;

        var scene = new T.Scene();
        scene.add(new T.HemisphereLight(0xcfeaff, 0xf2d9b8, 0.75));
        var sun = new T.DirectionalLight(0xfff1d6, 1.0);
        sun.position.set(1.2, 2, 1.6);
        scene.add(sun);
        spiderStyleAra(hero, T, c);
        scene.add(hero.scene);
        var h = hero.height || 1.75;
        var camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
        camera.position.set(0, h * 0.52, 3);
        camera.lookAt(0, h * 0.52, 0);
        entry.renderer = renderer; entry.scene = scene; entry.camera = camera;
        entry.figure = hero.scene; entry.halfH = h * 0.58;
        // Real animation playback: a shared mixer, an idle loop playing by
        // default, and a lazily-built action cache the emote buttons draw from.
        var mixer = new T.AnimationMixer(hero.scene);
        var actions = {};
        var idleClip = hero.clip && hero.clip('idle');
        if (idleClip) { actions.idle = mixer.clipAction(idleClip); actions.idle.play(); }
        mixer.addEventListener('finished', function (ev) {
          if (actions.idle && ev.action !== actions.idle) { actions.idle.reset().fadeIn(0.25).play(); entry.active = actions.idle; }
        });
        entry.mixer = mixer; entry.actions = actions; entry.active = actions.idle || null; entry.hero = hero; entry.T = T;
        figSize(entry);
      }).catch(function (e) {
        if (window.console) console.warn('Ara character upgrade skipped, keeping the chibi figure', e);
      });
    } catch (e) { /* dynamic import not supported here - keep the chibi figure */ }
  }
  // Plays a verified Ara emote clip id (see ARA_ANIMATIONS) once on the
  // currently-shown stage character, crossfading back to idle when it ends.
  // A harmless no-op until the Ara upgrade for the current operator is ready.
  function playEmote(id) {
    var entry = stageRefs && stageRefs.entry;
    if (!entry || !entry.mixer || !entry.actions || !entry.T) return;
    var action = entry.actions[id];
    if (!action) {
      var clip = entry.hero && entry.hero.clip ? entry.hero.clip(id) : null;
      if (!clip) return;
      action = entry.mixer.clipAction(clip);
      entry.actions[id] = action;
    }
    var prev = entry.active;
    action.reset();
    action.setLoop(entry.T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.fadeIn(0.15).play();
    if (prev && prev !== action) prev.fadeOut(0.15);
    entry.active = action;
  }

  var stageRefs = null;
  var EMOTES = [
    { id: 'wave', label: 'Wave' },
    { id: 'bow', label: 'Bow' },
    { id: 'clap', label: 'Clap' },
    { id: 'cheer', label: 'Cheer' },
    { id: 'thumbs_up', label: 'Thumbs Up' },
    { id: 'dance_groove', label: 'Dance' }
  ];
  function buildHomePickers(parent) {
    var prof = VA.profile || (VA.profile = { mode: 'survival', character: 'rook' });
    el('div', 'va-sec', parent, 'MODE');
    snapMode = el('div', 'va-snap', parent);
    snapMode.setAttribute('role', 'radiogroup'); snapMode.setAttribute('aria-label', 'Mode');
    var modes = VA.MODES || {};
    ['survival', 'blitz', 'bossrush', 'unplugged', 'adventure'].forEach(function (k) {
      var m = modes[k]; if (!m) return;
      var col = MODE_COL[k] || ['#ffd23f', 'rgba(255,210,63,.35)'];
      var card = el('div', 'va-mc', snapMode, '<svg class="ic" viewBox="0 0 24 24">' + (MODE_ICON[k] || '') + '</svg><h4>' + m.label + '</h4><p>' + m.desc + '</p><span class="x">SCORE x' + m.scoreMult + '</span>');
      card.style.setProperty('--c', col[0]); card.style.setProperty('--cd', col[1]);
      card.tabIndex = 0; card.setAttribute('role', 'radio');
      function pick() { prof.mode = k; saveProf(); refreshHome(); }
      card.addEventListener('click', pick);
      card.addEventListener('keydown', function (e) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); pick(); } });
      homeMode[k] = card;
    });
    el('div', 'va-sec', parent, 'OPERATOR');
    var stage = el('div', 'va-stage', parent);
    var stageFig = el('div', 'stage-fig', stage);
    var info = el('div', 'stage-info', stage);
    var stageName = el('h3', 'stage-name', info, '');
    var stageRole = el('div', 'stage-role', info, '');
    var stageStats = el('div', '', info);
    var stagePerk = el('div', 'stage-perk', info, '');
    var stageDesc = el('div', 'stage-desc', info, '');
    stageRefs = { stage: stage, fig: stageFig, name: stageName, role: stageRole, stats: stageStats, perk: stagePerk, desc: stageDesc, entry: null, shown: null };

    // Drag/touch to spin the stage figure by hand. Bound once on the
    // container (not the canvas, which gets swapped out by upgradeToAra), and
    // always acts on whichever entry is currently mounted.
    (function () {
      var dragging = false, lastX = 0;
      function down(e) {
        dragging = true; lastX = e.clientX;
        stageFig.classList.add('dragging');
        if (stageRefs.entry) { stageRefs.entry.autoRotate = false; stageRefs.entry.resumeAt = 0; }
        try { stageFig.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      function move(e) {
        if (!dragging || !stageRefs.entry || !stageRefs.entry.figure) return;
        var dx = e.clientX - lastX; lastX = e.clientX;
        stageRefs.entry.figure.rotation.y += dx * 0.012;
      }
      function up(e) {
        dragging = false;
        stageFig.classList.remove('dragging');
        if (stageRefs.entry) stageRefs.entry.resumeAt = ((window.performance && performance.now) ? performance.now() : Date.now()) + 2500;
        try { stageFig.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      stageFig.addEventListener('pointerdown', down);
      stageFig.addEventListener('pointermove', move);
      stageFig.addEventListener('pointerup', up);
      stageFig.addEventListener('pointercancel', up);
    })();

    var emoteRow = el('div', 'va-emotes', parent);
    EMOTES.forEach(function (em) {
      var btn = el('button', 'va-emote-btn', emoteRow, em.label);
      btn.type = 'button';
      btn.addEventListener('click', function () { playEmote(em.id); });
    });

    snapOp = el('div', 'va-snap va-opstrip', parent);
    snapOp.setAttribute('role', 'radiogroup'); snapOp.setAttribute('aria-label', 'Operator');
    (VA.CHARACTERS || []).forEach(function (c) {
      var pill = el('div', 'va-op-pill', snapOp, '<h4>' + c.name + '</h4><div class="role">' + c.role + '</div>');
      pill.style.setProperty('--c', c.accent); pill.style.setProperty('--cd', shade(c.outfit, -0.2) + '88');
      pill.tabIndex = 0; pill.setAttribute('role', 'radio');
      function pick() { prof.character = c.id; saveProf(); refreshHome(); }
      pill.addEventListener('click', pick);
      pill.addEventListener('keydown', function (e) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); pick(); } });
      homeOp[c.id] = pill;
    });
    showOperator(prof.character);
  }
  // One big "actual figure" stage for the selected operator, instead of a
  // small figure crammed into each of several info-cards: switching the
  // slim operator strip above tears down the previous figure and mounts a
  // fresh, full-size one here, with its stats/perk/description alongside it.
  function showOperator(id) {
    if (!stageRefs || stageRefs.shown === id) return;
    var list = VA.CHARACTERS || [], c = null;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) c = list[i]; }
    if (!c) c = list[0];
    if (!c) return;
    stageGen++;
    stageRefs.shown = c.id;
    disposeFigureEntry(stageRefs.entry);
    stageRefs.fig.innerHTML = '';
    stageRefs.stage.style.setProperty('--c', c.accent);
    stageRefs.entry = mountFigure(stageRefs.fig, c, stageGen);
    stageRefs.name.textContent = c.name;
    stageRefs.role.textContent = c.role;
    stageRefs.stats.innerHTML = '';
    statBar(stageRefs.stats, 'HEALTH', (c.hp || 150) / 210 * 100, '#ff7a7a');
    statBar(stageRefs.stats, 'SPEED', ((c.speed || 1) - 0.8) / 0.4 * 100, '#19d3c5');
    statBar(stageRefs.stats, 'RECOIL', (1.25 - (c.recoil || 1)) / 0.6 * 100, '#ffd23f');
    stageRefs.perk.textContent = String(c.perk || '').toUpperCase();
    stageRefs.desc.textContent = c.desc || '';
  }
  function saveProf() { try { if (VA.saveProfile) VA.saveProfile(); } catch (e) { console.error(e); } }
  function centerIn(box, node) {
    if (!box || !node || !box.clientWidth) return;
    var target = node.offsetLeft - (box.clientWidth - node.offsetWidth) / 2;
    box.scrollLeft = Math.max(0, target);
  }
  function refreshHome(center) {
    var p = VA.profile || {};
    for (var k in homeMode) { homeMode[k].classList.toggle('sel', p.mode === k); homeMode[k].setAttribute('aria-checked', p.mode === k ? 'true' : 'false'); }
    for (var c in homeOp) { homeOp[c].classList.toggle('sel', p.character === c); homeOp[c].setAttribute('aria-checked', p.character === c ? 'true' : 'false'); }
    showOperator(p.character);
    if (center) { centerIn(snapMode, homeMode[p.mode]); centerIn(snapOp, homeOp[p.character]); }
  }

  // ---------------------------------------------------------------- settings screen
  var DEFAULTS = { sens: 1, fov: 78, quality: 'high', invertY: false, touchScale: 1, touchOpacity: 0.85, difficulty: 'normal', showFps: false, style: 'toon', view: 'first' };
  var styleAtLoad = 'toon';
  function ensureSettings() {
    if (!VA.settings) { VA.settings = {}; for (var k in DEFAULTS) VA.settings[k] = DEFAULTS[k]; }
    if (!VA.saveSettings) VA.saveSettings = function () {
      try { window.localStorage.setItem('va_settings', JSON.stringify(VA.settings)); } catch (e) { /* ignore */ }
      VA.bus.emit('settings', VA.settings);
    };
    if (!VA.resetSettings) VA.resetSettings = function () {
      for (var k in DEFAULTS) VA.settings[k] = DEFAULTS[k];
      VA.saveSettings();
    };
  }
  function commit(key, val) {
    VA.settings[key] = val;
    try { VA.saveSettings(); } catch (e) { console.error(e); }
    applyTouch();
  }
  function srow(parent, label, hint) {
    var r = el('div', 'va-s', parent);
    var t = el('div', 't', r);
    el('span', '', t, label);
    var v = el('span', 'v', t, '');
    var h = hint ? el('div', 'h', r, hint) : null;
    return { row: r, val: v, hint: h };
  }
  function addSlider(parent, label, key, min, max, step, fmt) {
    var r = srow(parent, label);
    var inp = el('input', 'va-range', null);
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
    r.row.insertBefore(inp, r.hint);
    function paint() {
      var v = parseFloat(VA.settings[key]);
      if (isNaN(v)) v = DEFAULTS[key];
      inp.value = v;
      inp.style.setProperty('--pct', ((v - min) / (max - min) * 100) + '%');
      r.val.textContent = fmt(v);
    }
    inp.addEventListener('input', function () {
      commit(key, parseFloat(inp.value));
      paint();
    });
    setCtl.push(paint);
  }
  function addSeg(parent, label, key, opts, hint) {
    var r = srow(parent, label, hint);
    var seg = el('div', 'va-seg', null);
    r.row.insertBefore(seg, r.hint);
    var btns = opts.map(function (o) {
      var b = el('button', '', seg, o[1]); b.type = 'button';
      bindPress(b, function () { commit(key, o[0]); paint(); });
      return b;
    });
    var api = { hint: r.hint };
    function paint() {
      for (var i = 0; i < opts.length; i++) btns[i].classList.toggle('on', VA.settings[key] === opts[i][0]);
    }
    setCtl.push(paint);
    return api;
  }
  function addToggle(parent, label, key) {
    var r = srow(parent, label);
    r.val.style.minWidth = '0';
    var b = el('button', 'va-sw2', r.val, ''); b.type = 'button';
    bindPress(b, function () { commit(key, !VA.settings[key]); paint(); });
    function paint() { var on = !!VA.settings[key]; b.classList.toggle('on', on); b.textContent = on ? 'ON' : 'OFF'; }
    setCtl.push(paint);
  }
  function buildSettings() {
    var sp = panels.settings = el('div', 'va-panel', root);
    var sc = el('div', 'va-card', sp);
    el('div', 'va-hd', sc, 'SETTINGS');
    var box = el('div', 'va-set', sc);
    addSlider(box, 'Look sensitivity', 'sens', 0.4, 2.5, 0.05, function (v) { return v.toFixed(2) + 'x'; });
    addSlider(box, 'Field of view', 'fov', 60, 100, 1, function (v) { return Math.round(v) + '°'; });
    addSeg(box, 'Graphics quality', 'quality', [['low', 'LOW'], ['medium', 'MEDIUM'], ['high', 'HIGH']]);
    var sty = addSeg(box, 'Graphics style', 'style', [['toon', 'TOON'], ['real', 'REALISTIC']], 'Restart the page to apply');
    sty.hint.classList.add('warn');
    setCtl.push(function () {
      var cur = VA.settings.style || 'toon';
      var need = !!(VA.World && VA.World.needsReload) || cur !== styleAtLoad;
      sty.hint.style.display = need ? '' : 'none';
    });
    addToggle(box, 'Invert look Y', 'invertY');
    addSlider(box, 'Touch controls size', 'touchScale', 0.7, 1.4, 0.05, function (v) { return Math.round(v * 100) + '%'; });
    addSlider(box, 'Touch controls opacity', 'touchOpacity', 0.4, 1, 0.05, function (v) { return Math.round(v * 100) + '%'; });
    addSeg(box, 'Difficulty', 'difficulty', [['easy', 'EASY'], ['normal', 'NORMAL'], ['hard', 'HARD']], 'Takes effect next round.');
    addToggle(box, 'Show FPS', 'showFps');
    addSeg(box, 'Default camera view', 'view', [['first', 'FIRST'], ['third', 'THIRD']]);
    var row = el('div', 'va-row', sc);
    var rs = el('button', 'va-btn sm coral', row, 'RESET DEFAULTS'); rs.type = 'button';
    bindPress(rs, function () { try { VA.resetSettings(); } catch (e) { console.error(e); } refreshSettings(); applyTouch(); });
    els.setBack = el('button', 'va-btn sm', row, 'BACK'); els.setBack.type = 'button';
    bindPress(els.setBack, closeSettings);
  }
  function refreshSettings() { for (var i = 0; i < setCtl.length; i++) setCtl[i](); }
  function applyTouch() {
    if (!root || !VA.settings) return;
    var sc = parseFloat(VA.settings.touchScale), op = parseFloat(VA.settings.touchOpacity);
    if (isNaN(sc)) sc = 1; if (isNaN(op)) op = 0.85;
    sc = Math.max(0.7, Math.min(1.4, sc)); op = Math.max(0.4, Math.min(1, op));
    root.style.setProperty('--ts', sc);
    root.style.setProperty('--to', op);
    stickR = 56 * sc;
  }
  function showPanel(name) {
    for (var k in panels) panels[k].classList.toggle('show', k === name);
    if (name === 'home') refreshHome(true);
  }
  UI.showPanel = showPanel;                          // used by the HUD layout editor (hudedit.js)
  function openSettings(from) {
    settingsFrom = from;
    refreshSettings();
    els.setBack.textContent = 'BACK';
    showPanel('settings');
  }
  function closeSettings() {
    if (settingsFrom === 'pause' && VA.state.playing) showPanel('pause');
    else { showPanel('home'); refreshBest(); }
  }
  function refreshBest() {
    var best = parseInt(lsGet('va_best') || '0', 10) || 0;
    els.homeBest.textContent = best > 0 ? 'BEST SCORE ' + best : '';
  }

  // ---------------------------------------------------------------- pause / quit
  UI.pause = function () {
    if (!VA.state.playing || VA.state.paused) return;
    if (VA.Emotes) VA.Emotes.close();
    VA.state.paused = true;
    stamp = performance.now();
    resetInput();
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* ignore */ }
    if (document.exitPointerLock && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
    showPanel('pause');
    syncCursor();
  };
  UI.resume = function () {
    if (!VA.state.paused) return;
    VA.state.paused = false;
    stamp = performance.now();
    showPanel('');
    requestLock();
    syncCursor();
  };
  function quitHome() {
    VA.state.playing = false;
    VA.state.paused = false;
    resetInput();
    try { if (VA.Enemies && VA.Enemies.stop) VA.Enemies.stop(); } catch (e) { console.error(e); }
    try { if (VA.Enemies && VA.Enemies.clear) VA.Enemies.clear(); } catch (e) { console.error(e); }
    try { if (VA.Pickups && VA.Pickups.clear) VA.Pickups.clear(); } catch (e) { console.error(e); }
    clearHudFx();
    try { if (VA.Player && VA.Player.hideViewmodel) VA.Player.hideViewmodel(); } catch (e) { console.error(e); }
    if (document.exitPointerLock && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
    els.root.classList.remove('playing');
    if (VA.bus && VA.bus.emit) VA.bus.emit('home');
    refreshBest();
    showPanel('home');
  }
  function clearHudFx() {
    dmgTimer = 0; vignetteAlpha = 0;
    els.crouchBtns.forEach(function (b) { b.classList.remove('on'); });
    els.arrow.classList.remove('on');
    els.vig.classList.remove('low');
    els.vig.style.opacity = 0;
    setChip('regen', 0); setChip('boost', 0);
    setShield((VA.state.playing && VA.Player && VA.Player.shield) || 0, 50); // Player.reset already emitted the starting shield
    setScope(false);
    els.banner.classList.remove('go');
    while (els.toasts.firstChild) els.toasts.removeChild(els.toasts.firstChild);
    toasts.length = 0;
  }

  function bindPress(node, fn) {
    node.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
  }

  var releasers = [], releasingAll = false;
  var LOOK_GAIN = 1.0;
  function addLook(dx, dy) {
    VA.input.lookDX += dx * LOOK_GAIN;
    VA.input.lookDY += dy * LOOK_GAIN;
  }
  // Touch button. A press keeps its touch/pointer AND drives look deltas (Fortnite/CODM style),
  // even after the finger leaves the button. Fingers use Touch Events (reliable coordinates on
  // every mobile browser); mouse and pen use Pointer Events so touch-screen laptops work too.
  function touchButton(parent, cls, label, onDown, onUp, noLook) {
    var b = el('div', 'va-tb ' + cls, parent, label);
    var active = false, tid = null, pid = null, px = 0, py = 0;
    function find(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
      return null;
    }
    function release() {
      if (!active) return;
      active = false; tid = null; pid = null; b.classList.remove('press');
      if (onUp) onUp();
    }
    function lookMove(x, y) {
      if (noLook) return;
      var dx = x - px, dy = y - py;
      if (dx * dx + dy * dy < 4) return; // ignore jitter under 2 px
      addLook(dx, dy);
      px = x; py = y;
    }
    // fingers
    b.addEventListener('touchstart', function (e) {
      if (active) return;
      e.preventDefault(); e.stopPropagation();
      var t = e.changedTouches[0];
      active = true; tid = t.identifier; px = t.clientX; py = t.clientY;
      b.classList.add('press');
      onDown();
    }, { passive: false });
    b.addEventListener('touchmove', function (e) {
      if (!active || tid === null) return;
      var t = find(e.changedTouches, tid);
      if (!t) return;
      e.preventDefault(); e.stopPropagation();
      lookMove(t.clientX, t.clientY);
    }, { passive: false });
    function touchEnd(e) {
      if (!active || tid === null || !find(e.changedTouches, tid)) return;
      e.preventDefault(); e.stopPropagation();
      release();
    }
    b.addEventListener('touchend', touchEnd, { passive: false });
    b.addEventListener('touchcancel', touchEnd, { passive: false });
    // mouse and pen
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (active) return;
      e.preventDefault(); e.stopPropagation();
      active = true; pid = e.pointerId; px = e.clientX; py = e.clientY;
      try { b.setPointerCapture(pid); } catch (err) { /* ignore */ }
      b.classList.add('press');
      onDown();
    });
    b.addEventListener('pointermove', function (e) {
      if (pid === null || e.pointerId !== pid) return;
      e.preventDefault(); e.stopPropagation();
      lookMove(e.clientX, e.clientY);
    });
    function pointerEnd(e) {
      if (pid === null || e.pointerId !== pid) return;
      e.preventDefault(); e.stopPropagation();
      try { b.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      release();
    }
    b.addEventListener('pointerup', pointerEnd);
    b.addEventListener('pointercancel', pointerEnd);
    b.addEventListener('lostpointercapture', function (e) { if (pid !== null && e.pointerId === pid) release(); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('dragstart', function (e) { e.preventDefault(); });
    releasers.push(release);
    return b;
  }

  // Desktop round-button cluster: mirrors the touch layout (SWITCH / AIM /
  // RELOAD above, GREN / JUMP / FIRE below) and drives the same VA.input flags.
  function deskButton(parent, cls, label, onDown, onUp) {
    var b = el('button', 'va-tb ' + cls, parent, label);
    b.type = 'button';
    function down(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      b.classList.add('press');
      if (onDown) onDown();
    }
    function up(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      b.classList.remove('press');
      if (onUp) onUp();
    }
    b.addEventListener('mousedown', down);
    b.addEventListener('mouseup', up);
    b.addEventListener('mouseleave', function () { if (b.classList.contains('press')) up(); });
    b.addEventListener('touchstart', down, { passive: false });
    b.addEventListener('touchend', up, { passive: false });
    b.addEventListener('touchcancel', up, { passive: false });
    return b;
  }

  function buildDeskButtons(hud) {
    var layer = el('div', 'va-desk', hud);
    deskButton(layer, 'va-fire', 'FIRE', function () { VA.input.fire = true; }, function () { VA.input.fire = false; });
    deskButton(layer, 'va-aim', 'AIM', function () { VA.input.aim = true; }, function () { VA.input.aim = false; });
    deskButton(layer, 'va-jump', 'JUMP', function () { VA.input.jump = true; });
    deskButton(layer, 'va-reloadb', 'RELOAD', function () { VA.input.reload = true; });
    deskButton(layer, 'va-sw', 'SWITCH', function () { VA.input.switchWeapon = true; });
    els.crouchBtns.push(deskButton(layer, 'va-crouch', 'CROUCH', function () { VA.input.crouchTap = true; }));
    var gb = deskButton(layer, 'va-gren', 'GREN<em>0</em>', function () { VA.input.grenade = true; });
    gb.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); VA.input.grenadeSwitch = true; });
    els.grenBtn = gb;
    els.grenCount = gb.querySelector('em');
  }

  function buildTouch(hud) {
    var layer = el('div', 'va-touch-layer', hud);
    var zl = el('div', 'va-zone l', layer);
    var zr = el('div', 'va-zone r', layer);
    var stick = el('div', 'va-stick', layer);
    var knob = el('i', '', stick);
    el('div', 'va-hintL', layer, '');
    var sTid = null, sPid = null, sx = 0, sy = 0;
    var lTid = null, lPid = null, lx = 0, ly = 0;

    function findTouch(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
      return null;
    }
    function stickEnd() {
      if (sPid !== null) { try { zl.releasePointerCapture(sPid); } catch (err) { /* ignore */ } }
      sPid = null; sTid = null; stick.classList.remove('on');
      VA.input.moveX = 0; VA.input.moveY = 0;
      knob.style.transform = '';
    }
    function stickStart(x, y) {
      sx = x; sy = y;
      stick.style.left = sx + 'px'; stick.style.top = sy + 'px';
      stick.classList.add('on');
      knob.style.transform = '';
    }
    function stickMove(x, y) {
      var R = stickR;
      var dx = x - sx, dy = y - sy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > R) {
        // floating: drag the base along so the stick follows the thumb
        var k = (d - R) / d;
        sx += dx * k; sy += dy * k;
        stick.style.left = sx + 'px'; stick.style.top = sy + 'px';
        dx = x - sx; dy = y - sy; d = Math.sqrt(dx * dx + dy * dy) || 1;
      }
      var nx = dx / R, ny = dy / R;
      var m = Math.sqrt(nx * nx + ny * ny);
      if (m > 1) { nx /= m; ny /= m; m = 1; }
      var dz = 0.12;
      if (m < dz) { nx = 0; ny = 0; }
      VA.input.moveX = nx;
      VA.input.moveY = -ny;
      knob.style.transform = 'translate(' + (nx * R * 0.8) + 'px,' + (ny * R * 0.8) + 'px)';
    }
    // left zone = movement stick (fingers via Touch Events, pen via Pointer Events; mouse keeps aim + fire)
    zl.addEventListener('touchstart', function (e) {
      e.preventDefault(); e.stopPropagation();
      var t = e.changedTouches[0];
      if (!t || sTid !== null || sPid !== null) return;
      sTid = t.identifier; stickStart(t.clientX, t.clientY);
    }, { passive: false });
    zl.addEventListener('touchmove', function (e) {
      if (sTid === null) return;
      var t = findTouch(e.changedTouches, sTid);
      if (!t) return;
      e.preventDefault(); e.stopPropagation();
      stickMove(t.clientX, t.clientY);
    }, { passive: false });
    function stickTouchEnd(e) {
      if (sTid === null || !findTouch(e.changedTouches, sTid)) return;
      e.preventDefault(); e.stopPropagation();
      stickEnd();
    }
    zl.addEventListener('touchend', stickTouchEnd, { passive: false });
    zl.addEventListener('touchcancel', stickTouchEnd, { passive: false });
    zl.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'pen') return;
      e.preventDefault(); e.stopPropagation();
      if (sPid !== null || sTid !== null) return;
      sPid = e.pointerId;
      try { zl.setPointerCapture(sPid); } catch (err) { /* ignore */ }
      stickStart(e.clientX, e.clientY);
    });
    zl.addEventListener('pointermove', function (e) {
      if (sPid === null || e.pointerId !== sPid) return;
      e.preventDefault(); e.stopPropagation();
      stickMove(e.clientX, e.clientY);
    });
    function stickPointerEnd(e) {
      if (sPid === null || e.pointerId !== sPid) return;
      e.preventDefault(); e.stopPropagation();
      stickEnd();
    }
    zl.addEventListener('pointerup', stickPointerEnd);
    zl.addEventListener('pointercancel', stickPointerEnd);
    zl.addEventListener('lostpointercapture', function (e) { if (sPid !== null && e.pointerId === sPid) stickEnd(); });

    // right zone = look drag (fingers via Touch Events, pen via Pointer Events; mouse keeps aim + fire)
    zr.addEventListener('touchstart', function (e) {
      e.preventDefault(); e.stopPropagation();
      var t = e.changedTouches[0];
      if (!t || lTid !== null || lPid !== null) return;
      lTid = t.identifier; lx = t.clientX; ly = t.clientY;
    }, { passive: false });
    zr.addEventListener('touchmove', function (e) {
      if (lTid === null) return;
      var t = findTouch(e.changedTouches, lTid);
      if (!t) return;
      e.preventDefault(); e.stopPropagation();
      addLook(t.clientX - lx, t.clientY - ly);
      lx = t.clientX; ly = t.clientY;
    }, { passive: false });
    function lookTouchEnd(e) {
      if (lTid === null || !findTouch(e.changedTouches, lTid)) return;
      e.preventDefault(); e.stopPropagation();
      lTid = null;
    }
    zr.addEventListener('touchend', lookTouchEnd, { passive: false });
    zr.addEventListener('touchcancel', lookTouchEnd, { passive: false });
    zr.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'pen') return;
      e.preventDefault(); e.stopPropagation();
      if (lPid !== null || lTid !== null) return;
      lPid = e.pointerId; lx = e.clientX; ly = e.clientY;
      try { zr.setPointerCapture(lPid); } catch (err) { /* ignore */ }
    });
    zr.addEventListener('pointermove', function (e) {
      if (lPid === null || e.pointerId !== lPid) return;
      e.preventDefault(); e.stopPropagation();
      addLook(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
    });
    function lookPointerEnd(e) {
      if (lPid === null || e.pointerId !== lPid) return;
      e.preventDefault(); e.stopPropagation();
      try { zr.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      lPid = null;
    }
    zr.addEventListener('pointerup', lookPointerEnd);
    zr.addEventListener('pointercancel', lookPointerEnd);
    zr.addEventListener('lostpointercapture', function (e) { if (lPid !== null && e.pointerId === lPid) lPid = null; });

    // buttons sit above the look zone; each tracks its own touch identifier
    touchButton(layer, 'va-fire', 'FIRE', function () { VA.input.fire = true; }, function () { VA.input.fire = false; });
    touchButton(layer, 'va-aim', 'AIM', function () { VA.input.aim = true; }, function () { VA.input.aim = false; });
    touchButton(layer, 'va-jump', 'JUMP', function () { VA.input.jump = true; });
    touchButton(layer, 'va-reloadb', 'RELOAD', function () { VA.input.reload = true; });
    touchButton(layer, 'va-sw', 'SWITCH', function () { VA.input.switchWeapon = true; });
    els.crouchBtns.push(touchButton(layer, 'va-crouch', 'CROUCH', function () { VA.input.crouchTap = true; }));   // tap: crouch / stand; tap while running: slide
    // GRENADE: tap throws, long-press (350 ms) cycles the type
    var gTimer = 0, gLong = false;
    els.grenBtn = touchButton(layer, 'va-gren', 'GREN<em>0</em>', function () {
      gLong = false;
      clearTimeout(gTimer);
      gTimer = setTimeout(function () { gLong = true; VA.input.grenadeSwitch = true; }, 350);
    }, function () {
      clearTimeout(gTimer);
      if (!gLong && !releasingAll) VA.input.grenade = true;
      gLong = false;
    });
    els.grenCount = els.grenBtn.querySelector('em');
    UI._releaseTouch = function () {
      stickEnd();
      if (lPid !== null) { try { zr.releasePointerCapture(lPid); } catch (err) { /* ignore */ } }
      lPid = null; lTid = null;
      releasingAll = true;
      for (var i = 0; i < releasers.length; i++) releasers[i]();
      releasingAll = false;
    };
  }

  // ---------------------------------------------------------------- game flow
  function startGame() {
    VA.state.paused = false;
    hidePanels();
    requestLock();
    try { VA.Game.start(); } catch (e) { console.error(e); }
  }
  function hidePanels() { showPanel(''); }
  function resetInput() {
    var i = VA.input;
    i.moveX = 0; i.moveY = 0; i.lookDX = 0; i.lookDY = 0;
    i.fire = false; i.aim = false; i.crouch = false; i.crouchEdge = false; i.crouchTap = false;
    i.jump = false; i.reload = false; i.switchWeapon = false; i.grenade = false; i.grenadeSwitch = false;
    i.weaponSlot = -1; i.viewToggle = false;
    keys = {};
    if (UI._releaseTouch) UI._releaseTouch();
  }

  function requestLock() {
    if (!canvas) return;
    if (document.pointerLockElement === canvas) return;
    // In an embedded preview (iframe) or any context without pointer-lock
    // permission, requestPointerLock either throws or never resolves. Detect
    // that up front so the mouse-look fallback is active from the first move.
    try {
      if (window !== window.top) { lockRefused = true; }
    } catch (e) { lockRefused = true; }
    if (!canvas.requestPointerLock) { lockRefused = true; return; }
    try {
      var r = canvas.requestPointerLock();
      if (r && typeof r.then === 'function') {
        r.then(function () { /* lock acquired; onLockChange will clear lockRefused */ }).catch(function () { lockRefused = true; });
      } else if (r && typeof r.catch === 'function') {
        r.catch(function () { lockRefused = true; });
      } else {
        // Older browsers return undefined; rely on the timeout below.
      }
    } catch (e) { lockRefused = true; }
    // If the lock is not granted within 150 ms, assume it was refused and
    // enable the free mouse-look fallback so the view never freezes.
    setTimeout(function () {
      if (document.pointerLockElement !== canvas) { lockRefused = true; }
    }, 150);
  }

  // ---------------------------------------------------------------- keyboard / mouse
  function recomputeMove() {
    var x = 0, y = 0;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyW || keys.ArrowUp) y += 1;
    if (keys.KeyS || keys.ArrowDown) y -= 1;
    if (x && y) { x *= 0.7071; y *= 0.7071; }
    VA.input.moveX = x; VA.input.moveY = y;
  }

  function onKeyDown(e) {
    if (!VA.state.playing) {
      if (e.code === 'Escape' && panels.settings.classList.contains('show')) { closeSettings(); return; }
      var ae = document.activeElement;
      var typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
      if ((e.code === 'Enter' || e.code === 'Space') && els.menu.classList.contains('show') && ae && ae.tagName !== 'BUTTON' && !typing) {
        e.preventDefault(); startGame();
      }
      return;
    }
    var c = e.code;
    if (c === 'Escape' || c === 'KeyP') {
      e.preventDefault();
      if (e.repeat) return;
      if (VA.state.paused) {
        if (panels.settings.classList.contains('show')) closeSettings(); else UI.resume();
      } else if (performance.now() - stamp > 400) UI.pause();
      return;
    }
    if (VA.state.paused) return;
    if (c === 'Space' || c.indexOf('Arrow') === 0 || c === 'Tab') e.preventDefault();
    if (e.repeat) {
      // Recover a held movement key after focus loss cleared the key table.
      if (!keys[c] && (c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD' || c.indexOf('Arrow') === 0)) { keys[c] = true; recomputeMove(); }
      return;
    }
    keys[c] = true;
    if (c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD' || c.indexOf('Arrow') === 0) recomputeMove();
    else if (c === 'Space') VA.input.jump = true;
    else if (c === 'KeyR') VA.input.reload = true;
    else if (c === 'KeyQ') VA.input.switchWeapon = true;
    else if (c === 'KeyG') VA.input.grenade = true;
    else if (c === 'KeyT') VA.input.grenadeSwitch = true;
    else if (c === 'KeyV') VA.input.viewToggle = true;
    else if (c === 'KeyC' || c === 'ControlLeft' || c === 'ControlRight') { VA.input.crouch = true; VA.input.crouchEdge = true; }
    else if (c === 'KeyE') { if (VA.Emotes) VA.Emotes.toggle(); }
    else if (c === 'KeyF') {
      if (VA.Player && VA.Player.petDrone) {
        var pn = VA.Player.petDrone();
        if (pn) toast('PET DRONE: GOOD BOY #' + pn, '#ffd23f');
      }
    }
    else if (c.length === 6 && c.indexOf('Digit') === 0 && c.charAt(5) >= '1' && c.charAt(5) <= '9') {
      var dn = parseInt(c.charAt(5), 10);
      if (VA.Emotes && VA.Emotes.isOpen()) VA.Emotes.pick(dn - 1);          // 1-6 choose an emote while the emote menu is open
      else if (dn <= 5) VA.input.weaponSlot = dn - 1;
    }
  }
  function onKeyUp(e) {
    keys[e.code] = false;
    var c = e.code;
    if (c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD' || c.indexOf('Arrow') === 0) recomputeMove();
    else if (c === 'KeyC' || c === 'ControlLeft' || c === 'ControlRight') VA.input.crouch = !!(keys.KeyC || keys.ControlLeft || keys.ControlRight);
  }

  // True for the game view itself, including the touch zones that cover it on
  // touch-capable laptops, so a mouse still aims and fires there.
  function onGameSurface(t) {
    if (t === canvas || t === root) return true;
    return !!(t && t.closest && t.closest('.va-zone'));
  }
  function onMouseMove(e) {
    if (!VA.state.playing || VA.state.paused) return;
    var fromTouch = !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents);
    if (fromTouch) return;
    if (locked) {
      VA.input.lookDX += e.movementX || 0;
      VA.input.lookDY += e.movementY || 0;
    } else if (dragging || (lockRefused && !isTouch)) {
      // No pointer lock (embedded preview, or a device that refused it): let
      // plain mouse movement turn the view on desktop.
      VA.input.lookDX += e.movementX || 0;
      VA.input.lookDY += e.movementY || 0;
    }
  }
  function onMouseDown(e) {
    if (isTouch && e.pointerType === 'touch') return;
    if (!VA.state.playing || VA.state.paused) return;
    if (!onGameSurface(e.target)) return;
    if (e.button === 2) { VA.input.aim = true; return; }
    if (e.button !== 0) return;
    if (!locked && !lockRefused) {
      requestLock();
    }
    // fallback: click-drag to aim (also fires) when pointer lock is refused
    if (!locked) { dragging = true; }
    VA.input.fire = true;
  }
  function onMouseUp(e) {
    if (e.button === 2) { VA.input.aim = false; return; }
    if (e.button !== 0) return;
    VA.input.fire = false;
    dragging = false;
  }
  function onLockChange() {
    locked = document.pointerLockElement === canvas;
    if (locked) { dragging = false; lockRefused = false; document.body.classList.remove('va-fallback-look'); }
    else if (VA.state.playing) {
      VA.input.fire = false;
      if (prevLocked && !VA.state.paused) UI.pause();
      if (lockRefused) document.body.classList.add('va-fallback-look');
    }
    prevLocked = locked;
    syncCursor();
  }
  function syncCursor() {
    var playing = !!(VA.state && VA.state.playing && !VA.state.paused);
    if (playing && (lockRefused || !locked)) document.body.classList.add('va-fallback-look');
    else document.body.classList.remove('va-fallback-look');
  }
  var wheelAcc = 0;
  function onWheel(e) {
    if (!VA.state.playing || VA.state.paused) return;
    if (!onGameSurface(e.target)) return;
    e.preventDefault();
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) >= 40) { wheelAcc = 0; VA.input.switchWeapon = true; }
  }
  function onLockError() { lockRefused = true; locked = false; }

  function bindInput() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('pointerlockerror', onLockError);
    window.addEventListener('blur', resetInput);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { resetInput(); if (VA.state.playing && !VA.state.paused) UI.pause(); } });
    window.addEventListener('contextmenu', function (e) { if (VA.state.playing) e.preventDefault(); });
    // block browser gestures (pinch zoom, scroll) outside menu panels
    function block(e) {
      var t = e.target;
      if (t && t.closest && t.closest('.va-panel')) return;
      if (e.cancelable) e.preventDefault();
    }
    root.addEventListener('touchmove', block, { passive: false });
    if (canvas) canvas.addEventListener('touchmove', block, { passive: false });
    ['gesturestart', 'gesturechange'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }); });
    document.addEventListener('dblclick', function (e) { if (VA.state.playing) e.preventDefault(); });
  }

  // ---------------------------------------------------------------- bus handlers
  function setHealth(cur, max) {
    maxHealth = max || 150;
    var f = Math.max(0, Math.min(1, cur / maxHealth));
    els.hpFill.style.width = (f * 100) + '%';
    els.hpNum.innerHTML = '<b>' + Math.ceil(Math.max(0, cur)) + '</b> / ' + Math.round(maxHealth);
    els.hpBar.className = 'va-bar' + (f > 0 && f < 0.3 ? ' low' : f <= 0.6 ? ' mid' : '');
    els.vig.classList.toggle('low', f > 0 && f < 0.3 && VA.state.playing);
    lastHealth = cur;
  }
  function setShield(cur, max) {
    max = max || 50;
    var f = Math.max(0, Math.min(1, cur / max));
    els.shBar.classList.toggle('on', cur > 0);
    els.shFill.style.width = (f * 100) + '%';
    els.shNum.textContent = Math.ceil(cur);
  }
  function setChip(name, secs) {
    var c = chips[name];
    if (!c) return;
    c.left = secs > 0 ? secs : 0;
    c.box.classList.toggle('on', c.left > 0);
    c.t.textContent = c.left > 0 ? Math.ceil(c.left) + 's' : '';
    var any = chips.regen.left > 0 || chips.boost.left > 0;
    if (any && !chipTimer) { chipLast = performance.now(); chipTimer = setInterval(tickChips, 250); }
    else if (!any && chipTimer) { clearInterval(chipTimer); chipTimer = 0; }
  }
  function tickChips() {
    var now = performance.now(), dt = (now - chipLast) / 1000;
    chipLast = now;
    if (VA.state.paused) return;
    for (var k in chips) if (chips[k].left > 0) setChip(k, chips[k].left - dt);
  }
  function toast(label, color) {
    var t = el('div', 'va-toast', null, '<s></s>');
    t.firstChild.style.background = color;
    t.appendChild(document.createTextNode(label));
    els.toasts.appendChild(t);
    toasts.push(t);
    while (toasts.length > 3) { var o = toasts.shift(); if (o.parentNode) o.parentNode.removeChild(o); }
    setTimeout(function () {
      var i = toasts.indexOf(t);
      if (i >= 0) toasts.splice(i, 1);
      if (t.parentNode) t.parentNode.removeChild(t);
    }, 1650);
  }
  function hexCss(c) {
    if (typeof c === 'number') return '#' + ('000000' + c.toString(16)).slice(-6);
    return c || '#ffffff';
  }

  function showPop(x, y, z, pts) {
    if (!VA.camera || !window.THREE) return;
    var v = showPop.v || (showPop.v = new THREE.Vector3());
    v.set(x, y, z).project(VA.camera);
    if (v.z > 1) return; // behind the camera
    var w = window.innerWidth, h = window.innerHeight;
    var sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
    sx = Math.max(40, Math.min(w - 40, sx)); sy = Math.max(60, Math.min(h - 60, sy));
    var pe = popPool[popIdx++ % popPool.length];
    pe.classList.remove('go');
    pe.textContent = '+' + pts;
    pe.style.setProperty('--px', sx + 'px');
    pe.style.setProperty('--py', sy + 'px');
    void pe.offsetWidth;
    pe.classList.add('go');
  }

  function flashHit(kill) {
    var h = els.hit;
    h.classList.remove('go');
    h.classList.toggle('kill', !!kill);
    void h.offsetWidth;
    h.classList.add('go');
  }

  var CALLOUT_TXT = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'RAMPAGE', 'UNSTOPPABLE'];
  function resetCombo() {
    comboN = 0; comboLeft = 0;
    if (VA.Player && VA.Player.setOvercharge) VA.Player.setOvercharge(0);
    if (els.combo) { els.combo.classList.remove('on', 'hot'); }
  }
  function bumpCombo(pts) {
    comboN++;
    comboLeft = COMBO_WINDOW;
    if (!els.combo) return;
    els.combo.classList.add('on');
    els.combo.classList.toggle('hot', comboN >= 4);
    if (VA.Player && VA.Player.setOvercharge) VA.Player.setOvercharge(comboN);
    els.comboN.textContent = 'CHAIN x' + comboN + '  OC ' + Math.min(comboN, 4) + '/4';
    els.comboBar.style.transform = 'scaleX(1)';
    if (comboN >= 2) {
      var txt = comboN < CALLOUT_TXT.length ? CALLOUT_TXT[comboN] : 'GODLIKE x' + comboN;
      var co = els.callout;
      co.textContent = txt;
      co.classList.remove('go');
      void co.offsetWidth;
      co.classList.add('go');
      var bonus = Math.floor((pts || 0) * 0.2 * (comboN - 1));
      if (bonus > 0 && VA.addScore) VA.addScore(bonus);
    }
    startLoop();
  }

  function bindBus() {
    var bus = VA.bus;
    bus.on('health', function (cur, max) {
      if (cur < lastHealth - 0.01 && VA.state.playing) { vignetteAlpha = Math.min(1, 0.55 + (lastHealth - cur) / 40); }
      setHealth(cur, max);
    });
    bus.on('ammo', function (mag, res) {
      els.ammo.innerHTML = pad(mag) + '<small>/ ' + pad(res) + '</small>';
      els.ammoBox.classList.toggle('empty', mag <= 0);
    });
    bus.on('shield', function (cur, max) { setShield(cur, max); });
    bus.on('status', function (name, secs) { setChip(name, secs); });
    bus.on('pickup', function (kind, label, color) { toast(String(label || kind || '').toUpperCase(), hexCss(color)); });
    // One cheap scare per run: when the first Warden arrives, flash a glitchy
    // GAME OVER for a moment (CSS only, no extra GPU work) and take it back.
    var fearDone = false;
    function fearFlash() {
      if (fearDone || document.querySelector('.va-fear')) return;
      fearDone = true;
      var d = document.createElement('div');
      d.className = 'va-fear';
      d.textContent = 'GAME OVER';
      document.body.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 430);
    }
    bus.on('start', function () { fearDone = false; });
    bus.on('toast', function (label, color) {
      var text = String(label || '').toUpperCase();
      toast(text, hexCss(color));
      if (!fearDone && text.indexOf('WARDEN INBOUND') >= 0) setTimeout(fearFlash, 650);
    });
    bus.on('view', function (mode) {
      if (!VA.state.playing) return;
      toast(mode === 'third' ? 'THIRD PERSON' : 'FIRST PERSON', '#8fd3ff');
    });
    bus.on('settings', function () { applyTouch(); refreshSettings(); });
    bus.on('weapon', function (name) { els.weapon.textContent = String(name || '').toUpperCase(); });
    bus.on('reloading', function (on) { els.reload.classList.toggle('on', !!on); });
    bus.on('stance', function (st) { els.crouchBtns.forEach(function (b) { b.classList.toggle('on', st !== 'stand'); }); });
    bus.on('wave', function (n) { els.wave.textContent = 'WAVE ' + n; showBanner(n); });
    bus.on('weapons', function (names, idx) { setWeapons(names, idx); });
    bus.on('grenades', function (counts, type) { setGrenades(counts, type); });
    bus.on('scope', function (on) { setScope(on); });
    bus.on('left', function (n) { els.left.textContent = n + (n === 1 ? ' ENEMY LEFT' : ' ENEMIES LEFT'); });
    bus.on('score', function (s) { els.score.textContent = pad(s); });
    bus.on('hit', function (kill) { flashHit(kill); });
    bus.on('killed', function (x, y, z, pts) {
      if (pts > 0) { showPop(x, y, z, pts); bumpCombo(pts); }
    });
    bus.on('damaged', function (dx, dz) {
      dmgDirX = dx; dmgDirZ = dz; dmgTimer = 1.4;
      vignetteAlpha = Math.max(vignetteAlpha, 0.8);
      updateArrow();
      els.arrow.classList.add('on');
      startLoop();
    });
    bus.on('start', function () {
      hidePanels();
      resetInput();
      els.root.classList.add('playing');
      VA.state.paused = false;
      syncCursor();
      clearHudFx();
      els.wave.textContent = 'WAVE 1';
      els.left.textContent = '';
      resetCombo();
      if (VA.profile && VA.profile.mode === 'unplugged') toast('UNPLUGGED - NO REHEAT', '#bfe9ff');
      startLoop();
    });
    bus.on('gameover', function (score, wave) {
      resetInput();
      VA.state.paused = false;
      els.root.classList.remove('playing');
      els.vig.classList.remove('low');
      els.arrow.classList.remove('on');
      setChip('regen', 0); setChip('boost', 0);
      setScope(false);
      resetCombo();
      if (document.exitPointerLock && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
      var prev = parseInt(lsGet('va_best') || '0', 10) || 0;
      var isNew = score > prev;
      var best = isNew ? score : prev;
      if (isNew) lsSet('va_best', String(score));
      els.goScore.textContent = pad(score);
      els.goWave.textContent = pad(wave);
      els.goBest.textContent = pad(best);
      els.newBest.textContent = isNew && score > 0 ? 'NEW BEST!' : '';
      showPanel('over');
    });
  }

  // ---------------------------------------------------------------- per frame (arrow + vignette)
  function updateArrow() {
    var P = VA.Player, yaw = (P && P.yaw) || 0;
    var sy = Math.sin(yaw), cy = Math.cos(yaw);
    var fx = -sy, fz = -cy, rx = cy, rz = -sy;
    var a = dmgDirX * rx + dmgDirZ * rz, b = dmgDirX * fx + dmgDirZ * fz;
    dmgAngle = Math.atan2(a, b) * 180 / Math.PI;
    els.arrow.style.transform = 'rotate(' + dmgAngle.toFixed(1) + 'deg)';
  }

  var lastT = 0;
  function loop(now) {
    var dt = Math.min(0.1, (now - lastT) / 1000 || 0.016);
    lastT = now;
    var busy = false;
    if (vignetteAlpha > 0) {
      vignetteAlpha = Math.max(0, vignetteAlpha - dt * 1.4);
      els.vig.style.opacity = vignetteAlpha.toFixed(3);
      busy = true;
    }
    if (dmgTimer > 0) {
      dmgTimer -= dt;
      updateArrow();
      if (dmgTimer <= 0) els.arrow.classList.remove('on');
      busy = true;
    }
    if (comboN > 0) {
      comboLeft -= dt;
      if (comboLeft <= 0) resetCombo();
      else { els.comboBar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, comboLeft / COMBO_WINDOW)).toFixed(3) + ')'; busy = true; }
    }
    if (busy) requestAnimationFrame(loop); else rafOn = false;
  }
  function startLoop() {
    if (rafOn) return;
    rafOn = true; lastT = performance.now();
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- public
  UI.init = function () {
    if (UI._inited) return;
    UI._inited = true;
    root = els.root = document.getElementById('ui');
    if (!root) { root = document.createElement('div'); root.id = 'ui'; document.body.appendChild(root); els.root = root; }
    canvas = document.getElementById('game');
    ensureSettings();
    styleAtLoad = (VA.World && VA.World.style) || VA.settings.style || 'toon';
    build();
    applyTouch();
    refreshSettings();
    bindInput();
    bindBus();
    setHealth(150, 150);
    setShield(0, 50);
    setGrenades(null, null);
    refreshHome(true);
    refreshBest();
  };
  UI.showMenu = function () { refreshBest(); showPanel('home'); };
})();
