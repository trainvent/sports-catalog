/**
 * German review sheet: `export` writes every pending German suggestion to an
 * editable Markdown file; `import <date> "<approval>"` records the file as the
 * user returned it. Only run `import` after the user has said the file is done.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_DIR, loadCatalog } from '../lib/model/load.ts';
import type { LocalizedText, ReviewBatch, ReviewEntry, Term, TranslationReview, Vocabulary } from '../lib/model/types.ts';
import { UI_DICTIONARY, uiTranslationDigest } from '../lib/model/ui-digest.ts';
import { resolveTunerNames, sharedEnglish, SHARED_PREFIX } from '../lib/model/tuner-dictionary.ts';
import { compositionTexts, type CompositionDefinition } from '../lib/model/composition.ts';

const SHEET = 'tasks/german-review.md';
const DRAFTS = join(DATA_DIR, 'translations/drafts.json');
const REVIEW = join(DATA_DIR, 'translations/review.json');
const VOCABULARY = join(DATA_DIR, 'vocabulary/vocabulary.json');
const MAX_BATCH = 10;

type Kind = 'exercise' | 'equipment' | 'variant' | 'composite' | 'composition' | 'position';
const DIRS: Record<Kind, string> = { exercise: 'exercises', equipment: 'equipment', variant: 'variants', composite: 'composites', composition: 'compositions', position: 'positions' };
const NAME_KINDS = ['equipment', 'variant', 'composition', 'position'] as const;
const DESCRIPTION_KINDS = ['exercise', 'variant', 'equipment', 'composite', 'composition', 'position'] as const;
type DescriptionSection = `${(typeof DESCRIPTION_KINDS)[number]}Description`;
const SECTIONS = {
  equipment: 'Equipment',
  position: 'Positions',
  positionDescription: 'Position descriptions',
  variant: 'Variants',
  exerciseDescription: 'Exercise descriptions',
  variantDescription: 'Variant descriptions',
  equipmentDescription: 'Equipment descriptions',
  compositeDescription: 'Workout descriptions',
  composition: 'Exercise tuners',
  compositionDescription: 'Tuner explanations',
  terms: 'Muscles and movement terms',
  ui: 'Interface',
} as const;
type Section = keyof typeof SECTIONS;
const VOCAB_GROUPS = ['regions', 'muscles', 'executions', 'ranges', 'tags', 'labels'] as const;

interface Row {
  id: string;
  en: string;
  de: string;
}

const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const uncell = (text: string) => text.trim().replace(/\\\|/g, '|');

async function json<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

async function write(path: string, value: unknown) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function exportSheet() {
  const catalog = await loadCatalog();
  const drafts = await json<Record<string, string>>(DRAFTS);
  const rows = emptyRows();
  const pending = new Set(catalog.review.batches.filter((batch) => batch.status === 'pending').flatMap((batch) => batch.entries.map((entry) => `${entry.target}#${entry.field}`)));

  const { compositions, pending: shared } = resolveTunerNames(catalog);
  const composition = compositions.flatMap((definition) => compositionTexts(definition).map((text) => ({ ...text, reviewStatus: definition.reviewStatus })));
  const records = { exercise: catalog.exercises, variant: catalog.variants, equipment: catalog.equipment, composite: catalog.composites, composition, position: catalog.positions };
  for (const kind of DESCRIPTION_KINDS) {
    for (const r of records[kind] as { id: string; reviewStatus: string; description?: LocalizedText }[]) {
      if ((r.reviewStatus === 'reviewed' || kind === 'position' || pending.has(`${kind}:${r.id}#description`)) && r.description?.en && !r.description.de) {
        rows[`${kind}Description`].push({ id: r.id, en: r.description.en, de: drafts[`${kind}:${r.id}#description`] ?? '' });
      }
    }
  }
  for (const e of catalog.equipment) if (!e.name.de && (e.reviewStatus === 'reviewed' || pending.has(`equipment:${e.id}#name`))) rows.equipment.push({ id: e.id, en: e.name.en, de: drafts[`equipment:${e.id}`] ?? '' });
  for (const p of catalog.positions) if (!p.name.de) rows.position.push({ id: p.id, en: p.name.en, de: drafts[`position:${p.id}`] ?? '' });
  for (const v of catalog.variants) if (!v.name.de && (v.reviewStatus === 'reviewed' || pending.has(`variant:${v.id}#name`))) rows.variant.push({ id: v.id, en: v.name.en, de: drafts[`variant:${v.id}`] ?? '' });
  const names = new Map<string, Row>();
  for (const text of composition) {
    if (text.name.de) continue;
    const id = shared.get(text.id) ?? text.id;
    names.set(id, { id, en: text.name.en, de: drafts[`composition:${id}`] ?? '' });
  }
  rows.composition = [...names.values()].sort((a, b) => {
    const first = a.id.startsWith(SHARED_PREFIX);
    const second = b.id.startsWith(SHARED_PREFIX);
    return first && second ? a.en.localeCompare(b.en, 'en') : Number(second) - Number(first);
  });
  for (const text of composition) if (text.description?.en && !text.description.de && text.reviewStatus !== 'reviewed') rows.compositionDescription.push({ id: text.id, en: text.description.en, de: drafts[`composition:${text.id}#description`] ?? '' });
  const review = await json<TranslationReview>(REVIEW);
  const digest = await uiTranslationDigest('.', catalog.vocabulary);
  const interfaceApproved = review.batches.some((b) => b.kind === 'ui' && b.status === 'approved' && b.uiDictionarySha256 === digest);
  if (!interfaceApproved) for (const group of VOCAB_GROUPS) {
    for (const term of catalog.vocabulary[group] as Term[]) {
      rows.terms.push({ id: `${group}/${term.id}`, en: term.name.en, de: term.name.de ?? '' });
      if (term.description) rows.terms.push({ id: `${group}/${term.id}#description`, en: term.description.en, de: term.description.de ?? '' });
    }
  }
  const en = await json<Record<string, string>>('site/src/i18n/en.json');
  const de = await json<Record<string, string>>(UI_DICTIONARY);
  if (!interfaceApproved) for (const key of Object.keys(en)) rows.ui.push({ id: key, en: en[key]!, de: de[key] ?? '' });

  const lines = [
    '# German review',
    '',
    'Edit the **Deutsch** column, then confirm the file is ready. An empty cell keeps',
    'English for that entry. Keep `{placeholders}` in interface text as they are.',
    'Rows starting with `shared/` apply to all matching exercise controls.',
  ];
  for (const section of Object.keys(SECTIONS) as Section[]) {
    if (rows[section].length === 0) continue;
    lines.push('', `## ${SECTIONS[section]}`, '', '| ID | English | Deutsch |', '|---|---|---|');
    for (const row of rows[section]) lines.push(`| ${cell(row.id)} | ${cell(row.en)} | ${cell(row.de)} |`);
  }
  await writeFile(SHEET, `${lines.join('\n')}\n`);
  console.log(`Wrote ${SHEET}: ${Object.entries(rows).map(([k, r]) => `${r.length} ${k}`).join(', ')}.`);
}

function emptyRows(): Record<Section, Row[]> {
  return Object.fromEntries(Object.keys(SECTIONS).map((k) => [k, []])) as unknown as Record<Section, Row[]>;
}

function parseSheet(text: string): Record<Section, Row[]> {
  const rows = emptyRows();
  const byTitle = new Map<string, Section>(Object.entries(SECTIONS).map(([k, v]) => [v, k as Section]));
  let section: Section | undefined;
  for (const line of text.split('\n')) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) section = byTitle.get(heading[1]!.trim());
    if (!section || !line.startsWith('| ') || line.startsWith('| ID ') || line.startsWith('|---')) continue;
    const cells = line.slice(1, -1).split(/(?<!\\)\|/).map(uncell);
    if (cells.length !== 3) throw new Error(`Cannot read row: ${line}`);
    rows[section].push({ id: cells[0]!, en: cells[1]!, de: cells[2]! });
  }
  return rows;
}

async function importSheet(date: string, approval: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !approval) throw new Error('Usage: german-sheet.ts import YYYY-MM-DD "<approval reference>"');
  const rows = parseSheet(await readFile(SHEET, 'utf8'));
  const review = await json<TranslationReview & { $schema?: string }>(REVIEW);
  const entries: ReviewEntry[] = [];

  const fields: [Kind, Section, 'name' | 'description'][] = [
    ...NAME_KINDS.map((k) => [k, k, 'name'] as [Kind, Section, 'name']),
    ...DESCRIPTION_KINDS.map((k) => [k, `${k}Description` as DescriptionSection, 'description'] as [Kind, Section, 'description']),
  ];
  for (const [kind, section, field] of fields) {
    for (const row of rows[section]) {
      if (!row.de) continue;
      if (kind === 'composition' && row.id.startsWith(SHARED_PREFIX)) {
        if (field !== 'name' || sharedEnglish(row.id) !== row.en) throw new Error('Unknown or changed shared label ' + row.id);
        entries.push({ target: `composition:${row.id}`, field, en: row.en, de: row.de });
        continue;
      }
      const path = join(DATA_DIR, DIRS[kind], `${kind === 'composition' ? row.id.split('/')[0] : row.id}.json`);
      const record = await json<Record<'name' | 'description', LocalizedText | undefined> & CompositionDefinition>(path);
      const text = kind === 'composition' ? compositionTexts(record).find((text) => text.id === row.id)?.[field] : record[field];
      if (text?.en !== row.en) throw new Error(`${kind}:${row.id}: English ${field} changed since export ("${text?.en}")`);
      text.de = row.de;
      await write(path, record);
      entries.push({ target: `${kind}:${row.id}`, field, en: row.en, de: row.de });
    }
  }

  const vocabulary = await json<Vocabulary>(VOCABULARY);
  for (const row of rows.terms) {
    const [ref, field] = row.id.split('#');
    const [group, id] = ref!.split('/') as [(typeof VOCAB_GROUPS)[number], string];
    const term = (vocabulary[group] as Term[]).find((t) => t.id === id);
    if (!term) throw new Error(`Unknown term ${row.id}`);
    const target = field === 'description' ? term.description! : term.name;
    if (row.de) target.de = row.de;
    else delete target.de;
  }
  await write(VOCABULARY, vocabulary);

  const de = await json<Record<string, string>>(UI_DICTIONARY);
  for (const row of rows.ui) {
    if (!(row.id in de)) throw new Error(`Unknown interface key ${row.id}`);
    if (!row.de) throw new Error(`Interface text ${row.id} needs German`);
    de[row.id] = row.de;
  }
  await write(UI_DICTIONARY, de);

  const batches: ReviewBatch[] = [];
  for (const group of byTargets(entries, MAX_BATCH)) {
    batches.push({
      id: `sheet-${date}-${batches.length + 1}`,
      kind: 'entries',
      status: 'approved',
      requestedOn: date,
      approvedOn: date,
      approval,
      entries: group,
    });
  }
  const ui = review.batches.filter((b) => b.kind === 'ui');
  const others = review.batches.filter((b) => b.kind !== 'ui');
  const digest = await uiTranslationDigest('.');
  const interfaceReviewed = rows.ui.length > 0;
  const approvedUi: ReviewBatch = { id: `ui-${date}`, kind: 'ui', status: 'approved', requestedOn: date, approvedOn: date, approval, uiDictionarySha256: digest, entries: [] };
  review.batches = [...others, ...batches, ...ui.filter((b) => b.status === 'approved'), ...(interfaceReviewed ? [approvedUi] : [])];
  await write(REVIEW, review);
  console.log(`Recorded ${entries.length} names in ${batches.length} batches, ${rows.terms.length} terms and ${rows.ui.length} interface strings.`);
}

/** Splits entries into groups covering at most `max` targets each. */
function byTargets(entries: ReviewEntry[], max: number): ReviewEntry[][] {
  const groups: ReviewEntry[][] = [];
  let targets = new Set<string>();
  for (const entry of entries) {
    if (!targets.has(entry.target) && targets.size === max) {
      groups.push([]);
      targets = new Set();
    }
    if (groups.length === 0) groups.push([]);
    targets.add(entry.target);
    groups[groups.length - 1]!.push(entry);
  }
  return groups;
}

const [command, ...args] = process.argv.slice(2);
if (command === 'export') await exportSheet();
else if (command === 'import') await importSheet(args[0] ?? '', args[1] ?? '');
else throw new Error('Usage: german-sheet.ts export | import YYYY-MM-DD "<approval reference>"');
