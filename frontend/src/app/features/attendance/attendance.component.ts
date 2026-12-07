import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AttendanceSession, Gym } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, fmtDuration, getPosition, haversine } from '../../core/services/util';

@Component({
  selector: 'app-attendance',
  imports: [FormsModule, DatePipe],
  template: `
    <h1>Gym attendance</h1>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

    <section class="card">
      @if (active(); as a) {
        <p class="ok" style="margin-top:0">● Checked in at {{ a.gymName }}</p>
        <div class="big center" role="timer" aria-label="Time at gym">{{ fmt(elapsed()) }}</div>
        <button class="primary block" style="margin-top:.8rem" (click)="checkOut()" [disabled]="busy()">Check out</button>
      } @else {
        <h2>Check in</h2>
        @if (!gyms().length) { <p class="muted">Add a gym below first.</p> }
        @for (g of gyms(); track g.id) {
          <div class="row between" style="padding:.4rem 0">
            <div><strong>{{ g.name }}</strong><div class="muted">{{ status(g) }}</div></div>
            <button class="primary small" (click)="checkIn(g)" [disabled]="busy()">Check in</button>
          </div>
        }
        <p class="muted">Check-in works while this app is open. Background auto-detection isn't available for installed web apps on iPhone.</p>
      }
    </section>

    <section class="card">
      <h2>Add a gym</h2>
      <label for="gn">Name</label><input id="gn" [(ngModel)]="name" maxlength="80">
      <label for="gr">Geofence radius: {{ radius }} m</label><input id="gr" type="range" min="25" max="500" step="25" [(ngModel)]="radius">
      <button class="block" style="margin-top:.6rem" (click)="addGym()" [disabled]="busy() || !name.trim()">📍 Save using my current location</button>
      @for (g of gyms(); track g.id) { <div class="row between" style="margin-top:.5rem"><span>{{ g.name }} <span class="muted">{{ g.radiusM }} m</span></span><button class="small danger" (click)="removeGym(g)" [attr.aria-label]="'Delete ' + g.name">✕</button></div> }
    </section>

    <section class="card">
      <h2>History · {{ sessions().length }} visits (30 days)</h2>
      <div class="list">
        @for (s of sessions(); track s.id) {
          <div class="row between"><span>{{ s.checkInAt | date: 'EEE d MMM, h:mm a' }}<div class="muted">{{ s.gymName }}</div></span><strong>{{ s.checkOutAt ? fmt(s.durationSec) : 'in progress' }}</strong></div>
        } @empty { <p class="muted">No visits yet.</p> }
      </div>
      <p class="muted" style="margin-bottom:0">Total time: {{ totalMin() }} min</p>
    </section>
  `,
})
export class AttendanceComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  fmt = fmtDuration;
  gyms = signal<Gym[]>([]); sessions = signal<AttendanceSession[]>([]); active = signal<AttendanceSession | null>(null);
  pos = signal<GeolocationPosition | null>(null); elapsed = signal(0); error = signal(''); busy = signal(false);
  name = ''; radius = 100;
  totalMin = computed(() => Math.round(this.sessions().reduce((a, s) => a + (s.durationSec || 0), 0) / 60));
  private watch?: number; private tick?: ReturnType<typeof setInterval>;

  async ngOnInit() {
    await this.load();
    // Foreground location only, and only while this screen is open.
    if (navigator.geolocation) this.watch = navigator.geolocation.watchPosition((p) => this.pos.set(p), () => undefined, { enableHighAccuracy: true, maximumAge: 10000 });
    this.tick = setInterval(() => { const a = this.active(); if (a) this.elapsed.set((Date.now() - new Date(a.checkInAt).getTime()) / 1000); }, 1000);
  }
  ngOnDestroy() { if (this.watch !== undefined) navigator.geolocation.clearWatch(this.watch); clearInterval(this.tick); }

  private async load() {
    try {
      const [g, s, a] = await Promise.all([this.api.get<Gym[]>('/gyms'), this.api.get<AttendanceSession[]>('/attendance', { days: 30 }), this.api.get<AttendanceSession | null>('/attendance/active')]);
      this.gyms.set(g); this.sessions.set(s); this.active.set(a);
    } catch (e) { this.error.set(errMsg(e)); }
  }
  status(g: Gym) {
    const p = this.pos();
    if (!p) return 'Locating…';
    const d = Math.round(haversine(g.lat, g.lng, p.coords.latitude, p.coords.longitude));
    return d <= g.radiusM ? `✅ Inside check-in zone (${d} m)` : `${d} m away (zone ${g.radiusM} m)`;
  }
  private async run(fn: () => Promise<unknown>, ok: string) {
    this.busy.set(true); this.error.set('');
    try { await fn(); this.toast.show(ok); await this.load(); } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }
  addGym() { return this.run(async () => { const p = await getPosition(); await this.api.post('/gyms', { name: this.name.trim(), lat: p.coords.latitude, lng: p.coords.longitude, radiusM: +this.radius }); this.name = ''; }, 'Gym saved'); }
  removeGym(g: Gym) { if (!confirm(`Delete ${g.name}?`)) return Promise.resolve(); return this.run(() => this.api.delete(`/gyms/${g.id}`), 'Gym removed'); }
  checkIn(g: Gym) { return this.run(async () => { const p = await getPosition(); await this.api.post('/attendance/check-in', { gymId: g.id, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); }, 'Checked in. Have a great workout!'); }
  checkOut() { return this.run(async () => { const p = await getPosition(); await this.api.post('/attendance/check-out', { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); }, 'Checked out'); }
}
