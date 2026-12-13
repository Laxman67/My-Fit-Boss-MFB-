import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideCheck,
  lucideDumbbell,
  lucideFlame,
  lucideHeartPulse,
  lucideMapPin,
  lucideSparkles,
  lucideTarget,
  lucideTrophy,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { AuthService } from '../../core/auth/auth.service';
import { ApiService } from '../../core/services/api.service';
import { Gym, Targets } from '../../core/models';
import { errMsg, getPosition } from '../../core/services/util';

const GOALS = [
  { id: 'muscle', label: 'Build muscle', icon: 'lucideDumbbell' },
  { id: 'fat_loss', label: 'Lose fat', icon: 'lucideFlame' },
  { id: 'strength', label: 'Get stronger', icon: 'lucideTrophy' },
  { id: 'general', label: 'General fitness', icon: 'lucideHeartPulse' },
];
const SPLITS = [
  { id: 'ppl', label: 'Push / Pull / Legs' },
  { id: 'upper_lower', label: 'Upper / Lower' },
  { id: 'full_body', label: 'Full body' },
  { id: 'muscle', label: 'Muscle-wise split' },
  { id: 'custom', label: "Custom (I'll build it)" },
];

@Component({
  selector: 'app-onboarding',
  imports: [
    FormsModule,
    NgIcon,
    HlmButton,
    HlmInput,
    HlmLabel,
    ...HlmCardImports,
    ...HlmProgressImports,
    ...HlmSelectImports,
  ],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideFlame,
      lucideTrophy,
      lucideHeartPulse,
      lucideArrowRight,
      lucideArrowLeft,
      lucideCheck,
      lucideTarget,
      lucideSparkles,
      lucideMapPin,
    }),
  ],
  template: `
    <div class="min-h-dvh">
      <header class="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-xl">
        <div class="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <span class="text-base font-black tracking-tighter">FIT<span class="text-primary">BOSS</span></span>
          <span class="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Step {{ step() }} of 4</span>
        </div>
      </header>

      <main class="mx-auto w-full max-w-2xl px-4 py-8">
        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Set up your profile</span>
            <span class="tabular-nums">{{ step() * 25 }}%</span>
          </div>
          <hlm-progress [value]="step() * 25" [max]="100">
            <hlm-progress-indicator />
          </hlm-progress>
        </div>

        <div hlmCard class="mt-6">
          @switch (step()) {
            @case (1) {
              <div hlmCardHeader>
                <h1 hlmCardTitle class="text-2xl font-black tracking-tight">What's your goal?</h1>
                <p hlmCardDescription>We'll build your plan around this.</p>
              </div>
              <div hlmCardContent class="space-y-4">
                <div class="grid gap-3 sm:grid-cols-2">
                  @for (g of goals; track g.id) {
                    <button
                      type="button"
                      (click)="goal.set(g.id)"
                      [class]="
                        goal() === g.id
                          ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                          : 'border-border hover:border-primary/40 hover:bg-muted'
                      "
                      class="flex items-center gap-3 rounded-xl border p-4 text-left transition-all"
                    >
                      <span
                        [class]="goal() === g.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'"
                        class="grid size-10 place-items-center rounded-lg"
                      >
                        <ng-icon [name]="g.icon" class="text-[20px]" />
                      </span>
                      <span class="flex-1 font-semibold">{{ g.label }}</span>
                      @if (goal() === g.id) { <ng-icon name="lucideCheck" class="text-primary" /> }
                    </button>
                  }
                </div>

                <div class="space-y-2">
                  <label hlmLabel for="tw">Target weight (kg, optional)</label>
                  <input
                    hlmInput
                    id="tw"
                    type="number"
                    inputmode="decimal"
                    class="h-11"
                    [ngModel]="targetWeight()"
                    (ngModelChange)="targetWeight.set($event || null)"
                    placeholder="e.g. 75"
                  />
                </div>
              </div>
            }

            @case (2) {
              <div hlmCardHeader>
                <h1 hlmCardTitle class="text-2xl font-black tracking-tight">How do you like to train?</h1>
                <p hlmCardDescription>Pick a split and weekly frequency.</p>
              </div>
              <div hlmCardContent class="space-y-5">
                <div class="space-y-2">
                  <label hlmLabel for="split">Workout split</label>
                  <hlm-select class="w-full" [value]="split()" (valueChange)="split.set($any($event))">
                    <hlm-select-trigger class="w-full">
                      <hlm-select-value placeholder="Choose a split" />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      @for (s of splits; track s.id) {
                        <hlm-select-item [value]="s.id">{{ s.label }}</hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                </div>

                <div class="space-y-3">
                  <div class="flex items-center justify-between">
                    <label hlmLabel for="days">Days per week</label>
                    <span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-bold tabular-nums text-primary">{{ days() }}</span>
                  </div>
                  <input
                    id="days"
                    type="range"
                    min="1"
                    max="6"
                    [ngModel]="days()"
                    (ngModelChange)="days.set(+$event)"
                  />
                  <p class="text-sm text-muted-foreground">We'll create a starter plan you can edit later.</p>
                </div>
              </div>
            }

            @case (3) {
              <div hlmCardHeader>
                <h1 hlmCardTitle class="text-2xl font-black tracking-tight">Nutrition targets</h1>
                <p hlmCardDescription>Estimated from your profile and goal. Adjust freely.</p>
              </div>
              <div hlmCardContent class="space-y-4">
                <div class="grid grid-cols-2 gap-3">
                  <div class="space-y-2">
                    <label hlmLabel for="kc">Calories</label>
                    <input hlmInput id="kc" type="number" class="h-11" [(ngModel)]="targets.calories" />
                  </div>
                  <div class="space-y-2">
                    <label hlmLabel for="pr">Protein (g)</label>
                    <input hlmInput id="pr" type="number" class="h-11" [(ngModel)]="targets.proteinG" />
                  </div>
                  <div class="space-y-2">
                    <label hlmLabel for="cb">Carbs (g)</label>
                    <input hlmInput id="cb" type="number" class="h-11" [(ngModel)]="targets.carbsG" />
                  </div>
                  <div class="space-y-2">
                    <label hlmLabel for="ft">Fat (g)</label>
                    <input hlmInput id="ft" type="number" class="h-11" [(ngModel)]="targets.fatG" />
                  </div>
                </div>
                <p class="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  These are estimates, not exact measurements. You can change them any time.
                </p>
              </div>
            }

            @case (4) {
              <div hlmCardHeader>
                <h1 hlmCardTitle class="text-2xl font-black tracking-tight">Add your gym</h1>
                <p hlmCardDescription>Optional. Used only for check-in while the app is open.</p>
              </div>
              <div hlmCardContent class="space-y-5">
                <div class="space-y-2">
                  <label hlmLabel for="gn">Gym name</label>
                  <input hlmInput id="gn" class="h-11" [(ngModel)]="gymName" placeholder="e.g. Iron House Gym" />
                </div>

                <div class="space-y-3">
                  <div class="flex items-center justify-between">
                    <label hlmLabel for="gr">Check-in radius</label>
                    <span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-bold tabular-nums text-primary">{{ radius }} m</span>
                  </div>
                  <input id="gr" type="range" min="25" max="500" step="25" [(ngModel)]="radius" />
                </div>

                <button hlmBtn variant="outline" class="w-full" (click)="saveGym()" [disabled]="busy() || !gymName.trim()">
                  <ng-icon name="lucideMapPin" class="text-[17px]" />
                  {{ busy() ? 'Saving…' : 'Use my current location' }}
                </button>

                @if (gymSaved()) {
                  <p class="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">
                    <ng-icon name="lucideCheck" /> Saved: {{ gymSaved() }}
                  </p>
                }
              </div>
            }
          }

          @if (error()) {
            <div hlmCardContent>
              <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {{ error() }}
              </p>
            </div>
          }

          <div hlmCardFooter class="mt-2 justify-between gap-3">
            @if (step() > 1) {
              <button hlmBtn variant="outline" (click)="step.set(step() - 1)">
                <ng-icon name="lucideArrowLeft" class="text-[17px]" /> Back
              </button>
            }
            <button hlmBtn class="ms-auto min-w-36" (click)="next()" [disabled]="busy()">
              {{ step() === 4 ? (gymSaved() ? 'Finish' : 'Skip & finish') : 'Continue' }}
              @if (!busy()) { <ng-icon name="lucideArrowRight" class="text-[17px]" /> }
            </button>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class OnboardingComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  goals = GOALS;
  splits = SPLITS;
  step = signal(1);
  busy = signal(false);
  error = signal('');
  gymSaved = signal('');
  goal = signal(this.auth.user()?.goal ?? 'general');
  targetWeight = signal<number | null>(null);
  split = signal('full_body');
  days = signal(3);
  targets: Targets = { calories: 2000, proteinG: 120, carbsG: 220, fatG: 60 };
  gymName = '';
  radius = 100;
  private planKey = '';

  async next() {
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.step() === 1) {
        await this.api.patch('/users/me', {
          goal: this.goal(),
          ...(this.targetWeight() ? { targetWeightKg: this.targetWeight() } : {}),
        });
      } else if (this.step() === 2) {
        await this.api.patch('/users/me', { split: this.split(), daysPerWeek: this.days() });
        const key = `${this.split()}:${this.days()}`;
        if (this.split() !== 'custom' && key !== this.planKey) {
          await this.api.post('/workout-plans/generate', { split: this.split(), days: this.days() });
          this.planKey = key;
        }
        this.targets = await this.api.get<Targets>('/users/me/targets/suggest');
      } else if (this.step() === 3) {
        await this.api.patch('/users/me', { targets: this.targets });
      } else {
        await this.api.patch('/users/me', { onboarded: true });
        await this.auth.reloadUser();
        await this.router.navigateByUrl('/dashboard');
        return;
      }
      this.step.update((s) => s + 1);
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }

  async saveGym() {
    this.busy.set(true);
    this.error.set('');
    try {
      const p = await getPosition();
      const g = await this.api.post<Gym>('/gyms', {
        name: this.gymName.trim(),
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        radiusM: +this.radius,
      });
      this.gymSaved.set(g.name);
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }
}
