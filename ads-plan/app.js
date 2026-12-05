(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = 'vi';
  var TET = Date.UTC(2027, 1, 5, 17);            // 6/2/2027 00:00 по Данангу (UTC+7)
  var DAY = 86400000;

  function nowVN() { return new Date(Date.now() + 7 * 3600000); }   // читать через getUTC*
  function fmt(n) { return new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'ru-RU').format(n).replace(/\s/g, ' '); }
  function ruDays(n) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'день до Тета';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня до Тета';
    return 'дней до Тета';
  }

  /* язык */
  function setLang(l) {
    lang = l === 'ru' ? 'ru' : 'vi';
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    ['vi', 'ru'].forEach(function (x) {
      var b = document.getElementById('btn-' + x);
      if (b) b.setAttribute('aria-pressed', x === lang ? 'true' : 'false');
    });
    document.title = lang === 'vi' ? 'Kế hoạch quảng cáo Danang Homii' : 'План рекламы Danang Homii';
    document.querySelectorAll('[data-count]').forEach(function (el) {
      if (el.dataset.done) el.textContent = fmt(+el.dataset.count);
    });
    try { localStorage.setItem('dh-plan-lang', lang); } catch (e) {}
  }
  document.querySelectorAll('.langs button').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-l')); });
  });

  /* дни до Тета и сегодняшняя дата */
  var left = Math.max(0, Math.ceil((TET - Date.now()) / DAY));
  var tet = document.getElementById('tet-days');
  if (tet) tet.dataset.count = left;
  var w = document.getElementById('tet-word');
  if (w) w.textContent = ruDays(left);
  var t = nowVN(), RU_M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var tv = document.getElementById('today-vi'), tr = document.getElementById('today-ru');
  if (tv) tv.textContent = t.getUTCDate() + '/' + (t.getUTCMonth() + 1);
  if (tr) tr.textContent = t.getUTCDate() + ' ' + RU_M[t.getUTCMonth()];

  var saved = null;
  try { saved = localStorage.getItem('dh-plan-lang'); } catch (e) {}
  var q = /[?&]lang=(ru|vi)/.exec(location.search);
  setLang(q ? q[1] : (saved || 'vi'));

  /* счётчики */
  function count(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var to = +el.dataset.count;
    if (reduce || !to) { el.textContent = fmt(to); return; }
    var t0 = null, dur = 1400;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(Math.round(to * e));
      if (k < 1) requestAnimationFrame(step);
    }
    el.textContent = fmt(0);
    requestAnimationFrame(step);
  }
  setTimeout(function () { document.querySelectorAll('.hero [data-count]').forEach(count); }, reduce ? 0 : 500);

  /* задержки для групп */
  document.querySelectorAll('[data-stagger]').forEach(function (g) {
    var i = 0;
    g.querySelectorAll('.rv').forEach(function (el) { el.style.setProperty('--d', (i++ * 90) + 'ms'); });
  });

  /* шкала до Тета */
  var tl = document.getElementById('tl');
  if (tl) {
    var stops = [].slice.call(tl.querySelectorAll('.stop'));
    var today = Date.now() + 7 * 3600000;
    var times = stops.map(function (s) { return Date.parse(s.dataset.date + 'T00:00:00Z'); });
    var p = 0;
    stops.forEach(function (s, i) {
      s.style.setProperty('--d', (300 + i * 180) + 'ms');
      if (times[i] <= today) { s.classList.add('past'); p = i; }
    });
    var frac = 0;
    if (today >= times[0] && p < stops.length - 1) frac = (today - times[p]) / (times[p + 1] - times[p]);
    if (today < times[0]) p = 0;
    tl.style.setProperty('--p', Math.min(1, (p + frac) / stops.length).toFixed(3));
  }

  /* появление при прокрутке */
  var targets = [].slice.call(document.querySelectorAll('.rv, .chat, .funnel, .tl'));
  function show(el) { el.classList.add('in'); }
  if (!('IntersectionObserver' in window) || reduce) {
    targets.forEach(show);
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        show(e.target);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* полоса прокрутки, линия плана по неделям, активный раздел */
  var bar = document.getElementById('progress');
  var weeks = document.getElementById('weeks'), rail = weeks && weeks.querySelector('.rail');
  var links = [].slice.call(document.querySelectorAll('.toc a'));
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var tocWrap = document.querySelector('.toc .wrap'), cur = -1, tick = false;
  function onScroll() {
    tick = false;
    var st = window.scrollY || root.scrollTop, max = root.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, st / max) : 0) + ')';
    if (rail) {
      var r = weeks.getBoundingClientRect(), k = (window.innerHeight * 0.7 - r.top) / r.height;
      rail.style.transform = 'scaleY(' + Math.max(0, Math.min(1, k)) + ')';
    }
    var idx = -1;
    for (var i = 0; i < secs.length; i++) if (secs[i] && secs[i].getBoundingClientRect().top < window.innerHeight * 0.35) idx = i;
    if (idx !== cur) {
      cur = idx;
      links.forEach(function (a, i) { a.classList.toggle('on', i === idx); });
      if (idx >= 0 && tocWrap) {
        var a = links[idx], x = a.offsetLeft - (tocWrap.clientWidth - a.offsetWidth) / 2;
        tocWrap.scrollTo({ left: Math.max(0, x), behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
})();
