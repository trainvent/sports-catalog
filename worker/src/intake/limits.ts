const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const MAX_BODY_BYTES = 16 * 1024;
export const MIN_TEXT_LENGTH = 10;
export const MAX_TEXT_LENGTH = 4000;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_CAPTCHA_LENGTH = 8192;
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
export const ENTRY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_ENTRY_ID_LENGTH = 120;

export const RETENTION_MS = 30 * DAY;
export const EXPIRY_WARNING_MS = 7 * DAY;
/** Read-only reconciliation after an uncertain creation; then the maintainer is alerted. */
export const RECONCILE_DELAYS_MS = [2 * MINUTE, 10 * MINUTE, HOUR, 6 * HOUR, DAY];
/** Overlap for the issue list `since` window, covering clock skew. */
export const RECONCILE_OVERLAP_MS = 10 * MINUTE;
export const RECONCILE_MAX_PAGES = 100;
/** Retries after a definite (not created) GitHub rejection. */
export const DELIVERY_RETRY_DELAYS_MS = [MINUTE, 15 * MINUTE, 2 * HOUR];
export const ALERT_RETRY_DELAYS_MS = [5 * MINUTE, HOUR, 6 * HOUR];

export const HCAPTCHA_TIMEOUT_MS = 8000;
export const GITHUB_TIMEOUT_MS = 10_000;
export const RATE_LIMIT_RETRY_AFTER_SECONDS = 60;
