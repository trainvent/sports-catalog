import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import {
  DATA_RELEASE,
  HCAPTCHA_SITEKEY,
  HCAPTCHA_TEST_SITEKEY,
  OPERATOR,
  PUBLIC_REPOSITORY_URL,
} from '../lib/config.ts';
import { listReleases } from '../lib/export/releases.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { uiTranslationDigest } from '../lib/model/ui-digest.ts';

const PLACEHOLDER_OWNER = '/OWNER/';
const REQUIRED_VARS = [
  'HCAPTCHA_SITEKEY',
  'GITHUB_APP_ID',
  'GITHUB_INSTALLATION_ID',
  'TRIAGE_REPO',
  'ACCESS_TEAM_DOMAIN',
  'ACCESS_AUD',
  'ALERT_FROM',
  'ALERT_TO',
];
const MANUAL = [
  'Secrets set in Cloudflare: HCAPTCHA_SECRET, GITHUB_APP_PRIVATE_KEY, ADMIN_EMAILS (wrangler secret list).',
  'Cloudflare Access application protects trnvnt.com/api/admin* for the admin allowlist.',
  'Email Routing enabled on trnvnt.com and the ALERT_TO address verified as a destination.',
];

const { values: { tag } } = parseArgs({ options: { tag: { type: 'string' } } });
const blockers: string[] = [];

if (PUBLIC_REPOSITORY_URL.includes(PLACEHOLDER_OWNER)) blockers.push(`Public repository URL is a placeholder (${PUBLIC_REPOSITORY_URL}).`);
if (OPERATOR === null) blockers.push('Operator details for the imprint are missing (OPERATOR in lib/config.ts).');
if (HCAPTCHA_SITEKEY === HCAPTCHA_TEST_SITEKEY) blockers.push('The site uses the hCaptcha test sitekey.');
for (const locale of ['de', 'en']) {
  const privacy = await readFile(`site/src/legal/privacy.${locale}.md`, 'utf8');
  if (!/^reviewed: true$/m.test(privacy)) blockers.push(`Privacy text (${locale}) is not marked reviewed in site/src/legal/privacy.${locale}.md.`);
}

// wrangler.jsonc carries full-line comments only.
const wrangler = JSON.parse((await readFile('wrangler.jsonc', 'utf8')).replace(/^\s*\/\/.*$/gm, '')) as { vars: Record<string, string> };
const empty = REQUIRED_VARS.filter((name) => !wrangler.vars[name]);
if (empty.length) blockers.push(`Production Worker vars are empty: ${empty.join(', ')}.`);
if (wrangler.vars.HCAPTCHA_SITEKEY && wrangler.vars.HCAPTCHA_SITEKEY !== HCAPTCHA_SITEKEY) {
  blockers.push('The Worker and site use different hCaptcha sitekeys.');
}

const catalog = await loadCatalog();
const approvedNames = new Set(
  catalog.review.batches.filter((b) => b.status === 'approved').flatMap((b) => b.entries.filter((e) => e.field === 'name').map((e) => e.target)),
);
const unapproved = catalog.review.coreSet.map((c) => c.target).filter((target) => !approvedNames.has(target));
if (unapproved.length) blockers.push(`Core German names awaiting review (${unapproved.length}): ${unapproved.join(', ')}.`);

const digest = await uiTranslationDigest('.', catalog.vocabulary);
const ui = catalog.review.batches.filter((b) => b.kind === 'ui' && b.status === 'approved');
if (!ui.some((b) => b.uiDictionarySha256 === digest)) {
  blockers.push(`German interface text is not approved in its current form (digest ${digest.slice(0, 12)}…).`);
}

const releases = await listReleases();
if (!releases.includes(DATA_RELEASE)) blockers.push(`Release ${DATA_RELEASE} has not been cut (npm run release:cut).`);
if (tag !== undefined) {
  if (tag !== `v${DATA_RELEASE}`) blockers.push(`Expected GitHub release tag v${DATA_RELEASE}, received ${tag}.`);
  if (releases.at(-1) !== DATA_RELEASE) blockers.push('Only the newest catalogue snapshot can be deployed.');
}

console.log(blockers.length ? `Launch blockers (${blockers.length}):` : 'No launch blockers found in the repository.');
for (const blocker of blockers) console.log(`  ✗ ${blocker}`);
console.log('Check by hand:');
for (const item of MANUAL) console.log(`  · ${item}`);
process.exitCode = blockers.length ? 1 : 0;
