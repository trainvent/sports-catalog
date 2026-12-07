import { column, type Definition, type ScoringPlan, type ScoringRow, type SessionRow } from './types.ts';

const sheet = (name: string) => `'${name.replaceAll("'", "''")}'`;
export const address = (name: string, col: number, row: number): string => `${sheet(name)}!${column(col)}${row}`;
export function sourceRange(definition: Definition, field: string): string {
  const [, , first, , last] = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(definition.table.ref)!;
  const col = column(definition.columns[field]!);
  return `${sheet(definition.table.sheet)}!$${col}$${Number(first) + 1}:$${col}$${last}`;
}
const prefix = (definition: Definition) => definition.workout ? 'ScoreWorkouts' : 'ScoreExercises';
export function scoringNames(plan: ScoringPlan): Record<string, string> {
  const names: Record<string, string> = {};
  for (const { definition } of plan.rows) {
    const name = prefix(definition);
    // Keep references: Calc cannot index a calculated single-cell string as an array.
    names[`${name}Units`]=`=${sourceRange(definition,'Unit')}`;
    names[`${name}Difficulty`] = `=IF(ISNUMBER(${sourceRange(definition, definition.workout ? 'Base intensity' : 'Default difficulty (0–10)')}),${sourceRange(definition, definition.workout ? 'Base intensity' : 'Default difficulty (0–10)')},"unknown")`;
    names[`${name}Factor`] = `=IF(ISNUMBER(${sourceRange(definition, definition.workout ? 'Weight factor (% per kg)' : 'Default weight factor (% per kg)')}),${sourceRange(definition, definition.workout ? 'Weight factor (% per kg)' : 'Default weight factor (% per kg)')},"unknown")`;
  }
  return names;
}
export function exerciseFormulas(plan: ScoringPlan, row: ScoringRow): Record<string, string> {
  const r = row.row, d = row.definition, name = prefix(d);
  const ids = sourceRange(d, d.workout ? 'Workout ID' : 'Exercise ID');
  const allIds=[...new Set(plan.definitions.map(definition=>sourceRange(definition,definition.workout?'Workout ID':'Exercise ID')))];
  const matches=allIds.map(range=>`COUNTIF(${range},C${r})`).join('+');
  const daily = (col: number) => address(plan.daily.name, col, row.dailyRow);
  const chunks:number[][]=[];
  for(const col of row.results){const last=chunks.at(-1);if(last&&last.at(-1)===col-1)last.push(col);else chunks.push([col]);}
  const resultRefs=chunks.map(chunk=>chunk.length===1?daily(chunk[0]!):`${daily(chunk[0]!)}:${column(chunk.at(-1)!)}${row.dailyRow}`).join(',');
  const flags=row.done.map((col)=>`${daily(col)}=TRUE`);
  const done=flags.length===1?flags[0]:`OR(${flags.join(',')})`;
  const setup = row.setup === undefined ? '""' : daily(row.setup);
  const load = row.weight === undefined ? `=IF(${setup}="",0,"")` : `=IF(ISNUMBER(${daily(row.weight)}),IF(AND(${daily(row.weight)}<0,${setup}=""),"",${daily(row.weight)}),IF(${setup}="",0,""))`;
  const formulas: Record<string, string> = {
    A: `=${daily(plan.date)}`, B: `=IF(${daily(plan.title)}="","",${daily(plan.title)})`,
    D: `=IF(P${r}="","",IF(COUNTBLANK(INDEX(${name}Units,P${r})),"",INDEX(${name}Units,P${r})))`,
    H: `=IF(AND(${done},COUNT(${resultRefs})>0),SUM(${resultRefs}),"")`,
    I: `=IF(H${r}="","",ROUND(H${r}/G${r}*100,1))`,
    J: `=IF(P${r}="","",IFERROR(VALUE(INDEX(${name}Difficulty,P${r})),""))`, K: load,
    L: `=IF(P${r}="","",IFERROR(VALUE(INDEX(${name}Factor,P${r})),""))`,
    M: `=IF(Q${r}<>"OK","",MIN(10,IF(K${r}<0,J${r}/(1+ABS(K${r})*L${r}),J${r}*(1+K${r}*L${r}))))`,
    N: `=IF(Q${r}="OK",E${r}${d.workout ? `*INDEX(${sourceRange(d, 'Set multiplier')},P${r})` : ''},"")`,
    O: `=IF(COUNT(M${r}:N${r})=2,M${r}*N${r},"")`,
    P: `=IFERROR(MATCH(C${r},${ids},0),"")`,
    Q: `=IF(${matches}<>1,"Unknown or duplicate ID",IF(OR(D${r}="",D${r}="unknown",COUNT(J${r}:L${r})<>3),"Missing scoring data",IF(OR(J${r}<0,J${r}>10,L${r}<0),"Invalid scoring data",${d.workout ? `IF(INDEX(${sourceRange(d, 'Data status')},P${r})="OK","OK","Check stations")` : '"OK"'})))`,
  };
  return formulas;
}
export function sessionFormulas(plan: ScoringPlan, session: SessionRow): Record<string, string> {
  const { row: r, first, last } = session;
  return {
    S: `=${address(plan.daily.name, plan.date, session.dailyRow)}`,
    T: `=IF(${address(plan.daily.name, plan.title, session.dailyRow)}="","",${address(plan.daily.name, plan.title, session.dailyRow)})`,
    U: `=IF(OR(COUNT(O${first}:O${last})<>X${r},SUM(N${first}:N${last})=0),"",ROUND(SUM(O${first}:O${last})/SUM(N${first}:N${last}),1))`,
    V: `=IF(W${r}=0,"",MEDIAN(I${first}:I${last}))`, W: `=COUNT(I${first}:I${last})`,
  };
}
