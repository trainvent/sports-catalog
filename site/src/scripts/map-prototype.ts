import { MAP_PROTOTYPE_LAYOUTS as layouts, MAP_PROTOTYPE_UI as ui, type MapNode, type MapPrototype } from '../lib/map-prototype.ts';

const GEOMETRY = {
  width: 1000, height: 680, centerX: 470, centerY: 350,
  radiusX: 330, radiusY: 245, localRadius: 205, nodeRadius: 7, variantRadius: 5, haloRadius: 21, hitRadius: 24,
  labelY: 27, labelLength: 26, labelEllipsis: '…', atlasColumns: 5, atlasX: 115, atlasY: 155, atlasGapX: 175, atlasGapY: 85,
  zoomStep: 1.2, minZoom: 0.5, maxZoom: 3, dragThreshold: 4, padding: 55,
} as const;
const SVG_NS = 'http://www.w3.org/2000/svg';
const INITIAL_SELECTION = 'mike-tyson-push-up';
type Point = { x: number; y: number };

export function initMapPrototype() {
  const root = document.querySelector<HTMLElement>('[data-map-prototype]');
  if (!root) return;
  const graph = JSON.parse(root.querySelector('[data-map-data]')!.textContent!) as MapPrototype;
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const svg = root.querySelector<SVGSVGElement>('[data-map-svg]')!;
  const transform = root.querySelector<SVGGElement>('[data-map-transform]')!;
  const nodeLayer = root.querySelector<SVGGElement>('[data-map-nodes]')!;
  const edgeLayer = root.querySelector<SVGGElement>('[data-map-edges]')!;
  const bandLayer = root.querySelector<SVGGElement>('[data-map-bands]')!;
  const search = root.querySelector<HTMLInputElement>('[data-map-search]')!;
  const inspector = root.querySelector<HTMLElement>('[data-map-inspector]')!;
  let selected = INITIAL_SELECTION;
  let category = ui.all as string;
  let connecting = false;
  let variant = new URLSearchParams(location.search).get('variant') ?? layouts[0].id;
  if (!layouts.some((layout) => layout.id === variant)) variant = layouts[0].id;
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
  const updateTransform = () => transform.setAttribute('transform', `translate(${pan.x} ${pan.y}) translate(${GEOMETRY.centerX} ${GEOMETRY.centerY}) scale(${zoom}) translate(${-GEOMETRY.centerX} ${-GEOMETRY.centerY})`);
  const reset = () => { zoom = 1; pan = { x: 0, y: 0 }; updateTransform(); };

  function choose(id: string) {
    if (connecting && id !== selected) {
      if (!graph.edges.some((edge) => (edge.from === selected && edge.to === id) || (edge.to === selected && edge.from === id))) graph.edges.push({ from: selected, to: id, label: ui.related });
      connecting = false;
    } else selected = id;
    reset();
    render();
  }

  function positions(nodes: MapNode[]): Map<string, Point> {
    const result = new Map<string, Point>();
    if (variant === 'B') {
      const groups = ['Calisthenics', 'Yoga'];
      for (const [groupIndex, group] of groups.entries()) {
        const members = nodes.filter((node) => node.category === group);
        for (const [index, node] of members.entries()) result.set(node.id, {
          x: GEOMETRY.atlasX + index % GEOMETRY.atlasColumns * GEOMETRY.atlasGapX,
          y: GEOMETRY.atlasY + Math.floor(index / GEOMETRY.atlasColumns) * GEOMETRY.atlasGapY + groupIndex * (GEOMETRY.height - GEOMETRY.atlasY - GEOMETRY.atlasGapY),
        });
      }
    } else if (variant === 'C') {
      result.set(selected, { x: GEOMETRY.centerX, y: GEOMETRY.centerY });
      const others = nodes.filter((node) => node.id !== selected);
      for (const [index, node] of others.entries()) {
        const angle = index / Math.max(others.length, 1) * Math.PI * 2 - Math.PI / 2;
        result.set(node.id, { x: GEOMETRY.centerX + Math.cos(angle) * GEOMETRY.localRadius, y: GEOMETRY.centerY + Math.sin(angle) * GEOMETRY.localRadius });
      }
    } else {
      const groups = [
        { ids: ['push-up', 'mike-tyson-push-up', 'pike-push-up', 'variant:push-up-close', 'variant:push-up-wide', 'variant:push-up-one-arm'], x: 245, y: 260, rx: 135, ry: 120 },
        { ids: ['pull-up', 'chin-up', 'scapular-pull-up', 'inverted-row', 'variant:high-pull', 'variant:high-pull-chest-to-bar-intent'], x: 505, y: 475, rx: 135, ry: 100 },
        { ids: ['handstand-push-up', 'wall-handstand', 'handstand-walk', 'inverted-ring-pike'], x: 520, y: 190, rx: 125, ry: 85 },
        { ids: ['muscle-up', 'muscle-up-transition', 'dip'], x: 175, y: 515, rx: 100, ry: 65 },
        { ids: ['pistol-squat', 'bear-crawl'], x: 380, y: 95, rx: 75, ry: 20 },
        { ids: ['sketch:downward-dog'], x: 675, y: 320, rx: 0, ry: 0 },
      ];
      for (const group of groups) for (const [index, id] of group.ids.entries()) {
        const angle = index / group.ids.length * Math.PI * 2;
        result.set(id, { x: group.x + Math.cos(angle) * group.rx, y: group.y + Math.sin(angle) * group.ry });
      }
      for (const [index, node] of nodes.filter((node) => !result.has(node.id)).entries()) result.set(node.id, { x: GEOMETRY.padding + index * GEOMETRY.atlasGapX, y: GEOMETRY.height - GEOMETRY.padding });
    }
    return result;
  }

  function renderDetails() {
    const node = byId.get(selected)!;
    inspector.querySelector('[data-map-name]')!.textContent = node.name;
    inspector.querySelector('[data-map-kind]')!.textContent = node.kind;
    inspector.querySelector('[data-map-selected-category]')!.textContent = node.category;
    (inspector.querySelector('[data-map-selected-category]') as HTMLElement).dataset.category = node.category;
    inspector.querySelector('[data-map-description]')!.textContent = node.description;
    const open = inspector.querySelector<HTMLAnchorElement>('[data-map-open]')!;
    open.hidden = !node.href;
    if (node.href) open.href = node.href;
    else open.removeAttribute('href');
    open.textContent = node.kind === 'Variant' ? ui.openVariant : ui.open;
    const list = inspector.querySelector('[data-map-connections]')!;
    list.replaceChildren();
    for (const edge of graph.edges.filter((edge) => edge.from === selected || edge.to === selected)) {
      const other = byId.get(edge.from === selected ? edge.to : edge.from)!;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.selectNode = other.id;
      const relation = document.createElement('small');
      relation.textContent = edge.from === selected ? edge.label : edge.label === 'Variant of' ? 'Has variant' : edge.label === 'Moves toward' ? 'Approached by' : edge.label === 'Includes a phase of' ? 'A phase in' : edge.label;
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
    root!.dataset.layout = variant;
    const query = search.value.toLowerCase().trim();
    const matches = graph.nodes.filter((node) => (!query || node.name.toLowerCase().includes(query)) && (category === ui.all || node.category === category));
    if (matches.length && !matches.some((node) => node.id === selected)) selected = matches[0]!.id;
    const adjacent = neighbors(selected);
    const nodes = matches.filter((node) => variant !== 'C' || node.id === selected || adjacent.has(node.id) || connecting);
    const edges = graph.edges.filter((edge) => nodes.some((node) => node.id === edge.from) && nodes.some((node) => node.id === edge.to));
    const points = positions(nodes);
    nodeLayer.replaceChildren(); edgeLayer.replaceChildren(); bandLayer.replaceChildren();
    if (variant === 'B') {
      for (const [index, label] of ['Calisthenics', 'Yoga'].entries()) {
        if (!nodes.some((node) => node.category === label)) continue;
        const y = index ? GEOMETRY.height - GEOMETRY.atlasY + GEOMETRY.atlasGapY / 2 : GEOMETRY.atlasY - GEOMETRY.atlasGapY / 2;
        const text = make('text', { x: GEOMETRY.padding, y, class: 'map-band-label' });
        text.textContent = label;
        bandLayer.append(text);
      }
    }
    for (const edge of edges) {
      const from = points.get(edge.from)!; const to = points.get(edge.to)!;
      const active = edge.from === selected || edge.to === selected;
      edgeLayer.append(make('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: `map-edge${active ? ' is-connected' : ''}` }));
      if (active && variant === 'C') {
        const label = make('text', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, 'text-anchor': 'middle', class: 'map-edge-label' });
        label.textContent = edge.label; edgeLayer.append(label);
      }
    }
    for (const node of nodes) {
      const point = points.get(node.id)!;
      const group = make('g', { transform: `translate(${point.x} ${point.y})`, role: 'button', tabindex: 0, 'aria-label': `${node.name}, ${node.kind}, ${node.category}`, 'aria-pressed': String(node.id === selected), class: `map-node${node.id === selected ? ' is-selected' : adjacent.has(node.id) ? ' is-neighbor' : ' is-dim'}`, 'data-node': node.id, 'data-category': node.category });
      const title = make('title'); title.textContent = node.name;
      group.append(title, make('circle', { r: GEOMETRY.hitRadius, fill: 'transparent' }), make('circle', { r: GEOMETRY.haloRadius, class: 'node-halo' }), make('circle', { r: node.kind === 'Variant' ? GEOMETRY.variantRadius : GEOMETRY.nodeRadius, class: 'node-dot' }));
      const label = make('text', { y: GEOMETRY.labelY, 'text-anchor': 'middle' }); label.textContent = shorten(node.name);
      label.style.visibility = variant === 'A' && node.id !== selected && !adjacent.has(node.id) ? 'hidden' : 'visible';
      group.append(label);
      group.addEventListener('pointerenter', () => { label.style.visibility = 'visible'; });
      group.addEventListener('pointerleave', () => { if (variant === 'A' && node.id !== selected && !adjacent.has(node.id)) label.style.visibility = 'hidden'; });
      group.addEventListener('focus', () => { label.style.visibility = 'visible'; });
      group.addEventListener('click', () => { if (!pointer?.moved) choose(node.id); });
      group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(node.id); } });
      nodeLayer.append(group);
    }
    const directory = root!.querySelector('[data-map-directory]')!; directory.replaceChildren();
    for (const node of matches) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = node.name;
      button.setAttribute('aria-pressed', String(node.id === selected));
      button.addEventListener('click', () => choose(node.id)); directory.append(button);
    }
    root!.querySelector<HTMLElement>('[data-map-empty]')!.hidden = matches.length > 0;
    inspector.hidden = matches.length === 0;
    root!.querySelector('[data-map-status]')!.textContent = ui.status.replace('{nodes}', String(nodes.length)).replace('{edges}', String(edges.length));
    root!.querySelector('[data-sketch-label]')!.textContent = `${variant} · ${layouts.find((layout) => layout.id === variant)!.name}`;
    renderDetails(); updateTransform();
    root!.dataset.ready = 'true';
  }

  function changeLayout(step: number) {
    variant = layouts[(layouts.findIndex((layout) => layout.id === variant) + step + layouts.length) % layouts.length]!.id;
    const url = new URL(location.href); url.searchParams.set('variant', variant); history.replaceState(null, '', url);
    reset(); render();
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sketch-step]')) button.addEventListener('click', () => changeLayout(Number(button.dataset.sketchStep)));
  document.addEventListener('keydown', (event) => {
    if ((event.target as Element).closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); changeLayout(event.key === 'ArrowLeft' ? -1 : 1); }
  });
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
    const scale = GEOMETRY.width / svg.getBoundingClientRect().width;
    pan = { x: pointer.pan.x + dx * scale, y: pointer.pan.y + dy * scale }; updateTransform();
  });
  window.addEventListener('pointerup', () => { setTimeout(() => { pointer = null; }, 0); });
  window.addEventListener('popstate', () => { variant = new URLSearchParams(location.search).get('variant') ?? layouts[0].id; reset(); render(); });
  render();
}
