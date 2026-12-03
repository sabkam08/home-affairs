import { HttpErrorResponse } from '@angular/common/http';
import {
  computed,
  inject,
  Injectable,
  signal
} from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  tap
} from 'rxjs';

import { AuthApiService } from './auth-api.service';
import {
  AuthSession,
  CurrentUser,
  LoginRequest,
  LoginResponse,
  PermissionResponse
} from './auth.models';

const SESSION_KEY = 'home-affairs.auth.session';
const REFRESH_SESSION_KEY = 'home-affairs.auth.refresh-session';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly api = inject(AuthApiService);

  private readonly sessionSignal =
    signal<AuthSession | null>(this.readStoredSession());

  private readonly userSignal =
    signal<CurrentUser | null>(null);

  private readonly permissionsSignal =
    signal<ReadonlySet<string>>(new Set<string>());

  private refreshRequest: Observable<boolean> | null = null;

  readonly session = this.sessionSignal.asReadonly();
  readonly currentUser = this.userSignal.asReadonly();

  readonly authenticated = computed(() => {
    const session = this.sessionSignal();

    if (!session?.accessToken) {
      return false;
    }

    if (!session.expiresAtUtc) {
      return true;
    }

    return new Date(session.expiresAtUtc).getTime() > Date.now();
  });

  readonly permissions = computed(
    () => [...this.permissionsSignal()]
  );

  login(request: LoginRequest): Observable<void> {
    return this.api.login(request).pipe(
      tap(response => this.storeLoginResponse(response)),
      map(() => undefined)
    );
  }

  initializeAuthenticatedUser(): Observable<boolean> {
    const initialize = () => forkJoin({
      user: this.api.getCurrentUser(),
      permissions: this.api.getPermissions()
    }).pipe(
      tap(({ user, permissions }) => {
        this.userSignal.set(user);
        this.permissionsSignal.set(
          new Set(this.extractPermissions(permissions))
        );
      }),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      })
    );

    if (this.authenticated()) {
      return initialize();
    }

    if (!this.hasRefreshSession()) {
      return of(false);
    }

    return this.refreshAccessToken().pipe(
      switchMap(refreshed => refreshed ? initialize() : of(false))
    );
  }

  accessToken(): string | null {
    if (!this.authenticated()) {
      return null;
    }

    return this.sessionSignal()?.accessToken ?? null;
  }

  hasPermission(permission: string): boolean {
    return this.permissionsSignal().has(permission);
  }

  hasAnyPermission(...permissions: string[]): boolean {
    return permissions.some(permission =>
      this.hasPermission(permission)
    );
  }

  logout(): Observable<void> {
    const shouldRevoke = this.hasRefreshSession();
    this.clearSession();

    return shouldRevoke
      ? this.api.logout().pipe(map(() => undefined))
      : of(undefined);
  }

  clearSession(): void {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(REFRESH_SESSION_KEY);
    sessionStorage.removeItem(REFRESH_SESSION_KEY);
    this.sessionSignal.set(null);
    this.userSignal.set(null);
    this.permissionsSignal.set(new Set<string>());
  }

  refreshAccessToken(): Observable<boolean> {
    if (this.refreshRequest) {
      return this.refreshRequest;
    }

    if (!this.hasRefreshSession()) {
      return of(false);
    }

    this.refreshRequest = this.api.refresh().pipe(
      tap(response => this.storeLoginResponse(response)),
      map(() => true),
      catchError((error: unknown) => {
        if (
          error instanceof HttpErrorResponse &&
          (error.status === 400 || error.status === 401)
        ) {
          this.clearSession();
        }

        return of(false);
      }),
      finalize(() => this.refreshRequest = null),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    return this.refreshRequest;
  }

  private storeLoginResponse(response: LoginResponse): void {
    const session: AuthSession = {
      userId: response.userId,
      accessToken: response.accessToken,
      expiresAtUtc: response.accessTokenExpiresAtUtc,
      roles: response.roles
    };

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );
    localStorage.setItem(REFRESH_SESSION_KEY, 'available');

    this.sessionSignal.set(session);
  }

  private hasRefreshSession(): boolean {
    if (localStorage.getItem(REFRESH_SESSION_KEY) === 'available') {
      return true;
    }

    if (sessionStorage.getItem(REFRESH_SESSION_KEY) === 'available') {
      localStorage.setItem(REFRESH_SESSION_KEY, 'available');
      sessionStorage.removeItem(REFRESH_SESSION_KEY);
      return true;
    }

    return false;
  }

  private extractPermissions(
    response: PermissionResponse
  ): string[] {
    if (Array.isArray(response)) {
      return response;
    }

    return response.permissions ?? [];
  }

  private readStoredSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);

      if (!raw) {
        return null;
      }

      return JSON.parse(raw) as AuthSession;
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }
}