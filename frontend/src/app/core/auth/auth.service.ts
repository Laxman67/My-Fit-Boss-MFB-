import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthResponse, User } from '../models';
import { API_BASE } from '../services/api.service';

const ACCESS = 'mfb.access', REFRESH = 'mfb.refresh';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly user = signal<User | null>(null);
  private refreshing: Promise<boolean> | null = null;

  get accessToken(): string | null { return localStorage.getItem(ACCESS); }
  get refreshToken(): string | null { return localStorage.getItem(REFRESH); }
  get hasSession(): boolean { return !!this.refreshToken; }

  private store(r: AuthResponse) {
    localStorage.setItem(ACCESS, r.accessToken);
    localStorage.setItem(REFRESH, r.refreshToken);
    this.user.set(r.user);
  }

  async login(email: string, password: string) {
    this.store(await firstValueFrom(this.http.post<AuthResponse>(`${API_BASE}/auth/login`, { email, password })));
  }

  async register(body: Record<string, unknown>) {
    this.store(await firstValueFrom(this.http.post<AuthResponse>(`${API_BASE}/auth/register`, body)));
  }

  /** Rotates the refresh token. Concurrent callers share one in-flight request. */
  refresh(): Promise<boolean> {
    if (!this.refreshToken) return Promise.resolve(false);
    return (this.refreshing ??= firstValueFrom(
      this.http.post<AuthResponse>(`${API_BASE}/auth/refresh`, { refreshToken: this.refreshToken }),
    )
      .then((r) => { this.store(r); return true; })
      .catch(() => false)
      .finally(() => { this.refreshing = null; }));
  }

  /** Ensures `user` is loaded. Returns false when there is no valid session. */
  async ensureUser(): Promise<boolean> {
    if (this.user()) return true;
    if (!this.hasSession) return false;
    try {
      this.user.set(await firstValueFrom(this.http.get<User>(`${API_BASE}/users/me`)));
      return true;
    } catch {
      return false;
    }
  }

  async reloadUser() { this.user.set(await firstValueFrom(this.http.get<User>(`${API_BASE}/users/me`))); }

  async logout(callApi = true) {
    const rt = this.refreshToken;
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
    this.user.set(null);
    if (callApi && rt) await firstValueFrom(this.http.post(`${API_BASE}/auth/logout`, { refreshToken: rt })).catch(() => undefined);
    await this.router.navigateByUrl('/login');
  }
}
