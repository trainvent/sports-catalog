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

const templates = '/templates/custom-workout/';
export const PLAN_UI = {
  de: {
    title:'Trainingsplan erstellen', template:'Startvorlage herunterladen', base:templates+'Training-Vorlage',
    label:'Arbeitsschritt', start:'1 · Übungsbibliothek erstellen', plan:'2 · Trainingstagebuch erstellen', refresh:'Bestehende Standardmappe aktualisieren',
    first:'Fülle Plan, Ziele und Bausteine in der Startvorlage aus. Speichere die ausgefüllte Vorlage als XLSX, auch wenn du mit ODS beginnst.',
    second:'Wähle die Datei aus Schritt 1 mit ausgefüllten Trainingsvorgaben. Verwende eine Kopie ohne Tagebucheinträge.',
    file:'XLSX-Datei auswählen', action:'Datei vorbereiten', download:'Ergebnis herunterladen',
    working:'Datei wird vorbereitet …', privacy:'Die Datei bleibt auf deinem Gerät.',
    targets:'Trage als Nächstes Sätze, Start und Ziel in die grünen Felder ein.',
    missing:'Ergänze auch die eigenen Übungen in der Bibliothek.',
    equipment:'Ausrüstung wählen', chooseEquipment:'Wähle die Ausrüstung für das Zusatzgewicht und starte den Schritt erneut.',
    ready:'Geplante Einheiten', choose:'Wähle die passenden Einträge aus und starte den Schritt erneut.',
  },
  en: {
    title:'Build a training plan',template:'Download starter workbook',base:templates+'Training-Template',
    label:'Step',start:'1 · Build exercise library',plan:'2 · Create training log',refresh:'Update a standard workbook',
    first:'Fill in Plan, Goals and Parts in the starter workbook. Save the completed workbook as XLSX, even if you start with ODS.',
    second:'Select the file from step 1 with completed targets. Use a copy without diary entries.',
    file:COMPLETION_UI.file,action:COMPLETION_UI.action,download:COMPLETION_UI.download,
    working:'Preparing workbook…',privacy:COMPLETION_UI.privacy,targets:'Next, fill in sets, start and goal in the green cells.',
    equipment:'Select equipment', chooseEquipment:'Choose equipment for the added weight and run this step again.',
    missing:'Also complete your own exercises in Library.',ready:'Planned sessions',choose:'Choose the matching entries and run this step again.',
  }
} as const;

export const EXPORT_UI = {
  en: {
    ...WORKBOOK_UI,
    title: 'Workbook export', training: 'Training plan', library: 'Exercise selection',
    guide: 'Planning guide', starter: 'Starter workbook', refresh: 'Update an existing workbook',
    libraryAction: 'Build exercise library', diaryAction: 'Create training log',
    importTitle: 'Import selection', selectionHint: 'Download the exercises as a separate Library sheet or add them when updating a workbook.',
    list: 'Open export list', add: 'Update workbook with this selection',
    included: 'Your imported selection will be included.', changeSelection: 'Review selection',
  },
  de: {
    title: 'Arbeitsmappe exportieren', training: 'Trainingsplan', library: 'Übungsauswahl',
    guide: 'Anleitung zum Trainingsplan', starter: 'Startvorlage', refresh: 'Bestehende Arbeitsmappe aktualisieren',
    libraryAction: 'Übungsbibliothek erstellen', diaryAction: 'Trainingstagebuch erstellen',
    importTitle: 'Auswahl importieren', selectionHint: 'Lade die Übungen als eigenes Bibliotheksblatt herunter oder füge sie beim Aktualisieren einer Arbeitsmappe hinzu.',
    list: 'Zur Exportliste', add: 'Arbeitsmappe mit dieser Auswahl aktualisieren',
    included: 'Deine importierte Auswahl wird übernommen.', changeSelection: 'Auswahl prüfen',
    file: 'JSON-Datei auswählen', paste: 'Oder Auswahl als JSON einfügen', request: 'Übungen oder Workouts',
    review: 'Auswahl prüfen', reviewing: 'Auswahl wird geprüft …', download: 'XLSX herunterladen',
    selection: 'Ausgewählte Übungen', issues: 'Bitte überprüfen', warnings: 'Fehlende Angaben',
    exercise: 'Übung', setup: 'Ausrüstung', summary: '{count} Übungen · Katalog {release}',
    summaryOne: '1 Übung · Katalog {release}', emptyRequest: 'Wähle eine Datei aus oder füge eine Auswahl ein.',
    invalidJson: 'Prüfe das JSON-Format deiner Auswahl.', tooLarge: 'Die Auswahl ist zu groß. Wähle weniger Übungen.',
    storageFailed: 'Die Auswahl konnte nicht geöffnet werden. Importiere sie erneut.',
    fetchFailed: 'Die Katalogversion konnte nicht geladen werden.', generationFailed: 'Die Bibliothek konnte nicht erstellt werden. Prüfe deine Auswahl.',
    example: 'Beispiel für das JSON-Format', offline: 'Das heruntergeladene Blatt funktioniert auch offline.',
    privacy: 'Deine Auswahl bleibt im Browser.', importHint: 'Bei Workouts werden nur die Übungen übernommen.',
  },
} as const;

export const COMPLETION_DE = {
  scope: 'Wähle deine bestehende XLSX-Datei. Katalogübungen und Berechnungen werden aktualisiert. Eigene Übungen und Tagebucheinträge bleiben erhalten.',
  ready: '{exercises} Katalogübungen · {sessions} Einheiten · {calculations} Berechnungen',
  placeholder: 'Eintrag auswählen …', tooLarge: 'Wähle eine XLSX-Datei unter 16 MB.',
  failed: 'Die Arbeitsmappe konnte nicht erstellt werden. Prüfe die Datei.',
  startupFailed: 'Lade die Seite neu und versuche es noch einmal.', interrupted: 'Verarbeitung unterbrochen. Versuche es erneut.',
  reload: 'Seite neu laden', timeout: 'Die Verarbeitung dauert zu lange. Versuche es mit einer kleineren Datei.',
  unsupported: 'Verwende einen Browser mit Unterstützung für Web Worker.',
  warning: 'Bei fehlenden Lastangaben bleibt die geplante Intensität leer.',
} as const;
