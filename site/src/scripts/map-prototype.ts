import { MAP_PROTOTYPE_UI as ui } from '../lib/map-ui.ts';
import type { MapPrototype } from '../lib/map-prototype.ts';
import { directionLabel, directions, MAP_CENTER, MAP_GRID, mapPoints, mapViewBox } from '../lib/map-grid.ts';

const GEOMETRY = {
  haloRadius: 21,
  labelGap: 6, minCompassHeight: 280,
  tooltipOffset: 12,
  zoomStep: 1.2, minZoom: 0.5, maxZoom: 12, dragThreshold: 4,
} as const;
const SVG_NS = 'http://www.w3.org/2000/svg';
const INITIAL_SELECTION = 'push-up';
const ALL_CATEGORIES = 'all';
type Point = { x: number; y: number };

export function initMapPrototype() {
  const root = document.querySelector<HTMLElement>('[data-map-prototype]');
  if (!root) return;
  const graph = JSON.parse(root.querySelector('[data-map-data]')!.textContent!) as MapPrototype;
  const sort = root.querySelector<HTMLSelectElement>('[data-map-order]')!;
  const layout = () => mapPoints(graph.nodes, sort.value === 'difficulty' ? 'difficulty' : 'specialisation');
  let points = layout();
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const svg = root.querySelector<SVGSVGElement>('[data-map-svg]')!;
  svg.setAttribute('viewBox', mapViewBox(points));
  const tooltip = root.querySelector<HTMLElement>('[data-map-tooltip]')!;
  const transform = root.querySelector<SVGGElement>('[data-map-transform]')!;
  const heading = root.querySelector<HTMLElement>('.map-heading')!;
  const compass = root.querySelector<HTMLElement>('.map-directions')!;
  const controls = root.querySelector<HTMLElement>('.map-zoom')!;
  const status = root.querySelector<HTMLElement>('[data-map-status]')!;
  const guides = directions.map(direction => ({
    direction,
    ray: svg.querySelector<SVGLineElement>(`[data-map-direction="${direction.pattern}"]`)!,
    label: compass.querySelector<HTMLElement>(`[data-map-direction="${direction.pattern}"]`)!,
  }));
  const nodeLayer = root.querySelector<SVGGElement>('[data-map-nodes]')!;
  const grid = root.querySelector<SVGRectElement>('[data-map-grid]')!;
  const edgeLayer = root.querySelector<SVGGElement>('[data-map-edges]')!;
  const search = root.querySelector<HTMLInputElement>('[data-map-search]')!;
  const inspector = root.querySelector<HTMLElement>('[data-map-inspector]')!;
  let selected = INITIAL_SELECTION;
  const category = root.querySelector<HTMLSelectElement>('[data-map-category]')!;
  const categoryOptions = Array.from(category.options, option => ({ option, label: option.text }));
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
  function showName(id: string) {
    if (pointer?.moved) return;
    const point = points.get(id)!;
    const pos = new DOMPoint(point.x, point.y).matrixTransform(transform.getScreenCTM()!);
    const area = svg.getBoundingClientRect();
    const right = compass.getBoundingClientRect().right - area.left;
    tooltip.textContent = byId.get(id)!.name;
    tooltip.hidden = false;
    const x = Math.max(0, Math.min(pos.x - area.left - tooltip.offsetWidth / 2, right - tooltip.offsetWidth));
    const above = pos.y - GEOMETRY.tooltipOffset - tooltip.offsetHeight;
    const y = (above < heading.getBoundingClientRect().bottom ? pos.y + GEOMETRY.tooltipOffset : above) - area.top;
    tooltip.style.transform = `translate(${x}px, ${y}px)`;
  }
  // Cover the visible area in graph coordinates, including the space outside the SVG viewBox.
  const fitGrid = () => {
    const matrix = transform.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    const bounds = svg.getBoundingClientRect();
    const start = new DOMPoint(bounds.left, bounds.top).matrixTransform(inverse);
    const end = new DOMPoint(bounds.right, bounds.bottom).matrixTransform(inverse);
    const origin = new DOMPoint(MAP_CENTER.x, MAP_CENTER.y).matrixTransform(matrix);
    const reach = Math.hypot(
      Math.max(Math.abs(start.x - MAP_CENTER.x), Math.abs(end.x - MAP_CENTER.x)),
      Math.max(Math.abs(start.y - MAP_CENTER.y), Math.abs(end.y - MAP_CENTER.y)),
    );
    const area = compass.getBoundingClientRect();
    const bottom = Math.min(controls.getBoundingClientRect().top, status.getBoundingClientRect().top, area.bottom) - GEOMETRY.labelGap;
    const top = Math.max(heading.getBoundingClientRect().bottom, area.top, Math.min(0, bottom - GEOMETRY.minCompassHeight)) + GEOMETRY.labelGap;
    const overview = svg.getScreenCTM()!;
    const sizes = guides.map(({ label }) => label.getBoundingClientRect());
    for (const [i, { direction, ray, label }] of guides.entries()) {
      ray.x2.baseVal.value = MAP_CENTER.x + direction.dx * reach;
      ray.y2.baseVal.value = MAP_CENTER.y + direction.dy * reach;
      const { width, height } = sizes[i]!;
      const point = directionLabel(origin, direction, {
        left: area.left + width / 2, right: area.right - width / 2,
        top: top + height / 2, bottom: bottom - height / 2,
      });
      // Reserve space for the full overview along narrow edges, independent of zoom.
      if (Math.abs(direction.dx) > Math.abs(direction.dy) && Math.abs(direction.dy) > Number.EPSILON) {
        const sign = Math.sign(direction.dy);
        const clearance = MAP_GRID.hitRadius * overview.a;
        for (const cell of points.values()) {
          const x = overview.a * cell.x + overview.e;
          if (Math.abs(x - point.x) > width / 2 + clearance) continue;
          const y = overview.d * cell.y + overview.f;
          const limit = y + sign * (height / 2 + clearance);
          if ((limit - point.y) * sign > 0) point.y = limit;
        }
        point.y = Math.max(top + height / 2, Math.min(bottom - height / 2, point.y));
      }
      label.style.transform = `translate(${point.x - area.left - width / 2}px, ${point.y - area.top - height / 2}px)`;
    }
    grid.x.baseVal.value = start.x;
    grid.y.baseVal.value = start.y;
    grid.width.baseVal.value = end.x - start.x;
    grid.height.baseVal.value = end.y - start.y;
  };
  const resize = new ResizeObserver(fitGrid);
  for (const element of [svg, heading, compass, controls, status]) resize.observe(element);
  window.addEventListener('scroll', fitGrid, { passive: true });
  const updateTransform = () => {
    tooltip.hidden = true;
    transform.setAttribute('transform', `translate(${pan.x} ${pan.y}) translate(${MAP_CENTER.x} ${MAP_CENTER.y}) scale(${zoom}) translate(${-MAP_CENTER.x} ${-MAP_CENTER.y})`);
    fitGrid();
  };
  const reset = () => { zoom = 1; pan = { x: 0, y: 0 }; updateTransform(); };

  function choose(id: string, fromPanel = false) {
    if (connecting && id !== selected) {
      if (!graph.edges.some((edge) => (edge.from === selected && edge.to === id) || (edge.to === selected && edge.from === id))) graph.edges.push({ from: selected, to: id, label: ui.related });
      connecting = false;
    } else selected = id;
    if (fromPanel) reset();
    render();
    showName(selected);
  }

  function renderDetails() {
    const node = byId.get(selected)!;
    inspector.querySelector('[data-map-name]')!.textContent = node.name;
    inspector.querySelector('[data-map-kind]')!.textContent = node.kind;
    const review = inspector.querySelector<HTMLElement>('[data-map-review]')!;
    review.dataset.review = node.reviewStatus;
    review.textContent = graph.reviewLabels[node.reviewStatus];
    inspector.querySelector('[data-map-selected-categories]')!.replaceChildren(...node.categories.map((id) => {
      const badge = document.createElement('span');
      badge.className = 'map-category-badge';
      badge.textContent = graph.categories.find((category) => category.id === id)!.label;
      return badge;
    }));
    inspector.querySelector('[data-map-description]')!.textContent = node.description;
    const open = inspector.querySelector<HTMLAnchorElement>('[data-map-open]')!;
    open.hidden = !node.href;
    const query = search.value.toLowerCase().trim();
    const candidates = node.variants.filter(variant => variant.href.includes('/exercises/'));
    const matchingMember = candidates.find(variant => variant.name.toLowerCase() === query)
      ?? (query && !node.name.toLowerCase().includes(query)
        ? candidates.find(variant => variant.name.toLowerCase().includes(query)) : undefined);
    if (node.href) open.href = matchingMember?.href ?? node.href;
    else open.removeAttribute('href');
    open.textContent = ui.open;
    const variants = inspector.querySelector<HTMLDetailsElement>('[data-map-variants]')!;
    variants.hidden = node.variants.length < 2;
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
      button.addEventListener('click', () => choose(other.id, true));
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
    const results = graph.nodes.filter(node => !query || node.name.toLowerCase().includes(query)
      || node.variants.some(variant => variant.name.toLowerCase().includes(query)));
    const counts = new Map<string, number>([[ALL_CATEGORIES, results.length]]);
    for (const node of results) {
      for (const id of node.categories) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const { option, label } of categoryOptions) option.text = `${label} (${counts.get(option.value) ?? 0})`;
    const matches = category.value === ALL_CATEGORIES ? results : results.filter(node => node.categories.some(id => id === category.value));
    if (matches.length && !matches.some((node) => node.id === selected)) selected = matches[0]!.id;
    const pattern = matches.length ? byId.get(selected)?.pattern : undefined;
    for (const { direction, ray, label } of guides) {
      ray.classList.toggle('is-current', direction.pattern === pattern);
      label.classList.toggle('is-current', direction.pattern === pattern);
    }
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
      const group = make('g', {
        transform: `translate(${point.x} ${point.y})`, role: 'button', tabindex: 0,
        'aria-label': [node.name, node.kind, ...labels].join(', '),
        'aria-description': graph.reviewLabels[node.reviewStatus],
        'aria-pressed': String(node.id === selected),
        class: `map-node${node.id === selected ? ' is-selected' : adjacent.has(node.id) ? ' is-neighbor' : ' is-dim'}`,
        'data-node': node.id, 'data-review': node.reviewStatus,
      });
      group.append(make('circle', { r: MAP_GRID.hitRadius, fill: 'transparent' }), make('circle', { r: GEOMETRY.haloRadius, class: 'node-halo' }), make('circle', { class: 'node-dot' }));
      group.addEventListener('pointerenter', () => showName(node.id));
      group.addEventListener('pointerleave', () => { tooltip.hidden = true; });
      group.addEventListener('focus', () => showName(node.id));
      group.addEventListener('blur', () => { tooltip.hidden = true; });
      group.addEventListener('click', () => { if (!pointer?.moved) choose(node.id); });
      group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(node.id); } });
      nodeLayer.append(group);
    }
    root!.querySelector<HTMLElement>('[data-map-empty]')!.hidden = matches.length > 0;
    inspector.hidden = matches.length === 0;
    status.textContent = ui.status.replace('{nodes}', String(nodes.length)).replace('{edges}', String(edges.length));
    renderDetails(); updateTransform();
    root!.dataset.ready = 'true';
  }

  category.addEventListener('change', () => { reset(); render(); });
  search.addEventListener('input', () => { reset(); render(); });
  inspector.querySelector('[data-map-connect]')!.addEventListener('click', () => { connecting = !connecting; render(); });
  sort.addEventListener('change', () => { points = layout(); reset(); render(); });
  function zoomAt(inward: boolean, anchor: Point) {
    const next = Math.max(GEOMETRY.minZoom, Math.min(GEOMETRY.maxZoom, zoom * (inward ? GEOMETRY.zoomStep : 1 / GEOMETRY.zoomStep)));
    const factor = next / zoom;
    pan.x += (anchor.x - MAP_CENTER.x - pan.x) * (1 - factor);
    pan.y += (anchor.y - MAP_CENTER.y - pan.y) * (1 - factor);
    zoom = next;
    updateTransform();
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-map-zoom]')) button.addEventListener('click', () => {
    if (button.dataset.mapZoom === 'reset') reset();
    else zoomAt(button.dataset.mapZoom === 'in', MAP_CENTER);
  });
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    const anchor = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    zoomAt(event.deltaY < 0, anchor);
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
