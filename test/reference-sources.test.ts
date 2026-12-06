import { expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { sourcesBlock } from '../lib/export/build.ts';

const base = await loadCatalog();

it('exports pinned rulebook metadata alongside retained import provenance', () => {
  expect(sourcesBlock(base)).toContainEqual(expect.objectContaining({ id: 'usasl-rules-2026', revision: 'V7-2026-02-10', public: true, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) }));
});

it('rejects unknown source registrations and unpinned reference revisions', async () => {
  const catalog = structuredClone(base);
  const exercise = catalog.exercises.find((exercise) => exercise.id === 'pull-up')!;
  exercise.sources.push({ source: 'unregistered-source', sourceId: 'pull-up', relation: 'related' });
  exercise.sources.push({ source: 'usasl-rules-2026', sourceId: 'section-3.7', relation: 'related', revision: 'wrong-version' });
  const issues = await validateCatalog(catalog);
  expect(issues).toContainEqual(expect.objectContaining({ message: 'unknown reference source "unregistered-source"' }));
  expect(issues).toContainEqual(expect.objectContaining({ message: 'reference revision must match "V7-2026-02-10"' }));
});

it('rejects unsafe reference URLs and duplicate registered IDs', async () => {
  const catalog = structuredClone(base);
  catalog.provenance.references[0]!.url = 'javascript:alert(1)';
  expect((await validateCatalog(catalog)).some((issue) => issue.where === 'sources/references')).toBe(true);
  catalog.provenance.references[0]!.url = base.provenance.references[0]!.url;
  catalog.provenance.references.push(catalog.provenance.references[0]!);
  expect(await validateCatalog(catalog)).toContainEqual(expect.objectContaining({ message: 'duplicate ID' }));
});
