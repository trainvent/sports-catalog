import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../env.ts';
import { now } from './clock.ts';
import { createIssue, findIssueByMarker, getIssueWithMarker, githubConfigured, type IssueRef } from './github.ts';
import { verifyCaptcha } from './hcaptcha.ts';
import {
  ALERT_RETRY_DELAYS_MS,
  DELIVERY_RETRY_DELAYS_MS,
  EXPIRY_WARNING_MS,
  RECONCILE_DELAYS_MS,
  RECONCILE_OVERLAP_MS,
  RETENTION_MS,
} from './limits.ts';
import { sendAlert, type AlertReason } from './notify.ts';
import { issueBody, issueTitle, markerFor, type Submission } from './submission.ts';

export type IntentState = 'verified' | 'delivery-in-progress' | 'delivered' | 'outcome-unknown' | 'delivery-failed' | 'cancelled';

interface AlertStatus {
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  nextAt?: number;
  lastError?: string;
}

interface AuditEntry {
  at: number;
  actor: string;
  action: string;
  from: IntentState;
  to: IntentState;
}

export interface IntentRecord {
  reference: string;
  contentHash: string;
  state: IntentState;
  acceptedAt: number;
  expiresAt: number;
  submission: Submission;
  issue?: IssueRef;
  creationRequests: number;
  lastReason?: string;
  reconcile: { attempts: number; nextAt?: number };
  delivery: { failures: number; nextAt?: number };
  alerts: Partial<Record<AlertReason, AlertStatus>>;
  audit: AuditEntry[];
}

export type Receipt = { status: 'pending' | 'received'; reference: string; expiresAt: string };

export type SubmitResult =
  | { kind: 'receipt'; receipt: Receipt }
  | { kind: 'conflict' }
  | { kind: 'captcha-invalid' }
  | { kind: 'captcha-unavailable' };

export type AdminAction = 'reconcile' | 'attach' | 'cancel' | 'requeue';
export type AdminResult = { ok: true; state: IntentState } | { ok: false; error: string; state?: IntentState };

const RECORD = 'record';
const UNRESOLVED: IntentState[] = ['delivery-in-progress', 'outcome-unknown', 'delivery-failed', 'verified'];

function randomReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `R-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')}`;
}

/**
 * One instance per idempotency key. Holds the only authoritative state for that
 * request; the queue index merely makes it discoverable. Never re-POSTs after
 * an uncertain creation: only a marker match or explicit requeue resolves it.
 */
export class RequestIntent extends DurableObject<Env> {
  private chain: Promise<unknown> = Promise.resolve();
  private deliveringNow = false;

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async load(): Promise<IntentRecord | undefined> {
    return this.ctx.storage.get<IntentRecord>(RECORD);
  }

  private async save(record: IntentRecord): Promise<void> {
    await this.ctx.storage.put(RECORD, record);
    await this.scheduleAlarm(record);
    await this.queue().update(record.reference, { state: record.state, alertFailed: Object.values(record.alerts).some((a) => a?.status === 'failed') });
  }

  private queue() {
    return this.env.QUEUE.get(this.env.QUEUE.idFromName('index'));
  }

  private receipt(record: IntentRecord): Receipt {
    return {
      status: record.state === 'delivered' ? 'received' : 'pending',
      reference: record.reference,
      expiresAt: new Date(record.expiresAt).toISOString(),
    };
  }

  async submit(submission: Submission, contentHash: string, captcha: string, remoteIp: string | null): Promise<SubmitResult> {
    const result = await this.exclusive(async (): Promise<SubmitResult> => {
      const existing = await this.load();
      if (existing) {
        // A retry of an accepted intent; its single-use proof is not re-verified.
        if (existing.contentHash !== contentHash) return { kind: 'conflict' };
        return { kind: 'receipt', receipt: this.receipt(existing) };
      }
      const verdict = await verifyCaptcha(this.env, captcha, remoteIp);
      if (verdict === 'invalid') return { kind: 'captcha-invalid' };
      if (verdict === 'unavailable') return { kind: 'captcha-unavailable' };
      const acceptedAt = now();
      const record: IntentRecord = {
        reference: randomReference(),
        contentHash,
        state: 'verified',
        acceptedAt,
        expiresAt: acceptedAt + RETENTION_MS,
        submission,
        creationRequests: 0,
        reconcile: { attempts: 0 },
        delivery: { failures: 0 },
        alerts: {},
        audit: [],
      };
      await this.ctx.storage.put(RECORD, record);
      await this.queue().register({
        reference: record.reference,
        objectId: this.ctx.id.toString(),
        acceptedAt,
        expiresAt: record.expiresAt,
        state: record.state,
      });
      await this.scheduleAlarm(record);
      return { kind: 'receipt', receipt: this.receipt(record) };
    });
    if (result.kind === 'receipt' && result.receipt.status === 'pending') {
      const delivered = await this.exclusive(() => this.deliverIfDue());
      if (delivered) return { kind: 'receipt', receipt: delivered };
    }
    return result;
  }

  /** Sends at most one creation request, only from a state where no issue can exist. */
  private async deliverIfDue(): Promise<Receipt | undefined> {
    const record = await this.load();
    if (!record) return undefined;
    const due = record.state === 'verified' || (record.state === 'delivery-failed' && (record.delivery.nextAt ?? Infinity) <= now());
    if (!due) return this.receipt(record);
    if (!githubConfigured(this.env)) {
      record.lastReason = 'not-configured';
      this.markDeliveryFailed(record);
      await this.save(record);
      return this.receipt(record);
    }
    record.state = 'delivery-in-progress';
    record.creationRequests += 1;
    // Persisted before sending, so a crash during the request is reconciled, not repeated.
    record.reconcile.nextAt = now() + RECONCILE_DELAYS_MS[0]!;
    await this.save(record);
    this.deliveringNow = true;
    let outcome;
    try {
      outcome = await createIssue(this.env, issueTitle(record.submission), issueBody(record.submission, record.reference));
    } finally {
      this.deliveringNow = false;
    }
    if (outcome.kind === 'created') {
      this.markDelivered(record, outcome.issue);
    } else if (outcome.kind === 'rejected') {
      record.lastReason = outcome.reason;
      this.markDeliveryFailed(record);
    } else {
      record.state = 'outcome-unknown';
      record.lastReason = outcome.reason;
    }
    await this.save(record);
    return this.receipt(record);
  }

  private markDelivered(record: IntentRecord, issue: IssueRef): void {
    record.state = 'delivered';
    record.issue = issue;
    record.reconcile.nextAt = undefined;
    record.delivery.nextAt = undefined;
    delete record.lastReason;
  }

  private markDeliveryFailed(record: IntentRecord): void {
    record.state = 'delivery-failed';
    const delay = DELIVERY_RETRY_DELAYS_MS[record.delivery.failures];
    record.delivery.failures += 1;
    record.delivery.nextAt = delay === undefined ? undefined : now() + delay;
    record.reconcile.nextAt = undefined;
    if (delay === undefined) this.raiseAlert(record, 'unresolved-delivery');
  }

  private raiseAlert(record: IntentRecord, reason: AlertReason): void {
    if (record.alerts[reason]) return; // deduplicated per request and reason
    record.alerts[reason] = { status: 'pending', attempts: 0, nextAt: now() };
  }

  private async reconcile(record: IntentRecord): Promise<void> {
    const outcome = await findIssueByMarker(this.env, markerFor(record.reference), record.acceptedAt - RECONCILE_OVERLAP_MS);
    if (outcome.kind === 'found') {
      this.markDelivered(record, outcome.issue);
      return;
    }
    // Absence is not proof that no issue exists: never POST again from here.
    record.lastReason = outcome.kind === 'absent' ? 'marker-not-found' : outcome.reason;
    const delay = RECONCILE_DELAYS_MS[record.reconcile.attempts + 1];
    record.reconcile.attempts += 1;
    record.reconcile.nextAt = delay === undefined ? undefined : now() + delay;
    if (delay === undefined) this.raiseAlert(record, 'unresolved-delivery');
  }

  override async alarm(): Promise<void> {
    await this.exclusive(async () => {
      const record = await this.load();
      if (!record) return;
      const t = now();
      if (t >= record.expiresAt) {
        await this.purge(record);
        return;
      }
      if (record.state === 'delivery-in-progress' && !this.deliveringNow) {
        record.state = 'outcome-unknown';
        record.lastReason = 'interrupted';
      }
      if (record.state === 'outcome-unknown' && (record.reconcile.nextAt ?? Infinity) <= t) await this.reconcile(record);
      if (UNRESOLVED.includes(record.state) && t >= record.expiresAt - EXPIRY_WARNING_MS) this.raiseAlert(record, 'approaching-expiry');
      await this.sendDueAlerts(record);
      await this.save(record);
    });
    await this.exclusive(() => this.deliverIfDue());
  }

  private async sendDueAlerts(record: IntentRecord): Promise<void> {
    for (const [reason, alert] of Object.entries(record.alerts) as [AlertReason, AlertStatus][]) {
      if (alert.status !== 'pending' || (alert.nextAt ?? Infinity) > now()) continue;
      alert.attempts += 1;
      try {
        await sendAlert(this.env, { reference: record.reference, reason });
        alert.status = 'sent';
        delete alert.nextAt;
        delete alert.lastError;
      } catch (error) {
        alert.lastError = (error as Error).message.slice(0, 200);
        const delay = ALERT_RETRY_DELAYS_MS[alert.attempts - 1];
        if (delay === undefined) {
          alert.status = 'failed';
          delete alert.nextAt;
        } else {
          alert.nextAt = now() + delay;
        }
      }
    }
  }

  private async scheduleAlarm(record: IntentRecord): Promise<void> {
    const candidates = [record.expiresAt];
    if (UNRESOLVED.includes(record.state) && !record.alerts['approaching-expiry']) candidates.push(record.expiresAt - EXPIRY_WARNING_MS);
    if ((record.state === 'outcome-unknown' || record.state === 'delivery-in-progress') && record.reconcile.nextAt) {
      candidates.push(record.reconcile.nextAt);
    }
    if (record.state === 'delivery-failed' && record.delivery.nextAt) candidates.push(record.delivery.nextAt);
    for (const alert of Object.values(record.alerts)) if (alert?.status === 'pending' && alert.nextAt) candidates.push(alert.nextAt);
    // Anything already due runs immediately.
    await this.ctx.storage.setAlarm(Math.max(Math.min(...candidates), now()));
  }

  private async purge(record: IntentRecord): Promise<void> {
    await this.queue().remove(record.reference);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  // --- maintainer operations (authenticated by the admin router) ---

  async details(): Promise<(IntentRecord & { receipt: Receipt }) | null> {
    const record = await this.load();
    return record ? { ...record, receipt: this.receipt(record) } : null;
  }

  async admin(action: AdminAction, actor: string, expectedState: IntentState, issueNumber?: number): Promise<AdminResult> {
    const result = await this.exclusive(async (): Promise<AdminResult> => {
      const record = await this.load();
      if (!record) return { ok: false, error: 'not-found' };
      if (record.state !== expectedState) return { ok: false, error: 'state-changed', state: record.state };
      const from = record.state;
      switch (action) {
        case 'reconcile':
          if (from !== 'outcome-unknown' && from !== 'delivery-failed') return { ok: false, error: 'not-applicable', state: from };
          await this.reconcile(record);
          if (record.state !== 'delivered' && from === 'delivery-failed') record.state = 'delivery-failed';
          break;
        case 'attach': {
          if (!issueNumber || from === 'delivered') return { ok: false, error: 'not-applicable', state: from };
          const found = await getIssueWithMarker(this.env, issueNumber, markerFor(record.reference));
          if (found.kind !== 'found') return { ok: false, error: found.kind === 'absent' ? 'marker-not-on-issue' : found.reason, state: from };
          this.markDelivered(record, found.issue);
          break;
        }
        case 'cancel':
          if (from === 'delivered' || from === 'cancelled') return { ok: false, error: 'not-applicable', state: from };
          record.state = 'cancelled';
          record.reconcile.nextAt = undefined;
          record.delivery.nextAt = undefined;
          break;
        case 'requeue':
          // Only after investigation: the maintainer asserts no issue exists for this marker.
          if (from !== 'outcome-unknown' && from !== 'delivery-failed' && from !== 'cancelled') return { ok: false, error: 'not-applicable', state: from };
          record.state = 'verified';
          record.reconcile = { attempts: 0 };
          record.delivery = { failures: 0 };
          break;
      }
      record.audit.push({ at: now(), actor, action, from, to: record.state });
      await this.save(record);
      return { ok: true, state: record.state };
    });
    if (result.ok && result.state === 'verified') await this.exclusive(() => this.deliverIfDue());
    const after = await this.load();
    return result.ok && after ? { ok: true, state: after.state } : result;
  }
}
