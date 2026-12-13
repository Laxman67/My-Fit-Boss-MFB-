import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { HlmProgressImports } from '@spartan-ng/helm/progress';

@Component({
  selector: 'app-meter',
  imports: [DecimalPipe, ...HlmProgressImports],
  template: `
    <div class="space-y-1.5">
      <div class="flex items-baseline justify-between gap-2 text-sm">
        <span class="font-medium">{{ label() }}</span>
        <span class="tabular-nums text-xs text-muted-foreground">
          {{ value() | number: '1.0-0' }} / {{ target() | number: '1.0-0' }} {{ unit() }}
        </span>
      </div>
      <hlm-progress [value]="pct()" [max]="100">
        <hlm-progress-indicator [style.background]="over() ? 'var(--warn)' : null" />
      </hlm-progress>
    </div>
  `,
})
export class MeterComponent {
  label = input.required<string>();
  value = input.required<number>();
  target = input.required<number>();
  unit = input('');
  over = computed(() => this.value() > this.target());
  pct = computed(() => (this.target() > 0 ? Math.min(100, (this.value() / this.target()) * 100) : 0));
}
