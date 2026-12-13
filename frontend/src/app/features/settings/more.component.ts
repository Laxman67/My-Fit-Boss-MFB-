import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCamera, lucideChevronRight, lucideMapPin, lucideMusic, lucideSettings } from '@ng-icons/lucide';
import { HlmCardImports } from '@spartan-ng/helm/card';

@Component({
  selector: 'app-more',
  imports: [RouterLink, NgIcon, ...HlmCardImports],
  providers: [provideIcons({ lucideCamera, lucideChevronRight, lucideMapPin, lucideMusic, lucideSettings })],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Explore</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">More</h1>
        <p class="text-muted-foreground">Photos, check-ins, music and account.</p>
      </header>

      <section hlmCard>
        <div hlmCardContent class="divide-y py-1">
          @for (item of items; track item.path) {
            <a
              [routerLink]="item.path"
              class="group flex items-center gap-3 py-3 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span
                class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
              >
                <ng-icon [name]="item.icon" class="text-[18px]" />
              </span>
              <span class="flex-1">{{ item.label }}</span>
              <ng-icon name="lucideChevronRight" class="text-[16px] text-muted-foreground" />
            </a>
          }
        </div>
      </section>
    </div>
  `,
})
export class MoreComponent {
  items = [
    { label: 'Transformation photos', path: '/photos', icon: 'lucideCamera' },
    { label: 'Gym attendance', path: '/attendance', icon: 'lucideMapPin' },
    { label: 'Workout music', path: '/music', icon: 'lucideMusic' },
    { label: 'Settings', path: '/settings', icon: 'lucideSettings' },
  ];
}
