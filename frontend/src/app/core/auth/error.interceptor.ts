import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService } from './auth.service';

export function errorInterceptor(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn
) {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const isAuthEndpoint = [
        '/auth/login',
        '/auth/refresh',
        '/auth/logout'
      ].some(path => request.url.includes(path));

      if (error.status === 401 && !isAuthEndpoint) {
        return auth.refreshAccessToken().pipe(
          switchMap(refreshed => {
            const token = auth.accessToken();
            if (refreshed && token) {
              return next(request.clone({
                setHeaders: {
                  Authorization: `Bearer ${token}`
                }
              }));
            }

            auth.clearSession();
            void router.navigate(['/login'], {
              queryParams: {
                reason: 'session-expired'
              }
            });
            return throwError(() => error);
          })
        );
      }

      if (error.status === 403) {
        void router.navigate(['/forbidden']);
      }

      return throwError(() => error);
    })
  );
}