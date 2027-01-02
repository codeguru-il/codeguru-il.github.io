/* CodeGuru — site interactions. No dependencies. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- sticky nav + scroll progress ---------- */
  var nav = document.querySelector(".nav");
  var bar = document.querySelector(".progress");
  function onScroll() {
    var y = window.scrollY || 0;
    if (nav) nav.classList.toggle("is-stuck", y > 12);
    if (bar) {
      var h = document.body.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, y / h) : 0) + ")";
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- mobile sheet ---------- */
  var burger = document.querySelector(".nav__burger");
  var sheet = document.querySelector(".sheet");
  var closeBtn = document.querySelector(".sheet__close");
  function toggleSheet(open) {
    if (!sheet) return;
    sheet.classList.toggle("is-open", open);
    sheet.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.style.overflow = open ? "hidden" : "";
  }
  if (burger) burger.addEventListener("click", function () { toggleSheet(true); });
  if (closeBtn) closeBtn.addEventListener("click", function () { toggleSheet(false); });
  if (sheet) sheet.addEventListener("click", function (e) {
    if (e.target.closest("a")) toggleSheet(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") toggleSheet(false);
  });

  /* ---------- reveal on scroll ---------- */
  var revealables = document.querySelectorAll("[data-reveal]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealables.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });
    revealables.forEach(function (el) { io.observe(el); });
    // fail-safe: never leave content hidden if the observer does not fire
    setTimeout(function () {
      document.querySelectorAll("[data-reveal]:not(.in)").forEach(function (el) { el.classList.add("in"); });
    }, 2500);
  }

  /* ---------- count-up stats ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = (el.getAttribute("data-dec") || "0") | 0;
    var dur = 1100, t0 = performance.now();
    function frame(t) {
      var p = Math.min(1, (t - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = target.toFixed(dec);
    }
    if (reduce) { el.textContent = target.toFixed(dec); return; }
    requestAnimationFrame(frame);
  }
  var counters = document.querySelectorAll("[data-count]");
  if (counters.length) {
    if (!("IntersectionObserver" in window)) counters.forEach(countUp);
    else {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); }
        });
      }, { threshold: 0.4 });
      counters.forEach(function (c) { cio.observe(c); });
    }
  }

  /* ---------- card spotlight + tilt ---------- */
  document.querySelectorAll(".card").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
      card.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
    });
  });
  if (!reduce && window.matchMedia("(hover:hover)").matches) {
    document.querySelectorAll("[data-tilt]").forEach(function (el) {
      var max = parseFloat(el.getAttribute("data-tilt")) || 6;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "rotateX(" + (-py * max) + "deg) rotateY(" + (px * max) + "deg)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------- lazy video ---------- */
  document.querySelectorAll("[data-video]").forEach(function (wrap) {
    var cover = wrap.querySelector(".video-cover");
    var video = wrap.querySelector("video");
    if (!video) return;
    function play() {
      if (cover) cover.classList.add("is-hidden");
      video.controls = true;
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    }
    if (cover) cover.addEventListener("click", play);
    video.addEventListener("click", function () {
      if (video.paused) play();
    });
  });

  /* ---------- hero asm typing ---------- */
  var typing = document.querySelector("[data-type]");
  if (typing && !reduce) {
    var lines = JSON.parse(typing.getAttribute("data-type"));
    var out = "";
    var li = 0, ci = 0;
    typing.textContent = "";
    var cursor = document.createElement("span");
    cursor.className = "cur";
    cursor.textContent = "\u00a0";
    function tick() {
      if (li >= lines.length) {
        setTimeout(function () {
          typing.textContent = "";
          li = 0; ci = 0; out = "";
          tick();
        }, 5200);
        return;
      }
      var line = lines[li];
      ci++;
      out = lines.slice(0, li).join("\n") + (li ? "\n" : "") + line.slice(0, ci);
      typing.textContent = out;
      typing.appendChild(cursor);
      if (ci >= line.length) { li++; ci = 0; setTimeout(tick, 190); }
      else setTimeout(tick, 16);
    }
    tick();
  }

  /* ---------- active nav link ---------- */
  var path = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav__links a, .sheet__links a").forEach(function (a) {
    var href = a.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#" || href.indexOf("http") === 0) return;
    var norm = href.replace(/index\.html$/, "");
    if (norm !== "/" && path.indexOf(norm) === 0) a.classList.add("is-active");
  });

  /* ---------- year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
