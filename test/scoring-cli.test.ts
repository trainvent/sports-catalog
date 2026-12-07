import { afterEach, expect, it } from 'vitest';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const folders:string[]=[];
const run=(...args:string[])=>spawnSync(process.execPath,['scripts/fill-scoring.ts',...args,'--json'],{encoding:'utf8'});
afterEach(async()=>{for(const folder of folders.splice(0))await rm(folder,{recursive:true,force:true});});
it('refuses existing outputs and the input path before starting workbook processing',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'scoring-cli-'));folders.push(folder);
 const input=join(folder,'input.xlsx'),output=join(folder,'output.xlsx');
 await writeFile(input,'input sentinel');await writeFile(output,'output sentinel');
 expect(run('--workbook',input,'--output',input).status).toBe(1);
 expect(run('--workbook',input,'--output',output).status).toBe(1);
 expect(await readFile(input,'utf8')).toBe('input sentinel');expect(await readFile(output,'utf8')).toBe('output sentinel');
});
it('does not expose malformed workbook contents or create partial outputs',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'scoring-cli-'));folders.push(folder);
 const input=join(folder,'input.xlsx'),output=join(folder,'output.xlsx');
 const privateText='never-log-personal-notes-from-broken-input';await writeFile(input,privateText);
 const result=run('--workbook',input,'--output',output);
 expect(result.status).toBe(1);expect(result.stdout+result.stderr).not.toContain(privateText);
 expect(JSON.parse(result.stdout)).toMatchObject({ok:false});await expect(readFile(output)).rejects.toMatchObject({code:'ENOENT'});
});
