import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PlayerService } from '../core/services/player.service';
import { SyncService } from '../core/services/sync.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (!sync.online()) {
      <div class="banner" role="status">
        Offline: workouts and weight entries will sync when you're back online.
      </div>
    } @else if (sync.pending() > 0) {
      <div class="banner" role="status">
        Syncing {{ sync.pending() }} saved entr{{
          sync.pending() === 1 ? 'y' : 'ies'
        }}…
      </div>
    }
    <main class="page"><router-outlet /></main>
    @if (player.current; as t) {
      <div class="mini" role="region" aria-label="Music player">
        <span aria-hidden="true">🎵</span>
        <div class="grow" style="min-width:0">
          <div
            style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
          >
            {{ t.title }}
          </div>
          <div class="muted">{{ player.error() || t.artist }}</div>
        </div>
        <button
          class="small"
          (click)="player.prev()"
          aria-label="Previous track"
        >
          ⏮
        </button>
        <button
          class="small primary"
          (click)="player.toggle()"
          [attr.aria-label]="player.playing() ? 'Pause' : 'Play'"
        >
          {{ player.playing() ? '⏸' : '▶' }}
        </button>
        <button class="small" (click)="player.next()" aria-label="Next track">
          ⏭
        </button>
      </div>
    }
    @if (toast.message()) {
      <div class="toast" role="status">{{ toast.message() }}</div>
    }
    <nav class="tabbar" aria-label="Main">
      <a routerLink="/dashboard" routerLinkActive="active"
        ><span aria-hidden="true">🏠</span>Home</a
      >
      <a routerLink="/workout" routerLinkActive="active"
        ><span aria-hidden="true">🏋️</span>Workout</a
      >
      <a routerLink="/nutrition" routerLinkActive="active"
        ><span aria-hidden="true">🍽️</span>Food</a
      >
      <a routerLink="/weight" routerLinkActive="active"
        ><span aria-hidden="true">⚖️</span>Weight</a
      >
      <a routerLink="/more" routerLinkActive="active"
        ><span aria-hidden="true">☰</span>More</a
      >
    </nav>
  `,
})
export class ShellComponent {
  sync = inject(SyncService);
  player = inject(PlayerService);
  toast = inject(ToastService);
}
