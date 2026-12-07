import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth">
      <div class="logo">Join My Fit <b>Boss</b></div>
      <form class="card" [formGroup]="f" (ngSubmit)="submit()">
        <label for="name">Name</label><input id="name" autocomplete="name" formControlName="name">
        <label for="email">Email</label><input id="email" type="email" autocomplete="email" formControlName="email">
        <label for="pw">Password (min 8 characters)</label><input id="pw" type="password" autocomplete="new-password" formControlName="password">
        <div class="grid2">
          <div><label for="sex">Sex (for calorie estimates)</label>
            <select id="sex" formControlName="sex"><option value="male">Male</option><option value="female">Female</option></select></div>
          <div><label for="age">Age</label><input id="age" type="number" inputmode="numeric" formControlName="age"></div>
          <div><label for="h">Height (cm)</label><input id="h" type="number" inputmode="decimal" formControlName="heightCm"></div>
          <div><label for="w">Weight (kg)</label><input id="w" type="number" inputmode="decimal" formControlName="weightKg"></div>
        </div>
        <label for="lvl">Fitness level</label>
        <select id="lvl" formControlName="fitnessLevel"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <button class="primary block" style="margin-top:.8rem" [disabled]="f.invalid || busy()">{{ busy() ? 'Creating…' : 'Create account' }}</button>
      </form>
      <p class="center muted">Already registered? <a routerLink="/login">Sign in</a></p>
    </div>
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  f = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    sex: ['male'], age: [25, [Validators.required, Validators.min(13), Validators.max(100)]],
    heightCm: [170, [Validators.required, Validators.min(80), Validators.max(250)]],
    weightKg: [70, [Validators.required, Validators.min(25), Validators.max(400)]],
    fitnessLevel: ['beginner'],
  });
  busy = signal(false);
  error = signal('');
  async submit() {
    this.busy.set(true); this.error.set('');
    try {
      await this.auth.register(this.f.getRawValue());
      await this.router.navigateByUrl('/onboarding');
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }
}
