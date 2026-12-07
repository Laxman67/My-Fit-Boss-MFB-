import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Exercise, PlanDay, WorkoutPlan, WorkoutSession } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, fmtDuration } from '../../core/services/util';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

@Component({
  selector: 'app-workout',
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <h1>Workouts</h1>
    <div class="tabs" role="tablist">
      <button role="tab" [class.on]="tab() === 'plans'" (click)="tab.set('plans')">Plans</button>
      <button role="tab" [class.on]="tab() === 'build'" (click)="tab.set('build')">Build</button>
      <button role="tab" [class.on]="tab() === 'history'" (click)="tab.set('history')">History</button>
    </div>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

    @if (tab() === 'plans') {
      <a class="btn primary block" style="margin-bottom:.9rem" routerLink="/workout/session">⚡ Quick workout</a>
      @for (p of plans(); track p.id) {
        <section class="card">
          <div class="row between"><h2 style="margin:0">{{ p.name }}</h2>@if (p.active) { <span class="chip on">Active</span> }</div>
          <div class="list">
            @for (d of p.days; track $index) {
              <div class="row between"><div><strong>{{ d.day }}</strong> · {{ d.name }}<div class="muted">{{ d.exercises.length }} exercises</div></div>
                <a class="btn small" routerLink="/workout/session" [queryParams]="{ planId: p.id, day: d.name }">Start</a></div>
            }
          </div>
          <div class="row" style="margin-top:.6rem">
            @if (!p.active) { <button class="small" (click)="activate(p)">Make active</button> }
            <button class="small danger" (click)="remove(p)">Delete</button>
          </div>
        </section>
      } @empty { <p class="muted">No plans yet. Generate one below or build your own.</p> }
      <section class="card">
        <h2>Generate a plan</h2>
        <div class="grid2">
          <div><label for="gs">Split</label><select id="gs" [(ngModel)]="genSplit"><option value="ppl">Push/Pull/Legs</option><option value="upper_lower">Upper/Lower</option><option value="full_body">Full body</option><option value="muscle">Muscle-wise</option></select></div>
          <div><label for="gd">Days / week</label><select id="gd" [(ngModel)]="genDays">@for (n of [1,2,3,4,5,6]; track n) { <option [ngValue]="n">{{ n }}</option> }</select></div>
        </div>
        <button class="primary block" style="margin-top:.7rem" (click)="generate()">Generate</button>
      </section>
    }

    @if (tab() === 'build') {
      <section class="card">
        <h2>Custom plan</h2>
        <label for="pn">Plan name</label><input id="pn" [(ngModel)]="draftName" maxlength="80">
        @for (d of draftDays(); track $index) {
          <div class="card" style="background:var(--card2)">
            <div class="grid2">
              <div><label [for]="'dd' + $index">Day</label><select [id]="'dd' + $index" [(ngModel)]="d.day">@for (x of days; track x) { <option>{{ x }}</option> }</select></div>
              <div><label [for]="'dn' + $index">Name</label><input [id]="'dn' + $index" [(ngModel)]="d.name" placeholder="e.g. Chest & Triceps"></div>
            </div>
            @for (x of d.exercises; track $index) {
              <div class="row between" style="padding:.3rem 0"><span>{{ x.name }} · {{ x.sets }}×{{ x.reps }}</span><button class="small danger" (click)="d.exercises.splice($index, 1)" aria-label="Remove exercise">✕</button></div>
            }
            <div class="row wrap" style="margin-top:.4rem">
              <select class="grow" [(ngModel)]="pick[$index]" [attr.aria-label]="'Add exercise to day ' + ($index + 1)"><option value="">Add exercise…</option>@for (e of library(); track e.id) { <option [value]="e.name">{{ e.name }}</option> }</select>
              <button class="small" (click)="addEx(d, $index)">Add</button>
            </div>
          </div>
        }
        <div class="row"><button (click)="addDay()">+ Add day</button><button class="primary grow" (click)="savePlan()">Save plan</button></div>
      </section>
    }

    @if (tab() === 'history') {
      @for (s of history(); track s.id) {
        <section class="card">
          <div class="row between"><strong>{{ s.name }}</strong><span class="muted">{{ s.startedAt | date: 'EEE d MMM, h:mm a' }}</span></div>
          <p class="muted" style="margin:.3rem 0 0">{{ fmt(s.durationSec ?? 0) }} · {{ s.sets.length }} sets · {{ volume(s) }} kg volume</p>
        </section>
      } @empty { <p class="muted">No workouts logged yet.</p> }
    }
  `,
})
export class WorkoutComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  days = DAYS; fmt = fmtDuration;
  tab = signal<'plans' | 'build' | 'history'>('plans');
  plans = signal<WorkoutPlan[]>([]); history = signal<WorkoutSession[]>([]); library = signal<Exercise[]>([]);
  error = signal('');
  genSplit = 'ppl'; genDays = 3;
  draftName = ''; pick: string[] = [];
  draftDays = signal<PlanDay[]>([{ day: 'Mon', name: '', exercises: [] }]);

  async ngOnInit() { await this.reload(); }
  private async reload() {
    try {
      const [p, h, l] = await Promise.all([
        this.api.get<WorkoutPlan[]>('/workout-plans'), this.api.get<WorkoutSession[]>('/workout-sessions', { limit: 30 }), this.api.get<Exercise[]>('/exercises'),
      ]);
      this.plans.set(p); this.history.set(h); this.library.set(l);
    } catch (e) { this.error.set(errMsg(e)); }
  }
  volume(s: WorkoutSession) { return Math.round(s.sets.reduce((a, x) => a + x.reps * x.weightKg, 0)); }
  async act(fn: () => Promise<unknown>, ok: string) {
    this.error.set('');
    try { await fn(); this.toast.show(ok); await this.reload(); } catch (e) { this.error.set(errMsg(e)); }
  }
  generate() { return this.act(() => this.api.post('/workout-plans/generate', { split: this.genSplit, days: this.genDays }), 'Plan created'); }
  activate(p: WorkoutPlan) { return this.act(() => this.api.post(`/workout-plans/${p.id}/activate`), 'Plan activated'); }
  remove(p: WorkoutPlan) { if (confirm(`Delete "${p.name}"?`)) return this.act(() => this.api.delete(`/workout-plans/${p.id}`), 'Plan deleted'); return; }
  addDay() { this.draftDays.update((d) => [...d, { day: 'Mon', name: '', exercises: [] }]); }
  addEx(d: PlanDay, i: number) {
    const name = this.pick[i];
    if (!name) return;
    d.exercises.push({ name, sets: 3, reps: 10 });
    this.pick[i] = '';
  }
  async savePlan() {
    const days = this.draftDays().filter((d) => d.exercises.length);
    if (!this.draftName.trim() || !days.length) { this.error.set('Give the plan a name and add at least one exercise.'); return; }
    await this.act(() => this.api.post('/workout-plans', { name: this.draftName.trim(), split: 'custom', days: days.map((d) => ({ ...d, name: d.name || d.day })) }), 'Plan saved');
    this.draftName = ''; this.draftDays.set([{ day: 'Mon', name: '', exercises: [] }]); this.tab.set('plans');
  }
}
