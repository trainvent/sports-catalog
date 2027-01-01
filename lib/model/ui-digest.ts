import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha256 } from './load.ts';
import en from '../../site/src/i18n/en.json' with { type: 'json' };
import de from '../../site/src/i18n/de.json' with { type: 'json' };
import type { Catalog, Vocabulary } from './types.ts';

export const UI_DICTIONARY = 'site/src/i18n/de.json';

/** SHA-256 over the German UI dictionary and German vocabulary labels; an approved UI batch pins it. */
export async function uiTranslationDigest(root = '.', vocabulary?: Vocabulary): Promise<string> {
  const dictionary = await readFile(join(root, UI_DICTIONARY), 'utf8');
  const vocab = vocabulary ?? (JSON.parse(await readFile(join(root, 'data/vocabulary/vocabulary.json'), 'utf8')) as Vocabulary);
  return digest(JSON.parse(dictionary), vocab);
}

export function approvedInterface(catalog: Catalog) {
  const hash = digest(de, catalog.vocabulary);
  if (!catalog.review.batches.some(b => b.kind === 'ui' && b.status === 'approved' && b.uiDictionarySha256 === hash)) return;
  return { equipment: { en: en['filter.equipment'], de: de['filter.equipment'] } };
}

function digest(dictionary: unknown, vocab: Vocabulary) {
  const labels = [...vocab.regions, ...vocab.muscles, ...vocab.executions, ...vocab.ranges, ...vocab.tags, ...vocab.labels].map((term) => [
    term.id,
    term.name.de ?? null,
    term.description?.de ?? null,
  ]);
  return sha256(JSON.stringify({ dictionary, labels }));
}
