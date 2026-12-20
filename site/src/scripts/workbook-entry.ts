import { readSelections } from '../../../lib/model/composition.ts';
import type { CompositionDefinition } from '../../../lib/model/composition.ts';
import { WORKBOOK_REQUEST_VERSION, type WorkbookRequest } from '../../../lib/workbook/request.ts';
import { WORKBOOK_TRANSFER_KEY, WORKBOOK_ENTRY_UI } from '../lib/workbook-ui.ts';

export function initLibraryExports() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-library-export]')) {
    root.querySelector<HTMLButtonElement>('[data-library-select]')!.addEventListener('click', () => {
      const error = root.querySelector<HTMLElement>('[data-library-error]')!;
      error.hidden = true;
      try {
        const reference = JSON.parse(root.dataset.reference!) as { exerciseId?: string; variantId?: string; setupId?: string; compositeId?: string };
        const request: WorkbookRequest = { version: WORKBOOK_REQUEST_VERSION, catalogRelease: root.dataset.release!, language: root.dataset.language === 'de' ? 'de' : 'en', exercises: [], workouts: [] };
        if (reference.compositeId) request.workouts.push({ key: reference.compositeId, compositeId: reference.compositeId });
        else if (reference.variantId && reference.setupId) request.exercises.push({ key: reference.variantId, variantId: reference.variantId, setupId: reference.setupId });
        else {
          const definition = (JSON.parse(document.querySelector('[data-tuner-data]')!.textContent!) as { definition: CompositionDefinition }).definition;
          request.exercises.push({ key: definition.id, exerciseId: definition.id, selections: readSelections(definition, new URLSearchParams(location.search)) });
        }
        sessionStorage.setItem(WORKBOOK_TRANSFER_KEY, JSON.stringify(request));
        location.assign(root.dataset.href!);
      } catch {
        error.textContent = WORKBOOK_ENTRY_UI.storageFailed[root.dataset.language === 'de' ? 'de' : 'en'];
        error.hidden = false;
      }
    });
  }
}
