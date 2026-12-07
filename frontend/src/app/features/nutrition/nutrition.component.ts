import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Daily, DietPlan, Food, PlannedMeal, ReportDay } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { addDays, errMsg, localDate } from '../../core/services/util';
import { MeterComponent } from '../../shared/components/meter.component';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

@Component({
  selector: 'app-nutrition',
  imports: [FormsModule, MeterComponent, DecimalPipe],
  template: `
    <h1>Nutrition</h1>
    <div class="tabs" role="tablist">
      <button role="tab" [class.on]="tab() === 'today'" (click)="tab.set('today')">Day</button>
      <button role="tab" [class.on]="tab() === 'plan'" (click)="tab.set('plan')">Diet plan</button>
      <button role="tab" [class.on]="tab() === 'report'" (click)="openReport()">Report</button>
    </div>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

    @if (tab() === 'today') {
      <div class="row between" style="margin-bottom:.6rem">
        <button class="small" (click)="shift(-1)" aria-label="Previous day">‹</button>
        <strong>{{ date() === today ? 'Today' : date() }}</strong>
        <button class="small" (click)="shift(1)" [disabled]="date() >= today" aria-label="Next day">›</button>
      </div>
      @if (day(); as d) {
        <section class="card">
          <div class="row" style="align-items:baseline"><span class="big">{{ d.totals.kcal | number: '1.0-0' }}</span><span class="muted">/ {{ d.targets.calories | number: '1.0-0' }} kcal · {{ d.remaining.kcal | number: '1.0-0' }} left</span></div>
          <div style="margin-top:.6rem"><app-meter label="Protein" [value]="d.totals.proteinG" [target]="d.targets.proteinG" unit="g" /></div>
          <div style="margin-top:.5rem"><app-meter label="Carbs" [value]="d.totals.carbsG" [target]="d.targets.carbsG" unit="g" /></div>
          <div style="margin-top:.5rem"><app-meter label="Fat" [value]="d.totals.fatG" [target]="d.targets.fatG" unit="g" /></div>
          <p class="muted" style="margin-bottom:0">Values are estimates based on typical food data.</p>
        </section>

        @if (d.plan; as p) {
          <section class="card">
            <h2>Meal checklist · {{ p.name }}</h2>
            @for (m of p.meals; track $index; let i = $index) {
              <div class="row" style="padding:.35rem 0">
                <input type="checkbox" [checked]="d.completedMeals.includes(i)" [disabled]="d.completedMeals.includes(i)" (change)="complete(p, i)" [attr.aria-label]="'Mark ' + m.name + ' as eaten'">
                <div class="grow"><strong>{{ m.name }}</strong> <span class="muted">{{ m.time }}</span><div class="muted">{{ mealSummary(m) }}</div></div>
              </div>
            }
          </section>
        }

        <section class="card">
          <h2>Logged food</h2>
          <div class="list">
            @for (l of d.items; track l.id) {
              <div class="row between"><div><strong>{{ l.foodName }}</strong> <span class="muted">{{ l.grams }} g · {{ l.mealName }}</span><div class="muted">{{ l.kcal }} kcal · P{{ l.proteinG }} C{{ l.carbsG }} F{{ l.fatG }}</div></div>
                <button class="small danger" (click)="removeLog(l.id)" [attr.aria-label]="'Delete ' + l.foodName">✕</button></div>
            } @empty { <p class="muted">Nothing logged yet.</p> }
          </div>
        </section>

        <section class="card">
          <h2>Add food</h2>
          <label for="fq">Search</label><input id="fq" [ngModel]="q()" (ngModelChange)="search($event)" placeholder="e.g. rice, egg, paneer" autocomplete="off">
          <div class="list" style="max-height:200px;overflow:auto">
            @for (f of results(); track f.id) {
              <button class="block" style="justify-content:space-between;margin:.2rem 0" (click)="choose(f)" [class.primary]="chosen()?.id === f.id"><span>{{ f.name }}</span><span class="muted">{{ f.kcal100 }} kcal/100g</span></button>
            }
          </div>
          @if (chosen(); as c) {
            <div class="grid2">
              <div><label for="gr">Grams</label><input id="gr" type="number" inputmode="decimal" [(ngModel)]="grams"></div>
              <div><label for="ml">Meal</label><select id="ml" [(ngModel)]="meal">@for (m of meals; track m) { <option>{{ m }}</option> }</select></div>
            </div>
            <button class="primary block" style="margin-top:.6rem" (click)="addLog()">Add {{ c.name }}</button>
          }
          <details style="margin-top:.8rem"><summary>Create a custom food</summary>
            <label for="cn">Name</label><input id="cn" [(ngModel)]="cf.name">
            <div class="grid2">
              <div><label for="ck">kcal /100g</label><input id="ck" type="number" [(ngModel)]="cf.kcal100"></div>
              <div><label for="cs">Serving (g)</label><input id="cs" type="number" [(ngModel)]="cf.servingG"></div>
              <div><label for="cp">Protein /100g</label><input id="cp" type="number" [(ngModel)]="cf.prot100"></div>
              <div><label for="cc">Carbs /100g</label><input id="cc" type="number" [(ngModel)]="cf.carb100"></div>
              <div><label for="cf">Fat /100g</label><input id="cf" type="number" [(ngModel)]="cf.fat100"></div>
            </div>
            <button class="block" style="margin-top:.6rem" (click)="createFood()">Save food</button>
          </details>
        </section>
      }
    }

    @if (tab() === 'plan') {
      @for (p of plans(); track p.id) {
        <section class="card">
          <div class="row between"><h2 style="margin:0">{{ p.name }}</h2>@if (p.active) { <span class="chip on">Active</span> }</div>
          @for (m of p.meals; track $index) { <p class="muted" style="margin:.3rem 0"><strong>{{ m.name }}</strong> {{ m.time }}: {{ mealSummary(m) }}</p> }
          <div class="row">@if (!p.active) { <button class="small" (click)="activate(p)">Make active</button> }<button class="small danger" (click)="deletePlan(p)">Delete</button></div>
        </section>
      }
      <section class="card">
        <h2>Create diet plan</h2>
        <label for="dn">Plan name</label><input id="dn" [(ngModel)]="dpName">
        @for (m of dpMeals(); track $index; let mi = $index) {
          <div class="card" style="background:var(--card2)">
            <div class="grid2"><div><label [for]="'mn' + mi">Meal</label><input [id]="'mn' + mi" [(ngModel)]="m.name"></div><div><label [for]="'mt' + mi">Time</label><input [id]="'mt' + mi" type="time" [(ngModel)]="m.time"></div></div>
            @for (it of m.items; track $index) { <div class="row between"><span>{{ foodName(it.foodId) }} · {{ it.grams }} g</span><button class="small danger" (click)="m.items.splice($index, 1)" aria-label="Remove item">✕</button></div> }
            <div class="row wrap" style="margin-top:.4rem">
              <select class="grow" [(ngModel)]="itemFood[mi]" [attr.aria-label]="'Food for meal ' + (mi + 1)"><option value="">Food…</option>@for (f of allFoods(); track f.id) { <option [value]="f.id">{{ f.name }}</option> }</select>
              <input style="width:90px" type="number" [(ngModel)]="itemGrams[mi]" placeholder="g" [attr.aria-label]="'Grams for meal ' + (mi + 1)">
              <button class="small" (click)="addItem(m, mi)">Add</button>
            </div>
          </div>
        }
        <div class="row"><button (click)="addMeal()">+ Meal</button><button class="primary grow" (click)="savePlan()">Save plan</button></div>
      </section>
    }

    @if (tab() === 'report') {
      <section class="card">
        <h2>Last 7 days</h2>
        @if (report().length) {
          <svg viewBox="0 0 300 140" role="img" aria-label="Calories per day for the last 7 days" style="width:100%">
            @for (r of report(); track r.date; let i = $index) {
              <rect [attr.x]="14 + i * 40" [attr.y]="120 - barH(r.kcal)" width="28" [attr.height]="barH(r.kcal)" rx="4" [attr.fill]="r.kcal > target() ? 'var(--warn)' : 'var(--accent)'" />
              <text [attr.x]="28 + i * 40" y="134" font-size="9" text-anchor="middle" fill="var(--muted)">{{ r.date.slice(8) }}</text>
            }
            <line x1="0" x2="300" [attr.y1]="120 - barH(target())" [attr.y2]="120 - barH(target())" stroke="var(--muted)" stroke-dasharray="3 3" />
          </svg>
          <p class="muted">Dashed line: your {{ target() | number: '1.0-0' }} kcal target. Average {{ avg() | number: '1.0-0' }} kcal/day.</p>
        }
      </section>
    }
  `,
})
export class NutritionComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  meals = MEALS; today = localDate();
  tab = signal<'today' | 'plan' | 'report'>('today');
  date = signal(this.today);
  day = signal<Daily | null>(null); plans = signal<DietPlan[]>([]); allFoods = signal<Food[]>([]);
  results = signal<Food[]>([]); chosen = signal<Food | null>(null); q = signal('');
  report = signal<ReportDay[]>([]); error = signal('');
  grams = 100; meal = 'Lunch';
  cf = { name: '', servingG: 100, kcal100: 0, prot100: 0, carb100: 0, fat100: 0, fiber100: 0 };
  dpName = ''; dpMeals = signal<PlannedMeal[]>([{ name: 'Breakfast', time: '08:00', items: [] }]); itemFood: string[] = []; itemGrams: number[] = [];
  target = computed(() => this.day()?.targets.calories ?? 2000);
  avg = computed(() => { const r = this.report(); return r.length ? r.reduce((a, x) => a + x.kcal, 0) / r.length : 0; });
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit() {
    await this.loadDay();
    try { this.allFoods.set(await this.api.get<Food[]>('/foods')); this.results.set(this.allFoods().slice(0, 8)); this.plans.set(await this.api.get<DietPlan[]>('/diet-plans')); }
    catch (e) { this.error.set(errMsg(e)); }
  }
  private async run(fn: () => Promise<unknown>, ok?: string) {
    this.error.set('');
    try { await fn(); if (ok) this.toast.show(ok); } catch (e) { this.error.set(errMsg(e)); }
  }
  loadDay() { return this.run(async () => this.day.set(await this.api.get<Daily>('/meal-logs/daily', { date: this.date() }))); }
  async shift(n: number) { this.date.set(addDays(this.date(), n)); await this.loadDay(); }
  mealSummary(m: PlannedMeal) { return m.items.map((i) => `${i.foodName ?? this.foodName(i.foodId)} ${i.grams}g`).join(', '); }
  foodName(id: string) { return this.allFoods().find((f) => f.id === id)?.name ?? 'Food'; }
  search(v: string) {
    this.q.set(v);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(async () => this.results.set(await this.api.get<Food[]>('/foods', { q: v }))), 250);
  }
  choose(f: Food) { this.chosen.set(f); this.grams = f.servingG; }
  async addLog() {
    const f = this.chosen();
    if (!f) return;
    await this.run(async () => { await this.api.post('/meal-logs', { date: this.date(), mealName: this.meal, foodId: f.id, grams: +this.grams }); this.chosen.set(null); await this.loadDay(); }, 'Added');
  }
  removeLog(id: string) { return this.run(async () => { await this.api.delete(`/meal-logs/${id}`); await this.loadDay(); }); }
  complete(p: DietPlan, i: number) { return this.run(async () => { await this.api.post(`/diet-plans/${p.id}/meals/${i}/complete`, {}, { date: this.date() }); await this.loadDay(); }, 'Meal logged'); }
  createFood() {
    return this.run(async () => {
      const f = await this.api.post<Food>('/foods', { ...this.cf, kcal100: +this.cf.kcal100, servingG: +this.cf.servingG, prot100: +this.cf.prot100, carb100: +this.cf.carb100, fat100: +this.cf.fat100 });
      this.allFoods.update((a) => [...a, f]); this.choose(f);
      this.cf = { name: '', servingG: 100, kcal100: 0, prot100: 0, carb100: 0, fat100: 0, fiber100: 0 };
    }, 'Food saved');
  }
  addMeal() { this.dpMeals.update((m) => [...m, { name: 'Meal', time: '12:00', items: [] }]); }
  addItem(m: PlannedMeal, i: number) {
    if (!this.itemFood[i] || !(this.itemGrams[i] > 0)) return;
    m.items.push({ foodId: this.itemFood[i], grams: +this.itemGrams[i] });
    this.itemFood[i] = ''; this.itemGrams[i] = 0;
  }
  savePlan() {
    const meals = this.dpMeals().filter((m) => m.items.length);
    if (!this.dpName.trim() || !meals.length) { this.error.set('Name the plan and add food to at least one meal.'); return Promise.resolve(); }
    return this.run(async () => { await this.api.post('/diet-plans', { name: this.dpName.trim(), meals }); this.plans.set(await this.api.get<DietPlan[]>('/diet-plans')); this.dpName = ''; this.dpMeals.set([{ name: 'Breakfast', time: '08:00', items: [] }]); }, 'Plan saved');
  }
  activate(p: DietPlan) { return this.run(async () => { await this.api.post(`/diet-plans/${p.id}/activate`); this.plans.set(await this.api.get<DietPlan[]>('/diet-plans')); await this.loadDay(); }, 'Plan activated'); }
  deletePlan(p: DietPlan) { if (!confirm(`Delete "${p.name}"?`)) return Promise.resolve(); return this.run(async () => { await this.api.delete(`/diet-plans/${p.id}`); this.plans.set(await this.api.get<DietPlan[]>('/diet-plans')); await this.loadDay(); }); }
  async openReport() { this.tab.set('report'); await this.run(async () => this.report.set(await this.api.get<ReportDay[]>('/nutrition/report', { to: this.today, days: 7 }))); }
  barH(v: number) { const max = Math.max(this.target() * 1.3, ...this.report().map((r) => r.kcal), 1); return Math.max(2, (v / max) * 100); }
}
