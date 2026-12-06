/*
 * Romeo Lane — tabletop scene
 * A candle-lit table with a ribboned pot of three roses, on a fixed canvas.
 *
 * Physics
 *  - Stems: Verlet chains with distance constraints, a spring back to their
 *    rest curve (stiff at the base, soft at the tip), damping, wind + gusts,
 *    and impulses from the pointer and from scrolling.
 *  - Rose heads: each bloom is a heavy hinged body with its own angular
 *    spring-damper at the stem tip, so it nods and rolls after the stem moves.
 *  - Leaves: small trifoliate leaves hinged on the stem, driven by wind torque,
 *    gravity droop and the inertial kick of the stem node they hang from.
 *  - Petals: a strong gust can shake a petal loose; it drifts down, flutters
 *    and settles on the table.
 *  - Light: the candle flame flickers and the blooms are shaded by it.
 *
 * Reduced motion: the scene settles once and is drawn as a still.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('scene');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = motionQuery.matches;

  /* ---------- palette (Poetic Plum) ---------- */
  var NOIR = [64, 17, 13], AUBURN = [89, 31, 18], ROSE = [140, 93, 93],
      MAROON = [191, 143, 143], BLUSH = [217, 193, 191];

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function attr(name, fallback) {
    var v = parseFloat(canvas.dataset[name]);
    return isNaN(v) ? fallback : v;
  }

  /* ---------- tunables ---------- */
  var STEP = 1 / 120;
  var DAMP = 0.9955;       // Verlet velocity retention per step
  var K_BASE = 150;        // stem spring toward rest curve, at the base
  var K_TIP = 22;          // ... and at the tip (the heavy bloom makes it softer)
  var AMBIENT = 230;       // px/s² steady breeze (scaled by S)
  var GUST = 1150;         // px/s² peak gust (scaled by S)
  var GRAVITY = 620;       // px/s² on leaves (scaled by S)
  var WIND_GAIN = 1.7, INERTIA_GAIN = 0.8;

  /* three roses, one per stem: wine, blush-pink, ivory */
  var ROSES = [
    { dark: [74, 6, 12], base: [226, 16, 36], light: [255, 96, 88] },     // vivid red
    { dark: [90, 8, 14], base: [240, 28, 46], light: [255, 124, 112] },   // bright red
    { dark: [60, 4, 10], base: [200, 10, 30], light: [255, 78, 80] }      // deep crimson
  ];

  /* ---------- state ---------- */
  var W = 0, H = 0, CH = 0, DPR = 1, S = 1, mobile = false;
  var potX, baseY, tableY, potR, potH, potTopY, potRy;
  var candle = { x: 0, y: 0, h: 0 };
  var glass = { x: 0, y: 0, on: false };
  var stems = [], leaves = [], roses = [], petals = [], dust = [], tableImg = null;
  var t = 0, acc = 0, last = 0, raf = 0, scrollY = 0, lastScrollY = 0, scrollV = 0;
  var gusts = [], nextGust = 1.5, gustNow = 0, windNow = 0;
  var ptr = { x: -9999, y: -9999, vx: 0, vy: 0, at: 0, has: false };
  var flick = 1;

  var probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);

  /* ---------- layout & bouquet construction ---------- */
  function layout() {
    W = window.innerWidth;
    H = probe.offsetHeight || window.innerHeight;
    CH = Math.max(window.innerHeight, H);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    mobile = W < 760;

    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(CH * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = CH + 'px';

    S = (mobile ? clamp(W / 700, 0.54, 0.86) : clamp(Math.min(W / 1100, H / 760), 0.72, 1.3)) * attr('scale', 1);
    potX = W * (mobile ? attr('mx', 0.6) : attr('x', 0.72));
    tableY = H * (mobile ? attr('mtable', attr('table', 0.7)) : attr('table', 0.7));
    baseY = H * (mobile ? attr('mbase', attr('base', 0.82)) : attr('base', 0.82));

    potR = 66 * S; potH = 108 * S; potRy = potR * 0.22;
    potTopY = baseY - potH;

    candle.h = 88 * S;
    candle.x = mobile ? Math.max(46, W * 0.14) : Math.max(36 * S + 14, potX - 235 * S);
    candle.y = baseY + 16 * S;
    glass.on = W >= 980;
    glass.x = potX + 215 * S;
    glass.y = baseY + 8 * S;

    buildBouquet();
    buildTable();
    buildDust();
    buildPetals();
  }

  function buildBouquet() {
    var r = rng(11);
    stems = []; leaves = []; roses = [];
    var defs = [
      { a: -22, l: 215, b: -2.6, z: 0, ox: -0.3, R: 58, pal: 0 },
      { a: 24,  l: 238, b: 2.8,  z: 0, ox: 0.3,  R: 60, pal: 2 },
      { a: 1,   l: 300, b: 1.0,  z: 1, ox: 0,    R: 70, pal: 1 }
    ];
    var N = 8;
    defs.forEach(function (d, si) {
      var st = {
        n: N, seg: (d.l * S) / N, z: d.z, ph: r() * 6.28,
        x: [], y: [], px: [], py: [], tx: [], ty: [],
        vx: [], vy: [], ax: [], ay: [], depth: 0.86 + d.z * 0.1, leaves: []
      };
      var bx = potX + d.ox * potR, by = potTopY + potRy * 0.1;
      var ang = d.a, cx = bx, cy = by;
      for (var i = 0; i <= N; i++) {
        st.tx[i] = cx; st.ty[i] = cy;
        st.x[i] = cx; st.y[i] = cy; st.px[i] = cx; st.py[i] = cy;
        st.vx[i] = 0; st.vy[i] = 0; st.ax[i] = 0; st.ay[i] = 0;
        var rad = ang * Math.PI / 180;
        cx += Math.sin(rad) * st.seg;
        cy -= Math.cos(rad) * st.seg;
        ang += d.b;
      }
      stems.push(st);

      // two small trifoliate leaves on alternate sides
      var side = si % 2 ? -1 : 1;
      [3, 5].forEach(function (ni) {
        var len = (56 + r() * 9) * S * (ni === 5 ? 0.9 : 1);
        var lf = {
          kind: 'tri', st: st, ni: ni, side: side, len: len, wid: len * 0.34,
          phi0: side * (0.95 + r() * 0.25), phi: 0, omega: 0, ph: r() * 6.28,
          K: 38, C: 1.25, ang: 0, x0: 0, y0: 0, mx: 0, my: 0
        };
        lf.phi = lf.phi0; leaves.push(lf); st.leaves.push(lf);
        side = -side;
      });

      // the bloom: a heavy head hinged at the tip
      var R = d.R * S;
      var head = {
        kind: 'rose', st: st, ni: N, side: 1, len: R * 2.1, R: R, pal: ROSES[d.pal],
        phi0: 0, phi: 0, omega: 0, ph: r() * 6.28, seed: r() * 6.28,
        K: 24, C: 1.7, ang: 0, x0: 0, y0: 0, mx: 0, my: 0, wid: 0
      };
      leaves.push(head); st.leaves.push(head); roses.push(head);
    });
    stems.sort(function (a, b) { return a.z - b.z; });
  }

  function buildTable() {
    var h = Math.max(1, Math.ceil(CH - tableY));
    var g = document.createElement('canvas');
    g.width = Math.round(W * DPR); g.height = Math.round(h * DPR);
    var c = g.getContext('2d');
    c.scale(DPR, DPR);
    var gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6e2d1c');
    gr.addColorStop(0.16, '#541d13');
    gr.addColorStop(0.6, '#34100d');
    gr.addColorStop(1, '#210807');
    c.fillStyle = gr; c.fillRect(0, 0, W, h);

    var r = rng(21), vy = -h * 0.95, vx = potX;
    function xAt(i, y, g0) { return vx + i * g0 * ((y - vy) / (0 - vy)); }
    var g0 = Math.max(90, W / 8);
    var planks = Math.ceil(W / g0) + 6;
    for (var i = -planks; i <= planks; i++) {
      for (var k = 0; k < 7; k++) {
        var f = i + 0.1 + r() * 0.8;
        c.beginPath();
        var wob = (r() - 0.5) * 14;
        c.moveTo(xAt(f, 0, g0), 0);
        c.quadraticCurveTo(xAt(f, h * 0.5, g0) + wob, h * 0.5, xAt(f, h, g0), h);
        c.strokeStyle = r() < 0.5 ? 'rgba(20,4,3,' + (0.1 + r() * 0.16) + ')' : 'rgba(217,193,191,' + (0.012 + r() * 0.025) + ')';
        c.lineWidth = 0.6 + r() * 1.2;
        c.stroke();
      }
      c.beginPath(); c.moveTo(xAt(i, 0, g0), 0); c.lineTo(xAt(i, h, g0), h);
      c.strokeStyle = 'rgba(14,3,3,0.62)'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(xAt(i, 0, g0) + 1.6, 0); c.lineTo(xAt(i, h, g0) + 1.6, h);
      c.strokeStyle = 'rgba(217,193,191,0.05)'; c.lineWidth = 1; c.stroke();
    }
    for (var p = -planks; p < planks; p++) {
      c.beginPath();
      c.moveTo(xAt(p, 0, g0), 0); c.lineTo(xAt(p + 1, 0, g0), 0);
      c.lineTo(xAt(p + 1, h, g0), h); c.lineTo(xAt(p, h, g0), h); c.closePath();
      c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,' + (r() * 0.12) + ')' : 'rgba(140,93,93,' + (r() * 0.05) + ')';
      c.fill();
    }
    tableImg = g;
  }

  function buildDust() {
    var r = rng(99), n = mobile ? 22 : 40;
    dust = [];
    for (var i = 0; i < n; i++) {
      dust.push({
        x: r() * W, y: r() * (baseY + 40 * S), r: 0.6 + r() * 1.5,
        vx: (r() - 0.5) * 6, vy: -2 - r() * 5, ph: r() * 6.28
      });
    }
  }

  /* petals already lying on the table; more can fall when a gust shakes a rose */
  function buildPetals() {
    var r = rng(5);
    petals = [];
    for (var i = 0; i < 5; i++) {
      var pal = ROSES[i % 3];
      petals.push({
        x: potX + (r() - 0.35) * potR * 3.4, y: baseY + (8 + r() * 30) * S,
        vx: 0, vy: 0, rot: r() * 6.28, vr: 0, size: (9 + r() * 5) * S, pal: pal,
        state: 'rest', age: 0, keep: true, ph: r() * 6.28, alpha: 1
      });
    }
  }
  function shedPetal() {
    var live = 0, i;
    for (i = 0; i < petals.length; i++) if (!petals[i].keep) live++;
    if (live >= 6 || !roses.length) return;
    var h = roses[Math.floor(Math.random() * roses.length)];
    petals.push({
      x: h.mx + (Math.random() - 0.5) * h.R, y: h.my + h.R * 0.3,
      vx: 0, vy: 0, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 3,
      size: (9 + Math.random() * 4) * S, pal: h.pal, state: 'fall', age: 0, keep: false,
      ph: Math.random() * 6.28, alpha: 1, land: baseY + (6 + Math.random() * 34) * S
    });
  }

  /* ---------- wind & forces ---------- */
  function scheduleGust() {
    gusts.push({
      t0: nextGust, dur: 1.4 + Math.random() * 1.6, amp: 0.45 + Math.random() * 0.55,
      dir: Math.random() < 0.72 ? 1 : -1
    });
    nextGust += 4 + Math.random() * 6;
  }
  function gustAt(time) {
    var v = 0, dir = 1;
    for (var i = gusts.length - 1; i >= 0; i--) {
      var g = gusts[i], u = (time - g.t0) / g.dur;
      if (u > 1) { if (i === 0) gusts.shift(); continue; }
      if (u >= 0) {
        var e = Math.sin(Math.PI * u); e *= e;
        if (e * g.amp > v) { v = e * g.amp; dir = g.dir; }
      }
    }
    return { v: v, dir: dir };
  }
  function pointerAccel(x, y, out) {
    out[0] = 0; out[1] = 0;
    if (!ptr.has || still) return;
    var R = 135 * S, dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
    if (d2 > R * R) return;
    var d = Math.sqrt(d2) || 1, f = 1 - d / R; f *= f;
    var speed = Math.min(1, Math.hypot(ptr.vx, ptr.vy) / 900);
    out[0] = clamp(ptr.vx, -1800, 1800) * f * 0.85 + (dx / d) * 260 * S * f * speed;
    out[1] = clamp(ptr.vy, -1800, 1800) * f * 0.85 + (dy / d) * 260 * S * f * speed;
  }

  var pa = [0, 0];

  function simulate(dt) {
    t += dt;
    if (t > nextGust - 0.01 && gusts.length < 3) scheduleGust();
    var gw = gustAt(t);
    gustNow = gw.v;
    var gustX = gw.v * GUST * gw.dir * S;
    var gustY = -gw.v * 150 * S;
    var scrollPush = clamp(scrollV * 0.35, -700, 700);
    var i, st;
    windNow += ((Math.sin(t * 0.85) * 0.5 + gw.v * gw.dir) - windNow) * 0.02;

    for (var si = 0; si < stems.length; si++) {
      st = stems[si];
      var N = st.n;
      for (i = 1; i <= N; i++) {
        var x = st.x[i], y = st.y[i], hf = 0.25 + 0.75 * i / N;
        var sway = Math.sin(t * 0.85 + x * 0.004 + st.ph) * 0.55 +
                   Math.sin(t * 1.65 + y * 0.005 + st.ph * 2) * 0.3 +
                   Math.sin(t * 0.31) * 0.65;
        var ax = (sway * AMBIENT * S + gustX) * hf;
        var ay = (Math.sin(t * 1.2 + x * 0.01) * 55 * S + gustY) * hf + scrollPush * hf;
        pointerAccel(x, y, pa);
        ax += pa[0] * hf; ay += pa[1] * hf;
        var k = K_BASE * (1 - i / N) + K_TIP;
        ax += (st.tx[i] - x) * k; ay += (st.ty[i] - y) * k;
        if (i === N) ay += 70 * S;           // the bloom's weight pulls the tip down
        var vx = (x - st.px[i]) * DAMP, vy = (y - st.py[i]) * DAMP;
        st.px[i] = x; st.py[i] = y;
        st.x[i] = x + vx + ax * dt * dt;
        st.y[i] = y + vy + ay * dt * dt;
      }
      for (var it = 0; it < 5; it++) {
        for (i = 1; i <= N; i++) {
          var dx = st.x[i] - st.x[i - 1], dy = st.y[i] - st.y[i - 1];
          var d = Math.sqrt(dx * dx + dy * dy) || 1e-6, diff = (d - st.seg) / d;
          if (i === 1) { st.x[i] -= dx * diff; st.y[i] -= dy * diff; }
          else {
            st.x[i] -= dx * diff * 0.5; st.y[i] -= dy * diff * 0.5;
            st.x[i - 1] += dx * diff * 0.5; st.y[i - 1] += dy * diff * 0.5;
          }
        }
      }
      for (i = 1; i <= N; i++) {
        var nvx = (st.x[i] - st.px[i]) / dt, nvy = (st.y[i] - st.py[i]) / dt;
        st.ax[i] = clamp((nvx - st.vx[i]) / dt, -3000 * S, 3000 * S);
        st.ay[i] = clamp((nvy - st.vy[i]) / dt, -3000 * S, 3000 * S);
        st.vx[i] = nvx; st.vy[i] = nvy;
      }
    }

    for (var li = 0; li < leaves.length; li++) {
      var L = leaves[li];
      st = L.st; i = L.ni;
      var j0 = Math.max(0, i - 1), j1 = Math.min(st.n, i + 1);
      var tan = Math.atan2(st.y[j1] - st.y[j0], st.x[j1] - st.x[j0]);
      var ang = tan + L.phi;
      var nx = -Math.sin(ang), ny = Math.cos(ang);
      var reach = L.kind === 'rose' ? L.R : L.len * 0.5;
      var lx = st.x[i] + Math.cos(ang) * reach, ly = st.y[i] + Math.sin(ang) * reach;
      var hfl = 0.4 + 0.6 * i / st.n;
      var sw = Math.sin(t * 0.85 + lx * 0.004 + st.ph) * 0.55 + Math.sin(t * 1.65 + ly * 0.005) * 0.3 + Math.sin(t * 0.31) * 0.65;
      var flutter = L.kind === 'rose' ? 0.25 * Math.sin(t * 2.2 + L.ph) : Math.sin(t * 3.4 + L.ph) * 0.5 + Math.sin(t * 5.7 + L.ph * 1.7) * 0.25;
      var wx = (sw * AMBIENT + flutter * 140) * S * hfl + gustX * hfl;
      var wy = Math.sin(t * 1.2 + lx * 0.01) * 55 * S + gustY * hfl + scrollPush * hfl + GRAVITY * S * (L.kind === 'rose' ? 0.8 : 1);
      pointerAccel(lx, ly, pa);
      wx += pa[0]; wy += pa[1];
      var torque = (wx * nx + wy * ny) / L.len * WIND_GAIN * (L.kind === 'rose' ? 1.25 : 1) -
                   (st.ax[i] * nx + st.ay[i] * ny) / L.len * INERTIA_GAIN * (L.kind === 'rose' ? 1.3 : 1);
      var alpha = -L.K * (L.phi - L.phi0) - L.C * L.omega + torque;
      L.omega = clamp(L.omega + alpha * dt, -14, 14);
      L.phi += L.omega * dt;
      L.phi = clamp(L.phi, L.phi0 - (L.kind === 'rose' ? 1.0 : 1.25), L.phi0 + (L.kind === 'rose' ? 1.0 : 1.25));
      L.ang = ang; L.x0 = st.x[i]; L.y0 = st.y[i]; L.mx = lx; L.my = ly;
    }

    // a strong gust can shake a petal loose
    if (gw.v > 0.82 && Math.random() < dt * 2.2) shedPetal();
    stepPetals(dt, gustX);
  }

  function stepPetals(dt, gustX) {
    for (var i = petals.length - 1; i >= 0; i--) {
      var p = petals[i];
      if (p.state === 'fall') {
        p.age += dt;
        p.vy += (230 * S - p.vy * 1.6) * dt;                 // gravity with drag: a slow float
        p.vx += ((gustX * 0.08 + Math.sin(t * 2.3 + p.ph) * 70 * S) - p.vx * 1.4) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += (p.vr + Math.sin(t * 3 + p.ph) * 1.4) * dt;
        if (p.y >= p.land) { p.state = 'rest'; p.y = p.land; p.vx = p.vy = 0; p.age = 0; }
      } else if (!p.keep) {
        p.age += dt;
        if (p.age > 12) p.alpha = Math.max(0, 1 - (p.age - 12) / 3);
        if (p.alpha <= 0) petals.splice(i, 1);
      }
    }
  }

  /* ---------- drawing ---------- */
  function flameNoise(time) {
    return Math.sin(time * 13.1) * 0.5 + Math.sin(time * 7.7 + 1) * 0.3 + Math.sin(time * 21.3 + 2) * 0.2;
  }

  function drawWallLight(fx, fy) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var R = 620 * S, g = ctx.createRadialGradient(fx, fy, 0, fx, fy, R);
    g.addColorStop(0, rgba([190, 105, 88], 0.2 * flick));
    g.addColorStop(0.35, rgba([140, 70, 60], 0.09 * flick));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - R, fy - R, R * 2, R * 2);
    ctx.restore();
  }

  function drawTable(fx) {
    ctx.drawImage(tableImg, 0, tableY, W, CH - tableY);
    var sh = ctx.createLinearGradient(0, tableY - 70 * S, 0, tableY);
    sh.addColorStop(0, 'rgba(20,4,3,0)'); sh.addColorStop(1, 'rgba(20,4,3,0.55)');
    ctx.fillStyle = sh; ctx.fillRect(0, tableY - 70 * S, W, 70 * S);
    ctx.fillStyle = 'rgba(217,193,191,0.13)'; ctx.fillRect(0, tableY, W, 1.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(fx, baseY + 22 * S); ctx.scale(1, 0.3);
    var R = 520 * S, g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, rgba([205, 120, 98], 0.34 * flick));
    g.addColorStop(0.5, rgba([150, 80, 66], 0.1 * flick));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
  }

  function ellipseShadow(x, y, rx, ry, a) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, ry / rx);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(10,2,2,' + a + ')'); g.addColorStop(1, 'rgba(10,2,2,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCandle(fx) {
    var x = candle.x, y = candle.y, w = 15 * S, h = candle.h;
    ellipseShadow(x + 46 * S, y + 4 * S, 66 * S, 14 * S, 0.5);
    var dg = ctx.createLinearGradient(x - 34 * S, 0, x + 34 * S, 0);
    dg.addColorStop(0, rgba(ROSE)); dg.addColorStop(0.5, rgba(AUBURN)); dg.addColorStop(1, rgba(NOIR));
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(x, y, 34 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(217,193,191,0.22)';
    ctx.beginPath(); ctx.ellipse(x, y - 1.5 * S, 30 * S, 6 * S, 0, Math.PI, Math.PI * 2); ctx.fill();
    var bg = ctx.createLinearGradient(x - w, 0, x + w, 0);
    bg.addColorStop(0, rgba(BLUSH)); bg.addColorStop(0.55, rgba(MAROON)); bg.addColorStop(1, rgba(ROSE, 0.9));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - w, y - h); ctx.lineTo(x - w, y - 2 * S);
    ctx.ellipse(x, y - 2 * S, w, 4.5 * S, 0, Math.PI, 0, true);
    ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(mix(BLUSH, [255, 214, 190], 0.55 * flick));
    ctx.beginPath(); ctx.ellipse(x, y - h, w, 4.5 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(NOIR); ctx.lineWidth = 1.6 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 0.6 * S, y - h - 7 * S); ctx.stroke();
    var fy = y - h - 7 * S, fh = (26 + flick * 6) * S, fw = 6.2 * S;
    var lean = Math.sin(t * 2.1) * 1.5 * S + flameNoise(t * 0.8) * 1.4 * S;
    var grd = ctx.createLinearGradient(0, fy, 0, fy - fh);
    grd.addColorStop(0, 'rgba(255,196,160,0.95)'); grd.addColorStop(0.5, 'rgba(240,150,120,0.9)');
    grd.addColorStop(1, 'rgba(191,100,90,0.0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(x - fw, fy);
    ctx.bezierCurveTo(x - fw * 1.3, fy - fh * 0.45, x - fw * 0.4 + lean, fy - fh * 0.8, x + lean * 1.4, fy - fh);
    ctx.bezierCurveTo(x + fw * 0.4 + lean, fy - fh * 0.8, x + fw * 1.3, fy - fh * 0.45, x + fw, fy);
    ctx.bezierCurveTo(x + fw * 0.5, fy + 3 * S, x - fw * 0.5, fy + 3 * S, x - fw, fy);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,238,224,0.9)';
    ctx.beginPath(); ctx.ellipse(x + lean * 0.2, fy - 3 * S, fw * 0.32, fh * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var hr = 150 * S, hg = ctx.createRadialGradient(x, fy - 10 * S, 0, x, fy - 10 * S, hr);
    hg.addColorStop(0, 'rgba(240,160,130,' + 0.34 * flick + ')'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(x - hr, fy - 10 * S - hr, hr * 2, hr * 2);
    ctx.restore();
  }

  function drawGlass() {
    var x = glass.x, y = glass.y, s = S;
    ellipseShadow(x + 26 * s, y + 3 * s, 46 * s, 9 * s, 0.45);
    ctx.fillStyle = 'rgba(217,193,191,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y, 22 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(217,193,191,0.34)';
    ctx.fillRect(x - 1.8 * s, y - 62 * s, 3.6 * s, 62 * s);
    var by = y - 62 * s;
    ctx.beginPath();
    ctx.moveTo(x - 34 * s, by - 44 * s);
    ctx.bezierCurveTo(x - 34 * s, by - 6 * s, x - 14 * s, by + 2 * s, x, by + 2 * s);
    ctx.bezierCurveTo(x + 14 * s, by + 2 * s, x + 34 * s, by - 6 * s, x + 34 * s, by - 44 * s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(217,193,191,0.1)'; ctx.fill();
    ctx.save(); ctx.clip();
    var dg = ctx.createLinearGradient(x - 34 * s, 0, x + 34 * s, 0);
    dg.addColorStop(0, rgba(MAROON, 0.9)); dg.addColorStop(0.5, rgba(ROSE, 0.95)); dg.addColorStop(1, rgba(AUBURN, 0.95));
    ctx.fillStyle = dg;
    ctx.fillRect(x - 36 * s, by - 24 * s + Math.sin(t * 1.4) * 0.6 * s, 72 * s, 40 * s);
    ctx.fillStyle = 'rgba(217,193,191,0.55)';
    ctx.fillRect(x - 36 * s, by - 24.5 * s + Math.sin(t * 1.4) * 0.6 * s, 72 * s, 1.4 * s);
    ctx.restore();
    ctx.strokeStyle = 'rgba(217,193,191,0.5)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.ellipse(x, by - 44 * s, 34 * s, 5 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,235,0.5)'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 25 * s, by - 34 * s); ctx.quadraticCurveTo(x - 24 * s, by - 12 * s, x - 14 * s, by - 3 * s); ctx.stroke();
  }

  /* the pot: glazed ivory ceramic with a wine ribbon and bow */
  function drawPot() {
    var R = potR, r = potR * 0.7, ry = potRy, top = potTopY;
    ellipseShadow(potX + 34 * S, baseY + 6 * S, R * 1.5, 18 * S, 0.62);
    var sg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    sg.addColorStop(0, rgba(MAROON)); sg.addColorStop(1, rgba(NOIR));
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(potX, baseY + 2 * S, R * 0.92, ry * 0.78, 0, 0, Math.PI * 2); ctx.fill();

    var bg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    bg.addColorStop(0, '#f0dcd8'); bg.addColorStop(0.2, '#D9C1BF');
    bg.addColorStop(0.6, '#a67a7a'); bg.addColorStop(1, '#4a1a16');
    ctx.beginPath();
    ctx.moveTo(potX - R, top); ctx.lineTo(potX - r, baseY);
    ctx.ellipse(potX, baseY, r, ry * 0.66, 0, Math.PI, 0, true);
    ctx.lineTo(potX + R, top);
    ctx.ellipse(potX, top, R, ry, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = bg; ctx.fill();
    var vg = ctx.createLinearGradient(0, top, 0, baseY);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,8,6,0.45)');
    ctx.fillStyle = vg; ctx.fill();

    ctx.save(); ctx.clip();
    function curveY(by, px) {
      var f = (by - top) / potH, rx = R + (r - R) * f, q = clamp(px / rx, -1, 1);
      return by + ry * (1 - f * 0.3) * Math.sqrt(1 - q * q);
    }
    // a small painted rose-bud garland near the base
    var gy = top + potH * 0.62, gf = (gy - top) / potH, grx = R + (r - R) * gf;
    for (var d = -4; d <= 4; d++) {
      var dx = (d / 4.6) * grx, dy = curveY(gy, dx), sc = Math.cos((d / 4.6) * 1.1);
      ctx.fillStyle = 'rgba(112,40,38,' + (0.4 + 0.3 * sc) + ')';
      ctx.beginPath(); ctx.ellipse(potX + dx, dy, 4.4 * S * sc + 0.5, 4.4 * S, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(112,40,38,0.35)';
      ctx.beginPath(); ctx.ellipse(potX + dx + 6 * S * sc, dy + 2 * S, 3 * S * sc + 0.4, 1.6 * S, 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // candle kiss on the lit side
    var kg = ctx.createLinearGradient(potX - R, 0, potX - R * 0.2, 0);
    kg.addColorStop(0, 'rgba(255,190,160,' + 0.3 * flick + ')'); kg.addColorStop(1, 'rgba(255,190,160,0)');
    ctx.fillStyle = kg; ctx.fillRect(potX - R, top, R, potH);
    ctx.restore();

    ctx.fillStyle = '#1b0605';
    ctx.beginPath(); ctx.ellipse(potX, top, R, ry, 0, 0, Math.PI * 2); ctx.fill();
    var lg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    lg.addColorStop(0, '#fff0ec'); lg.addColorStop(0.5, '#D9C1BF'); lg.addColorStop(1, '#6a3a38');
    ctx.strokeStyle = lg; ctx.lineWidth = 5 * S;
    ctx.beginPath(); ctx.ellipse(potX, top, R + 1.5 * S, ry + 0.5 * S, 0, 0, Math.PI * 2); ctx.stroke();
  }

  /* ribbon + bow are drawn after the stems so the bow sits in front of them */
  function drawRibbon() {
    var R = potR, r = potR * 0.7, top = potTopY, ry = potRy;
    var by = top + potH * 0.2, f = (by - top) / potH, rx = R + (r - R) * f;
    var wind = clamp(windNow, -1.2, 1.2);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(potX - R, top); ctx.lineTo(potX - r, top + potH);
    ctx.lineTo(potX + r, top + potH); ctx.lineTo(potX + R, top);
    ctx.ellipse(potX, top, R, ry, 0, 0, Math.PI, false);
    ctx.closePath(); ctx.clip();
    var rb = ctx.createLinearGradient(potX - rx, 0, potX + rx, 0);
    rb.addColorStop(0, '#9b3a36'); rb.addColorStop(0.35, '#6f2420'); rb.addColorStop(1, '#2d0b09');
    ctx.fillStyle = rb;
    ctx.beginPath();
    for (var k = -20; k <= 20; k++) {
      var px = (k / 20) * rx, qy = by + ry * (1 - f * 0.3) * Math.sqrt(1 - Math.pow(px / rx, 2));
      if (k === -20) ctx.moveTo(potX + px, qy - 7 * S); else ctx.lineTo(potX + px, qy - 7 * S);
    }
    for (k = 20; k >= -20; k--) {
      px = (k / 20) * rx; qy = by + ry * (1 - f * 0.3) * Math.sqrt(1 - Math.pow(px / rx, 2));
      ctx.lineTo(potX + px, qy + 7 * S);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // bow
    var bx = potX - rx * 0.12, bY = by + ry * (1 - f * 0.3) + 1 * S;
    ctx.fillStyle = '#7b2a26';
    function loop(sign) {
      ctx.save(); ctx.translate(bx, bY); ctx.rotate(sign * (0.25 + wind * 0.03));
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(sign * 10 * S, -16 * S, sign * 28 * S, -14 * S, sign * 27 * S, 0);
      ctx.bezierCurveTo(sign * 28 * S, 14 * S, sign * 10 * S, 14 * S, 0, 0);
      ctx.fill(); ctx.restore();
    }
    loop(-1); loop(1);
    ctx.fillStyle = '#a24540';
    ctx.beginPath(); ctx.ellipse(bx, bY, 5.5 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
    // tails sway in the breeze
    ctx.strokeStyle = '#6f2420'; ctx.lineWidth = 6 * S; ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) {
      var sw = Math.sin(t * 1.9 + s) * 3 * S + wind * 7 * S;
      ctx.beginPath(); ctx.moveTo(bx + s * 2 * S, bY + 4 * S);
      ctx.quadraticCurveTo(bx + s * 9 * S + sw * 0.5, bY + 24 * S, bx + s * 15 * S + sw, bY + 44 * S);
      ctx.stroke();
    });
  }

  function drawStem(st) {
    var N = st.n, i;
    for (i = 1; i <= N; i++) {
      var f = i / N, w = (7.2 - 3.4 * f) * S;
      var c = mix(mix(NOIR, ROSE, 0.5), MAROON, f * 0.35);
      c = mix(NOIR, c, st.depth);
      ctx.strokeStyle = rgba(c); ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(st.x[i - 1], st.y[i - 1]); ctx.lineTo(st.x[i], st.y[i]); ctx.stroke();
    }
    // thorns
    ctx.fillStyle = rgba(mix(AUBURN, ROSE, 0.45));
    for (i = 2; i < N; i += 2) {
      var tx = st.x[i], ty = st.y[i];
      var a = Math.atan2(st.y[i + 1] - st.y[i - 1], st.x[i + 1] - st.x[i - 1]);
      var s = (i % 4 === 0) ? 1 : -1, th = a + s * 1.15;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a + s * 1.57) * 2.4 * S, ty + Math.sin(a + s * 1.57) * 2.4 * S);
      ctx.lineTo(tx + Math.cos(th) * 8 * S, ty + Math.sin(th) * 8 * S);
      ctx.lineTo(tx + Math.cos(a - s * 1.57) * 0.6 * S + Math.cos(a) * 3 * S, ty + Math.sin(a - s * 1.57) * 0.6 * S + Math.sin(a) * 3 * S);
      ctx.closePath(); ctx.fill();
    }
  }

  function smoothPath(pts, move) {
    if (move) ctx.moveTo(pts[0][0], pts[0][1]); else ctx.lineTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }

  function leafColors(sh) {
    var c0 = sh < 0.5 ? mix(mix(NOIR, AUBURN, 0.4), ROSE, sh * 2) : mix(ROSE, MAROON, (sh - 0.5) * 2);
    var sh2 = clamp(sh + 0.14, 0, 1);
    var c1 = sh2 < 0.5 ? mix(AUBURN, ROSE, sh2 * 2) : mix(ROSE, BLUSH, (sh2 - 0.5) * 1.4);
    return [c0, c1];
  }

  /* one pointed, ovate leaflet from (x,y) along `ang` */
  function blade(x, y, ang, len, wid, bend, base) {
    var n = 8, spine = [[x, y]], left = [[x, y]], right = [[x, y]];
    var a = ang - bend * 0.5, step = len / n, px = x, py = y;
    for (var k = 1; k <= n; k++) {
      a += bend / n;
      px += Math.cos(a) * step; py += Math.sin(a) * step;
      var tt = k / n, w = wid * Math.pow(Math.sin(Math.PI * Math.pow(tt, 0.62)), 0.9);
      spine.push([px, py]);
      left.push([px - Math.sin(a) * w, py + Math.cos(a) * w]);
      right.push([px + Math.sin(a) * w, py - Math.cos(a) * w]);
    }
    var tip = spine[n];
    [[left, 0.07], [right, -0.07]].forEach(function (h) {
      var cs = leafColors(clamp(base + h[1], 0, 1));
      var g = ctx.createLinearGradient(x, y, tip[0], tip[1]);
      g.addColorStop(0, rgba(mix(NOIR, cs[0], 0.75))); g.addColorStop(1, rgba(cs[1]));
      ctx.beginPath(); smoothPath(h[0], true); smoothPath(spine.slice().reverse(), false); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
    });
    ctx.strokeStyle = 'rgba(217,193,191,' + (0.14 + 0.36 * base) + ')';
    ctx.lineWidth = 0.8 * S; ctx.lineCap = 'round';
    ctx.beginPath(); smoothPath(spine, true); ctx.stroke();
  }

  function lightOf(L, fx, fy) {
    var dx = fx - L.mx, dy = fy - L.my, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var fall = 1 / (1 + Math.pow(dist / (480 * S), 2));
    var facing = Math.abs((dx / dist) * -Math.sin(L.ang) + (dy / dist) * Math.cos(L.ang));
    return clamp(0.12 + (0.62 * fall * flick + 0.26 * facing * fall) * L.st.depth, 0, 1);
  }

  function drawTri(L, fx, fy) {
    var base = lightOf(L, fx, fy);
    var bend = 0.3 * Math.cos(L.ang) + clamp(L.omega * 0.045, -0.4, 0.4);
    var pet = L.len * 0.3;
    var px = L.x0 + Math.cos(L.ang) * pet, py = L.y0 + Math.sin(L.ang) * pet;
    ctx.strokeStyle = rgba(mix(NOIR, ROSE, 0.6)); ctx.lineWidth = 2.2 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(L.x0, L.y0); ctx.lineTo(px, py); ctx.stroke();
    var mx = L.x0 + Math.cos(L.ang) * pet * 0.55, my = L.y0 + Math.sin(L.ang) * pet * 0.55;
    blade(mx, my, L.ang - 0.95, L.len * 0.58, L.wid * 0.62, bend, base);
    blade(mx, my, L.ang + 0.95, L.len * 0.58, L.wid * 0.62, bend, base);
    blade(px, py, L.ang, L.len * 0.78, L.wid, bend, base);
  }

  /* a rose: calyx, outer petals, middle petals, and a spiral heart */
  function drawRose(L, fx, fy) {
    var R = L.R, pal = L.pal, shade = lightOf(L, fx, fy);
    var cx = L.x0 + Math.cos(L.ang) * R * 0.5, cy = L.y0 + Math.sin(L.ang) * R * 0.5;
    var light = clamp(0.62 + shade * 0.7, 0, 1.15);
    function col(k) { var u = clamp(k * light, 0, 1); return rgba(u < 0.6 ? mix(pal.dark, pal.base, u / 0.6) : mix(pal.base, pal.light, (u - 0.6) / 0.4 * 0.55)); }

    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(L.ang + Math.PI / 2);
    // calyx
    ctx.fillStyle = rgba(mix(AUBURN, ROSE, 0.3));
    for (var s = -1; s <= 1; s++) {
      ctx.save(); ctx.translate(0, R * 0.78); ctx.rotate(s * 0.7 + Math.sin(t * 2 + L.ph) * 0.05);
      ctx.beginPath(); ctx.moveTo(-R * 0.1, 0); ctx.quadraticCurveTo(0, R * 0.55, R * 0.02, R * 0.62); ctx.quadraticCurveTo(R * 0.12, R * 0.25, R * 0.1, 0); ctx.fill();
      ctx.restore();
    }
    function petal(dist, ang, rx, ry, k0, k1, wob) {
      var px = Math.cos(ang) * dist, py = Math.sin(ang) * dist;
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang + wob);
      var g = ctx.createLinearGradient(-rx, 0, rx, 0);
      g.addColorStop(0, col(k0)); g.addColorStop(1, col(k1));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.bezierCurveTo(-rx, -ry * 1.15, rx * 0.9, -ry * 1.15, rx, 0);
      ctx.bezierCurveTo(rx * 0.9, ry * 1.1, -rx * 0.9, ry * 1.1, -rx, 0);
      ctx.fill();
      ctx.strokeStyle = rgba(pal.dark, 0.55); ctx.lineWidth = 1.1 * S; ctx.stroke();
      ctx.strokeStyle = rgba(pal.light, 0.25 + 0.3 * light); ctx.lineWidth = 0.9 * S;
      ctx.beginPath(); ctx.moveTo(rx * 0.1, -ry * 0.95); ctx.bezierCurveTo(rx * 0.7, -ry * 0.9, rx * 0.95, -ry * 0.4, rx, 0); ctx.stroke();
      ctx.restore();
    }
    var open = 0.04 * Math.sin(t * 1.3 + L.ph) + clamp(L.omega * 0.02, -0.06, 0.06);
    var i;
    for (i = 0; i < 6; i++) petal(R * 0.55, L.seed + i * 1.0472, R * 0.5, R * 0.46, 0.2, 0.55, open * (i % 2 ? 1 : -1));
    for (i = 0; i < 5; i++) petal(R * 0.32, L.seed + 0.5 + i * 1.2566, R * 0.42, R * 0.38, 0.35, 0.78, open * (i % 2 ? -1 : 1));
    // heart: nested cups + spiral
    var cg = ctx.createRadialGradient(-R * 0.08, -R * 0.1, 1, 0, 0, R * 0.42);
    cg.addColorStop(0, col(0.95)); cg.addColorStop(1, col(0.35));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, R * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(pal.light, 0.35 + 0.3 * light); ctx.lineWidth = 1 * S; ctx.lineCap = 'round';
    ctx.beginPath();
    for (var th = 0; th < 9.4; th += 0.3) {
      var rr = R * 0.03 + th * R * 0.04, sx = Math.cos(th + L.seed) * rr, sy = Math.sin(th + L.seed) * rr * 0.92;
      if (th === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba(pal.dark, 0.5); ctx.lineWidth = 0.9 * S;
    ctx.beginPath(); ctx.arc(R * 0.04, R * 0.04, R * 0.2, 0.2, 2.6); ctx.stroke();
    // candle glint
    var gl = ctx.createRadialGradient(-R * 0.35, -R * 0.4, 0, -R * 0.35, -R * 0.4, R * 0.7);
    gl.addColorStop(0, 'rgba(255,225,210,' + 0.22 * shade * flick + ')'); gl.addColorStop(1, 'rgba(255,225,210,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBouquet(fx, fy) {
    for (var si = 0; si < stems.length; si++) {
      var st = stems[si];
      drawStem(st);
      for (var li = 0; li < st.leaves.length; li++) {
        var L = st.leaves[li];
        if (L.kind === 'tri') drawTri(L, fx, fy); else drawRose(L, fx, fy);
      }
    }
  }

  function drawPetals() {
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      var flat = p.state === 'rest' ? 0.45 : 0.55 + 0.45 * Math.abs(Math.sin(t * 2.4 + p.ph));
      ctx.scale(1, flat);
      var s = p.size;
      var g = ctx.createLinearGradient(-s, 0, s, 0);
      g.addColorStop(0, rgba(p.pal.dark)); g.addColorStop(1, rgba(mix(p.pal.base, p.pal.light, 0.5)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 1.0, -s * 0.7, s * 0.95, s * 0.7, 0, s * 0.95);
      ctx.bezierCurveTo(-s * 0.95, s * 0.7, -s * 1.0, -s * 0.7, 0, -s);
      ctx.fill();
      ctx.strokeStyle = rgba(p.pal.light, 0.35); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.quadraticCurveTo(s * 0.3, 0, 0, s * 0.7); ctx.stroke();
      ctx.restore();
    }
  }

  function drawDust(fx, fy) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < dust.length; i++) {
      var p = dust[i];
      var d = Math.hypot(p.x - fx, p.y - fy);
      var a = clamp(1 - d / (620 * S), 0, 1) * (0.5 + 0.5 * Math.sin(t * 0.8 + p.ph)) * 0.55;
      if (a < 0.02) continue;
      ctx.fillStyle = 'rgba(232,184,168,' + a + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function stepDust(dt) {
    for (var i = 0; i < dust.length; i++) {
      var p = dust[i];
      p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 6) * dt;
      p.y += p.vy * dt;
      if (p.y < -20) { p.y = baseY + 30 * S; p.x = Math.random() * W; }
      if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
    }
  }

  function render() {
    flick = still ? 1 : clamp(0.88 + flameNoise(t) * 0.12, 0.7, 1.05);
    var fx = candle.x, fy = candle.y - candle.h - 20 * S;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, CH);
    ctx.translate(0, -scrollY);
    drawWallLight(fx, fy);
    drawTable(fx);
    if (glass.on) drawGlass();
    drawCandle(fx);
    drawPot();
    drawPetals();            // petals that lie on the table sit behind the stems
    drawBouquet(fx, fy);
    drawRibbon();
    drawDust(fx, fy);
  }

  /* ---------- loop ---------- */
  function visible() { return !document.hidden && scrollY < CH * 1.05; }

  function frame(now) {
    raf = 0;
    if (!visible()) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    scrollV += ((scrollY - lastScrollY) / Math.max(dt, 0.001) - scrollV) * 0.25;
    lastScrollY = scrollY;
    if (performance.now() - ptr.at > 120) { ptr.vx *= 0.8; ptr.vy *= 0.8; if (performance.now() - ptr.at > 1400) ptr.has = false; }
    acc += dt;
    var n = 0;
    while (acc >= STEP && n < 6) { simulate(STEP); acc -= STEP; n++; }
    if (n === 6) acc = 0;
    stepDust(dt);
    render();
    raf = requestAnimationFrame(frame);
  }

  function ensure() {
    scrollY = window.pageYOffset || 0;
    if (still) { render(); return; }
    if (!raf && visible()) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  /* ---------- events ---------- */
  var resizeTimer = 0, lastW = 0, lastH = 0;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var h = probe.offsetHeight || window.innerHeight;
      if (window.innerWidth === lastW && Math.abs(h - lastH) < 120) return;
      lastW = window.innerWidth; lastH = h;
      layout();
      if (still) settle();
      ensure(); if (!raf) render();
    }, 120);
  }

  function onMove(e) {
    if (still || (e.pointerType === 'touch' && !e.isPrimary)) return;
    var now = performance.now(), x = e.clientX, y = e.clientY + scrollY;
    if (ptr.has && now - ptr.at < 200) {
      var dt = Math.max(0.008, (now - ptr.at) / 1000);
      ptr.vx += ((x - ptr.x) / dt - ptr.vx) * 0.45;
      ptr.vy += ((y - ptr.y) / dt - ptr.vy) * 0.45;
    }
    ptr.x = x; ptr.y = y; ptr.at = now; ptr.has = true;
  }

  function settle() {
    t = 0; gusts = [];
    for (var i = 0; i < 240; i++) simulate(STEP);
    t = 0.4; render();
  }

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('scroll', function () { scrollY = window.pageYOffset || 0; if (!raf) ensure(); }, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ensure(); });
  var onMotionChange = function () { still = motionQuery.matches; if (still) { if (raf) cancelAnimationFrame(raf); raf = 0; settle(); } else ensure(); };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);

  lastW = window.innerWidth; lastH = probe.offsetHeight || window.innerHeight;
  layout();
  scrollY = window.pageYOffset || 0;
  if (still) settle(); else { for (var w = 0; w < 120; w++) simulate(STEP); }
  canvas.classList.add('is-ready');
  ensure();
  if (!raf) render();
})();
