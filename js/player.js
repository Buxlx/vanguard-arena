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

  // ---- stance: crouch (hold C / Ctrl, tap the touch button) and slide (crouch while running)
  var EYE_C = 1.02, H_C = 1.15, EYE_S = 0.70, H_S = 0.95;   // eye / collider height: crouched, sliding
  var CROUCH_SPEED = 0.55, SLIDE_TIME = 0.9, SLIDE_CD = 0.9, SLIDE_BOOST = 1.6, SLIDE_DMG = 22;
  var curH = HEIGHT, eyeNow = EYE;                          // live collider height and smoothed eye height
  var crouchLatched = false, sliding = false, slideT = 0, slideCd = 0, slideDX = 0, slideDZ = 0, slideV0 = 0, slideCur = 0;
  var slideHits = [], slideRoll = 0, slideFov = 0, stanceMul = 1, lastStance = 'stand';
  var stanceK = { crouch: 0, slide: 0 };                    // smoothed 0..1 blend weights for the body rig

  // ---- emotes: the camera swings round to the front and the character performs. Any action cancels one.
  var EMOTE_IDS = ['wave', 'bow', 'clap', 'cheer', 'thumbs_up', 'dance_groove'];
  var EMOTES = {
    wave: { dur: 2.6 }, bow: { dur: 2.3 }, clap: { dur: 2.8 }, cheer: { dur: 2.8 }, thumbs_up: { dur: 2.4 }, dance_groove: { dur: 0 }   // dur 0 = loops until cancelled
  };
  var emoteId = '', emoteOn = false, emoteT = 0, emoteK = 0, emoteOrbit = 0, emoteLook = null;
  var EP = { aR: 0, aRz: 0, aL: 0, aLz: 0, eR: 0, eL: 0, hipY: 0, hipRz: 0, torX: 0, torY: 0, torZ: 0, headX: 0, headZ: 0, legL: 0, legR: 0, shinL: 0, shinR: 0 };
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

  // pet drone companion
  var petRoot = null, petEye = null, petRing = null, petRots = [];
  var petPos = new THREE.Vector3(), petCd = 1.5, petBeam = null, petBeamLife = 0, petAccent = 0xffd23f;
  var petStacks = 0, petSpin = 0, petPets = 0;
  var petHitPoint = new THREE.Vector3(), petAccentHex = 0xffd23f;

  // enemy hit accumulation (reused, never allocates per shot once warm)
  var hitEnemies = [], hitDmg = [], hitPts = [], hitCount = 0;

  // third-person view: body rig, world-held guns, shoulder camera
  var bodyRoot = null, bodyParts = {}, worldGuns = [], worldMuzzles = [], worldFlashes = [];
  var tpsPos = new THREE.Vector3(), tpsInited = false;
  var moveYawSm = 0, moveYawSet = false;
  var throwAnimT = 0, hitFlinchT = 0;
  var animPhase = 0, runK = 0, groundK = 1, aimK = 0;
  var airT = 0, landAmp = 0, landT = 0, landK = 0;   // jump clock + landing absorption
  var curEffectiveView = 'first';
  var tmpV2 = new THREE.Vector3();
  var _soleV = new THREE.Vector3();
  var _SOLE_Z = [0.06, -0.05, -0.165];               // heel, ball, toe of the boot sole

  // Ara 3D Gen body for the live player (third-person view). It is the same Ara
  // character the lobby shows, read with the r128 GLTFLoader so it can draw in
  // the main scene. The procedural rig above is the fallback until it loads.
  var ARA_GAME_ANIMS = ['rifle_idle', 'rifle_aim', 'rifle_run', 'rifle_sprint', 'rifle_walk',
    'rifle_strafe_left', 'rifle_strafe_right', 'rifle_fire', 'rifle_reload',
    'jump_start', 'jump_air', 'jump_land', 'fall', 'throw_grenade'];
  // The same six lobby emote clips Claude's operator stage plays.
  var ARA_EMOTE_ANIMS = EMOTE_IDS;
  P.ARA_GAME_ANIMS = ARA_GAME_ANIMS;
  P.ARA_EMOTE_ANIMS = ARA_EMOTE_ANIMS;
  var araBody = null, araRig = null, araPivot = null, araTok = 0, araLoadId = null;
  var araMod = null, araModP = null, araNameToId = null, araGlbCache = {};
  var araTmp = new THREE.Vector3();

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

  // Anime x Spider-Verse hero material: hard toon light bands, screen-space
  // halftone dots in the shadows, a bright rim light in the operator accent
  // and a cyan edge fringe. Used only by the hero body and the lobby figures.
  function heroMat(hex, opts) {
    opts = opts || {};
    var c = new THREE.Color(hex); c.convertSRGBToLinear();
    var acc = new THREE.Color(opts.accent !== undefined ? opts.accent : hex); acc.convertSRGBToLinear();
    var em = new THREE.Color(opts.emissive !== undefined ? opts.emissive : 0x000000); em.convertSRGBToLinear();
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: c }, uAccent: { value: acc }, uEmissive: { value: em },
        uEmissiveK: { value: opts.emissiveIntensity || 0 }, uRim: { value: opts.rim === undefined ? 1 : opts.rim }
      },
      vertexShader: [
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vN = normalize(normalMatrix * normal);',
        '  vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor; uniform vec3 uAccent; uniform vec3 uEmissive; uniform float uEmissiveK; uniform float uRim;',
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec3 N = normalize(vN);',
        '  vec3 L = normalize(vec3(0.35, 0.75, 0.55));',
        '  float ndl = dot(N, L);',
        '  float band = smoothstep(-0.05, 0.05, ndl) * 0.45 + smoothstep(0.35, 0.45, ndl) * 0.35 + smoothstep(0.75, 0.85, ndl) * 0.2;',
        '  float lit = 0.42 + 0.68 * band;',
        '  vec2 gp = gl_FragCoord.xy / 5.0;',
        '  float dd = length(fract(gp) - 0.5);',
        '  float shadow = 1.0 - smoothstep(0.0, 0.5, band);',
        '  float dots = 1.0 - (1.0 - smoothstep(0.18, 0.30, dd)) * shadow * 0.55;',
        '  vec3 col = uColor * lit * dots;',
        '  float rim = pow(1.0 - max(dot(N, normalize(vV)), 0.0), 2.4);',
        '  col += (uAccent * 0.55 + vec3(0.05, 0.85, 1.0) * pow(rim, 2.0) * 0.35) * rim * uRim;',
        '  col += uEmissive * uEmissiveK;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
  }
  function makeHM() {
    if (HM) return;
    function m(h, opts) { return heroMat(h, opts); }
    HM = {
      skin: m(0xffc58a, { rim: 0.6 }),
      outfit: m(0xff6b57),
      accent: m(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: 0.12 }),
      hair: m(0x2b1d14, { rim: 0.8 }),
      pants: m(0x232a4a),
      boot: m(0x1b1f36),
      dark: m(0x14182c, { rim: 0.3 }),
      cyan: m(0x19d3c5, { emissive: 0x19d3c5, emissiveIntensity: 0.45 }),
      white: m(0xf4f0e6, { rim: 0.2 })
    };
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

  // Merge static child meshes of a group into fewer draw calls.
  // Skips objects with userData.keepMerge or userData.isOutline, and skips Groups
  // that contain animated children (keepMerge descendants). Keeps muzzle/flash objects.
  function mergeSimpleGroup(root, outlineThick) {
    if (!root || !VA.scene) return null;
    try {
      root.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      var m4 = new THREE.Matrix4();
      var nm = new THREE.Matrix3();
      var buckets = []; // {mat, p:[], n:[]}
      var outB = { p: [] };
      var remove = [];
      var thick = (outlineThick === undefined ? 0.04 : outlineThick);
      function getBucket(mat) {
        for (var i = 0; i < buckets.length; i++) if (buckets[i].mat === mat) return buckets[i];
        var b = { mat: mat, p: [], n: [] };
        buckets.push(b); return b;
      }
      function hasKeepDesc(o) {
        if (o.userData && o.userData.keepMerge) return true;
        var ch = o.children || [];
        for (var i = 0; i < ch.length; i++) if (hasKeepDesc(ch[i])) return true;
        return false;
      }
      function bakeMesh(mesh) {
        var mat = mesh.material;
        if (!mat || mesh.userData.isOutline) return;
        var geo = mesh.geometry; if (!geo || !geo.attributes.position) return;
        var pos = geo.attributes.position;
        var nrm = geo.attributes.normal;
        var idx = geo.index;
        var count = idx ? idx.count : pos.count;
        m4.multiplyMatrices(inv, mesh.matrixWorld);
        nm.getNormalMatrix(m4);
        var b = getBucket(mat);
        for (var k = 0; k < count; k++) {
          var vi = idx ? idx.getX(k) : k;
          var vx = pos.getX(vi), vy = pos.getY(vi), vz = pos.getZ(vi);
          var e = m4.elements;
          var tx = e[0]*vx + e[4]*vy + e[8]*vz + e[12];
          var ty = e[1]*vx + e[5]*vy + e[9]*vz + e[13];
          var tz = e[2]*vx + e[6]*vy + e[10]*vz + e[14];
          b.p.push(tx, ty, tz);
          var nx = 0, ny = 1, nz = 0;
          if (nrm) {
            nx = nrm.getX(vi); ny = nrm.getY(vi); nz = nrm.getZ(vi);
            var nnx = nm.elements[0]*nx + nm.elements[3]*ny + nm.elements[6]*nz;
            var nny = nm.elements[1]*nx + nm.elements[4]*ny + nm.elements[7]*nz;
            var nnz = nm.elements[2]*nx + nm.elements[5]*ny + nm.elements[8]*nz;
            var len = Math.sqrt(nnx*nnx + nny*nny + nnz*nnz) || 1;
            nx = nnx/len; ny = nny/len; nz = nnz/len;
          }
          b.n.push(nx, ny, nz);
        }
        // bake outline shell from the source geometry (expanded along world normal)
        // Use smoothed outline geometry if present, else source geometry.
        var ogeo = (geo.userData && geo.userData._outlineGeo) ? geo.userData._outlineGeo : geo;
        var opos = ogeo.attributes.position;
        var onrm = ogeo.attributes.normal || nrm;
        var oidx = ogeo.index;
        var ocount = oidx ? oidx.count : opos.count;
        // outline child thickness (if any)
        var ot = thick;
        var ch = mesh.children || [];
        for (var ci = 0; ci < ch.length; ci++) {
          if (ch[ci].userData && ch[ci].userData.isOutline && ch[ci].material && ch[ci].material.uniforms && ch[ci].material.uniforms.uThick) {
            ot = ch[ci].material.uniforms.uThick.value;
          }
        }
        for (var kk = 0; kk < ocount; kk++) {
          var ovi = oidx ? oidx.getX(kk) : kk;
          var ovx = opos.getX(ovi), ovy = opos.getY(ovi), ovz = opos.getZ(ovi);
          var e2 = m4.elements;
          var ox = e2[0]*ovx + e2[4]*ovy + e2[8]*ovz + e2[12];
          var oy = e2[1]*ovx + e2[5]*ovy + e2[9]*ovz + e2[13];
          var oz = e2[2]*ovx + e2[6]*ovy + e2[10]*ovz + e2[14];
          var onx = 0, ony = 1, onz = 0;
          if (onrm) {
            onx = onrm.getX(ovi); ony = onrm.getY(ovi); onz = onrm.getZ(ovi);
            var snx = nm.elements[0]*onx + nm.elements[3]*ony + nm.elements[6]*onz;
            var sny = nm.elements[1]*onx + nm.elements[4]*ony + nm.elements[7]*onz;
            var snz = nm.elements[2]*onx + nm.elements[5]*ony + nm.elements[8]*onz;
            var sl = Math.sqrt(snx*snx + sny*sny + snz*snz) || 1;
            onx = snx/sl; ony = sny/sl; onz = snz/sl;
          }
          outB.p.push(ox + onx * ot, oy + ony * ot, oz + onz * ot);
        }
        remove.push(mesh);
      }
      // collect
      var stack = [root];
      while (stack.length) {
        var o = stack.pop();
        var kids = o.children ? o.children.slice() : [];
        for (var i = 0; i < kids.length; i++) {
          var chd = kids[i];
          if (chd.userData && chd.userData.keepMerge) continue;
          if (chd.isMesh) {
            if (chd.userData.isOutline) { remove.push(chd); continue; }
            if (hasKeepDesc(chd)) { stack.push(chd); continue; }
            bakeMesh(chd);
            // mark outline children for removal (already baked)
            var gk = chd.children ? chd.children.slice() : [];
            for (var j = 0; j < gk.length; j++) {
              if (gk[j].isMesh && gk[j].userData.isOutline) remove.push(gk[j]);
              else if (gk[j].userData && gk[j].userData.keepMerge) { /* keep */ }
              else stack.push(gk[j]);
            }
          } else if (chd.isGroup || chd.isObject3D) {
            if (hasKeepDesc(chd)) { stack.push(chd); continue; }
            stack.push(chd);
          }
        }
      }
      if (!buckets.length && !outB.p.length) return null;
      for (var ri = 0; ri < remove.length; ri++) {
        var rm = remove[ri];
        if (rm.parent) rm.parent.remove(rm);
        if (rm.geometry && !rm.userData.isOutline) { try { rm.geometry.dispose(); } catch(e) {} }
        // do NOT dispose shared materials
      }
      var merged = [];
      for (var bi = 0; bi < buckets.length; bi++) {
        var bb = buckets[bi];
        if (bb.p.length < 9) continue;
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(bb.p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(bb.n, 3));
        g.computeBoundingSphere();
        var mesh = new THREE.Mesh(g, bb.mat);
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        root.add(mesh);
        merged.push(mesh);
      }
      if (outB.p.length > 0) {
        var og = new THREE.BufferGeometry();
        og.setAttribute('position', new THREE.Float32BufferAttribute(outB.p, 3));
        og.computeBoundingSphere();
        var omat = (VA.outlineMat ? VA.outlineMat(thick) : new THREE.MeshBasicMaterial({ color: 0x14102b, side: THREE.BackSide }));
        // Use a plain back-side basic material for the merged shell (positions already expanded).
        var shellMat = new THREE.MeshBasicMaterial({ color: 0x14102b, side: THREE.BackSide });
        shellMat.toneMapped = false;
        var omesh = new THREE.Mesh(og, shellMat);
        omesh.userData.isOutline = true;
        omesh.frustumCulled = false;
        omesh.castShadow = false;
        omesh.receiveShadow = false;
        omesh.raycast = function(){};
        root.add(omesh);
        merged.push(omesh);
      }
      return merged;
    } catch (e) {
      if (window.console) console.warn('mergeSimpleGroup skipped', e);
      return null;
    }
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
      function setC(m, hex) {
        if (!m) return;
        if (m.uniforms && m.uniforms.uColor) m.uniforms.uColor.value.set(hex).convertSRGBToLinear();
        else if (m.color) m.color.set(hex).convertSRGBToLinear();
      }
      if (ch.skin !== undefined) setC(HM.skin, ch.skin);
      if (ch.outfit !== undefined) setC(HM.outfit, ch.outfit);
      if (ch.accent !== undefined) {
        setC(HM.accent, ch.accent);
        if (HM.accent.uniforms && HM.accent.uniforms.uAccent) HM.accent.uniforms.uAccent.value.set(ch.accent).convertSRGBToLinear();
        if (HM.accent.uniforms && HM.accent.uniforms.uEmissive) HM.accent.uniforms.uEmissive.value.set(ch.accent).convertSRGBToLinear();
      }
      if (ch.hair !== undefined) setC(HM.hair, ch.hair);
    } catch (e) { /* ignore bad colours */ }
  }

  // ---------------------------------------------------------------- pet drone
  // A small hover drone that sits at the operator's right shoulder and zaps
  // the closest enemy every few seconds. Coloured by the operator accent.
  function applyPetColor(ch) {
    if (!petRoot || !petEye) return;
    petAccent = (ch && ch.accent) || '#ffd23f';
    var hx = new THREE.Color(petAccent).getHex();
    petAccentHex = hx;
    petEye.material.color.setHex(hx).convertSRGBToLinear();
    if (petBeam) petBeam.material.color.setHex(hx).convertSRGBToLinear();
  }
  function buildPet() {
    if (petRoot) return;
    var ch = getCharacter();
    var accHex = new THREE.Color(ch.accent || '#ffd23f').getHex();
    petRoot = new THREE.Group();
    var shellHex = 0x2c3152;
    var shell = VA.toon ? VA.toon(shellHex) : new THREE.MeshLambertMaterial({ color: shellHex });
    var body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), shell);
    body.scale.set(1, 0.72, 1.12);
    petRoot.add(body);
    var eyeM = new THREE.MeshBasicMaterial({ color: accHex });
    eyeM.color.convertSRGBToLinear();
    eyeM.toneMapped = false;
    petEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), eyeM);
    petEye.position.set(0, 0.02, -0.2);
    petRoot.add(petEye);
    petRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 20), eyeM);
    petRing.rotation.x = Math.PI / 2;
    petRoot.add(petRing);
    for (var i = 0; i < 2; i++) {
      var r = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.07), shell);
      r.position.set(i ? 0.3 : -0.3, 0.1, 0);
      petRoot.add(r);
      petRots.push(r);
    }
    // Outline each part with its own child shell. It follows the animated
    // transforms for free, so no geometry is rebuilt per frame.
    if (VA.addOutline) { try { VA.addOutline(petRoot, 0.016); } catch (e) { /* ignore */ } }
    var bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    bg.setDrawRange(0, 2);
    var bm = new THREE.LineBasicMaterial({ color: accHex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    bm.color.convertSRGBToLinear();
    bm.toneMapped = false;
    petBeam = new THREE.Line(bg, bm);
    petBeam.frustumCulled = false;
    petBeam.visible = false;
    petRoot.visible = false;
    VA.scene.add(petRoot);
    VA.scene.add(petBeam);
    var sp = VA.SPAWN || { x: 0, y: 0, z: 8 };
    petPos.set(sp.x + 1.5, sp.y + 1.2, sp.z - 1.1);
    petRoot.position.copy(petPos);
    applyPetColor(ch);
    P.pet = petRoot;
  }

  function updatePet(dt) {
    if (!petRoot) return;
    if (petBeam) {
      if (petBeamLife > 0) {
        petBeamLife -= dt;
        if (petBeamLife <= 0) petBeam.visible = false;
        else petBeam.material.opacity = Math.max(0, petBeamLife / 0.16) * 0.9;
      }
    }
    var on = !!(VA.state && VA.state.playing) && !P.dead && P.droneOwned !== false;
    petRoot.visible = on;
    if (!on) { if (petBeam) petBeam.visible = false; return; }
    var sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    var tx = P.pos.x + cy * 1.5 - sy * 1.1;
    var ty = P.pos.y + 1.2 + Math.sin(T * 2.6) * 0.07;
    var tz = P.pos.z - sy * 1.5 - cy * 1.1;
    var k = Math.min(1, dt * 5.5);
    petPos.x += (tx - petPos.x) * k; petPos.y += (ty - petPos.y) * k; petPos.z += (tz - petPos.z) * k;
    if (petSpin > 0) petSpin = Math.max(0, petSpin - dt);
    petRoot.position.copy(petPos);
    if (petSpin > 0) petRoot.position.y += Math.abs(Math.sin(petSpin * 9)) * 0.22;
    petRoot.rotation.y = P.yaw + petSpin * 9;
    for (var i = 0; i < petRots.length; i++) petRots[i].rotation.y += dt * (i ? 18 : -18);
    petRing.rotation.z += dt * 2.2;
    petRing.scale.setScalar(1 + petStacks * 0.14 + (petSpin > 0 ? Math.sin(petSpin * 30) * 0.18 : 0));
    petEye.scale.setScalar(0.85 + Math.sin(T * 7) * 0.15 + petStacks * 0.08);
    petCd -= dt;
    if (petCd > 0) return;
    var list = VA.enemies || [], best = null, bd = 15 * 15;
    for (var j = 0; j < list.length; j++) {
      var e = list[j];
      if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
      var d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = e; }
    }
    if (!best) { petCd = 0.4; return; }
    // Kill-chain overcharge: each combo link makes the pet zap harder and faster.
    // At 4 links the zap also arcs to one more enemy.
    petCd = Math.max(0.9, 2.2 - petStacks * 0.3);
    var hy = best.pos.y + (best.height || 1.5) * 0.6;
    var accHex = petAccentHex;
    try { best.takeDamage(10 + petStacks * 4, petHitPoint.set(best.pos.x, hy, best.pos.z)); } catch (err) { /* ignore */ }
    if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(best.pos.x, hy, best.pos.z, accHex, 8 + petStacks * 2);
    var bp = petBeam.geometry.attributes.position;
    bp.setXYZ(0, petPos.x, petPos.y, petPos.z);
    bp.setXYZ(1, best.pos.x, hy, best.pos.z);
    var chained = false;
    if (petStacks >= 4) {
      var second = null, sd = 10 * 10;
      for (var k = 0; k < list.length; k++) {
        var e2 = list[k];
        if (!e2 || e2 === best || e2.dead || !e2.pos) continue;
        var ax = e2.pos.x - best.pos.x, az = e2.pos.z - best.pos.z;
        var ad = ax * ax + az * az;
        if (ad < sd) { sd = ad; second = e2; }
      }
      if (second) {
        var sy2 = second.pos.y + (second.height || 1.5) * 0.6;
        try { second.takeDamage(16, petHitPoint.set(second.pos.x, sy2, second.pos.z)); } catch (err) { /* ignore */ }
        if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(second.pos.x, sy2, second.pos.z, accHex, 12);
        bp.setXYZ(2, second.pos.x, sy2, second.pos.z);
        chained = true;
      }
    }
    petBeam.geometry.setDrawRange(0, chained ? 3 : 2);
    bp.needsUpdate = true;
    petBeam.visible = true;
    petBeamLife = 0.16;
    petBeam.material.opacity = 0.9;
  }

  P.setOvercharge = function (n) { petStacks = Math.max(0, Math.min(4, n | 0)); };
  P.petDrone = function () {
    if (!petRoot || P.droneOwned === false || !(VA.state && VA.state.playing) || P.dead) return 0;
    petSpin = 0.7; petPets++;
    if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(petPos.x, petPos.y, petPos.z, petAccentHex, 10);
    return petPets;
  };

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

  // ---------------------------------------------------------------- hero rig
  // Shared human-like operator rig (about 1.88 m tall) for the live player
  // body and the lobby operator figures. Smooth tapered limbs, rounded joints,
  // a face with nose, mouth and eyes, layered hair, a cap, hands with fingers
  // and armoured boots. It keeps the anime x Spider-Verse finish: toon bands
  // and halftone dots (heroMat) plus bold ink outlines.
  // Front of the model is -Z. Returns the root group and the named joints.
  function buildRig(getMat, outline) {
    var SPH = new THREE.SphereGeometry(1, 18, 12);
    function add(parent, geo, key, x, y, z) {
      var mesh = new THREE.Mesh(geo, getMat(key));
      mesh.position.set(x || 0, y || 0, z || 0);
      if (outline && VA.addOutline) { try { VA.addOutline(mesh, OUTLINE); } catch (e) { /* ignore */ } }
      parent.add(mesh);
      return mesh;
    }
    function orb(parent, rx, ry, rz, key, x, y, z) {
      var mesh = add(parent, SPH, key, x, y, z);
      mesh.scale.set(rx, ry, rz);
      return mesh;
    }
    function boxm(parent, w, h, l, key, x, y, z, rz) {
      var mesh = add(parent, new THREE.BoxGeometry(w, h, l), key, x, y, z);
      if (rz) mesh.rotation.z = rz;
      return mesh;
    }
    // tapered bone hanging down from the parent origin, round at both joints
    function bone(parent, rTop, rBot, len, key, y) {
      y = y || 0;
      add(parent, new THREE.CylinderGeometry(rTop, rBot, len, 14), key, 0, y - len / 2, 0);
      orb(parent, rTop, rTop, rTop, key, 0, y, 0);
      orb(parent, rBot, rBot, rBot, key, 0, y - len, 0);
    }
    // tapered column rising from the parent origin
    function column(parent, rBot, rTop, len, key, y) {
      y = y || 0;
      var mesh = add(parent, new THREE.CylinderGeometry(rTop, rBot, len, 16), key, 0, y + len / 2, 0);
      orb(parent, rBot, rBot, rBot, key, 0, y, 0);
      return mesh;
    }

    var root = new THREE.Group();

    // ---- pelvis
    var hips = new THREE.Group();
    hips.position.y = 0.94;
    root.add(hips);
    orb(hips, 0.158, 0.112, 0.118, 'pants', 0, 0.0, 0);
    orb(hips, 0.172, 0.075, 0.132, 'outfit', 0, 0.04, 0);          // jacket hem
    orb(hips, 0.166, 0.030, 0.126, 'boot', 0, 0.082, 0);           // belt
    boxm(hips, 0.05, 0.042, 0.02, 'accent', 0, 0.082, -0.126);     // buckle
    boxm(hips, 0.045, 0.075, 0.05, 'boot', -0.165, 0.02, -0.02);   // pouch L
    boxm(hips, 0.045, 0.075, 0.05, 'boot', 0.165, 0.02, -0.02);    // pouch R

    // ---- torso
    var torso = new THREE.Group();
    torso.position.y = 0.05;
    hips.add(torso);
    column(torso, 0.132, 0.150, 0.19, 'outfit', 0);                // waist to ribs
    var chest = column(torso, 0.150, 0.180, 0.21, 'outfit', 0.19); // ribcage
    chest.scale.z = 0.72;
    orb(torso, 0.212, 0.072, 0.10, 'outfit', 0, 0.425, 0);         // shoulders
    orb(torso, 0.068, 0.07, 0.036, 'outfit', -0.075, 0.345, -0.115); // pec L
    orb(torso, 0.068, 0.07, 0.036, 'outfit', 0.075, 0.345, -0.115);  // pec R
    orb(torso, 0.105, 0.055, 0.095, 'accent', 0, 0.475, 0.0);      // collar
    orb(torso, 0.115, 0.065, 0.07, 'outfit', 0, 0.465, 0.075);     // hood
    orb(torso, 0.040, 0.040, 0.022, 'accent', 0.062, 0.365, -0.136); // chest emblem
    boxm(torso, 0.014, 0.34, 0.02, 'accent', 0, 0.22, -0.142);     // zip
    boxm(torso, 0.032, 0.30, 0.02, 'boot', -0.086, 0.28, -0.132, 0.06);  // strap L
    boxm(torso, 0.032, 0.30, 0.02, 'boot', 0.086, 0.28, -0.132, -0.06);  // strap R
    orb(torso, 0.145, 0.18, 0.10, 'accent', 0, 0.30, 0.185);       // backpack
    boxm(torso, 0.10, 0.032, 0.03, 'cyan', 0, 0.31, 0.275);        // backpack light

    var chestAnchor = new THREE.Object3D();
    chestAnchor.position.set(0, 0.30, -0.19);
    torso.add(chestAnchor);

    // ---- neck and head
    var neck = new THREE.Group();
    neck.position.set(0, 0.50, 0.005);
    torso.add(neck);
    column(neck, 0.050, 0.046, 0.09, 'skin', 0);
    var head = new THREE.Group();
    head.position.y = 0.08;
    neck.add(head);
    orb(head, 0.098, 0.116, 0.108, 'skin', 0, 0.165, 0.005);       // skull
    orb(head, 0.078, 0.076, 0.086, 'skin', 0, 0.098, -0.016);      // jaw and cheeks
    orb(head, 0.04, 0.032, 0.04, 'skin', 0, 0.062, -0.05);         // chin
    orb(head, 0.03, 0.028, 0.03, 'skin', -0.05, 0.128, -0.072);    // cheekbone L
    orb(head, 0.03, 0.028, 0.03, 'skin', 0.05, 0.128, -0.072);     // cheekbone R
    orb(head, 0.017, 0.03, 0.026, 'skin', 0, 0.142, -0.102);       // nose
    orb(head, 0.022, 0.016, 0.018, 'skin', 0, 0.124, -0.103);      // nose tip
    boxm(head, 0.038, 0.008, 0.01, 'dark', 0, 0.084, -0.093);      // mouth
    orb(head, 0.018, 0.032, 0.022, 'skin', -0.097, 0.155, 0.008);  // ear L
    orb(head, 0.018, 0.032, 0.022, 'skin', 0.097, 0.155, 0.008);   // ear R
    orb(head, 0.024, 0.018, 0.010, 'white', -0.040, 0.170, -0.085); // eye L
    orb(head, 0.024, 0.018, 0.010, 'white', 0.040, 0.170, -0.085);  // eye R
    orb(head, 0.011, 0.013, 0.007, 'dark', -0.040, 0.169, -0.091);  // iris L
    orb(head, 0.011, 0.013, 0.007, 'dark', 0.040, 0.169, -0.091);   // iris R
    orb(head, 0.004, 0.004, 0.004, 'white', -0.036, 0.174, -0.096); // glint L
    orb(head, 0.004, 0.004, 0.004, 'white', 0.044, 0.174, -0.096);  // glint R
    boxm(head, 0.044, 0.010, 0.014, 'hair', -0.041, 0.200, -0.090, -0.14); // brow L
    boxm(head, 0.044, 0.010, 0.014, 'hair', 0.041, 0.200, -0.090, 0.14);   // brow R
    orb(head, 0.108, 0.108, 0.108, 'hair', 0, 0.205, 0.018);       // hair volume
    orb(head, 0.094, 0.085, 0.07, 'hair', 0, 0.14, 0.062);         // nape
    orb(head, 0.03, 0.07, 0.065, 'hair', -0.09, 0.185, 0.01);      // side L
    orb(head, 0.03, 0.07, 0.065, 'hair', 0.09, 0.185, 0.01);       // side R
    orb(head, 0.062, 0.040, 0.032, 'hair', -0.042, 0.240, -0.080); // fringe lock L
    orb(head, 0.058, 0.036, 0.032, 'hair', 0.03, 0.244, -0.082);   // fringe lock R
    orb(head, 0.04, 0.05, 0.03, 'hair', 0.074, 0.215, -0.07);      // temple lock
    orb(head, 0.110, 0.060, 0.113, 'outfit', 0, 0.268, 0.008);     // cap crown
    orb(head, 0.096, 0.018, 0.080, 'accent', 0, 0.255, -0.112);    // cap brim
    orb(head, 0.018, 0.018, 0.018, 'accent', 0, 0.330, 0.008);     // cap button

    // ---- arms
    function buildArm(sign) {
      var shoulder = new THREE.Group();
      shoulder.position.set(sign * 0.205, 0.42, 0);
      torso.add(shoulder);
      orb(shoulder, 0.068, 0.068, 0.070, 'outfit', 0, 0, 0);              // deltoid
      orb(shoulder, 0.080, 0.045, 0.084, 'accent', sign * 0.012, 0.038, 0); // shoulder pad
      bone(shoulder, 0.060, 0.050, 0.29, 'outfit', 0);                    // upper arm
      orb(shoulder, 0.052, 0.085, 0.058, 'outfit', 0, -0.15, -0.008);     // biceps
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);
      orb(elbow, 0.046, 0.052, 0.05, 'accent', 0, 0.0, 0.014);            // elbow pad
      bone(elbow, 0.048, 0.040, 0.26, 'outfit', 0);                       // forearm
      orb(elbow, 0.046, 0.075, 0.05, 'outfit', 0, -0.10, -0.004);         // forearm muscle
      orb(elbow, 0.040, 0.026, 0.040, 'boot', 0, -0.235, 0);              // glove cuff
      var hand = new THREE.Group();
      hand.position.set(0, -0.265, 0);
      elbow.add(hand);
      orb(hand, 0.034, 0.046, 0.024, 'skin', 0, -0.028, 0);               // palm
      orb(hand, 0.010, 0.032, 0.013, 'skin', -0.027, -0.088, -0.006);     // fingers
      orb(hand, 0.010, 0.036, 0.013, 'skin', -0.009, -0.092, -0.008);
      orb(hand, 0.010, 0.035, 0.013, 'skin', 0.009, -0.092, -0.008);
      orb(hand, 0.010, 0.030, 0.013, 'skin', 0.027, -0.088, -0.006);
      orb(hand, 0.012, 0.028, 0.014, 'skin', -sign * 0.036, -0.042, -0.02); // thumb
      var anchor = new THREE.Object3D();
      anchor.position.set(0, -0.055, -0.02);
      hand.add(anchor);
      return { shoulder: shoulder, elbow: elbow, hand: hand, anchor: anchor };
    }
    var armR = buildArm(1), armL = buildArm(-1);

    // ---- legs
    function buildLeg(sign) {
      var thigh = new THREE.Group();
      thigh.position.set(sign * 0.092, -0.03, 0);
      hips.add(thigh);
      orb(thigh, 0.084, 0.084, 0.084, 'pants', 0, 0, 0);
      bone(thigh, 0.080, 0.060, 0.44, 'pants', 0);
      orb(thigh, 0.068, 0.115, 0.074, 'pants', 0, -0.17, -0.014);          // quad
      var shin = new THREE.Group();
      shin.position.set(0, -0.44, 0);
      thigh.add(shin);
      orb(shin, 0.058, 0.062, 0.052, 'accent', 0, -0.005, -0.032);         // knee pad
      bone(shin, 0.056, 0.042, 0.42, 'outfit', 0);
      orb(shin, 0.052, 0.088, 0.058, 'outfit', 0, -0.11, 0.02);            // calf
      orb(shin, 0.050, 0.045, 0.052, 'boot', 0, -0.345, 0);               // boot cuff
      var foot = new THREE.Group();
      foot.position.set(0, -0.42, 0);
      shin.add(foot);
      orb(foot, 0.056, 0.05, 0.115, 'boot', 0, -0.005, -0.048);            // boot
      orb(foot, 0.052, 0.042, 0.055, 'boot', 0, -0.012, -0.118);           // toe
      boxm(foot, 0.098, 0.022, 0.235, 'white', 0, -0.038, -0.05);          // sole
      boxm(foot, 0.104, 0.018, 0.05, 'accent', 0, -0.03, 0.045);           // heel guard
      return { thigh: thigh, shin: shin, foot: foot };
    }
    var legR = buildLeg(1), legL = buildLeg(-1);

    root.traverse(function (o) { o.frustumCulled = false; });
    return {
      root: root, hips: hips, torso: torso, neck: neck, head: head, chestAnchor: chestAnchor,
      armR: armR.shoulder, armL: armL.shoulder, elbowR: armR.elbow, elbowL: armL.elbow,
      handR: armR.hand, handL: armL.hand, handAnchor: armR.anchor,
      legR: legR.thigh, legL: legL.thigh, shinR: legR.shin, shinL: legL.shin,
      footR: legR.foot, footL: legL.foot
    };
  }

  function buildBody() {
    if (bodyRoot || !VA.scene) return;
    makeHM();
    var rig = buildRig(mat, true);
    // Container: the procedural rig now, the Ara model once it has loaded.
    bodyRoot = new THREE.Group();
    bodyRoot.visible = false;
    araRig = rig.root;
    bodyRoot.add(araRig);
    var keys = ['hips', 'torso', 'neck', 'head', 'chestAnchor', 'armR', 'armL', 'elbowR', 'elbowL',
      'handR', 'handL', 'handAnchor', 'legR', 'legL', 'shinR', 'shinL', 'footR', 'footL'];
    for (var i = 0; i < keys.length; i++) bodyParts[keys[i]] = rig[keys[i]];
    bodyRoot.traverse(function (o) {
      o.frustumCulled = false;
      if (o.isMesh) o.castShadow = true;
    });
    VA.scene.add(bodyRoot);
    ensureAraBody(getCharacter());
  }

  // ---------------------------------------------------------------- Ara body (third-person player)
  function loadAraModuleP() {
    if (!araModP) araModP = import('ara3d').then(function (m) { araMod = m; return m; });
    return araModP;
  }
  function araColors(ch) {
    // Same colours the lobby passes to Ara for this operator.
    return { outfit: ch.outfit, top: ch.outfit, jacket: ch.accent, bottom: '#1c1c22', shoes: '#1c1c22' };
  }
  // Cloth materials that take an operator's colours, and which colour on each.
  var ARA_CLOTH = { 'Fatigue shirt': 'outfit', 'Fatigue pants': 'outfit', 'Tactical vest': 'accent', 'Helmet': 'accent' };
  function araHexRgb(hex) {
    hex = String(hex || '').replace('#', '');
    if (hex.length === 3) hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
    return { r: parseInt(hex.substring(0, 2), 16) / 255, g: parseInt(hex.substring(2, 4), 16) / 255, b: parseInt(hex.substring(4, 6), 16) / 255 };
  }
  function araShade(rgb, amt) {
    // amt: negative darkens toward black, positive lightens toward white.
    var r = rgb.r, g = rgb.g, b = rgb.b;
    if (amt < 0) { r *= (1 + amt); g *= (1 + amt); b *= (1 + amt); }
    else { r += (1 - r) * amt; g += (1 - g) * amt; b += (1 - b) * amt; }
    return { r: r, g: g, b: b };
  }
  function araMix(a, b, t) { return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t }; }
  function araTintedCanvas(img, ch, kind) {
    var w = (img && img.width) || 512, h = (img && img.height) || 512;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    try { g.drawImage(img, 0, 0, w, h); } catch (e) { return cv; }
    var data; try { data = g.getImageData(0, 0, w, h); } catch (e) { return cv; } // tainted canvas: keep original
    var d = data.data;
    // Luminance range (2nd..98th percentile) so flat texture blotches map cleanly.
    var lums = [];
    for (var i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; lums.push((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255); }
    if (lums.length < 10) return cv;
    lums.sort(function (a, b) { return a - b; });
    var lo = lums[Math.floor(lums.length * 0.02)], hi = lums[Math.floor(lums.length * 0.98)];
    var span = Math.max(0.05, hi - lo);
    var base = araHexRgb(kind === 'accent' ? ch.accent : ch.outfit);
    var dark = araShade(base, -0.42), light = araMix(base, { r: 1, g: 1, b: 1 }, 0.32);
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      var L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      var t = (L - lo) / span; if (t < 0) t = 0; if (t > 1) t = 1;
      var r, gg, bb;
      if (kind === 'accent') {
        var f = 0.62 + 0.38 * t;
        r = base.r * f; gg = base.g * f; bb = base.b * f;
      } else if (t < 0.30) {
        r = dark.r; gg = dark.g; bb = dark.b;
      } else if (t < 0.72) {
        r = base.r; gg = base.g; bb = base.b;
      } else {
        r = light.r; gg = light.g; bb = light.b;
      }
      d[i] = Math.round(r * 255); d[i + 1] = Math.round(gg * 255); d[i + 2] = Math.round(bb * 255);
    }
    g.putImageData(data, 0, 0);
    return cv;
  }
  function araClothTexture(srcTex, name, ch, T) {
    var kind = ARA_CLOTH[name];
    if (!kind || !srcTex || !srcTex.image) return null;
    // The pants and vest each come as two materials that share one texture:
    // return the same tinted texture so both parts can share one atlas cell.
    var ck = '_vaCloth_' + kind + '_' + (kind === 'accent' ? ch.accent : ch.outfit);
    srcTex.userData = srcTex.userData || {};
    if (srcTex.userData[ck]) return srcTex.userData[ck];
    var canvas = araTintedCanvas(srcTex.image, ch, kind);
    var tex = new T.CanvasTexture(canvas);
    if ('encoding' in tex && T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    if ('colorSpace' in tex && T.SRGBColorSpace !== undefined) tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = srcTex.wrapS; tex.wrapT = srcTex.wrapT; tex.flipY = srcTex.flipY;
    tex.minFilter = srcTex.minFilter; tex.magFilter = srcTex.magFilter;
    tex.needsUpdate = true;
    srcTex.userData[ck] = tex;
    return tex;
  }
  function araGlbFor(ch, id) {
    // The lobby already built this operator's Ara character: reuse its GLB.
    if (VA.araCharacterGLB && VA.araCharacterGLB.id === id && VA.araCharacterGLB.glb) {
      var shared = VA.araCharacterGLB.glb;
      return loadAraModuleP().then(function () { return shared; });
    }
    if (!araGlbCache[id]) {
      araGlbCache[id] = loadAraModuleP().then(function (ara) {
        return ara.createCharacterGLB('The Soldier', { detail: 'medium', animations: ARA_GAME_ANIMS.concat(EMOTE_IDS), weapon: 'rifle', colors: araColors(ch) });
      });
      araGlbCache[id].catch(function () { delete araGlbCache[id]; });
    }
    return araGlbCache[id];
  }
  function ensureAraBody(ch) {
    ch = ch || getCharacter();
    var id = ch.id || 'rook';
    if ((araBody && araBody.charId === id) || araLoadId === id) return;
    if (typeof THREE.GLTFLoader !== 'function') return; // loader missing: keep the procedural rig
    araLoadId = id;
    var token = ++araTok;
    araGlbFor(ch, id).then(function (glb) {
      if (token !== araTok || !bodyRoot) return;
      var buf = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
      new THREE.GLTFLoader().parse(buf, '', function (gltf) {
        if (token !== araTok || !bodyRoot) return;
        try { installAraBody(gltf, id, ch); } catch (e) { araLoadId = null; console.warn('Ara body skipped', e); }
      }, function (e) { if (token === araTok) araLoadId = null; console.warn('Ara body skipped', e); });
    }).catch(function (e) { if (token === araTok) araLoadId = null; console.warn('Ara body skipped', e); });
  }
  function freeAraBody(A) {
    if (!A) return;
    try { A.mixer.stopAllAction(); A.mixer.uncacheRoot(A.root); } catch (e) { /* ignore */ }
    if (A.wrap && A.wrap.parent) A.wrap.parent.remove(A.wrap);
    try {
      A.root.traverse(function (o) {
        if (!o.isMesh) return;
        if (o.geometry) o.geometry.dispose();
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        for (var i = 0; i < ms.length; i++) {
          var m = ms[i]; if (!m) continue;
          if (m.map && m.map.dispose) m.map.dispose();
          if (m.dispose) m.dispose();
        }
      });
    } catch (e) { /* ignore */ }
  }
  // Inverted-hull ink line for skinned meshes. r128's MeshBasicMaterial path
  // has no skinning normal without an env map, so this small ShaderMaterial
  // pulls in the stock skinning chunks itself and pushes vertices out along
  // the skinned normal by a fixed width in metres.
  function araOutlineMat() {
    return new THREE.ShaderMaterial({
      uniforms: { uThick: { value: 0.02 }, uColor: { value: new THREE.Color(0x14102b) } },
      vertexShader: [
        '#include <common>',
        '#include <skinning_pars_vertex>',
        'uniform float uThick;',
        'void main() {',
        '  #include <beginnormal_vertex>',
        '  #include <skinbase_vertex>',
        '  #include <skinnormal_vertex>',
        '  #include <begin_vertex>',
        '  #include <skinning_vertex>',
        '  vec3 vaSc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));',
        '  transformed += normalize(objectNormal) * uThick / max(max(vaSc.x, vaSc.y), max(vaSc.z, 0.0001));',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: 'uniform vec3 uColor;\nvoid main() { gl_FragColor = vec4(uColor, 1.0); }',
      side: THREE.BackSide, fog: false, skinning: true
    });
  }
  // Merge a styled Ara character's skinned parts into one SkinnedMesh plus one
  // ink-outline mesh. Ara splits the body into 23 skinned primitives that all
  // share one skeleton and one 29k-vertex buffer; drawing them separately
  // costs 40+ draw calls and skins the same vertices again and again. The parts
  // keep their look through one 2048px atlas (up to 15 maps + one white cell)
  // and vertex colours for the material tint.
  function mergeSkinnedBody(T, root, opts) {
    opts = opts || {};
    var skinned = [];
    root.updateMatrixWorld(true);
    root.traverse(function (o) { if (o.isSkinnedMesh) skinned.push(o); });
    var body = [], i, k;
    for (i = 0; i < skinned.length; i++) {
      var o = skinned[i], m = o.material;
      if (!m || !m.color || !m.isMeshToonMaterial) continue;
      if (o.visible === false) continue;
      if (!o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.skinIndex) continue;
      body.push(o);
    }
    if (body.length < 2) return null;
    var skeleton = body[0].skeleton, bindM = body[0].bindMatrix;
    for (i = 0; i < body.length; i++) {
      var sk = body[i].skeleton;
      if (!sk || !skeleton || sk.bones.length !== skeleton.bones.length ||
          sk.bones[0] !== skeleton.bones[0] || sk.bones[sk.bones.length - 1] !== skeleton.bones[skeleton.bones.length - 1]) return null;
      if (!body[i].bindMatrix.equals(bindM)) return null;
    }
    // --- atlas: one 512px cell per distinct texture in a 4x4 grid
    var COLS = 4, CELL = 512, MAXCELLS = COLS * COLS;
    var cellKeys = {}, cellImgs = [];
    for (i = 0; i < body.length; i++) {
      var mp = body[i].material.map;
      if (!mp || !mp.image) continue;
      if (cellKeys[mp.uuid] === undefined) {
        if (cellImgs.length >= MAXCELLS - 1) return null; // keep one cell plain white
        cellKeys[mp.uuid] = cellImgs.length;
        cellImgs.push(mp.image);
      }
    }
    var whiteCell = cellImgs.length;
    var cv = document.createElement('canvas');
    var size = COLS * CELL;
    cv.width = size; cv.height = size;
    var cx = cv.getContext('2d');
    if (!cx) return null;
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size);
    cx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in cx) cx.imageSmoothingQuality = 'high';
    for (i = 0; i < cellImgs.length; i++) {
      var img = cellImgs[i];
      if (!img || !img.width || !img.height) return null;
      cx.drawImage(img, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
    }
    var atlas = new T.CanvasTexture(cv);
    atlas.flipY = false;
    if ('encoding' in atlas && T.sRGBEncoding !== undefined) atlas.encoding = T.sRGBEncoding;
    if ('colorSpace' in atlas && T.SRGBColorSpace !== undefined) atlas.colorSpace = T.SRGBColorSpace;
    atlas.minFilter = T.LinearMipmapLinearFilter;
    atlas.magFilter = T.LinearFilter;
    atlas.anisotropy = 1;
    atlas.needsUpdate = true;

    // --- one geometry: the parts use disjoint vertices, so no vertex is doubled
    var P = [], N = [], U = [], C = [], SI = [], SW = [], IDX = [];
    var vcount = 0;
    for (i = 0; i < body.length; i++) {
      var mesh = body[i], geo = mesh.geometry;
      var ap = geo.attributes.position, an = geo.attributes.normal, au = geo.attributes.uv;
      var asj = geo.attributes.skinIndex, asw = geo.attributes.skinWeight, gi = geo.index;
      var mm = mesh.material, map2 = mm.map;
      var cell = (map2 && map2.image && cellKeys[map2.uuid] !== undefined) ? cellKeys[map2.uuid] : whiteCell;
      var cu = cell % COLS, cvv = Math.floor(cell / COLS);
      var cr = mm.color.r, cg = mm.color.g, cb = mm.color.b;
      var local = new Int32Array(ap.count); local.fill(-1);
      var count = gi ? gi.count : ap.count;
      for (k = 0; k < count; k++) {
        var vi = gi ? gi.getX(k) : k;
        var ni = local[vi];
        if (ni < 0) {
          ni = vcount++;
          local[vi] = ni;
          P.push(ap.getX(vi), ap.getY(vi), ap.getZ(vi));
          if (an) N.push(an.getX(vi), an.getY(vi), an.getZ(vi)); else N.push(0, 1, 0);
          if (au && map2 && map2.image) {
            var uu = au.getX(vi), vv = au.getY(vi);
            if (uu < 0) uu = 0; else if (uu > 1) uu = 1;
            if (vv < 0) vv = 0; else if (vv > 1) vv = 1;
            U.push((cu + 0.004 + uu * 0.992) / COLS, (cvv + 0.004 + vv * 0.992) / COLS);
          } else {
            U.push((cu + 0.5) / COLS, (cvv + 0.5) / COLS);
          }
          C.push(cr, cg, cb);
          if (asj) SI.push(asj.getX(vi), asj.getY(vi), asj.getZ(vi), asj.getW(vi)); else SI.push(0, 0, 0, 0);
          if (asw) SW.push(asw.getX(vi), asw.getY(vi), asw.getZ(vi), asw.getW(vi)); else SW.push(1, 0, 0, 0);
        }
        IDX.push(ni);
      }
    }
    if (!vcount || !IDX.length) return null;
    var mg = new T.BufferGeometry();
    mg.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    mg.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    mg.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    mg.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    mg.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4));
    mg.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    mg.setIndex(new (vcount > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(IDX, 1));
    mg.computeBoundingSphere();
    var mm2 = new T.MeshToonMaterial({ color: 0xffffff, map: atlas, vertexColors: true, gradientMap: opts.gradientMap || null });
    // r128 only skins a mesh when its material has skinning enabled. Newer
    // three (the lobby viewer) skins by mesh type, so this flag is harmless there.
    mm2.skinning = true;
    mm2.toneMapped = false;
    var merged = new T.SkinnedMesh(mg, mm2);
    merged.name = 'merged-character';
    merged.frustumCulled = false;
    merged.castShadow = false;
    root.add(merged);
    merged.bind(skeleton, bindM);
    if (opts.outlineMat) {
      var outM = new T.SkinnedMesh(mg, opts.outlineMat);
      outM.name = 'merged-character-outline';
      outM.frustumCulled = false;
      outM.castShadow = false;
      root.add(outM);
      outM.bind(skeleton, bindM);
      merged.userData.outline = outM;
    }
    merged.userData.mergeInfo = { parts: body.length, verts: vcount, tris: IDX.length / 3, cells: cellImgs.length + 1 };
    // Remove the old parts and their outline shells; free their GPU buffers.
    var oldGeos = [], oldMats = [];
    for (i = 0; i < skinned.length; i++) {
      var sm = skinned[i];
      if (sm === merged || sm.name === 'merged-character-outline') continue;
      if (sm.parent) sm.parent.remove(sm);
      if (oldGeos.indexOf(sm.geometry) < 0 && sm.geometry !== mg) oldGeos.push(sm.geometry);
      var mt = sm.material;
      if (mt && oldMats.indexOf(mt) < 0 && mt !== mm2 && mt !== opts.outlineMat) oldMats.push(mt);
    }
    for (i = 0; i < oldGeos.length; i++) { try { oldGeos[i].dispose(); } catch (e) { /* ignore */ } }
    for (i = 0; i < oldMats.length; i++) {
      var om = oldMats[i];
      try { if (om.map && om.map.dispose) om.map.dispose(); if (om.dispose) om.dispose(); } catch (e2) { /* ignore */ }
    }
    return merged;
  }
  P.mergeSkinnedBody = mergeSkinnedBody;
  function installAraBody(gltf, charId, ch) {
    ch = ch || getCharacter();
    var T = THREE;
    var root = gltf.scene || gltf.scenes[0];
    if (!root) { araLoadId = null; return; }
    // Exported clip names -> Ara clip ids ("Rifle run" -> rifle_run)
    if (!araNameToId) {
      araNameToId = {};
      var list = (araMod && araMod.ANIMATIONS) || [];
      for (var ai = 0; ai < list.length; ai++) araNameToId[list[ai].name] = list[ai].id;
    }
    // Toon bands + ink outline, matching the lobby character and the game hero.
    var grad = new T.DataTexture(new Uint8Array([70, 140, 215, 255]), 4, 1, T.RedFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
    var outMat = araOutlineMat();
    // The built-in Ara rifle is hidden: the game's own weapon models take its place.
    var gunMats = { Gunmetal: 1, Polymer: 1 };
    var cache = [], meshes = [];
    root.traverse(function (o) { if (o.isSkinnedMesh || o.isMesh) meshes.push(o); });
    for (var i = 0; i < meshes.length; i++) {
      var o = meshes[i], src = o.material;
      if (!src || !src.color) continue;
      if (gunMats[src.name]) { o.visible = false; continue; }
      var tm = null;
      for (var k = 0; k < cache.length; k++) if (cache[k].src === src) { tm = cache[k].mat; break; }
      if (!tm) {
        var clothMap = araClothTexture(src.map, src.name, ch, T);
        tm = new T.MeshToonMaterial({ color: src.map ? 0xffffff : src.color.clone(), map: clothMap || src.map || null, gradientMap: grad, skinning: true });
        cache.push({ src: src, mat: tm });
      }
      o.material = tm;
      o.frustumCulled = false;
      o.castShadow = true;
      if (o.isSkinnedMesh && o.skeleton) {
        var out = new T.SkinnedMesh(o.geometry, outMat);
        out.bind(o.skeleton, o.bindMatrix);
        out.frustumCulled = false;
        out.castShadow = false;
        o.add(out);
      }
    }
    // Batch all skinned parts into one body mesh and one outline mesh.
    try { mergeSkinnedBody(T, root, { gradientMap: grad, outlineMat: outMat }); }
    catch (me) { if (window.console) console.warn('Ara body merge skipped', me); }
    var hand = null, bones = {};
    root.traverse(function (o) { if (o.isBone) { bones[o.name] = o; if (o.name === 'RightHand') hand = o; } });
    var wrap = new T.Group();
    wrap.rotation.y = Math.PI; // Ara faces +Z; the game body faces -Z
    wrap.add(root);
    // Swap in: drop the previous Ara body and the procedural rig.
    if (araBody) { freeAraBody(araBody); araBody = null; }
    if (araRig && araRig.parent) araRig.parent.remove(araRig);
    bodyRoot.add(wrap);
    // Weapon models: move them from the rig hand to a pivot on the Ara right hand.
    if (!araPivot) { araPivot = new T.Object3D(); araPivot.name = 'ara-gun-pivot'; }
    bodyRoot.add(araPivot);
    for (var w = 0; w < worldGuns.length; w++) {
      araPivot.add(worldGuns[w]);
      worldGuns[w].rotation.set(0, 0, 0);
    }
    var mixer = new T.AnimationMixer(root);
    var actions = {}, n = 0;
    for (var c = 0; c < gltf.animations.length; c++) {
      var clip = gltf.animations[c];
      var id = araNameToId[clip.name] || clip.name;
      if (ARA_GAME_ANIMS.indexOf(id) < 0 && EMOTE_IDS.indexOf(id) < 0) continue;
      actions[id] = mixer.clipAction(clip); n++;
    }
    araBody = {
      charId: charId, wrap: wrap, root: root, mixer: mixer, actions: actions, clipCount: n, bones: bones, baseQ: {},
      current: null, lock: 0, lockId: '', wasGround: true, airT: 0, hand: hand, pivot: araPivot
    };
    if (araRig) araRig.visible = false;
    araLoadId = null;
    bodyRoot.updateMatrixWorld(true);
    setAraAction('rifle_idle', 0.01, 1);
    bodyRoot.visible = (curEffectiveView === 'third');
  }
  function setAraAction(id, fade, timeScale) {
    var A = araBody; if (!A) return false;
    var act = A.actions[id]; if (!act) return false;
    var f = fade === undefined ? 0.16 : fade, ts = timeScale || 1;
    if (A.current === id) { act.timeScale = ts; return true; }
    var prev = A.current ? A.actions[A.current] : null;
    act.reset(); act.timeScale = ts; act.setLoop(THREE.LoopRepeat, Infinity); act.clampWhenFinished = false;
    act.fadeIn(f).play();
    if (prev && prev !== act) prev.fadeOut(f);
    A.current = id;
    return true;
  }
  function playAraOnce(id, fade, timeScale, lock) {
    var A = araBody; if (!A) return false;
    var act = A.actions[id]; if (!act) return false;
    var f = fade === undefined ? 0.08 : fade, ts = timeScale || 1;
    var prev = A.current ? A.actions[A.current] : null;
    act.reset(); act.timeScale = ts; act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true;
    act.fadeIn(f).play();
    if (prev && prev !== act) prev.fadeOut(f);
    A.current = id;
    A.lock = lock !== undefined ? lock : act.getClip().duration / ts;
    A.lockId = id;
    return true;
  }
  // ---- Ara skeleton overlay: the Ara clip library has no crouch or slide
  // clip, so slow the base clip and rotate real bones after mixer.update for
  // crouch, crouch walk, slide and landing (no scale squash, feet stay grounded).
  var _araEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  var _araQuat = new THREE.Quaternion();
  var _araFootV = new THREE.Vector3();
  var ARA_FEET = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'];
  var ARA_OVERLAY = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'];
  function araRot(A, name, x, y, z) {
    var b = A.bones && A.bones[name]; if (!b) return;
    if (!x && !y && !z) return;
    _araEuler.set(x, y || 0, z || 0, 'XYZ');
    _araQuat.setFromEuler(_araEuler);
    b.quaternion.multiply(_araQuat);
  }
  function updateAraBody(dt, speedH, aiming, firing, isReloading) {
    var A = araBody; if (!A) return;
    if (A.lock > 0) A.lock = Math.max(0, A.lock - dt);
    var inp = VA.input || {};
    A.airT = onGround ? 0 : A.airT + dt;
    var moving = speedH > 0.6;
    var cK = stanceK.crouch, sK = stanceK.slide, lK = landK, ew = Math.min(1, emoteK);
    // Landing: one short crouch before moving on.
    if (onGround && !A.wasGround && A.actions.jump_land) playAraOnce('jump_land', 0.06, 1.5, 0.26);
    A.wasGround = onGround;
    // While crouched or sliding, slow the idle/aim clip and drive the skeleton
    // with the stance overlay below instead of a running clip.
    var stancePose = (cK > 0.03 || sK > 0.03) && onGround && !(emoteOn && A.actions[emoteId]);
    if (A.lock > 0) {
      // a one-shot clip is still playing
    } else if (emoteOn && A.actions[emoteId]) {
      setAraAction(emoteId, 0.14, 1);                       // wave, bow, clap, cheer, thumbs up, dance
    } else if (!onGround) {
      if (P.vel.y > 0.6) setAraAction(A.airT < 0.22 ? 'jump_start' : 'jump_air', 0.1, A.airT < 0.22 ? 1.6 : 1);
      else setAraAction('fall', 0.12, 1);
    } else if (isReloading) {
      if (A.current !== 'rifle_reload') {
        var rs = A.actions.rifle_reload;
        var dur = rs ? rs.getClip().duration : 2.2;
        setAraAction('rifle_reload', 0.12, dur / Math.max(0.3, reloadTotal));
      }
    } else if (stancePose) {
      setAraAction(aiming ? 'rifle_aim' : 'rifle_idle', 0.14, 0.45 - 0.25 * sK);
    } else if (firing && !moving) {
      playAraOnce('rifle_fire', 0.05, 1.7, 0.22);
    } else if (moving) {
      var side = inp.moveX || 0, fwd = inp.moveY || 0;
      var want;
      if (aiming && Math.abs(side) > 0.35 && Math.abs(side) > Math.abs(fwd) * 0.6) want = side > 0 ? 'rifle_strafe_right' : 'rifle_strafe_left';
      else want = speedH > SPEED * charSpeed * boostMult * (P.petSpeed || 1) * 0.86 ? 'rifle_sprint' : 'rifle_run';
      setAraAction(want, 0.16, 1);
    } else {
      setAraAction(aiming ? 'rifle_aim' : 'rifle_idle', 0.18, 1);
    }
    // The mixer skips a property when the clip value did not change since the
    // last frame. Put the clean clip pose back first, then snapshot it after
    // the update, so the overlay below adds its offsets once per frame.
    if (A.bones) {
      for (var ri = 0; ri < ARA_OVERLAY.length; ri++) {
        var rb = A.bones[ARA_OVERLAY[ri]], rq = A.baseQ[ARA_OVERLAY[ri]];
        if (rb && rq) rb.quaternion.copy(rq);
      }
    }
    A.mixer.update(dt);
    if (A.bones) {
      for (var si = 0; si < ARA_OVERLAY.length; si++) {
        var sb = A.bones[ARA_OVERLAY[si]];
        if (!sb) continue;
        var sq = A.baseQ[ARA_OVERLAY[si]];
        if (!sq) { sq = A.baseQ[ARA_OVERLAY[si]] = new THREE.Quaternion(); }
        sq.copy(sb.quaternion);
      }
    }
    // Emote fallback for clips missing in this build.
    var fbX = 0, fbY = 0, fbTw = 0;
    if (emoteK > 0.003 && emoteId && !A.actions[emoteId]) {
      if (emoteId === 'bow') fbX = -1.0 * Math.min(1, Math.sin(Math.PI * Math.min(1, emoteT / EMOTES.bow.dur)) * 1.4);
      else if (emoteId === 'cheer') fbY = 0.14 * Math.abs(Math.sin(emoteT * 7.5));
      else if (emoteId === 'dance_groove') { fbY = 0.06 * Math.abs(Math.sin(emoteT * 6.9)); fbTw = Math.sin(emoteT * 3.45) * 0.45; }
      else fbY = 0.03 * Math.abs(Math.sin(emoteT * 5));
    }
    if (A.wrap) {
      A.wrap.scale.y = 1;                         // never squash the model
      A.wrap.rotation.x = fbX * emoteK;
      A.wrap.rotation.y = Math.PI + fbTw * emoteK;
      A.wrap.position.y = 0;
    }
    if (A.bones && (cK + sK + lK) > 0.004) {
      var p = animPhase, sp = Math.sin(p);
      var cMove = cK * clamp(runK * 1.5, 0, 1) * (1 - sK);
      var cSwingL = Math.max(0, Math.sin(p + 1.0));
      var cSwingR = Math.max(0, Math.sin(p + Math.PI + 1.0));
      // Crouch: hips flex, knees fold, torso leans forward, head stays level.
      // Landing: same fold, scaled by fall speed. Slide: hips recline, torso
      // stays up, lead leg reaches with the heel down, trail leg folds under it.
      araRot(A, 'Hips', 0.22 * cK + 0.14 * lK - 0.30 * sK, 0, -0.04 * sK);
      araRot(A, 'Spine', 0.17 * cK + 0.06 * lK + 0.10 * sK, 0, 0);
      araRot(A, 'Spine1', 0.11 * cK + 0.04 * lK + 0.05 * sK, 0, 0);
      araRot(A, 'Spine2', 0.07 * cK + 0.02 * lK + 0.03 * sK, 0, 0);
      araRot(A, 'Neck', -0.10 * cK - 0.04 * lK + 0.04 * sK, 0, 0);
      araRot(A, 'Head', -0.36 * cK - 0.12 * lK + 0.09 * sK, 0, 0);
      // Legs. Local X + on UpLeg = hip flexion; local X - on Leg = knee flexion.
      var gaitL = 0.20 * cMove * sp, gaitR = -0.20 * cMove * sp;
      var kSwingL = 0.26 * cMove * cSwingL, kSwingR = 0.26 * cMove * cSwingR;
      // Slide: the reclined hips already swing both legs forward by 0.30 rad.
      araRot(A, 'LeftUpLeg', 1.24 * cK + 0.64 * lK + 1.12 * sK + gaitL, 0, 0.10 * cK + 0.08 * lK - 0.05 * sK);
      araRot(A, 'RightUpLeg', 1.24 * cK + 0.64 * lK + 0.78 * sK + gaitR, 0, -(0.10 * cK + 0.08 * lK) + 0.22 * sK);
      araRot(A, 'LeftLeg', -2.36 * cK - 1.36 * lK - 0.18 * sK - kSwingL, 0, 0);
      araRot(A, 'RightLeg', -2.36 * cK - 1.36 * lK - 2.63 * sK - kSwingR, 0, 0);
      araRot(A, 'LeftFoot', 0.90 * cK + 0.60 * lK - 0.89 * sK + (kSwingL - gaitL), 0, 0);
      araRot(A, 'RightFoot', 0.90 * cK + 0.60 * lK + 1.60 * sK + (kSwingR - gaitR), 0, 0);
      // Put the lowest foot bone on the floor; a slide uses a low hip height.
      var airW = groundK * (1 - ew);
      if (airW > 0.001 && A.wrap) {
        bodyRoot.updateMatrixWorld(true);
        var minY = 1e9;
        for (var fi = 0; fi < ARA_FEET.length; fi++) {
          var fb = A.bones[ARA_FEET[fi]];
          if (!fb) continue;
          fb.getWorldPosition(_araFootV);
          if (_araFootV.y < minY) minY = _araFootV.y;
        }
        var groundCorr = (P.pos.y + 0.068 - minY) * airW;
        A.wrap.position.y = groundCorr * (1 - sK) - 0.67 * sK * airW + fbY * emoteK;
      } else {
        A.wrap.position.y = fbY * emoteK;
      }
    } else if (A.wrap) {
      A.wrap.position.y = fbY * emoteK;
    }
    // Hold the game weapon in the Ara right hand and point it with the aim.
    if (A.pivot && A.hand) {
      bodyRoot.updateMatrixWorld(true);
      A.hand.getWorldPosition(araTmp);
      bodyRoot.worldToLocal(araTmp);
      A.pivot.position.set(araTmp.x, araTmp.y - 0.02, araTmp.z - 0.03);
      A.pivot.rotation.set(clamp(P.pitch, -1.0, 1.0) * 0.9, 0, 0);
    }
  }

  function applyBodyFlinch() {
    if (hitFlinchT > 0) {
      var ft = hitFlinchT / 0.25;
      bodyRoot.rotation.z = Math.sin(ft * Math.PI) * 0.12;
      bodyRoot.rotation.x = Math.sin(ft * Math.PI) * -0.05;
    } else {
      bodyRoot.rotation.z = 0; bodyRoot.rotation.x = 0;
    }
  }

  // Standalone recolourable figure for the lobby operator stage - NOT the live
  // player body. It is built from the same human rig (buildRig) with its own
  // materials, so building or recolouring it can never affect the player.
  P.buildFigure = function (ch) {
    ch = ch || {};
    var skin = ch.skin || '#e0ac86', hair = ch.hair || '#2b1d14',
      outfit = ch.outfit || '#3f6e55', accent = ch.accent || '#ffd23f';
    function fm(hex, opts) { return heroMat(hex, opts); }
    var mats = {
      skin: fm(skin, { rim: 0.6 }), outfit: fm(outfit), accent: fm(accent, { emissive: accent, emissiveIntensity: 0.12 }),
      hair: fm(hair, { rim: 0.8 }), pants: fm('#232a4a'), boot: fm('#1b1f36'), dark: fm('#14182c', { rim: 0.3 }),
      cyan: fm('#19d3c5', { emissive: '#19d3c5', emissiveIntensity: 0.45 }), white: fm('#f4f0e6', { rim: 0.2 })
    };
    var rig = buildRig(function (key) { return mats[key] || mats.outfit; }, true);
    rig.root.traverse(function (o) { o.frustumCulled = false; if (o.isMesh) o.castShadow = false; });
    return rig.root;
  };
  P.araClothTexture = araClothTexture;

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
      box(g, 0.062, 0.062, d.len * 0.28, 'accent', 0, -0.004, -d.len * 0.5); // handguard in operator accent
      cyl(g, d.barrel, d.len, 0x262a45, 0, 0.01, -d.len * 0.55);
      if (d.stock > 0) box(g, 0.055, 0.07, d.stock, 0x262a45, 0, -0.01, d.stock * 0.5 + 0.08);
      box(g, 0.05, 0.12, 0.06, 0x19d3c5, 0, -0.085, -d.len * 0.12);           // cyan magazine
      if (d.scope) cyl(g, 0.03, 0.22, 0x2ec4b6, 0, 0.07, -0.1, 10);
      addMuzzle(g, 0.01, -(d.len + 0.08));
      var flash = buildFlash(WEAPONS[i].flashColor);
      g.userData.muzzle.add(flash);
      // keep muzzle + flash out of the static merge (flash toggles on fire)
      g.userData.muzzle.userData.keepMerge = true;
      flash.userData.keepMerge = true;
      worldMuzzles.push(g.userData.muzzle);
      worldFlashes.push(flash);
      g.position.set(0, 0.02, -0.06);
      g.visible = (i === 0);
      g.traverse(function (o) { o.frustumCulled = false; });
      // keep the magazine (animated on reload) out of the static merge
      var mag = g.children.length ? null : null;
      // find mag mesh: it is the cyan box; mark by searching for userData.mag? set below
      if (g.userData.mag) g.userData.mag.userData.keepMerge = true;
      try { mergeSimpleGroup(g, 0.018); } catch (e) { if (window.console) console.warn('world gun merge skipped', e); }
      bodyParts.handAnchor.add(g);
      worldGuns.push(g);
    }
  }

  function thirdPersonCamera(dt, adsK) {
    var headX = P.pos.x, headY = P.pos.y + eyeNow, headZ = P.pos.z;
    var tp = clamp(P.pitch, -1.3, 1.3), cp = Math.cos(tp), sp = Math.sin(tp);
    var sy = Math.sin(P.yaw), cyw = Math.cos(P.yaw);
    var fx = -sy * cp, fy = sp, fz = -cyw * cp;
    var rx = cyw, rz = -sy;
    // Over-the-right-shoulder framing (reference): hero sits left of centre,
    // and aiming only pulls in a little so the body never fills the screen.
    var back = 2.55 - 0.4 * adsK;
    var right = 0.9 * (1 - 0.25 * adsK);
    var up = 0.40 + 0.05 * adsK;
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
    var faceAim = aiming || firing || cooldown > 0.05 || emoteOn;
    var targetYaw = faceAim ? P.yaw : moveYawSm;
    var aimTurn = (araBody || emoteOn) ? 0 : (faceAim ? (aiming ? 0.32 : 0.22) : 0);

    bodyRoot.rotation.y = angleLerp(bodyRoot.rotation.y, targetYaw - aimTurn, Math.min(1, dt * 10));
    bodyRoot.position.set(P.pos.x, P.pos.y, P.pos.z);

    if (throwAnimT > 0) throwAnimT = Math.max(0, throwAnimT - dt);
    if (hitFlinchT > 0) hitFlinchT = Math.max(0, hitFlinchT - dt);

    // ---- shared gait state for the procedural rig and the Ara body overlay
    var maxSpd = SPEED * charSpeed * boostMult * (P.petSpeed || 1);
    var runTarget = onGround ? clamp(speedH / (maxSpd * 0.8), 0, 1.15) : 0;
    runK += (runTarget - runK) * Math.min(1, dt * 9);
    var strideRate = (1.9 + speedH * 1.25) * (1 - 0.30 * stanceK.crouch);
    if (onGround && speedH > 0.2) animPhase += dt * strideRate;
    if (animPhase > 1e4) animPhase -= 1e4;
    groundK += ((onGround ? 1 : 0) - groundK) * Math.min(1, dt * 14);
    aimK += ((aiming ? 1 : 0) - aimK) * Math.min(1, dt * 10);

    if (araBody) {
      updateAraBody(dt, speedH, aiming, firing, isReloading);
      applyBodyFlinch();
      bodyRoot.updateMatrixWorld(true);
      return;
    }

    var hip = bodyParts;
    var g = groundK, a = 1 - groundK;
    var p = animPhase, sp = Math.sin(p), cs = Math.cos(p);
    var cK = stanceK.crouch, sK = stanceK.slide, lK = landK, ew = Math.min(1, emoteK);
    var aimAmt = aimK;

    // ---- locomotion: thigh swing with a small forward bias, knee folds during
    // the swing (not at contact), foot rolls heel -> flat -> toe-off.
    var stride = runK * (1 - aimAmt * 0.35) * (1 - sK) * (1 - 0.55 * cK);
    var A = 0.66 * stride;
    var thighL_g = 0.10 * stride + sp * A;
    var thighR_g = 0.10 * stride - sp * A;
    var swingL = Math.pow(Math.max(0, Math.sin(p + 1.22)), 2);
    var swingR = Math.pow(Math.max(0, Math.sin(p + Math.PI + 1.22)), 2);
    var kneeL_g = 0.08 + 0.16 * stride + 1.45 * stride * swingL;   // flex magnitude
    var kneeR_g = 0.08 + 0.16 * stride + 1.45 * stride * swingR;
    var pitchFL = stride * (0.26 * sp - 0.30 * Math.max(0, -sp));  // world foot pitch
    var pitchFR = stride * (-0.26 * sp - 0.30 * Math.max(0, sp));
    var footL_g = pitchFL - (thighL_g - kneeL_g);
    var footR_g = pitchFR - (thighR_g - kneeR_g);

    // ---- jump / fall: no anticipation lag. Take-off stretches the legs and
    // points the toes; a moving jump drives one knee up and trails the other leg;
    // the legs tuck at the apex, then reach down with the toes up for landing.
    var jt = onGround ? 0 : Math.min(1, airT / 0.74);
    var tuck = Math.sin(jt * Math.PI);
    var riseW = clamp(P.vel.y / JUMP_V, 0, 1);
    var fallW = clamp(-P.vel.y / JUMP_V, 0, 1);
    var runJump = clamp(speedH / (maxSpd * 0.55), 0, 1);
    var airThighL = 0.05 + 0.50 * tuck + 0.22 * fallW + runJump * (0.28 * riseW + 0.30 * tuck);
    var airThighR = 0.05 + 0.42 * tuck + 0.20 * fallW + runJump * (-0.42 * riseW + 0.12 * fallW);
    var airKneeL = 0.08 + 0.90 * tuck + 0.28 * fallW + runJump * (0.25 * riseW + 0.20 * tuck);
    var airKneeR = 0.08 + 0.70 * tuck + 0.28 * fallW + runJump * (0.60 * riseW + 0.15 * tuck);
    var airPitch = -0.45 * riseW - 0.05 * tuck + 0.28 * fallW;
    var airFootL = airPitch - (airThighL - airKneeL);
    var airFootR = airPitch - 0.10 * runJump * riseW - (airThighR - airKneeR);

    // ---- blend ground gait and air pose
    var thighL = thighL_g * g + airThighL * a;
    var thighR = thighR_g * g + airThighR * a;
    var kneeL = kneeL_g * g + airKneeL * a;
    var kneeR = kneeR_g * g + airKneeR * a;
    var footL = footL_g * g + airFootL * a;
    var footR = footR_g * g + airFootR * a;

    // ---- crouch: hips sink, knees fold deep, torso leans forward, feet stay flat.
    // Crouch walk takes short low steps. Landing absorbs with the same leg fold,
    // scaled by the fall speed. Slide: lead leg reaches (heel down), trail leg
    // folds under it, hips recline and the torso stays up to keep the target in view.
    var cMove = cK * clamp(runK * 1.5, 0, 1) * (1 - sK);
    var cSwingL = Math.max(0, Math.sin(p + 1.0));
    var cSwingR = Math.max(0, Math.sin(p + Math.PI + 1.0));
    thighL += 1.24 * cK + 0.64 * lK + 1.16 * sK + 0.22 * cMove * sp;
    thighR += 1.24 * cK + 0.64 * lK + 0.82 * sK - 0.22 * cMove * sp;
    kneeL += 2.36 * cK + 1.42 * lK + 0.18 * sK + 0.24 * cMove * cSwingL;
    kneeR += 2.36 * cK + 1.42 * lK + 2.63 * sK + 0.24 * cMove * cSwingR;
    footL += 1.10 * cK + 0.78 * lK - 0.89 * sK + 0.22 * cMove * (cSwingL - sp);
    footR += 1.10 * cK + 0.78 * lK + 1.60 * sK + 0.22 * cMove * (cSwingR + sp);

    hip.legL.rotation.x = thighL;
    hip.legR.rotation.x = thighR;
    hip.shinL.rotation.x = -kneeL;
    hip.shinR.rotation.x = -kneeR;
    hip.footL.rotation.x = footL;
    hip.footR.rotation.x = footR;
    hip.legL.rotation.z = -0.035 - 0.10 * cK - 0.08 * lK + 0.03 * sK;
    hip.legR.rotation.z = 0.035 + 0.10 * cK + 0.08 * lK - 0.22 * sK;

    // ---- pelvis: bounce (low at mid-stance, high in flight), weight shift,
    // hip twist, crouch lean, landing fold and slide recline.
    var breathe = Math.sin(T * 1.7) * 0.004;
    var cs2 = Math.cos(p * 2);
    hip.hips.position.set(
      0.032 * stride * cs * g + 0.02 * cMove * cs,
      0.94 - 0.036 * stride * cs2 * g + breathe,
      0.06 * cK - 0.02 * sK
    );
    hip.hips.rotation.x = 0.04 * stride * g - 0.10 * cK - 0.08 * lK + 0.26 * sK;
    hip.hips.rotation.y = -0.11 * stride * sp * g * (1 - 0.4 * sK);
    hip.hips.rotation.z = 0.045 * stride * sp * g + Math.sin(T * 0.8) * 0.012 * (1 - clamp(runK, 0, 1)) + 0.03 * sK;

    // ---- torso: forward lean in run, crouch and landing; slide keeps it up;
    // lean into a strafe; counter-twist against the hips.
    var latV = P.vel.x * Math.cos(P.yaw) - P.vel.z * Math.sin(P.yaw);
    var strafeK = clamp(latV / maxSpd, -1.2, 1.2) * (0.35 + 0.65 * clamp(runK, 0, 1)) * g;
    var lean = 0.09 * stride * g + 0.28 * cK + 0.24 * lK + 0.16 * sK
             - clamp(P.pitch, -0.5, 0.5) * 0.12 + 0.04;
    hip.torso.rotation.x = -lean;
    hip.torso.rotation.y = 0.17 * stride * sp * g * (1 - aimAmt * 0.5) - 0.05 * sK;
    hip.torso.rotation.z = -0.035 * stride * sp * g - 0.07 * strafeK;
    hip.torso.position.y = 0.05 + Math.sin(T * 1.7) * 0.004;

    // ---- neck and head: counter the torso so the head stays level and the eyes
    // stay on the aim pitch (also in deep crouch, slide and landing).
    var torsoWorldX = hip.hips.rotation.x + hip.torso.rotation.x;
    if (hip.neck) {
      hip.neck.rotation.x = -torsoWorldX * 0.30;
      hip.neck.rotation.y = -hip.torso.rotation.y * 0.35;
      hip.neck.rotation.z = -hip.torso.rotation.z * 0.30;
    }
    if (hip.head) {
      hip.head.rotation.x = clamp(P.pitch * 0.55, -0.5, 0.6) - torsoWorldX * 0.55;
      hip.head.rotation.y = -hip.torso.rotation.y * 0.45;
      hip.head.rotation.z = -hip.torso.rotation.z * 0.45;
    }

    // ---- emote: body offsets (the arms are blended below)
    if (ew > 0.003 && emoteId) {
      emotePose(emoteId, emoteT);
      hip.hips.position.y += EP.hipY * ew; hip.hips.rotation.z += EP.hipRz * ew;
      hip.torso.rotation.x += EP.torX * ew; hip.torso.rotation.y += EP.torY * ew; hip.torso.rotation.z += EP.torZ * ew;
      if (hip.head) { hip.head.rotation.x += EP.headX * ew; hip.head.rotation.z += EP.headZ * ew; }
      hip.legL.rotation.x += EP.legL * ew; hip.legR.rotation.x += EP.legR * ew;
      hip.shinL.rotation.x += EP.shinL * ew; hip.shinR.rotation.x += EP.shinR * ew;
    }

    // ---- arms: two-handed rifle hold with a small gait sway. Positive X
    // raises the arm forward (-Z is the model's front); Z pulls the hands in.
    // Crouch tucks the rifle close; slide keeps the rifle up in the right hand
    // while the left arm swings out for balance.
    var armSwing = Math.sin(p + Math.PI) * 0.05 * stride * (1 - aimAmt);
    var tShoulderR = (0.55 + 0.15 * aimAmt) + armSwing + 0.08 * cK + 0.22 * sK - 0.07 * lK;
    var tShoulderL = (0.60 + 0.15 * aimAmt) - armSwing + 0.08 * cK + 0.06 * sK - 0.07 * lK;
    var tShoulderRZ = -(0.25 + 0.06 * aimAmt) - 0.14 * sK;
    var tShoulderLZ = (0.75 + 0.06 * aimAmt) - 0.05 * cK - 1.45 * sK;
    if (throwAnimT > 0) {
      var q = 1 - throwAnimT / 0.45;
      tShoulderR = -0.6 + Math.sin(q * Math.PI) * 2.8;
    }
    if (ew > 0.003 && emoteId) {
      tShoulderR += (EP.aR - tShoulderR) * ew; tShoulderL += (EP.aL - tShoulderL) * ew;
      tShoulderRZ += (EP.aRz - tShoulderRZ) * ew; tShoulderLZ += (EP.aLz - tShoulderLZ) * ew;
    }
    var armK = Math.min(1, dt * 10);
    hip.armR.rotation.x += (tShoulderR - hip.armR.rotation.x) * armK;
    hip.armL.rotation.x += (tShoulderL - hip.armL.rotation.x) * armK;
    hip.armR.rotation.z += (tShoulderRZ - hip.armR.rotation.z) * armK;
    hip.armL.rotation.z += (tShoulderLZ - hip.armL.rotation.z) * armK;
    hip.elbowR.rotation.x = (0.95 + 0.15 * aimAmt + 0.12 * cK + 0.30 * sK + 0.18 * lK) + (isReloading ? 0.5 : 0);
    hip.elbowL.rotation.x = (1.05 + 0.15 * aimAmt + 0.12 * cK - 0.65 * sK + 0.18 * lK) + (isReloading ? Math.sin(reloadAnim * Math.PI) * 0.6 : 0);
    if (ew > 0.003 && emoteId) {
      hip.elbowR.rotation.x += (EP.eR - hip.elbowR.rotation.x) * ew;
      hip.elbowL.rotation.x += (EP.eL - hip.elbowL.rotation.x) * ew;
    }
    // Keep the rifle level: cancel the body and arm pitch on the gun group,
    // then let it follow the camera pitch a little so it points at the aim.
    var gunPitch = -(hip.hips.rotation.x + hip.torso.rotation.x + hip.armR.rotation.x + hip.elbowR.rotation.x) + clamp(P.pitch, -0.6, 0.6) * 0.55;
    for (var wg = 0; wg < worldGuns.length; wg++) {
      worldGuns[wg].rotation.x = gunPitch;
    }

    applyBodyFlinch();

    // ---- keep the boots on the floor: sample the boot soles and lower the
    // body so the lowest sole touches the deck. The slide uses its own low hip
    // height instead so the lead heel and trail knee sit near the ground.
    if (groundK > 0.001 && emoteK < 0.99) {
      bodyRoot.updateMatrixWorld(true);
      var minSole = 1e9;
      for (var fi = 0; fi < 2; fi++) {
        var foot = fi ? hip.footR : hip.footL;
        for (var pi = 0; pi < 3; pi++) {
          _soleV.set(0, -0.049, _SOLE_Z[pi]).applyMatrix4(foot.matrixWorld);
          if (_soleV.y < minSole) minSole = _soleV.y;
        }
      }
      var gW = groundK * (1 - ew);
      var groundCorr = (P.pos.y - minSole) * gW;
      hip.hips.position.y += groundCorr * (1 - sK) - 0.64 * sK * gW;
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
      VA.bus.on('killed', function (x, y, z, pts) {
        for (var i = 0; i < WEAPONS.length; i++) {
          ammo[i].reserve = Math.min(WEAPONS[i].reserveMax, ammo[i].reserve + WEAPONS[i].killAmmo);
        }
        if (VA.state && VA.state.playing) {
          emitAmmo();
          if (killHeal > 0 && !isUnplugged() && !P.dead && P.health < maxHP) {
            P.health = Math.min(maxHP, P.health + killHeal);
            emit('health', P.health, maxHP);
          }
          // Boss kill: the Ara body does a quick victory cheer in third person.
          if (pts >= 2000 && curEffectiveView === 'third' && araBody && araBody.actions.cheer && !P.dead) {
            playAraOnce('cheer', 0.2, 1, 1.3);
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
        if (petRoot) petRoot.visible = false;
        if (petBeam) petBeam.visible = false;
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
    buildPet();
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
    applyPetColor(ch);
    ensureAraBody(ch);

    var s = VA.SPAWN || { x: 0, y: 0, z: 8 };
    P.pos.set(s.x, s.y, s.z);
    P.vel.set(0, 0, 0);
    P.yaw = 0; P.pitch = 0;
    P.dead = false; P.health = maxHP;
    P.shield = clamp(+ch.startShield || 0, 0, MAX_SHIELD);
    regenFx.length = 0; regenActive = false; regenSecInt = -1; boostMult = 1; boostT = 0;
    applySettings();
    P.onGround = onGround = true;
    resetStance();
    for (var a = 0; a < NW; a++) { ammo[a].mag = WEAPONS[a].magSize; ammo[a].reserve = WEAPONS[a].reserveStart; }
    cur = 0; P.weaponIndex = 0;
    cooldown = 0; bloom = 0; reloading = false; reloadTimer = 0; autoReload = false;
    jumpBuf = 0; landDip = 0; bobPhase = 0; bobAmp = 0; roll = 0;
    animPhase = 0; runK = 0; groundK = 1; aimK = 0;
    airT = 0; landAmp = 0; landT = 0; landK = 0;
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
    if (petRoot) {
      petStacks = 0; petSpin = 0; petPets = 0;
      petCd = 1.5;
      petPos.set(s.x + 1.5, s.y + 1.2, s.z - 1.1);
      petRoot.position.copy(petPos);
      petRoot.rotation.set(0, P.yaw, 0);
    }
    if (petBeam) { petBeam.visible = false; petBeamLife = 0; }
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
    P.cancelEmote();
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
      if (p.y < c.maxY - EPS && p.y + curH > c.minY + EPS &&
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
      if (p.y < c.maxY - EPS && p.y + curH > c.minY + EPS &&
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
          p.y < c.maxY && p.y + curH > c.minY) {
        if (d <= 0 && prev >= c.maxY - 0.02) {
          p.y = c.maxY;
          if (P.vel.y < 0) { landImpact = Math.min(landImpact, P.vel.y); P.vel.y = 0; }
          onGround = true;
        } else if (d > 0 && prev + curH <= c.minY + 0.02) {
          p.y = c.minY - curH;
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

  // ---------------------------------------------------------------- stance: crouch + slide
  // Is there room for the capsule at height h on the spot where the player stands?
  function fits(h) {
    var p = P.pos, cs = collidersList();
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (p.y < c.maxY - EPS && p.y + h > c.minY + EPS &&
          p.x + RADIUS > c.minX && p.x - RADIUS < c.maxX &&
          p.z + RADIUS > c.minZ && p.z - RADIUS < c.maxZ) return false;
    }
    return true;
  }
  function baseSpeed() { return SPEED * charSpeed * boostMult * (P.petSpeed || 1); }
  function startSlide(spd) {
    var dx = P.vel.x, dz = P.vel.z, l = Math.sqrt(dx * dx + dz * dz) || 1, base = baseSpeed();
    slideDX = dx / l; slideDZ = dz / l;
    slideV0 = Math.min(base * 1.75, Math.max(spd, base) * SLIDE_BOOST);
    slideCur = slideV0; slideT = 0; sliding = true; slideHits.length = 0;
    emit('slide', true);
  }
  function endSlide() {
    if (!sliding) return;
    sliding = false; slideCd = SLIDE_CD; emit('slide', false);
  }

  // Runs before physics: crouch / slide state machine, collider height, speed multiplier.
  function stanceBefore(dt, hold, edge, tap, wishX, wishZ, wishLen) {
    var base = baseSpeed();
    var spd = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z);
    if (slideCd > 0) slideCd -= dt;
    var canSlide = onGround && !sliding && slideCd <= 0 && spd > base * 0.72;
    if (edge || tap) {
      if (canSlide) startSlide(spd);
      else if (tap) crouchLatched = !crouchLatched;     // touch button: tap to crouch, tap again to stand
    }
    var wantDuck = hold || crouchLatched;
    if (sliding) {
      slideT += dt;
      var u = slideT / SLIDE_TIME, vEnd = base * CROUCH_SPEED * 1.05;
      slideCur = vEnd + Math.max(0, slideV0 - vEnd) * Math.pow(Math.max(0, 1 - u), 1.6);   // eases down to crouch-walk speed
      if (u >= 1 || !onGround || jumpBuf > 0) endSlide();                                   // a jump keeps the momentum
      else {
        if (wishLen > 0.1) {                              // steer a little while sliding
          var cur = Math.atan2(slideDX, slideDZ), want = Math.atan2(wishX, wishZ);
          cur = angleLerp(cur, want, Math.min(1, dt * 2.2));
          slideDX = Math.sin(cur); slideDZ = Math.cos(cur);
        }
        P.vel.x = slideDX * slideCur; P.vel.z = slideDZ * slideCur;
      }
    }
    // collider height: crouch / slide lower it at once, standing up needs headroom
    var tgt = sliding ? H_S : (wantDuck ? H_C : HEIGHT);
    if (tgt > curH) {
      if (!fits(tgt)) tgt = (tgt > H_C && curH < H_C && fits(H_C)) ? H_C : curH;     // low ceiling: stay ducked
    }
    curH = tgt;
    var ducked = curH < HEIGHT - 0.01;
    var eyeT = curH >= HEIGHT - 0.01 ? EYE : (curH >= H_C - 0.01 ? EYE_C : EYE_S);
    eyeNow += (eyeT - eyeNow) * Math.min(1, dt * (eyeT < eyeNow ? 16 : 10));
    stanceMul = (!sliding && ducked) ? CROUCH_SPEED : 1;
    P.height = curH; P.crouched = ducked && !sliding; P.sliding = sliding;
    stanceK.crouch += ((P.crouched ? 1 : 0) - stanceK.crouch) * Math.min(1, dt * 12);
    stanceK.slide += ((sliding ? 1 : 0) - stanceK.slide) * Math.min(1, dt * 16);
    var st = sliding ? 'slide' : (P.crouched ? 'crouch' : 'stand');
    if (st !== lastStance) { lastStance = st; emit('stance', st); }
  }

  // Runs after physics: wall stops the slide, landing while ducked starts one, the slide knocks small enemies over.
  function stanceAfter(dt, landed) {
    var spd = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z), base = baseSpeed();
    if (!sliding && landed && (crouchLatched || (VA.input && VA.input.crouch)) && slideCd <= 0 && spd > base * 0.72) startSlide(spd);
    if (!sliding) return;
    if (slideT > 0.12 && spd < slideCur * 0.4) { endSlide(); return; }          // ran into a wall
    var en = VA.enemies || [];
    for (var i = 0; i < en.length && slideHits.length < 3; i++) {
      var e = en[i];
      if (!e || e.dead || e.kind === 'mimic' || slideHits.indexOf(e) >= 0) continue;
      var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.sqrt(dx * dx + dz * dz);
      var rr = RADIUS + (e.radius || (e.def && e.def.radius) || 0.5) + 0.35;
      if (d > rr || Math.abs(e.pos.y - P.pos.y) > 1.6 || (dx * slideDX + dz * slideDZ) < -0.2 * d) continue;
      slideHits.push(e);
      try { e.takeDamage(SLIDE_DMG, new THREE.Vector3(e.pos.x, P.pos.y + 0.5, e.pos.z)); } catch (err) { /* ignore */ }
      if (VA.Enemies && VA.Enemies.stun) VA.Enemies.stun(e, 0.9);
      if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(e.pos.x, P.pos.y + 0.3, e.pos.z, 0xe8e0c8, 6);
      emit('slidehit', e.kind || '');
    }
  }
  P.animState = function () {
    return {
      airT: airT, landK: landK, landAmp: landAmp, landT: landT, runK: runK, groundK: groundK, aimK: aimK,
      animPhase: animPhase, stanceCrouch: stanceK.crouch, stanceSlide: stanceK.slide, eyeNow: eyeNow,
      landDip: landDip, slideRoll: slideRoll, ara: !!araBody, araClip: araBody ? araBody.current : '',
      araWrapY: araBody && araBody.wrap ? araBody.wrap.position.y : 0, araScaleY: araBody && araBody.wrap ? araBody.wrap.scale.y : 0
    };
  };
  // ---- emote helpers
  P.EMOTE_IDS = EMOTE_IDS;
  P.emote = function (id) {
    if (!EMOTES[id] || !VA.state || !VA.state.playing || VA.state.paused || P.dead || sliding || !onGround) return false;
    emoteId = id; emoteOn = true; emoteT = 0;
    reloading && cancelReload();
    emit('emote', id);
    return true;
  };
  P.cancelEmote = function () {
    if (!emoteOn) return;
    emoteOn = false; emit('emote', '');
  };
  P.emoting = function () { return emoteOn || emoteK > 0.02; };
  P.emoteState = function () { return { id: emoteId, on: emoteOn, t: emoteT, k: emoteK }; };

  // Pose targets for one emote at time t (EP is reused every frame). Rig: +X arm rotation swings forward,
  // +Z lifts the right arm out sideways (the left arm mirrors it with -Z); torso -X leans forward.
  function emotePose(id, t) {
    var o = EP, k;
    for (k in o) o[k] = 0;
    var u = EMOTES[id] && EMOTES[id].dur ? Math.min(1, t / EMOTES[id].dur) : 0, b, c, beat, sw, hop;
    o.aR = 0.05; o.aL = 0.05; o.aRz = -0.1; o.aLz = 0.1; o.eR = 0.2; o.eL = 0.2;
    if (id === 'wave') {
      var wv = Math.sin(t * 9);
      o.aR = 0.2; o.aRz = 2.5 + wv * 0.3; o.eR = 0.35 + 0.3 * Math.sin(t * 9 + 1.2);
      o.torZ = Math.sin(t * 3) * 0.04; o.headZ = Math.sin(t * 3) * 0.08; o.headX = -0.05;
    } else if (id === 'bow') {
      b = Math.min(1, Math.sin(Math.PI * u) * 1.4);
      o.torX = -1.15 * b; o.headX = 0.3 * b; o.hipY = -0.03 * b; o.shinL = -0.1 * b; o.shinR = -0.1 * b;
      o.aR = 0.3 + 0.2 * b; o.aL = 0.3 + 0.2 * b; o.aRz = -0.1; o.aLz = 0.2; o.eR = 0.3; o.eL = 0.3;
    } else if (id === 'clap') {
      c = 0.5 + 0.5 * Math.sin(t * 6.283 * 3.2);
      o.aR = 1.2; o.aL = 1.2; o.aRz = 0.2 - 0.5 * c; o.aLz = -0.2 + 0.5 * c; o.eR = 1.45; o.eL = 1.45;
      o.hipY = -0.012 * c; o.headX = -0.08; o.torX = 0.06;
    } else if (id === 'cheer') {
      hop = Math.abs(Math.sin(t * 7.5));
      o.aR = 0.1; o.aL = 0.1; o.aRz = 2.75 + Math.sin(t * 10) * 0.12; o.aLz = -2.75 - Math.sin(t * 10) * 0.12; o.eR = 0.2; o.eL = 0.2;
      o.hipY = 0.1 * hop - 0.05 * (1 - hop); o.headX = -0.35; o.torX = 0.12;
      o.legL = 0.25 * (1 - hop); o.legR = 0.25 * (1 - hop); o.shinL = -0.5 * (1 - hop); o.shinR = -0.5 * (1 - hop);
    } else if (id === 'thumbs_up') {
      var nod = Math.sin(t * 5);
      o.aR = 1.35 + nod * 0.08; o.aRz = -0.05; o.eR = 1.25; o.aL = -0.2; o.aLz = -0.5; o.eL = 1.9;
      o.headX = nod * 0.12; o.torX = 0.06; o.torZ = -0.03;
    } else if (id === 'dance_groove') {
      beat = t * 6.283 * 2.2; sw = Math.sin(beat * 0.5);
      var lift = Math.max(0, sw), liftR = Math.max(0, -sw);
      o.hipY = -0.06 * Math.abs(Math.sin(beat * 0.5)) * 1.0; o.hipRz = sw * 0.14;
      o.torY = sw * 0.4; o.torZ = -sw * 0.08; o.headX = Math.sin(beat) * 0.1; o.headZ = sw * 0.12;
      o.legL = 0.5 * lift; o.shinL = -0.9 * lift; o.legR = 0.5 * liftR; o.shinR = -0.9 * liftR;
      o.aR = 0.9 + Math.sin(beat) * 0.45; o.aRz = 1.35 + sw * 0.4; o.eR = 1.0 + Math.sin(beat) * 0.4;
      o.aL = 0.9 - Math.sin(beat) * 0.45; o.aLz = -1.35 + sw * 0.4; o.eL = 1.0 - Math.sin(beat) * 0.4;
    }
  }

  // Camera in front of the character, looking back at them (blend weight emoteK). Dance and cheer orbit slowly.
  function emoteCamera(dt) {
    var cam = VA.camera;
    if (!emoteLook) emoteLook = new THREE.PerspectiveCamera();
    var orb = (emoteId === 'dance_groove' || emoteId === 'cheer') ? Math.sin(emoteT * 0.9) * 0.55 : Math.sin(emoteT * 0.5) * 0.12;
    emoteOrbit += (orb - emoteOrbit) * Math.min(1, dt * 3);
    var ang = P.yaw + emoteOrbit, fx = -Math.sin(ang), fz = -Math.cos(ang);
    var cx = P.pos.x + fx * 2.8, cy = P.pos.y + 1.45, cz = P.pos.z + fz * 2.8;
    var ox = P.pos.x, oy = P.pos.y + 1.2, oz = P.pos.z;
    var dx = cx - ox, dy = cy - oy, dz = cz - oz, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (VA.rayWorld && dist > 1e-3) {
      var hit = VA.rayWorld(ox, oy, oz, dx / dist, dy / dist, dz / dist, dist);
      if (hit < dist) { var d2 = Math.max(0.7, hit - 0.25); cx = ox + dx / dist * d2; cy = oy + dy / dist * d2; cz = oz + dz / dist * d2; }
    }
    var w = Math.min(1, emoteK * 1.15);
    cam.position.x += (cx - cam.position.x) * w; cam.position.y += (cy - cam.position.y) * w; cam.position.z += (cz - cam.position.z) * w;
    emoteLook.position.set(cx, cy, cz);
    emoteLook.lookAt(P.pos.x, P.pos.y + 1.12, P.pos.z);
    emoteLook.updateMatrixWorld(true);
    cam.quaternion.slerp(emoteLook.quaternion, w);
  }

  function resetStance() {
    curH = HEIGHT; eyeNow = EYE; crouchLatched = false; sliding = false; slideT = 0; slideCd = 0; slideCur = 0;
    slideRoll = 0; slideFov = 0; stanceMul = 1; lastStance = 'stand'; stanceK.crouch = 0; stanceK.slide = 0;
    slideHits.length = 0; P.height = HEIGHT; P.crouched = false; P.sliding = false;
    emoteId = ''; emoteOn = false; emoteT = 0; emoteK = 0; emoteOrbit = 0;
    if (VA.input) { VA.input.crouch = false; VA.input.crouchEdge = false; VA.input.crouchTap = false; }
  }

  function physics(dt, wishX, wishZ, wishLen) {
    var v = P.vel;
    var SPD = SPEED * charSpeed * boostMult * (P.petSpeed || 1) * stanceMul;
    // horizontal velocity toward target (a slide keeps its own momentum instead)
    var tx = wishX * SPD, tz = wishZ * SPD;
    var ax = tx - v.x, az = tz - v.z;
    var dl = sliding ? 0 : Math.sqrt(ax * ax + az * az);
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
    if (P.crouched) spread *= 0.75;                  // steadier aim while crouched
    var tanS = Math.tan(spread);

    // muzzle world position (matrices were updated this frame)
    var mzObj = (curEffectiveView === 'third' && worldMuzzles[cur]) ? worldMuzzles[cur] : muzzles[cur];
    mzObj.getWorldPosition(tmpV);
    var mx = tmpV.x, my = tmpV.y, mzz = tmpV.z;

    var enemies = VA.enemies || [];
    hitCount = 0;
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
        var idx = -1;
        for (var hi = 0; hi < hitCount; hi++) if (hitEnemies[hi] === bestE) { idx = hi; break; }
        if (idx < 0) {
          idx = hitCount++;
          hitEnemies[idx] = bestE; hitDmg[idx] = w.damage;
          var hpt = hitPts[idx];
          if (!hpt) hpt = hitPts[idx] = new THREE.Vector3();
          hpt.set(ex, ey, ez);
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

    for (var k = 0; k < hitCount; k++) {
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
    emit('shot', w.id);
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
      updatePet(dt);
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
    updatePet(dt);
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

    // ---- emotes: any action cancels; the weight eases the camera round to the front and back again
    if (emoteOn) {
      emoteT += dt;
      var ed = EMOTES[emoteId];
      if ((ed && ed.dur && emoteT >= ed.dur) || !onGround || sliding || (Math.abs(inp.moveX || 0) + Math.abs(inp.moveY || 0)) > 0.15 ||
          inp.fire || inp.aim || inp.crouch || inp.crouchEdge || inp.crouchTap || jumpBuf > 0 || wantReload || wantSwitch || wantGrenade || slot >= 0) P.cancelEmote();
    } else if (emoteId) emoteT += dt;                        // keep animating while the pose blends out
    emoteK += ((emoteOn ? 1 : 0) - emoteK) * Math.min(1, dt * 7);
    if (!emoteOn && emoteK < 0.004) { emoteK = 0; emoteId = ''; }

    // ---- aim down sights
    var aiming = !!inp.aim && !swapping && !reloading;
    adsT = approach(adsT, aiming ? 1 : 0, dt * (W().adsSpeed || 9));
    var adsK = adsT * adsT * (3 - 2 * adsT);
    emitScope(cur === 3 && aiming && adsT > 0.92);
    curEffectiveView = scoped ? 'first' : P.view;
    if (emoteK > 0.02) curEffectiveView = 'third';           // emotes are always watched from the front
    vm.visible = (curEffectiveView === 'first');
    if (bodyRoot) bodyRoot.visible = (curEffectiveView === 'third');
    setWorldGunVisible(curEffectiveView === 'third' && !(emoteOn || emoteK > 0.35));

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
    var crEdge = !!inp.crouchEdge, crTap = !!inp.crouchTap; inp.crouchEdge = false; inp.crouchTap = false;
    stanceBefore(dt, !!inp.crouch, crEdge, crTap, wishX, wishZ, ml);
    physics(dt, wishX, wishZ, ml);
    P.onGround = onGround;
    stanceAfter(dt, onGround && !wasGround);
    if (onGround) airT = 0; else airT += dt;
    if (onGround && !wasGround) {
      // Landing absorption scales with the fall speed. The knees fold at once
      // (landK starts at landAmp) and the pose eases back to standing in 0.26 s.
      landAmp = clamp((-landImpact - 1.5) / 11, 0, 1);
      landT = 0.26;
      if (landAmp > 0.12) landDip = Math.max(landDip, 0.03 + 0.14 * landAmp);
    }
    if (landT > 0) landT = Math.max(0, landT - dt);
    landK = landT > 0 ? landAmp * Math.pow(landT / 0.26, 1.35) : 0;
    landDip = Math.max(0, landDip - dt * 0.75 - landDip * dt * 8);

    var speed = Math.sqrt(P.vel.x * P.vel.x + P.vel.z * P.vel.z);
    var targetAmp = (onGround && !sliding) ? Math.min(1, speed / (SPEED * charSpeed * boostMult * (P.petSpeed || 1))) : 0;
    slideRoll += ((sliding ? 0.05 : 0) - slideRoll) * Math.min(1, dt * 9);
    slideFov += ((sliding ? 7 : 0) - slideFov) * Math.min(1, dt * 8);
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
      P.pos.y + eyeNow + bobY + breathe - landDip,
      P.pos.z - Math.sin(P.yaw) * bobX
    );
    var rollNow = (curEffectiveView === 'third') ? 0 : roll + slideRoll;
    cam.rotation.set(
      clamp(P.pitch + recoilP, -1.5, 1.5) + shy,
      P.yaw + recoilY + shx,
      rollNow + (shake > 0 ? (Math.random() - 0.5) * 0.03 * shake : 0)
    );
    if (curEffectiveView === 'third') thirdPersonCamera(dt, adsK);
    if (emoteK > 0.003) emoteCamera(dt);
    if (VA.Juice && VA.Juice.applyCamera) VA.Juice.applyCamera(VA.camera, dt);
    updateBody(dt, aiming, !!inp.fire, reloading);

    // ---- fov (Player owns camera fov while playing)
    var baseFov = (VA.settings && +VA.settings.fov) || 78;
    var zoomNow = 1 + ((W().zoom || 1.25) - 1) * adsK;
    zoomRatio = 1 / zoomNow;
    var tf = baseFov / zoomNow + slideFov * (1 - adsK);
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
          if (VA.Juice && VA.Juice.sfx && VA.Juice.sfx.empty) VA.Juice.sfx.empty();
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
    var cK = stanceK.crouch, sK = stanceK.slide;
    var gy = by + Math.abs(Math.sin(bobPhase)) * 0.014 * bobAmp * bobScale - 0.007 * bobAmp * bobScale + swayY * swayMul
             - low * 0.38 - reloadAnim * 0.06 - landDip * 0.75 + breathe * 1.5 - slideRoll * 1.4
             - 0.024 * cK - 0.055 * sK + 0.018 * landK;
    var gz = bz + kickZ + wallPush * (1 - adsK * 0.6) + 0.03 * sK;
    var grx = kickRot - low * 0.75 - reloadAnim * 0.3 + swayRX * swayMul - wallPush * 0.5 - 0.03 * cK + 0.05 * sK;
    var gry = swayRY * swayMul + reloadAnim * 0.12 + wallPush * 0.5;
    var grz = -reloadAnim * 0.28 + low * 0.2 - swayX * 1.5 * swayMul - slideRoll * 2.6 - 0.05 * cK - 0.10 * sK;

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
  function isUnplugged() {
    try { return !!(VA.profile && VA.profile.mode === 'unplugged'); } catch (e) { return false; }
  }
  P.healthFull = function () { return P.health >= maxHP - 0.001; };
  P.heal = function (amount) {
    if (P.dead || !(amount > 0) || isUnplugged()) return;
    var h = Math.min(maxHP, P.health + amount * healMul);
    if (h !== P.health) { P.health = h; emit('health', P.health, maxHP); }
  };
  P.healOverTime = function (total, seconds) {
    if (P.dead || !(total > 0) || !(seconds > 0) || isUnplugged()) return;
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
    if (petRoot) petRoot.visible = false;
    if (petBeam) petBeam.visible = false;
    setWorldGunVisible(false);
    emitScope(false);
    clearGrenades();
    restoreFov();
  };

  // simple accessors
  P.getAmmo = function () { return { mag: ammo[cur].mag, reserve: ammo[cur].reserve }; };
  P.isReloading = function () { return reloading; };
})();
