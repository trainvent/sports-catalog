const DE: Record<string, string> = {
  'Required equipment': 'Benötigte Ausrüstung', 'Equipment ID': 'Ausrüstungs-ID',
  'Equipment': 'Ausrüstung', 'Notes': 'Notizen',
  'Date': 'Datum', 'Plan': 'Plan', 'Title': 'Titel', 'Session done': 'Einheit erledigt', 'All done': 'Alles erledigt',
  'Planned intensity': 'Geplante Intensität', 'Performance': 'Leistung', 'Actual performance': 'Tatsächliche Leistung',
  'Weight': 'Gewicht', 'Rounds': 'Runden', 'Done': 'Erledigt',
  'Exercise': 'Übung', 'Unit': 'Einheit', 'Exercise ID': 'Übungs-ID', 'Default difficulty (0–10)': 'Standardschwierigkeit (0–10)',
  'Default weight factor (% per kg)': 'Standardgewichtsfaktor (% je kg)', 'Count basis': 'Zählweise',
  'Workout ID': 'Workout-ID', 'Workout name': 'Workoutname', 'Base intensity': 'Grundintensität',
  'Weight factor (% per kg)': 'Gewichtsfaktor (% je kg)', 'Set multiplier': 'Satzmultiplikator', 'Data status': 'Datenstatus',
  'Session': 'Trainingseinheit', 'Sets': 'Sätze', 'Amount per set': 'Menge je Satz', 'Target': 'Soll', 'Result': 'Ergebnis',
  'Exercise performance (%)': 'Übungsleistung (%)', 'Planned kg': 'Geplante kg', 'Loaded intensity': 'Intensität mit Last',
  'Set weight': 'Satzgewichtung', 'Contribution': 'Beitrag', 'Match count': 'Trefferzahl', 'Scored metrics': 'Erfasste Messwerte', 'Planned metrics': 'Geplante Messwerte',
  'Exercise calculations': 'Übungsberechnung', 'Session summary': 'Einheitenübersicht',
  'Library row': 'Bibliothekszeile',
  'Seconds per unit': 'Sekunden je Einheit',
  'Work seconds': 'Arbeitszeit (Sekunden)', 'Rest seconds': 'Pause (Sekunden)',
  'Work share': 'Arbeitsanteil', 'Station count': 'Stationszahl',
  'Default rounds': 'Standardrunden', 'Seconds per round': 'Sekunden je Runde',
};
export const label = (text: string, language: 'en' | 'de'): string => language === 'de' ? DE[text] ?? text : text;
const reverse = new Map(Object.entries(DE).map(([en, de]) => [de, en]));
export const canonical = (value: unknown): string => reverse.get(String(value ?? '').trim()) ?? String(value ?? '').trim();
export function unit(value: unknown): string {
  const text = String(value ?? '').trim().toLowerCase();
  if (['reps', 'rep', 'wdh.', 'wdh'].includes(text)) return 'reps';
  if (['m', 'metres', 'meters'].includes(text)) return 'metres';
  if (['s', 'sec', 'secs', 'seconds', 'sek.', 'sekunden'].includes(text)) return 'seconds';
  if (['min', 'mins', 'minutes', 'minuten'].includes(text)) return 'minutes';
  if (['rounds', 'runden', 'rd.'].includes(text)) return 'rounds';
  if (['/leg', '/bein', 'reps/leg', 'wdh./bein'].includes(text)) return 'per-side';
  return text;
}
