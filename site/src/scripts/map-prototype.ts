import { MAP_PROTOTYPE_UI as ui, type MapPrototype } from '../lib/map-prototype.ts';
import { MAP_GRID, mapPoints } from '../lib/map-grid.ts';

const GEOMETRY = {
  centerX: 470, centerY: 350,
  nodeRadius: 7, haloRadius: 21,
  labelY: 27, labelLength: 26, labelEllipsis: '…',
  zoomStep: 1.2, minZoom: 0.5, maxZoom: 3, dragThreshold: 4,
} as const;
const SVG_NS = 'http://www.w3.org/2000/svg';
const INITIAL_SELECTION = 'mike-tyson-push-up';
const ALL_CATEGORIES = 'all';
type Point = { x: number; y: number };

export function initMapPrototype() {
  const root = document.querySelector<HTMLElement>('[data-map-prototype]');
  if (!root) return;
  const graph = JSON.parse(root.querySelector('[data-map-data]')!.textContent!) as MapPrototype;
  const points = mapPoints(graph.nodes);
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const svg = root.querySelector<SVGSVGElement>('[data-map-svg]')!;
  const transform = root.querySelector<SVGGElement>('[data-map-transform]')!;
  const nodeLayer = root.querySelector<SVGGElement>('[data-map-nodes]')!;
  const grid = root.querySelector<SVGRectElement>('[data-map-grid]')!;
  const edgeLayer = root.querySelector<SVGGElement>('[data-map-edges]')!;
  const search = root.querySelector<HTMLInputElement>('[data-map-search]')!;
  const inspector = root.querySelector<HTMLElement>('[data-map-inspector]')!;
  let selected = INITIAL_SELECTION;
  let category = ALL_CATEGORIES;
  let connecting = false;
  let zoom = 1;
  let pan: Point = { x: 0, y: 0 };
  let pointer: { start: Point; pan: Point; moved: boolean } | null = null;

  const make = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}) => {
    const element = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  };
  const neighbors = (id: string) => new Set(graph.edges.flatMap((edge) => edge.from === id ? [edge.to] : edge.to === id ? [edge.from] : []));
  const shorten = (name: string) => name.length > GEOMETRY.labelLength ? `${name.slice(0, GEOMETRY.labelLength)}${GEOMETRY.labelEllipsis}` : name;
  // Cover the visible area in graph coordinates, including the space outside the SVG viewBox.
  const fitGrid = () => {
    const inverse = transform.getScreenCTM()?.inverse();
    if (!inverse) return;
    const bounds = svg.getBoundingClientRect();
    const start = new DOMPoint(bounds.left, bounds.top).matrixTransform(inverse);
    const end = new DOMPoint(bounds.right, bounds.bottom).matrixTransform(inverse);
    grid.x.baseVal.value = start.x;
    grid.y.baseVal.value = start.y;
    grid.width.baseVal.value = end.x - start.x;
    grid.height.baseVal.value = end.y - start.y;
  };
  new ResizeObserver(fitGrid).observe(svg);
  const updateTransform = () => {
    transform.setAttribute('transform', `translate(${pan.x} ${pan.y}) translate(${GEOMETRY.centerX} ${GEOMETRY.centerY}) scale(${zoom}) translate(${-GEOMETRY.centerX} ${-GEOMETRY.centerY})`);
    fitGrid();
  };
  const reset = () => { zoom = 1; pan = { x: 0, y: 0 }; updateTransform(); };

  function choose(id: string) {
    if (connecting && id !== selected) {
      if (!graph.edges.some((edge) => (edge.from === selected && edge.to === id) || (edge.to === selected && edge.from === id))) graph.edges.push({ from: selected, to: id, label: ui.related });
      connecting = false;
    } else selected = id;
    reset();
    render();
  }

  function renderDetails() {
    const node = byId.get(selected)!;
    inspector.querySelector('[data-map-name]')!.textContent = node.name;
    inspector.querySelector('[data-map-kind]')!.textContent = node.kind;
    inspector.querySelector('[data-map-selected-categories]')!.replaceChildren(...node.categories.map((id) => {
      const badge = document.createElement('span');
      badge.className = 'map-category-badge'; badge.dataset.category = id;
      badge.textContent = graph.categories.find((category) => category.id === id)!.label;
      return badge;
    }));
    inspector.querySelector('[data-map-description]')!.textContent = node.description;
    const open = inspector.querySelector<HTMLAnchorElement>('[data-map-open]')!;
    open.hidden = !node.href;
    if (node.href) open.href = node.href;
    else open.removeAttribute('href');
    open.textContent = ui.open;
    const variants = inspector.querySelector<HTMLDetailsElement>('[data-map-variants]')!;
    variants.hidden = node.variants.length < 2;
    const query = search.value.toLowerCase().trim();
    if (query && !node.name.toLowerCase().includes(query) && node.variants.some((variant) => variant.name.toLowerCase().includes(query))) variants.open = true;
    variants.querySelector('[data-map-variant-count]')!.textContent = String(node.variants.length);
    const variantList = variants.querySelector('[data-map-variant-list]')!;
    variantList.replaceChildren(...node.variants.map((variant) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = variant.name; link.href = variant.href;
      item.append(link); return item;
    }));
    const list = inspector.querySelector('[data-map-connections]')!;
    list.replaceChildren();
    for (const edge of graph.edges.filter((edge) => edge.from === selected || edge.to === selected)) {
      const other = byId.get(edge.from === selected ? edge.to : edge.from)!;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.selectNode = other.id;
      const relation = document.createElement('small');
      relation.textContent = edge.from === selected ? edge.label : edge.label === 'Moves toward' ? 'Approached by' : edge.label === 'Includes a phase of' ? 'A phase in' : edge.label;
      const name = document.createElement('span');
      name.textContent = other.name;
      button.append(relation, name);
      button.addEventListener('click', () => choose(other.id));
      item.append(button); list.append(item);
    }
    if (!list.childElementCount) { const item = document.createElement('li'); item.textContent = ui.noConnections; list.append(item); }
    inspector.querySelector('[data-map-connect]')!.textContent = connecting ? ui.cancel : ui.connect;
    const prompt = root!.querySelector<HTMLElement>('[data-map-connect-prompt]')!;
    prompt.hidden = !connecting;
    prompt.textContent = ui.connectionPrompt.replace('{name}', node.name);
  }

  function render() {
    const query = search.value.toLowerCase().trim();
    const matches = graph.nodes.filter((node) => (!query || node.name.toLowerCase().includes(query) || node.variants.some((variant) => variant.name.toLowerCase().includes(query))) && (category === ALL_CATEGORIES || node.categories.some((id) => id === category)));
    if (matches.length && !matches.some((node) => node.id === selected)) selected = matches[0]!.id;
    const adjacent = neighbors(selected);
    const nodes = matches;
    const edges = graph.edges.filter((edge) => nodes.some((node) => node.id === edge.from) && nodes.some((node) => node.id === edge.to));
    nodeLayer.replaceChildren(); edgeLayer.replaceChildren();
    for (const edge of edges) {
      const from = points.get(edge.from)!; const to = points.get(edge.to)!;
      const active = edge.from === selected || edge.to === selected;
      edgeLayer.append(make('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: `map-edge${active ? ' is-connected' : ''}` }));
    }
    for (const node of nodes) {
      const point = points.get(node.id)!;
      const labels = node.categories.map((id) => graph.categories.find((category) => category.id === id)!.label);
      const group = make('g', { transform: `translate(${point.x} ${point.y})`, role: 'button', tabindex: 0, 'aria-label': `${node.name}, ${node.kind}, ${labels.join(', ')}`, 'aria-pressed': String(node.id === selected), class: `map-node${node.id === selected ? ' is-selected' : adjacent.has(node.id) ? ' is-neighbor' : ' is-dim'}`, 'data-node': node.id, 'data-categories': node.categories.join(' ') });
      const title = make('title'); title.textContent = node.name;
      group.append(title, make('circle', { r: MAP_GRID.hitRadius, fill: 'transparent' }), make('circle', { r: GEOMETRY.haloRadius, class: 'node-halo' }), make('circle', { r: GEOMETRY.nodeRadius, class: 'node-dot' }));
      const label = make('text', { y: GEOMETRY.labelY, 'text-anchor': 'middle' }); label.textContent = shorten(node.name);
      label.style.visibility = node.id !== selected && !adjacent.has(node.id) ? 'hidden' : 'visible';
      group.append(label);
      group.addEventListener('pointerenter', () => { label.style.visibility = 'visible'; });
      group.addEventListener('pointerleave', () => { if (node.id !== selected && !adjacent.has(node.id)) label.style.visibility = 'hidden'; });
      group.addEventListener('focus', () => { label.style.visibility = 'visible'; });
      group.addEventListener('click', () => { if (!pointer?.moved) choose(node.id); });
      group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(node.id); } });
      nodeLayer.append(group);
    }
    root!.querySelector<HTMLElement>('[data-map-empty]')!.hidden = matches.length > 0;
    inspector.hidden = matches.length === 0;
    root!.querySelector('[data-map-status]')!.textContent = ui.status.replace('{nodes}', String(nodes.length)).replace('{edges}', String(edges.length));
    renderDetails(); updateTransform();
    root!.dataset.ready = 'true';
  }

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-map-category]')) button.addEventListener('click', () => {
    category = button.dataset.mapCategory!;
    for (const other of root.querySelectorAll('[data-map-category]')) other.setAttribute('aria-pressed', String((other as HTMLElement).dataset.mapCategory === category));
    reset(); render();
  });
  search.addEventListener('input', () => { reset(); render(); });
  inspector.querySelector('[data-map-connect]')!.addEventListener('click', () => { connecting = !connecting; render(); });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-map-zoom]')) button.addEventListener('click', () => {
    if (button.dataset.mapZoom === 'reset') reset();
    else { zoom = Math.max(GEOMETRY.minZoom, Math.min(GEOMETRY.maxZoom, zoom * (button.dataset.mapZoom === 'in' ? GEOMETRY.zoomStep : 1 / GEOMETRY.zoomStep))); updateTransform(); }
  });
  svg.addEventListener('wheel', (event) => {
    event.preventDefault(); zoom = Math.max(GEOMETRY.minZoom, Math.min(GEOMETRY.maxZoom, zoom * (event.deltaY < 0 ? GEOMETRY.zoomStep : 1 / GEOMETRY.zoomStep))); updateTransform();
  }, { passive: false });
  svg.addEventListener('pointerdown', (event) => { pointer = { start: { x: event.clientX, y: event.clientY }, pan: { ...pan }, moved: false }; });
  svg.addEventListener('pointermove', (event) => {
    if (!pointer) return;
    const dx = event.clientX - pointer.start.x; const dy = event.clientY - pointer.start.y;
    if (Math.hypot(dx, dy) < GEOMETRY.dragThreshold && !pointer.moved) return;
    pointer.moved = true;
    const scale = 1 / (svg.getScreenCTM()?.a ?? 1);
    pan = { x: pointer.pan.x + dx * scale, y: pointer.pan.y + dy * scale }; updateTransform();
  });
  window.addEventListener('pointerup', () => { setTimeout(() => { pointer = null; }, 0); });
  render();
}
