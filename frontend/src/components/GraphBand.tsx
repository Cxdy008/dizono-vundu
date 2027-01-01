import { useEffect, useRef } from "react";
import { readToken, useReducedMotion } from "../hooks/motion";

type Node = { x: number; y: number; c: number; r: number };

const NS = "http://www.w3.org/2000/svg";
const STEP = 48, NODE = 6, NEAR = 64;
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** A seeded grid of linked nodes sized to `width × height`; only linked nodes are kept. */
function layout(width: number, height: number) {
  const rand = seeded(7);
  const cols = Math.ceil(width / STEP) + 1, rows = Math.floor(height / STEP);
  let nodes: Node[] = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++)
    if (rand() < 0.62) nodes.push({ x: c * STEP + STEP / 2, y: r * STEP + STEP / 2, c, r });
  const at = new Map(nodes.map((n, i) => [`${n.c},${n.r}`, i]));
  let links: [number, number][] = [];
  nodes.forEach((n, i) => {
    for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0]]) {
      const j = at.get(`${n.c + dc},${n.r + dr}`);
      if (j !== undefined && rand() < (dc === 2 ? 0.12 : 0.5)) links.push([i, j]);
    }
  });
  const used = new Set(links.flat());
  const keep = nodes.map((_, i) => i).filter((i) => used.has(i));
  const index = new Map(keep.map((old, i) => [old, i]));
  nodes = keep.map((i) => nodes[i]);
  links = links.map(([a, b]) => [index.get(a)!, index.get(b)!]);
  links.sort((a, b) => Math.min(nodes[a[0]].x, nodes[a[1]].x) - Math.min(nodes[b[0]].x, nodes[b[1]].x));
  const start = nodes.reduce((best, n, i) => (n.x < nodes[best].x || (n.x === nodes[best].x && n.y < nodes[best].y) ? i : best), 0);
  return { nodes, links, start };
}

/**
 * Decorative band before the footer: links appear one by one from left to right when it
 * comes into view (over --duration-draw), then the node nearest a fine pointer lights up.
 * Touch screens only see it draw; with reduced motion it appears already drawn.
 */
export function GraphBand() {
  const bandRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    if (!band) return;
    const svg = document.createElementNS(NS, "svg");
    band.replaceChildren(svg);
    let graph = layout(0, 0), width = -1, drawn = false, near = -1;
    const timers: number[] = [];

    const build = () => {
      width = band.clientWidth;
      graph = layout(width, band.clientHeight);
      svg.replaceChildren();
      for (const [a, b] of graph.links) {
        const line = document.createElementNS(NS, "line");
        line.setAttribute("x1", String(graph.nodes[a].x)); line.setAttribute("y1", String(graph.nodes[a].y));
        line.setAttribute("x2", String(graph.nodes[b].x)); line.setAttribute("y2", String(graph.nodes[b].y));
        svg.append(line);
      }
      graph.nodes.forEach((n, i) => {
        const rect = document.createElementNS(NS, "rect");
        rect.setAttribute("x", String(n.x - NODE / 2)); rect.setAttribute("y", String(n.y - NODE / 2));
        rect.setAttribute("width", String(NODE)); rect.setAttribute("height", String(NODE)); rect.setAttribute("rx", "1");
        if (i === graph.start) rect.classList.add("is-start");
        svg.append(rect);
      });
    };

    const draw = () => {
      const total = reduced ? 0 : readToken("--duration-draw");
      const lines = [...svg.querySelectorAll("line")];
      const finish = () => { drawn = true; band.classList.add("is-drawn"); };
      if (!total) return finish();
      lines.forEach((line, i) => timers.push(window.setTimeout(() => line.classList.add("is-on"), (i / lines.length) * total)));
      timers.push(window.setTimeout(finish, total));
    };

    build();
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { seen.disconnect(); draw(); }
    }, { threshold: 0.3 });
    seen.observe(band);
    const resized = new ResizeObserver(() => { if (band.clientWidth !== width) build(); });
    resized.observe(band);

    const clearNear = () => { near = -1; svg.querySelectorAll(".is-near").forEach((el) => el.classList.remove("is-near")); };
    const onMove = (event: PointerEvent) => {
      if (!drawn || event.pointerType !== "mouse") return;
      const box = band.getBoundingClientRect(), px = event.clientX - box.left, py = event.clientY - box.top;
      let best = -1, bestD = NEAR * NEAR;
      graph.nodes.forEach((n, i) => { const d = (n.x - px) ** 2 + (n.y - py) ** 2; if (d < bestD) { bestD = d; best = i; } });
      if (best === near) return;
      near = best;
      svg.querySelectorAll("rect").forEach((rect, i) => rect.classList.toggle("is-near", i === near));
      svg.querySelectorAll("line").forEach((line, i) => line.classList.toggle("is-near", graph.links[i][0] === near || graph.links[i][1] === near));
    };
    band.addEventListener("pointermove", onMove);
    band.addEventListener("pointerleave", clearNear);

    return () => {
      seen.disconnect();
      resized.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      band.removeEventListener("pointermove", onMove);
      band.removeEventListener("pointerleave", clearNear);
      band.classList.remove("is-drawn");
    };
  }, [reduced]);

  return <div className="graph-band" ref={bandRef} aria-hidden="true" />;
}
