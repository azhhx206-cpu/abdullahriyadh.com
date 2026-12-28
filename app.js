(function () {
  'use strict';

  var y = document.getElementById('y');
  if (y) y.textContent = String(new Date().getFullYear());

  var API = 'https://abdullahriyadh-api.azhhx206.workers.dev';
  var TOKEN_KEY = 'ar_token';

  var pages = Array.prototype.slice.call(document.querySelectorAll('[data-page]'));
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-route]'));
  var TITLE = 'خدماتك | خدمات انستغرام — رشق متابعين';
  var current = 'home';

  // الرابط يبقى الدومين بس — بلا أسماء صفحات ولا #hash
  function cleanUrl() {
    try {
      if (location.hash || location.search) history.replaceState(null, '', location.pathname);
    } catch (e) {}
  }

  function route() {
    var id = current;
    if (!document.querySelector('[data-page="' + id + '"]')) id = 'home';
    pages.forEach(function (p) { p.hidden = p.getAttribute('data-page') !== id; });
    links.forEach(function (a) {
      if (!a.hasAttribute('data-route')) return;
      var on = a.getAttribute('data-route') === id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = TITLE;
    cleanUrl();
    window.scrollTo(0, 0);
    closeMenu();
  }

  function go(id) {
    current = id;
    route();
  }

  // ===== mobile menu =====
  var btn = document.getElementById('menuBtn');
  var side = document.getElementById('sidebar');
  var overlay = document.getElementById('overlay');

  function closeMenu() {
    if (!side) return;
    side.classList.remove('open');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'فتح القائمة'); }
    if (overlay) overlay.hidden = true;
  }
  function openMenu() {
    if (!side) return;
    side.classList.add('open');
    if (btn) { btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-label', 'إغلاق القائمة'); }
    if (overlay) overlay.hidden = false;
  }
  if (btn && side) {
    btn.addEventListener('click', function () {
      if (side.classList.contains('open')) closeMenu(); else openMenu();
    });
  }
  if (overlay) overlay.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  // التنقّل داخلي: نمنع تغيير الرابط ونبدّل الصفحة بالكود
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-route]') : null;
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('data-route'));
  });

  route();

  // ===== الحساب والرصيد =====
  var gate = document.getElementById('gate');
  var panel = document.getElementById('panel');
  var balEl = document.getElementById('bal');
  var bal2 = document.getElementById('bal2');
  var ordersBody2 = document.getElementById('ordersBody2');
  var whoName = document.getElementById('whoName');
  var whoEmail = document.getElementById('whoEmail');
  var svcSelect = document.getElementById('svcSelect');
  var qtyEl = document.getElementById('qty');
  var svcHint = document.getElementById('svcHint');
  var totalEl = document.getElementById('total');
  var loginForm = document.getElementById('loginForm');
  var regForm = document.getElementById('regForm');
  var orderForm = document.getElementById('orderForm');
  var logoutBtn = document.getElementById('logoutBtn');
  var services = [];

  function fmt(n) { return Number(n || 0).toLocaleString('ar-IQ'); }
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  function api(path, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var t = token();
    if (t) headers.Authorization = 'Bearer ' + t;
    return fetch(API + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'رد غير متوقع من السيرفر' }; });
    }).catch(function () {
      return { ok: false, error: 'تعذّر الاتصال بالسيرفر' };
    });
  }

  function showMsg(el, text, ok) {
    if (!el) return;
    el.textContent = text || '';
    el.className = 'msg ' + (ok ? 'ok' : 'err');
  }

  // ===== بوابة الدخول =====
  function openGate() {
    if (gate) gate.hidden = false;
    document.body.classList.add('locked');
  }
  function closeGate() {
    if (gate) gate.hidden = true;
    document.body.classList.remove('locked');
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.gate-tabs .tab'));
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      var which = t.getAttribute('data-tab');
      tabs.forEach(function (x) {
        var on = x === t;
        x.classList.toggle('active', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (loginForm) loginForm.hidden = which !== 'login';
      if (regForm) regForm.hidden = which !== 'register';
    });
  });

  function currentSvc() {
    if (!svcSelect) return null;
    var id = Number(svcSelect.value);
    for (var i = 0; i < services.length; i++) if (services[i].id === id) return services[i];
    return null;
  }

  function updateTotal() {
    if (!totalEl || !svcHint) return;
    var s = currentSvc();
    if (!s) { totalEl.textContent = '٠'; svcHint.textContent = ''; return; }
    var q = Math.max(0, Math.floor(Number(qtyEl.value) || 0));
    var amount = Math.ceil((s.price * q) / 1000) + 1000;
    totalEl.textContent = fmt(amount);
    svcHint.textContent = 'السعر: ' + fmt(s.price) + ' د.ع لكل ١٠٠٠ ' + s.unit +
      ' — الكمية من ' + fmt(s.min) + ' إلى ' + fmt(s.max);
  }

  function renderOrders(list) {
    var labels = { sent: 'مرسل', pending: 'قيد الانتظار', failed: 'فشل (رجع المبلغ)', cancelled: 'ملغى (رجع المبلغ)' };
    [ordersBody2].forEach(function (body) {
      if (!body) return;
      body.innerHTML = '';
      if (!list || !list.length) {
        var tr = document.createElement('tr');
        var td = document.createElement('td');
        td.colSpan = 6; td.textContent = 'ما عندك طلبات بعد';
        tr.appendChild(td); body.appendChild(tr);
        return;
      }
      list.forEach(function (o) {
        var tr = document.createElement('tr');
        var total = (o.cost || 0) + (o.fee || 0);
        [String(o.id), o.service_name, fmt(o.quantity), fmt(total) + ' د.ع', labels[o.status] || o.status]
          .forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
        var act = document.createElement('td');
        if (o.status === 'sent' || o.status === 'pending') {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'btn ghost sm'; b.textContent = 'إلغاء';
          b.setAttribute('data-cancel', String(o.id));
          act.appendChild(b);
        } else {
          act.textContent = '—';
        }
        tr.appendChild(act);
        body.appendChild(tr);
      });
    });
  }

  function loadAccount() {
    return api('/api/me').then(function (r) {
      if (!r.ok) {
        setToken('');
        if (panel) panel.hidden = true;
        openGate();
        return;
      }
      closeGate();
      if (panel) panel.hidden = false;
      if (balEl) balEl.textContent = fmt(r.user.balance);
      if (bal2) bal2.textContent = fmt(r.user.balance);
      if (whoName) whoName.textContent = r.user.name || 'زبون';
      if (whoEmail) whoEmail.textContent = r.user.email;
      return api('/api/orders').then(function (o) { renderOrders(o.orders || []); });
    });
  }

  function loadServices() {
    return api('/api/services').then(function (r) {
      if (!r.ok || !svcSelect) return;
      services = r.services || [];
      svcSelect.innerHTML = '';
      services.forEach(function (s) {
        var opt = document.createElement('option');
        opt.value = String(s.id);
        opt.textContent = s.name + ' — ' + fmt(s.price) + ' د.ع / ١٠٠٠ ' + s.unit;
        svcSelect.appendChild(opt);
      });
      updateTotal();
    });
  }

  if (svcSelect) {
    svcSelect.addEventListener('change', function () {
      var s = currentSvc();
      if (s && qtyEl) qtyEl.value = String(s.min);
      updateTotal();
    });
  }
  if (qtyEl) qtyEl.addEventListener('input', updateTotal);

  // اختيار خدمة من جدول الأسعار (الضغط على الصف)
  document.addEventListener('click', function (e) {
    var row = e.target.closest ? e.target.closest('tr[data-svc]') : null;
    if (!row || !svcSelect) return;
    var id = row.getAttribute('data-svc');
    if (!svcSelect.querySelector('option[value="' + id + '"]')) return;
    svcSelect.value = id;
    var s = currentSvc();
    if (s && qtyEl) qtyEl.value = String(s.min);
    updateTotal();
    Array.prototype.forEach.call(document.querySelectorAll('tr[data-svc]'), function (r) {
      r.classList.toggle('picked', r === row);
    });
    if (orderForm && orderForm.scrollIntoView) orderForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = loginForm.elements;
      showMsg(document.getElementById('loginMsg'), 'جاري الدخول...', true);
      api('/api/login', { method: 'POST', body: { email: f.email.value, password: f.password.value } })
        .then(function (r) {
          if (!r.ok) { showMsg(document.getElementById('loginMsg'), r.error || 'فشل الدخول', false); return; }
          setToken(r.token);
          showMsg(document.getElementById('loginMsg'), '', true);
          loginForm.reset();
          loadAccount();
        });
    });
  }

  if (regForm) {
    regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = regForm.elements;
      showMsg(document.getElementById('regMsg'), 'جاري إنشاء الحساب...', true);
      api('/api/register', { method: 'POST', body: { name: f.name.value, email: f.email.value, password: f.password.value } })
        .then(function (r) {
          if (!r.ok) { showMsg(document.getElementById('regMsg'), r.error || 'فشل التسجيل', false); return; }
          setToken(r.token);
          showMsg(document.getElementById('regMsg'), '', true);
          regForm.reset();
          loadAccount();
        });
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      api('/api/logout', { method: 'POST' }).then(function () {
        setToken('');
        if (panel) panel.hidden = true;
        openGate();
      });
    });
  }

  if (orderForm) {
    orderForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = orderForm.elements;
      var msg = document.getElementById('orderMsg');
      showMsg(msg, 'جاري تنفيذ الطلب...', true);
      api('/api/orders', {
        method: 'POST',
        body: { service: Number(f.service.value), link: f.link.value, quantity: Number(f.quantity.value) }
      }).then(function (r) {
        if (!r.ok) {
          showMsg(msg, r.error || 'فشل الطلب', false);
          if (typeof r.balance === 'number' && balEl) balEl.textContent = fmt(r.balance);
          return;
        }
        showMsg(msg, 'تم الطلب بنجاح — رقم الطلب ' + r.order.id, true);
        if (balEl) balEl.textContent = fmt(r.balance);
        orderForm.reset();
        loadAccount();
      });
    });
  }

  // إلغاء طلب
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-cancel]') : null;
    if (!b) return;
    b.disabled = true;
    api('/api/orders/' + b.getAttribute('data-cancel') + '/cancel', { method: 'POST' }).then(function (r) {
      if (!r.ok) { b.disabled = false; alert(r.error || 'فشل الإلغاء'); return; }
      if (balEl) balEl.textContent = fmt(r.balance);
      if (bal2) bal2.textContent = fmt(r.balance);
      loadAccount();
    });
  });

  // ===== طرق الدفع: نسخ رقم البطاقة =====
  var copyBtn = document.getElementById('copyCard');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var num = (document.getElementById('payCard') || {}).textContent || '';
      var done = function () { copyBtn.textContent = 'تم النسخ'; setTimeout(function () { copyBtn.textContent = 'نسخ الرقم'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(num.trim()).then(done, function () {});
      } else {
        var ta = document.createElement('textarea');
        ta.value = num.trim(); document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  }

  // ===== طرق الدفع: إرسال الحوالة =====
  var payForm = document.getElementById('payForm');
  function readImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('no file'));
      if (file.size > 3 * 1024 * 1024) return reject(new Error('big'));
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 900, w = img.width, h = img.height;
          if (w > max || h > max) { var k = Math.min(max / w, max / h); w = Math.round(w * k); h = Math.round(h * k); }
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = function () { reject(new Error('bad')); };
        img.src = fr.result;
      };
      fr.onerror = function () { reject(new Error('read')); };
      fr.readAsDataURL(file);
    });
  }

  if (payForm) {
    payForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = payForm.elements;
      var msg = document.getElementById('payMsg');
      var file = f.image.files && f.image.files[0];
      if (!file) { showMsg(msg, 'ارفع صورة التحويل', false); return; }
      showMsg(msg, 'جاري إرسال الحوالة...', true);
      readImage(file).then(function (dataUrl) {
        return api('/api/pay-request', {
          method: 'POST',
          body: { ref: f.ref.value, account: f.account.value, amount: Number(f.amount.value), image: dataUrl }
        });
      }).then(function (r) {
        if (!r.ok) { showMsg(msg, r.error || 'فشل الإرسال', false); return; }
        showMsg(msg, r.message || 'وصلت الحوالة', true);
        payForm.reset();
      }).catch(function () {
        showMsg(msg, 'الصورة كبيرة أو غير صالحة — اختر صورة أصغر', false);
      });
    });
  }

  // ===== حالة الموقع: صيانة / مفتوح =====
  var maint = document.getElementById('maint');
  function applyStatus(open) {
    if (!maint) return;
    maint.hidden = !!open;
    if (open) {
      document.body.classList.remove('locked');
    } else {
      if (gate) gate.hidden = true;
      if (panel) panel.hidden = true;
      document.body.classList.add('locked');
    }
  }
  function checkStatus() {
    return api('/api/status').then(function (r) {
      if (r && r.ok) applyStatus(r.open !== false);
      return r;
    });
  }

  checkStatus().then(function (r) {
    if (r && r.ok && r.open === false) return; // الموقع مغلق — لا نكمل التحميل
    loadServices().then(loadAccount);
  });
  setInterval(checkStatus, 60000);
})();
