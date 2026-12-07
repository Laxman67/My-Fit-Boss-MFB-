import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Dashboard } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { errMsg, localDate } from '../../core/services/util';
import { MeterComponent } from '../../shared/components/meter.component';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, MeterComponent, DecimalPipe],
  template: `
    <h1>Hey {{ auth.user()?.name }} 👊</h1>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
    @if (d(); as d) {
      <section class="card" aria-label="Today's workout">
        <h2>Today's workout</h2>
        @if (d.workoutDoneToday) { <p class="ok">✅ Done for today. Nice work!</p> }
        @if (d.todayWorkout; as w) {
          <div class="row between"><div><strong>{{ w.dayName }}</strong><div class="muted">{{ w.exercises.length }} exercises · {{ w.planName }}</div></div>
            <a class="btn primary" routerLink="/workout/session" [queryParams]="{ planId: w.planId, day: w.dayName }">Start</a></div>
        } @else {
          <p class="muted">Rest day, or no active plan yet.</p>
          <div class="row"><a class="btn" routerLink="/workout">Plans</a><a class="btn" routerLink="/workout/session">Quick workout</a></div>
        }
        <p class="muted" style="margin-bottom:0">{{ d.workoutsThisWeek }} workout{{ d.workoutsThisWeek === 1 ? '' : 's' }} this week</p>
      </section>

      <section class="card" aria-label="Calories">
        <div class="row between"><h2>Calories</h2><a routerLink="/nutrition">Log food →</a></div>
        <div class="row" style="align-items:baseline"><span class="big">{{ d.nutrition.totals.kcal | number: '1.0-0' }}</span><span class="muted">of {{ d.nutrition.targets.calories | number: '1.0-0' }} kcal</span></div>
        <div style="margin-top:.6rem"><app-meter label="Protein" [value]="d.nutrition.totals.proteinG" [target]="d.nutrition.targets.proteinG" unit="g" /></div>
        <div style="margin-top:.5rem"><app-meter label="Carbs" [value]="d.nutrition.totals.carbsG" [target]="d.nutrition.targets.carbsG" unit="g" /></div>
        <div style="margin-top:.5rem"><app-meter label="Fat" [value]="d.nutrition.totals.fatG" [target]="d.nutrition.targets.fatG" unit="g" /></div>
      </section>

      <div class="grid2">
        <section class="card" aria-label="Weight">
          <h2>Weight</h2>
          <span class="big">{{ d.weight.currentKg | number: '1.0-1' }}</span> <span class="muted">kg</span>
          <p class="muted" style="margin:.4rem 0 0">
            {{ d.weight.changeKg > 0 ? '+' : '' }}{{ d.weight.changeKg }} kg since start
            @if (d.weight.targetKg) { · goal {{ d.weight.targetKg }} kg }
            @if (d.weight.bmi) { · BMI {{ d.weight.bmi }} }
          </p>
        </section>
        <section class="card" aria-label="Gym attendance">
          <h2>Gym</h2>
          @if (d.attendance.active) { <span class="ok">● Checked in at {{ d.attendance.active.gymName }}</span> }
          @else { <span class="big">{{ d.attendance.weekCount }}</span> <span class="muted">visits this week</span> }
          <p class="muted" style="margin:.4rem 0 0">{{ d.attendance.weekMinutes }} min this week</p>
        </section>
      </div>

      <section class="card" aria-label="Quick actions">
        <h2>Quick actions</h2>
        <div class="grid3">
          <a class="btn" routerLink="/weight">⚖️ Weight</a><a class="btn" routerLink="/nutrition">🍽️ Meal</a><a class="btn" routerLink="/attendance">📍 Check in</a>
          <a class="btn" routerLink="/photos">📸 Photo</a><a class="btn" routerLink="/music">🎵 Music</a><a class="btn" routerLink="/workout">🏋️ Plans</a>
        </div>
      </section>
    } @else if (!error()) { <p class="muted">Loading…</p> }
  `,
})
export class DashboardComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(ApiService);
  d = signal<Dashboard | null>(null);
  error = signal('');
  async ngOnInit() {
    try { this.d.set(await this.api.get<Dashboard>('/analytics/dashboard', { date: localDate(), tz: new Date().getTimezoneOffset() })); }
    catch (e) { this.error.set(errMsg(e)); }
  }
}
