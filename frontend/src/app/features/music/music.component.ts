import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideMusic,
  lucidePause,
  lucidePlay,
  lucidePlus,
  lucideTrash2,
  lucideUpload,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { Playlist, Track } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { idb } from '../../core/services/idb';
import { PlayerService } from '../../core/services/player.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, uuid } from '../../core/services/util';

@Component({
  selector: 'app-music',
  imports: [FormsModule, NgIcon, HlmButton, HlmInput, HlmLabel, ...HlmCardImports],
  providers: [provideIcons({ lucideMusic, lucidePlay, lucidePause, lucidePlus, lucideTrash2, lucideUpload, lucideX })],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Train hard</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Workout music</h1>
        <p class="text-muted-foreground">
          Add audio you own or are licensed to play: files from your device, or direct https links to audio.
        </p>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      <section hlmCard>
        <div hlmCardContent>
          <div class="flex gap-2">
            <input
              hlmInput
              [(ngModel)]="newName"
              placeholder="New playlist name"
              aria-label="New playlist name"
              maxlength="60"
              class="h-10"
            />
            <button hlmBtn (click)="createPlaylist()" [disabled]="!newName.trim()">
              <ng-icon name="lucidePlus" class="text-[16px]" /> Create
            </button>
          </div>
        </div>
      </section>

      @for (p of playlists(); track p.id) {
        <section hlmCard>
          <div hlmCardHeader>
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <h2 hlmCardTitle class="flex items-center gap-2">
                  <ng-icon name="lucideMusic" class="text-[18px] text-primary" />
                  <span class="truncate">{{ p.name }}</span>
                </h2>
                <p hlmCardDescription>{{ p.tracks.length }} track{{ p.tracks.length === 1 ? '' : 's' }}</p>
              </div>
              <div class="flex shrink-0 gap-1">
                <button hlmBtn size="sm" (click)="play(p, 0)" [disabled]="!p.tracks.length" [attr.aria-label]="'Play ' + p.name">
                  <ng-icon [name]="isPlaying(p, 0) && player.playing() ? 'lucidePause' : 'lucidePlay'" class="text-[15px]" />
                  Play
                </button>
                <button
                  hlmBtn
                  size="icon-sm"
                  variant="ghost"
                  class="text-destructive hover:text-destructive"
                  (click)="removePlaylist(p)"
                  [attr.aria-label]="'Delete ' + p.name"
                >
                  <ng-icon name="lucideTrash2" class="text-[15px]" />
                </button>
              </div>
            </div>
          </div>
          <div hlmCardContent class="space-y-3">
            @if (p.tracks.length) {
              <div class="divide-y rounded-lg border">
                @for (t of p.tracks; track t.id; let i = $index) {
                  <div class="flex items-center gap-2 p-2.5">
                    <button
                      hlmBtn
                      size="icon-sm"
                      variant="ghost"
                      class="shrink-0"
                      (click)="play(p, i)"
                      [attr.aria-label]="'Play ' + t.title"
                    >
                      <ng-icon
                        [name]="isPlaying(p, i) && player.playing() ? 'lucidePause' : 'lucidePlay'"
                        class="text-[15px]"
                      />
                    </button>
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm font-medium">{{ t.title }}</p>
                      <p class="truncate text-xs text-muted-foreground">{{ t.artist || 'Unknown artist' }} · {{ t.source }}</p>
                    </div>
                    <button
                      hlmBtn
                      size="icon-sm"
                      variant="ghost"
                      class="shrink-0 text-destructive hover:text-destructive"
                      (click)="removeTrack(p, t)"
                      [attr.aria-label]="'Remove ' + t.title"
                    >
                      <ng-icon name="lucideX" class="text-[15px]" />
                    </button>
                  </div>
                }
              </div>
            }

            <details class="group rounded-lg border">
              <summary class="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <ng-icon name="lucidePlus" class="text-[16px] text-primary" /> Add track
              </summary>
              <div class="space-y-3 border-t p-3">
                <div class="space-y-2">
                  <label hlmLabel [for]="'f' + p.id">From this device</label>
                  <input
                    [id]="'f' + p.id"
                    type="file"
                    accept="audio/*"
                    (change)="addLocal(p, $event)"
                    class="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary-foreground"
                  />
                </div>
                <div class="space-y-2">
                  <label hlmLabel [for]="'u' + p.id">Or audio URL (https)</label>
                  <div class="flex gap-2">
                    <input hlmInput [id]="'u' + p.id" [(ngModel)]="urls[p.id]" placeholder="https://…/track.mp3" class="h-9" />
                    <button hlmBtn variant="secondary" (click)="addUrl(p)">
                      <ng-icon name="lucideUpload" class="text-[15px]" /> Add
                    </button>
                  </div>
                </div>
              </div>
            </details>
          </div>
        </section>
      } @empty {
        <div class="rounded-xl border border-dashed p-10 text-center">
          <span class="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <ng-icon name="lucideMusic" class="text-[24px]" />
          </span>
          <p class="mt-3 font-semibold">No playlists yet</p>
          <p class="text-sm text-muted-foreground">Create one above to get your workout soundtrack going.</p>
        </div>
      }

      <p class="text-xs text-muted-foreground">
        Local files stay on this device only. Background playback on iPhone depends on iOS; test with the screen locked.
      </p>
    </div>
  `,
})
export class MusicComponent implements OnInit {
  private api = inject(ApiService);
  player = inject(PlayerService);
  private toast = inject(ToastService);
  playlists = signal<Playlist[]>([]);
  error = signal('');
  newName = '';
  urls: Record<string, string> = {};
  async ngOnInit() {
    await this.load();
  }
  private async load() {
    try {
      this.playlists.set(await this.api.get<Playlist[]>('/playlists'));
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  private async run(fn: () => Promise<unknown>) {
    this.error.set('');
    try {
      await fn();
      await this.load();
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  createPlaylist() {
    return this.run(async () => {
      await this.api.post('/playlists', { name: this.newName.trim() });
      this.newName = '';
    });
  }
  removePlaylist(p: Playlist) {
    if (!confirm(`Delete "${p.name}"?`)) return Promise.resolve();
    return this.run(() => this.api.delete(`/playlists/${p.id}`));
  }
  removeTrack(p: Playlist, t: Track) {
    return this.run(async () => {
      await this.api.delete(`/playlists/${p.id}/tracks/${t.id}`);
      if (t.source === 'local') await idb.del('audio', t.localKey);
    });
  }
  addUrl(p: Playlist) {
    const url = (this.urls[p.id] ?? '').trim();
    return this.run(async () => {
      const title =
        decodeURIComponent(url.split('/').pop()?.split('?')[0] ?? 'Track').replace(/\.[a-z0-9]+$/i, '') || 'Track';
      await this.api.post(`/playlists/${p.id}/tracks`, { title, artist: '', source: 'url', url });
      this.urls[p.id] = '';
      this.toast.show('Track added');
    });
  }
  async addLocal(p: Playlist, ev: Event) {
    const input = ev.target as HTMLInputElement,
      f = input.files?.[0];
    if (!f) return;
    await this.run(async () => {
      const key = uuid();
      await idb.put('audio', { key, blob: f });
      try {
        await this.api.post(`/playlists/${p.id}/tracks`, {
          title: f.name.replace(/\.[a-z0-9]+$/i, ''),
          artist: '',
          source: 'local',
          localKey: key,
        });
      } catch (e) {
        await idb.del('audio', key);
        throw e;
      }
      this.toast.show('Track added to this device');
    });
    input.value = '';
  }
  isPlaying(p: Playlist, i: number) {
    const cur = this.player.current;
    return !!cur && cur.id === p.tracks[i]?.id;
  }
  play(p: Playlist, i: number) {
    if (this.isPlaying(p, i) && this.player.playing()) {
      this.player.toggle();
      return;
    }
    return this.player.playQueue(p.tracks, i);
  }
}
