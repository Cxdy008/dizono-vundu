// Behaviour for the two moving pieces on the design boards (the app will port this to React).
// Both respect prefers-reduced-motion through the tokens: --marquee-speed and --duration-draw become 0.

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// ── Technology strip ─────────────────────────────────────────────────
// The window scrolls itself; the list is doubled, so wrapping at half the width is seamless.
// Hover, focus or a touch pause it; with reduced motion it doesn't move but can be scrolled by hand.
for (const win of document.querySelectorAll(".tech-strip__window")) {
  const logos = [...win.querySelectorAll(".tech-strip__logo")];
  let paused = false, last = performance.now(), x = win.scrollLeft;
  const pause = (on) => () => { paused = on; x = win.scrollLeft; };
  win.addEventListener("pointerenter", pause(true));
  win.addEventListener("pointerleave", pause(false));
  win.addEventListener("focusin", pause(true));
  win.addEventListener("focusout", pause(false));
  win.addEventListener("touchstart", pause(true), { passive: true });
  win.addEventListener("touchend", () => setTimeout(pause(false), 1500), { passive: true });

  const frame = (now) => {
    const speed = reduced.matches ? 0 : Number(token("--marquee-speed")) || 0;
    const half = win.scrollWidth / 2;
    if (!paused && speed > 0) {
      x += (speed * (now - last)) / 1000;
      if (x >= half) x -= half;
      win.scrollLeft = x;
    } else if (win.scrollLeft >= half) { win.scrollLeft -= half; }
    last = now;
    // Colour: 1 at the centre, 0 at 40% of the width away from it, eased.
    const box = win.getBoundingClientRect(), mid = box.left + box.width / 2, reach = box.width * 0.4;
    for (const logo of logos) {
      const r = logo.getBoundingClientRect();
      const d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / reach);
      logo.style.setProperty("--c", (1 - d * d * (3 - 2 * d)).toFixed(3));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ── Graph band ───────────────────────────────────────────────────────
// A grid of nodes with seeded links. When it comes into view the links appear one by one,
// left to right, over --duration-draw; then the node nearest a fine pointer lights up.
const NS = "http://www.w3.org/2000/svg";
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

for (const band of document.querySelectorAll(".graph-band")) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  band.append(svg);
  let nodes = [], links = [], width = 0;

  const build = () => {
    width = band.clientWidth;
    const h = band.clientHeight, step = 48, size = 6, rand = seeded(7);
    const cols = Math.ceil(width / step) + 1, rows = Math.floor(h / step);
    nodes = [];
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++)
      if (rand() < 0.62) nodes.push({ x: c * step + step / 2, y: r * step + step / 2, c, r });
    const at = new Map(nodes.map((n, i) => [`${n.c},${n.r}`, i]));
    links = [];
    nodes.forEach((n, i) => {
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0]]) {
        const j = at.get(`${n.c + dc},${n.r + dr}`);
        if (j !== undefined && rand() < (dc === 2 ? 0.12 : 0.5)) links.push([i, j]);
      }
    });
    // Keep only linked nodes, so nothing floats alone; the run starts at the left-most one.
    const used = new Set(links.flat());
    const keep = nodes.map((_, i) => i).filter((i) => used.has(i));
    const index = new Map(keep.map((old, i) => [old, i]));
    nodes = keep.map((i) => nodes[i]);
    links = links.map(([a, b]) => [index.get(a), index.get(b)]);
    links.sort((a, b) => Math.min(nodes[a[0]].x, nodes[a[1]].x) - Math.min(nodes[b[0]].x, nodes[b[1]].x));
    const start = nodes.reduce((best, n, i) => (n.x < nodes[best].x || (n.x === nodes[best].x && n.y < nodes[best].y) ? i : best), 0);
    svg.replaceChildren();
    for (const [a, b] of links) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", nodes[a].x); l.setAttribute("y1", nodes[a].y);
      l.setAttribute("x2", nodes[b].x); l.setAttribute("y2", nodes[b].y);
      svg.append(l);
    }
    nodes.forEach((n, i) => {
      const s = document.createElementNS(NS, "rect");
      s.setAttribute("x", n.x - size / 2); s.setAttribute("y", n.y - size / 2);
      s.setAttribute("width", size); s.setAttribute("height", size); s.setAttribute("rx", 1);
      if (i === start) s.classList.add("is-start");
      svg.append(s);
    });
  };

  const draw = () => {
    const total = parseFloat(token("--duration-draw")) || 0;
    const lines = [...svg.querySelectorAll("line")];
    if (!total) { band.classList.add("is-drawn"); return; }
    lines.forEach((l, i) => setTimeout(() => l.classList.add("is-on"), (i / lines.length) * total));
    setTimeout(() => band.classList.add("is-drawn"), total);
  };

  build();
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); draw(); }
  }, { threshold: 0.3 }).observe(band);
  new ResizeObserver(() => { if (band.clientWidth !== width) build(); }).observe(band);

  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const rects = () => svg.querySelectorAll("rect"), lines = () => svg.querySelectorAll("line");
    let near = -1;
    band.addEventListener("pointermove", (e) => {
      if (!band.classList.contains("is-drawn")) return;
      const box = band.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
      let best = -1, bestD = 64 * 64;
      nodes.forEach((n, i) => { const d = (n.x - px) ** 2 + (n.y - py) ** 2; if (d < bestD) { bestD = d; best = i; } });
      if (best === near) return;
      near = best;
      rects().forEach((r, i) => r.classList.toggle("is-near", i === near));
      lines().forEach((l, i) => l.classList.toggle("is-near", links[i][0] === near || links[i][1] === near));
    });
    band.addEventListener("pointerleave", () => {
      near = -1;
      svg.querySelectorAll(".is-near").forEach((el) => el.classList.remove("is-near"));
    });
  }
}
