/* Vanguard Arena preview: player.js (Agent A)
 * First-person controller, five weapons, grenades, ADS, characters, viewmodels, tracers.
 * Classic script, attaches to VA.Player.
 */
(function () {
  'use strict';
  var VA = window.VA = window.VA || {};
  var THREE = window.THREE;

  // ---------------------------------------------------------------- constants
  var EYE = 1.6, RADIUS = 0.4, HEIGHT = 1.8;
  var SPEED = 7.5, GROUND_ACCEL = 75, GROUND_DECEL = 60, AIR_ACCEL = 20, AIR_DECEL = 1.5;
  var JUMP_V = 8.5, GRAVITY = 24, MAX_FALL = 45;
  var EPS = 0.01, PUSH = 0.0005;
  var PITCH_MAX = 1.45;
  var DEFAULT_HP = 150, MAX_SHIELD = 50;
  var D2R = Math.PI / 180;
  var OUTLINE = 0.007;
  var BASE_X = 0.27, BASE_Y = -0.26, BASE_Z = -0.5;
  var isTouch = ('ontouchstart' in window) || (navigator && navigator.maxTouchPoints > 0);
  var LOOK_SENS = isTouch ? 0.0045 : 0.0024;

  // grenade constants
  var G_SPEED = 17, G_GRAV = 20, G_REST = 0.45, G_R = 0.11, G_MAX = 9;
  var GTYPES = ['frag', 'stun', 'fire'];
  var GDEF = {
    frag: { color: 0xff5d5d, fuse: 1.6 },
    stun: { color: 0x8a5cff, fuse: 1.2 },
    fire: { color: 0xff9f1c, fuse: 99 }
  };

  var WEAPONS = [
    {
      id: 'rifle', name: 'ASSAULT RIFLE', magSize: 30, reserveStart: 150, reserveMax: 240,
      interval: 0.09, damage: 20, pellets: 1, spread: 0.4 * D2R,
      bloomAdd: 0.28 * D2R, bloomMax: 2.8 * D2R, bloomDecay: 5 * D2R, moveSpread: 0.9 * D2R,
      reloadTime: 1.4, perShell: false, killAmmo: 6, zoom: 1.25,
      adsY: -0.1, adsZ: -0.42,
      kickPitch: 0.011, kickYaw: 0.004, kickZ: 0.035, kickRot: 0.035,
      flashScale: 1.0, flashTime: 0.05, tracerColor: 0xffe27a, tracerLen: 5, tracerW: 0.022, flashColor: 0xffd45a
    },
    {
      id: 'smg', name: 'SMG', magSize: 40, reserveStart: 200, reserveMax: 320,
      interval: 0.06, damage: 12, pellets: 1, spread: 1.2 * D2R,
      bloomAdd: 0.18 * D2R, bloomMax: 3.2 * D2R, bloomDecay: 6 * D2R, moveSpread: 1.2 * D2R,
      reloadTime: 1.5, perShell: false, killAmmo: 8, zoom: 1.25,
      adsY: -0.092, adsZ: -0.4,
      kickPitch: 0.0055, kickYaw: 0.003, kickZ: 0.02, kickRot: 0.02,
      flashScale: 0.8, flashTime: 0.04, tracerColor: 0x8ff0ff, tracerLen: 4, tracerW: 0.018, flashColor: 0x9fe8ff
    },
    {
      id: 'shotgun', name: 'SHOTGUN', magSize: 6, reserveStart: 36, reserveMax: 60,
      interval: 0.85, damage: 12, pellets: 8, spread: 5 * D2R,
      bloomAdd: 0, bloomMax: 0, bloomDecay: 1, moveSpread: 0.6 * D2R,
      reloadTime: 0.5, perShell: true, killAmmo: 2, zoom: 1.25,
      adsY: -0.095, adsZ: -0.42,
      kickPitch: 0.075, kickYaw: 0.01, kickZ: 0.13, kickRot: 0.16,
      flashScale: 1.9, flashTime: 0.07, tracerColor: 0xffa24a, tracerLen: 3.5, tracerW: 0.03, flashColor: 0xff9a3a
    },
    {
      id: 'sniper', name: 'SNIPER', magSize: 5, reserveStart: 25, reserveMax: 40,
      interval: 1.2, damage: 140, pellets: 1, spread: 2.5 * D2R, adsSpread: 0.02 * D2R,
      bloomAdd: 0, bloomMax: 0, bloomDecay: 1, moveSpread: 3.5 * D2R,
      reloadTime: 2.3, perShell: false, killAmmo: 1, zoom: 3.2, adsSpeed: 6,
      adsY: -0.12, adsZ: -0.45,
      kickPitch: 0.085, kickYaw: 0.01, kickZ: 0.16, kickRot: 0.14,
      flashScale: 1.6, flashTime: 0.07, tracerColor: 0xffffff, tracerLen: 14, tracerW: 0.034, flashColor: 0xfff2c0
    },
    {
      id: 'revolver', name: 'REVOLVER', magSize: 6, reserveStart: 36, reserveMax: 60,
      interval: 0.4, damage: 55, pellets: 1, spread: 0.5 * D2R,
      bloomAdd: 0.7 * D2R, bloomMax: 2.6 * D2R, bloomDecay: 5 * D2R, moveSpread: 1.0 * D2R,
      reloadTime: 1.9, perShell: false, killAmmo: 2, zoom: 1.25,
      adsY: -0.078, adsZ: -0.38,
      kickPitch: 0.06, kickYaw: 0.012, kickZ: 0.1, kickRot: 0.18,
      flashScale: 1.5, flashTime: 0.06, tracerColor: 0xffcf5a, tracerLen: 5, tracerW: 0.028, flashColor: 0xffb84a
    }
  ];
  var NW = WEAPONS.length;
  var WEAPON_NAMES = [];
  for (var wi = 0; wi < NW; wi++) WEAPON_NAMES.push(WEAPONS[wi].name);

  // ---------------------------------------------------------------- state
  var P = VA.Player = VA.Player || {};
  P.pos = new THREE.Vector3(0, 0, 8);
  P.vel = new THREE.Vector3();
  P.yaw = 0;
  P.pitch = 0;
  P.height = HEIGHT;
  P.radius = RADIUS;
  P.dead = false;
  P.health = DEFAULT_HP;
  P.maxHealth = DEFAULT_HP;
  P.shield = 0;
  P.maxShield = MAX_SHIELD;
  P.onGround = true;
  P.weaponIndex = 0;
  P.grenades = { frag: 2, stun: 1, fire: 1 };
  P.grenadeType = 'frag';
  P.weaponNames = WEAPON_NAMES;
  P.view = 'first';

  var inited = false, listening = false;
  var vm = null, models = [], flashes = [], muzzles = [];
  var HM = null;               // hand materials (skin/outfit/accent), recoloured per character
  var matCache = {};
  var tracers = [], tracerIdx = 0, tracerGeo = null, tracerMats = {};
  var Z_AXIS = new THREE.Vector3(0, 0, 1);
  var tmpDir = new THREE.Vector3();
  var tmpV = new THREE.Vector3();

  var ammo = [];
  for (var ai = 0; ai < NW; ai++) ammo.push({ mag: WEAPONS[ai].magSize, reserve: WEAPONS[ai].reserveStart });
  var cur = 0;
  var cooldown = 0, bloom = 0, reloading = false, reloadTimer = 0, reloadTotal = 1, autoReload = false;
  var jumpBuf = 0, onGround = true, landDip = 0;
  var bobPhase = 0, bobAmp = 0, roll = 0;
  var recoilP = 0, recoilY = 0, kickZ = 0, kickRot = 0, shake = 0;
  var swayX = 0, swayY = 0, swayRY = 0, swayRX = 0;
  var swapping = false, swapT = 0, swapTarget = 0, swapSwitched = false;
  var reloadAnim = 0, wallPush = 0;
  var pumpClock = 99, flashT = 0, T = 0;
  var drumSpin = 0;

  // character modifiers (set in reset)
  var maxHP = DEFAULT_HP, charSpeed = 1, charRecoil = 1, healMul = 1, killHeal = 0;

  // aim down sights
  var adsT = 0, scoped = false, fovTouched = false, zoomRatio = 1;

  // timed effects and settings
  var regenFx = [], regenActive = false, regenSecInt = -1;
  var boostMult = 1, boostT = 0;
  var sensMul = 1, invertY = false, busHooked = false;

  // grenades
  var gRoot = null, gPool = [], gGeo = null, grenadeCd = 0;
  var trailPool = [], trailIdx = 0, trailGeo = null, trailMats = {};
  var fxPool = [], fxIdx = 0, fxGeo = null;

  // enemy hit accumulation (reused)
  var hitEnemies = [], hitDmg = [], hitPts = [];

  // third-person view: body rig, world-held guns, shoulder camera
  var bodyRoot = null, bodyParts = {}, worldGuns = [], worldMuzzles = [], worldFlashes = [];
  var tpsPos = new THREE.Vector3(), tpsInited = false;
  var moveYawSm = 0, moveYawSet = false;
  var throwAnimT = 0, hitFlinchT = 0;
  var curEffectiveView = 'first';
  var tmpV2 = new THREE.Vector3();

  // ---------------------------------------------------------------- helpers
  function emit() {
    if (VA.bus && VA.bus.emit) VA.bus.emit.apply(VA.bus, arguments);
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function approach(v, target, maxDelta) {
    if (v < target) return Math.min(v + maxDelta, target);
    return Math.max(v - maxDelta, target);
  }
  function W() { return WEAPONS[cur]; }
  function applySettings() {
    var st = VA.settings;
    if (!st) { sensMul = 1; invertY = false; return; }
    sensMul = clamp(+st.sens || 1, 0.4, 2.5);
    invertY = !!st.invertY;
  }
  function hookBus() {
    if (busHooked || !VA.bus || !VA.bus.on) return;
    busHooked = true;
    VA.bus.on('settings', applySettings);
  }
  applySettings();
  hookBus();
  function emitAmmo() { emit('ammo', ammo[cur].mag, ammo[cur].reserve); }
  function emitWeapons() { emit('weapons', WEAPON_NAMES.slice(), cur); }
  function emitGrenades() {
    emit('grenades', { frag: P.grenades.frag, stun: P.grenades.stun, fire: P.grenades.fire }, P.grenadeType);
  }
  function restoreFov() {
    adsT = 0; zoomRatio = 1;
    if (!fovTouched || !VA.camera) return;
    var bf = (VA.settings && +VA.settings.fov) || 78;
    if (Math.abs(VA.camera.fov - bf) > 0.01) { VA.camera.fov = bf; VA.camera.updateProjectionMatrix(); }
    fovTouched = false;
  }
  function emitScope(v) {
    if (scoped === v) return;
    scoped = v;
    emit('scope', v);
  }

  // MeshBasicMaterial colours need linear conversion now that the renderer outputs sRGB
  function basicMat(opts) {
    var m = new THREE.MeshBasicMaterial(opts);
    if (m.color && m.color.convertSRGBToLinear) m.color.convertSRGBToLinear();
    m.toneMapped = false;
    return m;
  }

  function makeHM() {
    if (HM) return;
    function m(h) { return VA.toon ? VA.toon(h) : new THREE.MeshLambertMaterial({ color: h }); }
    HM = { skin: m(0xffc58a), outfit: m(0xff6b57), accent: m(0xffd23f), hair: m(0x2b1d14) };
  }
  function mat(hex) {
    if (typeof hex === 'string' && HM && HM[hex]) return HM[hex];
    var m = matCache[hex];
    if (!m) {
      m = VA.toon ? VA.toon(hex) : new THREE.MeshLambertMaterial({ color: hex });
      matCache[hex] = m;
    }
    return m;
  }
  function getCharacter() {
    var c = null;
    try { if (VA.character) c = VA.character(); } catch (e) { c = null; }
    return c || {};
  }
  function applyCharacterColors(ch) {
    if (!HM) return;
    try {
      // VA.toon stores linear colours (renderer outputs sRGB), so convert here too
      if (ch.skin !== undefined) HM.skin.color.set(ch.skin).convertSRGBToLinear();
      if (ch.outfit !== undefined) HM.outfit.color.set(ch.outfit).convertSRGBToLinear();
      if (ch.accent !== undefined) HM.accent.color.set(ch.accent).convertSRGBToLinear();
      if (ch.hair !== undefined && HM.hair) HM.hair.color.set(ch.hair).convertSRGBToLinear();
    } catch (e) { /* ignore bad colours */ }
  }

  function part(parent, geo, hex, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(geo, mat(hex));
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    if (VA.addOutline) { try { VA.addOutline(m, OUTLINE); } catch (e) { /* ignore */ } }
    parent.add(m);
    return m;
  }
  function box(parent, w, h, l, hex, x, y, z, rx, ry, rz) {
    return part(parent, new THREE.BoxGeometry(w, h, l), hex, x, y, z, rx, ry, rz);
  }
  function cyl(parent, r, len, hex, x, y, z, seg) {
    var g = new THREE.CylinderGeometry(r, r, len, seg || 10);
    g.rotateX(Math.PI / 2); // axis along z
    return part(parent, g, hex, x, y, z);
  }
  // round ball-joint / head primitive - matches the sphere accents already
  // used throughout the enemy rigs, so the player reads as part of the same
  // round-and-cute family instead of an all-flat-box outlier.
  function ball(parent, r, hex, x, y, z) {
    return part(parent, new THREE.SphereGeometry(r, 12, 9), hex, x, y, z);
  }

  // ---------------------------------------------------------------- viewmodels
  function buildFlash(color, big) {
    var g = new THREE.Group();
    var m = basicMat({
      color: color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    var core = basicMat({
      color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    var c = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), core);
    g.add(c);
    var a = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.06), m); g.add(a);
    var b = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.06), m); b.rotation.z = Math.PI / 2; g.add(b);
    var d = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.05), m); d.rotation.z = Math.PI / 4; g.add(d);
    var s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.07), m);
    s1.rotation.y = Math.PI / 2; s1.position.z = -0.14; g.add(s1);
    var s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.07), m);
    s2.rotation.y = Math.PI / 2; s2.rotation.x = Math.PI / 2; s2.position.z = -0.14; g.add(s2);
    g.renderOrder = 20;
    g.traverse(function (o) { o.frustumCulled = false; });
    g.visible = false;
    return g;
  }

  function addMuzzle(g, y, z) {
    var muzzle = new THREE.Object3D();
    muzzle.position.set(0, y, z);
    g.add(muzzle);
    g.userData.muzzle = muzzle;
  }

  function buildRifle() {
    var g = new THREE.Group();
    var NAVY = 0x3b4a7a, TEAL = 0x2ec4b6, CORAL = 0xff6b57, YEL = 0xffd23f, VIO = 0x7a5cff, DARK = 0x262a45;
    box(g, 0.085, 0.115, 0.42, NAVY, 0, 0, -0.05);          // receiver
    box(g, 0.05, 0.03, 0.16, YEL, 0, 0.073, -0.08);          // top rail
    box(g, 0.016, 0.045, 0.016, YEL, 0, 0.07, -0.43);        // front sight
    box(g, 0.075, 0.085, 0.24, CORAL, 0, -0.008, -0.34);     // handguard
    cyl(g, 0.017, 0.22, DARK, 0, 0.005, -0.56, 10);          // barrel
    cyl(g, 0.026, 0.06, YEL, 0, 0.005, -0.67, 10);           // muzzle brake
    var mag = box(g, 0.052, 0.17, 0.075, TEAL, 0, -0.14, -0.02, 0.18, 0, 0); // magazine
    box(g, 0.048, 0.12, 0.055, DARK, 0, -0.11, 0.13, -0.3, 0, 0);            // grip
    box(g, 0.065, 0.09, 0.17, VIO, 0, -0.012, 0.26);          // stock
    // hands and sleeves (character coloured)
    box(g, 0.08, 0.075, 0.12, 'skin', 0, -0.07, -0.34);         // left hand on handguard
    box(g, 0.075, 0.08, 0.1, 'accent', 0, -0.1, -0.2);          // left cuff
    box(g, 0.07, 0.07, 0.26, 'outfit', -0.01, -0.15, -0.05, 0.3, 0, 0); // left sleeve
    box(g, 0.065, 0.075, 0.085, 'skin', 0, -0.15, 0.13);       // right hand on grip
    box(g, 0.07, 0.07, 0.3, 'outfit', 0.04, -0.2, 0.34, 0.35, 0, 0); // right sleeve
    box(g, 0.074, 0.05, 0.05, 'accent', 0.02, -0.17, 0.2, 0.35, 0, 0); // right cuff
    g.userData.mag = mag;
    g.userData.magBaseY = mag.position.y;
    addMuzzle(g, 0.005, -0.71);
    return g;
  }

  function buildSMG() {
    var g = new THREE.Group();
    var NAVY = 0x3b4a7a, TEAL = 0x2ec4b6, CORAL = 0xff6b57, YEL = 0xffd23f, VIO = 0x7a5cff, DARK = 0x262a45;
    box(g, 0.08, 0.1, 0.3, VIO, 0, 0, -0.02);                // body
    box(g, 0.05, 0.025, 0.2, TEAL, 0, 0.062, -0.04);         // top cover
    box(g, 0.014, 0.03, 0.014, YEL, 0, 0.09, -0.15);         // sight post
    box(g, 0.062, 0.07, 0.14, DARK, 0, 0.0, -0.24);          // shroud
    cyl(g, 0.026, 0.2, NAVY, 0, 0.0, -0.4, 10);              // suppressor
    cyl(g, 0.03, 0.025, YEL, 0, 0.0, -0.5, 10);              // suppressor tip
    var mag = box(g, 0.045, 0.23, 0.058, YEL, 0, -0.16, -0.05, 0.08, 0, 0); // long magazine
    box(g, 0.04, 0.1, 0.04, DARK, 0, -0.09, -0.19);          // foregrip
    box(g, 0.046, 0.115, 0.05, DARK, 0, -0.1, 0.1, -0.3, 0, 0); // pistol grip
    box(g, 0.03, 0.04, 0.2, DARK, 0, 0.0, 0.2);              // wire stock
    box(g, 0.05, 0.09, 0.03, CORAL, 0, -0.01, 0.31);         // butt pad
    // hands
    box(g, 0.07, 0.07, 0.1, 'skin', 0, -0.14, -0.19);          // left hand on foregrip
    box(g, 0.075, 0.075, 0.07, 'accent', 0, -0.15, -0.115);    // left cuff
    box(g, 0.07, 0.07, 0.26, 'outfit', -0.01, -0.2, -0.0, 0.32, 0, 0); // left sleeve
    box(g, 0.062, 0.07, 0.08, 'skin', 0, -0.14, 0.1);          // right hand
    box(g, 0.068, 0.07, 0.3, 'outfit', 0.04, -0.2, 0.3, 0.35, 0, 0); // right sleeve
    box(g, 0.072, 0.05, 0.05, 'accent', 0.02, -0.165, 0.17, 0.35, 0, 0); // right cuff
    g.userData.mag = mag;
    g.userData.magBaseY = mag.position.y;
    addMuzzle(g, 0.0, -0.53);
    return g;
  }

  function buildShotgun() {
    var g = new THREE.Group();
    var CORAL = 0xff6b57, TEAL = 0x2ec4b6, YEL = 0xffd23f, WOOD = 0xb8643a, DARK = 0x262a45, NAVY = 0x3b4a7a;
    box(g, 0.09, 0.105, 0.32, CORAL, 0, 0, 0.0);              // receiver
    box(g, 0.03, 0.025, 0.1, YEL, 0, 0.068, -0.02);           // top sight block
    cyl(g, 0.028, 0.5, DARK, 0, 0.012, -0.4, 12);             // barrel
    cyl(g, 0.034, 0.05, YEL, 0, 0.012, -0.65, 12);            // muzzle collar
    box(g, 0.012, 0.03, 0.012, YEL, 0, 0.05, -0.62);          // bead sight
    cyl(g, 0.022, 0.42, NAVY, 0, -0.045, -0.32, 10);          // magazine tube
    box(g, 0.072, 0.13, 0.05, DARK, 0, -0.11, 0.1, -0.3, 0, 0); // grip
    box(g, 0.07, 0.11, 0.3, WOOD, 0, -0.02, 0.28, 0.06, 0, 0);  // stock
    box(g, 0.062, 0.075, 0.09, TEAL, 0, -0.01, 0.02);           // accent band
    // pump + left hand move together
    var pump = new THREE.Group();
    pump.position.set(0, -0.065, -0.3);
    box(pump, 0.085, 0.065, 0.17, WOOD, 0, 0, 0);
    box(pump, 0.09, 0.08, 0.1, 'skin', 0, -0.045, 0);
    box(pump, 0.075, 0.08, 0.12, 'accent', 0, -0.07, 0.12, -0.2, 0, 0);
    box(pump, 0.07, 0.07, 0.24, 'outfit', -0.01, -0.11, 0.28, 0.25, 0, 0);
    g.add(pump);
    box(g, 0.065, 0.08, 0.09, 'skin', 0, -0.15, 0.1);          // right hand
    box(g, 0.07, 0.07, 0.3, 'outfit', 0.04, -0.21, 0.32, 0.35, 0, 0); // right sleeve
    box(g, 0.074, 0.05, 0.05, 'accent', 0.02, -0.18, 0.2, 0.35, 0, 0); // right cuff
    g.userData.pump = pump;
    g.userData.pumpBaseZ = pump.position.z;
    addMuzzle(g, 0.012, -0.69);
    return g;
  }

  function buildSniper() {
    var g = new THREE.Group();
    var NAVY = 0x3b4a7a, TEAL = 0x2ec4b6, CORAL = 0xff6b57, YEL = 0xffd23f, WOOD = 0xb8643a, DARK = 0x262a45;
    box(g, 0.07, 0.1, 0.42, NAVY, 0, 0, 0.0);                // receiver
    box(g, 0.075, 0.08, 0.3, CORAL, 0, -0.01, -0.34);        // handguard
    cyl(g, 0.019, 0.5, DARK, 0, 0.005, -0.68, 10);           // long barrel
    cyl(g, 0.03, 0.09, YEL, 0, 0.005, -0.97, 10);            // muzzle brake
    // scope
    cyl(g, 0.036, 0.3, DARK, 0, 0.105, -0.04, 12);           // tube
    cyl(g, 0.05, 0.06, TEAL, 0, 0.105, -0.2, 12);            // objective bell
    cyl(g, 0.044, 0.045, TEAL, 0, 0.105, 0.13, 12);          // eyepiece
    box(g, 0.03, 0.04, 0.03, YEL, 0, 0.06, -0.1);            // front mount
    box(g, 0.03, 0.04, 0.03, YEL, 0, 0.06, 0.04);            // rear mount
    box(g, 0.02, 0.025, 0.03, YEL, 0, 0.15, -0.04);          // turret
    // bolt
    var bolt = new THREE.Group();
    bolt.position.set(0.05, 0.015, 0.1);
    box(bolt, 0.075, 0.016, 0.016, DARK, 0.03, 0, 0);
    part(bolt, new THREE.SphereGeometry(0.022, 8, 6), YEL, 0.08, -0.01, 0);
    g.add(bolt);
    g.userData.bolt = bolt;
    g.userData.boltBaseZ = bolt.position.z;
    var mag = box(g, 0.045, 0.1, 0.07, DARK, 0, -0.1, -0.02);  // box magazine
    box(g, 0.048, 0.12, 0.055, DARK, 0, -0.11, 0.16, -0.3, 0, 0); // grip
    box(g, 0.07, 0.13, 0.36, WOOD, 0, -0.03, 0.4, 0.04, 0, 0);    // stock
    box(g, 0.05, 0.04, 0.16, YEL, 0, 0.05, 0.4);                  // cheek riser
    // hands
    box(g, 0.08, 0.075, 0.12, 'skin', 0, -0.08, -0.36);        // left hand under handguard
    box(g, 0.075, 0.08, 0.09, 'accent', 0, -0.11, -0.25);      // left cuff
    box(g, 0.07, 0.07, 0.26, 'outfit', -0.01, -0.16, -0.1, 0.3, 0, 0);
    box(g, 0.065, 0.075, 0.085, 'skin', 0, -0.15, 0.17);       // right hand
    box(g, 0.07, 0.07, 0.3, 'outfit', 0.04, -0.2, 0.38, 0.35, 0, 0);
    box(g, 0.074, 0.05, 0.05, 'accent', 0.02, -0.17, 0.24, 0.35, 0, 0);
    g.userData.mag = mag;
    g.userData.magBaseY = mag.position.y;
    addMuzzle(g, 0.005, -1.03);
    return g;
  }

  function buildRevolver() {
    var g = new THREE.Group();
    var NAVY = 0x3b4a7a, CORAL = 0xff6b57, YEL = 0xffd23f, WOOD = 0xb8643a, DARK = 0x262a45, TEAL = 0x2ec4b6;
    box(g, 0.058, 0.09, 0.2, NAVY, 0, 0, 0.0);               // frame
    cyl(g, 0.022, 0.34, DARK, 0, 0.018, -0.27, 10);          // barrel
    box(g, 0.03, 0.025, 0.32, YEL, 0, 0.055, -0.22);         // top rib
    box(g, 0.012, 0.03, 0.012, TEAL, 0, 0.08, -0.4);         // front sight
    box(g, 0.02, 0.025, 0.02, TEAL, 0, 0.075, 0.08);         // rear sight
    box(g, 0.03, 0.05, 0.05, DARK, 0, 0.06, 0.1, -0.5, 0, 0); // hammer
    // drum
    var drum = new THREE.Group();
    drum.position.set(0, 0.012, -0.04);
    cyl(drum, 0.055, 0.1, CORAL, 0, 0, 0, 12);
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2;
      cyl(drum, 0.014, 0.104, DARK, Math.cos(a) * 0.033, Math.sin(a) * 0.033, 0, 8);
    }
    g.add(drum);
    g.userData.drum = drum;
    box(g, 0.054, 0.14, 0.07, WOOD, 0, -0.115, 0.1, -0.35, 0, 0); // grip
    box(g, 0.01, 0.04, 0.05, DARK, 0, -0.05, 0.0);               // trigger guard bar
    // hands: right on grip, left cupping
    box(g, 0.065, 0.085, 0.085, 'skin', 0.0, -0.13, 0.115);
    box(g, 0.07, 0.07, 0.3, 'outfit', 0.03, -0.2, 0.32, 0.35, 0, 0);
    box(g, 0.074, 0.05, 0.05, 'accent', 0.02, -0.17, 0.2, 0.35, 0, 0);
    box(g, 0.06, 0.07, 0.09, 'skin', -0.055, -0.115, 0.1);     // left hand
    box(g, 0.065, 0.065, 0.26, 'outfit', -0.07, -0.18, 0.28, 0.35, 0, 0.1);
    box(g, 0.07, 0.05, 0.05, 'accent', -0.06, -0.15, 0.17, 0.35, 0, 0);
    addMuzzle(g, 0.018, -0.45);
    return g;
  }

  // ---------------------------------------------------------------- third-person body + view
  function angleLerp(a, b, t) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function applyViewSetting() {
    var v = VA.settings && VA.settings.view;
    P.view = (v === 'third') ? 'third' : 'first';
  }

  P.setView = function (v) {
    v = (v === 'third') ? 'third' : 'first';
    if (v === P.view) return;
    P.view = v;
    try {
      if (VA.settings) { VA.settings.view = v; if (VA.saveSettings) VA.saveSettings(); }
    } catch (e) { /* storage unavailable */ }
    emit('view', v);
  };
  P.toggleView = function () { P.setView(P.view === 'third' ? 'first' : 'third'); };

  function setWorldGunVisible(show) {
    for (var i = 0; i < worldGuns.length; i++) worldGuns[i].visible = show && (i === cur);
  }

  function buildBody() {
    if (bodyRoot || !VA.scene) return;
    bodyRoot = new THREE.Group();
    bodyRoot.visible = false;

    // Chibi-toon proportions: big head, short chunky limbs, stocky torso -
    // matches the bright stylised mobile-shooter reference art rather than a
    // realistic adult figure. Total height ~1.53 (down from ~1.69) with the
    // head alone now ~1:4.5 of that, vs. ~1:9 before.
    var hips = new THREE.Group();
    hips.position.y = 0.6;
    bodyRoot.add(hips);
    box(hips, 0.38, 0.18, 0.22, 'outfit', 0, 0, 0);

    var torso = new THREE.Group();
    torso.position.y = 0.16;
    hips.add(torso);
    box(torso, 0.42, 0.4, 0.26, 'outfit', 0, 0.2, 0);
    box(torso, 0.34, 0.09, 0.28, 'accent', 0, 0.37, 0);
    box(torso, 0.3, 0.3, 0.16, 'accent', 0, 0.21, 0.18);

    var chestAnchor = new THREE.Object3D();
    chestAnchor.position.set(0, 0.24, -0.18);
    torso.add(chestAnchor);
    bodyParts.chestAnchor = chestAnchor;

    var neck = new THREE.Group();
    neck.position.set(0, 0.4, 0);
    torso.add(neck);
    var head = new THREE.Group();
    neck.add(head);
    ball(head, 0.2, 'skin', 0, 0.19, 0);
    var hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.4), (HM && HM.hair) || mat(0x2b1d14));
    hairMesh.position.set(0, 0.33, -0.02);
    if (VA.addOutline) { try { VA.addOutline(hairMesh, OUTLINE); } catch (e) { /* ignore */ } }
    head.add(hairMesh);
    bodyParts.head = head;

    function buildArm(sign) {
      var shoulder = new THREE.Group();
      shoulder.position.set(sign * 0.26, 0.38, 0);
      torso.add(shoulder);
      ball(shoulder, 0.08, 'outfit', 0, -0.02, 0);
      var upper = new THREE.Group();
      shoulder.add(upper);
      box(upper, 0.11, 0.17, 0.11, 'outfit', 0, -0.09, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.17, 0);
      upper.add(elbow);
      ball(elbow, 0.06, 'skin', 0, 0, 0);
      var fore = new THREE.Group();
      elbow.add(fore);
      box(fore, 0.1, 0.16, 0.1, 'skin', 0, -0.08, 0);
      var hand = new THREE.Object3D();
      hand.position.set(0, -0.17, 0);
      fore.add(hand);
      return { upper: upper, elbow: elbow, hand: hand };
    }
    var armR = buildArm(1), armL = buildArm(-1);
    bodyParts.armR = armR.upper; bodyParts.armL = armL.upper;
    bodyParts.elbowR = armR.elbow; bodyParts.elbowL = armL.elbow;
    bodyParts.handAnchor = armR.hand;

    function buildLeg(sign) {
      var thigh = new THREE.Group();
      thigh.position.set(sign * 0.12, -0.06, 0);
      hips.add(thigh);
      ball(thigh, 0.09, 'outfit', 0, -0.02, 0);
      box(thigh, 0.15, 0.24, 0.17, 'outfit', 0, -0.12, 0);
      var shin = new THREE.Group();
      shin.position.set(0, -0.24, 0);
      thigh.add(shin);
      box(shin, 0.13, 0.22, 0.13, 'accent', 0, -0.11, 0);
      box(shin, 0.14, 0.1, 0.19, 0x2a2a35, 0, -0.25, 0.02);
      return { thigh: thigh, shin: shin };
    }
    var legR = buildLeg(1), legL = buildLeg(-1);
    bodyParts.legR = legR.thigh; bodyParts.legL = legL.thigh;
    bodyParts.shinR = legR.shin; bodyParts.shinL = legL.shin;

    bodyRoot.traverse(function (o) {
      o.frustumCulled = false;
      if (o.isMesh) o.castShadow = true;
    });
    VA.scene.add(bodyRoot);
  }

  // Standalone recolourable figure for a lobby operator-preview scene - NOT
  // the live player body. Mirrors buildBody()'s chibi proportions exactly,
  // but is fully self-contained (own group, own materials built straight
  // from hex colours rather than the HM/mat() shared-material shortcuts) so
  // building or recolouring it can never affect the real player model.
  // Intentionally duplicated rather than shared: safer than refactoring the
  // live buildBody() to take parameters, at the cost of needing both updated
  // if the proportions change again.
  P.buildFigure = function (ch) {
    ch = ch || {};
    var skin = ch.skin || '#e0ac86', hair = ch.hair || '#2b1d14',
      outfit = ch.outfit || '#3f6e55', accent = ch.accent || '#ffd23f';
    function fm(hex) { return VA.toon ? VA.toon(hex) : new THREE.MeshLambertMaterial({ color: hex }); }
    function fpart(parent, geo, hex, x, y, z) {
      var m = new THREE.Mesh(geo, fm(hex));
      m.position.set(x, y, z);
      if (VA.addOutline) { try { VA.addOutline(m, OUTLINE); } catch (e) { /* ignore */ } }
      parent.add(m);
      return m;
    }
    function fbox(parent, w, h, l, hex, x, y, z) { return fpart(parent, new THREE.BoxGeometry(w, h, l), hex, x, y, z); }
    function fball(parent, r, hex, x, y, z) { return fpart(parent, new THREE.SphereGeometry(r, 12, 9), hex, x, y, z); }

    var root = new THREE.Group();
    var hips = new THREE.Group();
    hips.position.y = 0.6;
    root.add(hips);
    fbox(hips, 0.38, 0.18, 0.22, outfit, 0, 0, 0);

    var torso = new THREE.Group();
    torso.position.y = 0.16;
    hips.add(torso);
    fbox(torso, 0.42, 0.4, 0.26, outfit, 0, 0.2, 0);
    fbox(torso, 0.34, 0.09, 0.28, accent, 0, 0.37, 0);
    fbox(torso, 0.3, 0.3, 0.16, accent, 0, 0.21, 0.18);

    var neck = new THREE.Group();
    neck.position.set(0, 0.4, 0);
    torso.add(neck);
    var head = new THREE.Group();
    neck.add(head);
    fball(head, 0.2, skin, 0, 0.19, 0);
    fbox(head, 0.4, 0.16, 0.4, hair, 0, 0.33, -0.02);

    function arm(sign) {
      var shoulder = new THREE.Group();
      shoulder.position.set(sign * 0.26, 0.38, 0);
      torso.add(shoulder);
      fball(shoulder, 0.08, outfit, 0, -0.02, 0);
      var upper = new THREE.Group();
      shoulder.add(upper);
      fbox(upper, 0.11, 0.17, 0.11, outfit, 0, -0.09, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.17, 0);
      upper.add(elbow);
      fball(elbow, 0.06, skin, 0, 0, 0);
      var fore = new THREE.Group();
      elbow.add(fore);
      fbox(fore, 0.1, 0.16, 0.1, skin, 0, -0.08, 0);
    }
    arm(1); arm(-1);

    function leg(sign) {
      var thigh = new THREE.Group();
      thigh.position.set(sign * 0.12, -0.06, 0);
      hips.add(thigh);
      fball(thigh, 0.09, outfit, 0, -0.02, 0);
      fbox(thigh, 0.15, 0.24, 0.17, outfit, 0, -0.12, 0);
      var shin = new THREE.Group();
      shin.position.set(0, -0.24, 0);
      thigh.add(shin);
      fbox(shin, 0.13, 0.22, 0.13, accent, 0, -0.11, 0);
      fbox(shin, 0.14, 0.1, 0.19, 0x2a2a35, 0, -0.25, 0.02);
    }
    leg(1); leg(-1);

    root.traverse(function (o) {
      o.frustumCulled = false;
      if (o.isMesh) o.castShadow = false;
    });
    return root;
  };

  function buildWorldGuns() {
    if (worldGuns.length || !bodyParts.handAnchor) return;
    var defs = [
      { len: 0.5, barrel: 0.018, stock: 0.18, scope: false },
      { len: 0.4, barrel: 0.015, stock: 0.12, scope: false },
      { len: 0.46, barrel: 0.026, stock: 0.2, scope: false },
      { len: 0.74, barrel: 0.017, stock: 0.22, scope: true },
      { len: 0.22, barrel: 0.02, stock: 0, scope: false }
    ];
    for (var i = 0; i < defs.length && i < WEAPONS.length; i++) {
      var d = defs[i], hex = 0x3b4a7a;
      var g = new THREE.Group();
      box(g, 0.07, 0.08, d.len * 0.5, hex, 0, 0, -d.len * 0.22);
      cyl(g, d.barrel, d.len, 0x262a45, 0, 0.01, -d.len * 0.55);
      if (d.stock > 0) box(g, 0.055, 0.07, d.stock, 0x262a45, 0, -0.01, d.stock * 0.5 + 0.08);
      if (d.scope) cyl(g, 0.03, 0.22, 0x2ec4b6, 0, 0.07, -0.1, 10);
      addMuzzle(g, 0.01, -(d.len + 0.08));
      var flash = buildFlash(WEAPONS[i].flashColor);
      g.userData.muzzle.add(flash);
      worldMuzzles.push(g.userData.muzzle);
      worldFlashes.push(flash);
      g.position.set(0, -0.05, -0.15);
      g.visible = (i === 0);
      g.traverse(function (o) { o.frustumCulled = false; });
      bodyParts.handAnchor.add(g);
      worldGuns.push(g);
    }
  }

  function thirdPersonCamera(dt, adsK) {
    var headX = P.pos.x, headY = P.pos.y + EYE, headZ = P.pos.z;
    var tp = clamp(P.pitch, -1.3, 1.3), cp = Math.cos(tp), sp = Math.sin(tp);
    var sy = Math.sin(P.yaw), cyw = Math.cos(P.yaw);
    var fx = -sy * cp, fy = sp, fz = -cyw * cp;
    var rx = cyw, rz = -sy;
    var back = 3.1 - 1.8 * adsK;
    var right = 0.55 * (1 - 0.55 * adsK);
    var up = 0.35;
    var originX = headX, originY = headY + 0.15, originZ = headZ;
    var desX = headX - fx * back + rx * right;
    var desY = headY - fy * back * 0.35 + up;
    var desZ = headZ - fz * back + rz * right;
    var dx = desX - originX, dy = desY - originY, dz = desZ - originZ;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > 1e-4 && VA.rayWorld) {
      var ux = dx / dist, uy = dy / dist, uz = dz / dist;
      var hit = VA.rayWorld(originX, originY, originZ, ux, uy, uz, dist);
      if (hit < dist) {
        var d2 = Math.max(0.3, hit - 0.25);
        desX = originX + ux * d2; desY = originY + uy * d2; desZ = originZ + uz * d2;
      }
    }
    if (!tpsInited) { tpsPos.set(desX, desY, desZ); tpsInited = true; }
    else {
      var k = 1 - Math.exp(-dt * 14);
      tpsPos.x += (desX - tpsPos.x) * k;
      tpsPos.y += (desY - tpsPos.y) * k;
      tpsPos.z += (desZ - tpsPos.z) * k;
    }
    VA.camera.position.copy(tpsPos);
  }

  function updateBody(dt, aiming, firing, isReloading) {
    if (!bodyRoot) return;
    var speedH = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z);
    if (speedH > 0.6) {
      var mYaw = Math.atan2(-P.vel.x, -P.vel.z);
      if (!moveYawSet) { moveYawSm = mYaw; moveYawSet = true; }
      else moveYawSm = angleLerp(moveYawSm, mYaw, Math.min(1, dt * 8));
    } else if (!moveYawSet) {
      moveYawSm = P.yaw; moveYawSet = true;
    }
    var faceAim = aiming || firing || cooldown > 0.05;
    var targetYaw = faceAim ? P.yaw : moveYawSm;
    bodyRoot.rotation.y = angleLerp(bodyRoot.rotation.y, targetYaw, Math.min(1, dt * 10));
    bodyRoot.position.set(P.pos.x, P.pos.y, P.pos.z);

    if (throwAnimT > 0) throwAnimT = Math.max(0, throwAnimT - dt);
    if (hitFlinchT > 0) hitFlinchT = Math.max(0, hitFlinchT - dt);

    var hip = bodyParts;
    var legSwing = Math.sin(bobPhase) * 0.5 * bobAmp;
    if (onGround) {
      hip.legL.rotation.x = legSwing;
      hip.legR.rotation.x = -legSwing;
      hip.shinL.rotation.x = Math.max(0, -legSwing) * 0.8;
      hip.shinR.rotation.x = Math.max(0, legSwing) * 0.8;
    } else {
      hip.legL.rotation.x = 0.25; hip.legR.rotation.x = -0.35;
      hip.shinL.rotation.x = 0.5; hip.shinR.rotation.x = 0.7;
    }

    hip.head.rotation.x = clamp(P.pitch * 0.5, -0.5, 0.6);

    var aimAmt = aiming ? 1 : 0;
    var armSwing = Math.sin(bobPhase + Math.PI) * 0.4 * bobAmp * (1 - aimAmt);
    var tShoulderR = -1.3 * aimAmt + armSwing * 0.3;
    var tShoulderL = -1.1 * aimAmt - armSwing * 0.3;
    if (throwAnimT > 0) {
      var q = 1 - throwAnimT / 0.45;
      tShoulderR = -2.2 + Math.sin(q * Math.PI) * 1.6;
    }
    hip.armR.rotation.x += (tShoulderR - hip.armR.rotation.x) * Math.min(1, dt * 10);
    hip.armL.rotation.x += (tShoulderL - hip.armL.rotation.x) * Math.min(1, dt * 10);
    hip.elbowR.rotation.x = -0.9 * aimAmt - (isReloading ? 0.5 : 0);
    hip.elbowL.rotation.x = -1.0 * aimAmt - (isReloading ? Math.sin(reloadAnim * Math.PI) * 0.6 : 0);

    if (hitFlinchT > 0) {
      var ft = hitFlinchT / 0.25;
      bodyRoot.rotation.z = Math.sin(ft * Math.PI) * 0.12;
      bodyRoot.rotation.x = Math.sin(ft * Math.PI) * -0.05;
    } else {
      bodyRoot.rotation.z = 0; bodyRoot.rotation.x = 0;
    }

    bodyRoot.updateMatrixWorld(true);
  }

  function buildTracers() {
    tracerGeo = new THREE.BoxGeometry(1, 1, 1);
    for (var i = 0; i < 36; i++) {
      var mesh = new THREE.Mesh(tracerGeo, tracerMat(0xffe27a));
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 15;
      VA.scene.add(mesh);
      tracers.push({
        mesh: mesh, active: false, age: 0, total: 0, len: 4,
        sx: 0, sy: 0, sz: 0, dx: 0, dy: 0, dz: 1, w: 0.02
      });
    }
  }
  function tracerMat(hex) {
    var m = tracerMats[hex];
    if (!m) {
      m = basicMat({
        color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false
      });
      tracerMats[hex] = m;
    }
    return m;
  }
  function spawnTracer(sx, sy, sz, ex, ey, ez, w) {
    var t = tracers[tracerIdx];
    tracerIdx = (tracerIdx + 1) % tracers.length;
    var dx = ex - sx, dy = ey - sy, dz = ez - sz;
    var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.01) return;
    t.dx = dx / d; t.dy = dy / d; t.dz = dz / d;
    t.sx = sx; t.sy = sy; t.sz = sz;
    t.total = d; t.age = 0; t.active = true;
    t.len = w.tracerLen; t.w = w.tracerW;
    t.mesh.material = tracerMat(w.tracerColor);
    tmpDir.set(t.dx, t.dy, t.dz);
    t.mesh.quaternion.setFromUnitVectors(Z_AXIS, tmpDir);
    t.mesh.scale.set(t.w, t.w, 0.01);
    t.mesh.position.set(sx, sy, sz);
    t.mesh.visible = true;
  }
  function updateTracers(dt) {
    for (var i = 0; i < tracers.length; i++) {
      var t = tracers[i];
      if (!t.active) continue;
      t.age += dt;
      var head = t.age * 230;
      var tail = Math.max(0, head - t.len);
      if (tail >= t.total) { t.active = false; t.mesh.visible = false; continue; }
      if (head > t.total) head = t.total;
      var seg = Math.max(0.01, head - tail);
      var mid = (head + tail) * 0.5;
      t.mesh.position.set(t.sx + t.dx * mid, t.sy + t.dy * mid, t.sz + t.dz * mid);
      t.mesh.scale.set(t.w, t.w, seg);
    }
  }

  // ---------------------------------------------------------------- grenades
  function gColor(t) {
    var c = VA.GRENADES && VA.GRENADES[t] && VA.GRENADES[t].color;
    if (c === undefined || c === null) return GDEF[t].color;
    try { return new THREE.Color(c).getHex(); } catch (e) { return GDEF[t].color; }
  }
  function trailMat(hex) {
    var m = trailMats[hex];
    if (!m) {
      m = basicMat({ color: hex, fog: false });
      trailMats[hex] = m;
    }
    return m;
  }

  function buildGrenades() {
    gRoot = new THREE.Group();
    VA.scene.add(gRoot);
    gGeo = {
      body: new THREE.SphereGeometry(G_R, 10, 8),
      cap: new THREE.CylinderGeometry(0.035, 0.04, 0.06, 8),
      band: new THREE.CylinderGeometry(G_R * 1.03, G_R * 1.03, 0.035, 10),
      lever: new THREE.BoxGeometry(0.025, 0.1, 0.02)
    };
    for (var i = 0; i < 8; i++) {
      var grp = new THREE.Group();
      var body = part(grp, gGeo.body, 0xff5d5d, 0, 0, 0);
      part(grp, gGeo.cap, 0x262a45, 0, G_R + 0.02, 0);
      part(grp, gGeo.band, 0xf4f1e8, 0, 0, 0);
      part(grp, gGeo.lever, 0xcfd3dc, 0.045, G_R * 0.6, 0, 0, 0, -0.35);
      grp.visible = false;
      gRoot.add(grp);
      gPool.push({
        active: false, group: grp, body: body, vel: new THREE.Vector3(),
        fuse: 0, life: 0, type: 'frag', trailT: 0, spin: 0, spinAxisX: 1, spinAxisZ: 0.4
      });
    }
    trailGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    for (var j = 0; j < 40; j++) {
      var tm = new THREE.Mesh(trailGeo, trailMat(0xffffff));
      tm.visible = false; tm.frustumCulled = false;
      gRoot.add(tm);
      trailPool.push({ mesh: tm, life: 0, total: 0.4 });
    }
    fxGeo = new THREE.SphereGeometry(1, 14, 10);
    for (var k = 0; k < 4; k++) {
      var fm = new THREE.Mesh(fxGeo, basicMat({
        color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false
      }));
      fm.visible = false; fm.frustumCulled = false; fm.renderOrder = 18;
      gRoot.add(fm);
      fxPool.push({ mesh: fm, t: 0, dur: 0.4, r: 4, active: false });
    }
  }

  function clearGrenades() {
    for (var i = 0; i < gPool.length; i++) { gPool[i].active = false; gPool[i].group.visible = false; }
    for (var j = 0; j < trailPool.length; j++) { trailPool[j].life = 0; trailPool[j].mesh.visible = false; }
    for (var k = 0; k < fxPool.length; k++) { fxPool[k].active = false; fxPool[k].mesh.visible = false; }
  }

  P.addGrenades = function (type, n) {
    n = (n === undefined || n === null) ? 1 : n;
    if (!(n > 0)) return;
    if (type === 'any') {
      for (var i = 0; i < GTYPES.length; i++) P.grenades[GTYPES[i]] = Math.min(G_MAX, P.grenades[GTYPES[i]] + n);
    } else if (P.grenades[type] !== undefined) {
      P.grenades[type] = Math.min(G_MAX, P.grenades[type] + n);
    } else { return; }
    emitGrenades();
  };

  function cycleGrenade() {
    var i = GTYPES.indexOf(P.grenadeType);
    P.grenadeType = GTYPES[(i + 1) % GTYPES.length];
    emitGrenades();
  }

  function throwGrenade() {
    if (!gRoot) return;
    var t = P.grenadeType;
    if (!(P.grenades[t] > 0)) {
      var alt = null;
      for (var i = 0; i < GTYPES.length; i++) if (P.grenades[GTYPES[i]] > 0) { alt = GTYPES[i]; break; }
      if (!alt) return;
      t = alt; P.grenadeType = t;
    }
    var g = null;
    for (var j = 0; j < gPool.length; j++) if (!gPool[j].active) { g = gPool[j]; break; }
    if (!g) return;
    var cam = VA.camera;
    var tp = clamp(P.pitch, -1.5, 1.5), cp = Math.cos(tp), sp = Math.sin(tp);
    var sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    var fx = -sy * cp, fy = sp, fz = -cy * cp;
    var rx = cy, rz = -sy;
    // thrown from the chest in third person, from the camera/eye in first person;
    // the flight direction always points where the crosshair (camera yaw/pitch) aims
    var originX = cam.position.x, originY = cam.position.y, originZ = cam.position.z;
    if (curEffectiveView === 'third' && bodyParts.chestAnchor) {
      bodyParts.chestAnchor.getWorldPosition(tmpV2);
      originX = tmpV2.x; originY = tmpV2.y; originZ = tmpV2.z;
    }
    var back = 0.45;
    if (VA.rayWorld) {
      var dW = VA.rayWorld(originX, originY, originZ, fx, fy, fz, 0.7);
      if (dW < 0.7) back = Math.max(0, dW - 0.2);
    }
    var p = g.group.position;
    p.set(originX + fx * back + rx * 0.12,
          originY + fy * back - 0.1,
          originZ + fz * back + rz * 0.12);
    g.vel.set(fx * G_SPEED + P.vel.x * 0.4, fy * G_SPEED + 3.2 + P.vel.y * 0.3, fz * G_SPEED + P.vel.z * 0.4);
    g.type = t;
    g.fuse = GDEF[t].fuse;
    g.life = 0;
    g.trailT = 0;
    g.spin = 9 + Math.random() * 3;
    g.body.material = mat(gColor(t));
    g.group.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    g.group.visible = true;
    g.active = true;
    P.grenades[t]--;
    grenadeCd = 0.35;
    kickZ += 0.06; kickRot += 0.08;
    throwAnimT = 0.45;
    emitGrenades();
  }

  function spawnFx(x, y, z, color, r, dur) {
    var f = fxPool[fxIdx];
    fxIdx = (fxIdx + 1) % fxPool.length;
    f.mesh.material.color.setHex(color);
    if (f.mesh.material.color.convertSRGBToLinear) f.mesh.material.color.convertSRGBToLinear();
    f.mesh.position.set(x, y, z);
    f.t = 0; f.dur = dur; f.r = r; f.active = true;
    f.mesh.scale.set(0.1, 0.1, 0.1);
    f.mesh.material.opacity = 0.6;
    f.mesh.visible = true;
  }

  function detonate(g) {
    var p = g.group.position, x = p.x, y = p.y, z = p.z, type = g.type;
    g.active = false; g.group.visible = false;
    var E = VA.Enemies, burst = VA.World && VA.World.spawnBurst;
    var col = gColor(type);
    try {
      if (type === 'frag') {
        if (E && E.blast) E.blast(x, y, z, 5.5, 130, 'frag');
        else fallbackFrag(x, y, z);
      } else if (type === 'stun') {
        if (E && E.blast) E.blast(x, y, z, 7, 0, 'stun');
      } else {
        if (E && E.blast) E.blast(x, y, z, 4.5, 0, 'fire');
      }
    } catch (e) { /* never throw in frame loop */ }
    if (burst) {
      try {
        if (type === 'frag') {
          burst.call(VA.World, x, y + 0.2, z, 0xffb347, 22);
          burst.call(VA.World, x, y + 0.2, z, 0xff5d5d, 14);
        } else if (type === 'stun') {
          burst.call(VA.World, x, y + 0.2, z, 0xc9b8ff, 18);
          burst.call(VA.World, x, y + 0.2, z, 0xffffff, 10);
        } else {
          burst.call(VA.World, x, y + 0.2, z, 0xff9f1c, 20);
          burst.call(VA.World, x, y + 0.2, z, 0xffe27a, 12);
        }
      } catch (e2) { /* ignore */ }
    }
    spawnFx(x, y + 0.2, z, col, type === 'frag' ? 5.5 : (type === 'stun' ? 7 : 4.5), type === 'stun' ? 0.5 : 0.35);

    // player self-damage / screen shake
    var px = P.pos.x, py = P.pos.y + 0.9, pz = P.pos.z;
    var dx = px - x, dy = py - y, dz = pz - z;
    var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (type === 'frag' && d < 4.5) {
      P.takeDamage(35 * (1 - d / 4.5), x, z);
    }
    if (d < 14) shake = Math.min(1.5, shake + (type === 'frag' ? 1.1 : 0.5) * (1 - d / 14));
  }

  // used only if VA.Enemies.blast is not available yet
  function fallbackFrag(x, y, z) {
    var list = VA.enemies || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - x, dy = e.pos.y + (e.height || 1.5) * 0.5 - y, dz = e.pos.z - z;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 5.5) { try { e.takeDamage(130 * (1 - d / 5.5), e.pos); } catch (er) { /* ignore */ } }
    }
  }

  function gBounce(g, ax) {
    // reflect velocity on axis with restitution, friction on the rest
    if (ax === 0) g.vel.x *= -G_REST;
    else if (ax === 1) { g.vel.y *= -G_REST; g.vel.x *= 0.78; g.vel.z *= 0.78; if (Math.abs(g.vel.y) < 1.2) g.vel.y = 0; }
    else g.vel.z *= -G_REST;
    g.spin *= 0.7;
  }

  function stepGrenade(g, h) {
    var p = g.group.position, v = g.vel, cs = collidersList(), r = G_R, hit = false, i, c;
    v.y -= G_GRAV * h;
    // X
    p.x += v.x * h;
    for (i = 0; i < cs.length; i++) {
      c = cs[i];
      if (p.x + r > c.minX && p.x - r < c.maxX && p.y + r > c.minY && p.y - r < c.maxY &&
          p.z + r > c.minZ && p.z - r < c.maxZ) {
        p.x = v.x > 0 ? c.minX - r - PUSH : c.maxX + r + PUSH;
        gBounce(g, 0); hit = true;
      }
    }
    // Z
    p.z += v.z * h;
    for (i = 0; i < cs.length; i++) {
      c = cs[i];
      if (p.x + r > c.minX && p.x - r < c.maxX && p.y + r > c.minY && p.y - r < c.maxY &&
          p.z + r > c.minZ && p.z - r < c.maxZ) {
        p.z = v.z > 0 ? c.minZ - r - PUSH : c.maxZ + r + PUSH;
        gBounce(g, 2); hit = true;
      }
    }
    // Y
    p.y += v.y * h;
    for (i = 0; i < cs.length; i++) {
      c = cs[i];
      if (p.x + r > c.minX && p.x - r < c.maxX && p.y + r > c.minY && p.y - r < c.maxY &&
          p.z + r > c.minZ && p.z - r < c.maxZ) {
        p.y = v.y > 0 ? c.minY - r - PUSH : c.maxY + r + PUSH;
        gBounce(g, 1); hit = true;
      }
    }
    if (p.y < r) { p.y = r; if (v.y < 0) { gBounce(g, 1); hit = true; } }
    if (p.x < -39.7) { p.x = -39.7; v.x = Math.abs(v.x) * G_REST; hit = true; }
    if (p.x > 39.7) { p.x = 39.7; v.x = -Math.abs(v.x) * G_REST; hit = true; }
    if (p.z < -39.7) { p.z = -39.7; v.z = Math.abs(v.z) * G_REST; hit = true; }
    if (p.z > 39.7) { p.z = 39.7; v.z = -Math.abs(v.z) * G_REST; hit = true; }
    return hit;
  }

  function spawnTrail(g) {
    var t = trailPool[trailIdx];
    trailIdx = (trailIdx + 1) % trailPool.length;
    t.mesh.material = trailMat(gColor(g.type));
    t.mesh.position.copy(g.group.position);
    t.mesh.scale.set(1, 1, 1);
    t.life = t.total = 0.35;
    t.mesh.visible = true;
  }

  function updateGrenades(dt) {
    if (!gRoot) return;
    var i;
    for (i = 0; i < gPool.length; i++) {
      var g = gPool[i];
      if (!g.active) continue;
      g.life += dt;
      var n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, hit = false;
      for (var s = 0; s < n; s++) { if (stepGrenade(g, h)) hit = true; }
      var sp = Math.sqrt(g.vel.x * g.vel.x + g.vel.y * g.vel.y + g.vel.z * g.vel.z);
      g.group.rotation.x += g.spin * dt * Math.min(1, sp / 8);
      g.group.rotation.z += g.spin * 0.45 * dt * Math.min(1, sp / 8);
      g.trailT -= dt;
      if (g.trailT <= 0 && sp > 2) { g.trailT = 0.04; spawnTrail(g); }
      if (g.type === 'fire') {
        if (hit || g.life > 4) { detonate(g); continue; }
      } else {
        g.fuse -= dt;
        if (g.fuse <= 0) { detonate(g); continue; }
      }
    }
    for (i = 0; i < trailPool.length; i++) {
      var t = trailPool[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.mesh.visible = false; continue; }
      var sc = t.life / t.total;
      t.mesh.scale.set(sc, sc, sc);
    }
    for (i = 0; i < fxPool.length; i++) {
      var f = fxPool[i];
      if (!f.active) continue;
      f.t += dt;
      var q = f.t / f.dur;
      if (q >= 1) { f.active = false; f.mesh.visible = false; continue; }
      var e = 1 - (1 - q) * (1 - q);
      var rr = f.r * (0.15 + 0.85 * e);
      f.mesh.scale.set(rr, rr, rr);
      f.mesh.material.opacity = 0.55 * (1 - q);
    }
  }

  // ---------------------------------------------------------------- init
  function ensureInit() {
    if (inited) return true;
    if (!VA.camera || !VA.scene) return false;
    P.init();
    return inited;
  }

  P.init = function () {
    applySettings();
    hookBus();
    if (inited) return;
    if (!VA.camera || !VA.scene) return;
    makeHM();
    if (!listening && VA.bus && VA.bus.on) {
      listening = true;
      VA.bus.on('killed', function () {
        for (var i = 0; i < WEAPONS.length; i++) {
          ammo[i].reserve = Math.min(WEAPONS[i].reserveMax, ammo[i].reserve + WEAPONS[i].killAmmo);
        }
        if (VA.state && VA.state.playing) {
          emitAmmo();
          if (killHeal > 0 && !P.dead && P.health < maxHP) {
            P.health = Math.min(maxHP, P.health + killHeal);
            emit('health', P.health, maxHP);
          }
        }
      });
    }
    if (VA.bus && VA.bus.on) {
      VA.bus.on('gameover', function () {
        if (vm) vm.visible = false;
        for (var j = 0; j < flashes.length; j++) flashes[j].visible = false;
        for (var k = 0; k < worldFlashes.length; k++) worldFlashes[k].visible = false;
        emitScope(false);
        clearGrenades();
        restoreFov(); // Player.update no longer runs after game over, so the menu camera would keep the zoomed fov
        if (bodyRoot && bodyRoot.visible) {
          // leave the fallen body visible as a backdrop until the next round starts
          bodyRoot.rotation.x = Math.PI * 0.42;
          bodyRoot.rotation.z = (Math.random() < 0.5 ? -1 : 1) * 0.3;
          bodyRoot.position.y = Math.max(0, bodyRoot.position.y - 0.7);
          bodyRoot.updateMatrixWorld(true);
        }
      });
    }
    VA.camera.rotation.order = 'YXZ';
    if (VA.camera.parent !== VA.scene) VA.scene.add(VA.camera);

    applyCharacterColors(getCharacter());

    vm = new THREE.Group();
    vm.position.set(BASE_X, BASE_Y, BASE_Z);
    models = [buildRifle(), buildSMG(), buildShotgun(), buildSniper(), buildRevolver()];
    for (var i = 0; i < models.length; i++) {
      var f = buildFlash(WEAPONS[i].flashColor, i === 2);
      models[i].userData.muzzle.add(f);
      flashes.push(f);
      muzzles.push(models[i].userData.muzzle);
      models[i].visible = (i === cur);
      vm.add(models[i]);
    }
    vm.traverse(function (o) { o.frustumCulled = false; });
    vm.visible = false;
    VA.camera.add(vm);

    buildTracers();
    buildGrenades();
    buildBody();
    buildWorldGuns();
    applyViewSetting();
    vm.visible = (P.view === 'first');
    if (bodyRoot) bodyRoot.visible = (P.view === 'third');
    setWorldGunVisible(P.view === 'third');
    inited = true;
    emitWeapons();
    emitGrenades();
  };

  // ---------------------------------------------------------------- reset
  P.reset = function () {
    ensureInit();
    var ch = getCharacter();
    maxHP = Math.max(1, +ch.hp || DEFAULT_HP);
    charSpeed = +ch.speed || 1;
    charRecoil = (ch.recoil !== undefined && +ch.recoil > 0) ? +ch.recoil : 1;
    healMul = (+ch.healMult > 0) ? +ch.healMult : 1;
    killHeal = Math.max(0, +ch.killHeal || 0);
    P.maxHealth = maxHP;
    applyCharacterColors(ch);

    var s = VA.SPAWN || { x: 0, y: 0, z: 8 };
    P.pos.set(s.x, s.y, s.z);
    P.vel.set(0, 0, 0);
    P.yaw = 0; P.pitch = 0;
    P.dead = false; P.health = maxHP;
    P.shield = clamp(+ch.startShield || 0, 0, MAX_SHIELD);
    regenFx.length = 0; regenActive = false; regenSecInt = -1; boostMult = 1; boostT = 0;
    applySettings();
    P.onGround = onGround = true;
    for (var a = 0; a < NW; a++) { ammo[a].mag = WEAPONS[a].magSize; ammo[a].reserve = WEAPONS[a].reserveStart; }
    cur = 0; P.weaponIndex = 0;
    cooldown = 0; bloom = 0; reloading = false; reloadTimer = 0; autoReload = false;
    jumpBuf = 0; landDip = 0; bobPhase = 0; bobAmp = 0; roll = 0;
    recoilP = recoilY = kickZ = kickRot = shake = 0;
    swayX = swayY = swayRY = swayRX = 0;
    swapping = true; swapT = 0.5; swapSwitched = true; swapTarget = 0; // raise on spawn
    reloadAnim = 0; wallPush = 0; pumpClock = 99; flashT = 0; drumSpin = 0;
    adsT = 0; zoomRatio = 1; grenadeCd = 0;
    emitScope(false);
    for (var i = 0; i < tracers.length; i++) { tracers[i].active = false; tracers[i].mesh.visible = false; }
    for (var j = 0; j < models.length; j++) { models[j].visible = (j === 0); flashes[j].visible = false; }
    for (var fk = 0; fk < worldFlashes.length; fk++) worldFlashes[fk].visible = false;
    clearGrenades();
    moveYawSet = false; moveYawSm = P.yaw;
    throwAnimT = 0; hitFlinchT = 0; tpsInited = false;
    applyViewSetting();
    if (bodyRoot) {
      bodyRoot.rotation.set(0, P.yaw, 0);
      bodyRoot.position.set(s.x, s.y, s.z);
      bodyRoot.visible = (P.view === 'third');
    }
    setWorldGunVisible(P.view === 'third');
    if (vm) vm.visible = (P.view === 'first');
    emit('view', P.view);
    var sg = Math.max(0, Math.floor(+ch.startGrenades || 0));
    P.grenades = { frag: 2 + sg, stun: 1 + sg, fire: 1 + sg };
    P.grenadeType = 'frag';
    var inp = VA.input;
    if (inp) {
      inp.lookDX = 0; inp.lookDY = 0; inp.jump = false; inp.reload = false; inp.switchWeapon = false;
      inp.grenade = false; inp.grenadeSwitch = false; inp.weaponSlot = -1;
    }
    emit('health', P.health, maxHP);
    emit('shield', P.shield, MAX_SHIELD);
    emit('status', 'regen', 0);
    emit('status', 'boost', 0);
    emit('ammo', ammo[0].mag, ammo[0].reserve);
    emit('weapon', WEAPONS[0].name);
    emitWeapons();
    emitGrenades();
    emit('reloading', false);
  };

  // ---------------------------------------------------------------- damage
  P.takeDamage = function (amount, fromX, fromZ) {
    if (!VA.state || !VA.state.playing || P.dead) return;
    var left = amount;
    if (P.shield > 0 && left > 0) {
      var ab = Math.min(P.shield, left);
      P.shield -= ab; left -= ab;
      if (P.shield < 0.001) P.shield = 0;
      emit('shield', P.shield, MAX_SHIELD);
    }
    P.health = Math.max(0, P.health - left);
    emit('health', P.health, maxHP);
    var dx = (fromX || 0) - P.pos.x, dz = (fromZ || 0) - P.pos.z;
    var l = Math.sqrt(dx * dx + dz * dz);
    if (l < 1e-4) { dx = 0; dz = -1; } else { dx /= l; dz /= l; }
    emit('damaged', dx, dz);
    shake = Math.min(1.5, shake + 0.4 + amount * 0.02);
    hitFlinchT = 0.25;
    if (P.health <= 0) {
      P.dead = true;
      if (VA.Game && VA.Game.over) VA.Game.over();
    }
  };

  // ---------------------------------------------------------------- collision / movement
  function collidersList() { return VA.colliders || []; }

  function moveX(d) {
    if (d === 0) return;
    var p = P.pos;
    p.x += d;
    var cs = collidersList();
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (p.y < c.maxY - EPS && p.y + HEIGHT > c.minY + EPS &&
          p.z + RADIUS > c.minZ && p.z - RADIUS < c.maxZ &&
          p.x + RADIUS > c.minX && p.x - RADIUS < c.maxX) {
        p.x = d > 0 ? c.minX - RADIUS - PUSH : c.maxX + RADIUS + PUSH;
        P.vel.x = 0;
      }
    }
  }
  function moveZ(d) {
    if (d === 0) return;
    var p = P.pos;
    p.z += d;
    var cs = collidersList();
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (p.y < c.maxY - EPS && p.y + HEIGHT > c.minY + EPS &&
          p.x + RADIUS > c.minX && p.x - RADIUS < c.maxX &&
          p.z + RADIUS > c.minZ && p.z - RADIUS < c.maxZ) {
        p.z = d > 0 ? c.minZ - RADIUS - PUSH : c.maxZ + RADIUS + PUSH;
        P.vel.z = 0;
      }
    }
  }
  var landImpact = 0;
  function moveY(d) {
    var p = P.pos, prev = p.y;
    p.y += d;
    onGround = false;
    var cs = collidersList();
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (p.x + RADIUS > c.minX && p.x - RADIUS < c.maxX &&
          p.z + RADIUS > c.minZ && p.z - RADIUS < c.maxZ &&
          p.y < c.maxY && p.y + HEIGHT > c.minY) {
        if (d <= 0 && prev >= c.maxY - 0.02) {
          p.y = c.maxY;
          if (P.vel.y < 0) { landImpact = Math.min(landImpact, P.vel.y); P.vel.y = 0; }
          onGround = true;
        } else if (d > 0 && prev + HEIGHT <= c.minY + 0.02) {
          p.y = c.minY - HEIGHT;
          if (P.vel.y > 0) P.vel.y = 0;
        }
      }
    }
    if (p.y <= 0) {
      p.y = 0;
      if (P.vel.y < 0) { landImpact = Math.min(landImpact, P.vel.y); P.vel.y = 0; }
      onGround = true;
    }
  }

  function physics(dt, wishX, wishZ, wishLen) {
    var v = P.vel;
    var SPD = SPEED * charSpeed * boostMult;
    // horizontal velocity toward target
    var tx = wishX * SPD, tz = wishZ * SPD;
    var ax = tx - v.x, az = tz - v.z;
    var dl = Math.sqrt(ax * ax + az * az);
    if (dl > 1e-5) {
      var rate = onGround ? (wishLen > 0.01 ? GROUND_ACCEL : GROUND_DECEL)
                          : (wishLen > 0.01 ? AIR_ACCEL : AIR_DECEL);
      var m = Math.min(dl, rate * dt);
      v.x += ax / dl * m;
      v.z += az / dl * m;
    }
    // jump (buffered a touch so mashing near the ground feels right)
    if (jumpBuf > 0 && onGround) {
      v.y = JUMP_V; onGround = false; jumpBuf = 0;
    }
    var n = Math.max(1, Math.ceil(dt / 0.0167)), h = dt / n;
    landImpact = 0;
    for (var i = 0; i < n; i++) {
      v.y -= GRAVITY * h;
      if (v.y < -MAX_FALL) v.y = -MAX_FALL;
      moveX(v.x * h);
      moveZ(v.z * h);
      moveY(v.y * h);
    }
    P.pos.x = clamp(P.pos.x, -39.6, 39.6);
    P.pos.z = clamp(P.pos.z, -39.6, 39.6);
  }

  // ---------------------------------------------------------------- weapons
  function startReload() {
    var a = ammo[cur], w = W();
    if (reloading || a.mag >= w.magSize || a.reserve <= 0 || swapping) return;
    reloading = true;
    reloadTotal = w.reloadTime;
    reloadTimer = w.reloadTime;
    emit('reloading', true);
  }
  function cancelReload() {
    if (!reloading) return;
    reloading = false;
    emit('reloading', false);
  }
  function updateReload(dt) {
    if (!reloading) return;
    reloadTimer -= dt;
    if (reloadTimer > 0) return;
    var a = ammo[cur], w = W();
    if (w.perShell) {
      if (a.reserve > 0 && a.mag < w.magSize) { a.mag++; a.reserve--; }
      emitAmmo();
      if (a.mag >= w.magSize || a.reserve <= 0) {
        reloading = false; emit('reloading', false);
      } else {
        reloadTimer += w.reloadTime;
      }
    } else {
      var need = Math.min(w.magSize - a.mag, a.reserve);
      a.mag += need; a.reserve -= need;
      reloading = false;
      emit('reloading', false);
      emitAmmo();
    }
  }

  // ray vs vertical cylinder; returns entry distance or -1
  function rayCyl(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, h, maxT) {
    var ex = ox - cx, ez = oz - cz;
    var a = dx * dx + dz * dz, t0, t1;
    if (a < 1e-8) {
      if (ex * ex + ez * ez > r * r) return -1;
      t0 = -1e9; t1 = 1e9;
    } else {
      var b = ex * dx + ez * dz;
      var c = ex * ex + ez * ez - r * r;
      var disc = b * b - a * c;
      if (disc < 0) return -1;
      var s = Math.sqrt(disc);
      t0 = (-b - s) / a; t1 = (-b + s) / a;
    }
    if (Math.abs(dy) < 1e-8) {
      if (oy < cy || oy > cy + h) return -1;
    } else {
      var ya = (cy - oy) / dy, yb = (cy + h - oy) / dy;
      if (ya > yb) { var tmp = ya; ya = yb; yb = tmp; }
      if (ya > t0) t0 = ya;
      if (yb < t1) t1 = yb;
    }
    if (t0 < 0) t0 = 0;
    if (t0 > t1 || t0 > maxT) return -1;
    return t0;
  }

  function fireWeapon() {
    var w = W(), a = ammo[cur];
    a.mag--;
    var cam = VA.camera;
    var ox = cam.position.x, oy = cam.position.y, oz = cam.position.z;
    var aimed = adsT > 0.6;

    // aim direction includes current visual recoil so sprays climb
    var ty = P.yaw + recoilY, tp = clamp(P.pitch + recoilP, -1.5, 1.5);
    var cp = Math.cos(tp), sp = Math.sin(tp), sy = Math.sin(ty), cyw = Math.cos(ty);
    var fx = -sy * cp, fy = sp, fz = -cyw * cp;
    var rx = cyw, rz = -sy;
    var ux = sy * sp, uy = cp, uz = cyw * sp;

    var spd = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z) / SPEED;
    var spread;
    if (aimed) {
      if (w.adsSpread !== undefined) spread = w.adsSpread + (onGround ? 0 : 0.5 * D2R) + w.moveSpread * spd * 0.25;
      else spread = 0.5 * (w.spread + bloom + w.moveSpread * spd + (onGround ? 0 : 0.8 * D2R));
    } else {
      spread = w.spread + bloom + w.moveSpread * spd + (onGround ? 0 : 0.8 * D2R);
    }
    var tanS = Math.tan(spread);

    // muzzle world position (matrices were updated this frame)
    var mzObj = (curEffectiveView === 'third' && worldMuzzles[cur]) ? worldMuzzles[cur] : muzzles[cur];
    mzObj.getWorldPosition(tmpV);
    var mx = tmpV.x, my = tmpV.y, mzz = tmpV.z;

    var enemies = VA.enemies || [];
    hitEnemies.length = 0; hitDmg.length = 0; hitPts.length = 0;
    var burst = VA.World && VA.World.spawnBurst;

    for (var p = 0; p < w.pellets; p++) {
      var ox2 = 0, oy2 = 0;
      if (tanS > 0) {
        var ang = Math.random() * 6.2831853, r = tanS * Math.sqrt(Math.random());
        ox2 = Math.cos(ang) * r; oy2 = Math.sin(ang) * r;
      }
      var dx = fx + rx * ox2 + ux * oy2;
      var dy = fy + uy * oy2;
      var dz = fz + rz * ox2 + uz * oy2;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dx /= dl; dy /= dl; dz /= dl;

      var dWorld = VA.rayWorld ? VA.rayWorld(ox, oy, oz, dx, dy, dz, 200) : Infinity;
      if (!(dWorld < 200)) dWorld = Infinity;
      var best = dWorld, bestE = null;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (!e || e.dead || !e.pos) continue;
        var t = rayCyl(ox, oy, oz, dx, dy, dz, e.pos.x, e.pos.y, e.pos.z,
                       (e.radius || 0.5) + 0.08, e.height || 1.5, Math.min(best, 200));
        if (t >= 0 && t < best) { best = t; bestE = e; }
      }
      var endD = best === Infinity ? 120 : best;
      var ex = ox + dx * endD, ey = oy + dy * endD, ez = oz + dz * endD;

      if (bestE) {
        var idx = hitEnemies.indexOf(bestE);
        if (idx < 0) {
          hitEnemies.push(bestE); hitDmg.push(w.damage); hitPts.push(new THREE.Vector3(ex, ey, ez));
        } else {
          hitDmg[idx] += w.damage;
        }
        if (burst) burst.call(VA.World, ex, ey, ez, 0xff5a5a, 4);
      } else if (best !== Infinity && burst && (w.pellets === 1 || (p & 1) === 0)) {
        burst.call(VA.World, ex - dx * 0.05, ey - dy * 0.05, ez - dz * 0.05, 0xffe9a0, 3);
        if (VA.World.spawnDecal) VA.World.spawnDecal(ex, ey, ez, -dx, -dy, -dz);
      }
      if (tracers.length) spawnTracer(mx, my, mzz, ex, ey, ez, w);
    }

    for (var k = 0; k < hitEnemies.length; k++) {
      var en = hitEnemies[k];
      if (en.dead) continue;
      try { en.takeDamage(hitDmg[k], hitPts[k]); } catch (err) { /* never throw in frame loop */ }
    }

    // feedback
    flashT = w.flashTime;
    var fl = flashes[cur];
    fl.rotation.z = Math.random() * 6.28;
    var fs = w.flashScale * (0.8 + Math.random() * 0.5);
    fl.scale.set(fs, fs, fs);
    fl.visible = true;
    if (curEffectiveView === 'third' && worldFlashes[cur]) {
      var wfl = worldFlashes[cur];
      wfl.rotation.z = fl.rotation.z;
      wfl.scale.set(fs, fs, fs);
      wfl.visible = true;
    }

    var km = charRecoil * (aimed ? 0.65 : 1);
    recoilP += w.kickPitch * (0.8 + Math.random() * 0.4) * km;
    recoilY += (Math.random() - 0.5) * 2 * w.kickYaw * km;
    kickZ += w.kickZ * (aimed ? 0.6 : 1);
    kickRot += w.kickRot * km;
    if (w.pellets > 1) shake = Math.min(1.5, shake + 0.35);
    if (w.id === 'sniper' || w.id === 'revolver') shake = Math.min(1.5, shake + 0.2);
    if (w.id === 'revolver') drumSpin += Math.PI / 3;
    bloom = Math.min(w.bloomMax, bloom + w.bloomAdd);
    cooldown = w.interval;
    pumpClock = 0;
    emitAmmo();
    if (a.mag <= 0 && a.reserve > 0) autoReload = true;
  }

  function startSwitch(target) {
    if (swapping) return;
    if (target === undefined || target === null) target = (cur + 1) % NW;
    if (target === cur || target < 0 || target >= NW) return;
    swapping = true; swapT = 0; swapSwitched = false;
    swapTarget = target;
    cancelReload();
    autoReload = false;
  }

  function setWeapon(i) {
    cur = i; P.weaponIndex = i;
    for (var j = 0; j < models.length; j++) { models[j].visible = (j === i); flashes[j].visible = false; }
    flashT = 0; cooldown = Math.max(cooldown, 0.2); bloom = 0; pumpClock = 99;
    emit('weapon', WEAPONS[i].name);
    emitWeapons();
    emitAmmo();
    emit('reloading', false);
  }

  // ---------------------------------------------------------------- update
  P.update = function (dt) {
    if (!ensureInit()) return;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    T += dt;
    var inp = VA.input || {};
    updateTracers(dt);

    if (!VA.state || !VA.state.playing || P.dead) {
      // idle: discard input, hide viewmodel (World drives the menu camera)
      inp.lookDX = 0; inp.lookDY = 0; inp.jump = false; inp.reload = false; inp.switchWeapon = false;
      inp.grenade = false; inp.grenadeSwitch = false; inp.weaponSlot = -1;
      if (vm) vm.visible = false;
      emitScope(false);
      adsT = 0; zoomRatio = 1;
      if (fovTouched && VA.camera) {
        var bf = (VA.settings && +VA.settings.fov) || 78;
        if (Math.abs(VA.camera.fov - bf) > 0.01) { VA.camera.fov = bf; VA.camera.updateProjectionMatrix(); }
        fovTouched = false;
      }
      updateGrenades(dt); // let airborne effects finish
      return;
    }
    vm.visible = !scoped;

    // ---- look
    var ldx = inp.lookDX || 0, ldy = inp.lookDY || 0;
    inp.lookDX = 0; inp.lookDY = 0;
    var ls = LOOK_SENS * sensMul * zoomRatio;
    P.yaw -= ldx * ls;
    P.pitch = clamp(P.pitch - (invertY ? -ldy : ldy) * ls, -PITCH_MAX, PITCH_MAX);
    updateEffects(dt);
    if (P.yaw > Math.PI * 4 || P.yaw < -Math.PI * 4) P.yaw = P.yaw % (Math.PI * 2);

    // ---- edge flags
    if (inp.jump) { jumpBuf = 0.12; inp.jump = false; }
    var wantReload = !!inp.reload; inp.reload = false;
    var wantSwitch = !!inp.switchWeapon; inp.switchWeapon = false;
    var wantGrenade = !!inp.grenade; inp.grenade = false;
    var wantGSwitch = !!inp.grenadeSwitch; inp.grenadeSwitch = false;
    var slot = (inp.weaponSlot === undefined || inp.weaponSlot === null) ? -1 : inp.weaponSlot;
    inp.weaponSlot = -1;
    if (inp.viewToggle) { inp.viewToggle = false; P.toggleView(); }
    if (jumpBuf > 0) jumpBuf -= dt;

    // ---- aim down sights
    var aiming = !!inp.aim && !swapping && !reloading;
    adsT = approach(adsT, aiming ? 1 : 0, dt * (W().adsSpeed || 9));
    var adsK = adsT * adsT * (3 - 2 * adsT);
    emitScope(cur === 3 && aiming && adsT > 0.92);
    curEffectiveView = scoped ? 'first' : P.view;
    vm.visible = (curEffectiveView === 'first');
    if (bodyRoot) bodyRoot.visible = (curEffectiveView === 'third');
    setWorldGunVisible(curEffectiveView === 'third');

    // ---- grenades
    if (grenadeCd > 0) grenadeCd -= dt;
    if (wantGSwitch) cycleGrenade();
    if (wantGrenade && grenadeCd <= 0) throwGrenade();
    updateGrenades(dt);

    // ---- movement
    var mxIn = inp.moveX || 0, myIn = inp.moveY || 0;
    var ml = Math.sqrt(mxIn * mxIn + myIn * myIn);
    if (ml > 1) { mxIn /= ml; myIn /= ml; ml = 1; }
    var sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    // forward = (-sin, -cos), right = (cos, -sin)
    var wishX = -sy * myIn + cy * mxIn;
    var wishZ = -cy * myIn - sy * mxIn;
    var wasGround = onGround;
    physics(dt, wishX, wishZ, ml);
    P.onGround = onGround;
    if (onGround && !wasGround && landImpact < -5) {
      landDip = Math.min(0.14, -landImpact * 0.007);
    }
    landDip = Math.max(0, landDip - dt * 0.7 - landDip * dt * 8);

    var speed = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z);
    var targetAmp = onGround ? Math.min(1, speed / (SPEED * charSpeed * boostMult)) : 0;
    bobAmp += (targetAmp - bobAmp) * Math.min(1, dt * 10);
    if (onGround) bobPhase += dt * speed * 1.45;
    roll += ((-mxIn * 0.014) - roll) * Math.min(1, dt * 8);

    // ---- recoil / shake decay
    recoilP -= recoilP * Math.min(1, dt * 9);
    recoilY -= recoilY * Math.min(1, dt * 9);
    kickZ -= kickZ * Math.min(1, dt * 14);
    kickRot -= kickRot * Math.min(1, dt * 12);
    shake = Math.max(0, shake - dt * 3.2);
    bloom = Math.max(0, bloom - W().bloomDecay * dt);

    // ---- camera
    var cam = VA.camera;
    var bobScale = 1 - adsK * 0.75;
    var bobY = Math.sin(bobPhase * 2) * 0.035 * bobAmp * bobScale;
    var bobX = Math.sin(bobPhase) * 0.02 * bobAmp * bobScale;
    var breathe = Math.sin(T * 1.7) * 0.003;
    var shx = shake > 0 ? (Math.random() - 0.5) * 0.04 * shake : 0;
    var shy = shake > 0 ? (Math.random() - 0.5) * 0.04 * shake : 0;
    cam.rotation.order = 'YXZ';
    cam.position.set(
      P.pos.x + Math.cos(P.yaw) * bobX,
      P.pos.y + EYE + bobY + breathe - landDip,
      P.pos.z - Math.sin(P.yaw) * bobX
    );
    var rollNow = (curEffectiveView === 'third') ? 0 : roll;
    cam.rotation.set(
      clamp(P.pitch + recoilP, -1.5, 1.5) + shy,
      P.yaw + recoilY + shx,
      rollNow + (shake > 0 ? (Math.random() - 0.5) * 0.03 * shake : 0)
    );
    if (curEffectiveView === 'third') thirdPersonCamera(dt, adsK);
    updateBody(dt, aiming, !!inp.fire, reloading);

    // ---- fov (Player owns camera fov while playing)
    var baseFov = (VA.settings && +VA.settings.fov) || 78;
    var zoomNow = 1 + ((W().zoom || 1.25) - 1) * adsK;
    zoomRatio = 1 / zoomNow;
    var tf = baseFov / zoomNow;
    if (Math.abs(cam.fov - tf) > 0.01) { cam.fov = tf; cam.updateProjectionMatrix(); }
    fovTouched = true;

    // ---- weapon logic
    var w = W(), a = ammo[cur];
    if (cooldown > 0) cooldown -= dt;

    if (swapping) {
      swapT += dt / 0.4;
      if (!swapSwitched && swapT >= 0.5) { swapSwitched = true; setWeapon(swapTarget); w = W(); a = ammo[cur]; }
      if (swapT >= 1) { swapping = false; swapT = 0; }
    } else if (slot >= 0 && slot < NW && slot !== cur) {
      startSwitch(slot);
    } else if (wantSwitch) {
      startSwitch();
    }

    if (!swapping) {
      if (wantReload) startReload();
      updateReload(dt);
      if (autoReload && cooldown <= 0) { autoReload = false; startReload(); }
      if (inp.fire && cooldown <= 0) {
        if (a.mag > 0) {
          if (reloading && w.perShell) cancelReload();
          if (!reloading) fireWeapon();
        } else if (!reloading) {
          startReload();
        }
      }
    }

    // ---- viewmodel
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) { flashes[cur].visible = false; if (worldFlashes[cur]) worldFlashes[cur].visible = false; } }

    // sway from look delta
    var tsx = clamp(-ldx * 0.00045, -0.04, 0.04), tsy = clamp(ldy * 0.00045, -0.04, 0.04);
    var k = Math.min(1, dt * 9);
    swayX += (tsx - swayX) * k; swayY += (tsy - swayY) * k;
    swayRY += (tsx * 2.2 - swayRY) * k; swayRX += (-tsy * 2.2 - swayRX) * k;
    var swayMul = 1 - adsK * 0.7;

    // wall push-back so the gun does not poke through geometry
    var tpush = 0;
    if (VA.rayWorld) {
      var tp2 = clamp(P.pitch, -1.5, 1.5), cp2 = Math.cos(tp2);
      var dWall = VA.rayWorld(cam.position.x, cam.position.y, cam.position.z,
                              -sy * cp2, Math.sin(tp2), -cy * cp2, 2);
      if (dWall < 1.3) tpush = Math.min(0.5, 1.3 - dWall);
    }
    wallPush += (tpush - wallPush) * Math.min(1, dt * 12);

    // swap lowering (smooth)
    var low = 0;
    if (swapping) {
      var q = swapT < 0.5 ? swapT * 2 : (1 - swapT) * 2;
      low = q * q * (3 - 2 * q);
    }
    reloadAnim += ((reloading ? 1 : 0) - reloadAnim) * Math.min(1, dt * 9);
    var rp = reloading ? 1 - clamp(reloadTimer / reloadTotal, 0, 1) : 0; // 0..1 progress

    var bx = BASE_X + (0 - BASE_X) * adsK;
    var by = BASE_Y + (w.adsY - BASE_Y) * adsK;
    var bz = BASE_Z + (w.adsZ - BASE_Z) * adsK;
    var gx = bx + Math.cos(bobPhase) * 0.012 * bobAmp * bobScale + swayX * swayMul;
    var gy = by + Math.abs(Math.sin(bobPhase)) * 0.014 * bobAmp * bobScale - 0.007 * bobAmp * bobScale + swayY * swayMul
             - low * 0.38 - reloadAnim * 0.06 - landDip * 0.6 + breathe * 1.5;
    var gz = bz + kickZ + wallPush * (1 - adsK * 0.6);
    var grx = kickRot - low * 0.75 - reloadAnim * 0.3 + swayRX * swayMul - wallPush * 0.5;
    var gry = swayRY * swayMul + reloadAnim * 0.12 + wallPush * 0.5;
    var grz = -reloadAnim * 0.28 + low * 0.2 - swayX * 1.5 * swayMul;

    var model = models[cur];
    pumpClock += dt;
    if (w.perShell) {
      // shotgun: per-shell dip while loading
      if (reloading) {
        var sp2 = 1 - clamp(reloadTimer / w.reloadTime, 0, 1);
        gy -= Math.sin(sp2 * Math.PI) * 0.035;
        grx += Math.sin(sp2 * Math.PI) * 0.06;
      }
      // pump animation
      var pp = clamp((pumpClock - 0.18) / 0.45, 0, 1);
      var po = pp > 0 && pp < 1 ? Math.sin(pp * Math.PI) * 0.14 : 0;
      model.userData.pump.position.z = model.userData.pumpBaseZ + po;
      if (pp > 0 && pp < 1) { grx += Math.sin(pp * Math.PI) * 0.05; gz += Math.sin(pp * Math.PI) * 0.025; }
    } else {
      // magazine drops out and returns during reload
      var mg = model.userData.mag, md = 0;
      if (reloading) {
        if (rp > 0.2 && rp < 0.45) md = Math.sin((rp - 0.2) / 0.25 * Math.PI * 0.5);
        else if (rp >= 0.45 && rp < 0.75) md = 1;
        else if (rp >= 0.75 && rp < 0.9) md = 1 - (rp - 0.75) / 0.15;
        if (rp >= 0.45 && rp < 0.6) md = 1;
        grx += Math.sin(rp * Math.PI) * 0.08;
      }
      if (mg) {
        mg.position.y = model.userData.magBaseY - md * 0.22;
        mg.visible = !(md > 0.98);
      }
      // bolt-action cycle
      var bolt = model.userData.bolt;
      if (bolt) {
        var bp = clamp((pumpClock - 0.3) / 0.7, 0, 1);
        var bo = bp > 0 && bp < 1 ? Math.sin(bp * Math.PI) : 0;
        bolt.position.z = model.userData.boltBaseZ + bo * 0.09;
        bolt.rotation.z = bo * 0.9;
        if (bo > 0) { grx += bo * 0.03; }
      }
      // revolver drum: spins on fire, swings during reload
      var drum = model.userData.drum;
      if (drum) {
        var dTarget = drumSpin + (reloading ? rp * Math.PI * 4 : 0);
        drum.rotation.z += (dTarget - drum.rotation.z) * Math.min(1, dt * 18);
        if (reloading) { grx += Math.sin(rp * Math.PI) * 0.25; gry += Math.sin(rp * Math.PI) * 0.15; }
      }
    }

    vm.position.set(gx, gy, gz);
    vm.rotation.set(grx, gry, grz);

    cam.updateMatrixWorld(true);
  };

  // ---------------------------------------------------------------- healing / effects API
  P.healthFull = function () { return P.health >= maxHP - 0.001; };
  P.heal = function (amount) {
    if (P.dead || !(amount > 0)) return;
    var h = Math.min(maxHP, P.health + amount * healMul);
    if (h !== P.health) { P.health = h; emit('health', P.health, maxHP); }
  };
  P.healOverTime = function (total, seconds) {
    if (P.dead || !(total > 0) || !(seconds > 0)) return;
    regenFx.push({ rate: total * healMul / seconds, left: seconds });
    regenActive = true;
    regenSecInt = -1; // force a status emit
    emit('status', 'regen', regenRemaining());
  };
  P.addShield = function (amount) {
    if (P.dead || !(amount > 0)) return;
    var s = Math.min(MAX_SHIELD, P.shield + amount);
    if (s !== P.shield) P.shield = s;
    emit('shield', P.shield, MAX_SHIELD);
  };
  P.boost = function (speedMult, seconds) {
    if (P.dead || !(seconds > 0)) return;
    boostMult = Math.max(0.1, speedMult || 1);
    boostT = seconds;
    emit('status', 'boost', boostT);
  };
  P.addAmmo = function (fraction) {
    if (!(fraction > 0)) return;
    for (var i = 0; i < WEAPONS.length; i++) {
      ammo[i].reserve = Math.min(WEAPONS[i].reserveMax, ammo[i].reserve + Math.max(1, Math.round(WEAPONS[i].reserveMax * fraction)));
    }
    emitAmmo();
  };
  function regenRemaining() {
    var m = 0;
    for (var i = 0; i < regenFx.length; i++) if (regenFx[i].left > m) m = regenFx[i].left;
    return m;
  }
  function updateEffects(dt) {
    if (regenFx.length) {
      var heal = 0;
      for (var i = regenFx.length - 1; i >= 0; i--) {
        var f = regenFx[i], step = Math.min(dt, f.left);
        heal += f.rate * step;
        f.left -= dt;
        if (f.left <= 0) regenFx.splice(i, 1);
      }
      if (heal > 0) {
        // rate already includes healMult; apply directly
        var hh = Math.min(maxHP, P.health + heal);
        if (hh !== P.health) { P.health = hh; emit('health', P.health, maxHP); }
      }
      if (regenFx.length) {
        var sec = Math.ceil(regenRemaining());
        if (sec !== regenSecInt) { regenSecInt = sec; emit('status', 'regen', regenRemaining()); }
      } else if (regenActive) {
        regenActive = false; regenSecInt = -1;
        emit('status', 'regen', 0);
      }
    }
    if (boostT > 0) {
      boostT -= dt;
      if (boostT <= 0) { boostT = 0; boostMult = 1; emit('status', 'boost', 0); }
    }
  }

  // hides the viewmodel when play stops without a 'gameover' (quit to home)
  P.hideViewmodel = function () {
    if (vm) vm.visible = false;
    for (var j = 0; j < flashes.length; j++) flashes[j].visible = false;
    for (var k = 0; k < worldFlashes.length; k++) worldFlashes[k].visible = false;
    if (bodyRoot) bodyRoot.visible = false;
    setWorldGunVisible(false);
    emitScope(false);
    clearGrenades();
    restoreFov();
  };

  // simple accessors
  P.getAmmo = function () { return { mag: ammo[cur].mag, reserve: ammo[cur].reserve }; };
  P.isReloading = function () { return reloading; };
})();
