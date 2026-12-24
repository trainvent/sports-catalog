export const MAP_PROTOTYPE_UI = {
  title: 'Movement map', search: 'Find a movement',
  review: {
    en: { reviewed: 'Fully reviewed', unreviewed: 'Review pending' },
    de: { reviewed: 'Vollständig geprüft', unreviewed: 'Prüfung offen' },
  },
  categories: {
    en: { label: 'Category', all: 'All categories' },
    de: { label: 'Kategorie', all: 'Alle Kategorien' },
  },
  open: 'Open exercise', variants: 'Variants', connect: 'Connect', cancel: 'Cancel',
  connections: 'Connections', noConnections: 'No connections yet', empty: 'No matching movements',
  reset: 'Reset view', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
  connectionPrompt: 'Choose a dot to connect to {name}',
  status: '{nodes} movements · {edges} connections', related: 'Related movement',
  outside: {
    en: { label: 'Outer edge', specialisation: 'Specialised', difficulty: 'Difficult' },
    de: { label: 'Außen', specialisation: 'Spezialübungen', difficulty: 'Schwere Übungen' },
  },
  positions: { en: 'Body positions for the movement map' },
  position: { en: 'One body position' },
} as const;
