import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRight,
  lucideCalendar,
  lucideDumbbell,
  lucideFlame,
  lucideLock,
  lucideMail,
  lucideRuler,
  lucideUserRound,
  lucideWeight,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { AuthService } from '../../core/auth/auth.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgIcon,
    HlmButton,
    HlmInput,
    HlmLabel,
    ...HlmSelectImports,
  ],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideFlame,
      lucideArrowRight,
      lucideMail,
      lucideLock,
      lucideUserRound,
      lucideCalendar,
      lucideRuler,
      lucideWeight,
    }),
  ],
  template: `
    <div class="grid min-h-dvh lg:grid-cols-2">
      <!-- Brand panel -->
      <section class="hero-surface relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div class="absolute -right-24 -top-24 size-96 rounded-full bg-primary/25 blur-3xl"></div>
        <div class="absolute -bottom-32 -left-16 size-80 rounded-full bg-primary/10 blur-3xl"></div>

        <div class="relative flex items-center gap-2 text-lg font-black tracking-tighter">
          <span class="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <ng-icon name="lucideDumbbell" class="text-[20px]" />
          </span>
          FIT<span class="text-primary">BOSS</span>
        </div>

        <div class="relative space-y-6">
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Start today</p>
          <h1 class="max-w-md text-5xl font-black leading-[0.95] tracking-tighter">
            Build the<br /><span class="text-gradient">strongest</span><br />version of you.
          </h1>
          <p class="max-w-sm text-sm leading-relaxed text-white/70">
            Create your profile and we'll generate a plan around your goal, schedule and body.
          </p>
        </div>

        <p class="relative text-xs text-white/40">© {{ year }} Fit Boss</p>
      </section>

      <!-- Form panel -->
      <section class="flex items-center justify-center px-4 py-10 sm:px-8">
        <div class="w-full max-w-lg space-y-7">
          <a routerLink="/login" class="flex items-center gap-2 text-base font-black tracking-tighter lg:hidden">
            <span class="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <ng-icon name="lucideDumbbell" class="text-[18px]" />
            </span>
            FIT<span class="text-primary">BOSS</span>
          </a>

          <div class="space-y-1.5">
            <h1 class="text-3xl font-black tracking-tight">Create your account</h1>
            <p class="text-muted-foreground">A few details so we can tailor your plan.</p>
          </div>

          <form [formGroup]="f" (ngSubmit)="submit()" class="space-y-4">
            <div class="space-y-2">
              <label hlmLabel for="name">Name</label>
              <div class="relative">
                <ng-icon name="lucideUserRound" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input hlmInput id="name" autocomplete="name" formControlName="name" class="h-11 pl-9" placeholder="Alex Carter" />
              </div>
            </div>

            <div class="space-y-2">
              <label hlmLabel for="email">Email</label>
              <div class="relative">
                <ng-icon name="lucideMail" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input hlmInput id="email" type="email" autocomplete="email" formControlName="email" class="h-11 pl-9" placeholder="you@example.com" />
              </div>
            </div>

            <div class="space-y-2">
              <label hlmLabel for="pw">Password</label>
              <div class="relative">
                <ng-icon name="lucideLock" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input hlmInput id="pw" type="password" autocomplete="new-password" formControlName="password" class="h-11 pl-9" placeholder="At least 8 characters" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-2">
                <label hlmLabel for="sex">Sex</label>
                <hlm-select formControlName="sex" class="w-full">
                  <hlm-select-trigger class="w-full">
                    <hlm-select-value placeholder="Select" />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    <hlm-select-item value="male">Male</hlm-select-item>
                    <hlm-select-item value="female">Female</hlm-select-item>
                  </hlm-select-content>
                </hlm-select>
              </div>

              <div class="space-y-2">
                <label hlmLabel for="age">Age</label>
                <div class="relative">
                  <ng-icon name="lucideCalendar" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input hlmInput id="age" type="number" inputmode="numeric" formControlName="age" class="h-9 pl-9" />
                </div>
              </div>

              <div class="space-y-2">
                <label hlmLabel for="h">Height (cm)</label>
                <div class="relative">
                  <ng-icon name="lucideRuler" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input hlmInput id="h" type="number" inputmode="decimal" formControlName="heightCm" class="h-9 pl-9" />
                </div>
              </div>

              <div class="space-y-2">
                <label hlmLabel for="w">Weight (kg)</label>
                <div class="relative">
                  <ng-icon name="lucideWeight" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input hlmInput id="w" type="number" inputmode="decimal" formControlName="weightKg" class="h-9 pl-9" />
                </div>
              </div>
            </div>

            <div class="space-y-2">
              <label hlmLabel for="lvl">Fitness level</label>
              <hlm-select formControlName="fitnessLevel" class="w-full">
                <hlm-select-trigger class="w-full">
                  <hlm-select-value placeholder="Select level" />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  <hlm-select-item value="beginner">Beginner</hlm-select-item>
                  <hlm-select-item value="intermediate">Intermediate</hlm-select-item>
                  <hlm-select-item value="advanced">Advanced</hlm-select-item>
                </hlm-select-content>
              </hlm-select>
            </div>

            @if (error()) {
              <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {{ error() }}
              </p>
            }

            <button hlmBtn size="lg" class="h-11 w-full" [disabled]="f.invalid || busy()">
              {{ busy() ? 'Creating account…' : 'Create account' }}
              @if (!busy()) { <ng-icon name="lucideArrowRight" class="text-[18px]" /> }
            </button>
          </form>

          <p class="text-center text-sm text-muted-foreground">
            Already registered?
            <a routerLink="/login" class="font-semibold text-primary hover:underline">Sign in</a>
          </p>
        </div>
      </section>
    </div>
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  year = new Date().getFullYear();
  f = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    sex: ['male'],
    age: [25, [Validators.required, Validators.min(13), Validators.max(100)]],
    heightCm: [170, [Validators.required, Validators.min(80), Validators.max(250)]],
    weightKg: [70, [Validators.required, Validators.min(25), Validators.max(400)]],
    fitnessLevel: ['beginner'],
  });
  busy = signal(false);
  error = signal('');

  async submit() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.register(this.f.getRawValue());
      await this.router.navigateByUrl('/onboarding');
    } catch (e) {
      this.error.set(e instanceof Error ? errMsg(e) : errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }
}
