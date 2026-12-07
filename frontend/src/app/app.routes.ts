import { Routes } from '@angular/router';
import { authGuard, guestGuard, onboardedGuard } from './core/guards/guards';
import { ShellComponent } from './layouts/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register.component').then(
        (m) => m.RegisterComponent
      ),
  },
  {
    path: 'onboarding',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/onboarding/onboarding.component').then(
        (m) => m.OnboardingComponent
      ),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard, onboardedGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
      },
      {
        path: 'workout',
        loadComponent: () =>
          import('./features/workout/workout.component').then(
            (m) => m.WorkoutComponent
          ),
      },
      {
        path: 'workout/session',
        loadComponent: () =>
          import('./features/workout/session.component').then(
            (m) => m.SessionComponent
          ),
      },
      {
        path: 'nutrition',
        loadComponent: () =>
          import('./features/nutrition/nutrition.component').then(
            (m) => m.NutritionComponent
          ),
      },
      {
        path: 'weight',
        loadComponent: () =>
          import('./features/weight/weight.component').then(
            (m) => m.WeightComponent
          ),
      },
      {
        path: 'photos',
        loadComponent: () =>
          import('./features/progress-photos/photos.component').then(
            (m) => m.PhotosComponent
          ),
      },
      {
        path: 'attendance',
        loadComponent: () =>
          import('./features/attendance/attendance.component').then(
            (m) => m.AttendanceComponent
          ),
      },
      {
        path: 'music',
        loadComponent: () =>
          import('./features/music/music.component').then(
            (m) => m.MusicComponent
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then(
            (m) => m.SettingsComponent
          ),
      },
      {
        path: 'more',
        loadComponent: () =>
          import('./features/settings/more.component').then(
            (m) => m.MoreComponent
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
