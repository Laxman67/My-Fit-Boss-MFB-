import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideApple,
  lucideChevronLeft,
  lucideChevronRight,
  lucideCircleCheck,
  lucideFlame,
  lucideListChecks,
  lucidePlus,
  lucideSearch,
  lucideSparkles,
  lucideTrash2,
  lucideUtensils,
  lucideX,
} from '@ng-icons/lucide';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { Daily, DietPlan, Food, PlannedMeal, ReportDay } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { addDays, errMsg, localDate } from '../../core/services/util';
import { MeterComponent } from '../../shared/components/meter.component';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

@Component({
  selector: 'app-nutrition',
  imports: [
    FormsModule,
    DecimalPipe,
    NgIcon,
    HlmButton,
    HlmBadge,
    HlmCheckbox,
    HlmInput,
    HlmLabel,
    ...HlmCardImports,
    ...HlmSelectImports,
    ...HlmTabsImports,
    MeterComponent,
  ],
  providers: [
    provideIcons({
      lucideApple,
      lucideFlame,
      lucideSearch,
      lucidePlus,
      lucideTrash2,
      lucideX,
      lucideChevronLeft,
      lucideChevronRight,
      lucideUtensils,
      lucideListChecks,
      lucideSparkles,
      lucideCircleCheck,
    }),
  ],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Fuel</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Nutrition</h1>
        <p class="text-muted-foreground">Track your intake and follow your diet plan.</p>
      </header>

      <div hlmTabs [tab]="tab()" (tabActivated)="onTab($any($event))" class="space-y-5">
        <hlm-tabs-list variant="line" class="w-full justify-start gap-4 border-b">
          <button hlmTabsTrigger="today" class="gap-2"><ng-icon name="lucideApple" class="text-[16px]" /> Day</button>
          <button hlmTabsTrigger="plan" class="gap-2"><ng-icon name="lucideListChecks" class="text-[16px]" /> Diet plan</button>
          <button hlmTabsTrigger="report" class="gap-2"><ng-icon name="lucideFlame" class="text-[16px]" /> Report</button>
        </hlm-tabs-list>

        @if (error()) {
          <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {{ error() }}
          </p>
        }

        <hlm-tabs-content hlmTabsContent="today" class="space-y-4">
          <div class="flex items-center justify-between rounded-xl border bg-card p-1.5">
            <button hlmBtn size="icon-sm" variant="ghost" (click)="shift(-1)" aria-label="Previous day">
              <ng-icon name="lucideChevronLeft" class="text-[17px]" />
            </button>
            <span class="text-sm font-semibold">{{ date() === today ? 'Today' : date() }}</span>
            <button
              hlmBtn
              size="icon-sm"
              variant="ghost"
              (click)="shift(1)"
              [disabled]="date() >= today"
              aria-label="Next day"
            >
              <ng-icon name="lucideChevronRight" class="text-[17px]" />
            </button>
          </div>

          @if (day(); as d) {
            <section hlmCard>
              <div hlmCardContent class="space-y-4">
                <div class="flex flex-wrap items-baseline gap-x-2">
                  <span class="text-4xl font-black tabular-nums tracking-tight">{{ d.totals.kcal | number: '1.0-0' }}</span>
                  <span class="text-sm text-muted-foreground">
                    / {{ d.targets.calories | number: '1.0-0' }} kcal ·
                    <span class="font-semibold text-foreground">{{ d.remaining.kcal | number: '1.0-0' }} left</span>
                  </span>
                </div>
                <div class="space-y-3">
                  <app-meter label="Protein" [value]="d.totals.proteinG" [target]="d.targets.proteinG" unit="g" />
                  <app-meter label="Carbs" [value]="d.totals.carbsG" [target]="d.targets.carbsG" unit="g" />
                  <app-meter label="Fat" [value]="d.totals.fatG" [target]="d.targets.fatG" unit="g" />
                </div>
                <p class="text-xs text-muted-foreground">Values are estimates based on typical food data.</p>
              </div>
            </section>

            @if (d.plan; as p) {
              <section hlmCard>
                <div hlmCardHeader>
                  <h2 hlmCardTitle class="flex items-center gap-2">
                    <ng-icon name="lucideUtensils" class="text-[18px] text-primary" /> Meal checklist
                  </h2>
                  <p hlmCardDescription>{{ p.name }}</p>
                </div>
                <div hlmCardContent class="divide-y">
                  @for (m of p.meals; track $index; let i = $index) {
                    <div class="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                      <hlm-checkbox
                        class="mt-0.5"
                        [checked]="d.completedMeals.includes(i)"
                        [disabled]="d.completedMeals.includes(i)"
                        (checkedChange)="complete(p, i)"
                        [aria-label]="'Mark ' + m.name + ' as eaten'"
                      />
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                          <span class="text-sm font-semibold">{{ m.name }}</span>
                          <span class="text-xs text-muted-foreground">{{ m.time }}</span>
                          @if (d.completedMeals.includes(i)) {
                            <span hlmBadge variant="secondary" class="ms-auto">Eaten</span>
                          }
                        </div>
                        <p class="text-xs text-muted-foreground">{{ mealSummary(m) }}</p>
                      </div>
                    </div>
                  }
                </div>
              </section>
            }

            <section hlmCard>
              <div hlmCardHeader>
                <h2 hlmCardTitle>Logged food</h2>
                <p hlmCardDescription>{{ d.items.length }} item{{ d.items.length === 1 ? '' : 's' }} today</p>
              </div>
              <div hlmCardContent class="divide-y">
                @for (l of d.items; track l.id) {
                  <div class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div class="min-w-0">
                      <div class="truncate text-sm font-semibold">
                        {{ l.foodName }} <span class="font-normal text-muted-foreground">· {{ l.grams }} g · {{ l.mealName }}</span>
                      </div>
                      <div class="text-xs text-muted-foreground">
                        {{ l.kcal }} kcal · P{{ l.proteinG }} C{{ l.carbsG }} F{{ l.fatG }}
                      </div>
                    </div>
                    <button
                      hlmBtn
                      size="icon-sm"
                      variant="ghost"
                      class="shrink-0 text-destructive hover:text-destructive"
                      (click)="removeLog(l.id)"
                      [attr.aria-label]="'Delete ' + l.foodName"
                    >
                      <ng-icon name="lucideX" class="text-[15px]" />
                    </button>
                  </div>
                } @empty {
                  <p class="py-4 text-center text-sm text-muted-foreground">Nothing logged yet.</p>
                }
              </div>
            </section>

            <section hlmCard>
              <div hlmCardHeader>
                <h2 hlmCardTitle>Add food</h2>
                <p hlmCardDescription>Search the database or create a custom food.</p>
              </div>
              <div hlmCardContent class="space-y-3">
                <div class="relative">
                  <ng-icon
                    name="lucideSearch"
                    class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    hlmInput
                    [ngModel]="q()"
                    (ngModelChange)="search($event)"
                    placeholder="e.g. rice, egg, paneer"
                    autocomplete="off"
                    class="h-10 ps-9"
                  />
                </div>

                <div class="max-h-52 divide-y overflow-auto rounded-lg border">
                  @for (f of results(); track f.id) {
                    <button
                      type="button"
                      class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                      [class.bg-accent]="chosen()?.id === f.id"
                      (click)="choose(f)"
                    >
                      <span class="truncate font-medium">{{ f.name }}</span>
                      <span class="shrink-0 text-xs text-muted-foreground">{{ f.kcal100 }} kcal/100g</span>
                    </button>
                  } @empty {
                    <p class="px-3 py-4 text-center text-sm text-muted-foreground">No matches.</p>
                  }
                </div>

                @if (chosen(); as c) {
                  <div class="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <p class="text-sm font-semibold text-primary">{{ c.name }}</p>
                    <div class="grid grid-cols-2 gap-3">
                      <div class="space-y-2">
                        <label hlmLabel for="gr">Grams</label>
                        <input hlmInput id="gr" type="number" inputmode="decimal" [(ngModel)]="grams" class="h-9" />
                      </div>
                      <div class="space-y-2">
                        <label hlmLabel for="ml">Meal</label>
                        <hlm-select [(ngModel)]="meal" class="w-full">
                          <hlm-select-trigger class="w-full">
                            <hlm-select-value placeholder="Meal" />
                          </hlm-select-trigger>
                          <hlm-select-content *hlmSelectPortal>
                            @for (m of meals; track m) {
                              <hlm-select-item [value]="m">{{ m }}</hlm-select-item>
                            }
                          </hlm-select-content>
                        </hlm-select>
                      </div>
                    </div>
                    <button hlmBtn class="w-full" (click)="addLog()">
                      <ng-icon name="lucidePlus" class="text-[16px]" /> Add {{ c.name }}
                    </button>
                  </div>
                }

                <details class="group rounded-lg border">
                  <summary
                    class="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden"
                  >
                    <ng-icon name="lucideSparkles" class="text-[16px] text-primary" /> Create a custom food
                  </summary>
                  <div class="space-y-3 border-t p-3">
                    <div class="space-y-2">
                      <label hlmLabel for="cn">Name</label>
                      <input hlmInput id="cn" [(ngModel)]="cf.name" class="h-9" />
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                      <div class="space-y-2">
                        <label hlmLabel for="ck">kcal /100g</label>
                        <input hlmInput id="ck" type="number" [(ngModel)]="cf.kcal100" class="h-9" />
                      </div>
                      <div class="space-y-2">
                        <label hlmLabel for="cs">Serving (g)</label>
                        <input hlmInput id="cs" type="number" [(ngModel)]="cf.servingG" class="h-9" />
                      </div>
                      <div class="space-y-2">
                        <label hlmLabel for="cp">Protein /100g</label>
                        <input hlmInput id="cp" type="number" [(ngModel)]="cf.prot100" class="h-9" />
                      </div>
                      <div class="space-y-2">
                        <label hlmLabel for="cc">Carbs /100g</label>
                        <input hlmInput id="cc" type="number" [(ngModel)]="cf.carb100" class="h-9" />
                      </div>
                      <div class="space-y-2">
                        <label hlmLabel for="cf">Fat /100g</label>
                        <input hlmInput id="cf" type="number" [(ngModel)]="cf.fat100" class="h-9" />
                      </div>
                    </div>
                    <button hlmBtn variant="outline" class="w-full" (click)="createFood()">Save food</button>
                  </div>
                </details>
              </div>
            </section>
          }
        </hlm-tabs-content>

        <hlm-tabs-content hlmTabsContent="plan" class="space-y-4">
          @for (p of plans(); track p.id) {
            <section hlmCard>
              <div hlmCardHeader>
                <div class="flex items-center justify-between gap-2">
                  <h2 hlmCardTitle>{{ p.name }}</h2>
                  @if (p.active) {
                    <span hlmBadge>Active</span>
                  }
                </div>
              </div>
              <div hlmCardContent class="space-y-2">
                @for (m of p.meals; track $index) {
                  <p class="text-sm">
                    <span class="font-semibold">{{ m.name }}</span>
                    <span class="text-muted-foreground"> {{ m.time }} · {{ mealSummary(m) }}</span>
                  </p>
                }
                <div class="flex gap-2 pt-2">
                  @if (!p.active) {
                    <button hlmBtn size="sm" variant="outline" (click)="activate(p)">Make active</button>
                  }
                  <button hlmBtn size="sm" variant="ghost" class="text-destructive hover:text-destructive" (click)="deletePlan(p)">
                    <ng-icon name="lucideTrash2" class="text-[15px]" /> Delete
                  </button>
                </div>
              </div>
            </section>
          } @empty {
            <div class="rounded-xl border border-dashed p-8 text-center">
              <p class="font-semibold">No diet plans yet</p>
              <p class="text-sm text-muted-foreground">Create one below to structure your meals.</p>
            </div>
          }

          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle>Create diet plan</h2>
              <p hlmCardDescription>Add meals and fill each with food.</p>
            </div>
            <div hlmCardContent class="space-y-4">
              <div class="space-y-2">
                <label hlmLabel for="dn">Plan name</label>
                <input hlmInput id="dn" [(ngModel)]="dpName" class="h-10" placeholder="e.g. Lean bulk" />
              </div>

              @for (m of dpMeals(); track $index; let mi = $index) {
                <div class="space-y-3 rounded-xl border bg-muted/30 p-3">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="space-y-2">
                      <label hlmLabel [for]="'mn' + mi">Meal</label>
                      <input hlmInput [id]="'mn' + mi" [(ngModel)]="m.name" class="h-9" />
                    </div>
                    <div class="space-y-2">
                      <label hlmLabel [for]="'mt' + mi">Time</label>
                      <input hlmInput [id]="'mt' + mi" type="time" [(ngModel)]="m.time" class="h-9" />
                    </div>
                  </div>

                  @for (it of m.items; track $index; let ii = $index) {
                    <div class="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-sm">
                      <span class="truncate">{{ foodName(it.foodId) }} · {{ it.grams }} g</span>
                      <button hlmBtn size="icon-sm" variant="ghost" (click)="m.items.splice(ii, 1)" aria-label="Remove item">
                        <ng-icon name="lucideX" class="text-[15px]" />
                      </button>
                    </div>
                  }

                  <div class="flex flex-wrap gap-2">
                    <hlm-select class="min-w-0 flex-1" [(ngModel)]="itemFood[mi]" [attr.aria-label]="'Food for meal ' + (mi + 1)">
                      <hlm-select-trigger class="w-full">
                        <hlm-select-value placeholder="Food…" />
                      </hlm-select-trigger>
                      <hlm-select-content *hlmSelectPortal>
                        @for (f of allFoods(); track f.id) {
                          <hlm-select-item [value]="f.id">{{ f.name }}</hlm-select-item>
                        }
                      </hlm-select-content>
                    </hlm-select>
                    <input
                      hlmInput
                      type="number"
                      class="h-9 w-20"
                      [(ngModel)]="itemGrams[mi]"
                      placeholder="g"
                      [attr.aria-label]="'Grams for meal ' + (mi + 1)"
                    />
                    <button hlmBtn variant="secondary" (click)="addItem(m, mi)">Add</button>
                  </div>
                </div>
              }

              <div class="flex flex-wrap gap-2">
                <button hlmBtn variant="outline" (click)="addMeal()">
                  <ng-icon name="lucidePlus" class="text-[16px]" /> Meal
                </button>
                <button hlmBtn class="flex-1" (click)="savePlan()">Save plan</button>
              </div>
            </div>
          </section>
        </hlm-tabs-content>

        <hlm-tabs-content hlmTabsContent="report" class="space-y-4">
          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle>Last 7 days</h2>
              <p hlmCardDescription>Calories per day against your target.</p>
            </div>
            <div hlmCardContent>
              @if (report().length) {
                <svg viewBox="0 0 300 140" role="img" aria-label="Calories per day for the last 7 days" class="w-full">
                  @for (r of report(); track r.date; let i = $index) {
                    <rect
                      [attr.x]="14 + i * 40"
                      [attr.y]="120 - barH(r.kcal)"
                      width="28"
                      [attr.height]="barH(r.kcal)"
                      rx="4"
                      [attr.fill]="r.kcal > target() ? 'var(--warn)' : 'var(--chart-1)'"
                    />
                    <text [attr.x]="28 + i * 40" y="134" font-size="9" text-anchor="middle" fill="var(--muted-foreground)">
                      {{ r.date.slice(8) }}
                    </text>
                  }
                  <line
                    x1="0"
                    x2="300"
                    [attr.y1]="120 - barH(target())"
                    [attr.y2]="120 - barH(target())"
                    stroke="var(--muted-foreground)"
                    stroke-dasharray="3 3"
                  />
                </svg>
                <p class="mt-3 text-xs text-muted-foreground">
                  Dashed line: your {{ target() | number: '1.0-0' }} kcal target. Average
                  {{ avg() | number: '1.0-0' }} kcal/day.
                </p>
              } @else {
                <p class="py-6 text-center text-sm text-muted-foreground">No report data yet.</p>
              }
            </div>
          </section>
        </hlm-tabs-content>
      </div>
    </div>
  `,
})
export class NutritionComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  meals = MEALS;
  today = localDate();
  tab = signal<'today' | 'plan' | 'report'>('today');
  date = signal(this.today);
  day = signal<Daily | null>(null);
  plans = signal<DietPlan[]>([]);
  allFoods = signal<Food[]>([]);
  results = signal<Food[]>([]);
  chosen = signal<Food | null>(null);
  q = signal('');
  report = signal<ReportDay[]>([]);
  error = signal('');
  grams = 100;
  meal = 'Lunch';
  cf = { name: '', servingG: 100, kcal100: 0, prot100: 0, carb100: 0, fat100: 0, fiber100: 0 };
  dpName = '';
  dpMeals = signal<PlannedMeal[]>([{ name: 'Breakfast', time: '08:00', items: [] }]);
  itemFood: string[] = [];
  itemGrams: number[] = [];
  target = computed(() => this.day()?.targets.calories ?? 2000);
  avg = computed(() => {
    const r = this.report();
    return r.length ? r.reduce((a, x) => a + x.kcal, 0) / r.length : 0;
  });
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit() {
    await this.loadDay();
    try {
      this.allFoods.set(await this.api.get<Food[]>('/foods'));
      this.results.set(this.allFoods().slice(0, 8));
      this.plans.set(await this.api.get<DietPlan[]>('/diet-plans'));
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  async onTab(t: string) {
    if (t === 'report') return this.openReport();
    this.tab.set(t as 'today' | 'plan');
  }
  private async run(fn: () => Promise<unknown>, ok?: string) {
    this.error.set('');
    try {
      await fn();
      if (ok) this.toast.show(ok);
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  loadDay() {
    return this.run(async () => this.day.set(await this.api.get<Daily>('/meal-logs/daily', { date: this.date() })));
  }
  async shift(n: number) {
    this.date.set(addDays(this.date(), n));
    await this.loadDay();
  }
  mealSummary(m: PlannedMeal) {
    return m.items.map((i) => `${i.foodName ?? this.foodName(i.foodId)} ${i.grams}g`).join(', ');
  }
  foodName(id: string) {
    return this.allFoods().find((f) => f.id === id)?.name ?? 'Food';
  }
  search(v: string) {
    this.q.set(v);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(async () => this.results.set(await this.api.get<Food[]>('/foods', { q: v }))), 250);
  }
  choose(f: Food) {
    this.chosen.set(f);
    this.grams = f.servingG;
  }
  async addLog() {
    const f = this.chosen();
    if (!f) return;
    await this.run(async () => {
      await this.api.post('/meal-logs', { date: this.date(), mealName: this.meal, foodId: f.id, grams: +this.grams });
      this.chosen.set(null);
      await this.loadDay();
    }, 'Added');
  }
  removeLog(id: string) {
    return this.run(async () => {
      await this.api.delete(`/meal-logs/${id}`);
      await this.loadDay();
    });
  }
  complete(p: DietPlan, i: number) {
    return this.run(async () => {
      await this.api.post(`/diet-plans/${p.id}/meals/${i}/complete`, {}, { date: this.date() });
      await this.loadDay();
    }, 'Meal logged');
  }
  createFood() {
    return this.run(async () => {
      const f = await this.api.post<Food>('/foods', {
        ...this.cf,
        kcal100: +this.cf.kcal100,
        servingG: +this.cf.servingG,
        prot100: +this.cf.prot100,
        carb100: +this.cf.carb100,
        fat100: +this.cf.fat100,
      });
      this.allFoods.update((a) => [...a, f]);
      this.choose(f);
      this.cf = { name: '', servingG: 100, kcal100: 0, prot100: 0, carb100: 0, fat100: 0, fiber100: 0 };
    }, 'Food saved');
  }
  addMeal() {
    this.dpMeals.update((m) => [...m, { name: 'Meal', time: '12:00', items: [] }]);
  }
  addItem(m: PlannedMeal, i: number) {
    if (!this.itemFood[i] || !(this.itemGrams[i] > 0)) return;
    m.items.push({ foodId: this.itemFood[i], grams: +this.itemGrams[i] });
    this.itemFood[i] = '';
    this.itemGrams[i] = 0;
  }
  savePlan() {
    const meals = this.dpMeals().filter((m) => m.items.length);
    if (!this.dpName.trim() || !meals.length) {
      this.error.set('Name the plan and add food to at least one meal.');
      return Promise.resolve();
    }
    return this.run(async () => {
      await this.api.post('/diet-plans', { name: this.dpName.trim(), meals });
      this.plans.set(await this.api.get<DietPlan[]>('/diet-plans'));
      this.dpName = '';
      this.dpMeals.set([{ name: 'Breakfast', time: '08:00', items: [] }]);
    }, 'Plan saved');
  }
  activate(p: DietPlan) {
    return this.run(async () => {
      await this.api.post(`/diet-plans/${p.id}/activate`);
      this.plans.set(await this.api.get<DietPlan[]>('/diet-plans'));
      await this.loadDay();
    }, 'Plan activated');
  }
  deletePlan(p: DietPlan) {
    if (!confirm(`Delete "${p.name}"?`)) return Promise.resolve();
    return this.run(async () => {
      await this.api.delete(`/diet-plans/${p.id}`);
      this.plans.set(await this.api.get<DietPlan[]>('/diet-plans'));
      await this.loadDay();
    });
  }
  async openReport() {
    this.tab.set('report');
    await this.run(async () => this.report.set(await this.api.get<ReportDay[]>('/nutrition/report', { to: this.today, days: 7 })));
  }
  barH(v: number) {
    const max = Math.max(this.target() * 1.3, ...this.report().map((r) => r.kcal), 1);
    return Math.max(2, (v / max) * 100);
  }
}
