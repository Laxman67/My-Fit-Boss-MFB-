import { Component, computed, input } from '@angular/core';

export interface ChartPoint { label: string; value: number }

@Component({
  selector: 'app-line-chart',
  template: `
    @if (pts().length < 2) {
      <div class="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        Add at least two entries to see a trend.
      </div>
    } @else {
      <svg viewBox="0 0 320 160" role="img" [attr.aria-label]="ariaLabel()" class="w-full">
        <defs>
          <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--chart-1)" stop-opacity="0.30" />
            <stop offset="100%" stop-color="var(--chart-1)" stop-opacity="0" />
          </linearGradient>
        </defs>

        @for (g of grid(); track $index) {
          <line x1="34" x2="306" [attr.y1]="g" [attr.y2]="g" stroke="var(--border)" stroke-dasharray="2 4" />
        }

        <polygon [attr.points]="area()" fill="url(#chartFill)" />
        <polyline
          [attr.points]="line()"
          fill="none"
          stroke="var(--chart-1)"
          stroke-width="2.5"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        @for (p of dots(); track $index) {
          <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3.5" fill="var(--chart-1)" stroke="var(--card)" stroke-width="2" />
        }

        <text x="0" y="20" font-size="10" fill="var(--muted-foreground)">{{ max() }}</text>
        <text x="0" y="132" font-size="10" fill="var(--muted-foreground)">{{ min() }}</text>
        <text x="34" y="154" font-size="9" fill="var(--muted-foreground)">{{ pts()[0].label }}</text>
        <text x="306" y="154" font-size="9" text-anchor="end" fill="var(--muted-foreground)">
          {{ pts()[pts().length - 1].label }}
        </text>

        @if (targetY() !== null) {
          <line
            x1="34"
            x2="306"
            [attr.y1]="targetY()"
            [attr.y2]="targetY()"
            stroke="var(--warn)"
            stroke-dasharray="4 4"
            stroke-width="1.5"
          />
          <text x="306" [attr.y]="targetY()! - 4" text-anchor="end" font-size="9" fill="var(--warn)">
            goal {{ target() }}
          </text>
        }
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
  private y = (v: number) => {
    const r = this.range();
    return 126 - ((v - r.lo) / (r.hi - r.lo)) * 108;
  };
  dots = computed(() => {
    const n = this.pts().length;
    return this.pts().map((p, i) => ({ x: 34 + (i * 272) / (n - 1), y: this.y(p.value) }));
  });
  line = computed(() => this.dots().map((d) => `${d.x},${d.y}`).join(' '));
  area = computed(() => {
    const d = this.dots();
    return `${d[0].x},126 ${d.map((p) => `${p.x},${p.y}`).join(' ')} ${d[d.length - 1].x},126`;
  });
  grid = computed(() => [0, 1, 2, 3].map((i) => 18 + (i * 108) / 3));
  targetY = computed(() => (this.target() ? this.y(this.target()!) : null));
  ariaLabel = computed(
    () => `Trend from ${this.pts()[0]?.value}${this.unit()} to ${this.pts().at(-1)?.value}${this.unit()}`,
  );
}
