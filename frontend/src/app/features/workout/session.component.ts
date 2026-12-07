import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Exercise, Progression, SetLog, WorkoutPlan, WorkoutSession } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { idb } from '../../core/services/idb';
import { PlayerService } from '../../core/services/player.service';
import { SyncService } from '../../core/services/sync.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, fmtDuration, uuid } from '../../core/services/util';

interface SetRow { reps: number; weightKg: number; done: boolean }
interface ExRow { name: string; sets: SetRow[]; hint: string }
interface Draft { key: 'session'; clientId: string; name: string; planId: string; startedAt: string; rows: ExRow[] }

@Component({
  selector: 'app-session',
  imports: [FormsModule],
  template: `
    <div class="row between"><h1 style="margin:0">{{ name() }}</h1><span class="big" aria-label="Elapsed time">{{ fmt(elapsed()) }}</span></div>
    @if (rest() > 0) { <div class="card center" role="timer" aria-live="polite"><span class="muted">Rest</span> <span class="big">{{ fmt(rest()) }}</span> <button class="small" (click)="rest.set(0)">Skip</button></div> }
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

    @for (r of rows(); track $index; let ei = $index) {
      <section class="card">
        <div class="row between"><h2 style="margin:0">{{ r.name }}</h2><button class="small danger" (click)="removeEx(ei)" [attr.aria-label]="'Remove ' + r.name">✕</button></div>
        @if (r.hint) { <p class="muted" style="margin:.2rem 0 .4rem">💡 {{ r.hint }}</p> }
        @for (s of r.sets; track $index; let si = $index) {
          <div class="row" style="margin:.3rem 0">
            <span style="width:1.6rem">{{ si + 1 }}</span>
            <input type="number" inputmode="decimal" [(ngModel)]="s.weightKg" (ngModelChange)="persist()" [attr.aria-label]="'Weight kg, set ' + (si + 1)" placeholder="kg">
            <input type="number" inputmode="numeric" [(ngModel)]="s.reps" (ngModelChange)="persist()" [attr.aria-label]="'Reps, set ' + (si + 1)" placeholder="reps">
            <input type="checkbox" [(ngModel)]="s.done" (ngModelChange)="onDone(s)" [attr.aria-label]="'Set ' + (si + 1) + ' done'">
          </div>
        }
        <button class="small" (click)="addSet(r)">+ Set</button>
      </section>
    }
    <section class="card">
      <div class="row"><select class="grow" [(ngModel)]="pick" aria-label="Add exercise"><option value="">Add exercise…</option>@for (e of library(); track e.id) { <option [value]="e.name">{{ e.name }}</option> }</select><button (click)="addEx()">Add</button></div>
    </section>

    @if (player.queue().length) {
      <section class="card row between"><span>🎵 {{ player.current?.title }}</span><button class="small" (click)="player.toggle()">{{ player.playing() ? 'Pause' : 'Play' }}</button></section>
    }
    <div class="row"><button class="danger" (click)="discard()">Discard</button><button class="primary grow" (click)="finish()" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Finish workout' }}</button></div>
  `,
})
export class SessionComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private sync = inject(SyncService);
  private toast = inject(ToastService);
  player = inject(PlayerService);
  fmt = fmtDuration;
  name = signal('Quick workout'); rows = signal<ExRow[]>([]); library = signal<Exercise[]>([]);
  elapsed = signal(0); rest = signal(0); error = signal(''); busy = signal(false);
  pick = '';
  private clientId = uuid(); private planId = ''; private startedAt = new Date();
  private tick?: ReturnType<typeof setInterval>;

  async ngOnInit() {
    this.tick = setInterval(() => {
      this.elapsed.set((Date.now() - this.startedAt.getTime()) / 1000);
      if (this.rest() > 0) this.rest.update((r) => r - 1);
    }, 1000);
    try { this.library.set(await this.api.get<Exercise[]>('/exercises')); } catch { /* offline: library optional */ }
    const q = this.route.snapshot.queryParamMap, planId = q.get('planId'), day = q.get('day');
    const draft = await idb.get<Draft>('drafts', 'session');
    if (draft && (!planId || draft.planId === planId)) { // resume an unfinished workout (survives reloads/offline)
      Object.assign(this, { clientId: draft.clientId, planId: draft.planId, startedAt: new Date(draft.startedAt) });
      this.name.set(draft.name); this.rows.set(draft.rows);
      return;
    }
    if (planId && day) {
      try {
        const plan = (await this.api.get<WorkoutPlan[]>('/workout-plans')).find((p) => p.id === planId);
        const d = plan?.days.find((x) => x.name === day);
        if (plan && d) {
          this.planId = plan.id; this.name.set(d.name);
          this.rows.set(d.exercises.map((e) => ({ name: e.name, hint: '', sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, weightKg: 0, done: false })) })));
          this.rows().forEach((r) => void this.loadHint(r));
        }
      } catch (e) { this.error.set(errMsg(e)); }
    }
    this.persist();
  }

  ngOnDestroy() { clearInterval(this.tick); }

  private async loadHint(r: ExRow) {
    try {
      const p = await this.api.get<Progression>('/workout-sessions/progression', { exercise: r.name });
      const last = p.points.at(-1);
      r.hint = p.suggestion;
      if (last?.topWeightKg) r.sets.forEach((s) => { if (!s.done && !s.weightKg) s.weightKg = last.topWeightKg; });
      this.rows.update((x) => [...x]);
    } catch { /* hints are optional */ }
  }

  persist() {
    const d: Draft = { key: 'session', clientId: this.clientId, name: this.name(), planId: this.planId, startedAt: this.startedAt.toISOString(), rows: this.rows() };
    void idb.put('drafts', d);
  }
  onDone(s: SetRow) { if (s.done) this.rest.set(90); this.persist(); }
  addSet(r: ExRow) { const l = r.sets.at(-1); r.sets.push({ reps: l?.reps ?? 10, weightKg: l?.weightKg ?? 0, done: false }); this.persist(); }
  removeEx(i: number) { this.rows.update((r) => r.filter((_, x) => x !== i)); this.persist(); }
  addEx() {
    if (!this.pick) return;
    const r: ExRow = { name: this.pick, hint: '', sets: [{ reps: 10, weightKg: 0, done: false }, { reps: 10, weightKg: 0, done: false }, { reps: 10, weightKg: 0, done: false }] };
    this.rows.update((x) => [...x, r]); this.pick = ''; this.persist(); void this.loadHint(r);
  }

  async discard() {
    if (!confirm('Discard this workout?')) return;
    await idb.del('drafts', 'session');
    await this.router.navigateByUrl('/workout');
  }

  async finish() {
    const sets: SetLog[] = [];
    for (const r of this.rows()) r.sets.filter((s) => s.done).forEach((s, i) => sets.push({ exercise: r.name, setNo: i + 1, reps: Math.max(0, Math.round(+s.reps || 0)), weightKg: Math.max(0, +s.weightKg || 0) }));
    if (!sets.length) { this.error.set('Mark at least one set as done.'); return; }
    this.busy.set(true); this.error.set('');
    const body: WorkoutSession = { clientId: this.clientId, name: this.name(), planId: this.planId, startedAt: this.startedAt.toISOString(), endedAt: new Date().toISOString(), sets };
    try {
      const r = await this.sync.send<WorkoutSession>('POST', '/workout-sessions', body);
      await idb.del('drafts', 'session');
      this.toast.show(r.queued ? 'Saved offline. Will sync automatically.' : 'Workout saved 💪');
      await this.router.navigateByUrl('/workout');
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); }
  }
}
