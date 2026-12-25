import { column } from "../lib/workbook/scoring/types.ts";
import { completeLibrary } from '../lib/workbook/xlsx/library.ts';
import { libraryCoreRowValues } from "../lib/workbook/generate.ts";
import { beforeAll, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { loadCatalog } from "../lib/model/load.ts";
import { buildExport } from "../lib/export/build.ts";
import type { WorkbookCatalog } from "../lib/audit/workbook-coverage.ts";
import { prepareWorkbook } from "../lib/workbook/prepare.ts";
import { generateWorkbook } from "../lib/workbook/generate.ts";
import { completeWorkbook } from "../lib/workbook/complete.ts";
import {
  XlsxPackage,
  NS,
  add,
  elements,
  unpack,
  xml,
} from "../lib/workbook/xlsx/package.ts";
import { writeScoring } from "../lib/workbook/xlsx/scoring.ts";
import { createTable } from '../lib/workbook/xlsx/library-tables.ts';
import { writeOwnedWorkout } from '../lib/workbook/xlsx/workout-stations.ts';
import type { SportsMapping } from "../lib/model/types.ts";
let catalog: WorkbookCatalog, mapping: SportsMapping;
beforeAll(async () => {
  const source = await loadCatalog();
  catalog = JSON.parse(buildExport(source, "0.4.1").catalog);
  mapping = source.sportsMapping;
});
export function fixture(catalog: WorkbookCatalog) {
  const prepared = prepareWorkbook(catalog, {
    version: 1,
    catalogRelease: catalog.release,
    language: "en",
    exercises: [{ key: "pull", variantId: "pull-up", setupId: "straight-bar" }],
  });
  const book = new XlsxPackage(generateWorkbook(prepared));
  const daily = xml(`<worksheet xmlns="${NS.sheet}"><sheetData/></worksheet>`),
    sheet = {
      name: "Daily",
      path: "xl/worksheets/daily.xml",
      doc: daily,
      values: [],
      formulas: [],
    };
  book.sheets.push(sheet);
  const values = [
    ["Session", null, null, null, null, null, null, "A"],
    [
      "Date",
      "Block",
      "Plan",
      "Title",
      "Planned minutes",
      "Actual minutes",
      "Session done",
      "1",
      "2",
      "Weight",
      "Setup",
      "Planned intensity",
    ],
    [
      46000,
      "P",
      "A) Pull-up: 2 x 5",
      "Strength",
      20,
      null,
      true,
      5,
      4,
      10,
      null,
      null,
    ],
    [
      46001,
      "P",
      "A) Pull-up: 2 x 5",
      "Strength",
      20,
      null,
      true,
      0,
      null,
      -5,
      "band",
      null,
    ],
    [
      46002,
      "P",
      "A) Pull-up: 2 x 5",
      "Strength",
      20,
      null,
      false,
      null,
      null,
      null,
      null,
      null,
    ],
  ];
  values.forEach((v, r) => v.forEach((v, c) => book.set(sheet, r + 1, c, v)));
  const wb = book.read("xl/workbook.xml"),
    s = add(elements(wb, "sheets")[0]!, "sheet", { name: "Daily", sheetId: 2 });
  s.setAttributeNS(NS.office, "r:id", "daily");
  book.write("xl/workbook.xml", wb);
  const rel = book.read("xl/_rels/workbook.xml.rels");
  add(
    rel.documentElement!,
    "Relationship",
    {
      Id: "daily",
      Type: NS.office + "/worksheet",
      Target: "worksheets/daily.xml",
    },
    NS.rel,
  );
  book.write("xl/_rels/workbook.xml.rels", rel);
  const types = book.read("[Content_Types].xml");
  add(
    types.documentElement!,
    "Override",
    {
      PartName: "/xl/worksheets/daily.xml",
      ContentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
    },
    NS.content,
  );
  book.write("[Content_Types].xml", types);
  book.parts["custom/preserve.bin"] = new Uint8Array([0, 1, 2, 255]);
  return book.save();
}
it.each([6,12])('refreshes an optional Seconds per unit column at index %i alongside the core fields',(index)=>{
 const book=new XlsxPackage(fixture(catalog));
 const table=book.tables.find(table=>table.name==='ExerciseArsenal')!;
 const coreHeaders=[...table.headers];
 const rows=[...table.sheet.values.slice(1,3)].map(row=>[...row]);
 table.headers.splice(index,0,'Seconds per unit');
 table.ref='A2:M3';table.doc.documentElement!.setAttribute('ref',table.ref);
 for(const filter of elements(table.doc,'autoFilter'))filter.setAttribute('ref',table.ref);
 const columns=elements(table.doc,'tableColumns')[0]!;
 while(columns.firstChild)columns.removeChild(columns.firstChild);
 table.headers.forEach((name,i)=>add(columns,'tableColumn',{id:i+1,name}));columns.setAttribute('count',String(table.headers.length));
 rows.forEach((row,r)=>{row.splice(index,0,r===0?'Seconds per unit':999);row.forEach((value,c)=>book.set(table.sheet,r+2,c,value));});
 const result=completeWorkbook({bytes:book.save(),catalog,mapping});
 expect(result.ok).toBe(true);
 if(!result.ok)throw new Error(result.message);
 const after=new XlsxPackage(result.bytes);
 const library=after.tables.find(table=>table.name==='ExerciseArsenal')!;
 expect(library.headers[index]).toBe('Seconds per unit');
 expect(library.sheet.values[2]![index]).toBe(3);
 expect(coreHeaders.every(header=>library.headers.includes(header))).toBe(true);
 expect(library.sheet.values[2]![library.headers.indexOf('Primary muscles')]).not.toBe(3);
});

it("completes in portable code, keeps Daily input, caches zero results and signed assistance, and rebuilds idempotently", () => {
  const input = fixture(catalog),
    result = completeWorkbook({ bytes: input, catalog, mapping });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.message);
  const before = new XlsxPackage(input),
    after = new XlsxPackage(result.bytes),
    score = after.sheets.find((s) => s.name === "Scoring")!,
    daily = after.sheets.find((s) => s.name === "Daily")!;
  expect(result.scoring).toMatchObject({
    sessions: 3,
    calculations: 3,
    complete: true,
  });
  expect(score.values[2]![7]).toBe(9);
  expect(score.values[2]![8]).toBe(90);
  expect(score.values[9]![7]).toBe(0);
  expect(score.values[9]![8]).toBe(0);
  expect(score.values[16]![7]).toBeNull();
  expect(score.values[2]![12]).toBeCloseTo(2.8);
  expect(score.values[9]![12]).toBeCloseTo(2 / 1.2);
  expect(score.values[2]![20]).toBe(2.8);
  expect(score.values[3]![20]).toBeCloseTo(2 / 1.2, 1);
  expect(after.tables.find(t => t.name === 'TrainingScoring')!.ref).toBe('A2:Q23');
  for (const index of [8, 15, 22]) {
    expect(score.values[index]!.slice(0, 17)).toEqual(Array(17).fill(null));
    expect(score.formulas![index]?.slice(0, 17).every(value => !value)).toBe(true);
  }
  for (let r = 0; r < daily.values.length; r++)
    expect(daily.values[r]!.slice(0, 11)).toEqual(
      before.sheets.find((s) => s.name === "Daily")!.values[r]!.slice(0, 11),
    );
  expect(after.parts["custom/preserve.bin"]).toEqual(
    before.parts["custom/preserve.bin"],
  );
  expect(after.tables.filter((t) => t.sheet === score)).toHaveLength(2);
  expect(score.formulas![2]![7]).toContain("'Daily'!H3:I3");
  expect(daily.formulas![2]![11]).toBe("='Scoring'!U3");
  const again = completeWorkbook({ bytes: result.bytes, catalog, mapping });
  expect(again.ok).toBe(true);
  if (again.ok)
    expect(
      new XlsxPackage(again.bytes).sheets.find((s) => s.name === "Scoring")!
        .values,
    ).toEqual(score.values);
});
it("requires explicit selection for ambiguous Library entries and does not invent a match", () => {
  const book = new XlsxPackage(fixture(catalog)),
    lib = book.sheets[0]!;
  book.set(lib, 3, 2, "legacy:ambiguous");
  const map: SportsMapping = {
    ...mapping,
    entries: [
      {
        sportsId: "legacy:ambiguous",
        name: "Pull-up",
        aliases: [],
        status: "mapped",
        targets: [
          { variantId: "pull-up", setupId: "straight-bar" },
          { variantId: "pull-up", setupId: "gymnastic-rings" },
        ],
      },
    ],
  };
  const first = completeWorkbook({ bytes: book.save(), catalog, mapping: map });
  expect(first).toMatchObject({
    ok: false,
    choices: [{ key: "library:legacy:ambiguous" }],
  });
  const chosen = completeWorkbook({
    bytes: book.save(),
    catalog,
    mapping: map,
    choices: { "library:legacy:ambiguous": "catalog:pull-up|straight-bar" },
  });
  expect(chosen.ok).toBe(true);
});
it("stops on missing unit or wrong Daily unit rather than guessing", () => {
  const book = new XlsxPackage(fixture(catalog));
  book.set(book.sheets[0]!, 3, 1, null);
  expect(() => writeScoring(book)).toThrow("unit");
  const input = new XlsxPackage(fixture(catalog));
  book.set(input.sheets[1]!, 3, 2, "A) Pull-up: 2 x 5 sec");
  expect(
    completeWorkbook({ bytes: input.save(), catalog, mapping }),
  ).toMatchObject({ ok: false, issues: [{ code: "unit_mismatch" }] });
});
it("rejects encrypted entries, declared expansion bombs, XML entities and corrupt ZIP data", () => {
  const original = fixture(catalog),
    bytes = original.slice(),
    v = new DataView(bytes.buffer);
  let central = 0;
  while (v.getUint32(central, true) !== 0x02014b50) central++;
  v.setUint32(central + 24, 0xffffffff, true);
  expect(() => unpack(bytes)).toThrow();
  const bad = original.slice(),
    view = new DataView(bad.buffer);
  view.setUint16(6, view.getUint16(6, true) | 1, true);
  expect(() => unpack(bad)).toThrow();
  expect(() => xml('<!DOCTYPE foo [<!ENTITY x "a">]><foo>&x;</foo>')).toThrow();
  const parts = unpack(original);
  parts["xl/workbook.xml"] = strToU8("<!DOCTYPE workbook><workbook/>");
  expect(() => new XlsxPackage(zipSync(parts))).toThrow();
});
it.each([false, true])("calculates circuit stations with exercise ID last: %s", (idLast) => {
  const book = new XlsxPackage(fixture(catalog)),
    lib = book.sheets[0]!,
    t = book.tables[0]!;
  for (let row = 1; row <= 3; row++)
    for (let col = 8; col < 20; col++) book.set(lib, row, col, null);
  t.headers = t.headers.slice(0, 8);
  t.ref = "A2:H3";
  t.doc.documentElement!.setAttribute("ref", t.ref);
  const columns = elements(t.doc, "tableColumns")[0]!;
  for (const c of elements(columns, "tableColumn").slice(8))
    columns.removeChild(c);
  if (idLast) {
    columns.appendChild(elements(columns, "tableColumn")[2]!);
    for (const row of [2,3]) {
      const values = lib.values[row-1]!.slice(0,8);
      values.push(values.splice(2,1)[0]!);
      values.forEach((value,i) => book.set(lib,row,i,value));
    }
  }
  columns.setAttribute("count", "8");
  for (const filter of elements(t.doc, "autoFilter"))
    filter.setAttribute("ref", t.ref);
  const daily = book.sheets[1]!;
  book.set(daily, 1, 12, "Cal-Intervals");
  book.set(daily, 2, 12, "Rounds");
  book.set(daily, 3, 12, 3);
  book.set(daily, 3, 2, "A) Pull-up: 2 x 5\nCal-Intervals: 3");
  const result = completeWorkbook({
    bytes: book.save(),
    catalog,
    mapping,
    request: {
      version: 1,
      catalogRelease: catalog.release,
      language: "en",
      exercises: [],
      workouts: [{ key: "workout_fixed_1", compositeId: "cal-intervals" }],
    },
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.message);
  const output = new XlsxPackage(result.bytes);
  expect(output.tables.find((t) => t.name === "FixedWorkouts")!.ref).toBe(
    "L2:S3",
  );
  expect(
    output.tables.find((t) => t.name === "FixedWorkoutStations")!.ref,
  ).toBe("L7:T11");
  expect(output.sheets[0]!.formulas![7]![18]).toContain("ExerciseArsenal[Exercise ID]");
  expect(output.sheets[0]!.formulas![7]![14]).toContain("ExerciseArsenal[Default difficulty (0–10)]");
  expect(output.sheets[0]!.values[7]![18]).toBe(1);
  expect(output.info.workouts).toEqual({
    workout_fixed_1: { compositeId: "cal-intervals" },
  });
  expect(output.sheets[0]!.values[2]![14]).toBe(5);
  expect(result.scoring.calculations).toBe(4);
  expect(
    output.sheets.find((s) => s.name === "Scoring")!.values[3]!.slice(12, 15),
  ).toEqual([5, 12, 60]);
  expect(completeWorkbook({ bytes: result.bytes, catalog, mapping }).ok).toBe(
    true,
  );
});
it("supports the German template with stable IDs and localized output headers", () => {
  const book = new XlsxPackage(fixture(catalog));
  const wb = book.read("xl/workbook.xml");
  elements(wb, "sheet")[0]!.setAttribute("name", "Übungsbibliothek");
  elements(wb, "sheet")[1]!.setAttribute("name", "Trainingstagebuch");
  book.write("xl/workbook.xml", wb);
  const german = [
    "Übung",
    "Einheit",
    "Übungs-ID",
    "Kraftrichtung",
    "Standardschwierigkeit (0–10)",
    "Standardgewichtsfaktor (% je kg)",
    "Hauptmuskeln",
    "Weitere Muskeln",
  ];
  german.forEach((v, i) => {
    book.set(book.sheets[0]!, 2, i, v);
    elements(book.tables[0]!.doc, "tableColumn")[i]!.setAttribute("name", v);
  });
  const result = completeWorkbook({ bytes: book.save(), catalog, mapping });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.message);
  const score = new XlsxPackage(result.bytes).sheets.find(
    (s) => s.name === "Bewertung",
  )!;
  expect(score.values[1]![2]).toBe("Übungs-ID");
  expect(score.values[2]![2]).toBe("catalog:pull-up|straight-bar");
});
it("does not trust an underreported compressed expansion size", () => {
  const bytes = zipSync({ "payload.xml": strToU8("x".repeat(1024 * 1024)) }),
    v = new DataView(bytes.buffer);
  let offset = bytes.length - 22;
  while (v.getUint32(offset, true) !== 0x06054b50) offset--;
  const central = v.getUint32(offset + 16, true);
  v.setUint32(central + 24, 1, true);
  expect(() => unpack(bytes)).toThrow("declared size");
});
it("refuses duplicate existing catalogue IDs rather than dropping a row", () => {
  const book = new XlsxPackage(fixture(catalog)),
    lib = book.sheets[0]!,
    t = book.tables[0]!;
  for (let col = 0; col < 8; col++)
    book.set(lib, 4, col, lib.values[2]![col] ?? null);
  t.ref = "A2:L4";
  t.doc.documentElement!.setAttribute("ref", t.ref);
  expect(
    completeWorkbook({ bytes: book.save(), catalog, mapping }),
  ).toMatchObject({
    ok: false,
    message: "Library IDs must be unique before completion.",
  });
});
it("does not grow Library into an empty merged area", () => {
  const book = new XlsxPackage(fixture(catalog)),
    lib = book.sheets[0]!;
  const merges = add(lib.doc.documentElement!, "mergeCells", { count: 1 });
  add(merges, "mergeCell", { ref: "A4:H4" });
  const result = completeWorkbook({
    bytes: book.save(),
    catalog,
    mapping,
    request: {
      version: 1,
      catalogRelease: catalog.release,
      language: "en",
      exercises: [
        {
          key: "pike",
          variantId: "mike-tyson-push-up",
          setupId: "no-equipment",
        },
      ],
    },
  });
  expect(result).toMatchObject({ ok: false });
  if (!result.ok) expect(result.message).toContain("no free row");
});
it("names assisted muscle-ups distinctly and resolves old shared aliases without a manual binding", () => {
  const book = new XlsxPackage(fixture(catalog));
  const prepared = prepareWorkbook(catalog, {
    version: 1,
    catalogRelease: catalog.release,
    language: "en",
    exercises: [
      {
        key: "free",
        variantId: "muscle-up-strict-overhand",
        setupId: "straight-bar",
      },
      {
        key: "band",
        variantId: "muscle-up-strict-overhand",
        setupId: "straight-bar-band-assisted",
      },
    ],
  });
  expect(prepared.exercises.map((e) => e.name)).toEqual([
    "Bar muscle-up",
    "Bar muscle-up assisted",
  ]);
  const library = book.sheets[0]!,
    table = book.tables[0]!;
  prepared.exercises.forEach((e, i) =>
    libraryCoreRowValues(e).forEach((value, c) =>
      book.set(library, i + 3, c, value),
    ),
  );
  table.ref = "A2:L4";
  table.doc.documentElement!.setAttribute("ref", table.ref);
  const custom = xml(
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property name="SportsCatalog.Export.Legacy" pid="99" fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}"><vt:lpwstr/></property></Properties>`,
  );
  custom.getElementsByTagNameNS(
    "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes",
    "lpwstr",
  )[0]!.textContent = JSON.stringify({
    rows: prepared.exercises.map((e) => ({
      id: e.key,
      metadata: { workbookAliases: ["Bar muscle-up"] },
    })),
  });
  book.write("docProps/custom.xml", custom);
  for (let row = 3; row <= 5; row++)
    book.set(book.sheets[1]!, row, 2, "A) Bar muscle-up: 2 x 5");
  const result = completeWorkbook({ bytes: book.save(), catalog, mapping });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.message);
  expect(
    result.scoring.rows.every(
      (r) => r.exerciseId === "catalog:muscle-up-strict-overhand|straight-bar",
    ),
  ).toBe(true);
  const regenerated = completeWorkbook({
    bytes: result.bytes,
    catalog,
    mapping,
  });
  expect(regenerated.ok).toBe(true);
  const assisted = new XlsxPackage(result.bytes);
  for (let row = 3; row <= 5; row++)
    assisted.set(
      assisted.sheets[1]!,
      row,
      2,
      "A) Bar muscle-up assisted: 2 x 5",
    );
  const band = completeWorkbook({ bytes: assisted.save(), catalog, mapping });
  expect(band.ok).toBe(true);
  if (band.ok)
    expect(
      band.scoring.rows.every(
        (r) =>
          r.exerciseId ===
          "catalog:muscle-up-strict-overhand|straight-bar-band-assisted",
      ),
    ).toBe(true);
});

it("gives Scoring a gray tab and preserves its color when rebuilding", () => {
  const book = new XlsxPackage(fixture(catalog));
  writeScoring(book);
  const scoring = book.sheets.find(sheet => sheet.name === "Scoring")!;
  const color = elements(scoring.doc, "tabColor")[0];
  expect(color?.getAttribute("rgb")).toBe("FF64748B");
  color!.setAttribute("rgb", "FF123456");
  writeScoring(book);
  expect(elements(scoring.doc, "tabColor")[0]?.getAttribute("rgb")).toBe("FF123456");
});

it("rebuilds scoring from three Daily heading rows without an empty first calculation block", () => {
  const book = new XlsxPackage(fixture(catalog));
  const daily = book.sheets.find(sheet => sheet.name === "Daily")!;
  const rows = daily.values.map(row => [...row]);
  const data = elements(daily.doc, "sheetData")[0]!;
  while (data.firstChild) data.removeChild(data.firstChild);
  daily.values = []; daily.formulas = [];
  book.set(daily, 1, 0, "Training log");
  rows.forEach((row, index) => row.forEach((value, col) => book.set(daily, index + 2, col, value)));
  const report = writeScoring(book);
  expect(report.rows[0]).toMatchObject({dailyRow:4,scoringRow:3});
  expect(report.sessions).toBe(rows.length-2);
  const scoring=book.sheets.find(sheet=>sheet.name==='Scoring')!;
  expect(scoring.formulas?.[2]?.[7]).toContain('4');
});

function stagedFixture(){
 const book=new XlsxPackage(fixture(catalog));
 const library=book.tables.find(t=>t.name==='ExerciseArsenal')!;
 const secondsColumn=library.headers.length;
 library.headers.push('Seconds per unit');library.ref=`A2:M3`;library.doc.documentElement!.setAttribute('ref',library.ref);
 const columns=elements(library.doc,'tableColumns')[0]!;add(columns,'tableColumn',{id:secondsColumn+1,name:'Seconds per unit'});columns.setAttribute('count',String(library.headers.length));
 book.set(library.sheet,2,secondsColumn,'Seconds per unit');book.set(library.sheet,3,secondsColumn,3);book.set(library.sheet,3,1,'Wdh.');
 writeScoring(book);
 const score=book.sheets.find(s=>s.name==='Scoring')!;
 const wb=book.read('xl/workbook.xml');elements(wb,'sheet').find(n=>n.getAttribute('name')==='Scoring')!.setAttribute('name','Calculations');
 score.name='Calculations';for(const table of book.tables.filter(t=>t.sheet===score))book.info.tables.push({name:table.name,sheet:score.name,ref:table.ref,headers:table.headers});
 const strategy={name:'Strategy',path:'xl/worksheets/strategy.xml',doc:xml(`<worksheet xmlns="${NS.sheet}"><sheetData/></worksheet>`),values:[],formulas:[]};
 book.sheets.push(strategy);const node=add(elements(wb,'sheets')[0]!,'sheet',{name:strategy.name,sheetId:4});node.setAttributeNS(NS.office,'r:id','strategy');
 const rels=book.read('xl/_rels/workbook.xml.rels');add(rels.documentElement!,'Relationship',{Id:'strategy',Type:NS.office+'/worksheet',Target:'worksheets/strategy.xml'},NS.rel);book.write('xl/_rels/workbook.xml.rels',rels);
 const types=book.read('[Content_Types].xml');add(types.documentElement!,'Override',{PartName:'/'+strategy.path,ContentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'},NS.content);book.write('[Content_Types].xml',types);
 const names=elements(wb,'definedNames')[0]!;
 for(const [name,ref]of [['TrainingVariants',"'Strategy'!$A$20:$A$36"],['TrainingTargets',"'Strategy'!$B$20:$F$36"],['TrainingWeekStages',"'Strategy'!$C$12:$C$14"]])add(names,'definedName',{name:name!}).textContent=ref!;
 book.write('xl/workbook.xml',wb);
 book.set(strategy,3,6,60);book.set(strategy,3,7,20);
 ['Week','Start','Stage','Focus','Targets','Minutes','A'].forEach((value,col)=>book.set(strategy,11,col,value));
 for(const [row,title,initial,cap,increment]of [[20,'First',5,7,1],[28,'Second',6,10,2]] as const){
  book.set(strategy,row,0,title);
  ['Block','Exercise','Sets','Start','Cap','Step','Unit'].forEach((value,col)=>book.set(strategy,row+1,col,value));
  ['A','Pull-up',2,initial,cap,increment,'Wdh.'].forEach((value,col)=>book.set(strategy,row+2,col,value,col===1?"='Library'!A3":undefined));
 }
 const daily=book.sheets.find(s=>s.name==='Daily')!;
 for(let index=0;index<3;index++){
  book.set(strategy,index+12,0,index+1);book.set(strategy,index+12,2,index===2?'Second':'First');
  book.set(daily,index+3,2,'stale plan cache',`='Strategy'!G${index+12}`);
  book.set(daily,index+3,11,null);
 }
 return book;
}

it('prepares staged targets from their moved source ranges, preserves recording inputs and rebuilds compact calculations idempotently',()=>{
 const book=stagedFixture();
 const input=book.save(),result=completeWorkbook({bytes:input,catalog,mapping});
 expect(result.ok).toBe(true);if(!result.ok)throw new Error(result.message);
 const after=new XlsxPackage(result.bytes),daily=after.sheets.find(s=>s.name==='Daily')!,score=after.sheets.find(s=>s.name==='Calculations')!;
 expect(after.sheets).toHaveLength(book.sheets.length);
 expect(result.scoring.rows.map(r=>r.targets)).toEqual([[5,5],[6,6],[6,6]]);
 expect(score.values[2]![6]).toBe(10);expect(score.values[9]![6]).toBe(12);
 expect(score.values[2]![28]).toBe(2);
 expect(score.values[2]![17]).toBe(30);
 for(let row=2;row<=4;row++)expect(daily.values[row]!.slice(5,11)).toEqual(book.sheets.find(s=>s.name==='Daily')!.values[row]!.slice(5,11));
 const again=completeWorkbook({bytes:result.bytes,catalog,mapping});expect(again.ok).toBe(true);
 if(again.ok)expect(new XlsxPackage(again.bytes).sheets.find(s=>s.name==='Calculations')!.values).toEqual(score.values);
 const stage=after.sheets.find(s=>s.name==='Strategy')!;after.set(stage,13,2,'Second');after.set(stage,30,3,7);
 const changed=completeWorkbook({bytes:after.save(),catalog,mapping});expect(changed.ok).toBe(true);
 if(changed.ok)expect(changed.scoring.rows.map(r=>r.targets)).toEqual([[5,5],[7,7],[9,9]]);
 after.set(stage,13,2,'Unknown');expect(completeWorkbook({bytes:after.save(),catalog,mapping})).toMatchObject({ok:false,message:'Unknown training stage: Unknown.'});
});

it('keeps missing loads unknown and counts partially entered results separately from completely recorded exercises',()=>{
 const book=stagedFixture(),daily=book.sheets.find(s=>s.name==='Daily')!;
 book.set(daily,3,8,null);book.set(daily,4,9,null);
 const result=completeWorkbook({bytes:book.save(),catalog,mapping});expect(result.ok).toBe(true);if(!result.ok)throw new Error(result.message);
 const score=new XlsxPackage(result.bytes).sheets.find(s=>s.name==='Calculations')!;
 expect(score.values[2]![22]).toBe(0);expect(score.values[2]![21]).toBe(50);
 expect(score.values[9]![10]).toBeNull();expect(score.values[9]![12]).toBeNull();expect(score.values[3]![20]).toBeNull();
});

it('retains independently owned workout stations, accepts Rd. and uses one results cell for several prescribed rounds',()=>{
 const book=new XlsxPackage(fixture(catalog)),library=book.tables.find(t=>t.name==='ExerciseArsenal')!;
 const prepared=prepareWorkbook(catalog,{version:1,catalogRelease:catalog.release,language:'en',exercises:[{key:'pull',variantId:'pull-up',setupId:'straight-bar'}]});
 const workoutHeaders=['Workout ID','Workout name','Description','Unit','Base intensity','Weight factor (% per kg)','Set multiplier','Station count','Data status','Default rounds','Seconds per round'];
 const stationHeaders=['Workout ID','Station','Exercise','Work seconds','Rest seconds','Base intensity','Work share','Contribution','Exercise ID','Library row','Data status'];
 for(let row=1;row<=8;row++)for(let col=14;col<=36;col++)book.set(library.sheet,row,col,null);
 const workouts=createTable(book,library.sheet,'FixedWorkouts',14,2,workoutHeaders),stations=createTable(book,library.sheet,'FixedWorkoutStations',26,2,stationHeaders);
 const exercise=prepared.exercises[0]!;
 writeOwnedWorkout(book,library,{id:'alpha',name:'Morning',stations:[{exercise,work:20,rest:10}]},'de',stations);
 book.set(workouts.sheet,3,16,'Keep my description');book.set(workouts.sheet,3,23,3);
 writeOwnedWorkout(book,library,{id:'beta',name:'Evening',stations:[{exercise,work:40,rest:20}]},'de',stations);
 expect(stations.sheet.values[2]![26]).toBe('alpha');expect(stations.sheet.values[3]![26]).toBe('beta');
 expect(workouts.sheet.values[2]![24]).toBe(30);expect(workouts.sheet.values[3]![24]).toBe(60);
 expect(workouts.sheet.values[2]![16]).toBe('Keep my description');expect(workouts.sheet.values[2]![23]).toBe(3);
 const daily=book.sheets.find(s=>s.name==='Daily')!;
 book.set(daily,1,12,'Workout');book.set(daily,2,12,'Rounds');book.set(daily,3,12,2);
 book.set(daily,3,2,'A) Pull-up: 2 x 5\nEvening: 3 Rd.');
 const result=completeWorkbook({bytes:book.save(),catalog,mapping});expect(result.ok).toBe(true);if(!result.ok)throw new Error(result.message);
 expect(result.scoring.rows.find(row=>row.exerciseId==='beta')).toMatchObject({targets:[3],unit:'rounds'});
 const scoring=new XlsxPackage(result.bytes).sheets.find(s=>s.name==='Scoring')!;
 expect(scoring.values[3]![7]).toBe(2);expect(scoring.values[3]![8]).toBeCloseTo(66.7);
});

it('keeps the live calculation graph in staged workbooks through browser and scoring-only preparation',()=>{
 const book=stagedFixture();
 writeScoring(book);
 const scoring=book.sheets.find(sheet=>sheet.name==='Calculations')!;
 const strategy=book.sheets.find(sheet=>sheet.name==='Strategy')!;
 book.set(scoring,2,30,'Exercise row');
 book.set(scoring,3,30,22,'=MATCH("First",TrainingVariants,0)+2');
 book.set(strategy,12,6,strategy.values[11]![6]!,`="A) Pull-up: 2 x "&'Calculations'!F3`);
 const formulaMap=(input:XlsxPackage)=>input.sheets.flatMap(sheet=>(sheet.formulas??[]).flatMap((row,r)=>row.flatMap((formula,c)=>formula?[`${sheet.name}/${r}/${c}/${formula}`]:[])));
 const formulas=formulaMap(book);
 const tableRanges=book.tables.map(table=>[table.name,table.ref]);
 const daily=book.sheets.find(sheet=>sheet.name==='Daily')!;
 const recordings=daily.values.slice(2).map(row=>row.slice(5,11));
 for(const browser of [false,true]){
  const copy=new XlsxPackage(book.save());
  const result=browser?completeWorkbook({bytes:copy.save(),catalog,mapping}):{ok:true,bytes:(writeScoring(copy),copy.save())};
  expect(result.ok).toBe(true);if(!result.ok)throw new Error('Preparation failed');
  const after=new XlsxPackage(result.bytes);
  expect(formulaMap(after)).toEqual(formulas);
  expect(after.tables.map(table=>[table.name,table.ref])).toEqual(tableRanges);
  expect(after.sheets.find(sheet=>sheet.name==='Daily')!.values.slice(2).map(row=>row.slice(5,11))).toEqual(recordings);
  expect(elements(after.read('xl/workbook.xml'),'calcPr')[0]!.getAttribute('fullCalcOnLoad')).toBe('1');
 }
});

it('resolves equipment from the setup, counts duplicate devices and preserves custom loads on refresh', () => {
  const request = {version: 1, catalogRelease: catalog.release, language: 'en', exercises: [
    {key:'pull', variantId:'pull-up',setupId:'straight-bar-band-assisted'},
    {key:'snatch',variantId:'double-kettlebell-snatch',setupId:'two-kettlebells'},
  ]};
  const prepared = prepareWorkbook(catalog, request);
  expect(prepared.ok).toBe(true);
  const book = new XlsxPackage(generateWorkbook(prepared));
  const table = book.tables[0]!;
  table.headers.push('Required equipment');
  const sheet = table.sheet;
  ['Equipment','Min kg','Max kg','Equipment ID','Notes'].forEach((value,i)=>book.set(sheet, 10, i, value));
  ['Weight vest', 6, 10, null, 'My note'].forEach((value,i)=>book.set(sheet,11,i,value));
  book.set(sheet,12,0,'My own gear');
  book.set(sheet,12,3,'home-rig');
  for (let pass=0;pass<2;pass++) {
    completeLibrary(book,catalog,undefined,undefined);
    expect(sheet.values[2]![12]).toBe(pass ? 'My bar, Resistance band' : 'Straight bar, Resistance band');
    book.set(sheet,13,0,'My bar');
    expect(sheet.values[3]![12]).toBe('Kettlebell (2×)');
    expect(sheet.values[10]!.slice(0,5)).toEqual(['Weight vest',6,10,'catalog:weighted-vest','My note']);
    expect(sheet.values[11]![0]).toBe('My own gear');
    expect(sheet.values[11]![3]).toBe('home-rig');
    expect(sheet.values.slice(12).map(row=>row[3])).toEqual(['catalog:straight-bar','catalog:resistance-band','catalog:kettlebell']);
    if (!pass) book.set(sheet,13,3,'straight-bar');
  }
});

it('refreshes the legacy jumping muscle-up key to a straight bar and retains its alias', () => {
  const prepared = prepareWorkbook(catalog, {version: 1, catalogRelease: catalog.release, language: 'de',
    exercises: [{key:'jump', variantId:'muscle-up-jumping', setupId:'straight-bar'}]});
  const book = new XlsxPackage(generateWorkbook(prepared));
  const table = book.tables[0]!;
  table.headers.push('Required equipment');
  const old = 'catalog:muscle-up-jumping|apparatus-unspecified';
  const key = 'catalog:muscle-up-jumping|straight-bar';
  book.set(table.sheet, 3, 2, old);
  for (let pass = 0; pass < 2; pass++) {
    completeLibrary(book, catalog, undefined, undefined);
    expect(table.sheet.values[2]![2]).toBe(key);
    expect(table.sheet.values[2]![12]).toBe('straight-bar');
    expect(book.info.aliases[key]).toContain(old);
  }
});

it.each([
  ['no-equipment', 'ground-level-bar', 'ground-level-bar'],
  ['band-assisted', 'ground-level-bar-band-assisted', 'ground-level-bar, resistance-band'],
])('refreshes the %s glute-ham raise with a foot anchor', (previous, setupId, equipment) => {
  const variantId = 'glute-ham-raise-natural';
  const prepared = prepareWorkbook(catalog, {version: 1, catalogRelease: catalog.release, language: 'en',
    exercises: [{key:'curl', variantId, setupId}]});
  const book = new XlsxPackage(generateWorkbook(prepared));
  const table = book.tables[0]!;
  table.headers.push('Required equipment');
  const old = `catalog:${variantId}|${previous}`;
  const key = `catalog:${variantId}|${setupId}`;
  book.set(table.sheet, 3, 2, old);
  for (let pass = 0; pass < 2; pass++) {
    completeLibrary(book, catalog, undefined, undefined);
    expect(table.sheet.values[2]![2]).toBe(key);
    expect(table.sheet.values[2]![12]).toBe(equipment);
    expect(book.info.aliases[key]).toContain(old);
  }
});

it("keeps a valid Calc range across blank rows and repairs a missing end column", () => {
  const book = new XlsxPackage(fixture(catalog));
  const sheet = book.sheets[0]!;
  const dimension = elements(sheet.doc, "dimension")[0] ??
    add(sheet.doc.documentElement!, "dimension", {});
  const row = sheet.values.length + 3;
  const col = Math.max(...sheet.values.map(cells => cells.length)) + 1;
  book.set(sheet, row, col, "Final target");
  for (const ref of ["A1:A1", "A1:62"]) {
    dimension.setAttribute("ref", ref);
    const saved = new XlsxPackage(book.save());
    expect(elements(saved.sheets[0]!.doc, "dimension")[0]!.getAttribute("ref"))
      .toBe("A1:" + column(col) + row);
    expect(new XlsxPackage(saved.save()).sheets[0]!.values[row - 1]![col]).toBe("Final target");
  }
});
