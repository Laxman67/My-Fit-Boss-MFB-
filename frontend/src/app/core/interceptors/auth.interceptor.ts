import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isAuthCall = req.url.includes('/auth/');
  const withToken = (r: HttpRequest<unknown>) => {
    const t = auth.accessToken;
    return t ? r.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : r;
  };
  return next(isAuthCall ? req : withToken(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuthCall && auth.hasSession) {
        return from(auth.refresh()).pipe(
          switchMap((ok) => {
            if (ok) return next(withToken(req));
            void auth.logout(false);
            return throwError(() => err);
          }),
        );
      }
      return throwError(() => err);
    }),
  );
};
