import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRight,
  lucideCheck,
  lucideDumbbell,
  lucideFlame,
  lucideLineChart,
  lucideLock,
  lucideMail,
  lucideUtensils,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AuthService } from '../../core/auth/auth.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, NgIcon, HlmButton, HlmInput, HlmLabel],
  providers: [
    provideIcons({
      lucideDumbbell,
      lucideFlame,
      lucideCheck,
      lucideLineChart,
      lucideUtensils,
      lucideArrowRight,
      lucideMail,
      lucideLock,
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
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Train. Track. Transform.</p>
          <h1 class="max-w-md text-5xl font-black leading-[0.95] tracking-tighter">
            Your body.<br />Your <span class="text-gradient">rulebook.</span>
          </h1>
          <p class="max-w-sm text-sm leading-relaxed text-white/70">
            Workouts, nutrition, weight and progress — one focused dashboard built to keep you consistent.
          </p>
          <ul class="space-y-3 text-sm text-white/80">
            <li class="flex items-center gap-3"><ng-icon name="lucideCheck" class="text-primary" /> Smart workout plans</li>
            <li class="flex items-center gap-3"><ng-icon name="lucideFlame" class="text-primary" /> Calorie & macro tracking</li>
            <li class="flex items-center gap-3"><ng-icon name="lucideLineChart" class="text-primary" /> Weight & photo progress</li>
            <li class="flex items-center gap-3"><ng-icon name="lucideUtensils" class="text-primary" /> Gym check-ins</li>
          </ul>
        </div>

        <p class="relative text-xs text-white/40">© {{ year }} Fit Boss</p>
      </section>

      <!-- Form panel -->
      <section class="flex items-center justify-center px-4 py-10 sm:px-8">
        <div class="w-full max-w-md space-y-7">
          <a routerLink="/dashboard" class="flex items-center gap-2 text-base font-black tracking-tighter lg:hidden">
            <span class="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <ng-icon name="lucideDumbbell" class="text-[18px]" />
            </span>
            FIT<span class="text-primary">BOSS</span>
          </a>

          <div class="space-y-1.5">
            <h1 class="text-3xl font-black tracking-tight">Welcome back</h1>
            <p class="text-muted-foreground">Let's get to work.</p>
          </div>

          <form [formGroup]="f" (ngSubmit)="submit()" class="space-y-4">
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
                <input hlmInput id="pw" type="password" autocomplete="current-password" formControlName="password" class="h-11 pl-9" placeholder="••••••••" />
              </div>
            </div>

            @if (error()) {
              <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {{ error() }}
              </p>
            }

            <button hlmBtn size="lg" class="h-11 w-full" [disabled]="f.invalid || busy()">
              {{ busy() ? 'Signing in…' : 'Sign in' }}
              @if (!busy()) { <ng-icon name="lucideArrowRight" class="text-[18px]" /> }
            </button>
          </form>

          <p class="text-center text-sm text-muted-foreground">
            New here?
            <a routerLink="/register" class="font-semibold text-primary hover:underline">Create an account</a>
          </p>
        </div>
      </section>
    </div>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  year = new Date().getFullYear();
  f = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  busy = signal(false);
  error = signal('');

  async submit() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.f.value.email!, this.f.value.password!);
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
    }
  }
}
