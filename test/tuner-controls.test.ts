import { expect, it } from 'vitest';
import { defaultSelections, resolveConfiguration, type Selections } from '../lib/model/composition.ts';
import { emptyDiscovery, projectDiscoveryChoices } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { availableTunerOptions, tempoDefaults, tunerFieldState } from '../site/src/lib/tuner-controls.ts';
import { supplementalTiming } from '../site/src/lib/exercise-timing.ts';

const data = await siteData();
const definition = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const selected = defaultSelections(definition);
const choice = (id: string) => definition.tuners.find((tuner) => tuner.id === id && tuner.type === 'choice')! as Extract<(typeof definition.tuners)[number], { type: 'choice' }>;

it('labels limb controls by their actual role and keeps the original one-arm preset', () => {
  for (const [id, label] of [['push-up', 'Armeinsatz'], ['dip', 'Armeinsatz'], ['pistol-squat', 'Beine'], ['squat', 'Hände am Gewicht'], ['pull-up', 'Hände an der Stange']]) {
    const exercise = data.catalog.compositions.find(entry => entry.id === id)!;
    expect(tunerData(data, exercise, 'de').categories.laterality.de).toBe(label);
  }
  const oneArm = resolveConfiguration(definition, { ...selected, laterality: 'unilateral' });
  expect(oneArm.evidence.map(preset => preset.variantId)).toEqual(['push-up-one-arm']);
  expect(oneArm.selections).not.toHaveProperty('hand-spacing');
});

it('names the limb in both languages for every one-sided or two-sided choice', () => {
  const arms = { bilateral: ['Both arms', 'Beidarmig'], unilateral: ['One arm', 'Einarmig'] };
  const legs = { bilateral: ['Both legs', 'Beidbeinig'], unilateral: ['One leg', 'Einbeinig'] };
  const hands = { two: ['Both hands', 'Beidhändig'], one: ['One hand', 'Einhändig'] };
  const contexts: Record<string, Record<string, string[]>> = {
    'Arm use': arms, 'Leg use': legs, 'Hands on bar': hands, 'Hands on load': hands,
  };
  for (const exercise of data.catalog.compositions) {
    for (const tuner of exercise.tuners) {
      if (tuner.type !== 'choice' || tuner.category !== 'laterality') continue;
      for (const option of tuner.options) {
        if (option.id === 'archer') continue;
        expect([option.name.en, option.name.de], exercise.id + '/' + option.id).toEqual(contexts[tuner.name.en]?.[option.id]);
      }
    }
  }
});

it('shows hands on the squat load only while a handheld device is selected', () => {
  const squat = data.catalog.compositions.find(entry => entry.id === 'squat')!;
  const hands = squat.tuners.find(tuner => tuner.id === 'load-hand-use')!;
  const defaults = defaultSelections(squat);
  const state = (changes: Selections) => {
    const selections = { ...defaults, ...changes };
    const { activeTuners } = resolveConfiguration(squat, selections);
    return tunerFieldState(hands, selections, new Set(activeTuners.map(tuner => tuner.id)));
  };
  const inactive = { disabled: true, value: null };
  expect(state({})).toEqual(inactive);
  for (const device of ['none', 'band', 'smith', 'belt']) {
    expect(state({ 'load-device': device, 'load-hand-use': 'one' })).toEqual(inactive);
  }
  for (const device of ['barbell', 'dumbbell', 'kettlebell']) {
    expect(state({ 'load-device': device })).toEqual({ disabled: false, value: 'two' });
  }
  expect(state({ 'load-device': 'kettlebell', 'load-position': 'overhead', 'load-hand-use': 'one' }))
    .toEqual({ disabled: false, value: 'one' });
});

it('provides editable timing defaults without changing preset identity or evidence', () => {
  const before = resolveConfiguration(definition, selected);
  expect(tempoDefaults(definition.id, selected)).toEqual({ 'tempo-concentric': 1, 'tempo-eccentric': 2 });
  expect(tempoDefaults('pull-up', { execution: 'explosive', 'pull-target': 'chin-over-bar' }))
    .toEqual({ 'tempo-concentric': 0.5, 'tempo-eccentric': 2 });
  expect(resolveConfiguration(definition, selected)).toEqual(before);
  expect(selected['tempo-concentric']).toBeNull();
  expect(selected['tempo-eccentric']).toBeNull();
});

it('offers a single hold time on static exercise pages and two phases for simple strength movements', () => {
  for (const id of ['wall-handstand', 'fedb-childs-pose', 'fedb-plank']) expect(supplementalTiming(data, id), id).toBe('hold');
  for (const id of ['bench-press', 'biceps-curl', 'deadlift']) expect(supplementalTiming(data, id), id).toBe('tempo');
  for (const id of ['push-up', 'bear-crawl', 'handstand-walk', 'mike-tyson-push-up', 'fedb-walking-treadmill', 'box-jump', 'snatch']) {
    expect(supplementalTiming(data, id), id).toBeNull();
  }
});

it('disables an incompatible option without changing the selected grip', () => {
  const tuner = choice('hand-direction');
  const incompatible = { ...selected, 'hand-direction': 'underhand' };
  const options = availableTunerOptions(tuner, incompatible);
  expect(options.map((option) => option.id)).toEqual(['forward']);
  expect(incompatible['hand-direction']).toBe('underhand');
});

it('limits enabled resistance choices without changing the selected value', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['weight-plate'];
  const projection = projectDiscoveryChoices(tunerData(data, definition, 'en').discovery, state);
  const tuner = choice('resistance');
  const options = availableTunerOptions(tuner, selected, projection);
  expect(options.map((option) => option.id)).toEqual(['plate']);
  expect(selected.resistance).toBe('none');
});

it('offers alternate grips on a bar', () => {
  const tuner = choice('hand-direction');
  expect(availableTunerOptions(tuner, { ...selected, equipment: 'bar' }).map((option) => option.id)).toEqual(['forward', 'underhand']);
});

it('lets an optional range target toggle back to full depth without changing ordinary choices', async () => {
  const { selectedTunerOption } = await import('../site/src/lib/tuner-controls.ts');
  const { defaultSelections, resolveConfiguration } = await import('../lib/model/composition.ts');
  const definition = data.catalog.compositions.find(entry => entry.id === 'pistol-squat')!;
  const range = definition.tuners.find(tuner => tuner.id === 'range')!;
  if (range.type !== 'choice') throw new Error('Expected choice');
  let selected = defaultSelections(definition);
  selected.range = selectedTunerOption(range, selected.range!, 'box');
  expect(selected.range).toBe('box');
  expect(resolveConfiguration(definition, selected).permitted).toBe(true);
  const model=tunerData(data,definition,'en').discovery;
  const {configurationMatchesDiscovery}=await import('../lib/model/discovery.ts');
  const filter=emptyDiscovery();filter.facets.equipment=['box'];
  expect(configurationMatchesDiscovery(model,filter,selected)).toBe(true);
  selected.range = selectedTunerOption(range, selected.range, 'box');
  expect(selected.range).toBe('full-depth');
  expect(configurationMatchesDiscovery(model,filter,selected)).toBe(false);
  expect(resolveConfiguration(definition, selected).permitted).toBe(true);
  expect(selectedTunerOption({...range,toggleDefault:false},'box','box')).toBe('box');
});

it('shows optional support and resistance without None buttons and restores known absence on deselection', async () => {
  const {selectedTunerOption,visibleTunerOptions}=await import('../site/src/lib/tuner-controls.ts');
  const {configurationQuery,readSelections,resolveConfiguration}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const baseline=defaultSelections(pistol);let current={...baseline};
  for(const [id,value] of [['support','hand'],['resistance','counterweight']]) {
    const tuner=pistol.tuners.find(t=>t.id===id)!;
    if(tuner.type!=='choice')throw new Error('Expected choice');
    expect(visibleTunerOptions(tuner).some(o=>o.id==='none')).toBe(false);
    expect(visibleTunerOptions(tuner).some(o=>o.id===current[id!])).toBe(false);
    current[id!]=selectedTunerOption(tuner,current[id!]!,value!);
    expect(resolveConfiguration(pistol,current).problems.every(p=>p.tunerId==='counterweight-equipment')).toBe(true);
    current[id!]=selectedTunerOption(tuner,current[id!]!,value!);
    expect(current).toEqual(baseline);
    const restored=readSelections(pistol,new URLSearchParams(configurationQuery(pistol,current)));
    expect(restored[id!]).toBe('none');
    expect(resolveConfiguration(pistol,restored).key).toBe(resolveConfiguration(pistol,baseline).key);
  }
});

it('can deselect a default wall support without turning required movement choices into optional fields', async () => {
  const {selectedTunerOption,visibleTunerOptions}=await import('../site/src/lib/tuner-controls.ts');
  const hspu=data.catalog.compositions.find(entry=>entry.id==='handstand-push-up')!;
  const support=hspu.tuners.find(t=>t.id==='foot-support')!;
  if(support.type!=='choice')throw new Error('Expected choice');
  expect(support.default).toBe('wall');
  expect(selectedTunerOption(support,'wall','wall')).toBe('none');
  expect(visibleTunerOptions(support).map(o=>o.id)).toEqual(['wall']);
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const range=pistol.tuners.find(t=>t.id==='range')!;
  if(range.type!=='choice')throw new Error('Expected choice');
  expect(visibleTunerOptions(range).map(o=>o.id)).toEqual(['full-depth','box','elevated-partial']);
  expect(selectedTunerOption(range,'full-depth','full-depth')).toBe('full-depth');
});

it('allows only deselection of an incompatible selected option while preserving the choice that caused the conflict', async () => {
  const {canDeselectTunerOption,selectedTunerOption}=await import('../site/src/lib/tuner-controls.ts');
  const {resolveConfiguration}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const resistance=pistol.tuners.find(t=>t.id==='resistance')!;
  if(resistance.type!=='choice')throw new Error('Expected choice');
  const current={...defaultSelections(pistol),support:'hand',resistance:'counterweight'};
  expect(resolveConfiguration(pistol,current).permitted).toBe(false);
  expect(availableTunerOptions(resistance,current).map(o=>o.id)).not.toContain('counterweight');
  expect(canDeselectTunerOption(resistance,current,'counterweight')).toBe(true);
  expect(canDeselectTunerOption(resistance,current,'smith-bar')).toBe(false);
  const corrected={...current,resistance:selectedTunerOption(resistance,current.resistance,'counterweight')};
  expect(corrected.support).toBe('hand');expect(corrected.resistance).toBe('none');
  expect(resolveConfiguration(pistol,corrected).permitted).toBe(true);
  expect(canDeselectTunerOption(resistance,corrected,'counterweight')).toBe(false);
  const projection=new Map([['resistance',new Set(['plate'])]]);
  expect(availableTunerOptions(resistance,current,projection)).toEqual([]);
  expect(canDeselectTunerOption(resistance,current,'counterweight')).toBe(true);
});

it('shares numeric counterweight and pending apparatus choices but removes inactive weight from the URL', async () => {
 const {configurationQuery,readSelections}=await import('../lib/model/composition.ts');
 const {configurationMatchesDiscovery}=await import('../lib/model/discovery.ts');
 const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
 const values={...defaultSelections(pistol),resistance:'counterweight','counterweight-equipment':'weight-plate','counterweight-kg':5};
 const query=new URLSearchParams(configurationQuery(pistol,values));
 expect(readSelections(pistol,query)['counterweight-kg']).toBe(5);
 const filter=emptyDiscovery();filter.facets.equipment=['weight-plate'];
 const model=tunerData(data,pistol,'en').discovery;
 expect(configurationMatchesDiscovery(model,filter,values)).toBe(true);
 expect(configurationMatchesDiscovery(model,filter,{...values,'counterweight-equipment':'none'})).toBe(false);
 const cleared=new URLSearchParams(configurationQuery(pistol,{...values,resistance:'none'}));
 expect(cleared.has('counterweight-kg')).toBe(false);expect(cleared.get('counterweight-equipment')).toBe('weight-plate');
});

it('preserves equipment-first selection as a visible conflict until resistance is chosen', async () => {
  const {selectedTunerOption}=await import('../site/src/lib/tuner-controls.ts');
  const {resolveConfiguration,configurationQuery,readSelections}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const apparatus=pistol.tuners.find(tuner=>tuner.id==='counterweight-equipment')!;
  if(apparatus.type!=='choice')throw new Error('Expected choice');
  const baseline=defaultSelections(pistol);
  const current: Selections={...baseline,'counterweight-equipment':selectedTunerOption(apparatus,baseline[apparatus.id]!,'weight-plate')};
  expect(current.resistance).toBe('none');
  expect(resolveConfiguration(pistol,current)).toMatchObject({permitted:false,problems:[{tunerId:apparatus.id,kind:'incompatible'}]});
  expect(readSelections(pistol,new URLSearchParams(configurationQuery(pistol,current)))[apparatus.id]).toBe('weight-plate');
  expect(resolveConfiguration(pistol,{...current,resistance:'counterweight'}).permitted).toBe(true);
  const cleared={...current,[apparatus.id]:selectedTunerOption(apparatus,current[apparatus.id]!, 'weight-plate')};
  expect(resolveConfiguration(pistol,cleared).permitted).toBe(true);
});

it('accepts either selection order for Smith equipment and resistance without changing another field', async () => {
  const {resolveConfiguration}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const baseline=defaultSelections(pistol);
  for(const first of [{support:'smith'},{resistance:'smith-bar'}] as Selections[]) {
    const intermediate={...baseline,...first};
    expect(resolveConfiguration(pistol,intermediate).permitted).toBe(false);
    expect(resolveConfiguration(pistol,{...intermediate,support:'smith',resistance:'smith-bar'}).permitted).toBe(true);
  }
});

it('clears inactive weight and starts counterweight at 5 kg on activation', async () => {
  const {applyTunerWeightDefaults}=await import('../site/src/lib/tuner-controls.ts');
  const {configurationQuery,resolveConfiguration}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const loaded={...defaultSelections(pistol),resistance:'counterweight','counterweight-equipment':'weight-plate','counterweight-kg':5,'tempo-concentric':2};
  expect(applyTunerWeightDefaults(pistol,loaded)['counterweight-kg']).toBe(5);
  const unloaded=applyTunerWeightDefaults(pistol,{...loaded,resistance:'none'});
  expect(unloaded['counterweight-kg']).toBeNull();
  expect(unloaded['counterweight-equipment']).toBe('weight-plate');
  expect(unloaded['tempo-concentric']).toBe(loaded['tempo-concentric']);
  expect(new URLSearchParams(configurationQuery(pistol,unloaded)).has('counterweight-kg')).toBe(false);
  const reactivated=applyTunerWeightDefaults(pistol,{...unloaded,resistance:'counterweight'});
  expect(reactivated['counterweight-kg']).toBe(5);
  expect(resolveConfiguration(pistol,reactivated).permitted).toBe(true);
});

it('defaults weight once on activation without overwriting manual weight or an intentionally cleared value', async () => {
  const {applyTunerWeightDefaults,tunerProblemText}=await import('../site/src/lib/tuner-controls.ts');
  const {resolveConfiguration}=await import('../lib/model/composition.ts');
  const pistol=data.catalog.compositions.find(entry=>entry.id==='pistol-squat')!;
  const baseline=defaultSelections(pistol);
  const active=applyTunerWeightDefaults(pistol,{...baseline,resistance:'counterweight','counterweight-equipment':'weight-plate'},baseline);
  expect(active['counterweight-kg']).toBe(5);
  expect(applyTunerWeightDefaults(pistol,{...active,'counterweight-kg':3},active)['counterweight-kg']).toBe(3);
  expect(applyTunerWeightDefaults(pistol,{...active,'counterweight-kg':null},active)['counterweight-kg']).toBeNull();
  const conflict={...active,support:'smith'};
  const result=resolveConfiguration(pistol,conflict);
  expect(result.problems).not.toContainEqual(expect.objectContaining({tunerId:'counterweight-kg'}));
  expect(tunerProblemText(pistol,conflict,result.problems.find(problem=>problem.tunerId==='resistance')!).de).toBe('Gegengewicht ist nicht mit Smith-Maschine kombinierbar.');
});
