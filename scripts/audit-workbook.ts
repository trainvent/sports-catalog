import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { auditWorkbookInventory, type WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import type { SportsMapping } from '../lib/model/types.ts';

const args = process.argv.slice(2);
const option = (name: string) => { const index = args.indexOf(name); return index < 0 ? undefined : args[index + 1]; };
const catalogPath = option('--catalog');
const output = option('--output');
if (!catalogPath || !output) throw new Error('Usage: node scripts/audit-workbook.ts --catalog releases/VERSION/catalog.json --output /path/report.md [--locale en|de]');
const locale = option('--locale') ?? 'en';
if (locale !== 'en' && locale !== 'de') throw new Error('Locale must be en or de.');
const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as WorkbookCatalog;
const mapping = JSON.parse(await readFile('data/sources/sports/mapping.json', 'utf8')) as SportsMapping;
const rows = auditWorkbookInventory(catalog, mapping.entries, locale);
const escape = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const count = (status: (typeof rows)[number]['status']) => rows.filter((row) => row.status === status).length;
const report = [
  '# Workbook exercise coverage', '',
  `Pinned snapshot: ${catalogPath} (release ${catalog.release}, schema ${catalog.schemaVersion}). Language: ${locale}.`, '',
  `Inventory: data/sources/sports/mapping.json, revision ${mapping.revision}; ${rows.length} approved mapping entries.`, '',
  `Resolved identities: ${count('resolved')}; composite references: ${count('composite')}; ambiguous references: ${count('ambiguous')}; needs review: ${count('needs-review')}; invalid references: ${count('invalid')}.`, '',
  'Resolved identity does not mean metadata is complete or that a session score can be computed. Missing fields are kept unavailable, not filled from names, nearby movements or source force labels. Explicit zero and empty lists remain distinct from unknown.', '',
  '| Original reference | Catalogue reference | Match | Missing metadata | Review state | Action |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows.map((row) => {
    const resolved = row.candidates.flatMap((candidate) => candidate.status === 'resolved' ? [candidate.row] : []);
    const reference = resolved.map((entry) => `${entry.exerciseId} / ${entry.variantId} / ${entry.setupId}`).join('; ') || row.compositeId || '—';
    const gaps = [...new Set(resolved.flatMap((entry) => entry.gaps.map((gap) => gap.field)))].join(', ') || '—';
    const review = [...new Set(resolved.flatMap((entry) => Object.entries(entry.review).map(([scope, status]) => `${scope}: ${status}`)))].join(', ') || row.sourceStatus;
    const invalid = row.candidates.flatMap((candidate) => candidate.status === 'invalid' ? candidate.issues.map((issue) => `${issue.code}: ${issue.id}`) : []);
    const action = [row.note, ...invalid, row.status === 'ambiguous' ? 'Select an exact candidate before export.' : undefined, row.status === 'needs-review' ? 'Resolve the recorded identity decision; do not substitute another exercise.' : undefined, gaps !== '—' ? 'Keep unavailable metadata blank; review before adding calculations.' : undefined].filter(Boolean).join(' ') || 'Identity can be exported; session score semantics remain separate.';
    return `| ${escape(row.sourceId)} | ${escape(reference)} | ${row.status} | ${escape(gaps)} | ${escape(review)} | ${escape(action)} |`;
  }), '',
  '## Provenance and scope', '',
  'Every resolved pair uses exported pair metadata, variant instructions with their original inheritance origin, and the snapshot’s already-resolved Sports assumptions. Source references are preserved in the adjacent JSON report. Deprecated IDs are reported with replacement candidates, never silently redirected.', '',
  'The first approved delivery is one standalone Library sheet, without workout/scoring sheets or score formulas. Missing optional facts do not prevent an identity-only Library export. Full offline-workbook architecture and scoring compatibility remain separate follow-up work.', '',
  'This inventory is the already-recorded Sports core mapping, not all user plans or a complete external exercise inventory. It does not import private session data. Deployed-API freshness and spreadsheet/session-score validation are separate checks.', '',
];
await writeFile(output, report.join('\n'));
const jsonPath = output.replace(/\.md$/, '') + '.json';
await writeFile(jsonPath, JSON.stringify({ release: catalog.release, schemaVersion: catalog.schemaVersion, locale, inventory: { path: 'data/sources/sports/mapping.json', revision: mapping.revision }, rows }, null, 2) + '\n');
console.log(`Wrote ${basename(output)} and ${basename(jsonPath)} (${rows.length} inventory entries).`);
