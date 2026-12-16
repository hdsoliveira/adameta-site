// Home page animation: a fluid-filled lattice in bending, drawn on a canvas.
// Concept illustration, not simulation data.
(() => {
  const canvas = document.getElementById("lattice");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mix = (a, b, t, alpha = 1) => `rgba(${a.map((v, i) => Math.round(lerp(v, b[i], t)))},${alpha})`;
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const SLATE = [66, 96, 164], SLATE_LIGHT = [118, 150, 214], SLATE_DARK = [34, 50, 98];
  const RED = [224, 94, 104], RED_DARK = [136, 48, 80];
  const FLUID = [210, 236, 255], FLUID_HOT = [255, 228, 220];

  // ---- Geometry: a beam of constant arc length, bent by the load ----
  const LENGTH = 880, HALF = 98;
  const half = (u) => HALF * (1 - 0.52 * u * u);
  const SUPPORT = 0.72;                       // position of the two supports
  let beam;                                   // set every frame
  const setBeam = (p, s, cx, cy) => {
    const angle = 0.3 + 1.2 * p * (1 - 0.45 * s);      // same load, less deflection when stiff
    const radius = LENGTH / angle;
    // three-point bending: the supports stay in place and the loaded centre moves down
    const sag = radius * (1 - Math.cos((SUPPORT * angle) / 2));
    beam = { angle, radius, cx, cy: cy + sag - 45, floor: cy + 150 };
  };
  // u: -1..1 along the beam, n: distance from the centre line (positive = up)
  const map = (u, n) => {
    const phi = (u * beam.angle) / 2, r = beam.radius - n;
    return [beam.cx + r * Math.sin(phi), beam.cy + r * Math.cos(phi) - beam.radius];
  };

  const outline = () => {
    const path = new Path2D(), N = 80;
    const cap = (u, dir) => {
      const phi = (u * beam.angle) / 2, c = map(u, 0), h = half(1);
      const t = [Math.cos(phi) * dir, -Math.sin(phi) * dir], n = [-Math.sin(phi), -Math.cos(phi)];
      for (let i = 1; i < 16; i++) {
        const a = (Math.PI * i) / 16, k = Math.cos(a) * dir, m = Math.sin(a);
        path.lineTo(c[0] + n[0] * h * k + t[0] * h * m, c[1] + n[1] * h * k + t[1] * h * m);
      }
    };
    for (let i = 0; i <= N; i++) { const u = -1 + (2 * i) / N; path[i ? "lineTo" : "moveTo"](...map(u, half(u))); }
    cap(1, 1);
    for (let i = 0; i <= N; i++) { const u = 1 - (2 * i) / N; path.lineTo(...map(u, -half(u))); }
    cap(-1, -1);
    path.closePath();
    return path;
  };

  // ---- Unit cells ----
  const random = seeded(11);
  const cells = [];
  const COLS = 19, ROWS = 4;
  // Every unit cell is a hexagon (w < 0 in the shape below).
  const WAIST = -0.5;
  for (let col = 0; col < COLS; col++) {
    const u = -0.945 + (1.89 * col) / (COLS - 1);
    for (let row = 0; row < ROWS; row++) {
      const v = -0.69 + (1.38 * row) / (ROWS - 1);
      const grains = [0, 1, 2, 3].map((i) => ({
        a: random() * 6.28, d: 0.35 + 0.5 * random(), speed: 0.5 + random(),
        jx: [-0.15, 0.16, 0.0, 0.03][i], jy: [0.06, 0.08, -0.16, 0.24][i]
      }));
      cells.push({ u, v, grains, w: WAIST });
    }
  }
  const cellPoints = (c) => {
    const h = half(c.u), size = h / HALF;
    const A = 20 * (0.45 + 0.55 * size), B = 19.5 * size;          // half width, half height
    const edge = A * (1 + Math.min(c.w, 0));                       // half width at top and bottom
    const mid = A * (1 - Math.max(c.w, 0));                        // half width at mid height
    const shape = [[-edge, B], [edge, B], [mid, 0], [edge, -B], [-edge, -B], [-mid, 0]];
    const points = shape.map(([x, y]) => map(c.u + x / (LENGTH / 2), c.v * h + y));
    return { points, r: B, mid };
  };
  const rounded = (path, pts, k = 0.16) => {
    pts.forEach((p, i) => {
      const prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
      const a = [lerp(p[0], prev[0], k), lerp(p[1], prev[1], k)], b = [lerp(p[0], next[0], k), lerp(p[1], next[1], k)];
      path[i ? "lineTo" : "moveTo"](...a);
      path.quadraticCurveTo(p[0], p[1], b[0], b[1]);
    });
    path.closePath();
  };
  // Local stiffening is strongest where the beam bends under the load.
  const local = (u, s) => s * Math.exp(-u * u * 3.2);

  const graded = (base, hot, s) => {
    const g = ctx.createLinearGradient(beam.cx - 460, 0, beam.cx + 460, 0);
    for (let i = 0; i <= 12; i++) {
      const u = -1 + i / 6;
      g.addColorStop(i / 12, mix(base, hot, local(u, s)));
    }
    return g;
  };

  function drawBeam(s, time) {
    const shape = outline();

    // soft shadow on the "floor" (a radial gradient is far cheaper than a blur)
    ctx.save();
    ctx.translate(beam.cx, beam.floor);
    ctx.scale(1, 0.09);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 470);
    shade.addColorStop(0, mix([48, 80, 170], [200, 70, 100], s, 0.2));
    shade.addColorStop(1, mix([48, 80, 170], [200, 70, 100], s, 0));
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, 470, 0, 6.29);
    ctx.fill();
    ctx.restore();

    // extruded side
    const side = graded(SLATE_DARK, RED_DARK, s);
    ctx.fillStyle = side;
    for (let d = 20; d > 0; d -= 4) {
      ctx.save();
      ctx.translate(0, d);
      ctx.fill(shape);
      ctx.restore();
    }

    // top face with a light from above
    ctx.fillStyle = graded(SLATE, RED, s);
    ctx.fill(shape);
    ctx.save();
    ctx.clip(shape);
    const light = ctx.createLinearGradient(0, beam.cy - 260, 0, beam.cy + HALF);
    light.addColorStop(0, "rgba(255,255,255,.28)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 1200, 1000);
    ctx.strokeStyle = mix(SLATE_LIGHT, [255, 178, 170], s * 0.7);
    ctx.lineWidth = 4;
    ctx.stroke(shape);
    ctx.restore();

    // fluid-filled cells
    for (const c of cells) {
      const { points, r, mid } = cellPoints(c);
      const k = local(c.u, s);
      const cx = points.reduce((t, p) => t + p[0], 0) / points.length, cy = points.reduce((t, p) => t + p[1], 0) / points.length;
      const wall = new Path2D(), fluid = new Path2D();
      rounded(wall, points);
      rounded(fluid, points.map(([px, py]) => [lerp(px, cx, 0.1), lerp(py, cy, 0.1) + r * 0.09]));
      ctx.fillStyle = "rgba(20,28,45,.34)";     // inner wall, gives depth
      ctx.fill(wall);
      ctx.fillStyle = mix(FLUID, FLUID_HOT, k);
      ctx.fill(fluid);

      const mx = cx, my = cy + r * 0.09;
      ctx.fillStyle = mix([46, 104, 196], [168, 40, 74], k);
      ctx.beginPath();
      for (const g of c.grains) {
        // grains stay inside the narrowest part of the cell
        const drift = g.a + time * 0.0006 * g.speed * (1 - k);
        const x = mx + lerp(Math.cos(drift) * g.d * mid * 0.7, g.jx * r, k);
        const y = my + r * lerp(Math.sin(drift * 1.3) * g.d * 0.75, g.jy, k);
        ctx.moveTo(x + r * 0.14, y);
        ctx.arc(x, y, r * lerp(0.1, 0.15, k), 0, 6.29);
      }
      ctx.fill();
    }
  }

  function arrow(x, y1, y2, width, colour) {
    const dir = Math.sign(y2 - y1), head = 8 + width * 1.6;
    ctx.strokeStyle = ctx.fillStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2 - dir * head * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y2);
    ctx.lineTo(x - head * 0.55, y2 - dir * head);
    ctx.lineTo(x + head * 0.55, y2 - dir * head);
    ctx.fill();
  }

  function drawForces(p, s) {
    const colour = document.documentElement.dataset.theme === "dark" ? mix(SLATE_LIGHT, [255, 125, 146], s) : mix(SLATE, RED, s);
    const width = lerp(2.5, 5.5, p), length = lerp(42, 96, p);
    const top = map(0, half(0))[1] - 18;
    arrow(beam.cx, top - length, top, width, colour);
    for (const u of [-SUPPORT, SUPPORT]) {
      const [x, y] = map(u, -half(u));
      arrow(x, y + 40 + length * 0.6, y + 40, width * 0.8, colour);
    }
  }

  // ---- Layout and drawing ----
  let view;
  function resize() {
    const width = canvas.clientWidth, narrow = width < 640;
    view = narrow
      ? { W: 1040, H: 470, cy: 245 }
      : { W: 1240, H: 470, cy: 232 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.aspectRatio = `${view.W} / ${view.H}`;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round((width * dpr * view.H) / view.W);
    view.scale = canvas.width / view.W;
  }

  // p: how far the beam is bent, s: how much the fluid has stiffened (0 to 1)
  function draw(p, s, time) {
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    ctx.clearRect(0, 0, view.W, view.H);
    const cx = view.W / 2;
    // outline of the soft shape under the same load, for comparison
    setBeam(p, 0, cx, view.cy);
    const soft = outline();
    setBeam(p, s, cx, view.cy);
    drawForces(p, s);
    drawBeam(s, time);
    if (s > 0.05 && p > 0.1) {
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(${document.documentElement.dataset.theme === "dark" ? "190,190,210" : "90,90,115"},${(0.75 * s).toFixed(3)})`;
      ctx.stroke(soft);
      ctx.restore();
    }
  }

  // ---- Pointer: height presses the beam, speed decides whether it stiffens ----
  const stage = canvas.closest(".stage");
  const header = document.querySelector("header");
  const buttons = [...document.querySelectorAll("[data-load]")];
  const title = document.getElementById("state-title");
  const meter = document.querySelector(".meter");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SOFT = 0.3, STIFF = 0.9;          // pointer speed (px/ms): stiffening starts, and is complete
  const WINDOW = 160;                     // speed is averaged over this many ms
  const HOLD = 600;                       // stays stiff this long after slowing down, so it can be seen

  let p = 0, goal = 0, s = 0, frame = 0, last = 0, hotUntil = 0, shown = null, demo = null;
  let steps = [], from = null, held = false, pressing = false;
  const hint = stage.querySelector(".hint");
  if (still) hint.textContent = "Use the buttons to compare slow and fast loading.";
  else if (matchMedia("(hover: none)").matches) {
    hint.textContent = "Touch and hold the structure, then drag down: slowly, then quickly.";
    meter.firstElementChild.textContent = "Your finger: slow";
  }
  else if (matchMedia("(max-width: 900px)").matches) hint.textContent = "Click and drag down on the structure: slowly, then quickly.";

  function labels() {
    const fast = s > 0.5;
    buttons.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.load) === (fast ? 1 : 0)));
    if (fast === shown) return;
    shown = fast;
    title.textContent = fast ? "Stiffening" : "No stiffening";
    title.classList.toggle("hot", fast);
  }
  function render(speed = 0) {
    draw(p, s, p * 5000);                 // grains move only as the beam moves
    labels();
    meter.style.setProperty("--speed", clamp(speed / (SOFT + STIFF)).toFixed(3));
    meter.classList.toggle("hot", s > 0.5);
  }

  function tick(now) {
    const dt = clamp(now - last, 1, 50);
    last = now;
    steps = steps.filter(([t]) => now - t < WINDOW);
    let speed = steps.reduce((sum, [, d]) => sum + d, 0) / WINDOW;
    let want = smooth(clamp((speed - SOFT) / (STIFF - SOFT)));

    if (demo) {                           // a button press loads the beam by itself
      const t = clamp((now - demo.start) / demo.time);
      p = goal = ease(t);
      want = demo.fast ? 1 : 0;
      held = demo.fast;
      speed = t < 1 ? (demo.fast ? STIFF : SOFT * 0.4) : 0;
      if (t === 1) demo = null;
    } else {
      if (held) want = 1;
      p += (goal - p) * (1 - Math.exp(-dt / 90));
      if (Math.abs(goal - p) < 0.001) p = goal;
    }

    if (want > s) {                       // jams quickly
      s += (want - s) * (1 - Math.exp(-dt / 70));
      hotUntil = now + HOLD;
    } else if (now > hotUntil) {          // relaxes once the loading is slow again
      s += (want - s) * (1 - Math.exp(-dt / 300));
      if (s < 0.005) s = 0;
    }
    render(speed);
    frame = demo || p !== goal || (s > 0 && !(held && s > 0.995)) || steps.length ? requestAnimationFrame(tick) : 0;
  }
  const run = () => {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };

  // Only downward movement loads the structure; moving back up lets it recover, and from rest does nothing.
  function load(x, y) {
    const dx = from ? x - from[0] : 0, dy = from ? y - from[1] : 0;
    from = [x, y];
    if (dy <= 0 && goal === 0) return;
    pressing = true;
    if (dy > 0) steps.push([performance.now(), Math.hypot(dx, dy)]);
    else if (dy < 0) steps = [];
    demo = null;
    held = false;
    title.setAttribute("aria-live", "off");
    goal = clamp(goal + dy / 90);
    run();
  }
  function release() {
    from = null;
    if (!pressing) return;                  // a scroll that started here changes nothing
    pressing = false;
    goal = 0;
    run();
  }
  // Mouse: on wide screens, moving over the structure is enough; on small ones, click and drag it.
  const small = matchMedia("(max-width: 900px)");
  let pressed = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (still || e.pointerType !== "mouse" || e.button !== 0) return;
    if (!small.matches) return load(e.clientX, e.clientY);
    pressed = e.clientY;
    canvas.setPointerCapture(e.pointerId);    // the drag may leave the figure
    load(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (still || e.pointerType !== "mouse" || (small.matches && pressed === null)) return;
    load(e.clientX, e.clientY);
  });
  const leave = (e) => { if (e.pointerType === "mouse") { pressed = null; release(); } };
  canvas.addEventListener("pointerup", (e) => { if (pressed !== null) leave(e); });
  canvas.addEventListener("pointerleave", (e) => { if (pressed === null) leave(e); });
  canvas.addEventListener("pointercancel", leave);

  // Touch: hold first, then drag. Until the hold completes, the finger scrolls the page as usual.
  const PRESS = 300, SLOP = 10;           // ms to hold; px the finger may wander meanwhile
  let timer = 0, origin = null, holding = false;
  const lift = () => { clearTimeout(timer); origin = null; holding = false; release(); };
  canvas.addEventListener("touchstart", (e) => {
    lift();
    if (still || e.touches.length > 1) return;
    origin = [e.touches[0].clientX, e.touches[0].clientY];
    timer = setTimeout(() => { holding = true; load(...origin); }, PRESS);
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    if (!holding) {
      if (origin && Math.hypot(x - origin[0], y - origin[1]) > SLOP) clearTimeout(timer);
      return;
    }
    e.preventDefault();                   // the drag loads the structure instead of scrolling
    load(x, y);
  }, { passive: false });
  canvas.addEventListener("touchend", lift);
  canvas.addEventListener("touchcancel", lift);
  canvas.addEventListener("contextmenu", (e) => { if (origin) e.preventDefault(); });   // no long-press menu

  // anchors stop just below the sticky header, whatever its height
  function padding() {
    const style = getComputedStyle(header);
    // a negative top means part of the header scrolls away (the logo row on phones)
    const bar = style.position === "sticky" ? header.offsetHeight + Math.min(0, parseFloat(style.top) || 0) : 0;
    document.documentElement.style.scrollPaddingTop = `${bar + 4}px`;
  }

  buttons.forEach((b) => b.addEventListener("click", () => {
    const fast = b.dataset.load === "1";
    title.setAttribute("aria-live", "polite");        // F16: announce the result of a button
    held = false;
    if (still) { p = 1; s = fast ? 1 : 0; render(); return; }
    p = goal = s = 0;
    steps = [];
    demo = { fast, start: performance.now(), time: fast ? 350 : 2600 };
    run();
  }));
  addEventListener("themechange", () => render());
  addEventListener("resize", padding);
  new ResizeObserver(() => { resize(); render(); }).observe(canvas);
  padding();
  resize();
  render();
})();
