import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth">
      <div class="logo">My Fit <b>Boss</b></div>
      <p class="muted">Welcome back. Let's get to work.</p>
      <form class="card" [formGroup]="f" (ngSubmit)="submit()">
        <label for="email">Email</label>
        <input id="email" type="email" autocomplete="email" formControlName="email">
        <label for="pw">Password</label>
        <input id="pw" type="password" autocomplete="current-password" formControlName="password">
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <button class="primary block" style="margin-top:.8rem" [disabled]="f.invalid || busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      </form>
      <p class="center muted">New here? <a routerLink="/register">Create an account</a></p>
    </div>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  f = this.fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });
  busy = signal(false);
  error = signal('');
  async submit() {
    this.busy.set(true); this.error.set('');
    try {
      await this.auth.login(this.f.value.email!, this.f.value.password!);
      await this.router.navigateByUrl('/');
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }
}
