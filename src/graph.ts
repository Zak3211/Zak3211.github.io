import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';

export interface GNode extends SimulationNodeDatum {
  id: string;
  label: string;
  kind: 'me' | 'area' | 'project';
  hue: number;
  live: boolean;
}
type GLink = SimulationLinkDatum<GNode>;

export interface GraphApi {
  select(id: string | null): void;
  /** Highlight nodes matching a query; returns matching ids, best first. */
  filter(q: string): string[];
  pause(): void;
  resume(): void;
}

const R = { me: 15, area: 10, project: 6.5 };

export function createGraph(
  canvas: HTMLCanvasElement,
  nodes: GNode[],
  links: { source: string; target: string }[],
  onSelect: (id: string | null) => void,
): GraphApi {
  const ctx = canvas.getContext('2d')!;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const nbrs = new Map<string, Set<string>>(nodes.map((n) => [n.id, new Set([n.id])]));
  for (const l of links) { nbrs.get(l.source)!.add(l.target); nbrs.get(l.target)!.add(l.source); }

  const simLinks: GLink[] = links.map((l) => ({ ...l }));
  const sim = forceSimulation<GNode>(nodes)
    .force('link', forceLink<GNode, GLink>(simLinks).id((d) => d.id)
      .distance((l) => ((l.source as GNode).kind === 'me' ? 120 : 62)).strength(0.7))
    .force('charge', forceManyBody<GNode>().strength((d) => (d.kind === 'project' ? -180 : -420)))
    .force('collide', forceCollide<GNode>().radius((d) => R[d.kind] + 22))
    .force('x', forceX(0).strength(0.04))
    .force('y', forceY(0).strength(0.04));
  const meNode = nodes.find((n) => n.kind === 'me');
  if (meNode) { meNode.fx = 0; meNode.fy = 0; }

  let w = 0, h = 0, dpr = 1;
  const view = { x: 0, y: 0, k: 1 };
  let hover: GNode | null = null;
  let selected: GNode | null = null;
  let matches: Set<string> | null = null;
  let running = true;
  let raf = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    view.k = Math.max(0.55, Math.min(1.3, Math.min(w, h) / 620));
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const toWorld = (sx: number, sy: number) => ({ x: (sx - w / 2 - view.x) / view.k, y: (sy - h / 2 - view.y) / view.k });
  const hit = (sx: number, sy: number) => {
    const p = toWorld(sx, sy);
    let best: GNode | null = null, bd = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x! - p.x, n.y! - p.y);
      if (d < R[n.kind] + 10 && d < bd) { best = n; bd = d; }
    }
    return best;
  };

  // --- pointer: drag nodes, pan background, click to select ---
  let down: { sx: number; sy: number; node: GNode | null; vx: number; vy: number } | null = null;
  let moved = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const node = hit(e.offsetX, e.offsetY);
    down = { sx: e.offsetX, sy: e.offsetY, node, vx: view.x, vy: view.y };
    moved = 0;
    if (node && node.kind !== 'me') { sim.alphaTarget(0.25).restart(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!down) {
      hover = hit(e.offsetX, e.offsetY);
      canvas.style.cursor = hover ? 'pointer' : 'grab';
      return;
    }
    moved = Math.max(moved, Math.hypot(e.offsetX - down.sx, e.offsetY - down.sy));
    if (down.node && down.node.kind !== 'me') {
      const p = toWorld(e.offsetX, e.offsetY);
      down.node.fx = p.x; down.node.fy = p.y;
    } else if (!down.node) {
      view.x = down.vx + e.offsetX - down.sx; view.y = down.vy + e.offsetY - down.sy;
      canvas.style.cursor = 'grabbing';
    }
  });
  const up = () => {
    if (!down) return;
    if (down.node && down.node.kind !== 'me') { down.node.fx = null; down.node.fy = null; sim.alphaTarget(0); }
    if (moved < 5) api.select(down.node?.id ?? null, true);
    down = null;
    canvas.style.cursor = hover ? 'pointer' : 'grab';
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { if (!down) hover = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const before = toWorld(e.offsetX, e.offsetY);
    view.k = Math.max(0.3, Math.min(3, view.k * Math.exp(-e.deltaY * 0.0015)));
    view.x = e.offsetX - w / 2 - before.x * view.k;
    view.y = e.offsetY - h / 2 - before.y * view.k;
  }, { passive: false });

  // --- drawing ---
  const color = (n: GNode, l = 64, a = 1) =>
    n.kind === 'me' ? `rgba(244,241,234,${a})` : `hsla(${n.hue},70%,${l}%,${a})`;

  const draw = (t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * (w / 2 + view.x), dpr * (h / 2 + view.y));

    const focus = hover ?? selected;
    const lit = focus ? nbrs.get(focus.id)! : null;
    const dim = (n: GNode) => (matches ? !matches.has(n.id) : lit ? !lit.has(n.id) : false);

    for (const l of simLinks) {
      const s = l.source as GNode, d = l.target as GNode;
      const on = focus && (s === focus || d === focus);
      ctx.strokeStyle = on ? color(d.kind === 'project' ? d : s, 64, 0.7) : `rgba(255,255,255,${dim(s) || dim(d) ? 0.04 : 0.11})`;
      ctx.lineWidth = on ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(s.x!, s.y!); ctx.lineTo(d.x!, d.y!); ctx.stroke();
    }

    for (const n of nodes) {
      const r = R[n.kind];
      const a = dim(n) ? 0.22 : 1;
      ctx.globalAlpha = a;
      if (n.live) {
        const p = (t / 1600) % 1;
        ctx.strokeStyle = color(n, 70, 0.6 * (1 - p));
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(n.x!, n.y!, r + 3 + p * 12, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(n.x!, n.y!, r, 0, Math.PI * 2);
      if (n.kind === 'area') {
        ctx.fillStyle = '#0d0e12'; ctx.fill();
        ctx.strokeStyle = color(n); ctx.lineWidth = 2.5; ctx.stroke();
      } else {
        ctx.fillStyle = color(n); ctx.fill();
      }
      if (n === selected) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(n.x!, n.y!, r + 4, 0, Math.PI * 2); ctx.stroke();
      }

      if (n.kind === 'area') {
        ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = color(n, 72);
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(n.label.toUpperCase(), n.x!, n.y! + r + 7);
      } else if (n.kind === 'project') {
        ctx.font = `${n === focus ? 600 : 400} 12.5px Inter, system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(236,233,226,0.92)';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(n.label, n.x! + r + 6, n.y!);
      } else {
        ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = '#0d0e12';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(n.label[0], n.x!, n.y! + 0.5);
      }
      ctx.globalAlpha = 1;
    }
  };

  const loop = (t: number) => { draw(t); if (running) raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);

  const api = {
    select(id: string | null, fromUser = false) {
      selected = id ? byId.get(id) ?? null : null;
      if (fromUser) onSelect(selected?.id ?? null);
    },
    filter(q: string) {
      const s = q.trim().toLowerCase();
      if (!s) { matches = null; return []; }
      const hits = nodes
        .filter((n) => n.label.toLowerCase().includes(s))
        .sort((a, b) => a.label.toLowerCase().indexOf(s) - b.label.toLowerCase().indexOf(s));
      matches = new Set(hits.map((n) => n.id));
      return hits.map((n) => n.id);
    },
    pause() { running = false; cancelAnimationFrame(raf); sim.stop(); },
    resume() { if (running) return; running = true; sim.restart(); raf = requestAnimationFrame(loop); },
  };
  return api;
}
