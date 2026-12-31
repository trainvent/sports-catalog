import type { TunerPayload } from '../lib/tuner-data.ts';
import { SQUAT_UI } from '../lib/tuner-ui.ts';
import { SPLIT_SQUAT, splitStance } from '../lib/split-stance.ts';
import { isSquat, SISSY_SQUAT, SQUAT, STEP_UP } from '../lib/squat-family.ts';
import { readSelections, resolveConfiguration } from '../../../lib/model/composition.ts';
import { addExportEntry, EXPORT_LIST_EVENT, EXPORT_LIST_KEY, EXPORT_LIST_UI, readExportList, type ExportListEntry } from '../lib/export-list.ts';

export function initLibraryExports() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-library-export]')) {
    root.querySelector<HTMLButtonElement>('[data-library-select]')!.addEventListener('click', () => {
      const status = root.querySelector<HTMLElement>('[data-library-error]')!;
      const locale = root.dataset.language === 'de' ? 'de' : 'en';
      const text = (value: {en: string; de?: string}) => value[locale] ?? value.en;
      status.hidden = true;
      try {
        const list = readExportList(sessionStorage, root.dataset.release!);
        const reference = JSON.parse(root.dataset.reference!) as { exerciseId?: string; variantId?: string; setupId?: string; compositeId?: string };
        const entry: ExportListEntry = { id: '', name: document.querySelector<HTMLElement>('h1')!.innerText.trim(), detail: '', href: location.pathname + location.search };
        if (reference.compositeId) { entry.id = `workout:${reference.compositeId}`; entry.workout = { key: reference.compositeId, compositeId: reference.compositeId }; }
        else if (reference.variantId && reference.setupId) {
          entry.id = `pair:${reference.variantId}|${reference.setupId}`;
          entry.exercise = { key: reference.variantId, variantId: reference.variantId, setupId: reference.setupId };
          entry.detail = root.dataset.setupName ?? reference.setupId;
        } else {
          const panel = root.closest<HTMLElement>('[data-exercise-tuner]')!;
          const { definition, exerciseName, facts } = JSON.parse(panel.querySelector('[data-tuner-data]')!.textContent!) as TunerPayload;
          if (isSquat(definition.id) || definition.id === SISSY_SQUAT) entry.name = text(exerciseName);
          const selected = readSelections(definition, new URLSearchParams(location.search));
          const configuration = resolveConfiguration(definition, selected);
          if (!configuration.permitted) throw new Error('invalid');
          const preset = configuration.evidence[0];
          if (preset && (definition.id === SQUAT || definition.id === STEP_UP)) entry.name = text(facts[`${preset.variantId}|${preset.setupId}`]!.name);
          entry.id = configuration.key;
          entry.exercise = { key: definition.id, exerciseId: definition.id, selections: configuration.selections };
          if (definition.id === 'muscle-up') {
            const previous = list.entries.find(({ exercise }) => exercise && 'exerciseId' in exercise
              && exercise.exerciseId === definition.id && !('hand-direction' in exercise.selections)
              && resolveConfiguration(definition, exercise.selections).key === configuration.key);
            if (previous) previous.id = configuration.key;
          }
          entry.detail = configuration.activeTuners.flatMap(tuner => {
            const value = configuration.selections[tuner.id];
            if (value === null) return [];
            if (tuner.type !== 'choice') return [`${tuner.type === 'seconds' ? text(tuner.name) + ': ' : ''}${value} ${tuner.type === 'kilograms' ? 'kg' : 's'}`];
            if (definition.id === SPLIT_SQUAT && tuner.id === 'rear-foot') {
              const stance = text(SQUAT_UI[splitStance(value)]);
              if (value === 'side' || value === 'floor') return [stance];
              const support = tuner.options.find(option => option.id === value);
              return support ? [stance, text(support.name)] : [stance];
            }
            const showStage = definition.id === 'shrimp-squat' && tuner.id === 'stage';
            const showGrip = definition.id === 'muscle-up' && tuner.category === 'grip';
            if (value === tuner.emptyOption || (!showStage && !showGrip && !['equipment', 'resistance', 'range'].includes(tuner.category))) return [];
            const option = tuner.options.find(option => option.id === value);
            return option ? [text(option.name)] : [];
          }).join(' · ');
        }
        const updated = list.entries.some(previous => previous.id === entry.id);
        const next = addExportEntry(list, root.dataset.release!, entry);
        sessionStorage.setItem(EXPORT_LIST_KEY, JSON.stringify(next));
        document.dispatchEvent(new Event(EXPORT_LIST_EVENT));
        status.textContent = text(EXPORT_LIST_UI[updated ? 'updated' : 'added']);
      } catch (error) {
        const key = error instanceof Error && ['invalid', 'limit', 'release'].includes(error.message) ? error.message as 'invalid' | 'limit' | 'release' : 'storage';
        status.textContent = text(EXPORT_LIST_UI[key]);
      }
      status.hidden = false;
    });
  }
}
