/* CodeGuru — arena battle animation.
   A stylised view of the real thing: 64KB arena, survivors bombing each other's code.
   Canvas 2D, no dependencies, pauses when off screen, honours reduced motion. */
(function () {
  "use strict";

  var NAMES = ["Viper", "Strider", "Carrot", "Giant", "Neutral", "Zombie"];
  var COLORS = ["#ff2b3d", "#3dff9e", "#5b8cff", "#ffc857", "#b07bff", "#39d7ff"];

  function Arena(canvas, opts) {
    opts = opts || {};
    this.c = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.G = 128;                       // logical arena grid (128 x 128 cells)
    this.size = 512;                    // backing resolution
    this.cell = this.size / this.G;
    this.logEl = opts.log || null;
    this.hudEl = opts.hud || null;
    this.stepMs = opts.stepMs || 62;
    this.paused = false;
    this.running = false;
    this.reset();
  }

  Arena.prototype.reset = function () {
    var G = this.G;
    this.cells = new Uint8Array(G * G);     // 0 = untouched, otherwise survivor index + 1
    this.age = new Float32Array(G * G);
    this.survivors = [];
    var used = [];
    for (var i = 0; i < NAMES.length; i++) {
      var pos, tries = 0, ok;
      do {
        pos = {
          x: 8 + Math.floor(Math.random() * (G - 16)),
          y: 8 + Math.floor(Math.random() * (G - 16))
        };
        ok = used.every(function (u) {
          return Math.abs(u.x - pos.x) > 18 || Math.abs(u.y - pos.y) > 18;
        });
        tries++;
      } while (!ok && tries < 80);
      used.push(pos);
      var dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      this.survivors.push({
        name: NAMES[i],
        color: COLORS[i],
        x: pos.x, y: pos.y,
        bx: pos.x, by: pos.y,
        d: Math.floor(Math.random() * 4),
        dirs: dirs,
        alive: true,
        cw: 3, ch: 8,
        energy: 0,
        trail: [],
        deadAt: 0,
        tick: 0
      });
    }
    this.steps = 0;
    this.winner = null;
    this.flash = 0;
    this.emit("session started · 6 survivors · 64KB arena");
  };

  Arena.prototype.emit = function (msg) {
    if (!this.logEl) return;
    var line = document.createElement("div");
    line.className = "arena-log__line";
    line.textContent = msg;
    this.logEl.appendChild(line);
    while (this.logEl.children.length > 4) this.logEl.removeChild(this.logEl.firstChild);
  };

  Arena.prototype.hud = function () {
    if (!this.hudEl) return;
    var alive = this.survivors.filter(function (s) { return s.alive; });
    this.hudEl.innerHTML =
      '<span>cycle <b>' + String(this.steps).padStart(4, "0") + "</b></span>" +
      '<span>alive <b>' + alive.length + "</b></span>" +
      '<span>code <b>' + (alive.length * 12 + 4) + "B</b></span>";
  };

  Arena.prototype.write = function (x, y, idx) {
    var G = this.G;
    if (x < 0) x = G - 1; if (y < 0) y = G - 1;
    if (x >= G) x = 0; if (y >= G) y = 0;
    var k = y * G + x;
    var prev = this.cells[k];
    if (prev && prev !== idx + 1) {
      var victim = this.survivors[prev - 1];
      // hit inside a survivor's code block? that survivor dies
      if (victim && victim.alive &&
          x >= victim.x && x < victim.x + victim.cw &&
          y >= victim.y && y < victim.y + victim.ch) {
        victim.alive = false;
        victim.deadAt = this.steps;
        this.flash = 1;
        this.emit(victim.name + " down at 0x" + (k.toString(16).toUpperCase().padStart(4, "0")));
      }
    }
    this.cells[k] = idx + 1;
    this.age[k] = this.steps;
  };

  Arena.prototype.step = function () {
    var G = this.G;
    this.steps++;
    for (var i = 0; i < this.survivors.length; i++) {
      var s = this.survivors[i];
      if (!s.alive) continue;
      s.tick++;
      // energy: every 5th tick a survivor earns speed (NRG model)
      if (s.tick % 5 === 0) s.energy = Math.min(6, s.energy + 1);
      var writes = 1 + (s.energy >= 3 ? 1 : 0);
      for (var w = 0; w < writes; w++) {
        // stosw-style sweep: write a run ahead of the bomb pointer
        var run = 9 + (s.energy >= 2 ? 5 : 0);
        for (var r = 0; r < run; r++) {
          this.write(s.bx, s.by, i);
          this.write(s.bx + (s.d === 0 || s.d === 2 ? 0 : 1), s.by + (s.d === 0 || s.d === 2 ? 1 : 0), i);
          s.bx += s.dirs[s.d][0];
          s.by += s.dirs[s.d][1];
        }
        if (Math.random() < 0.30) s.d = (s.d + 1 + Math.floor(Math.random() * 3)) % 4;
      }
      s.trail.push([s.bx, s.by]);
      if (s.trail.length > 8) s.trail.shift();
    }
    var alive = this.survivors.filter(function (s) { return s.alive; });
    if (alive.length <= 1 && !this.winner) {
      this.winner = alive[0] ? alive[0].name : null;
      this.emit(this.winner ? this.winner + " wins the session" : "no survivors left");
      this.pauseFor(2200);
    } else if (this.steps > 1200) {
      this.emit("round limit · 200,000 cycles reached");
      this.pauseFor(1600);
    }
  };

  Arena.prototype.pauseFor = function (ms) {
    var self = this;
    this.paused = true;
    setTimeout(function () {
      if (!self.running) return;
      self.reset();
      self.paused = false;
    }, ms);
  };

  Arena.prototype.draw = function () {
    var ctx = this.ctx, G = this.G, c = this.cell;
    ctx.fillStyle = "#07070d";
    ctx.fillRect(0, 0, this.size, this.size);

    // base grid
    ctx.strokeStyle = "rgba(255,255,255,.045)";
    ctx.lineWidth = 1;
    for (var g = 0; g <= G; g += 8) {
      ctx.beginPath(); ctx.moveTo(g * c, 0); ctx.lineTo(g * c, this.size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g * c); ctx.lineTo(this.size, g * c); ctx.stroke();
    }

    // written cells
    for (var k = 0; k < this.cells.length; k++) {
      var v = this.cells[k];
      if (!v) continue;
      var x = (k % G) * c, y = Math.floor(k / G) * c;
      var rec = Math.max(0, 1 - (this.steps - this.age[k]) / 240);
      ctx.globalAlpha = 0.28 + rec * 0.72;
      ctx.fillStyle = COLORS[v - 1];
      ctx.fillRect(x, y, c, c);
    }
    ctx.globalAlpha = 1;

    // survivors: code block + body + ring + trail
    for (var i = 0; i < this.survivors.length; i++) {
      var s = this.survivors[i];
      if (!s.alive) continue;
      var px = s.x * c, py = s.y * c;

      // the survivor's own code, a solid little slab in the arena
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x * c, s.y * c, s.cw * c, s.ch * c);
      ctx.globalAlpha = 0.18;
      ctx.fillRect(s.x * c - c, s.y * c - c, (s.cw + 2) * c, (s.ch + 2) * c);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(px + c / 2, py + c / 2, 7 + Math.sin(this.steps / 8 + i) * 1.6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(px + c / 2, py + c / 2, 11, 0, Math.PI * 2);
      ctx.stroke();

      // trail of the bomb pointer: a fading comet, not a wireframe
      ctx.fillStyle = s.color;
      for (var t = 0; t < s.trail.length; t++) {
        var tp = s.trail[t];
        ctx.globalAlpha = 0.06 + (t / s.trail.length) * 0.30;
        ctx.fillRect(tp[0] * c, tp[1] * c, c, c);
      }

      // bomb pointer
      ctx.globalAlpha = 1;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.bx * c - 1, s.by * c - 1, c + 2, c + 2);
    }
    ctx.globalAlpha = 1;

    if (this.flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + (this.flash * 0.22) + ")";
      ctx.fillRect(0, 0, this.size, this.size);
      this.flash = Math.max(0, this.flash - 0.06);
    }
  };

  Arena.prototype.loop = function () {
    if (!this.running) return;
    var now = performance.now();
    if (!this.paused && now - (this._last || 0) > this.stepMs) {
      this._last = now;
      this.step();
      this.hud();
    }
    this.draw();
    var self = this;
    this._raf = requestAnimationFrame(function () { self.loop(); });
  };

  Arena.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this.hud();
    this.loop();
  };

  Arena.prototype.stop = function () {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  };

  Arena.prototype.resize = function () {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var rect = this.c.getBoundingClientRect();
    if (!rect.width) return;
    var w = Math.round(rect.width * dpr);
    this.c.width = this.size;
    this.c.height = this.size;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  /* auto-init every [data-arena] */
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-arena]").forEach(function (canvas) {
    var host = canvas.closest("[data-arena-host]") || canvas.parentElement;
    var log = host.querySelector(".arena-log");
    var hud = host.querySelector(".arena-hud");
    var a = new Arena(canvas, { log: log, hud: hud, stepMs: parseInt(canvas.getAttribute("data-step") || "62", 10) });
    a.resize();
    window.addEventListener("resize", function () { a.resize(); });
    if (reduce) { a.draw(); a.hud(); return; }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) a.start(); else a.stop();
        });
      }, { threshold: 0.12 });
      io.observe(canvas);
    } else a.start();

    var btn = host.querySelector("[data-arena-restart]");
    if (btn) btn.addEventListener("click", function () { a.reset(); a.hud(); });
    host.__arena = a;
  });
})();
