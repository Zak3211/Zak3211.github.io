import './style.css';
import { areas, me, projects } from './content';
import { createGraph, type GNode } from './graph';
import { hasDemo, loadDemo, mountDemo } from './demos/registry';
import type { DemoInstance } from './demos/types';
import { el } from './ui/controls';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="top">
    <a class="brand" href="#/"><span class="dot"></span><b>${me.name}</b><span class="tag">${me.tagline}</span></a>
    <label class="search"><input id="q" placeholder="Search projects" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>
  </header>
  <canvas id="graph"></canvas>
  <aside id="panel" hidden></aside>
  <p class="hint">drag nodes · scroll to zoom · click to open · <span class="live-dot"></span> live demo</p>
  <section id="lab" hidden>
    <div class="lab-bar"><a href="#/" class="back">← map</a><h1></h1><span class="lab-hint"></span></div>
    <div class="lab-stage"></div>
    <div class="lab-controls"></div>
  </section>
`;

// ---------- graph ----------
const areaById = new Map(areas.map((a) => [a.id, a]));
const projById = new Map(projects.map((p) => [p.id, p]));
const nodes: GNode[] = [
  { id: 'me', label: me.name, kind: 'me', hue: 0, live: false },
  ...areas.map((a): GNode => ({ id: a.id, label: a.title, kind: 'area', hue: a.hue, live: false })),
  ...projects.map((p): GNode => ({
    id: p.id, label: p.title, kind: 'project', hue: areaById.get(p.areas[0])!.hue, live: hasDemo(p.demo),
  })),
];
const links = [
  ...areas.map((a) => ({ source: 'me', target: a.id })),
  ...projects.flatMap((p) => p.areas.map((a) => ({ source: a, target: p.id }))),
];

const canvas = document.querySelector<HTMLCanvasElement>('#graph')!;
const graph = createGraph(canvas, nodes, links, (id) => {
  history.replaceState(null, '', id ? `#/p/${id}` : '#/');
  showPanel(id);
});

// ---------- side panel ----------
const panel = document.querySelector<HTMLElement>('#panel')!;
let preview: DemoInstance | null = null;

function showPanel(id: string | null) {
  preview?.destroy(); preview = null;
  graph.select(id);
  if (!id) { panel.hidden = true; return; }
  panel.hidden = false;
  panel.replaceChildren();
  const close = el('button', 'close', '×') as HTMLButtonElement;
  close.onclick = () => go('#/');
  panel.append(close);

  if (id === 'me') {
    panel.append(el('h2', '', me.name), el('p', 'blurb', me.about));
    const ul = el('div', 'chips');
    areas.forEach((a) => ul.append(chip(a.title, a.hue, `#/p/${a.id}`)));
    panel.append(ul, linksRow(me.links));
    return;
  }

  const area = areaById.get(id);
  if (area) {
    panel.append(el('p', 'kicker', 'Area'), el('h2', '', area.title), el('p', 'blurb', area.blurb));
    const list = el('div', 'list');
    projects.filter((p) => p.areas.includes(id)).forEach((p) => {
      const a = el('a', 'list-item') as HTMLAnchorElement;
      a.href = `#/p/${p.id}`;
      a.append(el('span', '', p.title), el('span', 'muted', hasDemo(p.demo) ? '● live' : '→'));
      list.append(a);
    });
    panel.append(list);
    return;
  }

  const p = projById.get(id);
  if (!p) return;
  const chips = el('div', 'chips');
  p.areas.forEach((aid) => { const a = areaById.get(aid)!; chips.append(chip(a.title, a.hue, `#/p/${a.id}`)); });
  panel.append(chips, el('h2', '', p.title), el('p', 'blurb', p.blurb));

  if (hasDemo(p.demo)) {
    const host = el('div', 'preview');
    panel.append(host);
    preview = mountDemo(p.demo, host, { mode: 'preview' });
    const open = el('a', 'btn primary', 'Open the lab →') as HTMLAnchorElement;
    open.href = `#/lab/${p.id}`;
    panel.append(open);
  } else {
    panel.append(el('p', 'soon', 'Interactive version coming soon.'));
  }
  if (p.repo) panel.append(linksRow([{ label: 'Source on GitHub', href: p.repo }]));
}

function chip(label: string, hue: number, href: string) {
  const a = el('a', 'chip', label) as HTMLAnchorElement;
  a.href = href;
  a.style.setProperty('--h', String(hue));
  return a;
}
function linksRow(ls: { label: string; href: string }[]) {
  const row = el('div', 'links');
  ls.forEach((l) => { const a = el('a', '', `${l.label} ↗`) as HTMLAnchorElement; a.href = l.href; a.target = '_blank'; a.rel = 'noopener'; row.append(a); });
  return row;
}

// ---------- lab (full screen demo) ----------
const lab = document.querySelector<HTMLElement>('#lab')!;
const stage = lab.querySelector<HTMLElement>('.lab-stage')!;
const controls = lab.querySelector<HTMLElement>('.lab-controls')!;
let labDemo: DemoInstance | null = null;

function openLab(id: string, query: string) {
  const p = projById.get(id);
  if (!p || !hasDemo(p.demo)) return go('#/');
  showPanel(null);
  graph.pause();
  lab.hidden = false;
  lab.querySelector('h1')!.textContent = p.title;
  const hintEl = lab.querySelector('.lab-hint')!;
  hintEl.textContent = '';
  loadDemo(p.demo).then((m) => { hintEl.textContent = m.hint ?? ''; });
  controls.replaceChildren();
  labDemo = mountDemo(p.demo, stage, {
    mode: 'lab',
    controls,
    state: new URLSearchParams(query),
    onState: (s) => history.replaceState(null, '', `#/lab/${id}?${s}`),
  });
}
function closeLab() {
  if (!labDemo) return;
  labDemo.destroy(); labDemo = null;
  controls.replaceChildren();
  lab.hidden = true;
  graph.resume();
}

// ---------- routing ----------
function go(hash: string) { location.hash = hash; }
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  const [kind, id] = path.split('/');
  if (kind === 'lab' && id) { closeLab(); openLab(id, query); return; }
  closeLab();
  showPanel(kind === 'p' && id ? id : null);
}
window.addEventListener('hashchange', route);
route();

// ---------- search + keys ----------
const q = document.querySelector<HTMLInputElement>('#q')!;
q.addEventListener('input', () => graph.filter(q.value));
q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { const [first] = graph.filter(q.value); if (first) { go(`#/p/${first}`); q.blur(); } }
  if (e.key === 'Escape') { q.value = ''; graph.filter(''); q.blur(); }
});
window.addEventListener('keydown', (e) => {
  if (document.activeElement === q) return;
  if (e.key === '/') { e.preventDefault(); q.focus(); }
  if (e.key === 'Escape') go('#/');
});
