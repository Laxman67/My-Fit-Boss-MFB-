import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideDownload,
  lucideLogOut,
  lucideMonitor,
  lucideMoon,
  lucideShieldCheck,
  lucideSmartphone,
  lucideSun,
  lucideTrash2,
  lucideUserRound,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AuthService } from '../../core/auth/auth.service';
import { Settings } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, NgIcon, HlmButton, HlmInput, HlmLabel, ...HlmCardImports],
  providers: [
    provideIcons({
      lucideUserRound,
      lucideSun,
      lucideMoon,
      lucideMonitor,
      lucideDownload,
      lucideTrash2,
      lucideSmartphone,
      lucideLogOut,
      lucideShieldCheck,
    }),
  ],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Account</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Settings</h1>
        <p class="text-muted-foreground">Profile, appearance, install and your data.</p>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      <section hlmCard>
        <div hlmCardContent class="flex items-center gap-4">
          <span class="grid size-12 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <ng-icon name="lucideUserRound" class="text-[22px]" />
          </span>
          <div class="min-w-0">
            <p class="truncate font-bold">{{ auth.user()?.name }}</p>
            <p class="truncate text-sm text-muted-foreground">{{ auth.user()?.email }}</p>
          </div>
        </div>
      </section>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle>Appearance</h2>
          <p hlmCardDescription>Choose how Fit Boss looks on this device.</p>
        </div>
        <div hlmCardContent>
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              class="flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors"
              [class]="theme() === 'light' ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'"
              (click)="setTheme('light')"
            >
              <ng-icon name="lucideSun" class="text-[20px]" /> Light
            </button>
            <button
              type="button"
              class="flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors"
              [class]="theme() === 'dark' ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'"
              (click)="setTheme('dark')"
            >
              <ng-icon name="lucideMoon" class="text-[20px]" /> Dark
            </button>
            <button
              type="button"
              class="flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors"
              [class]="theme() === 'system' ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'"
              (click)="setTheme('system')"
            >
              <ng-icon name="lucideMonitor" class="text-[20px]" /> System
            </button>
          </div>
        </div>
      </section>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle class="flex items-center gap-2">
            <ng-icon name="lucideSmartphone" class="text-[18px] text-primary" /> Install on your phone
          </h2>
        </div>
        <div hlmCardContent>
          @if (standalone) {
            <p class="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
              <ng-icon name="lucideShieldCheck" class="text-[16px]" /> Running as an installed app.
            </p>
          } @else {
            <div class="space-y-2 text-sm text-muted-foreground">
              <p><strong class="text-foreground">iPhone:</strong> open this site in <strong>Safari</strong>, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</p>
              <p><strong class="text-foreground">Android:</strong> open the browser menu and choose <strong>Install app</strong>.</p>
            </div>
          }
        </div>
      </section>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle>Your data</h2>
          <p hlmCardDescription>Export a copy or permanently delete your account.</p>
        </div>
        <div hlmCardContent class="space-y-4">
          <button hlmBtn variant="outline" class="w-full" (click)="export()">
            <ng-icon name="lucideDownload" class="text-[16px]" /> Export all my data (JSON)
          </button>
          <div class="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <label hlmLabel for="del">Type DELETE to confirm account deletion</label>
            <div class="flex gap-2">
              <input hlmInput id="del" [(ngModel)]="confirmText" autocomplete="off" class="h-10" />
              <button hlmBtn variant="destructive" [disabled]="confirmText !== 'DELETE'" (click)="deleteAccount()">
                <ng-icon name="lucideTrash2" class="text-[16px]" /> Delete
              </button>
            </div>
            <p class="text-xs text-muted-foreground">Permanently removes your profile, logs and photos. This cannot be undone.</p>
          </div>
        </div>
      </section>

      <button hlmBtn variant="outline" class="w-full" (click)="auth.logout()">
        <ng-icon name="lucideLogOut" class="text-[16px]" /> Log out
      </button>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private themes = inject(ThemeService);
  private toast = inject(ToastService);
  theme = signal<Settings['theme']>('system');
  error = signal('');
  confirmText = '';
  standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  async ngOnInit() {
    try {
      this.theme.set((await this.api.get<Settings>('/settings')).theme);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  async setTheme(t: Settings['theme']) {
    this.theme.set(t);
    this.themes.apply(t);
    try {
      await this.api.put('/settings', { theme: t, units: 'metric', reminders: false });
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  async export() {
    try {
      const blob = await this.api.blob('/users/me/export');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'my-fit-boss-export.json';
      a.click();
      URL.revokeObjectURL(a.href);
      this.toast.show('Export downloaded');
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  async deleteAccount() {
    try {
      await this.api.delete('/users/me');
      await this.auth.logout(false);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
}
