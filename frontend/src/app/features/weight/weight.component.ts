import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Measurement, WeightLog } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { SyncService } from '../../core/services/sync.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, localDate } from '../../core/services/util';
import { ChartPoint, LineChartComponent } from '../../shared/components/line-chart.component';

@Component({
  selector: 'app-weight',
  imports: [FormsModule, LineChartComponent, DatePipe],
  template: `
    <h1>Weight & body</h1>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
    <section class="card">
      <div class="row between"><div><span class="big">{{ latest()?.weightKg ?? '—' }}</span> <span class="muted">kg</span></div>
        <div class="center"><div class="muted">BMI</div><strong>{{ bmi() || '—' }}</strong></div></div>
      <div style="margin-top:.8rem"><app-line-chart [points]="points()" [target]="auth.user()?.targetWeightKg || null" unit=" kg" /></div>
    </section>

    <section class="card">
      <h2>Log weight</h2>
      <div class="grid2"><div><label for="wd">Date</label><input id="wd" type="date" [max]="today" [(ngModel)]="date"></div><div><label for="wk">Weight (kg)</label><input id="wk" type="number" inputmode="decimal" step="0.1" [(ngModel)]="kg"></div></div>
      <button class="primary block" style="margin-top:.6rem" (click)="log()">Save</button>
      <label for="tg">Goal weight (kg)</label>
      <div class="row"><input id="tg" type="number" inputmode="decimal" [(ngModel)]="goal"><button (click)="saveGoal()">Set</button></div>
    </section>

    <section class="card">
      <h2>Body measurements (cm)</h2>
      <div class="grid3">
        <div><label for="m1">Chest</label><input id="m1" type="number" [(ngModel)]="m.chestCm"></div>
        <div><label for="m2">Waist</label><input id="m2" type="number" [(ngModel)]="m.waistCm"></div>
        <div><label for="m3">Hips</label><input id="m3" type="number" [(ngModel)]="m.hipsCm"></div>
        <div><label for="m4">Arm</label><input id="m4" type="number" [(ngModel)]="m.armCm"></div>
        <div><label for="m5">Thigh</label><input id="m5" type="number" [(ngModel)]="m.thighCm"></div>
      </div>
      <button class="block" style="margin-top:.6rem" (click)="saveMeasurements()">Save measurements</button>
      <div class="list" style="margin-top:.6rem">
        @for (x of measurements().slice().reverse().slice(0, 5); track x.date) {
          <div class="muted">{{ x.date }}: chest {{ x.chestCm }} · waist {{ x.waistCm }} · hips {{ x.hipsCm }} · arm {{ x.armCm }} · thigh {{ x.thighCm }}</div>
        }
      </div>
    </section>

    <section class="card">
      <h2>History</h2>
      <div class="list">
        @for (l of logs().slice().reverse().slice(0, 14); track l.id) {
          <div class="row between"><span>{{ l.date | date: 'EEE d MMM' }}</span><span><strong>{{ l.weightKg }} kg</strong> <button class="small danger" (click)="remove(l)" [attr.aria-label]="'Delete entry ' + l.date">✕</button></span></div>
        } @empty { <p class="muted">No entries yet.</p> }
      </div>
    </section>
  `,
})
export class WeightComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private sync = inject(SyncService);
  private toast = inject(ToastService);
  today = localDate(); date = this.today; kg: number | null = null; goal: number | null = this.auth.user()?.targetWeightKg || null;
  m: Measurement = { date: this.today, chestCm: 0, waistCm: 0, hipsCm: 0, armCm: 0, thighCm: 0 };
  logs = signal<WeightLog[]>([]); measurements = signal<Measurement[]>([]); error = signal('');
  latest = computed(() => this.logs().at(-1));
  points = computed<ChartPoint[]>(() => this.logs().map((l) => ({ label: l.date.slice(5), value: l.weightKg })));
  bmi = computed(() => { const h = (this.auth.user()?.heightCm ?? 0) / 100, w = this.latest()?.weightKg; return h && w ? Math.round((w / (h * h)) * 10) / 10 : 0; });

  async ngOnInit() { await this.load(); }
  private async load() {
    try {
      const [l, m] = await Promise.all([this.api.get<WeightLog[]>('/weight-logs', { days: 365 }), this.api.get<Measurement[]>('/body-measurements')]);
      this.logs.set(l); this.measurements.set(m);
      const last = m.at(-1); if (last) this.m = { ...last, date: this.today };
    } catch (e) { this.error.set(errMsg(e)); }
  }
  private async run(fn: () => Promise<unknown>, ok: string) {
    this.error.set('');
    try { await fn(); this.toast.show(ok); } catch (e) { this.error.set(errMsg(e)); }
  }
  async log() {
    if (!this.kg || this.kg < 25 || this.kg > 400) { this.error.set('Enter a weight between 25 and 400 kg.'); return; }
    await this.run(async () => {
      const r = await this.sync.send<WeightLog>('POST', '/weight-logs', { date: this.date, weightKg: +this.kg! });
      if (r.queued) this.toast.show('Saved offline. Will sync automatically.'); else await this.load();
      this.kg = null;
    }, 'Weight saved');
  }
  saveGoal() { return this.run(async () => { await this.api.patch('/users/me', { targetWeightKg: +this.goal! }); await this.auth.reloadUser(); }, 'Goal updated'); }
  saveMeasurements() { return this.run(async () => { await this.api.post('/body-measurements', { ...this.m, date: this.today }); await this.load(); }, 'Measurements saved'); }
  remove(l: WeightLog) { return this.run(async () => { await this.api.delete(`/weight-logs/${l.id}`); await this.load(); }, 'Deleted'); }
}
