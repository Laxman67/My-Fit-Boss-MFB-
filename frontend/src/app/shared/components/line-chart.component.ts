import { Component, computed, input } from '@angular/core';

export interface ChartPoint { label: string; value: number }

@Component({
  selector: 'app-line-chart',
  template: `
    @if (pts().length < 2) {
      <p class="muted center">Add at least two entries to see a trend.</p>
    } @else {
      <svg viewBox="0 0 300 150" role="img" [attr.aria-label]="ariaLabel()" style="width:100%;height:auto">
        @if (targetY() !== null) {
          <line x1="28" x2="296" [attr.y1]="targetY()" [attr.y2]="targetY()" stroke="var(--warn)" stroke-dasharray="4 4" />
          <text x="296" [attr.y]="targetY()! - 3" text-anchor="end" font-size="9" fill="var(--warn)">goal {{ target() }}</text>
        }
        <polyline [attr.points]="line()" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" />
        @for (p of dots(); track $index) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3" fill="var(--accent)" /> }
        <text x="2" y="14" font-size="10" fill="var(--muted)">{{ max() }}</text>
        <text x="2" y="132" font-size="10" fill="var(--muted)">{{ min() }}</text>
        <text x="28" y="147" font-size="9" fill="var(--muted)">{{ pts()[0].label }}</text>
        <text x="296" y="147" font-size="9" text-anchor="end" fill="var(--muted)">{{ pts()[pts().length - 1].label }}</text>
      </svg>
    }
  `,
})
export class LineChartComponent {
  points = input.required<ChartPoint[]>();
  target = input<number | null>(null);
  unit = input('');
  pts = computed(() => this.points());
  private range = computed(() => {
    const vals = this.pts().map((p) => p.value);
    const t = this.target();
    if (t) vals.push(t);
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.1 || 1;
    return { lo: lo - pad, hi: hi + pad };
  });
  min = computed(() => Math.round(this.range().lo * 10) / 10);
  max = computed(() => Math.round(this.range().hi * 10) / 10);
  private y = (v: number) => { const r = this.range(); return 130 - ((v - r.lo) / (r.hi - r.lo)) * 112; };
  dots = computed(() => { const n = this.pts().length; return this.pts().map((p, i) => ({ x: 28 + (i * 268) / (n - 1), y: this.y(p.value) })); });
  line = computed(() => this.dots().map((d) => `${d.x},${d.y}`).join(' '));
  targetY = computed(() => (this.target() ? this.y(this.target()!) : null));
  ariaLabel = computed(() => `Trend from ${this.pts()[0]?.value}${this.unit()} to ${this.pts().at(-1)?.value}${this.unit()}`);
}
