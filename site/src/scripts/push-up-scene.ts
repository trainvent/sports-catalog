import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PUSH_UP_PREVIEW as ui } from '../lib/animation-preview.ts';
import { advancePushUp, type PushUpTempo } from '../lib/push-up-tempo.ts';
import { createBackPlate } from './push-up-props.ts';
import { createPushUpHandles } from './push-up-handles.ts';
import { measurePushUpScene } from './push-up-contact.ts';

const SCENE = {
  body: 0x92aaa2,
  sky: 0xffffff,
  ground: 0x424e47,
  grid: 0x52645b,
  lightIntensity: 2,
  gridDivisions: 12,
  gridOpacity: 0.25,
  floorScale: 2,
  maxZoomFactor: 3,
  framingMargin: 1.15,
  lightPosition: new THREE.Vector3(3, 5, 2),
  cameraDirection: new THREE.Vector3(0.3, 0.45, 1).normalize(),
} as const;

export async function createPushUpScene(root: HTMLElement, autoplay: boolean, initialTempo: PushUpTempo) {
  const stage = root.querySelector<HTMLElement>('[data-animation-stage]')!;
  const status = root.querySelector<HTMLElement>('[data-animation-status]')!;
  const controlsElement = root.querySelector<HTMLElement>('[data-animation-controls]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-animation-play]')!;
  const scrub = root.querySelector<HTMLInputElement>('[data-animation-scrub]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-animation-reset]')!;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, ui.maxPixelRatio));
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', ui.canvasLabel);
  renderer.domElement.tabIndex = 0;
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(SCENE.sky, SCENE.ground, SCENE.lightIntensity));
  const sun = new THREE.DirectionalLight(SCENE.sky, SCENE.lightIntensity);
  sun.position.copy(SCENE.lightPosition);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(ui.cameraFov, 1, ui.near, ui.far);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.enablePan = false;
  let visible = !root.hidden;
  let intersecting = true;
  let playing = autoplay;
  let disposed = false;
  let mixer: THREE.AnimationMixer | undefined;
  let handles: ReturnType<typeof createPushUpHandles> | undefined;
  let grounding: ReturnType<typeof measurePushUpScene>['grounding'] | undefined;
  const model = new THREE.Group();
  scene.add(model);
  const bounds = new THREE.Box3();
  let lastTime = performance.now();
  let tempo = initialTempo;
  let position = 0;
  let duration = 0;
  const setPlaying = (value: boolean) => {
    lastTime = performance.now();
    playing = value;
    play.textContent = value ? ui.pause : ui.play;
    play.setAttribute('aria-pressed', String(value));
  };
  const frame = () => {
    const now = performance.now();
    const delta = (now - lastTime) / ui.millisecondsPerSecond;
    lastTime = now;
    handles?.restore();
    grounding?.restore();
    if (playing && mixer) {
      position = advancePushUp(position, delta, tempo);
      mixer.setTime(position * duration);
      scrub.value = String(Math.round(position * ui.scrubSteps));
    }
    grounding?.update(handles?.pitch());
    handles?.update();
    orbit.update();
    renderer.render(scene, camera);
  };
  const updateLoop = () => {
    lastTime = performance.now();
    renderer.setAnimationLoop(!disposed && visible && intersecting && !document.hidden ? frame : null);
  };
  const fit = () => {
    if (bounds.isEmpty()) return;
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const vertical = THREE.MathUtils.degToRad(camera.fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    const distance = (size.length() / 2) / Math.sin(Math.min(vertical, horizontal) / 2) * SCENE.framingMargin;
    camera.position.copy(center).addScaledVector(SCENE.cameraDirection, distance);
    orbit.target.copy(center);
    orbit.minDistance = size.length() / 2;
    orbit.maxDistance = distance * SCENE.maxZoomFactor;
    orbit.update();
  };
  let sized = false;
  const resize = new ResizeObserver(() => {
    if (!stage.clientWidth || !stage.clientHeight) return;
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    if (!sized && !bounds.isEmpty()) { fit(); sized = true; }
  });
  resize.observe(stage);
  const intersection = new IntersectionObserver(([entry]) => { intersecting = entry?.isIntersecting ?? false; updateLoop(); });
  intersection.observe(stage);
  const visibility = () => updateLoop();
  document.addEventListener('visibilitychange', visibility);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionChanged = () => { if (motion.matches) setPlaying(false); };
  motion.addEventListener('change', motionChanged);
  const toggle = () => setPlaying(!playing);
  const seek = () => {
    setPlaying(false);
    position = Number(scrub.value) / ui.scrubSteps;
    handles?.restore();
    grounding?.restore();
    mixer?.setTime(position * duration);
    grounding?.update(handles?.pitch());
    handles?.update();
  };
  const contextLost = (event: Event) => {
    event.preventDefault();
    status.textContent = ui.unavailable;
    status.hidden = false;
    controlsElement.hidden = true;
    root.dataset.state = 'error';
    dispose();
  };
  renderer.domElement.addEventListener('webglcontextlost', contextLost);
  play.addEventListener('click', toggle);
  scrub.addEventListener('input', seek);
  reset.addEventListener('click', fit);
  function dispose() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    resize.disconnect();
    intersection.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    motion.removeEventListener('change', motionChanged);
    play.removeEventListener('click', toggle);
    scrub.removeEventListener('input', seek);
    reset.removeEventListener('click', fit);
    renderer.domElement.removeEventListener('webglcontextlost', contextLost);
    orbit.dispose();
    mixer?.stopAllAction();
    mixer?.uncacheRoot(model);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  try {
    const gltf = await new GLTFLoader().loadAsync(ui.asset);
    model.add(gltf.scene);
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.vertexColors = false;
          material.color.setHex(SCENE.body);
          material.metalness = 0;
          material.roughness = 1;
          material.needsUpdate = true;
        }
      }
    });
    const clips = gltf.animations.slice().sort((a, b) => b.duration - a.duration);
    if (!clips.length) throw new Error('Push-up asset has no animation');
    duration = clips[0]!.duration;
    mixer = new THREE.AnimationMixer(model);
    for (const clip of clips) mixer.clipAction(clip).play();
    const plate = createBackPlate(gltf.scene);
    const measured = measurePushUpScene(model, gltf.scene, mixer, duration, () => plate.sampleClearance());
    grounding = measured.grounding;
    bounds.copy(measured.bounds);
    plate.attach();
    const size = bounds.getSize(new THREE.Vector3());
    if (size.z > size.x) model.rotation.y = Math.PI / 2;
    mixer.setTime(0);
    model.updateWorldMatrix(true, true);
    handles = createPushUpHandles(gltf.scene, model, measured.floorY, measured.pivot.z);
    // Rotating the sampled envelope keeps the camera clear for the whole rep.
    bounds.applyMatrix4(new THREE.Matrix4().makeRotationY(model.rotation.y));
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -measured.floorY, -center.z);
    bounds.translate(model.position);
    const floorSize = bounds.getSize(new THREE.Vector3()).length() * SCENE.floorScale;
    const floor = new THREE.GridHelper(floorSize, SCENE.gridDivisions, SCENE.grid, SCENE.grid);
    const material = floor.material as THREE.Material;
    material.transparent = true;
    material.opacity = SCENE.gridOpacity;
    scene.add(floor);
    camera.aspect = stage.clientWidth / Math.max(stage.clientHeight, 1);
    camera.updateProjectionMatrix();
    fit();
    sized = stage.clientWidth > 0;
    status.hidden = true;
    controlsElement.hidden = false;
    setPlaying(autoplay);
    root.dataset.state = 'ready';
    updateLoop();
    return {
      setVisible(value: boolean) { visible = value; updateLoop(); },
      setTempo(value: PushUpTempo) { tempo = value; },
      setPose(options: { plate: boolean; handles: boolean; oneArm: boolean }) {
        plate.setVisible(options.plate);
        handles!.setVisible(options.handles);
        handles!.setOneArm(options.oneArm, options.plate);
        renderer.domElement.setAttribute('aria-label', options.oneArm ? ui.oneArmCanvasLabel : ui.canvasLabel);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
