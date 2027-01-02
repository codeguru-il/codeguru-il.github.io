/* CodeGuru — landing page motion. Progressive enhancement only. */
(function () {
    "use strict";
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function reveal() {
        var nodes = document.querySelectorAll("[data-reveal]");
        if (!nodes.length) return;
        if (reduce || !("IntersectionObserver" in window)) {
            nodes.forEach(function (n) { n.classList.add("is-visible"); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var el = entry.target;
                var delay = Number(el.getAttribute("data-reveal")) || 0;
                window.setTimeout(function () { el.classList.add("is-visible"); }, delay);
                io.unobserve(el);
            });
        }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
        nodes.forEach(function (n) { io.observe(n); });
    }

    function tilt() {
        if (reduce || window.matchMedia("(pointer: coarse)").matches) return;
        document.querySelectorAll("[data-tilt]").forEach(function (card) {
            var frame = null;
            card.addEventListener("pointermove", function (event) {
                if (frame) return;
                frame = window.requestAnimationFrame(function () {
                    var rect = card.getBoundingClientRect();
                    var px = (event.clientX - rect.left) / rect.width;
                    var py = (event.clientY - rect.top) / rect.height;
                    card.style.setProperty("--ry", ((px - 0.5) * 6).toFixed(2) + "deg");
                    card.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
                    frame = null;
                });
            });
            card.addEventListener("pointerleave", function () {
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        reveal();
        tilt();
        // Fail-safe: never leave content hidden if the observer does not fire.
        window.setTimeout(function () {
            document.querySelectorAll("[data-reveal]:not(.is-visible)").forEach(function (node) {
                node.classList.add("is-visible");
            });
        }, 2500);
    });
})();
