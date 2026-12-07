import {readFile} from 'node:fs/promises';
import {expect, it} from 'vitest';
import {consumerCases} from '../lib/workbook/consumer-cases.ts';
import type {WorkbookCatalog} from '../lib/audit/workbook-coverage.ts';
import contract from '../contracts/library-v1.json' with {type: 'json'};
import fixtures from '../contracts/library-v1-cases.json' with {type: 'json'};

it('keeps checked-in public consumer cases aligned with real exporter output', async () => {
 const snapshot = JSON.parse(await readFile('releases/0.4.0/catalog.json', 'utf8')) as WorkbookCatalog;
 expect(consumerCases(snapshot)).toEqual(fixtures);
 expect(fixtures.version).toBe(contract.version);
 for (const fixture of fixtures.cases) for (const row of fixture.rows) expect(String(row[2]).startsWith(contract.idPrefix)).toBe(true);
});
