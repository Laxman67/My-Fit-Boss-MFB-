import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Playlist, Track } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { idb } from '../../core/services/idb';
import { PlayerService } from '../../core/services/player.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, uuid } from '../../core/services/util';

@Component({
  selector: 'app-music',
  imports: [FormsModule],
  template: `
    <h1>Workout music</h1>
    <p class="muted">Add audio you own or are licensed to play: files from your device, or direct https links to audio. Streaming-service content isn't supported.</p>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

    <section class="card">
      <div class="row"><input [(ngModel)]="newName" placeholder="New playlist name" aria-label="New playlist name" maxlength="60"><button class="primary" (click)="createPlaylist()" [disabled]="!newName.trim()">Create</button></div>
    </section>

    @for (p of playlists(); track p.id) {
      <section class="card">
        <div class="row between"><h2 style="margin:0">{{ p.name }} <span class="muted">({{ p.tracks.length }})</span></h2>
          <div class="row"><button class="small primary" (click)="play(p, 0)" [disabled]="!p.tracks.length" [attr.aria-label]="'Play ' + p.name">▶ Play</button><button class="small danger" (click)="removePlaylist(p)" [attr.aria-label]="'Delete ' + p.name">✕</button></div></div>
        <div class="list">
          @for (t of p.tracks; track t.id; let i = $index) {
            <div class="row between"><button class="small" (click)="play(p, i)" [attr.aria-label]="'Play ' + t.title">▶</button><div class="grow" style="min-width:0"><div>{{ t.title }}</div><div class="muted">{{ t.artist }} · {{ t.source }}</div></div><button class="small danger" (click)="removeTrack(p, t)" [attr.aria-label]="'Remove ' + t.title">✕</button></div>
          }
        </div>
        <details style="margin-top:.5rem"><summary>Add track</summary>
          <label [for]="'f' + p.id">From this device</label>
          <input [id]="'f' + p.id" type="file" accept="audio/*" (change)="addLocal(p, $event)">
          <label [for]="'u' + p.id">Or audio URL (https)</label>
          <div class="row"><input [id]="'u' + p.id" [(ngModel)]="urls[p.id]" placeholder="https://…/track.mp3"><button (click)="addUrl(p)">Add</button></div>
        </details>
      </section>
    } @empty { <p class="muted">No playlists yet.</p> }
    <p class="muted">Local files stay on this device only. Background playback on iPhone depends on iOS; test with the screen locked.</p>
  `,
})
export class MusicComponent implements OnInit {
  private api = inject(ApiService);
  private player = inject(PlayerService);
  private toast = inject(ToastService);
  playlists = signal<Playlist[]>([]); error = signal(''); newName = ''; urls: Record<string, string> = {};
  async ngOnInit() { await this.load(); }
  private async load() { try { this.playlists.set(await this.api.get<Playlist[]>('/playlists')); } catch (e) { this.error.set(errMsg(e)); } }
  private async run(fn: () => Promise<unknown>) { this.error.set(''); try { await fn(); await this.load(); } catch (e) { this.error.set(errMsg(e)); } }
  createPlaylist() { return this.run(async () => { await this.api.post('/playlists', { name: this.newName.trim() }); this.newName = ''; }); }
  removePlaylist(p: Playlist) { if (!confirm(`Delete "${p.name}"?`)) return Promise.resolve(); return this.run(() => this.api.delete(`/playlists/${p.id}`)); }
  removeTrack(p: Playlist, t: Track) {
    return this.run(async () => { await this.api.delete(`/playlists/${p.id}/tracks/${t.id}`); if (t.source === 'local') await idb.del('audio', t.localKey); });
  }
  addUrl(p: Playlist) {
    const url = (this.urls[p.id] ?? '').trim();
    return this.run(async () => {
      const title = decodeURIComponent(url.split('/').pop()?.split('?')[0] ?? 'Track').replace(/\.[a-z0-9]+$/i, '') || 'Track';
      await this.api.post(`/playlists/${p.id}/tracks`, { title, artist: '', source: 'url', url });
      this.urls[p.id] = ''; this.toast.show('Track added');
    });
  }
  async addLocal(p: Playlist, ev: Event) {
    const input = ev.target as HTMLInputElement, f = input.files?.[0];
    if (!f) return;
    await this.run(async () => {
      const key = uuid();
      await idb.put('audio', { key, blob: f });
      try { await this.api.post(`/playlists/${p.id}/tracks`, { title: f.name.replace(/\.[a-z0-9]+$/i, ''), artist: '', source: 'local', localKey: key }); }
      catch (e) { await idb.del('audio', key); throw e; }
      this.toast.show('Track added to this device');
    });
    input.value = '';
  }
  play(p: Playlist, i: number) { return this.player.playQueue(p.tracks, i); }
}
