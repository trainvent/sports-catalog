import { XlsxPackage, elements, add } from './package.ts';
import { colIndex, type Bindings } from '../scoring/types.ts';

const DYNAMIC_HEADERS = ['Exercise row', 'Übungszeile', 'Resolved ID', 'Ermittelte ID'];
const SUMMARY_COLUMNS = 11;
const STATIC_SUMMARY_START = 18;

export function isDynamicScoring(book: XlsxPackage): boolean {
  const sheet = book.tables.find(table => table.name === 'TrainingScoring')?.sheet;
  return !!sheet?.values[1]?.some(value => DYNAMIC_HEADERS.includes(String(value)));
}

export function writeDynamicScoring<T>(
  book: XlsxPackage,
  bindings: Bindings,
  calculate: (copy: XlsxPackage, bindings: Bindings) => T,
): T {
  // Calculate caches on a disposable copy: the compact writer removes the live formula graph.
  const copy = new XlsxPackage(book.save());
  const result = calculate(copy, bindings);
  const summary = book.tables.find(table => table.name === 'TrainingSessionScoring');
  if (!summary) throw new Error('Dynamic workbooks need their existing session summary table.');
  const scoring = summary.sheet;
  const summaryStart = colIndex(summary.ref.match(/^[A-Z]+/)![0]);
  for (const sheet of book.sheets) {
    const calculated = copy.sheets.find(candidate => candidate.name === sheet.name)!;
    for (const cell of elements(sheet.doc, 'c')) {
      const formula = elements(cell, 'f')[0];
      if (!formula) continue;
      const [, letters, rowText] = /^([A-Z]+)(\d+)$/.exec(cell.getAttribute('r')!)!;
      const row = Number(rowText), col = colIndex(letters!);
      const sourceCol = sheet === scoring && col >= summaryStart && col < summaryStart + SUMMARY_COLUMNS
        ? STATIC_SUMMARY_START + col - summaryStart : col;
      const helper = sheet === scoring && col >= STATIC_SUMMARY_START && (col < summaryStart || col >= summaryStart + SUMMARY_COLUMNS);
      const value = helper ? null : calculated.values[row - 1]?.[sourceCol] ?? null;
      for (const node of [...elements(cell, 'v'), ...elements(cell, 'is')]) cell.removeChild(node);
      cell.removeAttribute('t');
      if (typeof value === 'string') cell.setAttribute('t', 'str');
      if (typeof value === 'boolean') cell.setAttribute('t', 'b');
      if (value !== null) add(cell, 'v').textContent = String(typeof value === 'boolean' ? Number(value) : value);
      sheet.values[row - 1]![col] = value;
    }
  }
  const workbook = book.read('xl/workbook.xml');
  const calc = elements(workbook, 'calcPr')[0] ?? add(workbook.documentElement!, 'calcPr');
  calc.setAttribute('calcMode', 'auto');
  calc.setAttribute('fullCalcOnLoad', '1');
  calc.setAttribute('forceFullCalc', '1');
  book.write('xl/workbook.xml', workbook);
  return result;
}
