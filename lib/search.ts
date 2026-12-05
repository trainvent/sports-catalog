const WORD_SEPARATORS = /[\s\-/(),.]+/;

export const searchTokens = (query: string) => query.toLowerCase().split(WORD_SEPARATORS).filter(Boolean);

export function prepareSearch(value: string): string {
  const joined = value.split(/\s+/).filter((word) => word.includes('-')).map((word) => word.replaceAll('-', ''));
  return ` ${[...searchTokens(value), ...joined.map((word) => word.toLowerCase())].join(' ')}`;
}

export const matchesSearch = (prepared: string, terms: string[]) => terms.every((term) => prepared.includes(` ${term}`));
