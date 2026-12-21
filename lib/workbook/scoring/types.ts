import dictionary from './messages.json' with {type:'json'};
const messages:Record<string,string>=dictionary;
export type Cell = string | number | boolean | null;
export interface SheetInput { name: string; values: Cell[][]; formulas?: (string | null)[][] }
export interface TableInput { name: string; sheet: string; ref: string; headers: string[] }
export interface PackageInfo { workouts?: Record<string, {compositeId:string}>; tables: TableInput[]; aliases: Record<string, string[]>; conventions?:Record<string,{countBasis?:string;loadConvention?:string}> }
export interface Bindings { version: 1; labels?: Record<string, string>; rows?: { dailyRow: number; group: string; exerciseId: string }[]; skipRows?: number[] }
export interface Definition { id: string; name: string; aliases: string[]; unit: string; difficulty?: Cell; factor?: Cell; multiplier?: Cell; status?: string; countBasis?: string; table: TableInput; row: number; columns: Record<string, number>; workout: boolean }
export interface Prescription { group: string; label: string; targets: number[]; unitHint?: string }
export interface ScoringRow extends Prescription { row: number; dailyRow: number; definition: Definition; results: number[]; done: number[]; weight?: number }
export interface SessionRow { row: number; dailyRow: number; first: number; last: number; count: number }
export interface ScoringPlan { version: 1; kgPerUnit?: number; language: 'en' | 'de'; daily: SheetInput; library: SheetInput; definitions: Definition[]; scoringName: string; date: number; title: number; plannedIntensity?: number; performance?: number; rows: ScoringRow[]; sessions: SessionRow[]; warnings: ScoringIssue[] }
export interface ScoringIssue { location: string; code: string; message: string }
export class ScoringError extends Error {
  issues: ScoringIssue[];
  constructor(location: string, code: string, message: string) { super(message); this.issues = [{ location, code, message }]; }
}
export function fail(location: string, code: string, message=messages[code]??code): never { throw new ScoringError(location, code, message); }
export const column = (index: number): string => { let result = ''; for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result; return result; };
export const colIndex = (name: string): number => [...name].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const normalize = (value: string): string => value.trim().replace(/\s+/g, ' ').toLowerCase();
export const LIMITS = { sessions: 10000, calculations: 50000, sets: 100, text: 10000, columns: 256, bytes: 64 * 1024 * 1024 } as const;
