import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { idb } from './idb';
import { uuid } from './util';

interface QueuedRequest { id: string; method: 'POST' | 'PUT'; path: string; body: unknown; createdAt: number }

/**
 * Offline write queue. Only idempotent endpoints use it (workout sessions are keyed by clientId,
 * weight logs are upserted per date), so replaying after a dropped connection can never duplicate data.
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private api = inject(ApiService);
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly pending = signal(0);
  private flushing = false;

  constructor() {
    window.addEventListener('online', () => { this.online.set(true); void this.flush(); });
    window.addEventListener('offline', () => this.online.set(false));
    void this.count();
  }

  private async count() { this.pending.set((await idb.all<QueuedRequest>('queue').catch(() => [])).length); }

  async send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<{ queued: boolean; data?: T }> {
    try {
      const data = method === 'POST' ? await this.api.post<T>(path, body) : await this.api.put<T>(path, body);
      return { queued: false, data };
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 0) {
        await idb.put('queue', { id: uuid(), method, path, body, createdAt: Date.now() } satisfies QueuedRequest);
        await this.count();
        return { queued: true };
      }
      throw e;
    }
  }

  /** Replays queued writes in order. Stops on network/auth trouble; drops requests the server rejects for good. */
  async flush() {
    if (this.flushing || !navigator.onLine) return;
    this.flushing = true;
    try {
      const items = (await idb.all<QueuedRequest>('queue')).sort((a, b) => a.createdAt - b.createdAt);
      for (const it of items) {
        try {
          if (it.method === 'POST') await this.api.post(it.path, it.body); else await this.api.put(it.path, it.body);
          await idb.del('queue', it.id);
        } catch (e) {
          if (e instanceof HttpErrorResponse && (e.status === 0 || e.status === 401 || e.status === 429 || e.status >= 500)) break;
          await idb.del('queue', it.id); // 4xx (incl. 409 duplicate): retrying cannot help
        }
      }
    } finally {
      this.flushing = false;
      await this.count();
    }
  }
}
