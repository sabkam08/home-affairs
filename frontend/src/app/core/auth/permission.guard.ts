import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router
} from '@angular/router';
import {
  catchError,
  map,
  of
} from 'rxjs';

import { AuthService } from './auth.service';

export const permissionGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const permissions = (route.data['permissions'] as string[] | undefined) ??
    (route.data['permission'] ? [route.data['permission'] as string] : []);

  if (!permissions.length) {
    return true;
  }

  if (permissions.some(permission => auth.hasPermission(permission))) {
    return true;
  }

  if (auth.currentUser()) {
    return router.createUrlTree(['/forbidden']);
  }

  return auth.initializeAuthenticatedUser().pipe(
    map(() =>
      permissions.some(permission => auth.hasPermission(permission))
        ? true
        : router.createUrlTree(['/forbidden'])
    ),
    catchError(() =>
      of(router.createUrlTree(['/forbidden']))
    )
  );
};