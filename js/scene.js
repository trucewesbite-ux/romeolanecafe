/*
 * Romeo Lane — tabletop scene
 * A candle-lit table with a potted plant, drawn on a fixed canvas.
 *
 * Physics
 *  - Stems: Verlet chains with distance constraints, a spring back to their
 *    rest curve (stiff at the base, soft at the tip), damping, wind + gusts,
 *    and impulses from the pointer and from scrolling.
 *  - Leaves: each leaf is a hinged rigid blade with its own angular
 *    spring-damper. It is driven by wind torque, gravity droop and the
 *    inertial kick of the stem node it hangs from, so a leaf flutters on its
 *    own and also flicks when the stem whips past.
 *  - Light: the candle flame flickers; leaf shading follows its distance
 *    and the leaf's orientation.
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
  var K_TIP = 24;          // ... and at the tip
  var AMBIENT = 250;       // px/s² steady breeze (scaled by S)
  var GUST = 1250;         // px/s² peak gust (scaled by S)
  var GRAVITY = 620;       // px/s² on leaves (scaled by S)
  var LEAF_K = 38;         // leaf hinge stiffness
  var LEAF_C = 1.25;       // leaf hinge damping
  var WIND_GAIN = 1.7, INERTIA_GAIN = 0.8;

  /* ---------- state ---------- */
  var W = 0, H = 0, CH = 0, DPR = 1, S = 1, mobile = false;
  var potX, baseY, tableY, potR, potH, potTopY, potRy;
  var candle = { x: 0, y: 0, h: 0, on: true };
  var glass = { x: 0, y: 0, on: false };
  var stems = [], leaves = [], dust = [], tableImg = null;
  var t = 0, acc = 0, last = 0, raf = 0, scrollY = 0, lastScrollY = 0, scrollV = 0;
  var gusts = [], nextGust = 1.5;
  var ptr = { x: -9999, y: -9999, vx: 0, vy: 0, at: 0, has: false };
  var flick = 1;

  var probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);

  /* ---------- layout & plant construction ---------- */
  function layout() {
    W = window.innerWidth;
    H = probe.offsetHeight || window.innerHeight;
    CH = Math.max(window.innerHeight, H);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    mobile = W < 760;

    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(CH * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = CH + 'px';

    S = (mobile ? clamp(W / 760, 0.5, 0.82) : clamp(Math.min(W / 1100, H / 760), 0.72, 1.3)) * attr('scale', 1);
    potX = W * (mobile ? attr('mx', 0.6) : attr('x', 0.72));
    tableY = H * (mobile ? attr('mtable', attr('table', 0.7)) : attr('table', 0.7));
    baseY = H * (mobile ? attr('mbase', attr('base', 0.82)) : attr('base', 0.82));

    potR = 74 * S; potH = 118 * S; potRy = potR * 0.22;
    potTopY = baseY - potH;

    candle.h = 88 * S;
    candle.x = mobile ? Math.max(46, W * 0.14) : Math.max(36 * S + 14, potX - 235 * S);
    candle.y = baseY + 16 * S;
    glass.on = W >= 980;
    glass.x = potX + 215 * S;
    glass.y = baseY + 8 * S;

    buildPlant();
    buildTable();
    buildDust();
  }

  function buildPlant() {
    var r = rng(7);
    stems = []; leaves = [];
    var defs = [
      { a: -62, l: 130, b: -6,  z: 0 },
      { a: 64,  l: 140, b: 6,   z: 0 },
      { a: -44, l: 200, b: -5,  z: 1 },
      { a: 46,  l: 215, b: 5,   z: 1 },
      { a: -26, l: 270, b: -3.6, z: 2 },
      { a: 27,  l: 285, b: 3.6, z: 2 },
      { a: -9,  l: 330, b: -2.2, z: 3 },
      { a: 9,   l: 345, b: 2.4, z: 3 }
    ];
    var N = 7;
    defs.forEach(function (d, si) {
      var st = {
        n: N, seg: (d.l * S) / N, z: d.z, ph: r() * 6.28,
        x: [], y: [], px: [], py: [], tx: [], ty: [],
        vx: [], vy: [], ax: [], ay: [], depth: 0.74 + d.z * 0.09, leaves: []
      };
      var bx = potX + (r() - 0.5) * potR * 0.9;
      var by = potTopY + potRy * 0.1;
      var ang = d.a;
      var cx = bx, cy = by;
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

      var side = r() < 0.5 ? -1 : 1;
      var size = 0.9 + r() * 0.28 + d.l / 1900;
      for (var ni = (d.z <= 1 ? 3 : 2); ni <= N; ni++) {
        var tip = ni === N;
        var len = (tip ? 104 : 78 + r() * 20) * S * size * (1 - (ni - 2) * 0.04);
        var lf = {
          st: st, ni: ni, side: side, len: len, wid: len * (tip ? 0.36 : 0.42),
          phi0: tip ? (r() - 0.5) * 0.3 : side * (0.85 + r() * 0.4),
          phi: 0, omega: 0, ph: r() * 6.28,
          ang: 0, x0: 0, y0: 0, mx: 0, my: 0
        };
        lf.phi = lf.phi0;
        leaves.push(lf); st.leaves.push(lf);
        side = -side;
      }
    });
    // draw order: back to front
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
      // grain: a handful of faint, slightly wavy lines per plank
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
      // seam
      c.beginPath(); c.moveTo(xAt(i, 0, g0), 0); c.lineTo(xAt(i, h, g0), h);
      c.strokeStyle = 'rgba(14,3,3,0.62)'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(xAt(i, 0, g0) + 1.6, 0); c.lineTo(xAt(i, h, g0) + 1.6, h);
      c.strokeStyle = 'rgba(217,193,191,0.05)'; c.lineWidth = 1; c.stroke();
    }
    // per-plank tonal variation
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
    var gustX = gw.v * GUST * gw.dir * S;
    var gustY = -gw.v * 150 * S;
    var scrollPush = clamp(scrollV * 0.35, -700, 700);
    var i, st;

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
      var lx = st.x[i] + Math.cos(ang) * L.len * 0.5, ly = st.y[i] + Math.sin(ang) * L.len * 0.5;
      var hfl = 0.4 + 0.6 * i / st.n;
      var sw = Math.sin(t * 0.85 + lx * 0.004 + st.ph) * 0.55 + Math.sin(t * 1.65 + ly * 0.005) * 0.3 + Math.sin(t * 0.31) * 0.65;
      var flutter = Math.sin(t * 3.4 + L.ph) * 0.5 + Math.sin(t * 5.7 + L.ph * 1.7) * 0.25;
      var wx = (sw * AMBIENT + flutter * 140) * S * hfl + gustX * hfl;
      var wy = Math.sin(t * 1.2 + lx * 0.01) * 55 * S + gustY * hfl + scrollPush * hfl + GRAVITY * S;
      pointerAccel(lx, ly, pa);
      wx += pa[0]; wy += pa[1];
      var torque = (wx * nx + wy * ny) / L.len * WIND_GAIN -
                   (st.ax[i] * nx + st.ay[i] * ny) / L.len * INERTIA_GAIN;
      var alpha = -LEAF_K * (L.phi - L.phi0) - LEAF_C * L.omega + torque;
      L.omega = clamp(L.omega + alpha * dt, -14, 14);
      L.phi += L.omega * dt;
      L.phi = clamp(L.phi, L.phi0 - 1.25, L.phi0 + 1.25);
      L.ang = ang; L.x0 = st.x[i]; L.y0 = st.y[i]; L.mx = lx; L.my = ly;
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
    // contact shadow where the table meets the wall
    var sh = ctx.createLinearGradient(0, tableY - 70 * S, 0, tableY);
    sh.addColorStop(0, 'rgba(20,4,3,0)'); sh.addColorStop(1, 'rgba(20,4,3,0.55)');
    ctx.fillStyle = sh; ctx.fillRect(0, tableY - 70 * S, W, 70 * S);
    // back edge catch-light
    ctx.fillStyle = 'rgba(217,193,191,0.13)'; ctx.fillRect(0, tableY, W, 1.2);
    // candle light pooled on the table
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
    // dish
    var dg = ctx.createLinearGradient(x - 34 * S, 0, x + 34 * S, 0);
    dg.addColorStop(0, rgba(ROSE)); dg.addColorStop(0.5, rgba(AUBURN)); dg.addColorStop(1, rgba(NOIR));
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(x, y, 34 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(217,193,191,0.22)';
    ctx.beginPath(); ctx.ellipse(x, y - 1.5 * S, 30 * S, 6 * S, 0, Math.PI, Math.PI * 2); ctx.fill();
    // body
    var bg = ctx.createLinearGradient(x - w, 0, x + w, 0);
    bg.addColorStop(0, rgba(BLUSH)); bg.addColorStop(0.55, rgba(MAROON)); bg.addColorStop(1, rgba(ROSE, 0.9));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - w, y - h); ctx.lineTo(x - w, y - 2 * S);
    ctx.ellipse(x, y - 2 * S, w, 4.5 * S, 0, Math.PI, 0, true);
    ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill();
    // lit top
    ctx.fillStyle = rgba(mix(BLUSH, [255, 214, 190], 0.55 * flick));
    ctx.beginPath(); ctx.ellipse(x, y - h, w, 4.5 * S, 0, 0, Math.PI * 2); ctx.fill();
    // wick
    ctx.strokeStyle = rgba(NOIR); ctx.lineWidth = 1.6 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 0.6 * S, y - h - 7 * S); ctx.stroke();
    // flame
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
    // halo
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var hr = 150 * S, hg = ctx.createRadialGradient(x, fy - 10 * S, 0, x, fy - 10 * S, hr);
    hg.addColorStop(0, 'rgba(240,160,130,' + 0.34 * flick + ')'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(x - hr, fy - 10 * S - hr, hr * 2, hr * 2);
    ctx.restore();
  }

  function drawGlass() {
    var x = glass.x, y = glass.y, s = S;
    ellipseShadow(x + 26 * s, y + 3 * s, 46 * s, 9 * s, 0.45);
    // base + stem
    ctx.fillStyle = 'rgba(217,193,191,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y, 22 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(217,193,191,0.34)';
    ctx.fillRect(x - 1.8 * s, y - 62 * s, 3.6 * s, 62 * s);
    // bowl
    var by = y - 62 * s;
    ctx.beginPath();
    ctx.moveTo(x - 34 * s, by - 44 * s);
    ctx.bezierCurveTo(x - 34 * s, by - 6 * s, x - 14 * s, by + 2 * s, x, by + 2 * s);
    ctx.bezierCurveTo(x + 14 * s, by + 2 * s, x + 34 * s, by - 6 * s, x + 34 * s, by - 44 * s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(217,193,191,0.1)'; ctx.fill();
    // drink
    ctx.save(); ctx.clip();
    var dg = ctx.createLinearGradient(x - 34 * s, 0, x + 34 * s, 0);
    dg.addColorStop(0, rgba(MAROON, 0.9)); dg.addColorStop(0.5, rgba(ROSE, 0.95)); dg.addColorStop(1, rgba(AUBURN, 0.95));
    ctx.fillStyle = dg;
    ctx.fillRect(x - 36 * s, by - 24 * s + Math.sin(t * 1.4) * 0.6 * s, 72 * s, 40 * s);
    ctx.fillStyle = 'rgba(217,193,191,0.55)';
    ctx.fillRect(x - 36 * s, by - 24.5 * s + Math.sin(t * 1.4) * 0.6 * s, 72 * s, 1.4 * s);
    ctx.restore();
    // rim + highlight
    ctx.strokeStyle = 'rgba(217,193,191,0.5)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.ellipse(x, by - 44 * s, 34 * s, 5 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,235,0.5)'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 25 * s, by - 34 * s); ctx.quadraticCurveTo(x - 24 * s, by - 12 * s, x - 14 * s, by - 3 * s); ctx.stroke();
  }

  function drawPot() {
    var R = potR, r = potR * 0.66, ry = potRy, top = potTopY;
    ellipseShadow(potX + 34 * S, baseY + 6 * S, R * 1.5, 18 * S, 0.62);
    // saucer
    var sg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    sg.addColorStop(0, rgba(ROSE)); sg.addColorStop(1, rgba(NOIR));
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(potX, baseY + 2 * S, R * 0.9, ry * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    // body
    var bg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    bg.addColorStop(0, '#b07a78'); bg.addColorStop(0.22, '#8C5D5D');
    bg.addColorStop(0.62, '#5a2c2a'); bg.addColorStop(1, '#2a0c0a');
    ctx.beginPath();
    ctx.moveTo(potX - R, top); ctx.lineTo(potX - r, baseY);
    ctx.ellipse(potX, baseY, r, ry * 0.66, 0, Math.PI, 0, true);
    ctx.lineTo(potX + R, top);
    ctx.ellipse(potX, top, R, ry, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = bg; ctx.fill();
    var vg = ctx.createLinearGradient(0, top, 0, baseY);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,2,2,0.38)');
    ctx.fillStyle = vg; ctx.fill();
    ctx.save(); ctx.clip();
    // ornament: two bands + a row of diamonds that follow the pot's curve
    function curveY(by, px) {
      var f = (by - top) / potH, rx = R + (r - R) * f, q = clamp(px / rx, -1, 1);
      return by + ry * (1 - f * 0.3) * Math.sqrt(1 - q * q);
    }
    function band(by, alpha, lw) {
      var f = (by - top) / potH, rx = R + (r - R) * f;
      ctx.beginPath();
      for (var k = -20; k <= 20; k++) {
        var px = (k / 20) * rx, py = curveY(by, px);
        if (k === -20) ctx.moveTo(potX + px, py); else ctx.lineTo(potX + px, py);
      }
      ctx.strokeStyle = 'rgba(217,193,191,' + alpha + ')'; ctx.lineWidth = lw; ctx.stroke();
    }
    band(top + potH * 0.2, 0.5, 1.6 * S);
    band(top + potH * 0.36, 0.5, 1.6 * S);
    var my = top + potH * 0.28, mf = (my - top) / potH, mrx = R + (r - R) * mf;
    for (var d = -5; d <= 5; d++) {
      var dx = (d / 5.4) * mrx, dy = curveY(my, dx), sc = Math.cos((d / 5.4) * 1.1);
      ctx.fillStyle = 'rgba(217,193,191,' + (0.34 + 0.2 * sc) + ')';
      ctx.beginPath();
      ctx.moveTo(potX + dx, dy - 6 * S); ctx.lineTo(potX + dx + 5 * S * sc, dy);
      ctx.lineTo(potX + dx, dy + 6 * S); ctx.lineTo(potX + dx - 5 * S * sc, dy); ctx.closePath(); ctx.fill();
    }
    // warm kiss from the candle on the lit edge
    var kg = ctx.createLinearGradient(potX - R, 0, potX - R * 0.2, 0);
    kg.addColorStop(0, 'rgba(255,190,160,' + 0.22 * flick + ')'); kg.addColorStop(1, 'rgba(255,190,160,0)');
    ctx.fillStyle = kg; ctx.fillRect(potX - R, top, R, potH);
    ctx.restore();
    // opening
    ctx.fillStyle = '#1b0605';
    ctx.beginPath(); ctx.ellipse(potX, top, R, ry, 0, 0, Math.PI * 2); ctx.fill();
    var sgr = ctx.createRadialGradient(potX - R * 0.3, top, 2, potX, top, R);
    sgr.addColorStop(0, 'rgba(110,50,40,0.55)'); sgr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sgr; ctx.beginPath(); ctx.ellipse(potX, top, R * 0.94, ry * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    // lip
    var lg = ctx.createLinearGradient(potX - R, 0, potX + R, 0);
    lg.addColorStop(0, '#c99a98'); lg.addColorStop(0.5, '#8C5D5D'); lg.addColorStop(1, '#40110D');
    ctx.strokeStyle = lg; ctx.lineWidth = 5 * S;
    ctx.beginPath(); ctx.ellipse(potX, top, R + 1.5 * S, ry + 0.5 * S, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,193,191,0.35)'; ctx.lineWidth = 1 * S;
    ctx.beginPath(); ctx.ellipse(potX, top - 1.5 * S, R + 3 * S, ry + 1.5 * S, 0, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
  }

  function drawStem(st) {
    var N = st.n;
    for (var i = 1; i <= N; i++) {
      var f = i / N, w = (7.2 - 5 * f) * S;
      var c = mix(mix(NOIR, ROSE, 0.55), MAROON, f * 0.5);
      c = mix(NOIR, c, st.depth);
      ctx.strokeStyle = rgba(c); ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(st.x[i - 1], st.y[i - 1]); ctx.lineTo(st.x[i], st.y[i]); ctx.stroke();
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

  function drawLeaf(L, fx, fy) {
    var n = 9, spine = [], left = [], right = [];
    var bend = 0.38 * Math.cos(L.ang) + clamp(L.omega * 0.045, -0.4, 0.4);
    var a = L.ang - bend * 0.5, x = L.x0, y = L.y0, step = L.len / n;
    spine.push([x, y]);
    left.push([x, y]); right.push([x, y]);
    for (var k = 1; k <= n; k++) {
      a += bend / n;
      x += Math.cos(a) * step; y += Math.sin(a) * step;
      var tt = k / n, w = L.wid * Math.pow(Math.sin(Math.PI * Math.pow(tt, 0.72)), 0.85);
      spine.push([x, y]);
      left.push([x - Math.sin(a) * w, y + Math.cos(a) * w]);
      right.push([x + Math.sin(a) * w, y - Math.cos(a) * w]);
    }
    // light: distance falloff + orientation
    var dx = fx - L.mx, dy = fy - L.my, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var fall = 1 / (1 + Math.pow(dist / (480 * S), 2));
    var facing = Math.abs((dx / dist) * -Math.sin(L.ang) + (dy / dist) * Math.cos(L.ang));
    var base = clamp(0.1 + (0.62 * fall * flick + 0.26 * facing * fall) * L.st.depth, 0, 1);
    var tipLast = spine[n];

    [[left, 0.07], [right, -0.07]].forEach(function (h) {
      var sh = clamp(base + h[1], 0, 1);
      var c0 = sh < 0.5 ? mix(mix(NOIR, AUBURN, 0.4), ROSE, sh * 2) : mix(ROSE, MAROON, (sh - 0.5) * 2);
      var sh2 = clamp(sh + 0.14, 0, 1);
      var c1 = sh2 < 0.5 ? mix(AUBURN, ROSE, sh2 * 2) : mix(ROSE, BLUSH, (sh2 - 0.5) * 1.4);
      var g = ctx.createLinearGradient(L.x0, L.y0, tipLast[0], tipLast[1]);
      g.addColorStop(0, rgba(mix(NOIR, c0, 0.75))); g.addColorStop(1, rgba(c1));
      ctx.beginPath();
      smoothPath(h[0], true);
      var rev = spine.slice().reverse();
      smoothPath(rev, false);
      ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
    });
    // midrib + two veins
    ctx.strokeStyle = 'rgba(217,193,191,' + (0.14 + 0.4 * base) + ')';
    ctx.lineWidth = 0.9 * S; ctx.lineCap = 'round';
    ctx.beginPath(); smoothPath(spine, true); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,193,191,' + (0.05 + 0.16 * base) + ')'; ctx.lineWidth = 0.6 * S;
    ctx.beginPath();
    for (var v = 2; v <= 6; v += 2) {
      ctx.moveTo(spine[v][0], spine[v][1]); ctx.lineTo(left[v + 1][0], left[v + 1][1]);
      ctx.moveTo(spine[v][0], spine[v][1]); ctx.lineTo(right[v + 1][0], right[v + 1][1]);
    }
    ctx.stroke();
  }

  function drawPlant(fx, fy) {
    for (var si = 0; si < stems.length; si++) {
      var st = stems[si];
      drawStem(st);
      for (var li = 0; li < st.leaves.length; li++) drawLeaf(st.leaves[li], fx, fy);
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
    drawPlant(fx, fy);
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
