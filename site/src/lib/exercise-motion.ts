import { squats } from '../scripts/athlete/squats.js';
import {
  presetSelections,
  type Selections,
  type Configuration,
  type CompositionDefinition,
} from '../../../lib/model/composition.ts';

const forms: Record<string, string> = {
  squat: 'parallel',
  'split-squat': 'front',
  'pistol-squat': 'pistol',
  'shrimp-squat': 'shrimp',
  'fedb-single-leg-high-box-squat': 'step-up',
};
const fields: Record<string, string> = {
  'load-device': 'load',
  'rear-foot': 'rear',
  'load-position': 'position',
  execution: 'execution',
  support: 'support',
  stage: 'stage',
  rack: 'rack',
  target: 'target',
  resistance: 'load',
  stance: 'stance',
  surface: 'support',
  range: 'depth',
  platform: 'platform',
};
const options: Record<string, string> = {
  'shoulder-width': 'standard',
  'between-legs': 'low',
  counterweight: 'plate',
  'smith-bar': 'smith',
  'full-depth': 'deep',
  'above-parallel': 'half',
  comfortable: 'parallel',
  'supported-floor': 'hand',
  floor: 'none',
};

function squatMotion(form: string, selections: Selections, target: boolean) {
  const match: Record<string, string> = {
    form: selections['rear-foot'] === 'side' ? 'side' : form,
    side: 'left',
    rack: 'none',
    execution: 'controlled',
  };
  if (form === 'parallel') match.stance = 'standard';
  for (const [key, value] of Object.entries(selections)) {
    const field = fields[key];
    if (!field || typeof value !== 'string' || value === 'to-target') continue;
    if (key === 'range' && value === 'box') match.target = 'box';
    else if (key === 'load-position' && value === 'belt') match.load = 'belt';
    else if (key === 'support' && value === 'smith') match.load = 'smith';
    else match[field] = key === 'rear-foot' ? value : (options[value] ?? value);
  }
  return squats.clips.find(
    ({ settings }) =>
      (!target || settings.target !== 'none') &&
      Object.entries(match).every(([key, value]) => settings[key] === value),
  )?.id;
}

const presets: Record<string, string | Record<string, string>> = {
  'bear-crawl': 'BearCrawl',
  'dip-forward-lean': 'DipLean',
  'dip-straight-bar': 'DipBar',
  'dip-upright': { 'parallel-bars': 'Dip', 'gymnastic-rings': 'DipRings', 'parallel-bars-dip-belt': 'DipBelt' },
  'fedb-bench-dips': { 'bench-hand-support': 'BenchDip', 'two-weight-benches-weight-plate': 'BenchDipPlate' },
  'handstand-push-up-wall': 'WallBack',
  'handstand-push-up-wall-deeper': 'WallDeficit',
  'handstand-push-up-wall-chest-to-wall': 'WallChest',
  'handstand-walk': 'Walk',
  'handstand-walk-strict': 'WalkStrict',
  'inverted-ring-pike': 'RingPike',
  'inverted-row': { 'straight-bar': 'RowBar', 'suspension-trainer': 'RowStraps' },
  'mike-tyson-push-up': 'Rocking',
  'muscle-up-transition': 'TransitionBand',
  'muscle-up-transition-band-drill': 'TransitionDrill',
  'muscle-up-transition-low-bar': 'TransitionFeet',
  'muscle-up-strict-overhand': {
    'straight-bar': 'MuscleUp',
    'straight-bar-band-assisted': 'MuscleUpBand',
    'straight-bar-dip-belt': 'MuscleUpBelt',
  },
  'muscle-up-strict-false-grip': {
    'gymnastic-rings': 'MuscleUpRings',
    'gymnastic-rings-dip-belt': 'MuscleUpRingsBelt',
  },
  'muscle-up-kipping-false-grip': 'MuscleUpRingsKip',
  'muscle-up-jumping': 'MuscleUpJump',
  'pike-push-up': 'Pike',
  'pike-push-up-deficit': 'PikeDeficit',
  'pike-push-up-elevated': 'PikeElevated',
  'high-pull': { 'straight-bar': 'PullUpHigh', 'straight-bar-band-assisted': 'PullUpHighBand' },
  'pull-up': {
    'straight-bar': 'PullUp',
    'straight-bar-band-assisted': 'PullUpBand',
    'assisted-pull-up-machine': 'PullUpMachine',
    'straight-bar-weighted-vest': 'PullUpVest',
    'straight-bar-dip-belt': 'PullUpBelt',
  },
  'pull-up-behind-neck': 'PullUpBehind',
  'pull-up-chest-to-bar': {
    'straight-bar': 'PullUpChest',
    'straight-bar-band-assisted': 'PullUpChestBand',
    'straight-bar-weighted-vest': 'PullUpChestVest',
  },
  'pull-up-explosive': {
    'straight-bar': 'PullUpExplosive',
    'straight-bar-band-assisted': 'PullUpExplosiveBand',
  },
  'pull-up-mixed-grip': 'PullUpMixedL',
  'pull-up-neutral': 'PullUpNeutral',
  'chin-up': { 'straight-bar': 'PullUpChinClose', 'straight-bar-dip-belt': 'ChinCloseBelt' },
  'fedb-rocky-pull-ups-pulldowns': 'PullUpRocky',
  'push-up-close': 'Narrow',
  'push-up-decline': {
    'weight-bench': 'DeclineBench',
    'source-body-only': 'Decline',
    'source-exercise-ball': 'DeclineBall',
  },
  'push-up-incline-close': 'InclineNarrow',
  'push-up-incline-wide': 'InclineWide',
  'push-up-incline-reverse-grip': 'InclineReverse',
  'push-up-incline': 'Incline',
  'push-up-one-arm': 'OneArm',
  'push-up-wide': 'Wide',
  'push-up-plyometric': { 'source-body-only': 'Plyometric', 'source-kettlebells': 'BellPress' },
  'push-up': { 'source-body-only': 'Standard', 'suspension-trainer': 'StrapPress' },
  'scapular-pull-up': 'PullUpScapular',
  'sissy-squat-bodyweight': 'Sissy',
  'sissy-squat-weighted': 'SissyPlate',
  'freestanding-handstand': 'Balance',
  'wall-handstand': 'BalanceBack',
  'wall-handstand-chest-to-wall': 'BalanceChest',
};

function exerciseMotion(
  id: string,
  s: Selections,
  preset?: { variantId: string; setupId: string },
): string | undefined {
  if (s['leg-position'] === 'l-sit' || s['ring-turn'] === 'out-90' || s['bar-hands'] === 'one') return;
  if (s.range === 'elevated-partial') return;
  const form = forms[id];
  if (form) return squatMotion(form, s, preset?.variantId === 'squat-to-target');
  if (preset) {
    const entry = presets[preset.variantId];
    return typeof entry === 'string' ? entry : entry?.[preset.setupId];
  }
  if (id === 'dip' && s.resistance === 'none') {
    if (s.equipment === 'rings' && s.torso === 'upright' && s.range === 'elbows-right-angle') return 'DipRings';
    if (s.equipment === 'bar' && s.torso === 'leaning' && s.range === 'elbows-right-angle') return 'DipBar';
  }
  if (id === 'muscle-up') {
    if (s.equipment === 'rings' && s['hand-direction'] === 'neutral' && s.resistance !== 'band-assisted') {
      const prefix = s.grip === 'regular' ? 'MuscleUpRingsRegular' : 'MuscleUpRings';
      const action = s.execution === 'kipping' ? 'Kip' : s.execution === 'jumping' ? 'Jump' : '';
      return prefix + action + (s.resistance === 'dip-belt' ? 'Belt' : '');
    }
    if (s.equipment === 'bar' && s.resistance === 'none' && s['hand-direction'] === 'overhand') {
      if (s.execution === 'kipping' && s.grip === 'regular') return 'MuscleUpKip';
      if (s.execution === 'strict' && s.grip === 'false-grip') return 'MuscleUpFalse';
      if (s.execution === 'jumping' && s.grip === 'regular') return 'MuscleUpJump';
    }
  }
  if (id === 'fedb-bench-dips' && s.resistance === 'none' && s['foot-support'] === 'floor') return 'BenchDip';
  if (id === 'handstand-walk') return s['body-line'] === 'straight' ? 'WalkStrict' : 'Walk';
  if (
    id === 'pull-up' &&
    s.equipment === 'bar' &&
    s.execution === 'strict' &&
    s['pull-target'] === 'chin-over-bar' &&
    s.resistance === 'none'
  ) {
    if (s.grip === 'mixed') return 'PullUpMixedL';
    if (s.grip === 'overhand')
      return s['hand-spacing'] === 'wide'
        ? 'PullUpWide'
        : s['hand-spacing'] === 'narrow'
          ? 'PullUpNarrow'
          : 'PullUpShoulder';
    if (s.grip === 'underhand') return s['hand-spacing'] === 'narrow' ? 'PullUpChinClose' : 'PullUpChin';
  }
  if (id === 'pull-up' && s.equipment === 'bar' && s.grip === 'overhand') {
    if (s['pull-target'] === 'highest' && s.execution === 'explosive')
      return ({ none: 'PullUpHigh', 'band-assisted': 'PullUpHighBand' } as Record<string, string>)[
        String(s.resistance)
      ];
    if (s['pull-target'] === 'chest-contact' && s.execution === 'strict')
      return (
        {
          none: 'PullUpChest',
          'band-assisted': 'PullUpChestBand',
          'weighted-vest': 'PullUpChestVest',
        } as Record<string, string>
      )[String(s.resistance)];
    if (
      s['pull-target'] === 'chin-over-bar' &&
      s.execution === 'strict' &&
      s['hand-spacing'] === 'shoulder-width'
    )
      return (
        { 'band-assisted': 'PullUpBand', 'dip-belt': 'PullUpBelt', 'weighted-vest': 'PullUpVest' } as Record<
          string,
          string
        >
      )[String(s.resistance)];
    if (s['pull-target'] === 'behind-neck' && s['hand-spacing'] === 'wide' && s.resistance === 'none')
      return 'PullUpBehind';
  }
  if (
    id === 'push-up' &&
    s.equipment === 'bench' &&
    s['foot-support'] === 'floor' &&
    s.resistance === 'none' &&
    s.execution === 'controlled' &&
    s.laterality === 'bilateral' &&
    s['hand-direction'] === 'forward'
  ) {
    return s['hand-spacing'] === 'narrow'
      ? 'InclineNarrow'
      : s['hand-spacing'] === 'wide'
        ? 'InclineWide'
        : 'Incline';
  }
  if (
    id === 'push-up' &&
    s['foot-support'] === 'floor' &&
    s.execution === 'controlled' &&
    s['hand-spacing'] === 'shoulder-width' &&
    s.laterality === 'bilateral'
  ) {
    if (s.equipment === 'handles' && s.resistance === 'none') return 'Handles';
    if (s.equipment === 'floor' && s.resistance === 'plate') return 'Weighted';
  }
}

// A preset may intentionally leave choices open. Match that exact partial setup
// without changing its evidence, filling in missing fields or depending on tempo.
export function configurationMotion(definition: CompositionDefinition, config: Configuration) {
  if (config.problems.some((problem) => problem.kind !== 'missing')) return;
  const preset = definition.presets.find((item) => {
    const expected = presetSelections(definition, item);
    return definition.tuners.every(
      (t) => t.type !== 'choice' || (expected[t.id] ?? null) === (config.selections[t.id] ?? null),
    );
  });
  if (!preset && !config.permitted) return;
  return exerciseMotion(definition.id, config.selections, preset);
}
