/* خدماتك · Khadamatak — app.js */
(function () {
  "use strict";

  var API = "https://abdullahriyadh-api.azhhx206.workers.dev";
  var TOKEN_KEY = "khadamatak_token";
  var NOTIF_KEY = "khadamatak_notifs";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var state = {
    token: localStorage.getItem(TOKEN_KEY) || "",
    user: null,
    services: [],
    fee: 1000,
    captcha: null,
    pendingEmail: "",
    orders: [],
    lastStatuses: {}
  };

  // ===== أدوات =====
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (state.token) headers.Authorization = "Bearer " + state.token;
    return fetch(API + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: "رد غير متوقع" }; })
        .then(function (j) { j._status = r.status; return j; });
    }).catch(function () {
      return { ok: false, error: "تعذّر الاتصال بالسيرفر — تحقق من الإنترنت" };
    });
  }

  function msg(el, text, kind) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (kind ? " " + kind : "");
  }

  function ar(n) {
    return String(n == null ? 0 : n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
  }

  function money(n) {
    var s = String(Math.round(Number(n) || 0));
    return ar(s.replace(/\B(?=(\d{3})+(?!\d))/g, "٬"));
  }

  function fmtDate(ts) {
    try {
      var d = new Date(Number(ts));
      return ar(d.toLocaleDateString("ar-IQ")) + " " + ar(d.toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) { return ""; }
  }

  // ===== الإشعارات =====
  function loadNotifs() {
    try { return JSON.parse(localStorage.getItem(NOTIF_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveNotifs(list) {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(list.slice(0, 40))); } catch (e) {}
  }
  function pushNotif(text, kind) {
    var list = loadNotifs();
    list.unshift({ text: text, kind: kind || "", at: Date.now() });
    saveNotifs(list);
    renderNotifs();
    var bell = $("#bellBtn");
    if (bell) { bell.classList.remove("ring"); void bell.offsetWidth; bell.classList.add("ring"); }
  }
  function syncNotifs() {
    if (!state.token) return Promise.resolve();
    return api("/api/notifs").then(function (j) {
      if (!j || !j.ok) return;
      var list = (j.notifs || []).map(function (n) {
        return { text: n.text, kind: n.kind || "", at: Number(n.created_at) || Date.now() };
      });
      var seen = {};
      var merged = [];
      list.concat(loadNotifs()).forEach(function (n) {
        var k = n.text + "|" + n.at;
        if (seen[k]) return;
        seen[k] = 1;
        merged.push(n);
      });
      merged.sort(function (a, b) { return b.at - a.at; });
      var before = loadNotifs().length;
      saveNotifs(merged);
      renderNotifs();
      if (merged.length > before) {
        var bell = $("#bellBtn");
        if (bell) { bell.classList.remove("ring"); void bell.offsetWidth; bell.classList.add("ring"); }
      }
    });
  }

  function renderNotifs() {
    var list = loadNotifs();
    var ul = $("#bellList");
    var dot = $("#bellDot");
    if (!ul) return;
    if (!list.length) {
      ul.innerHTML = '<li class="bell-empty">ماكو إشعارات حالياً</li>';
      if (dot) dot.hidden = true;
      return;
    }
    if (dot) dot.hidden = false;
    ul.innerHTML = "";
    list.forEach(function (n) {
      var li = document.createElement("li");
      if (n.kind) li.className = n.kind;
      li.textContent = n.text;
      var sm = document.createElement("small");
      sm.textContent = fmtDate(n.at);
      li.appendChild(sm);
      ul.appendChild(li);
    });
  }

  // ===== الصيانة =====
  function checkStatus() {
    return api("/api/status").then(function (j) {
      var m = $("#maint");
      if (!m) return;
      if (j && j.ok && j.open === false) m.hidden = false;
      else m.hidden = true;
    });
  }

  // ===== التنقل =====
  var ROUTES = ["home", "services", "account", "pay", "settings", "about"];
  function go(route) {
    if (ROUTES.indexOf(route) < 0) route = "home";
    $$("[data-page]").forEach(function (p) { p.hidden = p.getAttribute("data-page") !== route; });
    $$('.sidebar a[data-route]').forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-route") === route);
    });
    closeMenu();
    if (location.hash) history.replaceState(null, "", location.pathname);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (route === "account") { loadMe(); loadOrders(); syncNotifs(); }
    if (route === "settings") loadMe();
  }
  function openMenu() {
    var sb = $("#sidebar"), ov = $("#overlay"), mb = $("#menuBtn");
    if (sb) sb.classList.add("open");
    if (ov) ov.hidden = false;
    if (mb) mb.setAttribute("aria-expanded", "true");
  }
  function closeMenu() {
    var sb = $("#sidebar"), ov = $("#overlay"), mb = $("#menuBtn");
    if (sb) sb.classList.remove("open");
    if (ov) ov.hidden = true;
    if (mb) mb.setAttribute("aria-expanded", "false");
  }

  // ===== البوابة =====
  function showGate(show) {
    var g = $("#gate");
    if (!g) return;
    g.hidden = !show;
    document.body.classList.toggle("locked", !!show);
  }
  function gateTab(name) {
    $$(".gate-tabs .tab").forEach(function (t) {
      var on = t.getAttribute("data-tab") === name;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    var lf = $("#loginForm"), rf = $("#regForm"), of = $("#otpForm");
    if (lf) lf.hidden = name !== "login";
    if (rf) rf.hidden = name !== "register";
    if (of) of.hidden = name !== "otp";
    if (name === "login") loadCaptcha();
  }

  // ===== الكابتشا =====
  function loadCaptcha() {
    var q = $("#capQ"), a = $("#capA");
    if (q) q.textContent = "…";
    if (a) a.value = "";
    api("/api/captcha").then(function (j) {
      if (j && j.ok) {
        state.captcha = { id: j.id };
        if (q) q.textContent = j.question;
      } else if (q) {
        q.textContent = "؟";
      }
    });
  }

  // ===== الحساب =====
  function setSession(token, user) {
    state.token = token || "";
    state.user = user || null;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  function loadMe() {
    if (!state.token) return Promise.resolve(null);
    return api("/api/me").then(function (j) {
      if (j && j.ok) {
        state.user = j.user;
        paintUser();
        return j.user;
      }
      if (j && j._status === 401) { setSession("", null); showGate(true); }
      return null;
    });
  }

  function paintUser() {
    var u = state.user;
    if (!u) return;
    var bal = money(u.balance);
    if ($("#bal")) $("#bal").textContent = bal;
    if ($("#bal2")) $("#bal2").textContent = bal;
    if ($("#whoName")) $("#whoName").textContent = u.name || "";
    if ($("#whoUser")) $("#whoUser").textContent = u.username ? "@" + u.username : "";
    if ($("#whoEmail")) $("#whoEmail").textContent = u.email || "";
    if ($("#setUser")) $("#setUser").textContent = u.username ? "@" + u.username : "—";
    var hint = $("#setUserHint");
    if (hint) {
      if (u.username_next_at) {
        var days = Math.ceil((u.username_next_at - Date.now()) / 86400000);
        hint.textContent = "تكدر تغيّره مرة كل ٧ أيام — باقي " + ar(days) + " يوم";
      } else {
        hint.textContent = "تكدر تغيّره مرة كل ٧ أيام";
      }
    }
  }

  // ===== الطلبات =====
  function statusLabel(s) {
    if (s === "sent") return { t: "قيد التنفيذ", c: "pending" };
    if (s === "pending") return { t: "قيد الانتظار", c: "pending" };
    if (s === "completed") return { t: "مكتمل", c: "done" };
    if (s === "cancelled") return { t: "ملغى", c: "bad" };
    if (s === "failed") return { t: "فشل", c: "bad" };
    return { t: s || "—", c: "" };
  }

  function loadOrders() {
    if (!state.token) return Promise.resolve();
    return api("/api/orders").then(function (j) {
      if (!j || !j.ok) return;
      state.orders = j.orders || [];
      paintOrders();
      watchOrders();
    });
  }

  function paintOrders() {
    var tb = $("#ordersBody2");
    if (!tb) return;
    if (!state.orders.length) {
      tb.innerHTML = '<tr><td colspan="6">ماكو طلبات بعد</td></tr>';
      return;
    }
    tb.innerHTML = "";
    state.orders.forEach(function (o) {
      var st = statusLabel(o.status);
      var tr = document.createElement("tr");
      var total = (Number(o.cost) || 0) + (Number(o.fee) || 0);

      var td1 = document.createElement("td"); td1.textContent = ar(o.id);
      var td2 = document.createElement("td"); td2.textContent = o.service_name || "";
      var td3 = document.createElement("td"); td3.textContent = ar(o.quantity);
      var td4 = document.createElement("td"); td4.textContent = money(total) + " د.ع";
      var td5 = document.createElement("td");
      var sp = document.createElement("span"); sp.className = "status " + st.c; sp.textContent = st.t;
      td5.appendChild(sp);
      var td6 = document.createElement("td");
      if (o.status === "sent" || o.status === "pending") {
        var b = document.createElement("button");
        b.className = "btn ghost sm";
        b.type = "button";
        b.textContent = "إلغاء";
        b.addEventListener("click", function () { cancelOrder(o.id, b); });
        td6.appendChild(b);
      } else {
        td6.textContent = "—";
      }
      [td1, td2, td3, td4, td5, td6].forEach(function (td) { tr.appendChild(td); });
      tb.appendChild(tr);
    });
  }

  function watchOrders() {
    state.orders.forEach(function (o) {
      var prev = state.lastStatuses[o.id];
      if (prev && prev !== o.status) {
        if (o.status === "completed") pushNotif("انتهى طلبك #" + o.id + " بنجاح ✅", "ok");
        else if (o.status === "failed") pushNotif("تعذّر تنفيذ طلبك #" + o.id + " — رجع المبلغ لرصيدك", "bad");
        else if (o.status === "cancelled") pushNotif("تم إلغاء طلبك #" + o.id + " ورجع المبلغ", "");
      }
      state.lastStatuses[o.id] = o.status;
    });
  }

  function cancelOrder(id, btn) {
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    api("/api/orders/" + id + "/cancel", { method: "POST" }).then(function (j) {
      if (j && j.ok) {
        pushNotif("تم إلغاء الطلب #" + id + " ورجع " + money(j.refund) + " د.ع لرصيدك", "ok");
        loadOrders();
        loadMe();
      } else {
        pushNotif((j && j.error) || "تعذّر الإلغاء", "bad");
        if (btn) { btn.disabled = false; btn.textContent = "إلغاء"; }
      }
    });
  }

  // ===== الخدمات =====
  function loadServices() {
    return api("/api/services").then(function (j) {
      if (!j || !j.ok) return;
      state.services = j.services || [];
      state.fee = Number(j.fee) || 1000;
      var sel = $("#svcSelect");
      if (sel) {
        sel.innerHTML = "";
        state.services.forEach(function (s) {
          var o = document.createElement("option");
          o.value = s.id;
          o.textContent = s.name + " — " + money(s.price) + " د.ع لكل " + s.unit;
          sel.appendChild(o);
        });
      }
      updateTotal();
    });
  }

  function currentSvc() {
    var sel = $("#svcSelect");
    if (!sel) return null;
    var id = Number(sel.value);
    return state.services.filter(function (s) { return s.id === id; })[0] || null;
  }

  function updateTotal() {
    var svc = currentSvc();
    var qtyEl = $("#qty");
    var totalEl = $("#total");
    var hint = $("#svcHint");
    if (!svc) return;
    if (qtyEl) {
      qtyEl.min = svc.min;
      qtyEl.max = svc.max;
      if (!qtyEl.value || Number(qtyEl.value) < svc.min) qtyEl.value = svc.min;
    }
    var qty = Number(qtyEl && qtyEl.value) || svc.min;
    var base = Math.round(svc.price * qty / 1000);
    if (totalEl) totalEl.textContent = money(base + state.fee);
    if (hint) hint.textContent = "الكمية من " + ar(svc.min) + " إلى " + ar(svc.max) + " — السعر " + money(svc.price) + " د.ع لكل ١٠٠٠ " + svc.unit;
  }

  // ===== الربط =====
  function bind() {
    // تبويبات البوابة
    $$(".gate-tabs .tab").forEach(function (t) {
      t.addEventListener("click", function () { gateTab(t.getAttribute("data-tab")); });
    });

    // كابتشا جديدة
    var cr = $("#capRefresh");
    if (cr) cr.addEventListener("click", loadCaptcha);

    // دخول
    var lf = $("#loginForm");
    if (lf) lf.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#loginMsg");
      var fd = new FormData(lf);
      var email = String(fd.get("email") || "").trim();
      var pass = String(fd.get("password") || "");
      var ans = String(fd.get("captcha") || "").trim();
      if (!email || !pass) return msg(m, "اكتب البريد وكلمة المرور", "bad");
      if (!ans) return msg(m, "حل سؤال الكابتشا", "bad");
      msg(m, "جاري الدخول…");
      api("/api/login", {
        method: "POST",
        body: { email: email, password: pass, captcha_id: state.captcha ? state.captcha.id : "", captcha_answer: ans }
      }).then(function (j) {
        if (j && j.ok) {
          setSession(j.token, j.user);
          msg(m, "");
          lf.reset();
          showGate(false);
          paintUser();
          go("home");
          pushNotif("مرحباً بك " + (j.user.name || "") + " 👋", "ok");
        } else {
          msg(m, (j && j.error) || "تعذّر الدخول", "bad");
          loadCaptcha();
          if (j && j.need_otp) {
            state.pendingEmail = j.email || email;
            if ($("#otpEmail")) $("#otpEmail").textContent = state.pendingEmail;
            gateTab("otp");
          }
        }
      });
    });

    // إنشاء حساب
    var rf = $("#regForm");
    if (rf) rf.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#regMsg");
      var fd = new FormData(rf);
      var body = {
        username: String(fd.get("username") || "").trim(),
        name: String(fd.get("name") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        password: String(fd.get("password") || "")
      };
      if (!body.username || !body.name || !body.email || !body.password)
        return msg(m, "املأ كل الحقول", "bad");
      msg(m, "جاري إنشاء الحساب…");
      api("/api/register", { method: "POST", body: body }).then(function (j) {
        if (j && j.ok) {
          state.pendingEmail = j.email || body.email;
          if ($("#otpEmail")) $("#otpEmail").textContent = state.pendingEmail;
          msg(m, "");
          rf.reset();
          gateTab("otp");
          msg($("#otpMsg"), j.message || "أرسلنا كود التحقق إلى بريدك", j.mail === "sent" ? "ok" : "bad");
          if (j.dev_code) msg($("#otpMsg"), "كود التحقق: " + j.dev_code, "ok");
        } else {
          msg(m, (j && j.error) || "تعذّر إنشاء الحساب", "bad");
        }
      });
    });

    // كود التحقق
    var of = $("#otpForm");
    if (of) of.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#otpMsg");
      var code = String(new FormData(of).get("code") || "").trim();
      if (!/^\d{6}$/.test(code)) return msg(m, "الكود ٦ أرقام", "bad");
      msg(m, "جاري التحقق…");
      api("/api/register/verify", { method: "POST", body: { email: state.pendingEmail, code: code } }).then(function (j) {
        if (j && j.ok) {
          setSession(j.token, j.user);
          msg(m, "");
          of.reset();
          showGate(false);
          paintUser();
          go("home");
          pushNotif("تم تفعيل حسابك — أهلاً بك 🎉", "ok");
        } else {
          msg(m, (j && j.error) || "الكود غير صحيح", "bad");
        }
      });
    });

    var ors = $("#otpResend");
    if (ors) ors.addEventListener("click", function () {
      var m = $("#otpMsg");
      msg(m, "جاري الإرسال…");
      api("/api/otp/resend", { method: "POST", body: { email: state.pendingEmail, purpose: "register" } }).then(function (j) {
        msg(m, (j && j.message) || "أرسلنا كود جديد", j && j.ok ? "ok" : "bad");
        if (j && j.dev_code) msg(m, "كود التحقق: " + j.dev_code, "ok");
      });
    });

    // القائمة
    var mb = $("#menuBtn");
    if (mb) mb.addEventListener("click", function () {
      var sb = $("#sidebar");
      if (sb && sb.classList.contains("open")) closeMenu(); else openMenu();
    });
    var ov = $("#overlay");
    if (ov) ov.addEventListener("click", closeMenu);

    // الروابط
    document.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a[data-route]") : null;
      if (!a) return;
      e.preventDefault();
      go(a.getAttribute("data-route"));
    });

    // الجرس
    var bb = $("#bellBtn");
    if (bb) bb.addEventListener("click", function () {
      var p = $("#bellPanel");
      if (!p) return;
      p.hidden = !p.hidden;
      bb.setAttribute("aria-expanded", p.hidden ? "false" : "true");
      if (!p.hidden) renderNotifs();
    });
    var bc = $("#bellClear");
    if (bc) bc.addEventListener("click", function () {
      saveNotifs([]);
      renderNotifs();
    });

    // خروج
    ["#logoutBtn", "#logoutBtn2"].forEach(function (sel) {
      var lb = $(sel);
      if (!lb) return;
      lb.addEventListener("click", function () {
        api("/api/logout", { method: "POST" }).then(function () {
          setSession("", null);
          closeMenu();
          showGate(true);
          gateTab("login");
        });
      });
    });

    // اختيار خدمة من الجدول
    $$("tr[data-svc]").forEach(function (tr) {
      tr.addEventListener("click", function () {
        var id = Number(tr.getAttribute("data-svc"));
        var sel = $("#svcSelect");
        if (sel) { sel.value = String(id); updateTotal(); }
        $$("tr[data-svc]").forEach(function (r) { r.classList.remove("sel"); });
        tr.classList.add("sel");
        var form = $("#orderForm");
        if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    var sel = $("#svcSelect");
    if (sel) sel.addEventListener("change", updateTotal);
    var qty = $("#qty");
    if (qty) qty.addEventListener("input", updateTotal);

    // إرسال طلب
    var ofm = $("#orderForm");
    if (ofm) ofm.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#orderMsg");
      var fd = new FormData(ofm);
      var body = {
        service: Number(fd.get("service")),
        link: String(fd.get("link") || "").trim(),
        quantity: Number(fd.get("quantity"))
      };
      if (!body.link) return msg(m, "اكتب رابط الحساب أو المنشور", "bad");
      msg(m, "جاري إرسال الطلب…");
      api("/api/orders", { method: "POST", body: body }).then(function (j) {
        if (j && j.ok) {
          msg(m, "تم إرسال طلبك ✅", "ok");
          pushNotif("تم إرسال طلبك #" + (j.order ? j.order.id : "") + " — " + (j.order ? j.order.service : ""), "ok");
          ofm.reset();
          loadMe();
          loadOrders();
        } else {
          msg(m, (j && j.error) || "تعذّر إرسال الطلب", "bad");
          if (j && j.balance != null) { state.user = state.user || {}; state.user.balance = j.balance; paintUser(); }
        }
      });
    });

    // نسخ رقم البطاقة
    var cc = $("#copyCard");
    if (cc) cc.addEventListener("click", function () {
      var num = ($("#payCard") && $("#payCard").textContent) || "2884907540";
      if (navigator.clipboard) navigator.clipboard.writeText(num.trim());
      cc.textContent = "تم النسخ ✓";
      setTimeout(function () { cc.textContent = "نسخ الرقم"; }, 1800);
    });

    // حوالة سوبر كي
    var pf = $("#payForm");
    if (pf) pf.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#payMsg");
      var fd = new FormData(pf);
      var file = fd.get("image");
      if (!file || !file.size) return msg(m, "ارفع صورة التحويل", "bad");
      if (file.size > 1400000) return msg(m, "الصورة كبيرة — اختر صورة أصغر", "bad");
      msg(m, "جاري الإرسال…");
      var reader = new FileReader();
      reader.onload = function () {
        api("/api/pay-request", {
          method: "POST",
          body: {
            ref: String(fd.get("ref") || "").trim(),
            account: String(fd.get("account") || "").trim(),
            amount: Number(fd.get("amount")),
            image: String(reader.result || "")
          }
        }).then(function (j) {
          if (j && j.ok) {
            msg(m, j.message || "وصلت الحوالة — سيتم شحن حسابك خلال ٢٥ دقيقة إلى ساعة", "ok");
            pushNotif("وصلت حوالتك — سيتم شحن حسابك خلال ٢٥ دقيقة إلى ساعة", "ok");
            pf.reset();
          } else {
            msg(m, (j && j.error) || "تعذّر الإرسال", "bad");
          }
        });
      };
      reader.readAsDataURL(file);
    });

    // إعدادات: كود تغيير اسم المستخدم
    var uob = $("#userOtpBtn");
    if (uob) uob.addEventListener("click", function () {
      var m = $("#userMsg");
      msg(m, "جاري إرسال الكود…");
      api("/api/settings/otp", { method: "POST", body: { purpose: "username" } }).then(function (j) {
        msg(m, (j && j.message) || "أرسلنا الكود", j && j.ok ? "ok" : "bad");
        if (j && j.dev_code) msg(m, "كود التحقق: " + j.dev_code, "ok");
      });
    });

    // إعدادات: حفظ اسم المستخدم
    var uf = $("#userForm");
    if (uf) uf.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#userMsg");
      var fd = new FormData(uf);
      msg(m, "جاري الحفظ…");
      api("/api/settings/username", {
        method: "POST",
        body: { username: String(fd.get("username") || "").trim(), code: String(fd.get("code") || "").trim() }
      }).then(function (j) {
        if (j && j.ok) {
          msg(m, j.message || "تم تغيير اسم المستخدم", "ok");
          uf.reset();
          loadMe();
          pushNotif("تم تغيير اسم المستخدم إلى @" + j.username, "ok");
        } else {
          msg(m, (j && j.error) || "تعذّر الحفظ", "bad");
        }
      });
    });

    // إعدادات: كود تغيير كلمة المرور
    var pob = $("#passOtpBtn");
    if (pob) pob.addEventListener("click", function () {
      var m = $("#passMsg");
      msg(m, "جاري إرسال الكود…");
      api("/api/settings/otp", { method: "POST", body: { purpose: "password" } }).then(function (j) {
        msg(m, (j && j.message) || "أرسلنا الكود", j && j.ok ? "ok" : "bad");
        if (j && j.dev_code) msg(m, "كود التحقق: " + j.dev_code, "ok");
      });
    });

    // إعدادات: حفظ كلمة المرور
    var pfm = $("#passForm");
    if (pfm) pfm.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#passMsg");
      var fd = new FormData(pfm);
      msg(m, "جاري الحفظ…");
      api("/api/settings/password", {
        method: "POST",
        body: { code: String(fd.get("code") || "").trim(), password: String(fd.get("password") || "") }
      }).then(function (j) {
        if (j && j.ok) {
          msg(m, j.message || "تم تغيير كلمة المرور", "ok");
          pfm.reset();
          pushNotif("تم تغيير كلمة المرور", "ok");
        } else {
          msg(m, (j && j.error) || "تعذّر الحفظ", "bad");
        }
      });
    });
  }

  // ===== التشغيل =====
  function boot() {
    var y = $("#y");
    if (y) y.textContent = ar(new Date().getFullYear());
    bind();
    renderNotifs();
    checkStatus();
    loadServices();

    var hash = (location.hash || "").replace("#", "");
    go(ROUTES.indexOf(hash) >= 0 ? hash : "home");
    if (location.hash) history.replaceState(null, "", location.pathname);

    if (state.token) {
      loadMe().then(function (u) {
        if (u) { showGate(false); loadOrders(); syncNotifs(); }
        else { showGate(true); gateTab("login"); }
      });
    } else {
      showGate(true);
      gateTab("login");
    }

    // فحص دوري للطلبات والإشعارات
    setInterval(function () {
      if (!state.token) return;
      checkStatus();
      api("/api/orders").then(function (j) {
        if (j && j.ok) {
          state.orders = j.orders || [];
          paintOrders();
          watchOrders();
        }
      });
      api("/api/me").then(function (j) {
        if (j && j.ok) { state.user = j.user; paintUser(); }
      });
      syncNotifs();
    }, 20000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
