(function () {
  'use strict';

  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ---------- navigation ---------- */
  var nav = $('.nav'), toggle = $('.nav__toggle'), links = $('.nav__links');
  function onScrollNav() { if (nav) nav.classList.toggle('is-stuck', (window.pageYOffset || 0) > 24); }
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  function setMenu(open) {
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    links.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (nav && open) nav.classList.add('is-stuck');
  }
  if (toggle) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
    });
    $$('a', links).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    window.matchMedia('(min-width: 52.01rem)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  }

  /* ---------- open now (Patna time, 12:30 PM – 11:45 PM) ---------- */
  function istMinutes() {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var h = 0, m = 0;
    parts.forEach(function (p) { if (p.type === 'hour') h = parseInt(p.value, 10) % 24; if (p.type === 'minute') m = parseInt(p.value, 10); });
    return h * 60 + m;
  }
  var mins = istMinutes(), isOpen = mins >= 750 && mins < 1425;
  $$('[data-open-status]').forEach(function (el) {
    el.textContent = isOpen ? 'Open now, until 11:45 PM' : (mins < 750 ? 'Opens today at 12:30 PM' : 'Closed, opens tomorrow at 12:30 PM');
  });
  $$('[data-open-dot]').forEach(function (el) { el.classList.toggle('is-open', isOpen); });

  /* ---------- candlelight cursor + magnetic buttons ---------- */
  if (fine && !reduce) {
    var glow = $('.candle-cursor');
    if (glow) {
      var gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy, running = false;
      var tick = function () {
        gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
        glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
        if (Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5) requestAnimationFrame(tick); else running = false;
      };
      window.addEventListener('pointermove', function (e) {
        tx = e.clientX; ty = e.clientY; glow.classList.add('is-on');
        if (!running) { running = true; requestAnimationFrame(tick); }
      }, { passive: true });
      document.addEventListener('pointerleave', function () { glow.classList.remove('is-on'); });
    }
    $$('.btn--magnetic').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.transform = 'translate(' + (x * 10).toFixed(1) + 'px,' + (y * 8).toFixed(1) + 'px)';
      });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  /* ---------- day → night moment ---------- */
  var moment = $('[data-moment]');
  if (moment && !reduce) {
    doc.classList.add('js-moment');
    var sun = $('.orb--sun', moment), moon = $('.orb--moon', moment), clock = $('[data-clock]', moment);
    var skyEl = $('.moment__sky', moment);
    var stars = [];
    if (skyEl) {
      for (var i = 0; i < 46; i++) {
        var s = document.createElement('i');
        s.className = 'star';
        s.style.left = (Math.random() * 100).toFixed(1) + '%';
        s.style.top = (Math.random() * 70).toFixed(1) + '%';
        s.style.width = s.style.height = (1 + Math.random() * 2.4).toFixed(1) + 'px';
        s.style.setProperty('--o', (0.3 + Math.random() * 0.7).toFixed(2));
        skyEl.appendChild(s); stars.push(s);
      }
    }
    var ticking = false, lastStage = -1, lastClock = '', lastSo = -1;
    var update = function () {
      ticking = false;
      var r = moment.getBoundingClientRect(), total = moment.offsetHeight - window.innerHeight;
      var p = clamp(-r.top / total, 0, 1);
      var sky = clamp((p - 0.26) / 0.4, 0, 1);               // the sky eases day to night
      moment.style.setProperty('--p', (sky * sky * (3 - 2 * sky)).toFixed(4));
      moment.style.setProperty('--t', clamp((p - 0.44) / 0.07, 0, 1).toFixed(3)); // text flips quickly past the midpoint
      var w = moment.clientWidth, h = window.innerHeight;
      var horizon = h * 0.83;
      // sun: high at lunch, sinks toward the table line
      var su = clamp(p / 0.52, 0, 1), sd = sun.offsetWidth;
      var sx = lerp(w * 0.58, w * 0.9, su), sy = lerp(h * 0.2, horizon - sd * 0.45, su * su);
      sun.style.transform = 'translate3d(' + (sx - sd / 2).toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      sun.style.opacity = String(clamp(1 - (p - 0.34) / 0.2, 0, 1));
      // moon: rises after dark
      var mu = clamp((p - 0.42) / 0.5, 0, 1), md = moon.offsetWidth;
      var mx = lerp(w * 0.64, w * 0.82, mu), my = lerp(horizon - md * 0.2, h * 0.16, 1 - Math.pow(1 - mu, 2));
      moon.style.transform = 'translate3d(' + (mx - md / 2).toFixed(1) + 'px,' + my.toFixed(1) + 'px,0)';
      moon.style.opacity = String(clamp((p - 0.5) / 0.18, 0, 1));
      var so = clamp((p - 0.5) / 0.3, 0, 1);
      if (so !== lastSo) { lastSo = so; moment.style.setProperty('--so', so.toFixed(2)); }
      // clock: 12:30 PM → 11:45 PM
      var m = Math.round(lerp(750, 1425, p) / 5) * 5, hh = Math.floor(m / 60), mm = m % 60;
      var suffix = hh >= 12 ? 'PM' : 'AM', h12 = hh % 12 === 0 ? 12 : hh % 12;
      var txt = h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + suffix;
      if (clock && txt !== lastClock) { clock.firstChild.nodeValue = txt; lastClock = txt; }
      var stage = p < 0.3 ? 0 : p < 0.64 ? 1 : 2;
      if (stage !== lastStage) { moment.setAttribute('data-stage', String(stage)); lastStage = stage; }
    };
    var request = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  }

  /* ---------- glass: pointer-following highlight ---------- */
  if (fine && !reduce) {
    document.addEventListener('pointermove', function (e) {
      var g = e.target.closest && e.target.closest('.glass');
      if (!g) return;
      var r = g.getBoundingClientRect();
      g.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      g.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
    }, { passive: true });
  }
  $$('.glass').forEach(function (g, i) { g.style.setProperty('--sd', ((i * 1.7) % 9).toFixed(1) + 's'); });

  /* ---------- the lane (left rail) and the couple (right edge) ---------- */
  var couple = $('.couple');
  var secs = $$('[data-lane]');
  var lane = null, laneDot, laneName, laneRoad, ticks = [];
  if (secs.length && !reduce) {
    lane = document.createElement('div');
    lane.className = 'lane'; lane.setAttribute('aria-hidden', 'true');
    lane.innerHTML = '<div class="lane__road"></div><div class="lane__dot"></div><div class="lane__name"></div>';
    document.body.appendChild(lane);
    laneRoad = $('.lane__road', lane); laneDot = $('.lane__dot', lane); laneName = $('.lane__name', lane);
    secs.forEach(function () { var t = document.createElement('i'); t.className = 'lane__tick'; lane.appendChild(t); ticks.push(t); });
  }
  var legs = couple ? $$('.leg', couple) : [], bodyEl = couple ? $('[data-body]', couple) : null;
  var lastY = window.pageYOffset, dirBack = false, lastHeartY = 0, rafId = 0;
  function dropHeart() {
    var hh = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    hh.setAttribute('viewBox', '0 0 14 13'); hh.setAttribute('class', 'heart');
    hh.style.setProperty('--hx', (Math.random() * 30 - 15).toFixed(0) + 'px');
    hh.style.setProperty('--hr', (Math.random() * 30 - 15).toFixed(0) + 'deg');
    hh.innerHTML = '<path d="M7 12S1 8 1 4.2A3 3 0 0 1 7 3a3 3 0 0 1 6 1.2C13 8 7 12 7 12Z" fill="currentColor"/>';
    couple.appendChild(hh);
    setTimeout(function () { if (hh.parentNode) hh.parentNode.removeChild(hh); }, 2700);
  }
  var tops = [];
  function measure() {
    var y0 = window.pageYOffset, mx = Math.max(1, doc.scrollHeight - window.innerHeight);
    tops = secs.map(function (sc) { return sc.getBoundingClientRect().top + y0; });
    if (lane) { var lh0 = lane.clientHeight; ticks.forEach(function (t, i) { t.style.top = (clamp(tops[i] / mx, 0, 1) * lh0).toFixed(1) + 'px'; }); }
  }
  window.addEventListener('load', function () { measure(); req(); });
  window.addEventListener('resize', function () { measure(); });
  function frame() {
    rafId = 0;
    var y = window.pageYOffset, vh = window.innerHeight, docH = doc.scrollHeight;
    var max = Math.max(1, docH - vh), prog = clamp(y / max, 0, 1);
    if (couple) {
      var wide = window.innerWidth > 991;
      var h = couple.offsetHeight || 118, w = couple.offsetWidth || 88;
      var tx = 0, ty = 0;
      if (wide) { ty = lerp(vh * 0.14, vh - h - 18, prog); }
      else { tx = lerp(4, window.innerWidth - w - 8, prog); }
      couple.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
      var d = y - lastY;
      if (Math.abs(d) > 1) { var back = d < 0; if (back !== dirBack) { dirBack = back; couple.classList.toggle('is-back', back); } }
      if (!reduce) {
        var ph = y / 34;
        legs.forEach(function (l) {
          var k = l.getAttribute('data-leg') === '0' ? 1 : -1, sw = Math.sin(ph) * k;
          var cx = l.querySelector('rect').getAttribute('x');
          l.setAttribute('transform', 'translate(0 ' + (-Math.max(0, sw) * 5).toFixed(1) + ') rotate(' + (sw * 7).toFixed(1) + ' ' + (+cx + 3) + ' 70)');
        });
        if (bodyEl) bodyEl.setAttribute('transform', 'translate(0 ' + (Math.abs(Math.sin(ph)) * -1.6).toFixed(2) + ')');
        if (Math.abs(y - lastHeartY) > 700) { lastHeartY = y; dropHeart(); }
      }
    }
    if (lane) {
      var lh = lane.clientHeight;
      if (moment) {
        var mr = moment.getBoundingClientRect();
        lane.classList.toggle('lane--ink', mr.top < vh * 0.5 && mr.bottom > vh * 0.5 && parseFloat(moment.style.getPropertyValue('--p') || '0') < 0.5);
      }
      laneDot.style.transform = 'translate3d(0,' + (prog * lh).toFixed(1) + 'px,0)';
      laneRoad.style.setProperty('--lane-y', (-y * 0.35).toFixed(1) + 'px');
      var cur = '', mid = y + vh * 0.45;
      secs.forEach(function (sc, i) {
        var top = tops[i];
        var lit = mid >= top; if (ticks[i]._lit !== lit) { ticks[i]._lit = lit; ticks[i].classList.toggle('is-lit', lit); }
        if (lit) cur = sc.getAttribute('data-lane');
      });
      if (laneName.textContent !== cur) laneName.textContent = cur;
      laneName.style.transform = 'translate3d(0,' + Math.min(prog * lh + 16, lh - 140).toFixed(0) + 'px,0) rotate(180deg)';
    }
    lastY = y;
  }
  function req() { if (!rafId) rafId = requestAnimationFrame(frame); }
  if (couple || lane) {
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    measure(); frame();
  }

  /* ---------- copy to clipboard ---------- */
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), live = $('#live');
      var done = function () {
        var old = b.textContent; b.textContent = 'Copied';
        if (live) live.textContent = text + ' copied to clipboard';
        setTimeout(function () { b.textContent = old; if (live) live.textContent = ''; }, 1600);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
    });
  });

  /* ---------- forms ---------- */
  function fieldOf(el) { return el.closest('.field') || el.closest('fieldset'); }
  function setError(el, msg) {
    var f = fieldOf(el); if (!f) return;
    f.classList.add('has-error');
    var e = $('.err', f); if (e) e.textContent = msg;
    if (el.setAttribute && el.tagName !== 'FIELDSET') el.setAttribute('aria-invalid', 'true');
  }
  function clearError(el) {
    var f = fieldOf(el); if (!f) return;
    f.classList.remove('has-error');
    $$('[aria-invalid]', f).forEach(function (n) { n.removeAttribute('aria-invalid'); });
  }
  function bindClear(form) {
    form.addEventListener('input', function (e) { clearError(e.target); });
    form.addEventListener('change', function (e) { clearError(e.target); });
  }
  function simulate(btn, ms, cb) {
    var label = btn.innerHTML;
    btn.setAttribute('aria-disabled', 'true');
    btn.innerHTML = '<span class="spin" aria-hidden="true"></span><span>Sending…</span>';
    setTimeout(function () { btn.removeAttribute('aria-disabled'); btn.innerHTML = label; cb(); }, ms);
  }

  /* contact form */
  var cform = $('#contact-form');
  if (cform) {
    bindClear(cform);
    cform.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [];
      var name = cform.elements.name, email = cform.elements.email, msg = cform.elements.message;
      if (!name.value.trim()) { setError(name, 'Enter your name so we know who to reply to.'); bad.push(name); }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { setError(email, 'Enter an email address like name@example.com.'); bad.push(email); }
      if (msg.value.trim().length < 5) { setError(msg, 'Write a short message, at least a few words.'); bad.push(msg); }
      if (bad.length) { bad[0].focus(); return; }
      simulate($('button[type="submit"]', cform), 900, function () {
        $('#contact-panel').classList.add('is-done');
        $('#contact-done-title').focus();
      });
    });
  }

  /* reservation form */
  var rform = $('#reserve-form');
  if (rform) {
    bindClear(rform);
    var dateEl = rform.elements.date, guestsOut = $('#guests-out'), guestsVal = 2;
    var slotsBox = $('#slots');
    var sum = { date: $('#sum-date'), guests: $('#sum-guests'), time: $('#sum-time'), seat: $('#sum-seat') };

    function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function istDateString() {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      return p;
    }
    var todayIST = istDateString();
    dateEl.min = todayIST;
    var max = new Date(); max.setDate(max.getDate() + 90); dateEl.max = ymd(max);

    // time slots, every 30 minutes from 12:30 PM to 11:00 PM
    var groups = [
      { name: 'Lunch', from: 750, to: 960 },
      { name: 'Evening', from: 990, to: 1230 },
      { name: 'Late', from: 1260, to: 1380 }
    ];
    function fmt(minutes) {
      var h = Math.floor(minutes / 60), m = minutes % 60, s = h >= 12 ? 'PM' : 'AM', h12 = h % 12 === 0 ? 12 : h % 12;
      return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + s;
    }
    var html = '';
    groups.forEach(function (g) {
      html += '<div><h4>' + g.name + '</h4><div class="chips">';
      for (var m = g.from; m <= g.to; m += 30) {
        html += '<label class="chip"><input type="radio" name="time" value="' + m + '"><span>' + fmt(m) + '</span></label>';
      }
      html += '</div></div>';
    });
    slotsBox.innerHTML = html;
    var fallback = $('#time-fallback'); if (fallback) fallback.remove();

    function refreshSlots() {
      var isToday = dateEl.value === todayIST, now = istMinutes() + 30;
      $$('input[name="time"]', rform).forEach(function (r) {
        var off = isToday && parseInt(r.value, 10) < now;
        r.disabled = off;
        if (off && r.checked) { r.checked = false; }
      });
    }
    function longDate(v) {
      if (!v) return '';
      var p = v.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
      return new Intl.DateTimeFormat(navigator.language || 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    }
    function setSum(el, text, empty) { el.textContent = text || empty; el.classList.toggle('is-empty', !text); }
    function summarise() {
      var time = rform.elements.time.value, seat = rform.elements.seating.value;
      setSum(sum.date, longDate(dateEl.value), 'Pick a date');
      setSum(sum.guests, guestsVal + (guestsVal === 1 ? ' guest' : ' guests'), '');
      setSum(sum.time, time ? fmt(parseInt(time, 10)) : '', 'Pick a time');
      setSum(sum.seat, seat, 'No preference yet');
    }
    function setGuests(n) {
      guestsVal = clamp(n, 1, 12);
      guestsOut.value = guestsVal; rform.elements.guests.value = guestsVal;
      $('#guests-more').hidden = guestsVal < 10;
      summarise();
    }
    $('#guests-minus').addEventListener('click', function () { setGuests(guestsVal - 1); });
    $('#guests-plus').addEventListener('click', function () { setGuests(guestsVal + 1); });
    dateEl.addEventListener('change', function () { refreshSlots(); summarise(); });
    rform.addEventListener('change', summarise);
    refreshSlots(); setGuests(2);

    rform.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [], el = rform.elements;
      if (!dateEl.value || dateEl.value < todayIST) { setError(dateEl, dateEl.value ? 'Pick today or a later date.' : 'Choose the date you want to visit.'); bad.push(dateEl); }
      var slotFs = $('#slots-fs');
      if (!el.time.value) { slotFs.classList.add('has-error'); $('.err', slotFs).textContent = 'Choose a time for your table.'; bad.push($('input[name="time"]:not(:disabled)', rform) || dateEl); }
      if (!el.name.value.trim()) { setError(el.name, 'Enter the name for the booking.'); bad.push(el.name); }
      var digits = el.phone.value.replace(/\D/g, '');
      if (digits.length < 10) { setError(el.phone, 'Enter a 10-digit phone number, like 91999 66935.'); bad.push(el.phone); }
      if (el.email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.email.value.trim())) { setError(el.email, 'Enter an email address like name@example.com, or leave it empty.'); bad.push(el.email); }
      if (bad.length) { bad[0].focus(); bad[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); return; }
      simulate($('button[type="submit"]', rform), 1000, function () {
        $('#done-name').textContent = el.name.value.trim().split(/\s+/)[0];
        $('#done-date').textContent = longDate(dateEl.value);
        $('#done-time').textContent = fmt(parseInt(el.time.value, 10));
        $('#done-guests').textContent = guestsVal + (guestsVal === 1 ? ' guest' : ' guests');
        $('#done-seat').textContent = el.seating.value || 'No preference';
        $('#reserve-panel').classList.add('is-done');
        $('#done-title').focus();
        $('#done-title').scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    $('#reset-booking') && $('#reset-booking').addEventListener('click', function () {
      $('#reserve-panel').classList.remove('is-done');
      rform.reset(); setGuests(2); refreshSlots(); summarise();
      dateEl.focus();
    });
  }

  var y = $('[data-year]'); if (y) y.textContent = new Date().getFullYear();
})();
