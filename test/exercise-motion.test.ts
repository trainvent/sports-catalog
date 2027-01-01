import { expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { AnimationClip, AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCatalog } from '../lib/model/load.ts';
import { defaultSelections, presetSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { configurationMotion } from '../site/src/lib/exercise-motion.ts';
import { squats } from '../site/src/scripts/athlete/squats.js';

const root = new URL('../site/public/models/athlete/', import.meta.url);
const file = async (path: string) => gunzipSync(await readFile(new URL(path, root)));
const motions = new Map<string, string>();
const { compositions, variants } = await loadCatalog();
const pendingClips = new Set(variants.filter(v => v.sources.some(source => source.source === 'kinestet-skill-tree')).map(v => v.id));
pendingClips.add('tuck-straddle-planche-push-up');
const newTuners = new Set(['ab-rollout', 'fedb-plank']);

it('preserves every existing clip, including partial presets, and never shows a substitute for new skills', () => {
  for (const definition of compositions) {
    for (const preset of [undefined, ...definition.presets]) {
      const input = preset ? presetSelections(definition, preset) : defaultSelections(definition);
      const label = [definition.id, preset?.variantId, preset?.setupId].join('/');
      const clip = configurationMotion(definition, resolveConfiguration(definition, input));
      const pending = newTuners.has(definition.id) || pendingClips.has(preset?.variantId ?? definition.presets[0]!.variantId);
      if (pending) expect(clip, label).toBeUndefined();
      else expect(clip, label).toBeTruthy();
      if (clip) motions.set(label, clip);
      for (const field of definition.tuners) if (field.type === 'seconds') input[field.id] = 2.5;
      expect(configurationMotion(definition, resolveConfiguration(definition, input)), label).toBe(clip);
    }
  }
  expect(motions.get('squat/squat-back/source-barbell')).toBe('SquatBack');
  expect(motions.get('squat/squat-jump/source-barbell')).toBe('SquatJumpBack');
  expect(motions.get('dip/dip-upright/gymnastic-rings')).toBe('DipRings');
  expect(motions.get('pull-up/chin-up/straight-bar-dip-belt')).toBe('ChinCloseBelt');
  expect(motions.get('push-up/push-up-decline/source-exercise-ball')).toBe('DeclineBall');
});

it('loads the shared athlete without clips and binds each selected movement separately', async () => {
  const bytes = await file('model.glb.gz');
  const { scene, animations } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
  expect(animations).toHaveLength(0);
  const mixer = new AnimationMixer(scene);
  const wrist = scene.getObjectByName('handL')!;
  const selected = new Set<string>();
  for (const d of compositions)
    for (const preset of d.presets) {
      const id = configurationMotion(d, resolveConfiguration(d, presetSelections(d, preset)));
      if (!id) continue;
      selected.add(squats.clips.find((c) => c.id === id)?.motion ?? id);
    }
  for (const name of selected) {
    const clip = AnimationClip.parse(JSON.parse((await file(name + '.json.gz')).toString()));
    expect(clip.name).toBe(name);
    mixer.clipAction(clip).play();
    mixer.setTime(clip.duration / 2);
    expect(wrist.getWorldPosition(new Vector3()).toArray().every(Number.isFinite), name).toBe(true);
    mixer.stopAllAction();
    mixer.uncacheClip(clip);
  }
}, 60000);
