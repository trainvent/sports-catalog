import contract from '../../../contracts/library-v2.json' with { type: 'json' };
import type { WorkbookCatalog } from '../../audit/workbook-coverage.ts';
import type { Locale } from '../../config.ts';
import { workbookText } from '../localization.ts';
import { canonical } from '../scoring/labels.ts';
import type { Sheet, XlsxPackage } from './package.ts';

export const equipmentKey = (id: string) => id.startsWith(contract.idPrefix) ? id.slice(contract.idPrefix.length) : id;
export const catalogEquipmentId = (id: string) => contract.idPrefix + equipmentKey(id);

const normalized = (name: string) => name.trim().toLowerCase();
const occupied = (value: unknown) => value !== null && value !== undefined && value !== '';

export function equipmentWriter(book: XlsxPackage, sheet: Sheet, catalog: WorkbookCatalog, lang: Locale) {
  const devices = new Map(catalog.equipment?.map(item => [item.id, item]));
  const names = new Map<string, string | null>();
  for (const item of devices.values()) {
    for (const name of [item.name.en, item.name.de, ...(item.sourceTerms ?? [])]) {
      if (!name) continue;
      const key = normalized(name);
      names.set(key, names.has(key) && names.get(key) !== item.id ? null : item.id);
    }
  }
  // The original Sports template predates the catalogue's "Weighted vest" label.
  if (devices.has('weighted-vest') && !names.has('weight vest')) names.set('weight vest', 'weighted-vest');

  const header = sheet.values.findIndex(row => row?.some(cell => canonical(cell) === 'Equipment ID') &&
    row.some(cell => canonical(cell) === 'Equipment'));
  const columns = sheet.values[header]?.map(canonical) ?? [];
  const nameCol = columns.indexOf('Equipment'), idCol = columns.indexOf('Equipment ID');
  if (header >= 0 && idCol < nameCol) throw new Error('Invalid Equipment table.');
  const labels = new Map<string,string>();
  for (const row of sheet.values.slice(header + 1)) {
    const name = String(row[nameCol] ?? '').trim();
    const id = equipmentKey(String(row[idCol] ?? '').trim()) || names.get(normalized(name));
    if (!name && !id) break;
    if (id && name) labels.set(id, name);
  }
  const required = new Set<string>();
  function describe(ids: string[] | 'unknown'): string {
    if (ids === 'unknown') return header < 0 ? 'unknown' : lang === 'de' ? 'Unbekannt' : 'Unknown';
    if (!ids.length) return header < 0 ? 'none' : lang === 'de' ? 'Keine' : 'None';
    const counts = new Map<string, number>();
    for (const id of ids) {
      if (!devices.has(id)) throw new Error(`Catalogue equipment missing: ${id}`);
      required.add(id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts].map(([id, count]) => {
      const label = header < 0 ? id : labels.get(id) ?? workbookText(devices.get(id)!.name, lang);
      if (label.includes(',')) throw new Error(`Equipment names cannot contain commas: ${label}`);
      return count === 1 ? label : `${label} (${count}×)`;
    }).join(', ');
  }

  function finish() {
    if (header < 0) return;
    const present = new Set<string>();
    let row = header + 2;
    for (; row <= sheet.values.length; row++) {
      const cells = sheet.values[row - 1] ?? [];
      const name = String(cells[nameCol] ?? '').trim();
      const existing = String(cells[idCol] ?? '').trim();
      if (!name && !existing) break;
      const id = equipmentKey(existing) || names.get(normalized(name));
      if (!id) continue;
      const item = devices.get(id);
      if (!name && item && !sheet.formulas?.[row - 1]?.[nameCol]) {
        book.set(sheet, row, nameCol, workbookText(item.name, lang));
      }
      if (present.has(id)) throw new Error(`Duplicate equipment ID: ${id}`);
      present.add(id);
      if (item && existing !== catalogEquipmentId(id) && !sheet.formulas?.[row - 1]?.[idCol]) book.set(sheet, row, idCol, catalogEquipmentId(id));
    }
    const width = Math.max(columns.indexOf('Notes', nameCol), idCol) + 1;
    for (const id of required) {
      if (present.has(id)) continue;
      if ([sheet.values, sheet.formulas].some(rows => rows?.[row - 1]?.slice(nameCol, width).some(occupied))) {
        throw new Error('Make room for additional rows in Equipment.');
      }
      book.set(sheet, row, nameCol, workbookText(devices.get(id)!.name, lang));
      book.set(sheet, row, idCol, catalogEquipmentId(id));
      row++;
    }
  }
  return { describe, finish };
}
