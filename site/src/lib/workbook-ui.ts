export const WORKBOOK_TRANSFER_KEY = 'sports-catalog:library-export';
export const WORKBOOK_PAGE = 'export';
export const WORKBOOK_FILE_ACCEPT = '.json,application/json';
export const WORKBOOK_INPUT_ROWS = 10;

export const WORKBOOK_UI = {
  nav: 'Export',
  title: 'Export Library',
  intro: 'Download selected exercises as a single Library sheet.',
  action: 'Export Library',
  importTitle: 'Import a request',
  file: 'Choose a JSON request',
  paste: 'Or paste a request',
  request: 'Exercise or workout request',
  review: 'Review selection',
  reviewing: 'Checking selection…',
  download: 'Download XLSX',
  selection: 'Selected exercises',
  issues: 'Check these items',
  warnings: 'Missing details',
  exercise: 'Exercise',
  setup: 'Setup',
  noSelection: 'No exercises selected.',
  summary: '{count} exercises · catalogue {release}',
  summaryOne: '1 exercise · catalogue {release}',
  emptyRequest: 'Choose a request file or paste a request first.',
  invalidJson: 'This is not a valid JSON request.',
  tooLarge: 'This request is too large. Use a smaller selection.',
  storageFailed: 'Your browser could not open the selection. Use the export page to import a request instead.',
  fetchFailed: 'This catalogue release could not be loaded. Check the release in your request and try again.',
  invalidSnapshot: 'This catalogue release could not be verified. Try again before downloading.',
  generationFailed: 'The Library file could not be created. Review the selection and try again.',
  change: 'Import another selection',
  example: 'Request format and example',
  offline: 'The downloaded sheet contains the selected data and works offline.',
  privacy: 'Requests and selections stay in your browser.',
  importHint: 'Workout requests export their exercises, without workout prescriptions.',
} as const;
