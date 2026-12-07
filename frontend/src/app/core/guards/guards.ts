import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  return (await auth.ensureUser()) ? true : router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService), router = inject(Router);
  return (await auth.ensureUser()) ? router.createUrlTree(['/']) : true;
};

/** Sends users who have not finished setup to the onboarding flow. */
export const onboardedGuard: CanActivateFn = () => {
  const auth = inject(AuthService), router = inject(Router);
  return auth.user()?.onboarded ? true : router.createUrlTree(['/onboarding']);
};
