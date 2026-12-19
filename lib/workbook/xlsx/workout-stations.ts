import type { FixedWorkout } from './workouts.ts';
import { canonical, unit } from '../scoring/labels.ts';
import { column, type Cell } from '../scoring/types.ts';
import { XlsxPackage, type Table } from './package.ts';
import { range, resize, available } from './library-tables.ts';

export function writeOwnedWorkout(book:XlsxPackage,library:Table,workout:FixedWorkout,language:'en'|'de',stations:Table){
 const table=book.tables.find(t=>t.name==='FixedWorkouts');
 if(!table||table.sheet!==stations.sheet)throw new Error('Fixed workout tables must share a worksheet.');
 const columns=(t:Table)=>Object.fromEntries(t.headers.map((h,i)=>[canonical(h),range(t).col+i]));
 const wc=columns(table),sc=columns(stations),wr=range(table),sr=range(stations);
 const required=(columns:Record<string,number>,fields:string[])=>{for(const field of fields)if(columns[field]===undefined)throw new Error(`Fixed workouts need ${field}.`);};
 required(wc,['Workout ID','Workout name','Unit','Base intensity','Weight factor (% per kg)','Set multiplier','Data status']);
 required(sc,['Workout ID','Exercise','Work seconds','Rest seconds','Base intensity','Work share','Contribution','Exercise ID','Library row','Data status']);
 let workoutRow=Array.from({length:wr.last-wr.first},(_,i)=>wr.first+1+i).find(row=>table.sheet.values[row-1]?.[wc['Workout ID']!]===workout.id);
 if(workoutRow===undefined){
  workoutRow=Array.from({length:wr.last-wr.first},(_,i)=>wr.first+1+i).find(row=>!table.sheet.values[row-1]?.[wc['Workout ID']!]);
  if(workoutRow===undefined){workoutRow=wr.last+1;if(!available(book,table,workoutRow))throw new Error('Make room below the fixed-workout table.');resize(book,table,workoutRow);}
 }
 const rows=Array.from({length:sr.last-sr.first},(_,i)=>sr.first+1+i).filter(row=>stations.sheet.values[row-1]?.[sc['Workout ID']!]===workout.id);
 const blanks=Array.from({length:sr.last-sr.first},(_,i)=>sr.first+1+i).filter(row=>!stations.sheet.values[row-1]?.[sc['Workout ID']!]&&['Exercise ID','Work seconds','Rest seconds'].every(h=>!stations.sheet.values[row-1]?.[sc[h]!]));
 while(rows.length<workout.stations.length){
  const row=blanks.shift()??range(stations).last+1;
  if(row>range(stations).last){if(!available(book,stations,row))throw new Error('Make room below the fixed-workout station table.');resize(book,stations,row);}
  rows.push(row);
 }
 const total=workout.stations.reduce((sum,s)=>sum+s.work,0);
 const ids=`ExerciseArsenal[${library.headers[library.headers.map(canonical).indexOf('Exercise ID')]}]`;
 const difficulties=`ExerciseArsenal[${library.headers[library.headers.map(canonical).indexOf('Default difficulty (0–10)')]}]`;
 const selected=rows.slice(0,workout.stations.length);
 for(const [index,row]of rows.entries()){
  const station=workout.stations[index];
  if(!station){for(let col=sr.col;col<=sr.end;col++)book.set(stations.sheet,row,col,null);continue;}
  const at=(h:string)=>`${column(sc[h]!)}${row}`;
  const put=(h:string,value:Cell,formula?:string)=>{if(sc[h]!==undefined)book.set(stations.sheet,row,sc[h]!,value,formula);};
  const libraryRow=library.sheet.values.findIndex(r=>r?.[range(library).col+library.headers.map(canonical).indexOf('Exercise ID')]===station.exercise.key)-range(library).first+1;
  put('Workout ID',workout.id);put('Nr.',index+1);put('Station',index+1);
  put('Exercise',station.exercise.name);put('Exercise ID',station.exercise.key);put('Work seconds',station.work);put('Rest seconds',station.rest);
  put('Library row',libraryRow,`=MATCH(${at('Exercise ID')},${ids},0)`);
  put('Base intensity',station.exercise.source!.planning.defaultDifficulty!,`=IFERROR(INDEX(${difficulties},${at('Library row')}),"")`);
  const sum=selected.map(r=>`${column(sc['Work seconds']!)}${r}`).join(',');
  put('Work share',station.work/total,`=${at('Work seconds')}/SUM(${sum})`);
  put('Contribution',Number(station.exercise.source!.planning.defaultDifficulty)*station.work/total,`=IF(ISNUMBER(${at('Base intensity')}),${at('Base intensity')}*${at('Work share')},"")`);
  put('Data status','OK',`=IF(ISNUMBER(${at('Base intensity')}),"OK","Missing scoring data")`);
 }
 const put=(h:string,v:Cell,f?:string)=>{if(wc[h]!==undefined)book.set(table.sheet,workoutRow!,wc[h]!,v,f);};
 const originalUnit=table.sheet.values[workoutRow-1]?.[wc.Unit!];
 put('Workout ID',workout.id);put('Workout name',workout.name);
 put('Unit',unit(originalUnit)==='rounds'?originalUnit!:language==='de'?'Rd.':'rounds');
 put('Weight factor (% per kg)',0);put('Set multiplier',workout.stations.length);put('Station count',workout.stations.length);
 const refs=(h:string)=>selected.map(row=>`${column(sc[h]!)}${row}`).join(',');
 const base=workout.stations.reduce((sum,s)=>sum+Number(s.exercise.source!.planning.defaultDifficulty)*s.work/total,0);
 put('Base intensity',base,`=IF(COUNT(${refs('Base intensity')})=${selected.length},SUM(${refs('Contribution')}),"")`);
 put('Data status','OK',`=IF(COUNTIF(${column(sc['Workout ID']!)}${sr.first+1}:${column(sc['Workout ID']!)}${range(stations).last},${column(wc['Workout ID']!)}${workoutRow})=${selected.length},"OK","Check stations")`);
 put('Seconds per round',workout.stations.reduce((sum,s)=>sum+s.work+s.rest,0),`=SUM(${refs('Work seconds')},${refs('Rest seconds')})`);
 book.info.aliases[workout.id]=[...new Set([...(book.info.aliases[workout.id]??[]),workout.name])];
 if(workout.compositeId){book.info.workouts??={};book.info.workouts[workout.id]={compositeId:workout.compositeId};}
}
