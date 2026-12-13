/* ==========================================================================
   Declan Court Partners — declancourtpartner.com
   Vanilla JS, no build step. The only network call is the booking form, which
   posts to EmailJS. The EmailJS IDs below are public by design: they ship in
   this file to every visitor. They are not secrets — do not treat them as such,
   and do not add an account token here.
   ========================================================================== */
(function () {
  "use strict";

  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------------------------- config */
  var CFG = {
    emailjs: {
      serviceId:  "service_i6lko81",
      templateId: "template_xrlkbd9",
      publicKey:  "iwUJBG5dpfHH0F0rF"
    },
    toEmail: "declancourtpartner@gmail.com",
    siteUrl: "https://declancourtpartner.com"
  };

  /* ---------------------------------------------------------------- toast */
  var region = document.createElement("div");
  region.className = "toast-region";
  region.style.cssText =
    "position:fixed;left:16px;bottom:16px;z-index:90;display:grid;gap:8px;max-width:340px";
  document.body.appendChild(region);

  function toast(msg, ms) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "background:#111827;color:#fff;font-size:13px;line-height:1.45;" +
      "padding:11px 15px;border-radius:10px;box-shadow:0 8px 24px rgb(0 0 0/.25);" +
      "animation:pop .18s ease";
    region.appendChild(t);
    setTimeout(function () {
      t.style.transition = "opacity .3s";
      t.style.opacity = "0";
      setTimeout(function () { t.remove(); }, 320);
    }, ms || 3600);
  }

  /* ------------------------------------- placeholder links say what's needed */
  $$("[data-ph]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      toast("Placeholder — needs: " + el.dataset.ph);
    });
  });

  /* ------------------------------------------------------- availability */
  /* Real diary, expressed as absences only. Every day runs 07:00–22:00 and every
     start time is open unless it is (a) sold, (b) inside a weekly block, or
     (c) on a day I am away. The page never enumerates free hours. */
  var RANGE_START = "2026-12-14";
  var RANGE_END   = "2027-01-05";
  var FIRST_HOUR  = 7;      /* first start time */
  var LAST_START  = 21;     /* last session runs 21:00–22:00 */
  var AWAY = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"];
  var BOOKED = {
    "2026-12-14": ["08:00"],
    "2026-12-17": ["08:00"]
  };
  /* recurring weekly blocks as [from, to) ranges — 6 = Saturday */
  var WEEKLY = { 6: [["12:00", "16:00"]] };

  function isoKey(dt) {
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") +
           "-" + String(dt.getDate()).padStart(2, "0");
  }
  function parseISO(str) {
    var p = str.split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12);
  }
  function startsIn(from, to) {
    var out = [];
    for (var h = Number(from.split(":")[0]); h < Number(to.split(":")[0]); h++) {
      out.push(String(h).padStart(2, "0") + ":00");
    }
    return out;
  }

  var DAYS = (function () {
    var hours = [];
    for (var h = FIRST_HOUR; h <= LAST_START; h++) hours.push(String(h).padStart(2, "0") + ":00");

    var out = [];
    var d = parseISO(RANGE_START);
    while (isoKey(d) <= RANGE_END) {
      var key = isoKey(d);
      var away = AWAY.indexOf(key) > -1;
      var sold = (BOOKED[key] || []).filter(function (h) { return hours.indexOf(h) > -1; });
      var ranges = (WEEKLY[d.getDay()] || []).map(function (r) { return r.slice(); });
      var taken = [];
      ranges.forEach(function (r) {
        startsIn(r[0], r[1]).forEach(function (h) {
          if (hours.indexOf(h) > -1 && taken.indexOf(h) < 0) taken.push(h);
        });
      });
      sold.forEach(function (h) { if (taken.indexOf(h) < 0) taken.push(h); });

      out.push({
        date: key,
        dow: new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(d),
        day: String(d.getDate()),
        month: new Intl.DateTimeFormat("en-GB", { month: "short" }).format(d),
        hours: hours,
        sold: sold,
        ranges: ranges,
        taken: taken,
        away: away,
        open: away ? [] : hours.filter(function (h) { return taken.indexOf(h) < 0; })
      });
      d.setDate(d.getDate() + 1);
    }
    return out;
  })();

  var selected = DAYS.filter(function (d) { return d.open.length; })[0].date;
  var strip = $("#daystrip");
  var dayBtn = $("#day-book");

  function prettyTime(hhmm) {
    var p = hhmm.split(":").map(Number);
    var h = p[0], m = p[1];
    var ap = h >= 12 ? "pm" : "am";
    return (h % 12 === 0 ? 12 : h % 12) + (m ? ":" + (m < 10 ? "0" + m : m) : "") + " " + ap;
  }
  function endOf(hhmm) {
    return String(Number(hhmm.split(":")[0]) + 1).padStart(2, "0") + ":00";
  }
  function longDate(str) {
    var p = str.split("-").map(Number);
    return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      .format(new Date(p[0], p[1] - 1, p[2], 12));
  }
  function joinList(list) {
    if (list.length === 1) return list[0];
    return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
  }

  /* Exactly two states, matching the two-item legend. A day with a spare hour is
     "Open" even if one hour is sold — what is taken is spelled out in the note
     underneath, not on the chip. */
  function statusOf(d) {
    return d.open.length ? "Open" : "Not available";
  }
  function daySentence(d) {
    if (d.away) return "I'm away that day \u2014 not in Hong Kong. Any other date on the strip is open.";
    var parts = [];
    if (d.sold.length) parts.push("Already booked: " + joinList(d.sold.map(prettyTime)) + ".");
    if (d.ranges.length) {
      parts.push("Not available " + d.ranges.map(function (r) {
        return prettyTime(r[0]) + " to " + prettyTime(r[1]);
      }).join(", ") + ".");
    }
    if (!parts.length) return "Nothing is booked on this day. Tell me when you would like to start.";
    return parts.join(" ") + (d.open.length ? " Every other hour is open." : " Nothing else is free that day.");
  }

  function renderStrip() {
    if (!strip) return;
    strip.innerHTML = "";
    DAYS.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "day-chip";
      if (!d.open.length) b.classList.add("is-full");
      if (d.date === selected) b.classList.add("is-selected");
      b.setAttribute("aria-pressed", String(d.date === selected));
      b.innerHTML =
        '<span class="chip-dow">' + d.dow + "</span>" +
        '<span class="chip-day">' + d.day + "</span>" +
        '<span class="chip-month">' + d.month + "</span>" +
        '<span class="chip-count">' + statusOf(d) + "</span>";
      b.addEventListener("click", function () { selected = d.date; renderStrip(); renderDay(); });
      strip.appendChild(b);
    });
  }

  function renderDay() {
    var d = DAYS.filter(function (x) { return x.date === selected; })[0];
    if (!d) return;
    $("#day-label").textContent = longDate(d.date);
    $("#day-meta").textContent = d.hours.length + " hours \u00b7 " +
      (d.away ? "away" : d.taken.length ? d.taken.length + " taken" : "nothing booked");
    $("#day-note").textContent = daySentence(d);
    if (dayBtn) {
      dayBtn.disabled = !d.open.length;
      dayBtn.textContent = d.away ? "Not available" : (d.open.length ? "Request this day" : "Not available");
    }
  }

  /* the headline claim: the next day that is actually open */
  (function () {
    var first = DAYS.filter(function (d) { return d.open.length; })[0];
    var el = $("#next-free");
    if (first && el) {
      el.innerHTML = "Next open: <strong>" + longDate(first.date) + ", " + prettyTime(first.open[0]) + "</strong>";
    }
  })();

  /* ------------------------------------------------------------ modal */
  var modal = $("#booking-modal");
  var form = $("#booking-form");
  var success = $("#booking-success");
  var submit = $("#bf-submit");
  var guardianBlock = $("#guardian-block");
  var lastFocus = null;
  var chosen = { date: DAYS.filter(function (d) { return d.open.length; })[0].date, time: null };

  /* The time control lists only the hours that are still open on the chosen
     day. Occupancy is expressed by omission, never by a green "available" chip. */
  function fillTimes(date, time) {
    var sel = $("#bf-time");
    if (!sel) return;
    var d = DAYS.filter(function (x) { return x.date === date; })[0];
    sel.innerHTML = "";
    if (!d) return;
    d.open.forEach(function (h) {
      var o = document.createElement("option");
      o.value = h;
      o.textContent = prettyTime(h) + " – " + prettyTime(endOf(h));
      sel.appendChild(o);
    });
    if (time && d.open.indexOf(time) > -1) sel.value = time;
  }

  function syncSummary() {
    var sel = $("#bf-time");
    if (!sel) return;
    /* the summary is the single source of truth for the chosen hour, so the
       submit handler never reads a stale or null time */
    chosen.time = sel.value || null;
    $("#slot-summary-when").textContent = longDate(chosen.date);
    if (!sel.value) {
      $("#slot-summary-meta").textContent = "No hour left on this day";
      return;
    }
    $("#slot-summary-meta").textContent =
      prettyTime(sel.value) + " – " + prettyTime(endOf(sel.value)) + " · 60 min · HKT";
  }

  function focusable() {
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])', modal)
      .filter(function (n) { return n.offsetParent !== null; });
  }

  function openBooking(date, time) {
    chosen = { date: date, time: time || null };
    lastFocus = document.activeElement;
    fillTimes(date, time);
    syncSummary();

    form.hidden = false;
    success.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    /* addressable, so returning from another page can reopen the form */
    if (history.replaceState) history.replaceState(null, "", "#booking");
    syncSubmit();
    var f = focusable()[0];
    if (f) f.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = "";
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (dayBtn) {
    dayBtn.addEventListener("click", function () { openBooking(selected, null); });
  }
  var timeSel = $("#bf-time");
  if (timeSel) {
    timeSel.addEventListener("change", function () {
      chosen.time = timeSel.value;
      syncSummary();
    });
  }

  $$("[data-open-booking]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openBooking(chosen.date, chosen.time);
    });
  });
  $$("[data-close-booking]").forEach(function (el) {
    el.addEventListener("click", closeModal);
  });

  document.addEventListener("keydown", function (e) {
    if (!modal || modal.hidden) return;
    if (e.key === "Escape") { closeModal(); return; }
    if (e.key !== "Tab") return;
    var items = focusable();
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ------------------------------------------------ draft persistence */
  /* The terms page opens in a new tab, but if someone navigates away and comes
     back to #booking their typing should survive. Kept in sessionStorage and
     discarded after two hours. */
  var DRAFT_KEY = "dcp-booking-draft";
  var DRAFT_TTL = 2 * 60 * 60 * 1000;

  function saveDraft() {
    if (!form || form.hidden) return;
    try {
      var data = {};
      $$("input, textarea, select", form).forEach(function (el) {
        if (!el.name || el.type === "checkbox" || el.type === "hidden") return;
        if (el.type === "radio") { if (el.checked) data[el.name] = el.value; return; }
        data[el.name] = el.value;
      });
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), chosen: chosen, data: data }));
    } catch (e) { /* private mode, quota — not worth surfacing */ }
  }

  function readDraft() {
    try {
      var raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.data || Date.now() - d.at > DRAFT_TTL) {
        sessionStorage.removeItem(DRAFT_KEY);
        return null;
      }
      return d;
    } catch (e) { return null; }
  }

  function clearDraft() {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }

  /* -------------------------------------------- guardian block on age */
  function ageBand() {
    var el = form && form.querySelector('input[name="agegroup"]:checked');
    return el ? el.value : "";
  }

  function syncGuardian() {
    var band = ageBand();
    /* every band except "18 or over" is a minor; nothing chosen = stay hidden */
    var isMinor = band !== "" && band !== "18 or over";
    if (guardianBlock) guardianBlock.hidden = !isMinor;
    ["#bf-guardian-name", "#bf-guardian-contact"].forEach(function (sel) {
      var el = $(sel);
      if (el) {
        el.required = !!isMinor;
        if (!isMinor) el.removeAttribute("aria-invalid");
      }
    });
  }

  /* ------------------------------------------------------- validation */
  function isValid() {
    if (!form.checkValidity()) return false;
    var terms = $("#bf-terms");
    if (!terms || !terms.checked) return false;
    return true;
  }

  function syncSubmit() {
    if (!submit) return;
    submit.disabled = !isValid();
    // mark invalid fields the user has actually filled in
    $$("input, select, textarea", form).forEach(function (el) {
      if (!el.willValidate) return;
      var touched = el.value !== "";
      el.setAttribute("aria-invalid", touched && !el.checkValidity() ? "true" : "false");
    });
  }

  if (form) {
    form.addEventListener("input", function () { syncGuardian(); syncSubmit(); saveDraft(); });
    form.addEventListener("change", function () { syncGuardian(); syncSubmit(); saveDraft(); });
    syncSubmit();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isValid()) {
        var bad = form.querySelector(":invalid");
        if (bad) bad.focus();
        return;
      }
      /* honeypot: a real person never fills a hidden field */
      var trap = $("#bf-website");
      if (trap && trap.value) { return; }

      var player = $("#bf-player").value.trim();
      var band   = ageBand();
      var gName  = $("#bf-guardian-name").value.trim();
      var gCont  = $("#bf-guardian-contact").value.trim();
      var email  = $("#bf-email").value.trim();
      var phone  = $("#bf-phone").value.trim();
      var venue  = $("#bf-venue").value.trim();
      var notes  = $("#bf-notes").value.trim();
      var start  = ($("#bf-time") || {}).value || "";
      var when   = longDate(chosen.date) + (start ? ", " + prettyTime(start) + "–" + prettyTime(endOf(start)) : "");

      var message = [
        "New booking request",
        "",
        "Player: " + player,
        "Age group: " + (band || "-"),
        "Email: " + email,
        "Phone: " + (phone || "-"),
        "Venue: " + (venue || "-"),
        "Session: " + when + " HKT",
        "Rate: HKD 400",
        "Guardian: " + (gName ? gName + " / " + (gCont || "-") : "-"),
        "",
        "Notes: " + (notes || "-")
      ].join("\n");

      var params = {
        message: message,
        to_email: CFG.toEmail,
        from_name: player,
        reply_to: email,
        phone: phone,
        player: player,
        agegroup: band,
        venue: venue,
        preferred_date: chosen.date,
        preferred_time: start,
        slot_datetime: chosen.date + " " + start + " HKT",
        notes: notes,
        guardian_name: gName,
        guardian_contact: gCont
      };

      var errEl = $("#bf-error");
      if (errEl) { errEl.hidden = true; errEl.textContent = ""; }
      submit.disabled = true;
      submit.textContent = "Sending…";

      fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: CFG.emailjs.serviceId,
          template_id: CFG.emailjs.templateId,
          user_id: CFG.emailjs.publicKey,
          template_params: params
        })
      })
        .then(function (res) {
          if (!res.ok) { throw new Error("EmailJS " + res.status); }
          form.hidden = true;
          success.hidden = false;
          clearDraft();
          $("#success-when").textContent = when;
          $("#success-meta").textContent =
            player + (band ? " · " + band : "") + " · HKD 400" +
            (gName ? " · guardian: " + gName : "");
          var f = focusable()[0];
          if (f) f.focus();
        })
        .catch(function (err) {
          console.error("Booking send failed:", err);
          if (errEl) {
            errEl.hidden = false;
            errEl.innerHTML = "That didn't send. Please try again, or email " +
              '<a href="mailto:' + CFG.toEmail + '">' + CFG.toEmail + "</a>.";
          }
        })
        .finally(function () {
          submit.textContent = "Confirm this time";
          syncSubmit();
        });
    });
  }

  /* ------------------------------------------------------------- boot */
  renderStrip();
  renderDay();

  /* arriving back at #booking (e.g. closing the terms tab): restore the form */
  if (location.hash === "#booking" && form) {
    var draft = readDraft();
    /* open the form either way — with a draft it comes back filled in */
    openBooking(draft ? draft.chosen.date : chosen.date,
                draft ? draft.chosen.time : chosen.time);
    if (draft) {
      Object.keys(draft.data).forEach(function (k) {
        $$('[name="' + k + '"]', form).forEach(function (el) {
          if (el.type === "radio") el.checked = (el.value === draft.data[k]);
          else el.value = draft.data[k];
        });
      });
    }
    syncGuardian();
    syncSubmit();
  }
  var y = $("#year");
  if (y) y.textContent = String(new Date().getFullYear());

  /* reveal */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-visible");
        io.unobserve(en.target);
      });
    }, { rootMargin:"0px 0px -8% 0px", threshold:.08 });
    $$(".card, .video-figure, .about-box, .cta-band, .quote, .scheduler, .section-title, .faq details")
      .forEach(function (el, i) {
        el.classList.add("reveal");
        el.style.transitionDelay = (i % 4) * 60 + "ms";
        io.observe(el);
      });
  }
})();

/* --------------------------------------------------- hero photo cycle */
(function () {
  var root = document.querySelector("[data-cycle]");
  if (!root) return;
  var slides = Array.prototype.slice.call(root.querySelectorAll(".hero-slide"));
  var dots   = Array.prototype.slice.call(root.querySelectorAll(".hero-dot"));
  var out    = root.querySelector("[data-caption-out]");
  var i = 0, timer = null;
  /* ?motion=1 forces animation on even when the OS asks for reduced motion,
     so the design can be reviewed without changing a system setting */
  var forceMotion = /[?&]motion=1\b/.test(location.search);
  var reduce = !forceMotion &&
               window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function show(n) {
    i = (n + slides.length) % slides.length;
    slides.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
    dots.forEach(function (d, k) {
      d.classList.toggle("is-active", k === i);
      d.setAttribute("aria-pressed", k === i ? "true" : "false");
    });
    if (out) out.textContent = slides[i].getAttribute("data-caption") || "";
  }
  function stop()  { if (timer) { clearInterval(timer); timer = null; } }
  function start() { if (reduce) return; stop(); timer = setInterval(function () { show(i + 1); }, 2000); }

  dots.forEach(function (d, k) {
    d.addEventListener("click", function () { show(k); start(); });
  });
  root.addEventListener("mouseenter", stop);
  root.addEventListener("mouseleave", start);
  root.addEventListener("focusin", stop);
  root.addEventListener("focusout", start);

  show(0);
  start();
})();

/* --------------------------------------- background video sections */
(function () {
  var vids = Array.prototype.slice.call(document.querySelectorAll("[data-bg-video]"));
  if (!vids.length) return;

  var forceMotion = /[?&]motion=1\b/.test(location.search);
  var reduce = !forceMotion &&
               window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = window.matchMedia("(max-width: 767px)").matches;

  // Poster stays on mobile and for reduced-motion users: no video download
  if (reduce || narrow) {
    vids.forEach(function (v) { v.style.display = "none"; });
    return;
  }

  var io = ("IntersectionObserver" in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var v = e.target;
          if (e.isIntersecting) { var q = v.play(); if (q && q.catch) q.catch(function () {}); }
          else { v.pause(); }
        });
      }, { threshold: 0.05 })
    : null;

  vids.forEach(function (v) {
    var src = v.querySelector("source[data-src]");
    if (src) { src.src = src.getAttribute("data-src"); v.load(); }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
    if (io) io.observe(v);
  });
})();
