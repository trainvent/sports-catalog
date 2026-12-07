import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {buildScoringPlan} from '../lib/workbook/scoring/plan.ts';
import {address, exerciseFormulas, sessionFormulas, scoringNames} from '../lib/workbook/scoring/formulas.ts';
import {column} from '../lib/workbook/scoring/types.ts';
import {label} from '../lib/workbook/scoring/labels.ts';

const STYLE={font:'Arial',bodySize:10,titleSize:11,text:'#334155',headerText:'#475569',bodyFill:'#FFFFFF',titleFill:'#E4EAF0',headerFill:'#F0F3F4',errorFill:'#FDE2E2',titleHeight:24,headerHeight:48,rowHeight:32};

const [input,metadataPath,bindingsPath,authored,reportPath,mode]=process.argv.slice(2);
try {
 const runtime=process.env.SPORTS_WORKBOOK_RUNTIME;
 if(!runtime)throw new Error('Set SPORTS_WORKBOOK_RUNTIME to the bundled authoring node_modules.');
 const requireRuntime=createRequire(`${runtime}/../scoring-runtime.cjs`);
 const {FileBlob,SpreadsheetFile}=await import(pathToFileURL(requireRuntime.resolve('@oai/artifact-tool')));
 const book=await SpreadsheetFile.importXlsx(await FileBlob.load(input));
 const sheets=book.worksheets.items.map(sheet=>({name:sheet.name,values:sheet.getUsedRange().values,formulas:sheet.getUsedRange().formulas}));
 const info=JSON.parse(await fs.readFile(metadataPath,'utf8')),bindings=JSON.parse(await fs.readFile(bindingsPath,'utf8'));
 const plan=buildScoringPlan(sheets,info,bindings);
 const report={ok:true,version:1,calculations:plan.rows.length,sessions:plan.sessions.length,complete:!plan.warnings.length,warnings:plan.warnings,rows:plan.rows.map(row=>({dailyRow:row.dailyRow,group:row.group,exerciseId:row.definition.id,targets:row.targets,unit:row.definition.unit,scoringRow:row.row})),sessionRows:plan.sessions.map(({dailyRow,row,first,last,count})=>({dailyRow,row,first,last,count}))};
 if(mode==='check'){await fs.writeFile(reportPath,JSON.stringify(report));process.exit(0);}
 const scoring=book.worksheets.items.find(sheet=>sheet.name===plan.scoringName)??book.worksheets.add(plan.scoringName);
 for(const table of [...scoring.tables.items])table.delete();
 const sourceSnapshot=sheets.find(sheet=>sheet.name===plan.scoringName);
 if(sourceSnapshot)scoring.getUsedRange().clear({applyTo:'all'});
 // Both supported layouts use these two independent section headings.
 scoring.unmergeCells('A1:X2');
 scoring.mergeCells('A1:Q1');scoring.mergeCells('S1:X1');
 const headers=['Date','Session','Exercise ID','Unit','Sets','Amount per set','Target','Result','Exercise performance (%)','Base intensity','Planned kg','Weight factor (% per kg)','Loaded intensity','Set weight','Contribution','Library row','Data status'];
 const summary=['Date','Session','Planned intensity','Performance','Scored metrics','Planned metrics'];
 scoring.getRange('A1').values=[[label('Exercise calculations',plan.language)]];
 scoring.getRange('S1').values=[[label('Session summary',plan.language)]];
 scoring.getRange('A2:Q2').values=[headers.map(text=>label(text,plan.language))];
 scoring.getRange('S2:X2').values=[summary.map(text=>label(text,plan.language))];
 for(const [name,formula]of Object.entries(scoringNames(plan)))book.names.add(name,formula);
 for(const row of plan.rows) {
  const {row:r,definition:d,targets}=row;
  const sets=d.workout?targets[0]:targets.length,amount=d.workout?1:targets.every(value=>value===targets[0])?targets[0]:targets.join(' / ');
  scoring.getRange(`C${r}`).values=[[d.id]];
  scoring.getRange(`E${r}:G${r}`).values=[[sets,amount,targets.reduce((sum,value)=>sum+value,0)]];
  for(const [col,formula]of Object.entries(exerciseFormulas(plan,row)))scoring.getRange(`${col}${r}`).formulas=[[formula]];
 }
 const managed=new Set();
 for(const session of plan.sessions) {
  for(const [col,formula]of Object.entries(sessionFormulas(plan,session)))scoring.getRange(`${col}${session.row}`).formulas=[[formula]];
  scoring.getRange(`X${session.row}`).values=[[session.count]];
  const daily=book.worksheets.getItem(plan.daily.name);
  for(const [col,output]of [[plan.plannedIntensity,'U'],[plan.performance,'V']])if(col!==undefined) {
   daily.getRange(`${column(col)}${session.dailyRow}`).formulas=[[`=${address(plan.scoringName,output==='U'?20:21,session.row)}`]];
   managed.add(`${daily.name}/${session.dailyRow-1}/${col}`);
  }
 }
 for(const snapshot of sheets)if(snapshot.name!==plan.scoringName) {
  const current=book.worksheets.getItem(snapshot.name);
  for(let r=0;r<snapshot.formulas.length;r++)for(let c=0;c<snapshot.formulas[r].length;c++) {
   const formula=snapshot.formulas[r][c];if(!formula||managed.has(`${snapshot.name}/${r}/${c}`))continue;
   const escaped=plan.scoringName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const pattern=new RegExp(`(?:'${escaped}'|${escaped})!\\$?V\\$?3:\\$?V\\$?\\d+`,'g');
   const rewritten=formula.replace(pattern,`TrainingSessionScoring[${label('Performance',plan.language)}]`);
   if(rewritten!==formula)current.getRangeByIndexes(r,c,1,1).formulas=[[rewritten]];
   else if(new RegExp(`(?:'${escaped}'|${escaped})!`).test(formula)&&!managed.has(`${snapshot.name}/${r}/${c}`))throw new Error(`Unsupported external Scoring reference at ${snapshot.name}!${column(c)}${r+1}.`);
  }
 }
 const last=plan.rows.length+2,lastSession=plan.sessions.length+2;
 for(const [range,name]of [[`A2:Q${last}`,'TrainingScoring'],[`S2:X${lastSession}`,'TrainingSessionScoring']]) {
  const table=scoring.tables.add(range,true,name);table.style='TableStyleLight1';table.showFilterButton=false;
 }
 const body={font:{name:STYLE.font,size:STYLE.bodySize,color:STYLE.text},fill:STYLE.bodyFill,wrapText:true,verticalAlignment:'center'};
 scoring.getRange(`A1:X${Math.max(last,lastSession)}`).format=body;
 for(const range of ['A1:Q1','S1:X1'])scoring.getRange(range).format={font:{name:STYLE.font,size:STYLE.titleSize,bold:true,color:STYLE.text},fill:STYLE.titleFill};
 for(const range of ['A2:Q2','S2:X2'])scoring.getRange(range).format={font:{name:STYLE.font,size:STYLE.bodySize,bold:true,color:STYLE.headerText},fill:STYLE.headerFill,wrapText:true};
 const widths=[15,34,46,12,10,16,12,12,18,14,14,18,18,14,16,10,24,3,15,34,18,14,16,16];
 widths.forEach((width,col)=>{scoring.getRange(`${column(col)}:${column(col)}`).format.columnWidth=width;});
 scoring.getRange('P:P').format.columnHidden=true;scoring.getRange('Q:Q').format.columnHidden=true;
 scoring.getRange(`A3:A${last}`).setNumberFormat('yyyy-mm-dd');scoring.getRange(`S3:S${lastSession}`).setNumberFormat('yyyy-mm-dd');
 scoring.getRange(`L3:L${last}`).setNumberFormat('0.0%');scoring.getRange('A1:X1').format.rowHeight=STYLE.titleHeight;scoring.getRange('A2:X2').format.rowHeight=STYLE.headerHeight;
 scoring.getRange(`A3:X${Math.max(last,lastSession)}`).format.rowHeight=STYLE.rowHeight;
 scoring.getRange(`C3:C${last}`).conditionalFormats.addCustom('AND($C3<>"",$Q3<>"OK")',{fill:STYLE.errorFill});
 scoring.freezePanes.freezeRows(2);scoring.showGridLines=false;
 book.recalculate();
 for(const snapshot of sheets)if(snapshot.name!==plan.scoringName) {
  const current=book.worksheets.getItem(snapshot.name).getUsedRange().values;
  for(let r=0;r<snapshot.values.length;r++)for(let c=0;c<snapshot.values[r].length;c++) {
   if(snapshot.formulas[r]?.[c]||managed.has(`${snapshot.name}/${r}/${c}`))continue;
   assert.deepEqual(current[r]?.[c]??null,snapshot.values[r][c]??null,`Preserve ${snapshot.name}!${column(c)}${r+1}`);
  }
 }
 const errors=[];
 for(const sheet of book.worksheets.items) {
  const range=sheet.getUsedRange(),values=range.values,formulas=range.formulas;
  values.forEach((row,r)=>row.forEach((value,c)=>{if(formulas[r]?.[c]&&typeof value==='string'&&/^#(?:REF!|DIV\/0!|VALUE!|NAME\?|N\/A|NUM!|NULL!|SPILL!|CALC!)$/.test(value))errors.push(`${sheet.name}!${column(c)}${r+1}: ${value}`);}));
 }
 if(errors.length)throw new Error(errors.slice(0,10).join('\n'));
 await(await SpreadsheetFile.exportXlsx(book)).save(authored);
 await fs.writeFile(reportPath,JSON.stringify(report));
} catch(error) {
 await fs.writeFile(reportPath,JSON.stringify({ok:false,issues:error.issues??[{location:'workbook',code:'scoring_failed',message:error.message}]}));process.exitCode=2;
}
