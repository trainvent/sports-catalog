import { testEnv as env } from './test-env.ts';
import { vi } from 'vitest';

export interface MockIssue {
  number: number;
  html_url: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
  pull_request?: object;
}

export type CreateBehaviour = 'ok' | 'timeout-after-create' | 'error-500' | 'reject-422';

/**
 * Stands in for hCaptcha siteverify (single-use proofs), the GitHub REST API
 * (installation tokens, issue creation, paginated listing) and Access certs.
 */
export class MockServices {
  usedProofs = new Set<string>();
  siteverifyCalls = 0;
  siteverifyBodies: URLSearchParams[] = [];
  captchaDown = false;
  issues: MockIssue[] = [];
  createCalls = 0;
  createBehaviour: CreateBehaviour[] = [];
  listPageSize = 2;
  listCalls = 0;
  tokenRequests: unknown[] = [];

  addForeignIssues(count: number, extra: Partial<MockIssue> = {}): void {
    for (let i = 0; i < count; i++) this.recordIssue(`Unrelated ${i}`, `Some other issue ${i}`, extra);
  }

  private recordIssue(title: string, body: string, extra: Partial<MockIssue> = {}): MockIssue {
    const number = this.issues.length + 1;
    const at = new Date().toISOString();
    const issue = { number, html_url: `https://github.com/${env.TRIAGE_REPO}/issues/${number}`, title, body, created_at: at, updated_at: at, ...extra };
    this.issues.push(issue);
    return issue;
  }

  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.hostname === 'api.hcaptcha.com') return this.siteverify(request);
    if (url.hostname === 'api.github.com') return this.github(request, url);
    if (url.hostname === env.ACCESS_TEAM_DOMAIN && url.pathname === '/cdn-cgi/access/certs') {
      const jwk = { ...JSON.parse(env.TEST_ACCESS_PUBLIC_JWK), kid: 'test', alg: 'RS256', use: 'sig' };
      return Response.json({ keys: [jwk] });
    }
    throw new Error(`Unexpected outbound request to ${url}`);
  };

  private async siteverify(request: Request): Promise<Response> {
    this.siteverifyCalls++;
    if (this.captchaDown) return new Response('down', { status: 503 });
    const form = new URLSearchParams(await request.text());
    this.siteverifyBodies.push(form);
    const proof = form.get('response') ?? '';
    const ok = proof.startsWith('valid-') && !this.usedProofs.has(proof) && form.get('sitekey') === env.HCAPTCHA_SITEKEY && form.get('secret') === env.HCAPTCHA_SECRET;
    if (proof.startsWith('valid-')) this.usedProofs.add(proof);
    return Response.json(ok ? { success: true } : { success: false, 'error-codes': ['invalid-or-already-seen-response'] });
  }

  private async github(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;
    if (path === `/app/installations/${env.GITHUB_INSTALLATION_ID}/access_tokens` && request.method === 'POST') {
      this.tokenRequests.push(await request.json());
      return Response.json({ token: 'ghs_test', expires_at: new Date(Date.now() + 3600_000).toISOString() }, { status: 201 });
    }
    if (request.headers.get('Authorization') !== 'Bearer ghs_test') return new Response('bad credentials', { status: 401 });
    if (path === `/repos/${env.TRIAGE_REPO}/issues` && request.method === 'POST') {
      this.createCalls++;
      const behaviour = this.createBehaviour.shift() ?? 'ok';
      if (behaviour === 'reject-422') return Response.json({ message: 'Validation Failed' }, { status: 422 });
      const { title, body } = (await request.json()) as { title: string; body: string };
      if (behaviour === 'error-500') return new Response('oops', { status: 500 });
      const issue = this.recordIssue(title, body);
      if (behaviour === 'timeout-after-create') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      return Response.json(issue, { status: 201 });
    }
    if (path === `/repos/${env.TRIAGE_REPO}/issues` && request.method === 'GET') {
      this.listCalls++;
      if (url.searchParams.get('state') !== 'all') throw new Error('reconciliation must list state=all');
      const page = Number(url.searchParams.get('page') ?? '1');
      const slice = this.issues.slice((page - 1) * this.listPageSize, page * this.listPageSize);
      const headers = new Headers();
      if (page * this.listPageSize < this.issues.length) {
        const next = new URL(url);
        next.searchParams.set('page', String(page + 1));
        headers.set('Link', `<${next}>; rel="next"`);
      }
      return Response.json(slice, { headers });
    }
    const single = path.match(new RegExp(`^/repos/${env.TRIAGE_REPO}/issues/(\\d+)$`));
    if (single && request.method === 'GET') {
      const issue = this.issues.find((i) => i.number === Number(single[1]));
      return issue ? Response.json(issue) : new Response('not found', { status: 404 });
    }
    throw new Error(`Unexpected GitHub request ${request.method} ${path}`);
  }
}

export function installMocks(): MockServices {
  const services = new MockServices();
  vi.stubGlobal('fetch', services.fetch);
  return services;
}
