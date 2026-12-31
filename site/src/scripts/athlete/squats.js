const forms = {
  parallel: 'Parallel',
  side: 'Side Split',
  front: 'Front Split',
  pistol: 'Pistol',
  shrimp: 'Shrimp',
  'step-up': 'Step-up',
};
const side = { left: 'Links', right: 'Rechts' };
const depth = { parallel: 'Parallel', half: 'Halb', deep: 'Tief' };
const stance = { standard: 'Schulterbreit', narrow: 'Eng', wide: 'Breit' };
const fields = {
  legs: { both: 'Beidbeinig', one: 'Einbeinig' },
  form: forms,
  stance,
  side,
  depth,
  finish: { free: 'Fuß frei', knee: 'Kniehub', both: 'Beide Füße' },
  platform: { 'high-box': 'Hohe Box', box: 'Box' },
  stage: { beginner: 'Knie und Zehen', intermediate: 'Fuß angehoben', advanced: 'Fersengriff' },
  rear: {
    floor: 'Vorne/hinten',
    side: 'Seitlich',
    bench: 'Bank (Bulgarian)',
    strap: 'Schlingentrainer',
  },
  execution: { controlled: 'Kontrolliert', explosive: 'Explosiv', jumping: 'Mit Sprung' },
  support: { none: 'Ohne', hand: 'Haltestange' },
  load: {
    none: 'Körpergewicht',
    barbell: 'Langhantel',
    dumbbell: 'Kurzhantel',
    kettlebell: 'Kettlebell',
    smith: 'Multipresse',
    belt: 'Gewichtsgürtel',
    band: 'Widerstandsband',
    plate: 'Gegengewicht',
    vest: 'Gewichtsweste',
  },
  position: {
    none: 'Ohne',
    back: 'Rücken',
    front: 'Vorn',
    goblet: 'Goblet',
    sides: 'Seitlich',
    low: 'Zwischen den Beinen',
    overhead: 'Über Kopf',
    zercher: 'Zercher',
  },
  rack: { none: 'Ohne', rack: 'Mit Ablage' },
  target: { none: 'Ohne', box: 'Box', bench: 'Bank' },
};

export const squatRows = [
  ['laterality', 'Beine', ['legs']],
  ['execution', 'Stand', ['form']],
  ['laterality', 'Standbreite', ['stance']],
  ['range', 'Fußposition', ['rear']],
  ['laterality', 'Standbein', ['side']],
  ['execution', 'Oben', ['finish']],
  ['equipment', 'Plattform', ['platform']],
  ['range', 'Stufe', ['stage']],
  ['range', 'Tiefe', ['depth']],
  ['execution', 'Ausführung', ['execution']],
  ['equipment', 'Stütze', ['support']],
  ['resistance', 'Widerstand', ['load']],
  ['equipment', 'Haltung', ['position']],
  ['equipment', 'Ablage', ['rack']],
  ['range', 'Ziel', ['target']],
];

const defaults = Object.fromEntries(
  Object.entries(fields).map(([field, options]) => [field, Object.keys(options)[0]]),
);
function preset(motion, settings, id = motion) {
  const values = { ...defaults, ...settings };
  const { form, load, position, execution, target } = values;
  const keys = [form === 'parallel' ? 'stance' : 'form'];
  if (form === 'step-up') keys.push('platform', 'finish');
  if (form === 'shrimp') keys.push('stage');
  if (form === 'front') keys.push('rear');
  if (form === 'parallel' || form === 'pistol') keys.push('depth');
  if (execution !== 'controlled') keys.push('execution');
  if (values.support === 'hand') keys.push('support');
  if (load !== 'none') keys.push('load');
  if (position !== 'none') keys.push('position');
  if (values.rack === 'rack') keys.push('rack');
  if (target !== 'none') keys.push('target');
  if (hasSide(values)) keys.push('side');
  return {
    id,
    motion,
    settings: values,
    label: keys.map((key) => fields[key][values[key]]).join(' · '),
  };
}

function* presets() {
  for (const [suffix, depth] of [
    ['', 'parallel'],
    ['Half', 'half'],
    ['Deep', 'deep'],
  ]) {
    yield preset('Squat' + suffix, { depth });
    yield preset('SquatNarrow' + suffix, { stance: 'narrow', depth });
    yield preset('SquatWide' + suffix, { stance: 'wide', depth });
  }
  yield preset('SquatAssist', { support: 'hand' });
  yield preset('SquatJump', { execution: 'jumping' });
  yield preset('SquatJumpBack', { execution: 'jumping', load: 'barbell', position: 'back' });
  yield preset('SquatBelt', { load: 'belt' });
  yield preset('SquatBand', { load: 'band' });
  yield preset('SquatSmith', { load: 'smith', position: 'back' });
  yield preset('SquatFront', { load: 'barbell', position: 'front' });
  yield preset('SquatRack', { load: 'kettlebell', position: 'front' });
  yield preset('SquatGoblet', { load: 'kettlebell', position: 'goblet', depth: 'deep' });
  yield preset('SquatZercher', { load: 'barbell', position: 'zercher' });
  yield preset('SquatWideLow', { load: 'dumbbell', position: 'low', stance: 'wide' });
  yield preset('SquatWideOverhead', { load: 'barbell', position: 'overhead', stance: 'wide' });
  for (const [prefix, stance] of [
    ['Narrow', 'narrow'],
    ['Wide', 'wide'],
  ])
    yield preset('Squat' + prefix + 'Back', { load: 'barbell', position: 'back', stance });
  for (const [motion, settings] of [
    ['Squat', {}],
    ['SquatBack', { load: 'barbell', position: 'back' }],
    ['SquatBack', { load: 'barbell', position: 'back', rack: 'rack' }],
    ['SquatSides', { load: 'dumbbell', position: 'sides' }],
  ]) {
    const id = motion + (settings.rack ? 'Rack' : '');
    if (motion !== 'Squat') yield preset(motion, settings, id);
    for (const target of ['box', 'bench'])
      yield preset(motion, { ...settings, target }, id + (target === 'box' ? 'Box' : 'Bench'));
    if (!settings.rack && settings.load !== 'dumbbell')
      yield preset(motion, { ...settings, execution: 'explosive' }, id + 'Speed');
  }
  for (const [side, suffix] of [
    ['left', 'L'],
    ['right', 'R'],
  ]) {
    yield preset('SquatOverhead' + suffix, { side, load: 'kettlebell', position: 'overhead' });
    const split = { form: 'front', side };
    for (const [prefix, rear] of [
      ['', 'floor'],
      ['Bench', 'bench'],
      ['Strap', 'strap'],
    ]) {
      const base = 'SplitSquat' + prefix;
      yield preset(base + suffix, { ...split, rear });
      if (rear === 'strap') continue;
      yield preset(base + 'Back' + suffix, { ...split, rear, load: 'barbell', position: 'back' });
      yield preset(base + 'Dumbbell' + suffix, {
        ...split,
        rear,
        load: 'dumbbell',
        position: 'sides',
      });
    }
    yield preset('SplitSquatSide' + suffix, {
      ...split,
      form: 'side',
      rear: 'side',
      load: 'barbell',
      position: 'back',
    });
    yield preset('SplitSquatSmith' + suffix, { ...split, load: 'smith', position: 'back' });
    yield preset('SplitSquatJump' + suffix, { ...split, execution: 'jumping' });
    const one = { legs: 'one', side };
    const pistol = { ...one, form: 'pistol' };
    yield preset('PistolSquat' + suffix, pistol);
    yield preset('PistolSquatHalf' + suffix, { ...pistol, depth: 'half' });
    yield preset('PistolSquatDeep' + suffix, { ...pistol, depth: 'deep' });
    yield preset('PistolSquatAssist' + suffix, { ...pistol, depth: 'deep', support: 'hand' });
    yield preset('PistolSquatSmith' + suffix, {
      ...pistol,
      depth: 'deep',
      load: 'smith',
      position: 'back',
    });
    yield preset('PistolSquatPlate' + suffix, { ...pistol, depth: 'deep', load: 'plate' });
    yield preset('PistolSquat' + suffix, { ...pistol, target: 'box' }, 'PistolSquatBox' + suffix);
    yield preset('PistolSquatBoxPlate' + suffix, { ...pistol, target: 'box', load: 'plate' });
    for (const [stage, name] of [
      ['beginner', 'Beginner'],
      ['intermediate', 'Intermediate'],
      ['advanced', 'Advanced'],
    ]) {
      const shrimp = { ...one, form: 'shrimp', stage };
      const base = 'ShrimpSquat' + name;
      yield preset(base + suffix, shrimp);
      yield preset(base + 'Assist' + suffix, { ...shrimp, support: 'hand' });
      if (stage === 'advanced') yield preset(base + 'Vest' + suffix, { ...shrimp, load: 'vest' });
    }
    const step = { ...one, form: 'step-up' };
    yield preset('StepUpHigh' + suffix, { ...step, platform: 'high-box' });
    const boxStep = { ...step, platform: 'box' };
    yield preset('StepUpBox' + suffix, boxStep);
    yield preset('StepUpKnee' + suffix, { ...boxStep, finish: 'knee' });
    const both = { ...boxStep, finish: 'both' };
    yield preset('StepUpTogether' + suffix, both);
    yield preset('StepUpBack' + suffix, { ...both, load: 'barbell', position: 'back' });
    yield preset('StepUpSides' + suffix, { ...both, load: 'dumbbell', position: 'sides' });
  }
}

export function hasSide(s) {
  return s.form !== 'parallel' || (s.load === 'kettlebell' && s.position === 'overhead');
}
export const squats = { fields, clips: [...presets()] };

const priority = [
  'load',
  'side',
  'position',
  'stage',
  'finish',
  'platform',
  'rear',
  'support',
  'stance',
  'depth',
  'execution',
  'target',
  'rack',
];
export function selectSquat(current, key, value) {
  const s = current.settings;
  if (s[key] === value) return current;
  if (key === 'legs')
    return squats.clips.find(
      (c) =>
        c.settings.legs === value &&
        c.settings.depth === s.depth &&
        (value === 'both' || c.settings.side === s.side),
    );
  const form = key === 'form' ? value : s.form;
  let options = squats.clips.filter(
    (c) => c.settings.form === form && c.settings.legs === s.legs && c.settings[key] === value,
  );
  if (key === 'form') return options.find((c) => c.settings.side === s.side) ?? options[0];
  if (key !== 'load' && key !== 'rear' && key !== 'finish')
    options = options.filter((c) => c.settings.load === s.load);
  if (key === 'side') options = options.filter((c) => hasSide(c.settings));

  for (const field of priority) {
    const matches = options.filter((c) => c.settings[field] === s[field]);
    if (matches.length) options = matches;
  }
  return options[0];
}

export function squatChoices(s, key) {
  if (key === 'side') return hasSide(s) ? Object.keys(side) : [];
  if (key === 'legs') return Object.keys(fields.legs);
  if (key === 'form')
    return s.legs === 'both' ? ['parallel', 'side', 'front'] : ['pistol', 'shrimp', 'step-up'];
  const candidates = squats.clips.filter(
    (c) =>
      c.settings.form === s.form &&
      (key === 'finish' || key === 'load' || key === 'rear' || c.settings.load === s.load) &&
      (key !== 'platform' || c.settings.finish === s.finish),
  );
  const options = new Set(candidates.map((c) => c.settings[key]));
  return options.size > 1 ? [...options] : [];
}

// Let the seat carry a brief pause. For speed reps the ascent leads the tempo.
const seatPause = 0.045;
export function squatTime(settings, phase) {
  if (settings.target !== 'none') {
    const edge = 0.5 - seatPause;
    if (phase < edge) return (0.5 * phase) / edge;
    if (phase > 1 - edge) return 1 - (0.5 * (1 - phase)) / edge;
    return 0.5;
  }
  if (settings.execution === 'explosive' && phase > 0.5) return 1 - 0.5 * (2 - 2 * phase) ** 2;
  return phase;
}
