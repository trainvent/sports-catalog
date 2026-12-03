export interface Env {
  ASSETS: Fetcher;
  REQUESTS: DurableObjectNamespace;
  QUEUE: DurableObjectNamespace;
  REQUEST_LIMITER?: RateLimit;
  ALERT_EMAIL?: SendEmail;
  ROUTING_PROBE?: string;
}
