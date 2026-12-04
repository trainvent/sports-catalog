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

const SHEET = 'tasks/german-review.md';
const DRAFTS = join(DATA_DIR, 'translations/drafts.json');
const REVIEW = join(DATA_DIR, 'translations/review.json');
const VOCABULARY = join(DATA_DIR, 'vocabulary/vocabulary.json');
const MAX_BATCH = 10;

type Kind = 'equipment' | 'setup' | 'variant';
const DIRS: Record<Kind, string> = { equipment: 'equipment', setup: 'setups', variant: 'variants' };
const SECTIONS = {
  equipment: 'Equipment',
  setup: 'Setups',
  variant: 'Variants',
  terms: 'Muscles and movement terms',
  ui: 'Interface',
} as const;
type Section = keyof typeof SECTIONS;
const VOCAB_GROUPS = ['regions', 'muscles', 'executions', 'ranges', 'tags'] as const;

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
  const equipmentDe = (id: string) => catalog.equipment.find((e) => e.id === id)?.name.de ?? drafts[`equipment:${id}`] ?? '';
  const rows: Record<Section, Row[]> = { equipment: [], setup: [], variant: [], terms: [], ui: [] };

  for (const e of catalog.equipment) if (!e.name.de && e.reviewStatus === 'reviewed') rows.equipment.push({ id: e.id, en: e.name.en, de: drafts[`equipment:${e.id}`] ?? '' });
  for (const s of catalog.setups) {
    if (s.name.de || s.id.startsWith('source-')) continue;
    const single = Array.isArray(s.equipment) && s.equipment.length === 1 ? equipmentDe(s.equipment[0]!) : '';
    rows.setup.push({ id: s.id, en: s.name.en, de: drafts[`setup:${s.id}`] ?? single });
  }
  for (const v of catalog.variants) if (!v.name.de && v.reviewStatus === 'reviewed') rows.variant.push({ id: v.id, en: v.name.en, de: drafts[`variant:${v.id}`] ?? '' });
  for (const group of VOCAB_GROUPS) {
    for (const term of catalog.vocabulary[group] as Term[]) {
      rows.terms.push({ id: `${group}/${term.id}`, en: term.name.en, de: term.name.de ?? '' });
      if (term.description) rows.terms.push({ id: `${group}/${term.id}#description`, en: term.description.en, de: term.description.de ?? '' });
    }
  }
  const en = await json<Record<string, string>>('site/src/i18n/en.json');
  const de = await json<Record<string, string>>(UI_DICTIONARY);
  for (const key of Object.keys(en)) rows.ui.push({ id: key, en: en[key]!, de: de[key] ?? '' });

  const lines = [
    '# German review',
    '',
    'Edit the **Deutsch** column, then tell Claude the file is done. An empty cell keeps',
    'English for that entry. Keep `{placeholders}` in interface text as they are.',
  ];
  for (const section of Object.keys(SECTIONS) as Section[]) {
    lines.push('', `## ${SECTIONS[section]}`, '', '| ID | English | Deutsch |', '|---|---|---|');
    for (const row of rows[section]) lines.push(`| ${cell(row.id)} | ${cell(row.en)} | ${cell(row.de)} |`);
  }
  await writeFile(SHEET, `${lines.join('\n')}\n`);
  console.log(`Wrote ${SHEET}: ${Object.entries(rows).map(([k, r]) => `${r.length} ${k}`).join(', ')}.`);
}

function parseSheet(text: string): Record<Section, Row[]> {
  const rows: Record<Section, Row[]> = { equipment: [], setup: [], variant: [], terms: [], ui: [] };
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

  for (const kind of ['equipment', 'setup', 'variant'] as Kind[]) {
    for (const row of rows[kind]) {
      if (!row.de) continue;
      const path = join(DATA_DIR, DIRS[kind], `${row.id}.json`);
      const record = await json<{ name: LocalizedText }>(path);
      if (record.name.en !== row.en) throw new Error(`${kind}:${row.id}: English changed since export ("${record.name.en}")`);
      record.name.de = row.de;
      await write(path, record);
      entries.push({ target: `${kind}:${row.id}`, field: 'name', en: row.en, de: row.de });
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
  for (let i = 0; i < entries.length; i += MAX_BATCH) {
    batches.push({
      id: `sheet-${date}-${batches.length + 1}`,
      kind: 'entries',
      status: 'approved',
      requestedOn: date,
      approvedOn: date,
      approval,
      entries: entries.slice(i, i + MAX_BATCH),
    });
  }
  const ui = review.batches.filter((b) => b.kind === 'ui');
  const others = review.batches.filter((b) => b.kind !== 'ui');
  const digest = await uiTranslationDigest('.');
  const approvedUi: ReviewBatch = { id: `ui-${date}`, kind: 'ui', status: 'approved', requestedOn: date, approvedOn: date, approval, uiDictionarySha256: digest, entries: [] };
  review.batches = [...others, ...batches, ...ui.filter((b) => b.status === 'approved'), approvedUi];
  await write(REVIEW, review);
  console.log(`Recorded ${entries.length} names in ${batches.length} batches, ${rows.terms.length} terms and ${rows.ui.length} interface strings.`);
}

const [command, ...args] = process.argv.slice(2);
if (command === 'export') await exportSheet();
else if (command === 'import') await importSheet(args[0] ?? '', args[1] ?? '');
else throw new Error('Usage: german-sheet.ts export | import YYYY-MM-DD "<approval reference>"');
