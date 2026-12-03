import type { Env } from '../env.ts';

export type AlertReason = 'unresolved-delivery' | 'approaching-expiry';

export interface Alert {
  reference: string;
  reason: AlertReason;
}

export type AlertSender = (env: Env, alert: Alert) => Promise<void>;

const REASON_TEXT: Record<AlertReason, string> = {
  'unresolved-delivery': 'Delivery to private triage is unresolved and needs maintainer review.',
  'approaching-expiry': 'This unresolved request expires in seven days.',
};

/** Contains only the opaque reference, reason and the Access-protected admin link. */
export function alertMessage(env: Env, alert: Alert) {
  const link = `https://${env.ADMIN_HOST}/api/admin/#${encodeURIComponent(alert.reference)}`;
  return {
    subject: `Catalogue request ${alert.reference}: ${alert.reason}`,
    text: `${REASON_TEXT[alert.reason]}\n\nReference: ${alert.reference}\nAdmin queue: ${link}\n`,
  };
}

const sendWithBinding: AlertSender = async (env, alert) => {
  if (!env.ALERT_EMAIL || !env.ALERT_FROM || !env.ALERT_TO) throw new Error('alert email not configured');
  const { subject, text } = alertMessage(env, alert);
  await env.ALERT_EMAIL.send({ from: env.ALERT_FROM, to: env.ALERT_TO, subject, text });
};

let sender: AlertSender = sendWithBinding;

export function sendAlert(env: Env, alert: Alert): Promise<void> {
  return sender(env, alert);
}

/** Test seam: replaces the email binding. */
export function setAlertSender(fn: AlertSender | undefined): void {
  sender = fn ?? sendWithBinding;
}
