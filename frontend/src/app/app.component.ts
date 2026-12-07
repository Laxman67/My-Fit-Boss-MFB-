import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';
import { SyncService } from './core/services/sync.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class AppComponent {
  // Instantiate app-wide services so theme is applied and the offline queue starts flushing at boot.
  private theme = inject(ThemeService);
  private sync = inject(SyncService);
  constructor() {
    this.theme.init();
    this.sync.flush();
  }
}
