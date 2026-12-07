import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-meter',
  imports: [DecimalPipe],
  template: `
    <div class="row between"><span>{{ label() }}</span><span class="muted">{{ value() | number: '1.0-0' }} / {{ target() | number: '1.0-0' }} {{ unit() }}</span></div>
    <div class="bar" [class.over]="value() > target()" role="progressbar" [attr.aria-valuenow]="value()" aria-valuemin="0" [attr.aria-valuemax]="target()" [attr.aria-label]="label()"><i [style.width.%]="pct()"></i></div>
  `,
})
export class MeterComponent {
  label = input.required<string>();
  value = input.required<number>();
  target = input.required<number>();
  unit = input('');
  pct = computed(() => (this.target() > 0 ? Math.min(100, (this.value() / this.target()) * 100) : 0));
}
