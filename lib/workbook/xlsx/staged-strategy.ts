import { XlsxPackage, elements, type Sheet } from './package.ts';
import { column, colIndex, type Cell, type Bindings } from '../scoring/types.ts';
import { unit } from '../scoring/labels.ts';
import { dailyHeaderIndex } from '../scoring/daily-layout.ts';

export const isStagedStrategy=(book:XlsxPackage)=>elements(book.read('xl/workbook.xml'),'definedName').some(n=>n.getAttribute('name')==='TrainingWeekStages');
export function prepareScoringBindings(book:XlsxPackage,bindings:Bindings={version:1}):Bindings{
 const linked=prepareStagedStrategy(book);
 return {...bindings,rows:[...linked.filter(r=>!bindings.skipRows?.includes(r.dailyRow)&&!bindings.rows?.some(b=>b.dailyRow===r.dailyRow&&b.group===r.group)),...(bindings.rows??[])]};
}
export function prepareStagedStrategy(book:XlsxPackage){
 if(!isStagedStrategy(book))return [];
 const names=new Map(elements(book.read('xl/workbook.xml'),'definedName').map(n=>[n.getAttribute('name'),n.textContent??'']));
 const named=(name:string)=>{
  const m=/^'((?:[^']|'')+)'!\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(names.get(name)??'');
  if(!m)throw new Error(`Unsupported ${name} range.`);
  const sheet=book.sheets.find(s=>s.name===m[1]!.replaceAll("''","'"));
  if(!sheet)throw new Error(`Missing ${name} worksheet.`);
  return {sheet,col:colIndex(m[2]!),first:Number(m[3]),last:Number(m[5])};
 };
 const variants=named('TrainingVariants'),targets=named('TrainingTargets'),weeks=named('TrainingWeekStages');
 if(variants.sheet!==targets.sheet||weeks.sheet!==targets.sheet)throw new Error('Training stages must share a Strategy worksheet.');
 const strategy=targets.sheet;
 const read=(sheet:Sheet,row:number,col:number,seen=new Set<string>()):Cell=>{
  const key=`${sheet.name}/${row}/${col}`;if(seen.has(key))throw new Error('Cyclic training-stage reference.');seen.add(key);
  const formula=sheet.formulas?.[row-1]?.[col];
  const ref=/^=(?:'((?:[^']|'')+)'!)?\$?([A-Z]+)\$?(\d+)$/.exec(formula??'');
  if(ref){const source=ref[1]?book.sheets.find(s=>s.name===ref[1]!.replaceAll("''","'")):sheet;if(!source)throw new Error('Missing training-stage source.');return read(source,Number(ref[3]),colIndex(ref[2]!),seen);}
  return sheet.values[row-1]?.[col]??null;
 };
 const stages=new Map<string,number>();
 for(let row=variants.first;row<=variants.last;row++){
  const value=read(strategy,row,variants.col);
  const header=String(strategy.values[row]?.[targets.col]??'');
  if(typeof value==='string'&&['Exercise','Übung'].includes(header)){if(stages.has(value))throw new Error('Training stage names must be unique.');stages.set(value,row);}
 }
 if(!stages.size)throw new Error('Missing training-stage tables.');
 const header=strategy.values[weeks.first-2]??[];
 const partColumns=header.flatMap((v,col)=>typeof v==='string'&&['A','B','T1','T2'].includes(v)?[{part:v,col}]:[]);
 if(!partColumns.length)throw new Error('Missing weekly training blocks.');
 const occurrences=new Map<string,number>();
 const outputs=new Map<string,string>();
 const identities=new Map<string,{group:string;exerciseId:string}[]>();
 const linkedId=(row:number)=>{
  const formula=strategy.formulas?.[row-1]?.[targets.col];
  const ref=/^='((?:[^']|'')+)'!\$?([A-Z]+)\$?(\d+)$/.exec(formula??'');
  if(!ref)return;
  const table=book.tables.find(t=>t.sheet.name===ref[1]!.replaceAll("''","'")&&['ExerciseArsenal','FixedWorkouts'].includes(t.name)&&colIndex(t.ref.match(/^[A-Z]+/)![0])+t.headers.findIndex(h=>['Exercise','Übung','Workout name','Workoutname'].includes(h))===colIndex(ref[2]!));
  if(!table)return;
  const id=table.sheet.values[Number(ref[3])-1]?.[colIndex(table.ref.match(/^[A-Z]+/)![0])+table.headers.findIndex(h=>['Exercise ID','Übungs-ID','Workout ID','Workout-ID'].includes(h))];
  return typeof id==='string'?id:undefined;
 };
 for(let week=weeks.first;week<=weeks.last;week++){
  const stage=String(read(strategy,week,weeks.col)??'');const start=stages.get(stage);
  if(start===undefined)throw new Error(`Unknown training stage: ${stage}.`);
  const step=occurrences.get(stage)??0;occurrences.set(stage,step+1);
  book.set(strategy,week,weeks.col,stage,strategy.formulas?.[week-1]?.[weeks.col]??undefined);
  for(const {part,col}of partColumns){
   const lines:string[]=[],ids:{group:string;exerciseId:string}[]=[];let slot=0;
   const next=[...stages.values()].filter(r=>r>start).sort((a,b)=>a-b)[0]??variants.last+1;
   for(let row=start+2;row<next;row++){
    if(strategy.values[row-1]?.[variants.col]!==part)continue;
    const name=read(strategy,row,targets.col),sets=read(strategy,row,targets.col+1),initial=read(strategy,row,targets.col+2),cap=read(strategy,row,targets.col+3),increment=read(strategy,row,targets.col+4);
    const marker=slot++;
    if((name===null||name==='')&&(sets===null||sets==='')&&(initial===null||initial===''))continue;
    if(typeof name!=='string'||!name.trim()||typeof sets!=='number'||!Number.isInteger(sets)||sets<1||[initial,cap,increment].some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0)||Number(initial)<=0||Number(cap)<Number(initial))throw new Error(`Invalid training target at ${strategy.name}!${row}.`);
    let measurement=read(strategy,row,targets.col+5);
    const fixed=book.tables.find(t=>t.name==='FixedWorkouts');
    const fixedNames=fixed?.headers.findIndex(h=>['Workout name','Workoutname'].includes(h))??-1;
    const fixedColumn=fixed?colIndex(fixed.ref.match(/^[A-Z]+/)![0])+fixedNames:-1;
    const workout=fixedNames>=0&&fixed!.sheet.values.some(r=>r?.[fixedColumn]===name);
    if(measurement===null||measurement==='')measurement=workout?'rounds':'reps';
    const normalized=unit(measurement);
    if(!['reps','seconds','metres','rounds'].includes(normalized)||workout!== (normalized==='rounds'))throw new Error(`Invalid target unit at ${strategy.name}!${row}.`);
    const amount=Math.min(Number(cap),Number(initial)+step*Number(increment));
    const suffix=normalized==='reps'?'':` ${normalized==='seconds'?'s':normalized==='metres'?'m':'Rd.'}`;
    lines.push(workout?`${name}: ${sets} Rd.`:`${String.fromCharCode(65+marker)}) ${name}: ${sets} x ${amount}${suffix}`);
    const id=linkedId(row);if(id)ids.push({group:workout?name:String.fromCharCode(65+marker),exerciseId:id});
   }
   const text=lines.join('\n');book.set(strategy,week,col,text);outputs.set(`${column(col)}${week}`,text);identities.set(`${column(col)}${week}`,ids);
  }
 }
 const daily=book.sheets.find(s=>['Daily','Trainingstagebuch'].includes(s.name))!;
 const planColumn=daily.values[dailyHeaderIndex(daily)]!.findIndex(v=>v==='Plan');
 const bindings:NonNullable<Bindings['rows']>=[];
 for(let row=dailyHeaderIndex(daily)+2;row<=daily.values.length;row++){
  const formula=daily.formulas?.[row-1]?.[planColumn];
  const match=/^='((?:[^']|'')+)'!\$?([A-Z]+)\$?(\d+)$/.exec(formula??'');
  if(match?.[1]===strategy.name){const key=`${match[2]}${match[3]}`,text=outputs.get(key);if(text!==undefined){book.set(daily,row,planColumn,text,formula!);for(const id of identities.get(key)??[])bindings.push({dailyRow:row,...id});}}
 }
 return bindings;
}
