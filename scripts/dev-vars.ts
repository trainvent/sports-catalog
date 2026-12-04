/**
 * Local secrets live in Bitwarden, not in files that get copied around.
 * `pull` writes .dev.vars from .dev.vars.example plus the hidden fields of the
 * Bitwarden item; `store` saves every value in .dev.vars that differs from the
 * example into that item. Needs an unlocked vault (BW_SESSION).
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const ITEM_NAME = 'sports-catalog .dev.vars';
const EXAMPLE_FILE = '.dev.vars.example';
const TARGET_FILE = '.dev.vars';
const BW_COMMANDS: [string, string[]][] = [
  ['bw', []],
  ['flatpak', ['run', '--command=bw', 'com.bitwarden.desktop']],
];
const HIDDEN_FIELD = 1;
const SECURE_NOTE = 2;

interface Field {
  name: string;
  value: string;
  type: number;
}
interface Item {
  id: string;
  name: string;
  fields?: Field[];
  [key: string]: unknown;
}

function bw(args: string[], input?: string): string {
  for (const [command, prefix] of BW_COMMANDS) {
    try {
      return execFileSync(command, [...prefix, ...args], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  throw new Error('Bitwarden CLI not found. Install it or the Bitwarden desktop Flatpak.');
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64');

function findItem(): Item | undefined {
  const items: Item[] = JSON.parse(bw(['list', 'items', '--search', ITEM_NAME]));
  return items.find((i) => i.name === ITEM_NAME);
}

/** Parses KEY=value lines; a value in double quotes may span several lines. */
function parse(text: string): Map<string, string> {
  const values = new Map<string, string>();
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(lines[i] ?? '');
    if (!match) continue;
    let value = match[2] ?? '';
    if (value.startsWith('"')) {
      while (!value.slice(1).endsWith('"') && i + 1 < lines.length) value += '\n' + lines[++i];
      value = value.slice(1, -1);
    }
    values.set(match[1]!, value);
  }
  return values;
}

const line = (key: string, value: string) => `${key}=${/[\s"#]/.test(value) ? `"${value}"` : value}`;

function pull() {
  const item = findItem();
  if (!item) throw new Error(`No Bitwarden item "${ITEM_NAME}". Run "npm run dev-vars -- store" on a machine that has .dev.vars.`);
  const fields = new Map((item.fields ?? []).map((f) => [f.name, f.value]));
  const output = readFileSync(EXAMPLE_FILE, 'utf8')
    .split('\n')
    .map((text) => {
      const key = /^#?\s*([A-Z][A-Z0-9_]*)=/.exec(text)?.[1];
      if (!key || !fields.has(key)) return text;
      const value = fields.get(key)!;
      fields.delete(key);
      return line(key, value);
    });
  for (const [key, value] of fields) output.push(line(key, value));
  writeFileSync(TARGET_FILE, output.join('\n'), { mode: 0o600 });
  chmodSync(TARGET_FILE, 0o600);
  console.log(`Wrote ${TARGET_FILE} with ${item.fields?.length ?? 0} values from Bitwarden.`);
}

function store() {
  if (!existsSync(TARGET_FILE)) throw new Error(`${TARGET_FILE} not found.`);
  const example = parse(readFileSync(EXAMPLE_FILE, 'utf8'));
  const fields: Field[] = [...parse(readFileSync(TARGET_FILE, 'utf8'))]
    .filter(([key, value]) => example.get(key) !== value)
    .map(([name, value]) => ({ name, value, type: HIDDEN_FIELD }));
  const existing = findItem();
  if (existing) bw(['edit', 'item', existing.id], encode({ ...existing, fields }));
  else bw(['create', 'item'], encode({ type: SECURE_NOTE, name: ITEM_NAME, notes: 'Local secrets for sports-catalog. npm run dev-vars writes .dev.vars from these fields.', secureNote: { type: 0 }, fields }));
  console.log(`Stored ${fields.map((f) => f.name).join(', ')} in Bitwarden item "${ITEM_NAME}".`);
}

const command = process.argv[2] ?? 'pull';
if (command === 'pull') pull();
else if (command === 'store') store();
else throw new Error('Usage: dev-vars.ts [pull|store]');
