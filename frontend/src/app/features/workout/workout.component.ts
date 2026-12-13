import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBadgeCheck,
  lucideCalendarDays,
  lucideChevronRight,
  lucideClock,
  lucideDumbbell,
  lucideFlame,
  lucideLayers,
  lucidePlus,
  lucideSparkles,
  lucideTrash2,
  lucideX,
  lucideZap,
} from '@ng-icons/lucide';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { Exercise, PlanDay, WorkoutPlan, WorkoutSession } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, exerciseFallback, exerciseImage, fmtDuration } from '../../core/services/util';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

@Component({
  selector: 'app-workout',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    NgIcon,
    HlmButton,
    HlmBadge,
    HlmInput,
    HlmLabel,
    ...HlmCardImports,
    ...HlmSelectImports,
    ...HlmTabsImports,
  ],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideZap,
      lucidePlus,
      lucideTrash2,
      lucideX,
      lucideLayers,
      lucideCalendarDays,
      lucideClock,
      lucideChevronRight,
      lucideSparkles,
      lucideFlame,
      lucideBadgeCheck,
    }),
  ],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Train</p>
          <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Workouts</h1>
          <p class="text-muted-foreground">Your plans, custom builder and training history.</p>
        </div>
        <a hlmBtn routerLink="/workout/session" class="h-10">
          <ng-icon name="lucideZap" class="text-[17px]" /> Quick workout
        </a>
      </header>

      <div hlmTabs [tab]="tab()" (tabActivated)="tab.set($any($event))" class="space-y-5">
        <hlm-tabs-list variant="line" class="w-full justify-start gap-4 border-b">
          <button hlmTabsTrigger="plans" class="gap-2">
            <ng-icon name="lucideLayers" class="text-[16px]" /> Plans
          </button>
          <button hlmTabsTrigger="build" class="gap-2">
            <ng-icon name="lucidePlus" class="text-[16px]" /> Build
          </button>
          <button hlmTabsTrigger="history" class="gap-2">
            <ng-icon name="lucideClock" class="text-[16px]" /> History
          </button>
        </hlm-tabs-list>

        @if (error()) {
          <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {{ error() }}
          </p>
        }

        <hlm-tabs-content hlmTabsContent="plans" class="space-y-5">
          @for (p of plans(); track p.id) {
            <section hlmCard>
              <div hlmCardContent class="space-y-4">
                <div class="relative overflow-hidden rounded-lg">
                  <img
                    [src]="img(p.name)"
                    [alt]="p.name"
                    loading="lazy"
                    (error)="onImgError($event, p.name)"
                    class="h-36 w-full object-cover"
                  />
                  <div class="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                  <div class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                    <h2 class="text-xl font-black tracking-tight text-white">{{ p.name }}</h2>
                    @if (p.active) {
                      <span hlmBadge class="bg-primary/90 text-primary-foreground">Active</span>
                    }
                  </div>
                </div>

                <div class="divide-y rounded-lg border">
                  <p class="px-3 py-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {{ p.days.length }} training day{{ p.days.length === 1 ? '' : 's' }}
                  </p>
                  @for (d of p.days; track $index) {
                    <div class="flex items-center gap-3 p-2.5">
                      <img
                        [src]="img(d.name || d.day)"
                        [alt]="d.name"
                        loading="lazy"
                        (error)="onImgError($event, d.name || d.day)"
                        class="size-12 shrink-0 rounded-md object-cover"
                      />
                      <div class="min-w-0 flex-1">
                        <div class="truncate text-sm font-semibold">{{ d.day }} · {{ d.name }}</div>
                        <div class="text-xs text-muted-foreground">{{ d.exercises.length }} exercises</div>
                      </div>
                      <a
                        hlmBtn
                        size="sm"
                        variant="secondary"
                        routerLink="/workout/session"
                        [queryParams]="{ planId: p.id, day: d.name }"
                      >
                        Start <ng-icon name="lucideChevronRight" class="text-[15px]" />
                      </a>
                    </div>
                  }
                </div>

                <div class="flex gap-2">
                  @if (!p.active) {
                    <button hlmBtn size="sm" variant="outline" (click)="activate(p)">Make active</button>
                  }
                  <button hlmBtn size="sm" variant="ghost" class="text-destructive hover:text-destructive" (click)="remove(p)">
                    <ng-icon name="lucideTrash2" class="text-[15px]" /> Delete
                  </button>
                </div>
              </div>
            </section>
          } @empty {
            <div class="rounded-xl border border-dashed p-10 text-center">
              <span class="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                <ng-icon name="lucideDumbbell" class="text-[24px]" />
              </span>
              <p class="mt-3 font-semibold">No plans yet</p>
              <p class="text-sm text-muted-foreground">Generate one below or build your own.</p>
            </div>
          }

          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle class="flex items-center gap-2">
                <ng-icon name="lucideSparkles" class="text-[18px] text-primary" /> Generate a plan
              </h2>
              <p hlmCardDescription>Pick a split and we'll build a starter routine.</p>
            </div>
            <div hlmCardContent class="space-y-4">
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="space-y-2">
                  <label hlmLabel for="gs">Split</label>
                  <hlm-select [(ngModel)]="genSplit" class="w-full">
                    <hlm-select-trigger class="w-full">
                      <hlm-select-value placeholder="Choose split" />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      <hlm-select-item value="ppl">Push / Pull / Legs</hlm-select-item>
                      <hlm-select-item value="upper_lower">Upper / Lower</hlm-select-item>
                      <hlm-select-item value="full_body">Full body</hlm-select-item>
                      <hlm-select-item value="muscle">Muscle-wise</hlm-select-item>
                    </hlm-select-content>
                  </hlm-select>
                </div>
                <div class="space-y-2">
                  <label hlmLabel for="gd">Days / week</label>
                  <hlm-select [(ngModel)]="genDays" class="w-full">
                    <hlm-select-trigger class="w-full">
                      <hlm-select-value placeholder="Days" />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      @for (n of [1, 2, 3, 4, 5, 6]; track n) {
                        <hlm-select-item [value]="n">{{ n }} days</hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                </div>
              </div>
              <button hlmBtn class="w-full" (click)="generate()">Generate plan</button>
            </div>
          </section>
        </hlm-tabs-content>

        <hlm-tabs-content hlmTabsContent="build" class="space-y-5">
          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle>Custom plan</h2>
              <p hlmCardDescription>Build a routine from your exercise library.</p>
            </div>
            <div hlmCardContent class="space-y-4">
              <div class="space-y-2">
                <label hlmLabel for="pn">Plan name</label>
                <input hlmInput id="pn" [(ngModel)]="draftName" maxlength="80" class="h-10" placeholder="e.g. Summer Strength" />
              </div>

              @for (d of draftDays(); track $index; let di = $index) {
                <div class="space-y-3 rounded-xl border bg-muted/30 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Day {{ di + 1 }}</span>
                    @if (draftDays().length > 1) {
                      <button hlmBtn size="icon-sm" variant="ghost" (click)="removeDay(di)" aria-label="Remove day">
                        <ng-icon name="lucideTrash2" class="text-[15px]" />
                      </button>
                    }
                  </div>
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="space-y-2">
                      <label hlmLabel [for]="'dd' + di">Day</label>
                      <hlm-select [(ngModel)]="d.day" class="w-full">
                        <hlm-select-trigger class="w-full">
                          <hlm-select-value placeholder="Day" />
                        </hlm-select-trigger>
                        <hlm-select-content *hlmSelectPortal>
                          @for (x of days; track x) {
                            <hlm-select-item [value]="x">{{ x }}</hlm-select-item>
                          }
                        </hlm-select-content>
                      </hlm-select>
                    </div>
                    <div class="space-y-2">
                      <label hlmLabel [for]="'dn' + di">Name</label>
                      <input hlmInput [id]="'dn' + di" [(ngModel)]="d.name" class="h-9" placeholder="Chest & Triceps" />
                    </div>
                  </div>

                  @for (x of d.exercises; track $index; let ei = $index) {
                    <div class="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-2">
                      <span class="text-sm">{{ x.name }} <span class="text-muted-foreground">· {{ x.sets }}×{{ x.reps }}</span></span>
                      <button
                        hlmBtn
                        size="icon-sm"
                        variant="ghost"
                        (click)="d.exercises.splice(ei, 1)"
                        aria-label="Remove exercise"
                      >
                        <ng-icon name="lucideX" class="text-[15px]" />
                      </button>
                    </div>
                  }

                  <div class="flex flex-wrap gap-2">
                    <hlm-select class="min-w-0 flex-1" [(ngModel)]="pick[di]" [attr.aria-label]="'Add exercise to day ' + (di + 1)">
                      <hlm-select-trigger class="w-full">
                        <hlm-select-value placeholder="Add exercise…" />
                      </hlm-select-trigger>
                      <hlm-select-content *hlmSelectPortal>
                        @for (e of library(); track e.id) {
                          <hlm-select-item [value]="e.name">{{ e.name }}</hlm-select-item>
                        }
                      </hlm-select-content>
                    </hlm-select>
                    <button hlmBtn variant="secondary" (click)="addEx(d, di)">Add</button>
                  </div>
                </div>
              }

              <div class="flex flex-wrap gap-2">
                <button hlmBtn variant="outline" (click)="addDay()">
                  <ng-icon name="lucidePlus" class="text-[16px]" /> Add day
                </button>
                <button hlmBtn class="flex-1" (click)="savePlan()">Save plan</button>
              </div>
            </div>
          </section>
        </hlm-tabs-content>

        <hlm-tabs-content hlmTabsContent="history" class="space-y-3">
          @for (s of history(); track s.id) {
            <section hlmCard>
              <div hlmCardContent class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="truncate font-semibold">{{ s.name }}</p>
                  <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span class="inline-flex items-center gap-1"><ng-icon name="lucideClock" class="text-[13px]" /> {{ fmt(s.durationSec ?? 0) }}</span>
                    <span class="inline-flex items-center gap-1"><ng-icon name="lucideLayers" class="text-[13px]" /> {{ s.sets.length }} sets</span>
                    <span class="inline-flex items-center gap-1"><ng-icon name="lucideFlame" class="text-[13px]" /> {{ volume(s) }} kg</span>
                  </p>
                </div>
                <span class="shrink-0 text-xs text-muted-foreground">{{ s.startedAt | date: 'EEE d MMM' }}</span>
              </div>
            </section>
          } @empty {
            <div class="rounded-xl border border-dashed p-10 text-center">
              <p class="font-semibold">No workouts logged yet</p>
              <p class="text-sm text-muted-foreground">Finish your first session to see it here.</p>
            </div>
          }
        </hlm-tabs-content>
      </div>
    </div>
  `,
})
export class WorkoutComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  days = DAYS;
  fmt = fmtDuration;
  img = exerciseImage;
  fallback = exerciseFallback;
  onImgError(ev: Event, name: string) {
    (ev.target as HTMLImageElement).src = this.fallback(name);
  }
  tab = signal<'plans' | 'build' | 'history'>('plans');
  plans = signal<WorkoutPlan[]>([]);
  history = signal<WorkoutSession[]>([]);
  library = signal<Exercise[]>([]);
  error = signal('');
  genSplit = 'ppl';
  genDays = 3;
  draftName = '';
  pick: string[] = [];
  draftDays = signal<PlanDay[]>([{ day: 'Mon', name: '', exercises: [] }]);

  async ngOnInit() {
    await this.reload();
  }
  private async reload() {
    try {
      const [p, h, l] = await Promise.all([
        this.api.get<WorkoutPlan[]>('/workout-plans'),
        this.api.get<WorkoutSession[]>('/workout-sessions', { limit: 30 }),
        this.api.get<Exercise[]>('/exercises'),
      ]);
      this.plans.set(p);
      this.history.set(h);
      this.library.set(l);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  volume(s: WorkoutSession) {
    return Math.round(s.sets.reduce((a, x) => a + x.reps * x.weightKg, 0));
  }
  async act(fn: () => Promise<unknown>, ok: string) {
    this.error.set('');
    try {
      await fn();
      this.toast.show(ok);
      await this.reload();
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  generate() {
    return this.act(() => this.api.post('/workout-plans/generate', { split: this.genSplit, days: +this.genDays }), 'Plan created');
  }
  activate(p: WorkoutPlan) {
    return this.act(() => this.api.post(`/workout-plans/${p.id}/activate`), 'Plan activated');
  }
  remove(p: WorkoutPlan) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    return this.act(() => this.api.delete(`/workout-plans/${p.id}`), 'Plan deleted');
  }
  addDay() {
    this.draftDays.update((d) => [...d, { day: 'Mon', name: '', exercises: [] }]);
  }
  removeDay(i: number) {
    this.draftDays.update((d) => d.filter((_, x) => x !== i));
  }
  addEx(d: PlanDay, i: number) {
    const name = this.pick[i];
    if (!name) return;
    d.exercises.push({ name, sets: 3, reps: 10 });
    this.pick[i] = '';
  }
  async savePlan() {
    const days = this.draftDays().filter((d) => d.exercises.length);
    if (!this.draftName.trim() || !days.length) {
      this.error.set('Give the plan a name and add at least one exercise.');
      return;
    }
    await this.act(
      () =>
        this.api.post('/workout-plans', {
          name: this.draftName.trim(),
          split: 'custom',
          days: days.map((d) => ({ ...d, name: d.name || d.day })),
        }),
      'Plan saved',
    );
    this.draftName = '';
    this.draftDays.set([{ day: 'Mon', name: '', exercises: [] }]);
    this.tab.set('plans');
  }
}
