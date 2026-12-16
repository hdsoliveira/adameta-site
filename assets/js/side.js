// Very faint lattices in the side margins. Their cells change slowly between
// re-entrant and hexagonal, drift a little as the page scrolls, and a few light up at random.
(() => {
  const canvas = document.createElement("canvas");
  canvas.className = "side";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let still = reduced;                // true when motion is off, by system setting or by the visitor

  const PX = 46, PY = 42;             // cell spacing
  const A = 17, B = 16;               // half width and half height of a cell
  let W = 0, H = 0, strip = 0, last = 0, narrow = false, inset = 14;

  // cell outlines that glow for a moment, in the colours of the headline gradient
  const LIGHT = ["49,87,200", "130,71,184", "217,84,106"], DARK = ["127,156,255", "185,138,230", "255,125,146"];
  const GLOW = 2400, EVERY = 170;     // ms each outline stays lit, and between new ones
  let lit = [], next = 0;

  function cell(x, y, row, col, t) {
    const k = narrow ? 0.7 : 1, a = A * k, b = B * k;
    const w = 0.55 * Math.sin(row * 0.42 + col * 0.55 - t * 0.45);   // < 0 hexagonal, > 0 re-entrant
    const edge = a * (1 + Math.min(w, 0)), mid = a * (1 - Math.max(w, 0));
    ctx.moveTo(x - edge, y - b);
    ctx.lineTo(x + edge, y - b);
    ctx.lineTo(x + mid, y);
    ctx.lineTo(x + edge, y + b);
    ctx.lineTo(x - edge, y + b);
    ctx.lineTo(x - mid, y);
    ctx.closePath();
  }

  function light(now) {
    lit = lit.filter((c) => now - c.start < GLOW);
    if (now < next) return;
    next = now + EVERY * (narrow ? 4 : 1) * (0.5 + Math.random());
    const drift = scrollY * 0.18;
    lit.push({
      col: Math.floor(Math.pow(Math.random(), 1.4) * Math.ceil(strip / PX)),   // mostly near the edges
      row: Math.floor((drift + Math.random() * H) / PY),
      right: Math.random() < 0.5,
      colour: Math.floor(Math.random() * 3),
      start: now,
    });
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    const room = (W - 1000) / 2 + 40;
    narrow = room < 90;                       // phones and tablets: one faint column of small cells, mostly off screen
    strip = narrow ? PX : Math.min(300, room);
    inset = narrow ? -4 : 14;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(last);
  }

  function draw(time) {
    ctx.clearRect(0, 0, W, H);
    const dark = document.documentElement.dataset.theme === "dark";
    const rgb = dark ? "190,190,210" : "85,85,110";
    const strength = dark ? 0.3 : 0.36;
    const drift = still ? 0 : scrollY * 0.18;
    const t = still ? 0 : time / 1000;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";

    for (let col = 0; col * PX < strip; col++) {
      const fade = narrow ? 0.4 : Math.pow(1 - (col * PX) / strip, 1.2);      // fades towards the text
      ctx.strokeStyle = `rgba(${rgb},${(strength * fade).toFixed(3)})`;
      ctx.beginPath();
      const first = Math.floor(drift / PY) - 1;
      for (let row = first; row * PY - drift < H + PY; row++) {
        const y = row * PY - drift;
        for (const x of [col * PX + inset, W - col * PX - inset]) cell(x, y, row, col, t);
      }
      ctx.stroke();
    }

    if (still) return;
    const ratio = canvas.width / W;       // shadows ignore the canvas scale
    ctx.lineWidth = 2.5;
    for (const c of lit) {
      const x = c.col * PX + inset, age = Math.min(Math.max((time - c.start) / GLOW, 0), 1);
      const alpha = Math.sin(Math.PI * age) * (dark ? 0.85 : 0.8) * (narrow ? 0.45 : Math.pow(Math.max(1 - (c.col * PX) / strip, 0), 0.8));
      const colour = (dark ? DARK : LIGHT)[c.colour];
      ctx.beginPath();
      cell(c.right ? W - x : x, c.row * PY - drift, c.row, c.col, t);
      // a faint line inside a wide soft halo: out of focus, but easy to see
      ctx.strokeStyle = `rgba(${colour},${(alpha * 0.6).toFixed(3)})`;
      ctx.shadowColor = `rgb(${colour})`;
      ctx.shadowBlur = (narrow ? 8 : 14) * ratio;
      ctx.stroke();
      ctx.stroke();                       // twice, to strengthen the halo
    }
    ctx.shadowBlur = 0;
  }

  // about 25 frames per second is enough for such slow movement
  function tick(now) {
    if (now - last > 40) { last = now; if (!still) light(now); draw(now); }
    requestAnimationFrame(tick);
  }

  addEventListener("resize", resize);
  addEventListener("themechange", () => draw(last));
  if (!reduced) {
    addEventListener("scroll", () => draw(last), { passive: true });
    requestAnimationFrame(tick);
    // WCAG 2.2.2: the background moves for more than 5 seconds, so offer a way to stop it
    const bar = document.querySelector(".foot.base");
    if (bar) {
      const pause = document.createElement("button");
      pause.type = "button";
      pause.className = "pause";
      pause.setAttribute("aria-pressed", "false");
      pause.textContent = "Pause animation";
      pause.addEventListener("click", () => {
        still = !still;
        pause.setAttribute("aria-pressed", String(still));
        pause.textContent = still ? "Resume animation" : "Pause animation";
        draw(last);
      });
      bar.insertBefore(pause, bar.lastElementChild);
    }
  }
  resize();
})();
