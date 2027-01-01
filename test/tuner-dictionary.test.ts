import { expect, it } from 'vitest';
import { compositionTexts, defaultSelections, resolveConfiguration, type CompositionDefinition } from '../lib/model/composition.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { resolveTunerNames, sharedEnglish } from '../lib/model/tuner-dictionary.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { presetLabel } from '../site/src/lib/tuner-presets.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { tunerProblemText } from '../site/src/lib/tuner-controls.ts';

const raw = await loadCatalog();
const data = await siteData();
const names = (definitions: CompositionDefinition[]) =>
  new Map(definitions.flatMap(compositionTexts).map(text => [text.id, text.name]));
const labels = names(data.catalog.compositions);

it('shares common terms across exercises while preserving contextual labels and English', () => {
  for (const [en, de] of [['Floor', 'Boden'], ['Rings', 'Ringe'], ['Progression', 'Stufe'], ['Parallel bars', 'Barren']]) {
    const matches = [...labels.values()].filter(name => name.en === en);
    expect(matches.length).toBeGreaterThan(1);
    expect(matches.every(name => name.de === de), en).toBe(true);
  }
  for (const id of ['back-lever', 'bar-pullover', 'front-lever', 'skin-the-cat']) {
    expect(labels.get(id + '/equipment/bar')).toEqual({ en: 'Bar', de: 'Reck' });
  }
  expect(labels.get('pull-up/equipment/bar')?.de).toBe('Gerade Stange');
  expect(labels.get('squat/load-device/barbell')?.de).toBe('Langhantel');
  expect(labels.get('muscle-up/equipment/bar')?.de).toBe('Stange');
  expect(labels.get('dip/equipment/rings')?.de).toBe('Turnringe');
  expect(labels.get('split-squat/rear-foot/floor')?.de).not.toBe('Boden');
  expect(labels.get('shrimp-squat/support/hand')?.de).toBe('Mit Halt');
  expect(labels.get('pistol-squat/support/hand')?.de).toBe('Mit Halt');
  expect(labels.get('push-up/equipment')?.de).toBe('Handkontakt');
  expect(labels.get('push-up/foot-support')?.de).toBe('Fußkontakt');
  expect(labels.get('handstand-push-up/hand-support')?.de).toBe('Handkontakt');
  expect(labels.get('planche/action/push-up')?.de).toBe('Liegestütz');
  expect(labels.get('squat/load-device/belt')?.de).toBe('Dipgürtel');
  for (const [id, name] of names(raw.compositions)) expect(labels.get(id)?.en, id).toBe(name.en);
});

it('uses the same dictionary for preset labels and incompatible selections', () => {
  const d = data.catalog.compositions.find(d => d.id === 'planche')!;
  const payload = tunerData(data, d, 'de');
  expect(payload.presets.map(p => presetLabel(p, 'de'))).toContain('Tuck planche · Boden');
  expect(payload.presets.map(p => presetLabel(p, 'en'))).toContain('Tuck planche · Floor');
  const input = { ...defaultSelections(d), equipment: 'rings', stage: 'lean' };
  const problem = resolveConfiguration(d, input).problems[0]!;
  expect(tunerProblemText(d, input, problem).de).toContain('Ringe');
});

it('groups pending names once and never uses an unapproved or outdated shared term', async () => {
  const copy = structuredClone(raw);
  const batch = copy.review.batches.find(b => b.entries.some(e => e.target === 'composition:shared/floor'))!;
  batch.status = 'pending';
  const { compositions, pending } = resolveTunerNames(copy);
  expect(names(compositions).get('planche/equipment/floor')?.de).toBeUndefined();
  expect(pending.get('planche/equipment/floor')).toBe('shared/floor');
  expect(pending.get('squat/surface/floor')).toBe('shared/floor');
  expect(sharedEnglish('shared/floor')).toBe('Floor');
  expect(sharedEnglish('shared/unknown')).toBeUndefined();
  batch.status = 'approved';
  batch.entries.find(e => e.target === 'composition:shared/floor')!.en = 'Raised floor';
  expect(names(resolveTunerNames(copy).compositions).get('planche/equipment/floor')?.de).toBeUndefined();
  expect(await validateCatalog(copy)).toContainEqual(expect.objectContaining({ where: 'composition:shared/floor' }));
});

it('keeps the native records intact and limits translation to the intended context', () => {
  const copy = structuredClone(raw);
  const native = names(copy.compositions);
  const floor = native.get('planche/equipment/floor')!;
  const hold = native.get('planche/action/hold')!;
  delete floor.de;
  hold.en = 'Floor';
  const translated = names(resolveTunerNames(copy).compositions);
  expect(floor.de).toBeUndefined();
  expect(translated.get('planche/equipment/floor')?.de).toBe('Boden');
  expect(translated.get('planche/action/hold')?.de).toBeUndefined();
});

it('does not publish drafts or reuse names for unrelated equipment or unreviewed vocabulary', () => {
  const copy = structuredClone(raw);
  copy.review.batches = copy.review.batches.filter(b => b.kind !== 'ui' && !b.entries.some(e => e.target === 'equipment:parallel-bars'));
  const translated = names(resolveTunerNames(copy).compositions);
  expect(translated.get('planche/equipment/parallel-bars')?.de).toBeUndefined();
  expect(translated.get('planche/equipment')?.de).toBeUndefined();
  expect(translated.get('squat/execution/explosive')?.de).toBeUndefined();
  expect(translated.get('planche/equipment/rings')?.de).toBe('Ringe');
  expect(labels.get('planche/equipment')?.de).toBe('Ausrüstung');
  expect(labels.get('squat/execution/explosive')?.de).toBe('Explosiv');
});

it('preserves every existing configuration and preset when applying labels', () => {
  const resolved = resolveTunerNames(raw);
  expect(resolveTunerNames({ ...raw, compositions: resolved.compositions }).compositions).toEqual(resolved.compositions);
  for (const [index, d] of raw.compositions.entries()) {
    const translated = resolved.compositions[index]!;
    expect(translated.presets).toEqual(d.presets);
    for (const preset of d.presets) {
      expect(resolveConfiguration(translated, preset.selections).key).toBe(resolveConfiguration(d, preset.selections).key);
    }
  }
});
