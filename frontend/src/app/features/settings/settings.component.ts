import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Settings } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg } from '../../core/services/util';

@Component({
  selector: 'app-settings',
  imports: [FormsModule],
  template: `
    <h1>Settings</h1>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
    <section class="card">
      <h2>Profile</h2>
      <p style="margin:0">{{ auth.user()?.name }}<br><span class="muted">{{ auth.user()?.email }}</span></p>
    </section>
    <section class="card">
      <h2>Appearance</h2>
      <label for="th">Theme</label>
      <select id="th" [ngModel]="theme()" (ngModelChange)="setTheme($event)"><option value="system">Match device</option><option value="dark">Dark</option><option value="light">Light</option></select>
    </section>
    <section class="card">
      <h2>Install on your phone</h2>
      @if (standalone) { <p class="ok" style="margin:0">✅ Running as an installed app.</p> }
      @else {
        <p style="margin-top:0"><strong>iPhone:</strong> open this site in <strong>Safari</strong>, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</p>
        <p style="margin-bottom:0"><strong>Android:</strong> open the browser menu and choose <strong>Install app</strong>.</p>
      }
    </section>
    <section class="card">
      <h2>Your data</h2>
      <button class="block" (click)="export()">⬇️ Export all my data (JSON)</button>
      <div style="margin-top:.8rem"><label for="del">Delete account: type DELETE to confirm</label>
        <div class="row"><input id="del" [(ngModel)]="confirmText" autocomplete="off"><button class="danger" [disabled]="confirmText !== 'DELETE'" (click)="deleteAccount()">Delete</button></div>
        <p class="muted">Permanently removes your profile, logs and photos.</p></div>
    </section>
    <button class="block" (click)="auth.logout()">Log out</button>
  `,
})
export class SettingsComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private themes = inject(ThemeService);
  private toast = inject(ToastService);
  theme = signal<Settings['theme']>('system'); error = signal(''); confirmText = '';
  standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  async ngOnInit() { try { this.theme.set((await this.api.get<Settings>('/settings')).theme); } catch (e) { this.error.set(errMsg(e)); } }
  async setTheme(t: Settings['theme']) {
    this.theme.set(t); this.themes.apply(t);
    try { await this.api.put('/settings', { theme: t, units: 'metric', reminders: false }); } catch (e) { this.error.set(errMsg(e)); }
  }
  async export() {
    try {
      const blob = await this.api.blob('/users/me/export');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'my-fit-boss-export.json'; a.click();
      URL.revokeObjectURL(a.href);
      this.toast.show('Export downloaded');
    } catch (e) { this.error.set(errMsg(e)); }
  }
  async deleteAccount() {
    try { await this.api.delete('/users/me'); await this.auth.logout(false); } catch (e) { this.error.set(errMsg(e)); }
  }
}
