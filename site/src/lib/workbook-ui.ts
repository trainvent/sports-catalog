export const WORKBOOK_TRANSFER_KEY = 'sports-catalog:library-export';
export const WORKBOOK_PAGE = 'export';
export const WORKBOOK_FILE_ACCEPT = '.json,application/json';
export const WORKBOOK_INPUT_ROWS = 10;

export const WORKBOOK_UI = {
  nav: 'Export',
  title: 'Export workbook',
  intro: 'Complete a training workbook or download selected exercises as a Library sheet.',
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

export const COMPLETION_UI = {
  title:'Complete your training workbook',
  intro:'Add catalogue data to Library and rebuild Scoring from your Daily plan.',
  file:'Choose your XLSX workbook',
  action:'Prepare workbook',
  working:'Completing Library and Scoring…',
  ready:'{exercises} catalogue exercises · {sessions} sessions · {calculations} calculations',
  privacy:'Your workbook stays on this device. Processing runs in your browser.',
  scope:'Catalogue rows are refreshed. Custom exercises and your Daily entries are kept. Scoring is rebuilt in a new download.',
  choices:'Choose the exact entries',
  placeholder:'Choose an entry…',
  download:'Download completed workbook',
  reset:'Choose another file to start again.',
  tooLarge:'Choose an XLSX workbook smaller than 16 MB.',
  failed:'The workbook could not be completed. Check the file and try again.',
  startupFailed:'The workbook tool could not start. Reload this page and try again.',
  interrupted:'Processing stopped unexpectedly. Try again.',
  reload:'Reload page',
  timeout:'This workbook took too long to process. Try a smaller workbook.',
  unsupported:'Use a browser that supports Web Workers to complete a workbook.',
  warning:'Some sessions have an unspecified load. Their planned intensity remains empty.',
  libraryOnly:'Export a Library sheet only',
  selectionHint:'An imported selection below is also added when completing your workbook.',
} as const;
export const COMPLETION_TIMEOUT_MS=60000;
export const XLSX_FILE_ACCEPT='.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const XLSX_UPLOAD_LIMIT=16*1024*1024;

const templates = 'https://raw.githubusercontent.com/trainvent/obsidian-sports-plugin-releases/main/templates/custom-workout/';
export const PLAN_UI = {
  de: {
    title:'Trainingsplan erstellen', template:'Startvorlage herunterladen', url:templates+'Training-Vorlage.xlsx',
    label:'Arbeitsschritt', start:'1 · Übungsbibliothek erstellen', plan:'2 · Trainingstagebuch erstellen', refresh:'Bestehende Standardmappe aktualisieren',
    first:'Fülle Plan, Ziele und Bausteine in der Startvorlage aus. Wähle dann die gespeicherte XLSX-Datei.',
    second:'Wähle die Datei aus Schritt 1 mit ausgefüllten Trainingsvorgaben. Verwende eine Kopie ohne Tagebucheinträge.',
    file:'XLSX-Datei auswählen', action:'Datei vorbereiten', download:'Ergebnis herunterladen',
    working:'Datei wird vorbereitet …', privacy:'Die Datei bleibt auf deinem Gerät.',
    targets:'Trage als Nächstes Sätze, Start und Ziel in die grünen Felder ein.',
    missing:'Ergänze auch die eigenen Übungen in der Bibliothek.',
    equipment:'Ausrüstung wählen', chooseEquipment:'Wähle die Ausrüstung für das Zusatzgewicht und starte den Schritt erneut.',
    ready:'Geplante Einheiten', choose:'Wähle die passenden Einträge aus und starte den Schritt erneut.',
  },
  en: {
    title:'Build a training plan',template:'Download starter workbook',url:templates+'Training-Template.xlsx',
    label:'Step',start:'1 · Build exercise library',plan:'2 · Create training log',refresh:'Update a standard workbook',
    first:'Fill in Plan, Goals and Parts in the starter workbook. Select the saved XLSX file.',
    second:'Select the file from step 1 with completed targets. Use a copy without diary entries.',
    file:COMPLETION_UI.file,action:COMPLETION_UI.action,download:COMPLETION_UI.download,
    working:'Preparing workbook…',privacy:COMPLETION_UI.privacy,targets:'Next, fill in sets, start and goal in the green cells.',
    equipment:'Select equipment', chooseEquipment:'Choose equipment for the added weight and run this step again.',
    missing:'Also complete your own exercises in Library.',ready:'Planned sessions',choose:'Choose the matching entries and run this step again.',
  }
} as const;
