import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../env.ts';
import { now } from './clock.ts';
import type { IntentState } from './request-intent.ts';

export interface QueueEntry {
  reference: string;
  objectId: string;
  acceptedAt: number;
  expiresAt: number;
  state: IntentState;
  alertFailed?: boolean;
  updatedAt?: number;
}

/**
 * Operational index of intents: opaque IDs and timestamps only, never payloads
 * or contact data. Per-request objects remain authoritative.
 */
export class RequestQueue extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS intents (
      reference TEXT PRIMARY KEY,
      object_id TEXT NOT NULL,
      accepted_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      state TEXT NOT NULL,
      alert_failed INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`);
  }

  async register(entry: QueueEntry): Promise<void> {
    this.ctx.storage.sql.exec(
      'INSERT OR IGNORE INTO intents (reference, object_id, accepted_at, expires_at, state, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      entry.reference,
      entry.objectId,
      entry.acceptedAt,
      entry.expiresAt,
      entry.state,
      now(),
    );
    await this.scheduleCleanup();
  }

  async update(reference: string, patch: { state: IntentState; alertFailed: boolean }): Promise<void> {
    this.ctx.storage.sql.exec(
      'UPDATE intents SET state = ?, alert_failed = ?, updated_at = ? WHERE reference = ?',
      patch.state,
      patch.alertFailed ? 1 : 0,
      now(),
      reference,
    );
  }

  async remove(reference: string): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM intents WHERE reference = ?', reference);
  }

  async get(reference: string): Promise<QueueEntry | null> {
    return this.select('SELECT * FROM intents WHERE reference = ?', reference)[0] ?? null;
  }

  list(): QueueEntry[] {
    return this.select('SELECT * FROM intents ORDER BY accepted_at');
  }

  private select(query: string, ...bindings: unknown[]): QueueEntry[] {
    return this.ctx.storage.sql
      .exec<{ reference: string; object_id: string; accepted_at: number; expires_at: number; state: string; alert_failed: number; updated_at: number }>(
        query,
        ...bindings,
      )
      .toArray()
      .map((r) => ({
        reference: r.reference,
        objectId: r.object_id,
        acceptedAt: r.accepted_at,
        expiresAt: r.expires_at,
        state: r.state as IntentState,
        alertFailed: r.alert_failed === 1,
        updatedAt: r.updated_at,
      }));
  }

  /** Index entries share the 30-day limit even if a request object never purges itself. */
  override async alarm(): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM intents WHERE expires_at <= ?', now());
    await this.scheduleCleanup();
  }

  private async scheduleCleanup(): Promise<void> {
    const next = this.ctx.storage.sql.exec<{ t: number | null }>('SELECT MIN(expires_at) AS t FROM intents').one().t;
    if (next === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(next, now()));
  }
}
