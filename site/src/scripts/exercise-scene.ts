import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PUSH_UP_PREVIEW as ui } from '../lib/animation-preview.ts';
import { advancePushUp, type PushUpTempo } from '../lib/push-up-tempo.ts';
import { squatGear, drillGear } from './athlete/squat-gear.js';
import { contactInterpolator } from './athlete/contacts.js';
import { squats, squatTime } from './athlete/squats.js';
import { shadeJoints } from './athlete/anatomy.js';

const modelPath = '/models/athlete/';
const viewMargin = 1.22;
const sky = 0xffffff,
  ground = 0xa2aba6,
  gridColor = 0x829890;
const frameBones = [
  'head',
  'handL',
  'handR',
  'footL',
  'footR',
  'shinL',
  'shinR',
  'forearmL',
  'forearmR',
  'pelvis',
];
const samples = 12;
const ringAnchor = 4.02;
const endpointEpsilon = 1e-7;
const minimumSpan = 1.16;
const upFirst = /^(PullUp|MuscleUp|StepUp|ChinClose|Row|Transition)/;
const steady = /^(BearCrawl|Walk|Balance)/;
const repeat = /^(PullUpRocky|PullUpSides)$/;
const modelFile = 'model.glb.gz';
const clipFile = (name: string) => name + '.json.gz';

async function asset(file: string, signal: AbortSignal) {
  const response = await fetch(modelPath + file, { signal });
  if (!response.ok) throw new Error(file);
  const bytes = await response.arrayBuffer();
  const header = new Uint8Array(bytes);
  if (header[0] !== 0x1f || header[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export function exerciseScene(root: HTMLElement, autoplay: boolean, initial: PushUpTempo) {
  const stage = root.querySelector<HTMLElement>('[data-animation-stage]')!;
  const status = root.querySelector<HTMLElement>('[data-animation-status]')!;
  const controls = root.querySelector<HTMLElement>('[data-animation-controls]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-animation-play]')!;
  const scrub = root.querySelector<HTMLInputElement>('[data-animation-scrub]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-animation-reset]')!;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, ui.maxPixelRatio));
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.tabIndex = 0;
  stage.append(renderer.domElement);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(sky, 2);
  sun.position.set(-2, 4, -3);
  const floor = new T.GridHelper(6, 24, gridColor, gridColor);
  floor.material.transparent = true;
  floor.material.opacity = 0.24;
  scene.add(sun, new T.HemisphereLight(sky, ground, 2), floor);
  const camera = new T.PerspectiveCamera(ui.cameraFov, 1, ui.near, ui.far);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enablePan = false;
  const bounds = new T.Box3();
  const direction = new T.Vector3();
  const loader = new GLTFLoader();
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const athlete = asset(modelFile, signal)
    .then((bytes) => loader.parseAsync(bytes, ''))
    .then(({ scene: model }) => {
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.frustumCulled = false;
        if (o.material.name === 'Covered') o.visible = false;
        if (o.material.name === 'Panel')
          Object.assign(o.material, { transparent: true, opacity: 0.35, depthWrite: false });
        shadeJoints(o);
      });
      model.visible = false;
      scene.add(model);
      return { model, mixer: new T.AnimationMixer(model) };
    });
  let motion = '',
    position = 0,
    tempo = initial,
    playing = autoplay,
    visible = true,
    inView = false;
  let previous = performance.now();
  const draw = () => renderer.render(scene, camera);
  orbit.addEventListener('change', draw);
  let pending: AbortController | undefined;
  let pose: ((phase: number) => void) | undefined;
  let gear: ReturnType<typeof drillGear>;
  let mixer: T.AnimationMixer | undefined;
  const fit = () => {
    if (bounds.isEmpty()) return;
    const size = bounds.getSize(new T.Vector3());
    const height = Math.max(minimumSpan, size.y + 0.38, (Math.hypot(size.x, size.z) + 0.4) / camera.aspect);
    const distance = (viewMargin * height) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    bounds.getCenter(orbit.target);
    camera.position.copy(orbit.target).addScaledVector(direction, distance);
    orbit.minDistance = 0.4;
    orbit.maxDistance = distance * 3;
    orbit.update();
  };
  const resize = new ResizeObserver(() => {
    if (!stage.clientWidth || !stage.clientHeight) return;
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    fit();
    draw();
  });
  resize.observe(stage);
  function frame(now: number) {
    const delta = Math.max(0, now - previous) / ui.millisecondsPerSecond;
    previous = now;
    if (playing && pose) {
      const timing = upFirst.test(motion)
        ? { eccentric: tempo.concentric, concentric: tempo.eccentric }
        : tempo;
      const reps = repeat.test(motion) ? 2 : 1;
      const phase = (position * reps) % 1;
      const next = advancePushUp(phase, delta, timing);
      position = steady.test(motion)
        ? (position + delta / (tempo.concentric + tempo.eccentric)) % 1
        : ((Math.floor(position * reps) + (next < phase ? 1 : 0) + next) / reps) % 1;
      pose(position);
      scrub.value = String(Math.round(position * ui.scrubSteps));
    }
    renderer.render(scene, camera);
  }
  function loop() {
    previous = performance.now();
    renderer.setAnimationLoop(
      !signal.aborted && visible && inView && !document.hidden && pose && playing ? frame : null,
    );
  }
  const intersection = new IntersectionObserver(([entry]) => {
    inView = !!entry?.isIntersecting;
    loop();
  });
  intersection.observe(stage);
  document.addEventListener('visibilitychange', loop, { signal });
  function setPlaying(value: boolean) {
    playing = value;
    loop();
    play.textContent = value ? ui.pause : ui.play;
    play.setAttribute('aria-pressed', String(value));
  }
  setPlaying(autoplay);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
    'change',
    (event) => {
      if (event.matches) setPlaying(false);
    },
    { signal },
  );
  play.addEventListener('click', () => setPlaying(!playing), { signal });
  reset.addEventListener('click', fit, { signal });
  scrub.addEventListener(
    'input',
    () => {
      setPlaying(false);
      position = Number(scrub.value) / ui.scrubSteps;
      pose?.(position);
      renderer.render(scene, camera);
    },
    { signal },
  );
  function clear() {
    pending?.abort();
    pose = undefined;
    loop();
    gear?.dispose();
    gear = undefined;
    mixer?.stopAllAction();
    if (mixer) mixer.uncacheRoot(mixer.getRoot());
    renderer.clear();
    controls.hidden = true;
    status.hidden = false;
  }
  function unavailable() {
    clear();
    root.dataset.state = 'error';
    status.textContent = ui.unavailable;
    motion = '';
  }
  renderer.domElement.addEventListener('webglcontextlost', unavailable, { signal });
  async function change(id: string, timing: PushUpTempo, label: string) {
    tempo = timing;
    renderer.domElement.setAttribute('aria-label', label);
    if (motion === id) return;
    clear();
    motion = id;
    root.dataset.state = 'loading';
    status.textContent = ui.loading;
    const request = new AbortController();
    pending = request;
    const squat = squats.clips.find((c) => c.id === id);
    const name = squat?.motion ?? id;
    try {
      const [body, bytes] = await Promise.all([athlete, asset(clipFile(name), request.signal)]);
      if (request.signal.aborted) return;
      const clip = T.AnimationClip.parse(JSON.parse(new TextDecoder().decode(bytes)));
      if (clip.name !== name) throw new Error(name);
      const { model } = body;
      mixer = body.mixer;
      mixer.clipAction(clip).play();
      const current = { ...body, duration: clip.duration, physics: undefined };
      const plant = contactInterpolator(current, clip);
      gear = squat ? squatGear(scene, current, squat.settings) : drillGear(scene, current, id);
      pose = (phase) => {
        const progress = squat ? squatTime(squat.settings, phase) : phase;
        body.mixer.setTime(Math.min(progress, 1 - endpointEpsilon) * clip.duration);
        plant?.(progress);
        gear?.sync();
      };
      bounds.makeEmpty();
      const bones = frameBones.map((key) => model.getObjectByName(key)!);
      const point = new T.Vector3();
      for (let i = 0; i <= samples; i++) {
        pose(i / samples);
        for (const bone of bones) bounds.expandByPoint(bone.getWorldPosition(point));
      }
      if (gear && !['RowStraps', 'StrapPress'].includes(id))
        bounds.union(new T.Box3().setFromObject(gear.root));
      if (/^(DipRings|RingPike|MuscleUpRings)/.test(id)) bounds.expandByPoint(new T.Vector3(0, ringAnchor, 0));
      direction.set(1, 0.2, -0.6);
      if (/^(Dip|PullUp|Chin|Transition|MuscleUp|RingPike)/.test(id)) direction.set(0.65, 0.16, -1);
      if (/^(BenchDip|StrapPress)/.test(id)) direction.set(1, 0.25, 0.52);
      if (id.startsWith('Row')) direction.set(1, 0.25, -0.72);
      direction.normalize();
      position = 0;
      scrub.value = '0';
      pose(position);
      model.visible = true;
      fit();
      status.hidden = true;
      controls.hidden = false;
      root.dataset.state = 'ready';
      draw();
      loop();
    } catch (error) {
      if (!request.signal.aborted) {
        console.error(error);
        unavailable();
      }
    }
  }
  function dispose() {
    lifetime.abort();
    clear();
    resize.disconnect();
    intersection.disconnect();
    orbit.removeEventListener('change', draw);
    orbit.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  }
  return {
    change,
    dispose,
    setVisible(value: boolean) {
      visible = value;
      loop();
      if (value && pose && !playing) draw();
    },
  };
}
