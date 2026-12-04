export interface Env {
  ASSETS: Fetcher;
  REQUESTS: DurableObjectNamespace<import('./intake/request-intent.ts').RequestIntent>;
  QUEUE: DurableObjectNamespace<import('./intake/request-queue.ts').RequestQueue>;
  REQUEST_LIMITER: RateLimit;
  ALERT_EMAIL?: SendEmail;
  ROUTING_PROBE?: string;

  PUBLIC_ORIGIN: string;
  ALLOWED_ORIGINS: string;
  ADMIN_HOST: string;
  HCAPTCHA_SITEKEY: string;
  HCAPTCHA_SECRET?: string;
  HCAPTCHA_VERIFY_URL: string;
  GITHUB_API_URL: string;
  GITHUB_APP_ID: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  TRIAGE_REPO: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ADMIN_EMAILS?: string;
  ALERT_FROM: string;
  ALERT_TO: string;
}
