import { XlsxPackage, elements, add } from './package.ts';
import { isStagedStrategy, prepareScoringBindings } from './staged-strategy.ts';
import { buildScoringPlan } from '../scoring/plan.ts';
import { positionScoringPlan } from '../scoring/block-layout.ts';
import { loadFormula, exerciseFormulas, sessionFormulas, scoringNames, sourceRange } from '../scoring/formulas.ts';
import { exerciseValues, sessionValues } from '../scoring/values.ts';
import { column, colIndex, type Bindings, type Cell } from '../scoring/types.ts';
import { canonical } from '../scoring/labels.ts';

export { isStagedStrategy };
export function writeStagedScoring(book:XlsxPackage,bindings:Bindings){
 const plan=positionScoringPlan(buildScoringPlan(book.sheets,book.info,prepareScoringBindings(book,bindings)));
 const scoring=book.sheets.find(s=>s.name===plan.scoringName);
 const summary=book.tables.find(t=>t.name==='TrainingSessionScoring'&&t.sheet===scoring);
 const exercise=book.tables.find(t=>t.name==='TrainingScoring'&&t.sheet===scoring);
 if(!scoring||!summary||!exercise)throw new Error('Staged workbooks need their existing calculation tables.');
 if(book.relationships(scoring.path).some(r=>!r.type.endsWith('/table')))throw new Error('Calculations contain unsupported attached objects.');
 const summaryStart=colIndex(summary.ref.match(/^[A-Z]+/)![0]);
 const oldValues=scoring.values.map(r=>[...r]);
 const oldCells=new Map(elements(scoring.doc,'c').map(c=>[c.getAttribute('r'),c]));
 const style=(row:number,col:number)=>Number(oldCells.get(`${column(col)}${row}`)?.getAttribute('s')??oldCells.get(`${column(col)}3`)?.getAttribute('s')??0);
 const summaryStyle=(row:number,col:number)=>style(row,summaryStart+col);
 const relocate=(text:string)=>text.split(/("(?:[^"]|"")*")/g).map((part,i)=>i%2?part:part.replace(/('(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_]*)!(\$?[A-Z]+\$?\d+)(?::(\$?[A-Z]+\$?\d+))?/gu,(ref,name,start,end)=>{
  if(String(name).replace(/^'|'$/g,'').replaceAll("''","'")!==scoring.name)return ref;
  const move=(address:string)=>{const [,ac,letters,ar,row]=/^(\$?)([A-Z]+)(\$?)(\d+)$/.exec(address)!;const c=colIndex(letters!);if(c>=summaryStart&&c<summaryStart+11)return `${ac}${column(18+c-summaryStart)}${ar}${row}`;if(c>=18)throw new Error('Unsupported reference to a removed calculation step.');return address;};
  return `${name}!${move(start)}${end?`:${move(end)}`:''}`;
 })).join('');
 for(const sheet of book.sheets.filter(s=>s!==scoring))for(const cell of elements(sheet.doc,'c')){
  const f=elements(cell,'f')[0];if(!f)continue;
  const nameColumn=oldValues[1]?.findIndex(value=>['Übung aus Strategie','Exercise from Strategy'].includes(String(value)))??-1;
  const nameLetter=column(nameColumn);
  const escaped=scoring.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const names=new RegExp(`(?:'${escaped}'|${escaped})!\\$?${nameLetter}\\$?(\\d+)`,'g');
  const rewritten=(f.textContent??"").replace(names,(_,row)=>`IFERROR(INDEX(ExerciseNames,MATCH('${scoring.name}'!C${row},ExerciseIDs,0)),INDEX(WorkoutNames,MATCH('${scoring.name}'!C${row},WorkoutIDs,0)))`);
  f.textContent=relocate(rewritten);
 }
 const workbook=book.read('xl/workbook.xml');
 for(const node of elements(workbook,'definedName'))node.textContent=relocate(node.textContent??'');
 const names=elements(workbook,'definedNames')[0]!;
 for(const [name,formula]of Object.entries(scoringNames(plan))){let node=elements(names,'definedName').find(n=>n.getAttribute('name')===name);if(!node)node=add(names,'definedName',{name});node.textContent=formula.slice(1);}
 book.write('xl/workbook.xml',workbook);
 const data=elements(scoring.doc,'sheetData')[0]!;
 for(const row of elements(data,'row'))for(const cell of elements(row,'c'))cell.parentNode!.removeChild(cell);
 scoring.values=[];scoring.formulas=[];
 for(let r=1;r<=2;r++)for(let c=0;c<18;c++)book.set(scoring,r,c,oldValues[r-1]?.[c]??null,undefined,style(r,c));
 for(let r=1;r<=2;r++)for(let c=0;c<11;c++)book.set(scoring,r,18+c,oldValues[r-1]?.[summaryStart+c]??null,undefined,summaryStyle(r,c));
 const cache=new Map<number,Record<string,Cell>>();
 for(const session of plan.sessions){
  for(let r=session.first;r<=session.last+1;r++)for(let c=0;c<18;c++)book.set(scoring,r,c,null,undefined,style(r,c));
 }
 for(const row of plan.rows){
  const values=exerciseValues(plan,row),formulas=exerciseFormulas(plan,row),r=row.row,d=row.definition;
  if(row.weight!==undefined){const ref=`'${plan.daily.name}'!${column(row.weight)}${row.dailyRow}`;formulas.K=loadFormula(plan,ref,'""');if(typeof plan.daily.values[row.dailyRow-1]?.[row.weight]!=='number'){values.K=null;values.M=null;values.O=null;values.Q='Missing scoring data';}}
  const secondsHeader=d.workout?'Seconds per round':'Seconds per unit';
  const secondsColumn=d.table.headers.map(canonical).indexOf(secondsHeader);
  if(secondsColumn<0)throw new Error(`Library needs ${secondsHeader}.`);
  const secondsRange=sourceRange(d,secondsHeader);
  const seconds=plan.library.values[d.row-1]?.[d.columns[secondsHeader]!];
  if(typeof seconds!=='number'||seconds<=0)throw new Error('Missing planning-time data.');
  values.R=Number(values.G)*seconds;formulas.R=`=IF(OR(Q${r}<>"OK",INDEX(${secondsRange},P${r})<=0),"",G${r}*INDEX(${secondsRange},P${r}))`;
  cache.set(r,values);
  for(const [col,value]of Object.entries(values))book.set(scoring,r,colIndex(col),value,formulas[col],style(r,colIndex(col)));
 }
 const strategy=book.sheets.find(s=>['Strategy','Strategie'].includes(s.name))!;
 const setRest=strategy.values[2]?.[6],transition=strategy.values[2]?.[7];
 if(typeof setRest!=='number'||setRest<0||typeof transition!=='number'||transition<0)throw new Error('Invalid rest settings.');
 for(const session of plan.sessions){
  const r=session.row,values=sessionValues(plan,session,cache),formulas=sessionFormulas(plan,session);
  const selected=plan.rows.filter(row=>row.dailyRow===session.dailyRow);
  const rest=selected.reduce((sum,row)=>sum+(row.definition.workout?0:Math.max(Number(cache.get(row.row)!.E)-1,0)*setRest),0);
  const work=selected.reduce((sum,row)=>sum+Number(cache.get(row.row)!.R),0);
  const transitions=Math.max(0,selected.length-1)*transition;
  values.Y=plan.daily.values[session.dailyRow-1]?.[1]??null;values.Z=rest;values.AA=transitions;values.AB=work;values.AC=Math.ceil((rest+transitions+work)/60);
  const full=selected.filter(row=>row.results.every(col=>typeof plan.daily.values[row.dailyRow-1]?.[col]==='number')&&cache.get(row.row)!.H!==null);
  values.W=full.length;formulas.W=`=SUM(${selected.map(row=>`IF(AND(ISNUMBER(H${row.row}),COUNT(${row.results.map(c=>`'${plan.daily.name}'!${column(c)}${row.dailyRow}`).join(',')})=${row.results.length}),1,0)`).join(',')})`;
  formulas.V=`=IF(COUNT(I${session.first}:I${session.last})=0,"",MEDIAN(I${session.first}:I${session.last}))`;
  formulas.Y=`='${plan.daily.name}'!B${session.dailyRow}`;
  formulas.Z=`=(${selected.filter(row=>!row.definition.workout).map(row=>`MAX(E${row.row}-1,0)`).join('+')||'0'})*'${strategy.name}'!$G$3`;
  formulas.AA=`=MAX(0,X${r}-1)*'${strategy.name}'!$H$3`;
  formulas.AB=`=IF(COUNT(R${session.first}:R${session.last})=X${r},SUM(R${session.first}:R${session.last}),"")`;
  formulas.AC=`=IF(AB${r}="","",ROUNDUP(SUM(Z${r}:AB${r})/60,0))`;
  for(const [col,value]of Object.entries(values))book.set(scoring,r,colIndex(col),value,formulas[col],summaryStyle(r,colIndex(col)-18));
  book.set(plan.daily as typeof scoring,session.dailyRow,4,values.AC!,`='${scoring.name}'!AC${r}`);
  if(plan.plannedIntensity!==undefined)book.set(plan.daily as typeof scoring,session.dailyRow,plan.plannedIntensity,values.U!,`='${scoring.name}'!U${r}`);
  if(plan.performance!==undefined)book.set(plan.daily as typeof scoring,session.dailyRow,plan.performance,values.V!,`='${scoring.name}'!V${r}`);
 }
 const columns=elements(scoring.doc,'cols')[0]!;
 const oldColumns=elements(columns,'col');for(const node of oldColumns)node.parentNode!.removeChild(node);
 for(const node of oldColumns)for(let c=Number(node.getAttribute('min'))-1;c<Number(node.getAttribute('max'));c++)if(c<18||c>=summaryStart&&c<summaryStart+11){const clone=node.cloneNode(true) as typeof node;const destination=c<18?c:18+c-summaryStart;clone.setAttribute('min',String(destination+1));clone.setAttribute('max',String(destination+1));columns.appendChild(clone);}
 const merges=elements(scoring.doc,'mergeCells')[0]!;while(merges.firstChild)merges.removeChild(merges.firstChild);add(merges,'mergeCell',{ref:'A1:R1'});add(merges,'mergeCell',{ref:'S1:AC1'});merges.setAttribute('count','2');
 const last=plan.sessions.at(-1)!.last+1;
 for(const [table,ref]of [[exercise,`A2:R${last}`],[summary,`S2:AC${plan.sessions.length+2}`]] as const){table.ref=ref;table.doc.documentElement!.setAttribute('ref',ref);for(const node of elements(table.doc,'autoFilter'))node.setAttribute('ref',ref);book.info.tables.find(t=>t.name===table.name)!.ref=ref;}
 elements(scoring.doc,'dimension')[0]!.setAttribute('ref',`A1:AC${last}`);
 for(const sheet of book.sheets)book.write(sheet.path,sheet.doc);
 return {ok:true,version:1,calculations:plan.rows.length,sessions:plan.sessions.length,complete:!plan.warnings.length,warnings:plan.warnings,rows:plan.rows.map(r=>({dailyRow:r.dailyRow,group:r.group,exerciseId:r.definition.id,targets:r.targets,unit:r.definition.unit,scoringRow:r.row})),sessionRows:plan.sessions};
}
