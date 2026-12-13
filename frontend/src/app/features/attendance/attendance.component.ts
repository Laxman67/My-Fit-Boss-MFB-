import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideClock,
  lucideMapPin,
  lucidePlus,
  lucideTrash2,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AttendanceSession, Gym } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, fmtDuration, getPosition, haversine } from '../../core/services/util';

@Component({
  selector: 'app-attendance',
  imports: [FormsModule, DatePipe, NgIcon, HlmButton, HlmInput, HlmLabel, ...HlmCardImports],
  providers: [provideIcons({ lucideMapPin, lucideClock, lucidePlus, lucideTrash2, lucideX, lucideCircleCheck })],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Consistency</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Gym attendance</h1>
        <p class="text-muted-foreground">Check in to log visits and build your streak.</p>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      <section hlmCard>
        <div hlmCardContent class="space-y-4">
          @if (active(); as a) {
            <div class="rounded-xl bg-emerald-500/10 p-5 text-center">
              <p class="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <ng-icon name="lucideCircleCheck" class="text-[16px]" /> Checked in at {{ a.gymName }}
              </p>
              <div class="mt-2 font-mono text-5xl font-black tabular-nums tracking-tight" role="timer" aria-label="Time at gym">
                {{ fmt(elapsed()) }}
              </div>
              <p class="mt-1 text-xs text-muted-foreground">Time at the gym</p>
            </div>
            <button hlmBtn class="w-full" variant="destructive" (click)="checkOut()" [disabled]="busy()">Check out</button>
          } @else {
            <div>
              <h2 hlmCardTitle class="flex items-center gap-2">
                <ng-icon name="lucideMapPin" class="text-[18px] text-primary" /> Check in
              </h2>
              <p hlmCardDescription>Choose a gym you've saved.</p>
            </div>
            <div class="divide-y rounded-lg border">
              @for (g of gyms(); track g.id) {
                <div class="flex items-center justify-between gap-3 p-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold">{{ g.name }}</p>
                    <p class="text-xs text-muted-foreground">{{ status(g) }}</p>
                  </div>
                  <button hlmBtn size="sm" (click)="checkIn(g)" [disabled]="busy()">Check in</button>
                </div>
              } @empty {
                <p class="p-4 text-center text-sm text-muted-foreground">Add a gym below first.</p>
              }
            </div>
            <p class="text-xs text-muted-foreground">
              Check-in works while this app is open. Background auto-detection isn't available for installed web apps on
              iPhone.
            </p>
          }
        </div>
      </section>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle class="flex items-center gap-2">
            <ng-icon name="lucideMapPin" class="text-[18px] text-primary" /> Add a gym
          </h2>
        </div>
        <div hlmCardContent class="space-y-4">
          <div class="space-y-2">
            <label hlmLabel for="gn">Name</label>
            <input hlmInput id="gn" [(ngModel)]="name" maxlength="80" class="h-10" placeholder="e.g. Iron House Gym" />
          </div>
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <label hlmLabel for="gr">Check-in radius</label>
              <span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-bold tabular-nums text-primary">
                {{ radius }} m
              </span>
            </div>
            <input id="gr" type="range" min="25" max="500" step="25" [(ngModel)]="radius" />
          </div>
          <button hlmBtn class="w-full" (click)="addGym()" [disabled]="busy() || !name.trim()">
            <ng-icon name="lucidePlus" class="text-[16px]" /> Save using my current location
          </button>

          @if (gyms().length) {
            <div class="divide-y border-t pt-2">
              @for (g of gyms(); track g.id) {
                <div class="flex items-center justify-between gap-2 py-2">
                  <span class="min-w-0 truncate text-sm">
                    {{ g.name }} <span class="text-xs text-muted-foreground">· {{ g.radiusM }} m</span>
                  </span>
                  <button
                    hlmBtn
                    size="icon-sm"
                    variant="ghost"
                    class="text-destructive hover:text-destructive"
                    (click)="removeGym(g)"
                    [attr.aria-label]="'Delete ' + g.name"
                  >
                    <ng-icon name="lucideX" class="text-[15px]" />
                  </button>
                </div>
              }
            </div>
          }
        </div>
      </section>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle class="flex items-center gap-2">
            <ng-icon name="lucideClock" class="text-[18px] text-primary" /> History
          </h2>
          <p hlmCardDescription>{{ sessions().length }} visits in the last 30 days · {{ totalMin() }} min total</p>
        </div>
        <div hlmCardContent class="divide-y">
          @for (s of sessions(); track s.id) {
            <div class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{{ s.checkInAt | date: 'EEE d MMM, h:mm a' }}</p>
                <p class="text-xs text-muted-foreground">{{ s.gymName }}</p>
              </div>
              <span class="shrink-0 text-sm font-semibold">
                {{ s.checkOutAt ? fmt(s.durationSec) : 'in progress' }}
              </span>
            </div>
          } @empty {
            <p class="py-4 text-center text-sm text-muted-foreground">No visits yet.</p>
          }
        </div>
      </section>
    </div>
  `,
})
export class AttendanceComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  fmt = fmtDuration;
  gyms = signal<Gym[]>([]);
  sessions = signal<AttendanceSession[]>([]);
  active = signal<AttendanceSession | null>(null);
  pos = signal<GeolocationPosition | null>(null);
  elapsed = signal(0);
  error = signal('');
  busy = signal(false);
  name = '';
  radius = 100;
  totalMin = computed(() => Math.round(this.sessions().reduce((a, s) => a + (s.durationSec || 0), 0) / 60));
  private watch?: number;
  private tick?: ReturnType<typeof setInterval>;

  async ngOnInit() {
    await this.load();
    // Foreground location only, and only while this screen is open.
    if (navigator.geolocation)
      this.watch = navigator.geolocation.watchPosition((p) => this.pos.set(p), () => undefined, {
        enableHighAccuracy: true,
        maximumAge: 10000,
      });
    this.tick = setInterval(() => {
      const a = this.active();
      if (a) this.elapsed.set((Date.now() - new Date(a.checkInAt).getTime()) / 1000);
    }, 1000);
  }
  ngOnDestroy() {
    if (this.watch !== undefined) navigator.geolocation.clearWatch(this.watch);
    clearInterval(this.tick);
  }

  private async load() {
    try {
      const [g, s, a] = await Promise.all([
        this.api.get<Gym[]>('/gyms'),
        this.api.get<AttendanceSession[]>('/attendance', { days: 30 }),
        this.api.get<AttendanceSession | null>('/attendance/active'),
      ]);
      this.gyms.set(g);
      this.sessions.set(s);
      this.active.set(a);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  status(g: Gym) {
    const p = this.pos();
    if (!p) return 'Locating…';
    const d = Math.round(haversine(g.lat, g.lng, p.coords.latitude, p.coords.longitude));
    return d <= g.radiusM ? `✅ Inside check-in zone (${d} m)` : `${d} m away (zone ${g.radiusM} m)`;
  }
  private async run(fn: () => Promise<unknown>, ok: string) {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      this.toast.show(ok);
      await this.load();
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }
  addGym() {
    return this.run(async () => {
      const p = await getPosition();
      await this.api.post('/gyms', {
        name: this.name.trim(),
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        radiusM: +this.radius,
      });
      this.name = '';
    }, 'Gym saved');
  }
  removeGym(g: Gym) {
    if (!confirm(`Delete ${g.name}?`)) return Promise.resolve();
    return this.run(() => this.api.delete(`/gyms/${g.id}`), 'Gym removed');
  }
  checkIn(g: Gym) {
    return this.run(async () => {
      const p = await getPosition();
      await this.api.post('/attendance/check-in', {
        gymId: g.id,
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy,
      });
    }, 'Checked in. Have a great workout!');
  }
  checkOut() {
    return this.run(async () => {
      const p = await getPosition();
      await this.api.post('/attendance/check-out', {
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy,
      });
    }, 'Checked out');
  }
}
