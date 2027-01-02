/* CodeGuru Xtreme — learning platform logic (hub + lesson runner) */
(function () {
  "use strict";

  var KEY = "cgx-progress-v1";
  var course = window.CGX_COURSE || { units: [] };

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { done: [], xp: 0 }; }
    catch (e) { return { done: [], xp: 0 }; }
  }
  function write(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function flatLessons() {
    var out = [];
    course.units.forEach(function (u) {
      u.lessons.forEach(function (l) { out.push({ unit: u, lesson: l }); });
    });
    return out;
  }

  /* ================= HUB ================= */
  var pathEl = document.querySelector("[data-path]");
  if (pathEl) {
    var state = read();
    var done = state.done || [];
    var all = flatLessons();
    var total = all.length;
    var doneCount = all.filter(function (x) { return done.indexOf(x.lesson.id) > -1; }).length;

    var ring = document.querySelector("[data-ring]");
    if (ring) {
      ring.style.setProperty("--p", total ? Math.round((doneCount / total) * 100) : 0);
      var n = ring.querySelector(".ring__n");
      if (n) n.innerHTML = Math.round((doneCount / total) * 100) + "%<small>הושלם</small>";
    }
    var countEl = document.querySelector("[data-count-done]");
    if (countEl) countEl.textContent = doneCount + " מתוך " + total + " שיעורים";
    var xpEl = document.querySelector("[data-xp]");
    if (xpEl) xpEl.textContent = state.xp || 0;

    var next = all.filter(function (x) { return done.indexOf(x.lesson.id) === -1; })[0] || all[0];
    var resume = document.querySelector("[data-resume]");
    if (resume && next) {
      resume.href = "lesson.html?l=" + next.lesson.id;
      resume.textContent = done.length ? "ממשיכים מ: " + next.lesson.title : "מתחילים את השיעור הראשון";
    }

    course.units.forEach(function (u, ui) {
      var unitDone = u.lessons.every(function (l) { return done.indexOf(l.id) > -1; });
      var open = !unitDone && u.lessons.some(function (l) { return done.indexOf(l.id) > -1; }) || ui === 0;

      var el = document.createElement("section");
      el.className = "unit" + (unitDone ? " is-done" : "") + (open ? " is-open" : "");
      el.id = u.id;

      var head = document.createElement("button");
      head.className = "unit__head";
      head.setAttribute("aria-expanded", open ? "true" : "false");
      head.innerHTML =
        '<span class="unit__badge">' + u.n + "</span>" +
        '<span class="unit__t"><b>' + u.title + "</b><span>" + u.sub + "</span></span>" +
        '<span class="unit__meta">' + u.lessons.length + " שיעורים · " +
        u.lessons.reduce(function (a, l) { return a + (l.min || 4); }, 0) + " דק׳</span>";

      var body = document.createElement("div");
      body.className = "unit__body";
      var list = document.createElement("div");
      list.className = "lessons";

      u.lessons.forEach(function (l, li) {
        var isDone = done.indexOf(l.id) > -1;
        var a = document.createElement("a");
        a.className = "lesson" + (isDone ? " is-done" : "");
        a.href = "lesson.html?l=" + l.id;
        a.innerHTML =
          '<span class="lesson__dot">' + (isDone ? "✓" : li + 1) + "</span>" +
          '<span class="lesson__t"><b>' + l.title + "</b><span>" + (l.min || 4) + " דק׳ · " + l.steps.length + " צעדים</span></span>" +
          '<span class="lesson__go">' + (isDone ? "חזרה" : "התחלה") + " ←</span>";
        list.appendChild(a);
      });

      body.appendChild(list);
      el.appendChild(head);
      el.appendChild(body);
      head.addEventListener("click", function () {
        var isOpen = el.classList.toggle("is-open");
        head.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
      pathEl.appendChild(el);
    });
  }

  /* ================= LESSON RUNNER ================= */
  var root = document.querySelector("[data-lesson]");
  if (!root) return;

  var allLessons = flatLessons();
  var params = new URLSearchParams(location.search);
  var id = params.get("l") || (allLessons[0] && allLessons[0].lesson.id);
  var idx = allLessons.findIndex(function (x) { return x.lesson.id === id; });
  if (idx < 0) idx = 0;
  var entry = allLessons[idx];
  if (!entry) return;

  var state = read();
  var step = 0;
  var stepDone = false;
  var primaryAction = function () { go(1); };

  var barFill = document.querySelector("[data-bar]");
  var xpEl = document.querySelector("[data-lesson-xp]");
  var stage = document.querySelector("[data-stage]");
  var nextBtn = document.querySelector("[data-next]");
  var hint = document.querySelector("[data-hint]");
  var backBtn = document.querySelector("[data-back]");

  document.title = entry.lesson.title + " · קודגורו";

  function setXp() {
    if (xpEl) xpEl.textContent = (state.xp || 0) + " XP";
  }
  setXp();

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderProgress() {
    var p = Math.round((step / entry.lesson.steps.length) * 100);
    if (barFill) barFill.style.width = p + "%";
  }

  function render() {
    var s = entry.lesson.steps[step];
    stepDone = false;
    primaryAction = function () { go(1); };
    renderProgress();
    if (backBtn) backBtn.disabled = step === 0;
    if (hint) hint.textContent = "שיעור " + (step + 1) + " מתוך " + entry.lesson.steps.length;
    if (nextBtn) {
      nextBtn.disabled = true;
      nextBtn.textContent = s.t === "concept" ? "המשך" : "בדיקה";
    }
    stage.innerHTML = "";

    if (s.t === "concept") {
      var wrap = document.createElement("div");
      wrap.className = "step-h";
      wrap.innerHTML =
        '<p class="step-h__kind">' + (s.kind || "רעיון") + "</p>" +
        "<h1>" + s.h + "</h1>";
      (s.p || []).forEach(function (t) {
        var p = document.createElement("p");
        p.className = "step-p";
        p.innerHTML = t;
        wrap.appendChild(p);
      });
      if (s.code) {
        var pre = document.createElement("pre");
        pre.className = "code";
        pre.innerHTML = highlight(s.code);
        wrap.appendChild(pre);
      }
      if (s.note) {
        var note = document.createElement("div");
        note.className = "note";
        note.innerHTML = "<b>שים לב:</b> " + s.note;
        wrap.appendChild(note);
      }
      stage.appendChild(wrap);
      stepDone = true;
      primaryAction = function () { go(1); };
      if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = "המשך"; }
      return;
    }

    if (s.t === "quiz") {
      var q = document.createElement("div");
      q.className = "step-h";
      q.innerHTML = '<p class="step-h__kind">שאלה</p><h1>' + s.q + "</h1>";
      var opts = document.createElement("div");
      opts.className = "opts";
      var keys = ["א", "ב", "ג", "ד"];
      var answered = false;
      s.a.forEach(function (txt, i) {
        var b = document.createElement("button");
        b.className = "opt";
        b.innerHTML = '<span class="opt__k">' + keys[i] + "</span><span>" + txt + "</span>";
        b.addEventListener("click", function () {
          if (answered) return;
          if (i === s.c) {
            answered = true;
            b.classList.add("is-right");
            opts.querySelectorAll(".opt").forEach(function (o, oi) {
              o.disabled = true;
              if (oi !== s.c) o.classList.add("is-faded");
            });
            showFeedback(true, s.why);
            stepDone = true;
            primaryAction = function () { go(1); };
            if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = "המשך"; }
          } else {
            b.classList.add("is-wrong");
            b.disabled = true;
            showFeedback(false, "לא בדיוק. נסו שוב, או קראו את ההסבר שיופיע כשתשיבו נכון.");
          }
        });
        opts.appendChild(b);
      });
      q.appendChild(opts);
      stage.appendChild(q);
      return;
    }

    if (s.t === "video") {
      var v = document.createElement("div");
      v.className = "step-h";
      v.innerHTML = '<p class="step-h__kind">קטע מההדרכה</p><h1>' + (s.h || "מההדרכה של צוות התחרות") + "</h1>" +
        (s.p ? s.p.map(function (t) { return '<p class="step-p">' + t + "</p>"; }).join("") : "");
      var box = document.createElement("div");
      box.style.cssText = "margin-top:18px;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#000";
      box.innerHTML = '<video controls preload="none" playsinline poster="' + s.poster + '" style="width:100%;display:block">' +
        '<source src="' + s.src + '" type="video/mp4"></video>';
      v.appendChild(box);
      if (s.cap) {
        var cap = document.createElement("p");
        cap.className = "small mono";
        cap.style.marginTop = "10px";
        cap.textContent = s.cap;
        v.appendChild(cap);
      }
      stage.appendChild(v);
      stepDone = true;
      primaryAction = function () { go(1); };
      if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = "המשך"; }
      return;
    }

    if (s.t === "fill") {
      var f = document.createElement("div");
      f.className = "step-h";
      f.innerHTML = '<p class="step-h__kind">תרגיל</p><h1>' + s.q + "</h1>";
      if (s.code) {
        var c = document.createElement("pre");
        c.className = "code";
        c.innerHTML = highlight(s.code);
        f.appendChild(c);
      }
      var box = document.createElement("div");
      box.className = "fillbox";
      var inp = document.createElement("input");
      inp.type = "text";
      inp.autocomplete = "off";
      inp.setAttribute("aria-label", "התשובה שלך");
      inp.placeholder = "התשובה";
      box.appendChild(inp);
      f.appendChild(box);
      stage.appendChild(f);

      function check() {
        var val = inp.value.trim().toLowerCase().replace(/\s+/g, "");
        var ok = (s.a || []).some(function (a) { return a.toLowerCase().replace(/\s+/g, "") === val; });
        if (ok) {
          stepDone = true;
          showFeedback(true, s.why);
          inp.disabled = true;
          primaryAction = function () { go(1); };
          if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = "המשך"; }
        } else {
          showFeedback(false, "עוד לא. נסו שוב.");
        }
      }
      primaryAction = function () {
        if (!stepDone) { check(); return; }
        go(1);
      };
      if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = "בדיקה"; }
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") check(); });
      setTimeout(function () { inp.focus(); }, 60);
      return;
    }
  }

  function highlight(code) {
    return esc(code)
      .replace(/(;[^\n]*)/g, '<span class="cm">$1</span>')
      .replace(/\b(mov|add|sub|inc|dec|cmp|jmp|je|jne|jb|ja|loop|rep|stosw|stosb|movsw|movsb|push|pop|xchg|int|org|db|dw|END|IDEAL|model|CODESEG|start|call|cld|std|wait|ret)\b/gi,
        function (m) { return '<span class="op">' + m + "</span>"; })
      .replace(/\b(ax|bx|cx|dx|si|di|bp|sp|al|ah|bl|bh|cl|ch|dl|dh|ds|es|cs|ss)\b/gi,
        function (m) { return '<span class="rg">' + m + "</span>"; })
      .replace(/\b(0x[0-9a-fA-F]+|[0-9a-fA-F]{2,4}h)\b/g, function (m) { return '<span class="nm">' + m + "</span>"; });
  }

  var fb = null;
  function showFeedback(ok, text) {
    if (!fb) {
      fb = document.createElement("div");
      fb.className = "feedback";
      stage.appendChild(fb);
    }
    fb.className = "feedback show " + (ok ? "feedback--ok" : "feedback--no");
    fb.innerHTML = "<b>" + (ok ? "נכון." : "כמעט.") + "</b><p>" + text + "</p>";
    fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function go(dir) {
    if (dir > 0 && !stepDone) return;
    fb = null;
    step += dir;
    if (step >= entry.lesson.steps.length) { finish(); return; }
    if (step < 0) step = 0;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function finish() {
    if (barFill) barFill.style.width = "100%";
    var st = read();
    if (st.done.indexOf(entry.lesson.id) === -1) {
      st.done.push(entry.lesson.id);
      st.xp = (st.xp || 0) + 20 + entry.lesson.steps.length * 5;
      write(st);
    }
    state = st;
    setXp();
    var nextEntry = allLessons[idx + 1];
    var unitLeft = entry.unit.lessons.filter(function (l) { return st.done.indexOf(l.id) === -1; }).length;
    stage.innerHTML =
      '<div class="done-wrap">' +
        '<div class="done-badge">✓</div>' +
        '<h1 class="h2">שיעור הושלם</h1>' +
        "<p class='step-p'>" + entry.lesson.title + "</p>" +
        '<p class="small">+' + (20 + entry.lesson.steps.length * 5) + " XP · " +
          (unitLeft === 0 ? "היחידה הזו הושלמה" : unitLeft + " שיעורים נשארו ביחידה") + "</p>" +
        '<div class="hero__cta" style="justify-content:center">' +
          (nextEntry
            ? '<a class="btn btn--green" href="lesson.html?l=' + nextEntry.lesson.id + '">לשיעור הבא: ' + nextEntry.lesson.title + ' <span class="btn__arrow">→</span></a>'
            : '<a class="btn btn--green" href="../">חזרה למסלול <span class="btn__arrow">→</span></a>') +
          '<a class="btn btn--ghost" href="./">לכל היחידות</a>' +
        "</div>" +
      "</div>";
    if (nextBtn) { nextBtn.textContent = "סיום"; nextBtn.disabled = true; }
    if (hint) hint.textContent = "הושלם";
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () { primaryAction(); });
  }
  if (backBtn) backBtn.addEventListener("click", function () { go(-1); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && nextBtn && !nextBtn.disabled && document.activeElement.tagName !== "INPUT") nextBtn.click();
  });

  render();
})();
