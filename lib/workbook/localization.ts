import type { Locale } from '../config.ts';
import type { LocalizedText } from '../model/types.ts';

import layouts from './layouts.json' with { type: 'json' };
import contract from '../../contracts/library-v2.json' with { type: 'json' };

export const LIBRARY_LAYOUTS = layouts;

// Matches the existing German workbook's defined choices; catalogue IDs stay unchanged.
const GERMAN_CHOICES: Record<string, string> = { ...contract.choices.de, mixed: 'Gemischt', none: 'Keine' };
export const workbookText = (text: LocalizedText, language: Locale): string => text[language] ?? text.en;
export const workbookChoice = (value: string, language: Locale): string => language === 'de' ? GERMAN_CHOICES[value] ?? value : value;
