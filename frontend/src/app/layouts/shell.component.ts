import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideApple,
  lucideChartNoAxesColumnIncreasing,
  lucideDumbbell,
  lucideHouse,
  lucideLogOut,
  lucidePause,
  lucidePlay,
  lucideSettings,
  lucideSkipBack,
  lucideSkipForward,
  lucideUserRound,
  lucideWifiOff,
} from '@ng-icons/lucide';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButton } from '@spartan-ng/helm/button';
import { AuthService } from '../core/auth/auth.service';
import { PlayerService } from '../core/services/player.service';
import { SyncService } from '../core/services/sync.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgIcon,
    HlmButton,
    ...HlmAvatarImports,
  ],
  providers: [
    provideIcons({
      lucideHouse,
      lucideDumbbell,
      lucideChartNoAxesColumnIncreasing,
      lucideApple,
      lucideUserRound,
      lucideSettings,
      lucideLogOut,
      lucideWifiOff,
      lucidePlay,
      lucidePause,
      lucideSkipBack,
      lucideSkipForward,
    }),
  ],
  template: `
    <div class="min-h-dvh lg:pl-64">
      <!-- Desktop sidebar -->
      <aside
        class="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-sidebar text-sidebar-foreground lg:flex"
      >
        <a routerLink="/dashboard" class="flex h-16 items-center gap-2 px-6">
          <span class="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <ng-icon name="lucideDumbbell" class="text-[18px]" />
          </span>
          <span class="text-lg font-black tracking-tighter">FIT<span class="text-primary">BOSS</span></span>
        </a>

        <nav class="flex-1 space-y-1 px-3 py-4" aria-label="Main">
          <p class="px-3 pb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Train</p>
          <a
            routerLink="/dashboard"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideHouse" class="text-[18px]" /> Home
          </a>
          <a
            routerLink="/workout"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideDumbbell" class="text-[18px]" /> Workout
          </a>
          <a
            routerLink="/nutrition"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideApple" class="text-[18px]" /> Nutrition
          </a>
          <a
            routerLink="/weight"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideChartNoAxesColumnIncreasing" class="text-[18px]" /> Progress
          </a>

          <p class="px-3 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Account</p>
          <a
            routerLink="/more"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideUserRound" class="text-[18px]" /> More
          </a>
          <a
            routerLink="/settings"
            routerLinkActive="bg-sidebar-accent text-sidebar-accent-foreground"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ng-icon name="lucideSettings" class="text-[18px]" /> Settings
          </a>
        </nav>

        <div class="border-t p-3">
          <a
            routerLink="/settings"
            class="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sidebar-accent"
          >
            <hlm-avatar size="sm">
              <span hlmAvatarFallback>{{ initials() }}</span>
            </hlm-avatar>
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-semibold">{{ auth.user()?.name || 'Athlete' }}</div>
              <div class="truncate text-xs text-muted-foreground">{{ auth.user()?.email }}</div>
            </div>
          </a>
          <button hlmBtn variant="ghost" size="sm" class="mt-1 w-full justify-start gap-2" (click)="auth.logout()">
            <ng-icon name="lucideLogOut" class="text-[16px]" /> Log out
          </button>
        </div>
      </aside>

      <!-- Mobile top bar -->
      <header
        class="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-xl lg:hidden"
      >
        <a routerLink="/dashboard" class="flex items-center gap-2">
          <span class="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
            <ng-icon name="lucideDumbbell" class="text-[15px]" />
          </span>
          <span class="text-base font-black tracking-tighter">FIT<span class="text-primary">BOSS</span></span>
        </a>
        <a routerLink="/settings" aria-label="Account settings">
          <hlm-avatar size="sm">
            <span hlmAvatarFallback>{{ initials() }}</span>
          </hlm-avatar>
        </a>
      </header>

      @if (!sync.online()) {
        <div
          class="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300"
          role="status"
        >
          <ng-icon name="lucideWifiOff" class="text-[15px]" />
          Offline — workouts and entries will sync when you reconnect.
        </div>
      } @else if (sync.pending() > 0) {
        <div
          class="flex items-center justify-center gap-2 border-b border-primary/20 bg-primary/10 px-4 py-2 text-xs font-medium text-primary"
          role="status"
        >
          Syncing {{ sync.pending() }} saved entr{{ sync.pending() === 1 ? 'y' : 'ies' }}…
        </div>
      }

      <main class="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
        <router-outlet />
      </main>
    </div>

    <!-- Mini player -->
    @if (player.current; as t) {
      <div
        class="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-xl border bg-card/95 p-2 shadow-lg backdrop-blur lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-80"
        role="region"
        aria-label="Music player"
      >
        <div class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <ng-icon name="lucidePlay" class="text-[16px]" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-medium">{{ t.title }}</div>
          <div class="truncate text-xs text-muted-foreground">{{ player.error() || t.artist || 'Now playing' }}</div>
        </div>
        <button hlmBtn variant="ghost" size="icon-sm" (click)="player.prev()" aria-label="Previous track">
          <ng-icon name="lucideSkipBack" class="text-[16px]" />
        </button>
        <button hlmBtn size="icon-sm" (click)="player.toggle()" [attr.aria-label]="player.playing() ? 'Pause' : 'Play'">
          <ng-icon [name]="player.playing() ? 'lucidePause' : 'lucidePlay'" class="text-[16px]" />
        </button>
        <button hlmBtn variant="ghost" size="icon-sm" (click)="player.next()" aria-label="Next track">
          <ng-icon name="lucideSkipForward" class="text-[16px]" />
        </button>
      </div>
    }

    <!-- Toast -->
    @if (toast.message()) {
      <div
        class="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-lg bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-xl lg:top-6"
        role="status"
        aria-live="polite"
      >
        {{ toast.message() }}
      </div>
    }

    <!-- Mobile bottom nav -->
    <nav
      class="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 backdrop-blur-xl lg:hidden"
      aria-label="Main"
    >
      <div class="grid grid-cols-5">
        <a
          routerLink="/dashboard"
          routerLinkActive="text-primary"
          [routerLinkActiveOptions]="{ exact: true }"
          class="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground transition-colors"
        >
          <ng-icon name="lucideHouse" class="text-[21px]" /> Home
        </a>
        <a
          routerLink="/workout"
          routerLinkActive="text-primary"
          class="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground transition-colors"
        >
          <ng-icon name="lucideDumbbell" class="text-[21px]" /> Workout
        </a>
        <a
          routerLink="/weight"
          routerLinkActive="text-primary"
          class="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground transition-colors"
        >
          <ng-icon name="lucideChartNoAxesColumnIncreasing" class="text-[21px]" /> Progress
        </a>
        <a
          routerLink="/nutrition"
          routerLinkActive="text-primary"
          class="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground transition-colors"
        >
          <ng-icon name="lucideApple" class="text-[21px]" /> Nutrition
        </a>
        <a
          routerLink="/more"
          routerLinkActive="text-primary"
          class="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground transition-colors"
        >
          <ng-icon name="lucideUserRound" class="text-[21px]" /> More
        </a>
      </div>
    </nav>
  `,
})
export class ShellComponent {
  auth = inject(AuthService);
  sync = inject(SyncService);
  player = inject(PlayerService);
  toast = inject(ToastService);

  initials = computed(() => {
    const name = this.auth.user()?.name?.trim();
    if (!name) return 'FB';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  });
}
