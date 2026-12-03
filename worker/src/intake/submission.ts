import {
  ENTRY_ID_PATTERN,
  IDEMPOTENCY_KEY_PATTERN,
  MAX_CAPTCHA_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_ENTRY_ID_LENGTH,
  MAX_TEXT_LENGTH,
  MIN_TEXT_LENGTH,
} from './limits.ts';

export const REQUEST_KINDS = ['exercise', 'correction', 'feature'] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];
const LANGUAGES = ['en', 'de'] as const;

/** The logical submission; the CAPTCHA response and idempotency key are not part of it. */
export interface Submission {
  kind: RequestKind;
  entryId: string | null;
  text: string;
  email: string | null;
  language: (typeof LANGUAGES)[number];
}

export interface ParsedRequest {
  submission: Submission;
  captcha: string;
  idempotencyKey: string;
}

export type ParseResult = { ok: true; value: ParsedRequest } | { ok: false; field: string; message: string };

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;

function fail(field: string, message: string): ParseResult {
  return { ok: false, field, message };
}

export function parseRequest(input: unknown): ParseResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return fail('body', 'Expected a JSON object.');
  const body = input as Record<string, unknown>;
  const allowed = new Set(['kind', 'entryId', 'text', 'email', 'language', 'captcha', 'idempotencyKey']);
  for (const key of Object.keys(body)) if (!allowed.has(key)) return fail(key, 'Unknown field.');

  if (!REQUEST_KINDS.includes(body.kind as RequestKind)) return fail('kind', 'Choose exercise, correction or feature.');
  const kind = body.kind as RequestKind;

  let entryId: string | null = null;
  if (body.entryId !== undefined && body.entryId !== null && body.entryId !== '') {
    if (typeof body.entryId !== 'string' || body.entryId.length > MAX_ENTRY_ID_LENGTH || !ENTRY_ID_PATTERN.test(body.entryId)) {
      return fail('entryId', 'Not a catalogue ID.');
    }
    entryId = body.entryId;
  }

  if (typeof body.text !== 'string') return fail('text', 'Describe the request.');
  const text = body.text.replace(/\r\n?/g, '\n').trim();
  if (text.length < MIN_TEXT_LENGTH || text.length > MAX_TEXT_LENGTH) {
    return fail('text', `Use ${MIN_TEXT_LENGTH}–${MAX_TEXT_LENGTH} characters.`);
  }

  let email: string | null = null;
  if (body.email !== undefined && body.email !== null && body.email !== '') {
    if (typeof body.email !== 'string') return fail('email', 'Not an email address.');
    const trimmed = body.email.trim();
    if (trimmed.length > MAX_EMAIL_LENGTH || !EMAIL.test(trimmed)) return fail('email', 'Not an email address.');
    email = trimmed.toLowerCase();
  }

  const language = (body.language ?? 'en') as Submission['language'];
  if (!LANGUAGES.includes(language)) return fail('language', 'Unsupported language.');

  if (typeof body.captcha !== 'string' || !body.captcha || body.captcha.length > MAX_CAPTCHA_LENGTH) {
    return fail('captcha', 'Complete the CAPTCHA.');
  }
  if (typeof body.idempotencyKey !== 'string' || !IDEMPOTENCY_KEY_PATTERN.test(body.idempotencyKey)) {
    return fail('idempotencyKey', 'Missing request key.');
  }
  return { ok: true, value: { submission: { kind, entryId, text, email, language }, captcha: body.captcha, idempotencyKey: body.idempotencyKey } };
}

/** SHA-256 of the canonical logical submission, including contact details. */
export async function contentHash(s: Submission): Promise<string> {
  const canonical = JSON.stringify([s.kind, s.entryId, s.text, s.email, s.language]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function markerFor(reference: string): string {
  return `<!-- sports-catalog-request:${reference} -->`;
}

const TITLE_LENGTH = 72;
const KIND_LABEL: Record<RequestKind, string> = { exercise: 'New exercise', correction: 'Correction', feature: 'Feature request' };

export function issueTitle(s: Submission): string {
  const subject = s.entryId ?? s.text.split('\n')[0]!;
  const title = `[${KIND_LABEL[s.kind]}] ${subject}`;
  return title.length > TITLE_LENGTH ? `${title.slice(0, TITLE_LENGTH - 1)}…` : title;
}

/** Proposal text and the opaque marker only; the reply email stays in private operational state. */
export function issueBody(s: Submission, reference: string): string {
  const quoted = s.text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
  return [
    `**Kind:** ${KIND_LABEL[s.kind]}`,
    `**Entry:** ${s.entryId ? `\`${s.entryId}\`` : '—'}`,
    `**Language:** ${s.language}`,
    `**Reply email provided:** ${s.email ? 'yes (see the admin tool within 30 days)' : 'no'}`,
    '',
    '### Proposal',
    quoted,
    '',
    '---',
    `Request reference: \`${reference}\``,
    markerFor(reference),
    '',
  ].join('\n');
}
