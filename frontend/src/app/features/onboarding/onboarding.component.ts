import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ApiService } from '../../core/services/api.service';
import { Gym, Targets } from '../../core/models';
import { errMsg, getPosition } from '../../core/services/util';

const GOALS = [
  { id: 'muscle', label: '💪 Build muscle' }, { id: 'fat_loss', label: '🔥 Lose fat' },
  { id: 'strength', label: '🏋️ Get stronger' }, { id: 'general', label: '❤️ General fitness' },
];
const SPLITS = [
  { id: 'ppl', label: 'Push / Pull / Legs' }, { id: 'upper_lower', label: 'Upper / Lower' },
  { id: 'full_body', label: 'Full body' }, { id: 'muscle', label: 'Muscle-wise split' }, { id: 'custom', label: "Custom (I'll build it)" },
];

@Component({
  selector: 'app-onboarding',
  imports: [FormsModule],
  template: `
    <div class="page">
      <p class="muted">Step {{ step() }} of 4</p>
      <div class="bar" style="margin-bottom:1rem"><i [style.width.%]="step() * 25"></i></div>

      @switch (step()) {
        @case (1) {
          <h1>What's your goal?</h1>
          <div class="grid2">
            @for (g of goals; track g.id) { <button [class.primary]="goal() === g.id" (click)="goal.set(g.id)">{{ g.label }}</button> }
          </div>
          <label for="tw">Target weight (kg, optional)</label>
          <input id="tw" type="number" inputmode="decimal" [ngModel]="targetWeight()" (ngModelChange)="targetWeight.set($event)">
        }
        @case (2) {
          <h1>How do you like to train?</h1>
          <label for="split">Workout split</label>
          <select id="split" [ngModel]="split()" (ngModelChange)="split.set($event)">@for (s of splits; track s.id) { <option [value]="s.id">{{ s.label }}</option> }</select>
          <label for="days">Days per week: {{ days() }}</label>
          <input id="days" type="range" min="1" max="6" [ngModel]="days()" (ngModelChange)="days.set(+$event)">
          <p class="muted">We'll create a starter plan you can edit later.</p>
        }
        @case (3) {
          <h1>Nutrition targets</h1>
          <p class="muted">Estimated from your profile and goal. Adjust freely; these are estimates, not exact measurements.</p>
          <div class="grid2">
            <div><label for="kc">Calories</label><input id="kc" type="number" [(ngModel)]="targets.calories"></div>
            <div><label for="pr">Protein (g)</label><input id="pr" type="number" [(ngModel)]="targets.proteinG"></div>
            <div><label for="cb">Carbs (g)</label><input id="cb" type="number" [(ngModel)]="targets.carbsG"></div>
            <div><label for="ft">Fat (g)</label><input id="ft" type="number" [(ngModel)]="targets.fatG"></div>
          </div>
        }
        @case (4) {
          <h1>Add your gym</h1>
          <p class="muted">Optional. Used only for check-in while the app is open. Location is read only when you tap the button.</p>
          <label for="gn">Gym name</label><input id="gn" [(ngModel)]="gymName">
          <label for="gr">Check-in radius: {{ radius }} m</label>
          <input id="gr" type="range" min="25" max="500" step="25" [(ngModel)]="radius">
          <button class="block" style="margin-top:.6rem" (click)="saveGym()" [disabled]="busy() || !gymName.trim()">📍 Use my current location</button>
          @if (gymSaved()) { <p class="ok">Saved: {{ gymSaved() }}</p> }
        }
      }
      @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
      <div class="row" style="margin-top:1rem">
        @if (step() > 1) { <button (click)="step.set(step() - 1)">Back</button> }
        <button class="primary grow" (click)="next()" [disabled]="busy()">{{ step() === 4 ? (gymSaved() ? 'Finish' : 'Skip & finish') : 'Continue' }}</button>
      </div>
    </div>
  `,
})
export class OnboardingComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  goals = GOALS; splits = SPLITS;
  step = signal(1); busy = signal(false); error = signal(''); gymSaved = signal('');
  goal = signal(this.auth.user()?.goal ?? 'general');
  targetWeight = signal<number | null>(null);
  split = signal('full_body'); days = signal(3);
  targets: Targets = { calories: 2000, proteinG: 120, carbsG: 220, fatG: 60 };
  gymName = ''; radius = 100;
  private planKey = '';

  async next() {
    this.busy.set(true); this.error.set('');
    try {
      if (this.step() === 1) {
        await this.api.patch('/users/me', { goal: this.goal(), ...(this.targetWeight() ? { targetWeightKg: this.targetWeight() } : {}) });
      } else if (this.step() === 2) {
        await this.api.patch('/users/me', { split: this.split(), daysPerWeek: this.days() });
        const key = `${this.split()}:${this.days()}`;
        if (this.split() !== 'custom' && key !== this.planKey) {
          await this.api.post('/workout-plans/generate', { split: this.split(), days: this.days() });
          this.planKey = key; // going Back and Continue must not create duplicate plans
        }
        this.targets = await this.api.get<Targets>('/users/me/targets/suggest');
      } else if (this.step() === 3) {
        await this.api.patch('/users/me', { targets: this.targets });
      } else {
        await this.api.patch('/users/me', { onboarded: true });
        await this.auth.reloadUser();
        await this.router.navigateByUrl('/dashboard');
        return;
      }
      this.step.update((s) => s + 1);
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }

  async saveGym() {
    this.busy.set(true); this.error.set('');
    try {
      const p = await getPosition();
      const g = await this.api.post<Gym>('/gyms', { name: this.gymName.trim(), lat: p.coords.latitude, lng: p.coords.longitude, radiusM: +this.radius });
      this.gymSaved.set(g.name);
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }
}
