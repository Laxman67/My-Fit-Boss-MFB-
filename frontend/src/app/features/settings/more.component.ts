import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-more',
  imports: [RouterLink],
  template: `
    <h1>More</h1>
    <div class="list card">
      <a routerLink="/photos" class="row between" style="color:inherit;text-decoration:none"><span>📸 Transformation photos</span><span aria-hidden="true">›</span></a>
      <a routerLink="/attendance" class="row between" style="color:inherit;text-decoration:none"><span>📍 Gym attendance</span><span aria-hidden="true">›</span></a>
      <a routerLink="/music" class="row between" style="color:inherit;text-decoration:none"><span>🎵 Workout music</span><span aria-hidden="true">›</span></a>
      <a routerLink="/settings" class="row between" style="color:inherit;text-decoration:none"><span>⚙️ Settings</span><span aria-hidden="true">›</span></a>
    </div>
  `,
})
export class MoreComponent {}
