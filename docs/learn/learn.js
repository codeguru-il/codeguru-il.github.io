/* CodeGuru Xtreme — learning platform runtime.
   Reads COURSE from course.js, keeps progress in localStorage. No dependencies. */
(function () {
    "use strict";

    var STORAGE_KEY = "cgx-learn-v1";
    var XP_PER_LESSON = 40;
    var XP_PER_CORRECT = 10;

    function loadState() {
        try {
            var raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return { completed: {}, xp: 0 };
            var parsed = JSON.parse(raw);
            return {
                completed: parsed && typeof parsed.completed === "object" ? parsed.completed : {},
                xp: typeof parsed.xp === "number" ? parsed.xp : 0,
            };
        } catch (err) {
            return { completed: {}, xp: 0 };
        }
    }

    function saveState(state) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            /* private mode: progress simply does not persist */
        }
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function highlightAsm(code) {
        var html = escapeHtml(code);
        // comments (everything after a semicolon on a line)
        html = html.replace(/(;[^\n]*)/g, '<span class="tok-comment">$1</span>');
        // numbers: decimal and 0x / h suffixed
        html = html.replace(/\b(0[xX][0-9a-fA-F]+|[0-9]+[hH]?)\b(?![^<]*<\/span>)/g, '<span class="tok-num">$1</span>');
        // mnemonics at line starts
        html = html.replace(
            /(^|\n)(\s*)([a-z]{2,6})\b/g,
            function (match, nl, space, word) {
                return nl + space + '<span class="tok-op">' + word + "</span>";
            }
        );
        return html;
    }

    function lessonUrl(id) {
        return "lesson.html?id=" + encodeURIComponent(id);
    }

    /* ------------------------------------------------------------------ hub */
    function renderHub() {
        var state = loadState();
        var path = document.getElementById("path");
        if (!path) return;

        var doneCount = 0;
        var nextId = COURSE.lessons[0].id;

        path.innerHTML = "";
        COURSE.lessons.forEach(function (lesson, index) {
            var done = Object.prototype.hasOwnProperty.call(state.completed, lesson.id);
            if (done) doneCount += 1;
            else if (nextId === COURSE.lessons[0].id && doneCount === index) nextId = lesson.id;

            var link = document.createElement("a");
            link.className = "module" + (done ? " is-done" : "");
            link.href = lessonUrl(lesson.id);
            link.setAttribute("data-reveal", String(Math.min(index * 40, 200)));
            link.innerHTML =
                '<span class="module__num">' + String(index + 1).padStart(2, "0") + "</span>" +
                '<span class="module__body"><h3>' + escapeHtml(lesson.title) + "</h3>" +
                '<span class="module__meta"><span>' + escapeHtml(lesson.tag) + "</span><span>" + lesson.minutes + " דק׳</span></span></span>" +
                '<span class="module__status">' + (done ? "הושלם ✓" : "מתחילים") + "</span>";
            path.appendChild(link);
        });

        var total = COURSE.lessons.length;
        var percent = Math.round((doneCount / total) * 100);
        var ring = document.getElementById("ring");
        var ringValue = document.getElementById("ring-value");
        if (ring) ring.style.setProperty("--p", String(percent));
        if (ringValue) ringValue.textContent = percent + "%";

        var xp = document.getElementById("xp-value");
        if (xp) xp.textContent = String(state.xp);

        var summary = document.getElementById("path-summary");
        if (summary) summary.textContent = doneCount + " / " + total + " שיעורים";

        var continueBtn = document.getElementById("continue-btn");
        if (continueBtn) {
            if (doneCount === total) {
                continueBtn.textContent = "לחזרה על השיעור הראשון";
                continueBtn.href = lessonUrl(COURSE.lessons[0].id);
            } else {
                var nextLesson = COURSE.lessons.filter(function (l) {
                    return !Object.prototype.hasOwnProperty.call(state.completed, l.id);
                })[0];
                continueBtn.textContent = "ממשיכים: " + nextLesson.title;
                continueBtn.href = lessonUrl(nextLesson.id);
            }
        }

        // reveal (the hub is rendered after DOMContentLoaded)
        var nodes = document.querySelectorAll("[data-reveal]");
        if (!("IntersectionObserver" in window)) {
            nodes.forEach(function (n) { n.classList.add("is-visible"); });
        } else {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    var el = entry.target;
                    window.setTimeout(function () { el.classList.add("is-visible"); },
                        Number(el.getAttribute("data-reveal")) || 0);
                    io.unobserve(el);
                });
            }, { threshold: 0.1 });
            nodes.forEach(function (n) { io.observe(n); });
        }
    }

    /* --------------------------------------------------------------- lesson */
    function renderLesson() {
        var params = new URLSearchParams(window.location.search);
        var id = params.get("id") || COURSE.lessons[0].id;
        var index = COURSE.lessons.findIndex(function (l) { return l.id === id; });
        if (index === -1) index = 0;
        var lesson = COURSE.lessons[index];
        var state = loadState();

        document.title = lesson.title + " · מסלול הלמידה — קודגורו אקסטרים";
        document.getElementById("lesson-title").textContent = lesson.title;
        document.getElementById("lesson-tag").textContent = lesson.tag;
        document.getElementById("lesson-time").textContent = lesson.minutes + " דק׳";
        document.getElementById("lesson-index").textContent =
            "שיעור " + (index + 1) + " מתוך " + COURSE.lessons.length;

        var body = document.getElementById("lesson-body");
        var html = '<p class="lede">' + escapeHtml(lesson.intro) + "</p>";

        lesson.blocks.forEach(function (block) {
            if (block.type === "p") {
                html += "<p>" + escapeHtml(block.text) + "</p>";
            } else if (block.type === "list") {
                html += "<ul>" + block.items.map(function (item) {
                    return "<li>" + escapeHtml(item) + "</li>";
                }).join("") + "</ul>";
            } else if (block.type === "note") {
                html += '<div class="note">' + escapeHtml(block.text) + "</div>";
            } else if (block.type === "code") {
                html +=
                    '<div class="code">' +
                    (block.caption ? '<div class="code__cap">' + escapeHtml(block.caption) + "</div>" : "") +
                    "<pre><code>" + highlightAsm(block.code) + "</code></pre></div>";
            }
        });

        // quiz
        html += '<section class="quiz" id="quiz"><h2>מבחן קצר</h2>';
        lesson.quiz.forEach(function (question, qIndex) {
            html +=
                '<div class="question" data-question="' + qIndex + '">' +
                '<div class="question__text">' + (qIndex + 1) + ". " + escapeHtml(question.q) + "</div>" +
                '<div class="options">' +
                question.options.map(function (option, oIndex) {
                    return (
                        '<label class="option" data-option="' + oIndex + '">' +
                        '<input type="radio" name="q' + qIndex + '" value="' + oIndex + '">' +
                        "<span>" + escapeHtml(option) + "</span></label>"
                    );
                }).join("") +
                "</div>" +
                '<div class="feedback" data-feedback="' + qIndex + '"></div>' +
                "</div>";
        });
        html +=
            '<div class="quiz__actions">' +
            '<button class="btn" type="button" id="check-answers">בדיקת תשובות</button>' +
            '<span class="quiz__score" id="quiz-score"></span>' +
            "</div></section>";

        body.innerHTML = html;

        // aside: lesson list
        var aside = document.getElementById("aside-list");
        COURSE.lessons.forEach(function (item, itemIndex) {
            var li = document.createElement("li");
            if (itemIndex === index) li.className = "is-current";
            li.innerHTML = '<a href="' + lessonUrl(item.id) + '">' + escapeHtml(item.title) + "</a>";
            aside.appendChild(li);
        });

        // aside: links
        var links = document.getElementById("lesson-links");
        (lesson.links || []).forEach(function (link, i) {
            var a = document.createElement("a");
            a.href = link.href;
            a.textContent = link.label;
            a.style.display = "block";
            a.style.marginBottom = "0.45rem";
            if (/^https?:/.test(link.href)) {
                a.target = "_blank";
                a.rel = "noopener";
            }
            links.appendChild(a);
        });

        renderAsideProgress(state);

        // quiz checking
        var checked = false;
        document.getElementById("check-answers").addEventListener("click", function () {
            var score = 0;
            var unanswered = 0;
            lesson.quiz.forEach(function (question, qIndex) {
                var selected = document.querySelector('input[name="q' + qIndex + '"]:checked');
                var feedback = document.querySelector('[data-feedback="' + qIndex + '"]');
                var options = document.querySelectorAll('[data-question="' + qIndex + '"] .option');
                options.forEach(function (option) { option.classList.remove("is-right", "is-wrong"); });

                if (!selected) {
                    unanswered += 1;
                    feedback.className = "feedback";
                    feedback.textContent = "לא בחרתם תשובה.";
                    return;
                }

                var picked = Number(selected.value);
                if (picked === question.answer) {
                    score += 1;
                    options[picked].classList.add("is-right");
                    feedback.className = "feedback is-right";
                    feedback.textContent = "נכון. " + question.why;
                } else {
                    options[picked].classList.add("is-wrong");
                    options[question.answer].classList.add("is-right");
                    feedback.className = "feedback is-wrong";
                    feedback.textContent = "לא מדויק. " + question.why;
                }
            });

            var total = lesson.quiz.length;
            document.getElementById("quiz-score").textContent = "ניקוד: " + score + " / " + total;

            var previous = state.completed[lesson.id];
            var previousScore = previous && typeof previous.score === "number" ? previous.score : -1;

            if (unanswered === 0 && score > previousScore) {
                var gained = XP_PER_LESSON + score * XP_PER_CORRECT;
                if (!previous) {
                    state.xp += gained;
                } else {
                    state.xp += Math.max(0, (score - previousScore) * XP_PER_CORRECT);
                }
                state.completed[lesson.id] = { score: score, total: total };
                saveState(state);
                document.getElementById("done-xp").textContent =
                    "צברתם " + gained + " נקודות ניסיון.";
                document.getElementById("done-banner").classList.add("is-visible");
                renderAsideProgress(state);
            } else if (unanswered === 0) {
                document.getElementById("done-banner").classList.add("is-visible");
                document.getElementById("done-xp").textContent = "השיעור כבר הושלם — כל הכבוד.";
            }

            checked = true;
        });

        // prev / next
        var nav = document.getElementById("lesson-nav");
        var prev = COURSE.lessons[index - 1];
        var next = COURSE.lessons[index + 1];
        var navHtml = "<a href='index.html'>← כל המסלול</a>";
        if (prev) navHtml += "<a href='" + lessonUrl(prev.id) + "'>הקודם: " + escapeHtml(prev.title) + "</a>";
        if (next) navHtml += "<a href='" + lessonUrl(next.id) + "'>הבא: " + escapeHtml(next.title) + " →</a>";
        nav.innerHTML = navHtml;

        // reading progress
        var bar = document.getElementById("read-progress");
        function updateBar() {
            var scrollTop = window.scrollY;
            var height = document.documentElement.scrollHeight - window.innerHeight;
            var percent = height > 0 ? Math.min(100, Math.max(0, (scrollTop / height) * 100)) : 0;
            bar.style.width = percent + "%";
        }
        window.addEventListener("scroll", updateBar, { passive: true });
        updateBar();
    }

    function renderAsideProgress(state) {
        var node = document.getElementById("aside-progress");
        if (!node) return;
        var done = Object.keys(state.completed).length;
        node.innerHTML =
            done + " / " + COURSE.lessons.length + " שיעורים<br>" +
            "<span style='color:var(--red)'>" + state.xp + " XP</span>";
    }

    document.addEventListener("DOMContentLoaded", function () {
        if (typeof COURSE === "undefined") return;
        if (document.getElementById("path")) renderHub();
        if (document.getElementById("lesson-body")) renderLesson();
    });
})();
