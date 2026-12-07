import {readFile, writeFile} from 'node:fs/promises';
import {consumerCases} from '../lib/workbook/consumer-cases.ts';
import type {WorkbookCatalog} from '../lib/audit/workbook-coverage.ts';

const path = 'contracts/library-v1-cases.json';
const snapshot = JSON.parse(await readFile('releases/0.4.0/catalog.json', 'utf8')) as WorkbookCatalog;
const text = JSON.stringify(consumerCases(snapshot), null, 2) + '\n';
if (process.argv.includes('--check')) {
 if (await readFile(path, 'utf8') !== text) throw new Error('Library exporter examples drifted. Review the consumer contract before regenerating its cases.');
 console.log('Library consumer cases match the exporter.');
} else {
 await writeFile(path, text);
 console.log(path);
}
