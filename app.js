(function () {
  'use strict';

  var y = document.getElementById('y');
  if (y) y.textContent = String(new Date().getFullYear());

  var pages = Array.prototype.slice.call(document.querySelectorAll('[data-page]'));
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-route]'));
  var titles = {
    home: 'خدمات انستغرام | عبدالله رياض الزبيدي — رشق متابعين',
    services: 'الخدمات | خدمات انستغرام',
    about: 'من نحن | خدمات انستغرام',
    dev: 'المطور | عبدالله رياض الزبيدي',
    contact: 'تواصل ويّه | عبدالله رياض الزبيدي'
  };

  function route() {
    var id = (location.hash || '#home').replace('#', '');
    if (!document.querySelector('[data-page="' + id + '"]')) id = 'home';
    pages.forEach(function (p) { p.hidden = p.getAttribute('data-page') !== id; });
    links.forEach(function (a) {
      var on = a.getAttribute('data-route') === id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = titles[id] || titles.home;
    window.scrollTo(0, 0);
    closeMenu();
  }

  // ===== mobile menu =====
  var btn = document.getElementById('menuBtn');
  var side = document.getElementById('sidebar');
  var overlay = document.getElementById('overlay');

  function closeMenu() {
    if (!side) return;
    side.classList.remove('open');
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'فتح القائمة');
    }
    if (overlay) overlay.hidden = true;
  }
  function openMenu() {
    if (!side) return;
    side.classList.add('open');
    if (btn) {
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', 'إغلاق القائمة');
    }
    if (overlay) overlay.hidden = false;
  }
  if (btn && side) {
    btn.addEventListener('click', function () {
      if (side.classList.contains('open')) closeMenu(); else openMenu();
    });
  }
  if (overlay) overlay.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  window.addEventListener('hashchange', route);
  route();
})();
