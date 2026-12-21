import { expect, it } from 'vitest';
import { buildScoringPlan } from '../lib/workbook/scoring/plan.ts';
import { parsePrescription } from '../lib/workbook/scoring/prescription.ts';
import { exerciseFormulas, sessionFormulas } from '../lib/workbook/scoring/formulas.ts';
import { exerciseValues } from '../lib/workbook/scoring/values.ts';
import { label } from '../lib/workbook/scoring/labels.ts';
import type { Cell, SheetInput, PackageInfo } from '../lib/workbook/scoring/types.ts';

const headers = ['Exercise','Unit','Exercise ID','Force','Default difficulty (0–10)','Default weight factor (% per kg)','Primary muscles','Secondary muscles'];
function fixture() {
  const daily: SheetInput = { name: 'Daily', values: [
    ['Session',null,null,null,null,null,null,'A',null,null,'B',null,null,'Intervals','Ratings'],
    ['Date','Block','Plan','Title','Planned minutes','Actual minutes','Session done','1','2','Weight','1','Weight','Done','Rounds','Planned intensity'],
    [46000,'P','A) Chosen pull: 2 x 5\nB) Hold: 1 x 30 sec\nIntervals: 3 rounds','Strength',20,null,false,null,null,0,null,null,null,null,null],
  ] };
  const library: SheetInput = { name: 'Library', values: [['Exercises'],headers,
    ['Pull','reps','catalog:pull|bar','pull',6,0.04,'back','arms'],
    ['Hold','seconds','local:hold','static',2,0,'shoulders','none'],
    [],['Workout ID','Workout name','Unit','Base intensity','Weight factor (% per kg)','Set multiplier','Data status'],
    ['workout_1','Intervals','rounds',4,0,3,'OK'],
  ] };
  const info: PackageInfo = { tables: [{name:'ExerciseArsenal',sheet:'Library',ref:'A2:H4',headers},{name:'FixedWorkouts',sheet:'Library',ref:'A6:G7',headers:library.values[5] as string[]}],aliases:{'catalog:pull|bar':['Chosen pull']} };
  return { sheets:[daily,library],daily,library,info };
}
it('derives all calculations and one summary per Daily row without reading prior Scoring', () => {
  const f=fixture(), plan=buildScoringPlan(f.sheets,f.info);
  expect(plan.rows.map(row=>[row.definition.id,row.targets])).toEqual([['catalog:pull|bar',[5,5]],['local:hold',[30]],['workout_1',[3]]]);
  expect(plan.sessions).toEqual([{row:3,dailyRow:3,first:3,last:5,count:3}]);
  f.sheets.push({name:'Scoring',values:[['corrupt'],[1,2,3],['wrong-id',999999]]});
  expect(buildScoringPlan(f.sheets,f.info)).toEqual(plan);
  expect(exerciseFormulas(plan,plan.rows[0]!).H).toContain("'Daily'!H3:I3");
  expect(exerciseFormulas(plan,plan.rows[2]!).N).toContain("'Library'!$F$7:$F$7");
  expect(sessionFormulas(plan,plan.sessions[0]!).U).toContain('COUNT(O3:O5)<>X3');
});
it('does not guess between same-name setups; exact labels and row/group bindings resolve them', () => {
  const f=fixture();
  f.library.values[3]=['Pull','reps','catalog:pull|other','pull',5,0.03,'back','arms'];
  f.daily.values[2]![2]='A) Pull: 2 x 5';
  expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('exact Library ID');
  const plan=buildScoringPlan(f.sheets,f.info,{version:1,rows:[{dailyRow:3,group:'A',exerciseId:'catalog:pull|other'}]});
  expect(plan.rows[0]!.definition.id).toBe('catalog:pull|other');
  expect(()=>buildScoringPlan(f.sheets,f.info,{version:1,rows:[{dailyRow:5,group:'A',exerciseId:'catalog:pull|other'}]})).toThrow();
});
it('retains explicit zero and signed assistance, and rejects duplicate IDs and invalid metadata', () => {
  const f=fixture();f.daily.values[2]![7]=0;f.daily.values[2]![6]=true;f.daily.values[2]![9]=-5;
  expect(buildScoringPlan(f.sheets,f.info).rows[0]!.definition.factor).toBe(0.04);
  expect(f.daily.values[2]![7]).toBe(0);
  const plan=buildScoringPlan(f.sheets,f.info);
  expect(exerciseValues(plan,plan.rows[0]!).K).toBe(-5);
  expect(exerciseValues(plan,plan.rows[0]!).M).toBe(5);
  expect(exerciseFormulas(plan,plan.rows[0]!).K).toBe("=IF(ISNUMBER('Daily'!J3),'Daily'!J3,0)");
  f.library.values[3]![2]='catalog:pull|bar';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('unique');
  f.library.values[3]![2]='local:hold';f.library.values[2]![5]='unknown';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('explicit finite');
});
it('extracts quantities without inferring units or converting Daily suffixes', () => {
  expect(parsePrescription('A) Hold: 2 × 1,5 min','row')[0]).toMatchObject({targets:[1.5,1.5],unitHint:'min'});
  expect(parsePrescription('A) Pull: 8/6/4','row')[0]!.targets).toEqual([8,6,4]);
  for(const text of ['do some pull-ups','A) Pull: 0 x 5','A) Pull: 2 x 8/6','A) Pull: 2 x 5\nA) Pull: 1 x 5'])expect(()=>parsePrescription(text,'row')).toThrow();
});
it('takes seconds, rounds and per-side conventions only from Library, even without Daily unit suffixes', () => {
  const f=fixture();f.daily.values[2]![2]='A) Hold: 2 x 30\nIntervals: 3';
  const plan=buildScoringPlan(f.sheets,f.info);
  expect(plan.rows.map(row=>row.definition.unit)).toEqual(['seconds','rounds']);
  f.daily.values[2]![2]='A) Hold: 2 x 1 min';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('unit');
  f.daily.values[2]![2]='A) Chosen pull: 2 x 5/leg';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('unit');
  f.info.conventions={'catalog:pull|bar':{countBasis:'per-side'}};
  expect(buildScoringPlan(f.sheets,f.info).rows[0]!.definition.countBasis).toBe('per-side');
});
it('rejects missing tracking slots, mismatched units and nonnumeric recorded results before export', () => {
  const f=fixture();f.daily.values[2]![2]='A) Chosen pull: 3 x 5';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('too few');
  f.daily.values[2]![2]='A) Chosen pull: 2 x 5 m';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('unit');
  f.daily.values[2]![2]='A) Chosen pull: 2 x 5';f.daily.values[2]![7]='bad';expect(()=>buildScoringPlan(f.sheets,f.info)).toThrow('numeric result');
});
it('reads localized headers with the same IDs and prescriptions', () => {
  const f=fixture();f.daily.name='Trainingstagebuch';f.library.name='Übungsbibliothek';
  for(const table of f.info.tables){table.sheet=f.library.name;table.headers=table.headers.map(text=>label(text,'de'));}
  for(const sheet of f.sheets)sheet.values=sheet.values.map((row,index)=>row.map(value=>typeof value==='string'&&(sheet===f.library?index===1||index===5:index<2)?label(value,'de'):value) as Cell[]);
  expect(buildScoringPlan(f.sheets,f.info)).toMatchObject({language:'de',scoringName:'Bewertung'});
});
it('grows summaries from Daily and leaves unrelated incomplete Library records alone', () => {
  const f=fixture();f.daily.values.push([...f.daily.values[2]!]);f.daily.values[3]![0]=46001;
  f.library.values[3]![4]='unknown';f.library.values[3]![5]='unknown';
  for(const row of f.daily.values.slice(2))row[2]='A) Chosen pull: 2 x 5';
  const plan=buildScoringPlan(f.sheets,f.info);
  expect(plan.rows).toHaveLength(2);expect(plan.sessions).toHaveLength(2);
  expect(plan.sessions[1]).toMatchObject({dailyRow:4,first:4,last:4,count:1});
});
it('uses zero for blank load and gives declared aliases priority over ambiguous display names', () => {
  const f=fixture();f.library.values[3]![0]='Chosen pull';f.daily.values[2]![2]='A) Chosen pull: 2 x 5';
  f.daily.values[2]![9]=null;
  const plan=buildScoringPlan(f.sheets,f.info);
  expect(plan.rows[0]!.definition.id).toBe('catalog:pull|bar');expect(plan.warnings).toEqual([]);
  expect(exerciseFormulas(plan,plan.rows[0]!).Q).toContain("'Library'!$A$7:$A$7");
});


it('reserves tracking slots and a spacer independently of prescription order and missing groups', async () => {
 const {positionScoringPlan,scoringBlock}=await import('../lib/workbook/scoring/block-layout.ts');
 const {sessionValues}=await import('../lib/workbook/scoring/values.ts');
 const f=fixture();
 f.daily.values.push([...f.daily.values[2]!]);
 f.daily.values[3]![2]='B) Hold: 1 x 30 sec';
 const original=buildScoringPlan(f.sheets,f.info),plan=positionScoringPlan(original);
 expect(plan.rows.map(row=>row.row)).toEqual([3,4,5,11]);
 expect(plan.sessions.map(session=>[session.row,session.first,session.last])).toEqual([[3,3,8],[4,10,15]]);
 expect(scoringBlock(4)).toEqual({first:10,last:15,end:16});
 const cache=new Map(plan.rows.map(row=>[row.row,exerciseValues(plan,row)]));
 expect(sessionValues(plan,plan.sessions[1]!,cache)).toMatchObject({U:2,W:0,X:1});
 expect(original.rows.map(row=>row.row)).toEqual([3,4,5,6]);
});

it('defaults the named Cal-Intervals shorthand to five rounds and retains explicit historical targets', () => {
 expect(parsePrescription('Cal-Intervals', 'row')).toEqual([{group:'Cal-Intervals',label:'Cal-Intervals',targets:[5],unitHint:'rounds'}]);
 expect(parsePrescription('Cal-Intervals: 3 rounds', 'row')[0]!.targets).toEqual([3]);
 expect(() => parsePrescription('Unknown circuit', 'row')).toThrow();
});

it('uses kilograms in both cached scores and formulas for explicit German and English load columns', () => {
  for (const header of ['Weight', 'Gewicht']) for (const unit of ['lb', 'kg']) {
    const { daily, sheets, info } = fixture();
    daily.values[1]![9] = daily.values[1]![11] = `${header} (${unit})`;
    daily.values[2]![9] = -10;
    const plan = buildScoringPlan(sheets, info), exercise = plan.rows[0]!;
    expect(exerciseValues(plan, exercise).K).toBeCloseTo(unit === 'lb' ? -4.5359237 : -10, 7);
    expect(exerciseFormulas(plan, exercise).K).toBe(`=IF(ISNUMBER('Daily'!J3),'Daily'!J3${unit === 'lb' ? '*0.45359237' : ''},0)`);
    daily.values[1]![11] = 'Weight';
    expect(() => buildScoringPlan(sheets, info)).toThrow();
  }
});
