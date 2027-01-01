import { expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { buildExport } from '../lib/export/build.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { generateWorkbook } from '../lib/workbook/generate.ts';
import { completeLibrary } from '../lib/workbook/xlsx/library.ts';
import { XlsxPackage } from '../lib/workbook/xlsx/package.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { presetLabel } from '../site/src/lib/tuner-presets.ts';
import { defaultSelections, resolveConfiguration } from '../lib/model/composition.ts';

const native = await loadCatalog();
const catalog = JSON.parse(buildExport(native, '0.4.1').catalog) as WorkbookCatalog;
const retired = ['pistol-squat-controlled', 'pistol-squat-full-depth', 'pistol-squat-to-target'];
const request = (exercises: {variantId: string; setupId: string}[]) => ({version:1,catalogRelease:catalog.release,language:'de',exercises:exercises.map((pair,index)=>({key:`e${index}`,...pair}))});

it('retires redundant pistol names without removing their identities or planning assumptions', () => {
 for (const id of retired) {
  expect(catalog.variants.find(v=>v.id===id)).toMatchObject({status:'deprecated',replacedBy:['pistol-squat']});
  expect(catalog.sportsAssumptions.entries.some(e=>e.variantId===id)).toBe(true);
  expect(prepareWorkbook(catalog,request([{variantId:id,setupId:id.endsWith('target')?'no-equipment':'support-assisted'}])).ok).toBe(false);
 }
 const composition=catalog.compositions!.find(c=>c.id==='pistol-squat')!;
 expect(composition.presets.some(p=>retired.includes(p.variantId))).toBe(false);
 expect(resolveConfiguration(composition,defaultSelections(composition))).toMatchObject({permitted:true,selections:{range:'full-depth'}});
 for(const range of ['controlled-depth','target'])expect(resolveConfiguration(composition,{...defaultSelections(composition),range})).toMatchObject({permitted:false,problems:expect.arrayContaining([{tunerId:'range',kind:'invalid'}])});
 expect(composition.tuners.some(t=>t.id==='depth-target')).toBe(false);
 expect(resolveConfiguration(composition,{...defaultSelections(composition),range:'box',support:'smith'}).permitted).toBe(false);
 expect(resolveConfiguration(composition,{...defaultSelections(composition),range:'box'})).toMatchObject({permitted:true});
 expect(composition.tuners.find(t=>t.id==='range')).toMatchObject({default:'full-depth',options:[expect.objectContaining({id:'full-depth'}),expect.objectContaining({id:'box'}),expect.objectContaining({id:'elevated-partial'})]});
 expect(catalog.variants.find(v=>v.id==='pistol-squat')?.range).toBe('pistol-full-depth');
});

it('uses the same clear setup titles on the site and in new German workbook exports', async () => {
 const pairs=[{variantId:'pistol-squat',setupId:'no-equipment'},{variantId:'pistol-squat',setupId:'support-assisted'},{variantId:'pistol-squat-to-box',setupId:'box'},{variantId:'pistol-squat',setupId:'counterweight'}];
 const names=['Pistol Squat','Pistol Squat mit Halt','Pistol Squat auf eine Box','Pistol Squat mit Gegengewicht'];
 const prepared=prepareWorkbook(catalog,request(pairs));
 expect(prepared.ok).toBe(true);expect(prepared.exercises.map(e=>e.name)).toEqual(names);
 const data=await siteData();const definition=data.catalog.compositions.find(c=>c.id==='pistol-squat')!;
 const model=tunerData(data,definition,'de');
 const labels=model.presets.map(p=>presetLabel(p,'de'));
 for(const name of names)expect(labels).toContain(name);
 expect(labels.join('\n')).not.toMatch(/Kontrollierter|voller Tiefe|bis zum Ziel|Ausrüstung nicht angegeben/);
});

it('refreshes existing retired pairs with their original IDs and coefficients instead of merging recorded definitions', () => {
 const historical=structuredClone(catalog);
 for(const variant of historical.variants)if(retired.includes(variant.id))variant.status='active';
 const pairs=retired.map(variantId=>({variantId,setupId:variantId.endsWith('target')?'no-equipment':'support-assisted'}));
 const prepared=prepareWorkbook(historical,request(pairs));expect(prepared.ok).toBe(true);
 const book=new XlsxPackage(generateWorkbook(prepared));
 const before=structuredClone(book.sheets[0]!.values);
 const result=completeLibrary(book,catalog,undefined,undefined);
 expect(result.refreshed).toBe(3);
 for(let row=2;row<5;row++) {
  expect(book.sheets[0]!.values[row]!.slice(0,6)).toEqual(before[row]!.slice(0,6));
 }
 expect(prepareWorkbook(catalog,request(pairs)).ok).toBe(false);
});

it('keeps counterweight kg as optional load context, preserves it in URLs and exports, and exposes weight plates as equipment', () => {
 const composition=catalog.compositions!.find(c=>c.id==='pistol-squat')!;
 const values={...defaultSelections(composition),resistance:'counterweight','counterweight-equipment':'weight-plate','counterweight-kg':5};
 const config=resolveConfiguration(composition,values);
 expect(config.permitted).toBe(true);
 expect(config.key).toBe(resolveConfiguration(composition,{...values,'counterweight-kg':10}).key);
 for(const value of [-1,0,Infinity,NaN])expect(resolveConfiguration(composition,{...values,'counterweight-kg':value}).permitted).toBe(false);
 expect(resolveConfiguration(composition,{...values,'counterweight-kg':null}).permitted).toBe(true);
 const prepared=prepareWorkbook(catalog,{version:1,catalogRelease:catalog.release,language:'en',exercises:[{key:'pistol',exerciseId:'pistol-squat',selections:values}]});
 expect(prepared.ok).toBe(true);
 const book=new XlsxPackage(generateWorkbook(prepared));
 const headers=book.sheets[0]!.values[1]!;
 expect(JSON.parse(String(book.sheets[0]!.values[2]![headers.indexOf('Configuration selections')]))['counterweight-kg']).toBe(5);
 const duplicate=prepareWorkbook(catalog,{version:1,catalogRelease:catalog.release,language:'en',exercises:[{key:'a',exerciseId:'pistol-squat',selections:values},{key:'b',exerciseId:'pistol-squat',selections:{...values,'counterweight-kg':10}}]});
 expect(duplicate.ok).toBe(false);expect(duplicate.issues.some(i=>i.code==='conflicting_weight')).toBe(true);
});

it('requires a concrete counterweight apparatus only while counterweight is active', () => {
 const composition=catalog.compositions!.find(c=>c.id==='pistol-squat')!;
 const base=defaultSelections(composition);
 expect(resolveConfiguration(composition,base).permitted).toBe(true);
 const active={...base,resistance:'counterweight','counterweight-kg':5};
 expect(resolveConfiguration(composition,active)).toMatchObject({permitted:false,problems:expect.arrayContaining([{tunerId:'counterweight-equipment',kind:'missing'}])});
 expect(resolveConfiguration(composition,{...active,'counterweight-equipment':'none'}).permitted).toBe(false);
 expect(resolveConfiguration(composition,{...active,'counterweight-equipment':'weight-plate'}).permitted).toBe(true);
 expect(resolveConfiguration(composition,{...active,resistance:'none'}).permitted).toBe(true);
});
