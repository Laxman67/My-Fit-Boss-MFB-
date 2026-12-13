import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideCheck,
  lucideDumbbell,
  lucideLightbulb,
  lucidePause,
  lucidePlay,
  lucidePlus,
  lucideTimer,
  lucideTrash2,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { Exercise, Progression, SetLog, WorkoutPlan, WorkoutSession } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { idb } from '../../core/services/idb';
import { PlayerService } from '../../core/services/player.service';
import { SyncService } from '../../core/services/sync.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, exerciseFallback, exerciseImage, fmtDuration, uuid } from '../../core/services/util';

interface SetRow {
  reps: number;
  weightKg: number;
  done: boolean;
}
interface ExRow {
  name: string;
  sets: SetRow[];
  hint: string;
}
interface Draft {
  key: 'session';
  clientId: string;
  name: string;
  planId: string;
  startedAt: string;
  rows: ExRow[];
}

@Component({
  selector: 'app-session',
  imports: [FormsModule, NgIcon, HlmButton, HlmCheckbox, HlmInput, ...HlmCardImports, ...HlmSelectImports],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideTimer,
      lucidePlus,
      lucideTrash2,
      lucideX,
      lucideLightbulb,
      lucidePlay,
      lucidePause,
      lucideArrowLeft,
      lucideCheck,
    }),
  ],
  template: `
    <div class="space-y-4">
      <header class="flex items-center justify-between gap-4">
        <div class="min-w-0">
          <a
            routerLink="/workout"
            class="mb-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ng-icon name="lucideArrowLeft" class="text-[14px]" /> Workouts
          </a>
          <h1 class="truncate text-2xl font-black tracking-tight sm:text-3xl">{{ name() }}</h1>
        </div>
        <div class="shrink-0 rounded-xl border bg-card px-3 py-2 text-right" role="timer">
          <div class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            <ng-icon name="lucideTimer" class="text-[13px]" /> Elapsed
          </div>
          <div class="font-mono text-xl font-bold tabular-nums" aria-label="Elapsed time">{{ fmt(elapsed()) }}</div>
        </div>
      </header>

      @if (rest() > 0) {
        <div
          class="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3"
          role="timer"
          aria-live="polite"
        >
          <div class="flex items-center gap-2 text-primary">
            <ng-icon name="lucideTimer" class="text-[18px]" />
            <span class="text-sm font-semibold">Rest</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="font-mono text-lg font-bold tabular-nums text-primary">{{ fmt(rest()) }}</span>
            <button hlmBtn size="sm" variant="outline" (click)="rest.set(0)">Skip</button>
          </div>
        </div>
      }

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      @for (r of rows(); track $index; let ei = $index) {
        <section hlmCard>
          <div hlmCardContent class="space-y-3">
            <div class="flex items-start gap-3">
              <img
                [src]="img(r.name)"
                [alt]="r.name"
                loading="lazy"
                (error)="onImgError($event, r.name)"
                class="size-16 shrink-0 rounded-lg object-cover"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-2">
                  <h2 class="font-bold leading-tight">{{ r.name }}</h2>
                  <button
                    hlmBtn
                    size="icon-sm"
                    variant="ghost"
                    class="text-destructive hover:text-destructive"
                    (click)="removeEx(ei)"
                    [attr.aria-label]="'Remove ' + r.name"
                  >
                    <ng-icon name="lucideX" class="text-[15px]" />
                  </button>
                </div>
                @if (r.hint) {
                  <p class="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <ng-icon name="lucideLightbulb" class="mt-0.5 shrink-0 text-[13px]" /> {{ r.hint }}
                  </p>
                }
              </div>
            </div>

            <div class="space-y-2">
              <div class="grid grid-cols-[1.5rem_1fr_1fr_2.5rem] items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <span>Set</span>
                <span>Weight</span>
                <span>Reps</span>
                <span class="text-center">Done</span>
              </div>
              @for (s of r.sets; track $index; let si = $index) {
                <div class="grid grid-cols-[1.5rem_1fr_1fr_2.5rem] items-center gap-2">
                  <span class="text-center text-sm font-semibold tabular-nums text-muted-foreground">{{ si + 1 }}</span>
                  <input
                    hlmInput
                    type="number"
                    inputmode="decimal"
                    class="h-9 text-center tabular-nums"
                    [(ngModel)]="s.weightKg"
                    (ngModelChange)="persist()"
                    [attr.aria-label]="'Weight kg, set ' + (si + 1)"
                    placeholder="kg"
                  />
                  <input
                    hlmInput
                    type="number"
                    inputmode="numeric"
                    class="h-9 text-center tabular-nums"
                    [(ngModel)]="s.reps"
                    (ngModelChange)="persist()"
                    [attr.aria-label]="'Reps, set ' + (si + 1)"
                    placeholder="reps"
                  />
                  <hlm-checkbox
                    class="mx-auto"
                    [(ngModel)]="s.done"
                    (ngModelChange)="onDone(s)"
                    [aria-label]="'Set ' + (si + 1) + ' done'"
                  />
                </div>
              }
            </div>

            <button hlmBtn size="sm" variant="outline" class="w-full" (click)="addSet(r)">
              <ng-icon name="lucidePlus" class="text-[15px]" /> Add set
            </button>
          </div>
        </section>
      }

      <section hlmCard>
        <div hlmCardContent>
          <div class="flex gap-2">
            <hlm-select class="min-w-0 flex-1" [(ngModel)]="pick" aria-label="Add exercise">
              <hlm-select-trigger class="w-full">
                <hlm-select-value placeholder="Add exercise…" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                @for (e of library(); track e.id) {
                  <hlm-select-item [value]="e.name">{{ e.name }}</hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
            <button hlmBtn variant="secondary" (click)="addEx()">Add</button>
          </div>
        </div>
      </section>

      @if (player.queue().length) {
        <section hlmCard>
          <div hlmCardContent class="flex items-center justify-between gap-3 py-3">
            <span class="min-w-0 truncate text-sm">
              <span class="text-muted-foreground">Now playing · </span>{{ player.current?.title }}
            </span>
            <button hlmBtn size="sm" variant="outline" (click)="player.toggle()">
              <ng-icon [name]="player.playing() ? 'lucidePause' : 'lucidePlay'" class="text-[15px]" />
              {{ player.playing() ? 'Pause' : 'Play' }}
            </button>
          </div>
        </section>
      }

      <div class="sticky bottom-20 z-10 flex gap-3 rounded-xl border bg-card/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        <button hlmBtn variant="outline" (click)="discard()">Discard</button>
        <button hlmBtn class="flex-1" (click)="finish()" [disabled]="busy()">
          {{ busy() ? 'Saving…' : 'Finish workout' }}
          @if (!busy()) { <ng-icon name="lucideCheck" class="text-[17px]" /> }
        </button>
      </div>
    </div>
  `,
})
export class SessionComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private sync = inject(SyncService);
  private toast = inject(ToastService);
  player = inject(PlayerService);
  fmt = fmtDuration;
  img = exerciseImage;
  fallback = exerciseFallback;
  onImgError(ev: Event, name: string) {
    (ev.target as HTMLImageElement).src = this.fallback(name);
  }
  name = signal('Quick workout');
  rows = signal<ExRow[]>([]);
  library = signal<Exercise[]>([]);
  elapsed = signal(0);
  rest = signal(0);
  error = signal('');
  busy = signal(false);
  pick = '';
  private clientId = uuid();
  private planId = '';
  private startedAt = new Date();
  private tick?: ReturnType<typeof setInterval>;

  async ngOnInit() {
    this.tick = setInterval(() => {
      this.elapsed.set((Date.now() - this.startedAt.getTime()) / 1000);
      if (this.rest() > 0) this.rest.update((r) => r - 1);
    }, 1000);
    try {
      this.library.set(await this.api.get<Exercise[]>('/exercises'));
    } catch {
      /* offline: library optional */
    }
    const q = this.route.snapshot.queryParamMap,
      planId = q.get('planId'),
      day = q.get('day');
    const draft = await idb.get<Draft>('drafts', 'session');
    if (draft && (!planId || draft.planId === planId)) {
      // resume an unfinished workout (survives reloads/offline)
      Object.assign(this, { clientId: draft.clientId, planId: draft.planId, startedAt: new Date(draft.startedAt) });
      this.name.set(draft.name);
      this.rows.set(draft.rows);
      return;
    }
    if (planId && day) {
      try {
        const plan = (await this.api.get<WorkoutPlan[]>('/workout-plans')).find((p) => p.id === planId);
        const d = plan?.days.find((x) => x.name === day);
        if (plan && d) {
          this.planId = plan.id;
          this.name.set(d.name);
          this.rows.set(
            d.exercises.map((e) => ({
              name: e.name,
              hint: '',
              sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, weightKg: 0, done: false })),
            })),
          );
          this.rows().forEach((r) => void this.loadHint(r));
        }
      } catch (e) {
        this.error.set(errMsg(e));
      }
    }
    this.persist();
  }

  ngOnDestroy() {
    clearInterval(this.tick);
  }

  private async loadHint(r: ExRow) {
    try {
      const p = await this.api.get<Progression>('/workout-sessions/progression', { exercise: r.name });
      const last = p.points.at(-1);
      r.hint = p.suggestion;
      if (last?.topWeightKg)
        r.sets.forEach((s) => {
          if (!s.done && !s.weightKg) s.weightKg = last.topWeightKg;
        });
      this.rows.update((x) => [...x]);
    } catch {
      /* hints are optional */
    }
  }

  persist() {
    const d: Draft = {
      key: 'session',
      clientId: this.clientId,
      name: this.name(),
      planId: this.planId,
      startedAt: this.startedAt.toISOString(),
      rows: this.rows(),
    };
    void idb.put('drafts', d);
  }
  onDone(s: SetRow) {
    if (s.done) this.rest.set(90);
    this.persist();
  }
  addSet(r: ExRow) {
    const l = r.sets.at(-1);
    r.sets.push({ reps: l?.reps ?? 10, weightKg: l?.weightKg ?? 0, done: false });
    this.persist();
  }
  removeEx(i: number) {
    this.rows.update((r) => r.filter((_, x) => x !== i));
    this.persist();
  }
  addEx() {
    if (!this.pick) return;
    const r: ExRow = {
      name: this.pick,
      hint: '',
      sets: [
        { reps: 10, weightKg: 0, done: false },
        { reps: 10, weightKg: 0, done: false },
        { reps: 10, weightKg: 0, done: false },
      ],
    };
    this.rows.update((x) => [...x, r]);
    this.pick = '';
    this.persist();
    void this.loadHint(r);
  }

  async discard() {
    if (!confirm('Discard this workout?')) return;
    await idb.del('drafts', 'session');
    await this.router.navigateByUrl('/workout');
  }

  async finish() {
    const sets: SetLog[] = [];
    for (const r of this.rows())
      r.sets
        .filter((s) => s.done)
        .forEach((s, i) =>
          sets.push({ exercise: r.name, setNo: i + 1, reps: Math.max(0, Math.round(+s.reps || 0)), weightKg: Math.max(0, +s.weightKg || 0) }),
        );
    if (!sets.length) {
      this.error.set('Mark at least one set as done.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const body: WorkoutSession = {
      clientId: this.clientId,
      name: this.name(),
      planId: this.planId,
      startedAt: this.startedAt.toISOString(),
      endedAt: new Date().toISOString(),
      sets,
    };
    try {
      const r = await this.sync.send<WorkoutSession>('POST', '/workout-sessions', body);
      await idb.del('drafts', 'session');
      this.toast.show(r.queued ? 'Saved offline. Will sync automatically.' : 'Workout saved 💪');
      await this.router.navigateByUrl('/workout');
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }
}
