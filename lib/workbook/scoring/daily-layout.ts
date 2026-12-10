import { canonical } from './labels.ts';
import { fail, type SheetInput } from './types.ts';

export function dailyHeaderIndex(sheet: SheetInput): number {
 const index=sheet.values.findIndex(row=>{const cells=row?.map(canonical)??[];return cells.includes('Date')&&cells.includes('Plan');});
 if(index<0)fail(sheet.name,'missing_column','Daily needs Date and Plan column headers.');
 return index;
}

export const firstDailyDataRow=(sheet:SheetInput):number=>dailyHeaderIndex(sheet)+2;
