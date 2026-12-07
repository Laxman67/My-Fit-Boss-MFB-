import { Injectable, signal } from '@angular/core';
import { Track } from '../models';
import { idb } from './idb';

/** App-wide audio player so music keeps playing while navigating (and during workouts). */
@Injectable({ providedIn: 'root' })
export class PlayerService {
  private audio = new Audio();
  private objectUrl: string | null = null;
  readonly queue = signal<Track[]>([]);
  readonly index = signal(-1);
  readonly playing = signal(false);
  readonly error = signal('');
  get current(): Track | null { return this.queue()[this.index()] ?? null; }

  constructor() {
    this.audio.preload = 'none';
    this.audio.addEventListener('play', () => this.playing.set(true));
    this.audio.addEventListener('pause', () => this.playing.set(false));
    this.audio.addEventListener('ended', () => void this.next());
    this.audio.addEventListener('error', () => this.error.set('Could not play this track.'));
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => void this.toggle());
      navigator.mediaSession.setActionHandler('pause', () => void this.toggle());
      navigator.mediaSession.setActionHandler('nexttrack', () => void this.next());
      navigator.mediaSession.setActionHandler('previoustrack', () => void this.prev());
    }
  }

  async playQueue(tracks: Track[], start = 0) {
    this.queue.set(tracks);
    await this.load(start);
  }

  private async load(i: number) {
    const t = this.queue()[i];
    if (!t) return;
    this.index.set(i);
    this.error.set('');
    if (this.objectUrl) { URL.revokeObjectURL(this.objectUrl); this.objectUrl = null; }
    if (t.source === 'local') {
      const rec = await idb.get<{ key: string; blob: Blob }>('audio', t.localKey);
      if (!rec) { this.error.set('This local file is not stored on this device.'); return; }
      this.objectUrl = URL.createObjectURL(rec.blob);
      this.audio.src = this.objectUrl;
    } else {
      this.audio.src = t.url;
    }
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || 'My Fit Boss' });
    }
    try { await this.audio.play(); } catch { this.error.set('Tap play to start (the browser blocked autoplay).'); }
  }

  async toggle() {
    if (!this.current) return;
    if (this.audio.paused) { try { await this.audio.play(); } catch { this.error.set('Could not start playback.'); } }
    else this.audio.pause();
  }
  async next() { const n = this.index() + 1; if (n < this.queue().length) await this.load(n); else this.playing.set(false); }
  async prev() { if (this.index() > 0) await this.load(this.index() - 1); }
  stop() { this.audio.pause(); this.audio.removeAttribute('src'); this.queue.set([]); this.index.set(-1); }
}
