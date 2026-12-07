import type {WorkbookCatalog} from '../audit/workbook-coverage.ts';
import {defaultSelections} from '../model/composition.ts';
import {prepareWorkbook} from './prepare.ts';
import {libraryRowValues} from './generate.ts';
import {LIBRARY_LAYOUTS} from './localization.ts';
import contract from '../../contracts/library-v2.json' with {type: 'json'};

/** Public exporter examples for independent consumer implementations. */
export function consumerCases(catalog: WorkbookCatalog) {
 const definition = catalog.compositions?.find(item => item.id === 'pull-up');
 if (!definition) throw new Error('The conformance snapshot has no Pull-up configuration.');
 const exercises = [
  {key: 'pull', variantId: 'pull-up', setupId: 'straight-bar'},
  {key: 'dip', variantId: 'dip-upright', setupId: 'parallel-bars'},
  {key: 'configuration', exerciseId: definition.id, selections: defaultSelections(definition)},
 ];
 return {
  version: contract.version, catalogRelease: catalog.release,
  cases: (['en', 'de'] as const).map(language => {
   const prepared = prepareWorkbook(catalog, {version: 1, catalogRelease: catalog.release, language, exercises});
   if (!prepared.ok) throw new Error('The public conformance request no longer resolves.');
   return {language, libraryContract: prepared.versions.libraryContract, template: prepared.versions.template, title: LIBRARY_LAYOUTS[language].title, sheet: LIBRARY_LAYOUTS[language].sheet, headers: [...LIBRARY_LAYOUTS[language].headers, 'Setup', 'Count basis', 'Load convention'], rows: prepared.exercises.map(item => libraryRowValues(item).slice(0, contract.columns.length + 3))};
  }),
 };
}
