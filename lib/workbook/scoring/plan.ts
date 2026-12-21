import { canonical, unit } from './labels.ts';
import { parsePrescription } from './prescription.ts';
import { dailyHeaderIndex } from './daily-layout.ts';
import { fail, colIndex, LIMITS, normalize, type Bindings, type Cell, type Definition, type PackageInfo, type ScoringPlan, type SheetInput, type TableInput } from './types.ts';

const KG_PER_POUND = 0.45359237;

function finite(value: Cell | undefined, at: string, maximum = Infinity): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > maximum) fail(at, "missing_scoring_data");
  return value;
}
function definitions(sheets: SheetInput[], info: PackageInfo): Definition[] {
  const definitions: Definition[] = [];
  for (const table of info.tables.filter((table) => ['ExerciseArsenal', 'FixedWorkouts'].includes(table.name))) {
    const sheet = sheets.find((sheet) => sheet.name === table.sheet)!;
    const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(table.ref);
    if (!sheet || !match) fail(table.name, "unsupported_library");
    const start = colIndex(match[1]!), columns = Object.fromEntries(table.headers.map((header, i) => [canonical(header), i + start]));
    const workout = table.name === 'FixedWorkouts', idColumn = columns[workout ? 'Workout ID' : 'Exercise ID'];
    if (idColumn === undefined) fail(table.name, "missing_column");
    for (let row = Number(match[2]) + 1; row <= Number(match[4]); row++) {
      const values = sheet.values[row - 1] ?? [], id = values[idColumn];
      if (id === null || id === undefined || id === '') continue;
      const at = `${sheet.name}!${row}`;
      if (typeof id !== 'string' || definitions.some((entry) => entry.id === id)) fail(at, "duplicate_id");
      const name = values[columns[workout ? 'Workout name' : 'Exercise']!];
      const field = (name: string) => values[columns[name]!];
      const measurement = unit(field('Unit'));
      if (typeof name !== 'string' || !name.trim()) fail(at, "missing_name");
      definitions.push({ id, name, aliases: info.aliases[id] ?? [], unit: measurement, difficulty: field(workout ? 'Base intensity' : 'Default difficulty (0–10)'), factor: field(workout ? 'Weight factor (% per kg)' : 'Default weight factor (% per kg)'), multiplier: workout ? field('Set multiplier') : 1, status: canonical(field('Data status')), table, row, columns, workout, countBasis: String(field('Count basis') ?? info.conventions?.[id]?.countBasis ?? '') });
    }
  }
  if (!definitions.length) fail('Library', "missing_library");
  return definitions;
}

export function buildScoringPlan(sheets: SheetInput[], info: PackageInfo, bindings: Bindings = { version: 1 }): ScoringPlan {
  if (!bindings || typeof bindings!=='object' || bindings.version !== 1 || Object.keys(bindings).some((key) => !['version', 'labels', 'rows', 'skipRows'].includes(key))) fail('bindings', "invalid_bindings");
  if (bindings.labels && (typeof bindings.labels !== 'object' || Array.isArray(bindings.labels) || Object.values(bindings.labels).some(value=>typeof value!=='string'||!value.trim())) || bindings.rows && (!Array.isArray(bindings.rows)||bindings.rows.some(row=>!row||!Number.isInteger(row.dailyRow)||row.dailyRow<3||typeof row.group!=='string'||typeof row.exerciseId!=='string')) || bindings.skipRows && (!Array.isArray(bindings.skipRows)||bindings.skipRows.some(row=>!Number.isInteger(row)||row<3)))fail('bindings', "invalid_bindings");
  const daily = sheets.find((sheet) => ['Daily', 'Trainingstagebuch'].includes(sheet.name));
  const library = sheets.find((sheet) => ['Library', 'Übungsbibliothek'].includes(sheet.name));
  if (!daily || !library) fail('workbook', "missing_sheet");
  const headerIndex=dailyHeaderIndex(daily);
  if (daily.values.length > LIMITS.sessions + headerIndex + 1 || (daily.values[headerIndex]?.length ?? 0) > LIMITS.columns) fail('Daily', "workbook_limit");
  const headers = (daily.values[headerIndex] ?? []).map(canonical), top = (daily.values[headerIndex-1] ?? []).map(canonical);
  const loads = headers.filter(header => /^(?:Weight|Gewicht)(?: *\(|$)/.test(header) || / weight$/.test(header));
  const pounds = loads.some(header => header.endsWith('(lb)'));
  if (loads.some(header => header.includes('('))) {
    const expected = pounds ? /^(?:Weight|Gewicht) \(lb\)$/ : /^(?:Weight|Gewicht) \(kg\)$/;
    if (!loads.every(header => expected.test(header))) fail('Daily', 'invalid_load');
  }
  const required = (name: string) => { const index = headers.indexOf(name); if (index < 0 || headers.lastIndexOf(name) !== index) fail('Daily', 'missing_column', `Daily needs one ${name} column in header row ${headerIndex+1}.`); return index; };
  const date = required('Date'), planColumn = required('Plan'), title = headers.includes('Title') ? required('Title') : required('Block');
  const libraryDefinitions = definitions(sheets, info), byId = new Map(libraryDefinitions.map((definition) => [definition.id, definition]));
  const layout = new Map<string, { results: number[]; slots: number[]; weight?: number; done: number[] }>();
  let group = '';
  headers.forEach((header, col) => {
    const explicit = /^(.+) (\d+) result$/.exec(header), rounds = /^(.+) rounds result$/.exec(header);
    if (top[col]) group = top[col]!;
    const tagged = /^(.+) (?:weight|done)$/.exec(header);
    const key = explicit?.[1] ?? rounds?.[1] ?? tagged?.[1] ?? group;
    const entry = layout.get(key) ?? { results: [], slots: [], done: [] };
    if (/^[1-9]\d*$/.test(header) || explicit || rounds || header === 'Rounds') { entry.results.push(col);entry.slots.push(Number(explicit?.[2]??(rounds||header==='Rounds'?1:header))); }
    if (loads.includes(header)) entry.weight = col;
    if (header === 'Done' || / done$/.test(header)) entry.done.push(col);
    layout.set(key, entry);
  });
  const commonDone = headers.flatMap((header, col) => ['Session done', 'All done'].includes(header) ? [col] : []);
  const scoringNames=['Scoring','Bewertung','Calculations','Berechnungen'];
  const scoringTable=info.tables.find(table=>table.name==='TrainingScoring');
  const scoringName=scoringTable&&scoringNames.includes(scoringTable.sheet)?scoringTable.sheet:sheets.find(sheet=>scoringNames.includes(sheet.name))?.name??(daily.name === 'Daily' ? 'Scoring' : 'Bewertung');
  const output: ScoringPlan = { version: 1, ...(pounds ? { kgPerUnit: KG_PER_POUND } : {}), language: daily.name === 'Daily' ? 'en' : 'de', daily, library, definitions:libraryDefinitions, scoringName, date, title, rows: [], sessions: [], warnings:[], ...(headers.includes('Planned intensity') ? { plannedIntensity: required('Planned intensity') } : {}), ...(headers.includes('Actual performance') ? { performance: required('Actual performance') } : {}) };
  const usedBindings = new Set<number>();
  for (let index = headerIndex+1; index < daily.values.length; index++) {
    const values = daily.values[index]!, dailyRow = index + 1;
    if (bindings.skipRows?.includes(dailyRow)) continue;
    const text = values[planColumn];
    if (text === null || text === undefined || text === '') continue;
    const at = `${daily.name}!${dailyRow}`;
    const dateValue=values[date];
    if (!(typeof dateValue==='number'&&Number.isFinite(dateValue)&&dateValue>0)&&!(typeof dateValue==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(dateValue)&&!Number.isNaN(Date.parse(dateValue))&&new Date(dateValue).toISOString().slice(0,10)===dateValue)) fail(at, "missing_date");
    if (typeof text !== 'string') fail(at, "invalid_plan");
    const prescriptions = parsePrescription(text, at), first = output.rows.length + 3;
    for (const prescription of prescriptions) {
      const overrides = (bindings.rows ?? []).filter((entry, i) => { const matches = entry.dailyRow === dailyRow && entry.group === prescription.group; if (matches) usedBindings.add(i); return matches; });
      if (overrides.length > 1) fail(at, "invalid_bindings");
      const selectedId = overrides[0]?.exerciseId ?? (bindings.labels&&Object.hasOwn(bindings.labels,prescription.label)?bindings.labels[prescription.label]:undefined);
      const aliases = libraryDefinitions.filter((definition) => definition.aliases.some((name) => normalize(name) === normalize(prescription.label)));
      const exact = byId.get(prescription.label);
      const candidates = selectedId ? [byId.get(selectedId)].filter((value): value is Definition => !!value) : exact ? [exact] : aliases.length ? aliases : libraryDefinitions.filter((definition) => normalize(definition.name) === normalize(prescription.label));
      if (candidates.length !== 1) fail(`${at}/${prescription.group}`, candidates.length ? 'ambiguous_exercise' : 'unknown_exercise', `Choose one exact Library ID through --bindings; no prior Scoring row or fuzzy name match is used.${candidates.length ? ` Candidates: ${candidates.map(entry=>entry.id).join(', ')}.` : ''}`);
      const definition = candidates[0]!;
      finite(definition.difficulty, at, 10);finite(definition.factor, at);
      if (!['reps','seconds','metres','per-side','rounds'].includes(definition.unit)) fail(at, "invalid_unit");
      if (definition.workout!==(definition.unit==='rounds')) fail(at, "invalid_unit");
      if (definition.workout && (definition.status !== 'OK' || finite(definition.multiplier,at) <= 0)) fail(at, "invalid_workout");
      const hint=prescription.unitHint?unit(prescription.unitHint):undefined;
      if (hint && (hint==='per-side'?definition.unit!=='per-side'&&(definition.unit!=='reps'||definition.countBasis!=='per-side'):hint!==definition.unit))fail(at,'unit_mismatch');
      if (definition.workout && (prescription.targets.length!==1||!Number.isSafeInteger(prescription.targets[0])))fail(at,'invalid_rounds');
      const trackingNames=[prescription.group,prescription.label,...(definition.workout?[definition.id,definition.name,...definition.aliases,'Workout']:[])].map(normalize);
      const trackingCandidates=[...layout].filter(([key,entry])=>entry.results.length&&trackingNames.includes(normalize(key)));
      if(trackingCandidates.length>1)fail(at, "ambiguous_results");
      const tracking=trackingCandidates[0]?.[1];
      const resultCount=definition.workout?1:prescription.targets.length;
      if (!tracking || tracking.results.length < resultCount) fail(`${at}/${prescription.group}`, "missing_results");
      if (tracking.slots.slice(0,resultCount).some((slot,index)=>slot!==index+1))fail(at, "invalid_results");
      const results = tracking.results.slice(0, resultCount), done = [...commonDone, ...tracking.done];
      if (!done.length) fail(at, "missing_completion");
      for (const col of done) if (![null, undefined, '', false, true].includes(values[col] as never)) fail(at, "invalid_completion");
      for (const col of results) if (values[col] !== null && values[col] !== undefined && values[col] !== '' && (typeof values[col] !== 'number' || !Number.isFinite(values[col]) || (values[col] as number) < 0)) fail(at, "invalid_result");
      if (tracking.weight !== undefined) { const kg = values[tracking.weight]; if (kg !== null && kg !== undefined && kg !== '' && (typeof kg !== 'number' || !Number.isFinite(kg))) fail(at, "invalid_load"); }
      output.rows.push({ ...prescription, row: output.rows.length + 3, dailyRow, definition, results, done, ...(tracking.weight === undefined ? {} : { weight: tracking.weight }) });
    }
    if (prescriptions.length) output.sessions.push({ row: output.sessions.length + 3, dailyRow, first, last: output.rows.length + 2, count: prescriptions.length });
    if (output.rows.length > LIMITS.calculations) fail(at, "workbook_limit");
  }
  if (!output.sessions.length) fail('Daily', "empty_plan");
  if (usedBindings.size !== (bindings.rows?.length ?? 0)) fail('bindings', "unused_binding");
  return output;
}
