import { zipFiles } from './zip.ts';
import type { PreparedExercise, WorkbookPreparation } from './prepare.ts';

export const WORKBOOK_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const NS = { sheet: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', relationship: 'http://schemas.openxmlformats.org/package/2006/relationships', office: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', content: 'http://schemas.openxmlformats.org/package/2006/content-types' } as const;
const HEADERS = ['Exercise', 'Unit', 'Exercise ID', 'Force', 'Level', 'Default difficulty (0–10)', 'Default weight factor (% per kg)', 'Primary muscles', 'Secondary muscles', 'Setup', 'Count basis', 'Load convention', 'Instructions', 'Catalogue exercise ID', 'Catalogue variant ID', 'Catalogue setup ID', 'Configuration key', 'Configuration selections', 'Review status', 'Value states', 'Provenance'] as const;
const WIDTHS = [30, 12, 46, 14, 17, 24, 27, 38, 38, 32, 18, 22, 80];
const COLORS = { text: '26352E', header: '2D7153', white: 'FFFFFF' } as const;
const LAYOUT = { bodyFont: 10, titleFont: 14, titleHeight: 28, headerHeight: 34, defaultHeight: 20, minimumHeight: 32, lineHeight: 13, rowPadding: 8, maxHeight: 409.5, visibleColumns: 12, technicalWidth: 30 } as const;
const LABELS = { title: 'Exercise library', documentTitle: 'Sports Catalog exercise library', creator: 'Trainvent', unknown: 'unknown', none: 'none', unverified: 'unverified', noEvidence: 'Permitted configuration without exact source evidence.', validation: 'Resolve the workbook validation errors before downloading.' } as const;
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
type CellValue = string | number | boolean | null;

function column(index: number): string {
  let value = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) value = String.fromCharCode(65 + (n - 1) % 26) + value;
  return value;
}
function cell(value: CellValue, row: number, col: number, style = 0): string {
  const address = `${column(col)}${row}`;
  if (value === null) return `<c r="${address}" s="${style}"/>`;
  if (typeof value === 'number') return `<c r="${address}" s="${style}"><v>${value}</v></c>`;
  if (typeof value === 'boolean') return `<c r="${address}" s="${style}" t="b"><v>${Number(value)}</v></c>`;
  return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
}
const list = (value: string[] | 'unknown' | null | undefined): string => Array.isArray(value) ? value.length ? value.join(', ') : 'none' : 'unknown';
export function libraryRowValues(exercise: PreparedExercise): CellValue[] {
  const source = exercise.source;
  const force = source?.metadata.force;
  const forceText = force ? [force.dynamic, force.static === true ? 'static' : null].filter(Boolean).join(', ') || 'unknown' : 'unknown';
  const instructions = source?.instructions?.en;
  const raw = source ? { unit: source.unit, countBasis: source.countBasis, loadConvention: source.loadConvention, balance: source.metadata.balance.value, static: force?.static, level: source.metadata.level.value, primaryMuscles: source.metadata.primaryMuscles.value, secondaryMuscles: source.metadata.secondaryMuscles.value, instructions: source.instructions, defaultDifficulty: source.planning.defaultDifficulty, weightFactor: source.planning.weightFactor } : { unit: 'unknown', countBasis: 'unknown', loadConvention: 'unknown', balance: null, static: 'unknown', level: 'unknown', primaryMuscles: 'unknown', secondaryMuscles: 'unknown', instructions: null, defaultDifficulty: null, weightFactor: null };
  return [
    exercise.name, source?.unit ?? 'unknown', exercise.key, forceText, source?.metadata.level.value ?? 'unknown', source?.planning.defaultDifficulty ?? 'unknown', source?.planning.weightFactor ?? 'unknown',
    list(source?.metadata.primaryMuscles.value), list(source?.metadata.secondaryMuscles.value), exercise.setupName, source?.countBasis ?? 'unknown', source?.loadConvention ?? 'unknown', instructions ? instructions.length ? instructions.join('\n') : 'none' : 'unknown',
    exercise.exerciseId, exercise.variantId, exercise.setupId, exercise.configurationKey, exercise.selections ? JSON.stringify(exercise.selections) : null, source ? JSON.stringify(source.review) : 'unverified', JSON.stringify(raw), source ? JSON.stringify({ metadata: source.metadata, instructionsOrigin: source.instructionsOrigin, assumptions: source.planning, sources: source.sources }) : JSON.stringify({ source: null, note: 'Permitted configuration without exact source evidence.' }),
  ];
}
function styles(): string {
  return `${XML}<styleSheet xmlns="${NS.sheet}"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="3"><font><sz val="${LAYOUT.bodyFont}"/><color rgb="FF${COLORS.text}"/><name val="Arial"/></font><font><b/><sz val="${LAYOUT.bodyFont}"/><color rgb="FF${COLORS.white}"/><name val="Arial"/></font><font><b/><sz val="${LAYOUT.titleFont}"/><color rgb="FF${COLORS.text}"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF${COLORS.header}"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment horizontal="right" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment horizontal="right" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleLight1" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`;
}

/** A single-sheet portable library export. Strings are always literal OOXML values. */
export function generateWorkbook(preparation: WorkbookPreparation): Uint8Array {
  if (!preparation.ok || !preparation.request || !preparation.exercises.length) throw new Error(LABELS.validation);
  const last = preparation.exercises.length + 2;
  const rows = preparation.exercises.map((exercise, index) => {
    const data = libraryRowValues(exercise);
    const lines = Math.max(...data.slice(0, LAYOUT.visibleColumns).map((value, col) => Math.ceil(String(value ?? '').length / WIDTHS[col]!)));
    const height = Math.min(LAYOUT.maxHeight, Math.max(LAYOUT.minimumHeight, lines * LAYOUT.lineHeight + LAYOUT.rowPadding));
    return `<row r="${index + 3}" ht="${height}" customHeight="1">${data.map((value, col) => cell(value, index + 3, col, col === 6 ? 3 : typeof value === 'number' ? 4 : 0)).join('')}</row>`;
  }).join('');
  const columns = WIDTHS.slice(0, LAYOUT.visibleColumns).map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('') + `<col min="${LAYOUT.visibleColumns + 1}" max="${HEADERS.length}" width="${LAYOUT.technicalWidth}" hidden="1" customWidth="1"/>`;
  const sheet = `${XML}<worksheet xmlns="${NS.sheet}" xmlns:r="${NS.office}"><dimension ref="A1:U${last}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="3" ySplit="2" topLeftCell="D3" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="D3" sqref="D3"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="${LAYOUT.defaultHeight}"/><cols>${columns}</cols><sheetData><row r="1" ht="${LAYOUT.titleHeight}" customHeight="1">${cell(LABELS.title, 1, 0, 2)}</row><row r="2" ht="${LAYOUT.headerHeight}" customHeight="1">${HEADERS.map((name, col) => cell(name, 2, col, 1)).join('')}</row>${rows}</sheetData><autoFilter ref="A2:M${last}"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>`;
  const properties = Object.entries({ 'SportsCatalog.Release': preparation.versions.catalogRelease, 'SportsCatalog.Schema': preparation.versions.catalogSchema, 'SportsCatalog.Assumptions': preparation.versions.assumptions, 'SportsCatalog.LevelMapping': preparation.versions.levelMapping, 'SportsCatalog.RequestVersion': preparation.versions.request, 'SportsCatalog.Template': preparation.versions.template, 'SportsCatalog.Generator': preparation.versions.generator, 'SportsCatalog.Calculations': preparation.versions.calculations, 'SportsCatalog.Language': preparation.request.language }).map(([name, value], index) => `<property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="${index + 2}" name="${escape(name)}"><vt:lpwstr>${escape(String(value))}</vt:lpwstr></property>`).join('');
  const files = {
    '[Content_Types].xml': `${XML}<Types xmlns="${NS.content}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/><Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="${NS.relationship}"><Relationship Id="rId1" Type="${NS.office}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${NS.office}/custom-properties" Target="docProps/custom.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="${NS.sheet}" xmlns:r="${NS.office}"><bookViews><workbookView/></bookViews><sheets><sheet name="Library" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${NS.relationship}"><Relationship Id="rId1" Type="${NS.office}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS.office}/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/worksheets/_rels/sheet1.xml.rels': `${XML}<Relationships xmlns="${NS.relationship}"><Relationship Id="rId1" Type="${NS.office}/table" Target="../tables/table1.xml"/></Relationships>`,
    'xl/tables/table1.xml': `${XML}<table xmlns="${NS.sheet}" id="1" name="ExerciseArsenal" displayName="ExerciseArsenal" ref="A2:M${last}" totalsRowShown="0"><autoFilter ref="A2:M${last}"/><tableColumns count="13">${HEADERS.slice(0, 13).map((name, index) => `<tableColumn id="${index + 1}" name="${escape(name)}"/>`).join('')}</tableColumns><tableStyleInfo name="TableStyleLight1" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`,
    'xl/styles.xml': styles(),
    'docProps/custom.xml': `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">${properties}</Properties>`,
    'docProps/core.xml': `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${LABELS.documentTitle}</dc:title><dc:creator>${LABELS.creator}</dc:creator></cp:coreProperties>`,
  };
  return zipFiles(files);
}
