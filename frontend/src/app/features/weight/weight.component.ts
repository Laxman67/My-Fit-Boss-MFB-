import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucidePlus,
  lucideRuler,
  lucideScale,
  lucideTarget,
  lucideTrash2,
  lucideTrendingUp,
} from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AuthService } from '../../core/auth/auth.service';
import { Measurement, WeightLog } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { SyncService } from '../../core/services/sync.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, localDate } from '../../core/services/util';
import { ChartPoint, LineChartComponent } from '../../shared/components/line-chart.component';

@Component({
  selector: 'app-weight',
  imports: [FormsModule, DatePipe, NgIcon, HlmButton, HlmInput, HlmLabel, ...HlmCardImports, LineChartComponent],
  providers: [
    provideIcons({
      lucideScale,
      lucideTrendingUp,
      lucideRuler,
      lucideTarget,
      lucidePlus,
      lucideTrash2,
      lucideActivity,
    }),
  ],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Progress</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Weight & body</h1>
        <p class="text-muted-foreground">Track the trend, not the daily noise.</p>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      <section hlmCard>
        <div hlmCardContent class="space-y-5">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div class="flex items-baseline gap-2">
              <span class="text-5xl font-black tabular-nums tracking-tighter">{{ latest()?.weightKg ?? '—' }}</span>
              <span class="text-sm font-medium text-muted-foreground">kg</span>
            </div>
            <div class="flex gap-3">
              <div class="rounded-lg border bg-muted/40 px-3 py-1.5 text-center">
                <div class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">BMI</div>
                <div class="text-sm font-bold tabular-nums">{{ bmi() || '—' }}</div>
              </div>
              @if (auth.user()?.targetWeightKg) {
                <div class="rounded-lg border bg-muted/40 px-3 py-1.5 text-center">
                  <div class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Goal</div>
                  <div class="text-sm font-bold tabular-nums">{{ auth.user()?.targetWeightKg }} kg</div>
                </div>
              }
            </div>
          </div>
          <app-line-chart [points]="points()" [target]="auth.user()?.targetWeightKg || null" unit=" kg" />
        </div>
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <section hlmCard>
          <div hlmCardHeader>
            <h2 hlmCardTitle class="flex items-center gap-2">
              <ng-icon name="lucideScale" class="text-[18px] text-primary" /> Log weight
            </h2>
          </div>
          <div hlmCardContent class="space-y-4">
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-2">
                <label hlmLabel for="wd">Date</label>
                <input hlmInput id="wd" type="date" [max]="today" [(ngModel)]="date" class="h-10" />
              </div>
              <div class="space-y-2">
                <label hlmLabel for="wk">Weight (kg)</label>
                <input hlmInput id="wk" type="number" inputmode="decimal" step="0.1" [(ngModel)]="kg" class="h-10" />
              </div>
            </div>
            <button hlmBtn class="w-full" (click)="log()">
              <ng-icon name="lucidePlus" class="text-[16px]" /> Save weight
            </button>
            <div class="space-y-2 border-t pt-4">
              <label hlmLabel for="tg" class="flex items-center gap-1.5">
                <ng-icon name="lucideTarget" class="text-[15px] text-primary" /> Goal weight (kg)
              </label>
              <div class="flex gap-2">
                <input hlmInput id="tg" type="number" inputmode="decimal" [(ngModel)]="goal" class="h-10" />
                <button hlmBtn variant="outline" (click)="saveGoal()">Set</button>
              </div>
            </div>
          </div>
        </section>

        <section hlmCard>
          <div hlmCardHeader>
            <h2 hlmCardTitle class="flex items-center gap-2">
              <ng-icon name="lucideRuler" class="text-[18px] text-primary" /> Body measurements
            </h2>
            <p hlmCardDescription>All in centimetres.</p>
          </div>
          <div hlmCardContent class="space-y-4">
            <div class="grid grid-cols-3 gap-3">
              <div class="space-y-2">
                <label hlmLabel for="m1">Chest</label>
                <input hlmInput id="m1" type="number" [(ngModel)]="m.chestCm" class="h-9" />
              </div>
              <div class="space-y-2">
                <label hlmLabel for="m2">Waist</label>
                <input hlmInput id="m2" type="number" [(ngModel)]="m.waistCm" class="h-9" />
              </div>
              <div class="space-y-2">
                <label hlmLabel for="m3">Hips</label>
                <input hlmInput id="m3" type="number" [(ngModel)]="m.hipsCm" class="h-9" />
              </div>
              <div class="space-y-2">
                <label hlmLabel for="m4">Arm</label>
                <input hlmInput id="m4" type="number" [(ngModel)]="m.armCm" class="h-9" />
              </div>
              <div class="space-y-2">
                <label hlmLabel for="m5">Thigh</label>
                <input hlmInput id="m5" type="number" [(ngModel)]="m.thighCm" class="h-9" />
              </div>
            </div>
            <button hlmBtn variant="outline" class="w-full" (click)="saveMeasurements()">Save measurements</button>

            @if (measurements().length) {
              <div class="space-y-1.5 border-t pt-3">
                @for (x of measurements().slice().reverse().slice(0, 5); track x.date) {
                  <p class="text-xs text-muted-foreground">
                    <span class="font-medium text-foreground">{{ x.date }}</span> · chest {{ x.chestCm }} · waist
                    {{ x.waistCm }} · hips {{ x.hipsCm }} · arm {{ x.armCm }} · thigh {{ x.thighCm }}
                  </p>
                }
              </div>
            }
          </div>
        </section>
      </div>

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle class="flex items-center gap-2">
            <ng-icon name="lucideActivity" class="text-[18px] text-primary" /> History
          </h2>
          <p hlmCardDescription>Your last 14 entries.</p>
        </div>
        <div hlmCardContent class="divide-y">
          @for (l of logs().slice().reverse().slice(0, 14); track l.id) {
            <div class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span class="text-sm text-muted-foreground">{{ l.date | date: 'EEE d MMM' }}</span>
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold tabular-nums">{{ l.weightKg }} kg</span>
                <button
                  hlmBtn
                  size="icon-sm"
                  variant="ghost"
                  class="text-destructive hover:text-destructive"
                  (click)="remove(l)"
                  [attr.aria-label]="'Delete entry ' + l.date"
                >
                  <ng-icon name="lucideTrash2" class="text-[15px]" />
                </button>
              </div>
            </div>
          } @empty {
            <p class="py-4 text-center text-sm text-muted-foreground">No entries yet.</p>
          }
        </div>
      </section>
    </div>
  `,
})
export class WeightComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private sync = inject(SyncService);
  private toast = inject(ToastService);
  today = localDate();
  date = this.today;
  kg: number | null = null;
  goal: number | null = this.auth.user()?.targetWeightKg || null;
  m: Measurement = { date: this.today, chestCm: 0, waistCm: 0, hipsCm: 0, armCm: 0, thighCm: 0 };
  logs = signal<WeightLog[]>([]);
  measurements = signal<Measurement[]>([]);
  error = signal('');
  latest = computed(() => this.logs().at(-1));
  points = computed<ChartPoint[]>(() => this.logs().map((l) => ({ label: l.date.slice(5), value: l.weightKg })));
  bmi = computed(() => {
    const h = (this.auth.user()?.heightCm ?? 0) / 100,
      w = this.latest()?.weightKg;
    return h && w ? Math.round((w / (h * h)) * 10) / 10 : 0;
  });

  async ngOnInit() {
    await this.load();
  }
  private async load() {
    try {
      const [l, m] = await Promise.all([
        this.api.get<WeightLog[]>('/weight-logs', { days: 365 }),
        this.api.get<Measurement[]>('/body-measurements'),
      ]);
      this.logs.set(l);
      this.measurements.set(m);
      const last = m.at(-1);
      if (last) this.m = { ...last, date: this.today };
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  private async run(fn: () => Promise<unknown>, ok: string) {
    this.error.set('');
    try {
      await fn();
      this.toast.show(ok);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  async log() {
    if (!this.kg || this.kg < 25 || this.kg > 400) {
      this.error.set('Enter a weight between 25 and 400 kg.');
      return;
    }
    await this.run(async () => {
      const r = await this.sync.send<WeightLog>('POST', '/weight-logs', { date: this.date, weightKg: +this.kg! });
      if (r.queued) this.toast.show('Saved offline. Will sync automatically.');
      else await this.load();
      this.kg = null;
    }, 'Weight saved');
  }
  saveGoal() {
    return this.run(async () => {
      await this.api.patch('/users/me', { targetWeightKg: +this.goal! });
      await this.auth.reloadUser();
    }, 'Goal updated');
  }
  saveMeasurements() {
    return this.run(async () => {
      await this.api.post('/body-measurements', { ...this.m, date: this.today });
      await this.load();
    }, 'Measurements saved');
  }
  remove(l: WeightLog) {
    return this.run(async () => {
      await this.api.delete(`/weight-logs/${l.id}`);
      await this.load();
    }, 'Deleted');
  }
}
