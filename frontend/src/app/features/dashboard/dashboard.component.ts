import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucideApple,
  lucideArrowRight,
  lucideCamera,
  lucideDumbbell,
  lucideFlame,
  lucideMapPin,
  lucideMusic,
  lucideScale,
  lucideTarget,
  lucideTrendingUp,
  lucideUtensils,
  lucideZap,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { AuthService } from '../../core/auth/auth.service';
import { Dashboard } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { errMsg, exerciseFallback, exerciseImage, localDate } from '../../core/services/util';
import { MeterComponent } from '../../shared/components/meter.component';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    DecimalPipe,
    NgIcon,
    HlmButton,
    ...HlmCardImports,
    ...HlmSkeletonImports,
    MeterComponent,
  ],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideFlame,
      lucideTrendingUp,
      lucideMapPin,
      lucideScale,
      lucideUtensils,
      lucideCamera,
      lucideMusic,
      lucideZap,
      lucideArrowRight,
      lucideActivity,
      lucideTarget,
      lucideApple,
    }),
  ],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">{{ todayLabel }}</p>
          <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Hey {{ auth.user()?.name || 'athlete' }} 👊</h1>
          <p class="text-muted-foreground">Let's make today count.</p>
        </div>
        <a hlmBtn routerLink="/workout/session" class="h-10">
          <ng-icon name="lucideZap" class="text-[17px]" /> Quick workout
        </a>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      @if (d(); as d) {
        <!-- Today's workout hero -->
        <section class="hero-surface relative overflow-hidden rounded-2xl p-6 shadow-sm sm:p-8">
          @if (d.todayWorkout; as w) {
            <img
              [src]="img(w.dayName || w.planName)"
              [alt]="w.dayName"
              loading="lazy"
              (error)="onImgError($event, w.dayName || w.planName)"
              class="absolute inset-0 size-full object-cover opacity-25"
            />
            <div class="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div class="space-y-3">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-primary/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-primary">
                    Today's session
                  </span>
                  @if (d.workoutDoneToday) {
                    <span class="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                      Completed
                    </span>
                  }
                </div>
                <h2 class="text-3xl font-black tracking-tight sm:text-4xl">{{ w.dayName }}</h2>
                <p class="text-sm text-white/70">{{ w.planName }} · {{ w.exercises.length }} exercises · {{ d.workoutsThisWeek }} this week</p>
                <div class="flex flex-wrap gap-2 pt-1">
                  @for (e of w.exercises.slice(0, 4); track $index) {
                    <span class="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">{{ e.name }}</span>
                  }
                </div>
              </div>
              <a
                hlmBtn
                size="lg"
                routerLink="/workout/session"
                [queryParams]="{ planId: w.planId, day: w.dayName }"
                class="h-11 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {{ d.workoutDoneToday ? 'Train again' : 'Start workout' }}
                <ng-icon name="lucideArrowRight" class="text-[18px]" />
              </a>
            </div>
          } @else {
            <div class="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div class="space-y-2">
                <span class="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white/70">
                  Rest day
                </span>
                <h2 class="text-3xl font-black tracking-tight">Recovery is part of the plan.</h2>
                <p class="text-sm text-white/70">No session scheduled today. Move, stretch, or start something quick.</p>
              </div>
              <div class="flex shrink-0 gap-2">
                <a hlmBtn variant="secondary" routerLink="/workout">Browse plans</a>
                <a hlmBtn routerLink="/workout/session">Quick workout</a>
              </div>
            </div>
          }
        </section>

        <!-- Key stats -->
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div hlmCard>
            <div hlmCardContent class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Calories left</span>
                <span class="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><ng-icon name="lucideFlame" /></span>
              </div>
              <p class="text-3xl font-black tabular-nums tracking-tight">
                {{ d.nutrition.remaining.kcal | number: '1.0-0' }}
                <span class="text-sm font-medium text-muted-foreground">kcal</span>
              </p>
              <p class="text-xs text-muted-foreground">
                {{ d.nutrition.totals.kcal | number: '1.0-0' }} eaten · {{ d.nutrition.targets.calories | number: '1.0-0' }} target
              </p>
            </div>
          </div>

          <div hlmCard>
            <div hlmCardContent class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">This week</span>
                <span class="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><ng-icon name="lucideDumbbell" /></span>
              </div>
              <p class="text-3xl font-black tabular-nums tracking-tight">
                {{ d.workoutsThisWeek }}
                <span class="text-sm font-medium text-muted-foreground">workouts</span>
              </p>
              <p class="text-xs text-muted-foreground">Keep the streak alive.</p>
            </div>
          </div>

          <div hlmCard>
            <div hlmCardContent class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Weight</span>
                <span class="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><ng-icon name="lucideScale" /></span>
              </div>
              <p class="text-3xl font-black tabular-nums tracking-tight">
                {{ d.weight.currentKg | number: '1.0-1' }}
                <span class="text-sm font-medium text-muted-foreground">kg</span>
              </p>
              <p class="text-xs text-muted-foreground">
                {{ d.weight.changeKg > 0 ? '+' : '' }}{{ d.weight.changeKg }} kg since start
              </p>
            </div>
          </div>

          <div hlmCard>
            <div hlmCardContent class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Gym</span>
                <span class="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><ng-icon name="lucideMapPin" /></span>
              </div>
              @if (d.attendance.active) {
                <p class="text-lg font-bold leading-tight text-emerald-600 dark:text-emerald-400">Checked in</p>
                <p class="truncate text-xs text-muted-foreground">{{ d.attendance.active.gymName }}</p>
              } @else {
                <p class="text-3xl font-black tabular-nums tracking-tight">
                  {{ d.attendance.weekCount }}
                  <span class="text-sm font-medium text-muted-foreground">visits</span>
                </p>
                <p class="text-xs text-muted-foreground">{{ d.attendance.weekMinutes }} min this week</p>
              }
            </div>
          </div>
        </div>

        <div class="grid gap-6 lg:grid-cols-3">
          <!-- Nutrition -->
          <section hlmCard class="lg:col-span-2">
            <div hlmCardHeader>
              <div class="flex items-center justify-between">
                <div>
                  <h2 hlmCardTitle>Nutrition today</h2>
                  <p hlmCardDescription>Macros against your daily targets.</p>
                </div>
                <a hlmBtn variant="ghost" size="sm" routerLink="/nutrition">Log food <ng-icon name="lucideArrowRight" class="text-[15px]" /></a>
              </div>
            </div>
            <div hlmCardContent class="space-y-4">
              <div class="flex flex-wrap items-baseline gap-x-2">
                <span class="text-4xl font-black tabular-nums tracking-tight">{{ d.nutrition.totals.kcal | number: '1.0-0' }}</span>
                <span class="text-sm text-muted-foreground">of {{ d.nutrition.targets.calories | number: '1.0-0' }} kcal</span>
              </div>
              <app-meter label="Protein" [value]="d.nutrition.totals.proteinG" [target]="d.nutrition.targets.proteinG" unit="g" />
              <app-meter label="Carbs" [value]="d.nutrition.totals.carbsG" [target]="d.nutrition.targets.carbsG" unit="g" />
              <app-meter label="Fat" [value]="d.nutrition.totals.fatG" [target]="d.nutrition.targets.fatG" unit="g" />
            </div>
          </section>

          <!-- Weight -->
          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle>Body</h2>
              <p hlmCardDescription>Weight & BMI</p>
            </div>
            <div hlmCardContent class="space-y-4">
              <div class="flex items-baseline gap-2">
                <span class="text-4xl font-black tabular-nums tracking-tight">{{ d.weight.currentKg | number: '1.0-1' }}</span>
                <span class="text-sm text-muted-foreground">kg</span>
              </div>
              <div class="space-y-2 text-sm">
                <div class="flex items-center justify-between border-b pb-2">
                  <span class="text-muted-foreground">BMI</span>
                  <span class="font-semibold tabular-nums">{{ d.weight.bmi || '—' }}</span>
                </div>
                <div class="flex items-center justify-between border-b pb-2">
                  <span class="text-muted-foreground">Goal</span>
                  <span class="font-semibold tabular-nums">{{ d.weight.targetKg || '—' }} kg</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-muted-foreground">Change</span>
                  <span class="font-semibold tabular-nums">{{ d.weight.changeKg > 0 ? '+' : '' }}{{ d.weight.changeKg }} kg</span>
                </div>
              </div>
              <a hlmBtn variant="outline" size="sm" class="w-full" routerLink="/weight">
                <ng-icon name="lucideTrendingUp" class="text-[15px]" /> View progress
              </a>
            </div>
          </section>
        </div>

        <!-- Quick actions -->
        <section hlmCard>
          <div hlmCardHeader>
            <h2 hlmCardTitle>Quick actions</h2>
            <p hlmCardDescription>Everything one tap away.</p>
          </div>
          <div hlmCardContent>
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
              @for (a of actions; track a.path) {
                <a
                  [routerLink]="a.path"
                  class="group flex items-center gap-3 rounded-lg border bg-background p-3 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-accent"
                >
                  <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ng-icon [name]="a.icon" class="text-[18px]" />
                  </span>
                  <span class="truncate">{{ a.label }}</span>
                </a>
              }
            </div>
          </div>
        </section>
      } @else if (!error()) {
        <div class="space-y-4">
          <div hlmSkeleton class="h-44 w-full rounded-2xl"></div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (i of [1, 2, 3, 4]; track i) { <div hlmSkeleton class="h-28 w-full rounded-xl"></div> }
          </div>
          <div class="grid gap-6 lg:grid-cols-3">
            <div hlmSkeleton class="h-64 w-full rounded-xl lg:col-span-2"></div>
            <div hlmSkeleton class="h-64 w-full rounded-xl"></div>
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  d = signal<Dashboard | null>(null);
  error = signal('');
  img = exerciseImage;
  fallback = exerciseFallback;
  todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  actions = [
    { label: 'Weight', path: '/weight', icon: 'lucideScale' },
    { label: 'Meal', path: '/nutrition', icon: 'lucideApple' },
    { label: 'Check in', path: '/attendance', icon: 'lucideMapPin' },
    { label: 'Photo', path: '/photos', icon: 'lucideCamera' },
    { label: 'Music', path: '/music', icon: 'lucideMusic' },
    { label: 'Workout plans', path: '/workout', icon: 'lucideDumbbell' },
  ];

  onImgError(ev: Event, name: string) {
    (ev.target as HTMLImageElement).src = this.fallback(name);
  }

  async ngOnInit() {
    try {
      this.d.set(
        await this.api.get<Dashboard>('/analytics/dashboard', {
          date: localDate(),
          tz: new Date().getTimezoneOffset(),
        }),
      );
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
}
