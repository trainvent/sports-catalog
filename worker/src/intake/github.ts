import { importPKCS8, SignJWT } from 'jose';
import type { Env } from '../env.ts';
import { now } from './clock.ts';
import { GITHUB_TIMEOUT_MS, RECONCILE_MAX_PAGES } from './limits.ts';

const API_VERSION = '2022-11-28';
const USER_AGENT = 'sports-catalog-intake';

export interface IssueRef {
  number: number;
  url: string;
}

/** Created; rejected (certainly not created, safe to retry); unknown (may exist: reconcile, never re-POST). */
export type CreateOutcome =
  | { kind: 'created'; issue: IssueRef }
  | { kind: 'rejected'; reason: string }
  | { kind: 'unknown'; reason: string };

export type FindOutcome = { kind: 'found'; issue: IssueRef } | { kind: 'absent' } | { kind: 'inconclusive'; reason: string };

let cachedToken: { token: string; expiresAt: number; key: string } | undefined;

export function githubConfigured(env: Env): boolean {
  return Boolean(env.GITHUB_APP_ID && env.GITHUB_INSTALLATION_ID && env.GITHUB_APP_PRIVATE_KEY && env.TRIAGE_REPO);
}

export function resetGithubTokenCache(): void {
  cachedToken = undefined;
}

function headers(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': API_VERSION,
    'User-Agent': USER_AGENT,
  };
}

/** Installation token restricted to the triage repository with Issues write. */
async function installationToken(env: Env): Promise<string> {
  const key = `${env.GITHUB_APP_ID}/${env.GITHUB_INSTALLATION_ID}/${env.TRIAGE_REPO}`;
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt - 60_000 > now()) return cachedToken.token;
  const issuedAt = Math.floor(now() / 1000) - 30;
  const signingKey = await importPKCS8(env.GITHUB_APP_PRIVATE_KEY!, 'RS256');
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(env.GITHUB_APP_ID)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + 540)
    .sign(signingKey);
  const repo = env.TRIAGE_REPO.split('/')[1]!;
  const res = await fetch(`${env.GITHUB_API_URL}/app/installations/${env.GITHUB_INSTALLATION_ID}/access_tokens`, {
    method: 'POST',
    headers: { ...headers(jwt), 'Content-Type': 'application/json' },
    body: JSON.stringify({ repositories: [repo], permissions: { issues: 'write' } }),
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  });
  if (res.status !== 201) throw new Error(`installation token request failed with ${res.status}`);
  const body = (await res.json()) as { token: string; expires_at: string };
  cachedToken = { token: body.token, expiresAt: Date.parse(body.expires_at), key };
  return body.token;
}

export async function createIssue(env: Env, title: string, body: string): Promise<CreateOutcome> {
  let token: string;
  try {
    token = await installationToken(env);
  } catch (error) {
    // No creation request was sent.
    return { kind: 'rejected', reason: `auth: ${(error as Error).message}` };
  }
  let res: Response;
  try {
    res = await fetch(`${env.GITHUB_API_URL}/repos/${env.TRIAGE_REPO}/issues`, {
      method: 'POST',
      headers: { ...headers(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body }),
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
  } catch (error) {
    return { kind: 'unknown', reason: (error as Error).name === 'TimeoutError' ? 'timeout' : 'network' };
  }
  if (res.status === 201) {
    const issue = (await res.json().catch(() => null)) as { number?: number; html_url?: string } | null;
    if (typeof issue?.number === 'number') return { kind: 'created', issue: { number: issue.number, url: issue.html_url ?? '' } };
    return { kind: 'unknown', reason: 'created-unreadable' };
  }
  if (res.status >= 500 || res.status === 408) return { kind: 'unknown', reason: `http-${res.status}` };
  return { kind: 'rejected', reason: `http-${res.status}` };
}

function nextLink(link: string | null): string | undefined {
  return link
    ?.split(',')
    .map((part) => part.match(/<([^>]+)>;\s*rel="next"/))
    .find(Boolean)?.[1];
}

/**
 * Complete, paginated scan of the normal issue list (state=all) from an
 * overlapping `since`; pull requests are excluded. Only an exact marker match counts.
 */
export async function findIssueByMarker(env: Env, marker: string, since: number): Promise<FindOutcome> {
  let token: string;
  try {
    token = await installationToken(env);
  } catch (error) {
    return { kind: 'inconclusive', reason: `auth: ${(error as Error).message}` };
  }
  const params = new URLSearchParams({ state: 'all', since: new Date(since).toISOString(), per_page: '100', sort: 'created', direction: 'asc' });
  let url: string | undefined = `${env.GITHUB_API_URL}/repos/${env.TRIAGE_REPO}/issues?${params}`;
  for (let page = 0; url; page++) {
    if (page >= RECONCILE_MAX_PAGES) return { kind: 'inconclusive', reason: 'page-limit' };
    let res: Response;
    try {
      res = await fetch(url, { headers: headers(token), signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) });
    } catch {
      return { kind: 'inconclusive', reason: 'network' };
    }
    if (res.status !== 200) return { kind: 'inconclusive', reason: `http-${res.status}` };
    const issues = (await res.json()) as { number: number; html_url: string; body?: string | null; pull_request?: unknown }[];
    const hit = issues.find((i) => !i.pull_request && (i.body ?? '').includes(marker));
    if (hit) return { kind: 'found', issue: { number: hit.number, url: hit.html_url } };
    url = nextLink(res.headers.get('Link'));
  }
  return { kind: 'absent' };
}

/** Verifies that a maintainer-supplied issue really carries this request's marker. */
export async function getIssueWithMarker(env: Env, number: number, marker: string): Promise<FindOutcome> {
  let token: string;
  try {
    token = await installationToken(env);
  } catch (error) {
    return { kind: 'inconclusive', reason: `auth: ${(error as Error).message}` };
  }
  let res: Response;
  try {
    res = await fetch(`${env.GITHUB_API_URL}/repos/${env.TRIAGE_REPO}/issues/${number}`, { headers: headers(token), signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) });
  } catch {
    return { kind: 'inconclusive', reason: 'network' };
  }
  if (res.status === 404) return { kind: 'absent' };
  if (res.status !== 200) return { kind: 'inconclusive', reason: `http-${res.status}` };
  const issue = (await res.json()) as { number: number; html_url: string; body?: string | null; pull_request?: unknown };
  if (issue.pull_request || !(issue.body ?? '').includes(marker)) return { kind: 'absent' };
  return { kind: 'found', issue: { number: issue.number, url: issue.html_url } };
}
