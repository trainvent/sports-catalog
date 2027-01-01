import { compositionTexts } from './composition.ts';
import type { Catalog, LocalizedText, TranslationReview } from './types.ts';
import { approvedInterface } from './ui-digest.ts';

type Term = { en: string; paths: string[]; source?: string };
const term = (en: string, paths: string[], source?: string): Term => ({ en, paths, source });

// Paths distinguish meanings, e.g. the heading "Hand support" and assistance during a squat.
const terms: Record<string, Term> = {
  floor: term('Floor', ['surface/floor', 'equipment/floor', 'hand-support/floor', 'foot-support/floor']),
  rings: term('Rings', ['equipment/rings', 'hand-support/rings', 'surface/rings'], 'muscle-up/equipment/rings'),
  progression: term('Progression', ['stage']),
  movement: term('Movement', ['action', 'sequence', 'range']),
  hold: term('Hold', ['action/hold']),
  'push-up': term('Push-up', ['action/push-up']),
  full: term('Full', ['stage/full']),
  surface: term('Surface', ['surface']),
  'hand-support': term('Hand support', ['equipment', 'hand-support']),
  'foot-support': term('Foot support', ['foot-support']),
  support: term('Support', ['support'], 'pistol-squat/support'),
  assisted: term('Hand support', ['support/hand'], 'pistol-squat/support/hand'),
  technique: term('Technique', ['execution', 'technique', 'arm-position'], 'pistol-squat/execution'),
  depth: term('Depth', ['range'], 'pistol-squat/range'),
  'full-depth': term('Full depth', ['range/full-depth'], 'pistol-squat/range/full-depth'),
  'one-leg': term('One leg', ['stage/one-leg', 'laterality/unilateral'], 'pistol-squat/laterality/unilateral'),
  concentric: term('Concentric', ['tempo-concentric'], 'pistol-squat/tempo-concentric'),
  eccentric: term('Eccentric', ['tempo-eccentric'], 'pistol-squat/tempo-eccentric'),
  overhand: term('Overhand', ['hand-direction/overhand', 'grip/overhand'], 'muscle-up/hand-direction/overhand'),
  underhand: term('Underhand', ['hand-direction/underhand', 'grip/underhand'], 'muscle-up/hand-direction/underhand'),
  neutral: term('Neutral', ['hand-direction/neutral', 'grip/neutral'], 'muscle-up/hand-direction/neutral'),
  'arm-use': term('Arm use', ['laterality']),
  bilateral: term('Bilateral', ['laterality/bilateral']),
  'both-arms': term('Both arms', ['laterality/bilateral']),
  'one-arm': term('One arm', ['laterality/unilateral']),
  'both-hands': term('Both hands', ['bar-hands/two', 'load-hand-use/two']),
  'one-hand': term('One hand', ['bar-hands/one', 'load-hand-use/one', 'support/one-hand']),
  'straight-arms': term('Straight arms', ['arm-position/straight']),
  arms: term('Arms', ['arm-position']),
  'hand-direction': term('Hand direction', ['hand-direction', 'grip']),
  'hand-spacing': term('Hand spacing', ['hand-spacing']),
  'shoulder-width': term('Shoulder width', ['hand-spacing/shoulder-width', 'stance/shoulder-width']),
  wide: term('Wide', ['hand-spacing/wide', 'stance/wide']),
  narrow: term('Narrow', ['hand-spacing/narrow', 'stance/narrow']),
  'leg-position': term('Leg position', ['leg-position']),
  'body-angle': term('Body angle', ['body-angle', 'body-line']),
  'load-device': term('Load device', ['load-device']),
  bodyweight: term('Bodyweight', ['load-device/none']),
  resistance: term('Resistance', ['resistance']),
  'no-resistance': term('None', ['resistance/none']),
  'band-assistance': term('Band assistance', ['resistance/band-assisted', 'support/band']),
  'raised-blocks': term('Raised blocks', ['hand-support/blocks']),
  'below-hands': term('Head below hands', ['range/below-hands']),
  'back-to-wall': term('Back to wall', ['wall-orientation/back-to-wall']),
  'chest-to-wall': term('Chest to wall', ['wall-orientation/chest-to-wall']),
  bench: term('Bench', ['equipment/bench', 'foot-support/bench', 'hand-support/bench', 'target/bench']),
  bar: term('Bar', ['equipment/bar']),
  standard: term('Standard', ['leg-position/standard', 'ring-turn/standard']),
  tuck: term('Tuck', ['stage/tuck']),
  archer: term('Archer', ['laterality/archer', 'execution/archer']),
  'l-sit': term('L-sit', ['stage/l-sit', 'execution/l-sit', 'leg-position/l-sit']),
};

export const SHARED_PREFIX = 'shared/';
export const SHARED_TARGET = 'composition:' + SHARED_PREFIX;
const byPath = new Map<string, string>();
for (const [id, entry] of Object.entries(terms)) {
  for (const path of entry.paths) {
    const key = path + ':' + entry.en;
    if (byPath.has(key)) throw new Error('Duplicate tuner label ' + key);
    byPath.set(key, id);
  }
}

export function sharedEnglish(id: string) {
  if (!id.startsWith(SHARED_PREFIX)) return;
  const entry = terms[id.slice(SHARED_PREFIX.length)];
  return entry?.source ? undefined : entry?.en;
}

function approvedNames(review: TranslationReview) {
  return new Map(review.batches.flatMap(batch => batch.kind === 'entries' && batch.status === 'approved' && batch.approvedOn && batch.approval
    ? batch.entries.filter(entry => entry.field === 'name').map(entry => [entry.target, entry] as const) : []));
}

export function resolveTunerNames(catalog: Catalog) {
  const compositions = structuredClone(catalog.compositions);
  const approved = approvedNames(catalog.review);
  const equipment = new Map<string, LocalizedText>();
  for (const { id, name } of catalog.equipment) {
    const source = approved.get('equipment:' + id);
    if (source && source.en === name.en && source.de === name.de) equipment.set(id, name);
  }
  const ui = approvedInterface(catalog);
  const executions = new Map(catalog.vocabulary.executions.map(item => [item.id, item.name]));
  const pending = new Map<string, string>();

  function fill(name: LocalizedText, source?: LocalizedText) {
    if (!name.de && source?.en === name.en && source.de) name.de = source.de;
  }

  for (const definition of compositions) {
    for (const tuner of definition.tuners) {
      if (ui && tuner.id === 'equipment') fill(tuner.name, ui.equipment);
      if (tuner.type !== 'choice') continue;
      for (const option of tuner.options) {
        for (const id of option.equipmentIds ?? []) fill(option.name, equipment.get(id));
        if (ui && tuner.id === 'execution') fill(option.name, executions.get(option.id));
      }
    }
    for (const { id, name } of compositionTexts(definition)) {
      if (name.de) continue;
      const key = byPath.get(id.slice(definition.id.length + 1) + ':' + name.en);
      if (!key) continue;
      const source = terms[key]!.source ?? SHARED_PREFIX + key;
      fill(name, approved.get('composition:' + source));
      if (!name.de && source.startsWith(SHARED_PREFIX)) pending.set(id, source);
    }
  }
  return { compositions, pending };
}
