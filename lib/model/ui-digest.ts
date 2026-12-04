import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha256 } from './load.ts';
import type { Vocabulary } from './types.ts';

export const UI_DICTIONARY = 'site/src/i18n/de.json';

/** SHA-256 over the German UI dictionary and German vocabulary labels; an approved UI batch pins it. */
export async function uiTranslationDigest(root = '.', vocabulary?: Vocabulary): Promise<string> {
  const dictionary = await readFile(join(root, UI_DICTIONARY), 'utf8');
  const vocab = vocabulary ?? (JSON.parse(await readFile(join(root, 'data/vocabulary/vocabulary.json'), 'utf8')) as Vocabulary);
  const labels = [...vocab.regions, ...vocab.muscles, ...vocab.executions, ...vocab.ranges, ...vocab.tags, ...vocab.labels].map((term) => [
    term.id,
    term.name.de ?? null,
    term.description?.de ?? null,
  ]);
  return sha256(JSON.stringify({ dictionary: JSON.parse(dictionary), labels }));
}
