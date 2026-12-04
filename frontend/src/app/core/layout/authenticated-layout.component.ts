import {
  Component,
  inject
} from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-authenticated-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],
  template: `
    <div class="min-h-screen bg-[#f5f1e8]">
      <header class="sticky top-0 z-20 border-b border-[#285c3a] bg-[#1f5132] text-white">
        <div
          class="mx-auto flex w-full max-w-[1600px] items-center justify-between
                 px-4 py-3 sm:px-6 sm:py-4">

          <a
            routerLink="/applications"
            class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center
                     rounded-xl bg-[#d6eadb] font-bold text-[#1f5132]">
              HA
            </div>

            <div>
              <p class="font-semibold text-white">
                Home Affairs
              </p>

              <p class="text-xs text-[#d6eadb]">
                Citizen services portal
              </p>
            </div>
          </a>

          <div class="flex items-center gap-4">
            @if (auth.currentUser(); as user) {
              <div class="hidden text-right sm:block">
                <p class="text-sm font-medium text-white">
                  {{ user.email || 'Signed in user' }}
                </p>

                <p class="text-xs text-[#d6eadb]">
                  {{ user.role || 'Authenticated' }}
                </p>
              </div>
            }

            <button
              type="button"
              (click)="mobileOpen = !mobileOpen"
              class="mr-2 rounded-lg border border-[#8fc5a1] px-3 py-2 text-sm lg:hidden"
              aria-label="Toggle navigation">
              Menu
            </button>
            <button
              type="button"
              (click)="logout()"
              class="rounded-lg border border-[#8fc5a1]
                     px-4 py-2 text-sm font-medium text-white
                     hover:bg-[#285c3a]">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div class="mx-auto grid w-full max-w-[1600px] lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside
          class="border-r border-[#285c3a] bg-[#173b26] px-4 py-6
                 lg:block lg:min-h-[calc(100vh-73px)]"
          [class.hidden]="!mobileOpen"
          [class.block]="mobileOpen">

          <nav aria-label="Main navigation" class="space-y-2">
            <a
              routerLink="/dashboard"
              routerLinkActive="bg-[#d6eadb] !text-[#173b26] hover:!text-[#dceee0]"
              class="block rounded-lg px-4 py-3 text-sm font-medium text-[#dceee0] hover:bg-[#285c3a]">
              Dashboard
            </a>
            <a
              routerLink="/applications"
              routerLinkActive="bg-[#d6eadb] !text-[#173b26] hover:!text-[#dceee0]"
              [routerLinkActiveOptions]="{ exact: false }"
              class="block rounded-lg px-4 py-3 text-sm
                     font-medium text-[#dceee0] hover:bg-[#285c3a]">
              Applications
            </a>
            @if (auth.hasAnyPermission('APPLICATION.PROCESS', 'APPLICATION.APPROVE')) {
              <a
                routerLink="/operations"
                routerLinkActive="bg-[#d6eadb] !text-[#173b26] hover:!text-[#dceee0]"
                class="block rounded-lg px-4 py-3 text-sm font-medium text-[#dceee0] hover:bg-[#285c3a]">
                Operations
              </a>
            }

            <a
              routerLink="/profile"
              routerLinkActive="bg-[#d6eadb] !text-[#173b26] hover:!text-[#dceee0]"
              class="block rounded-lg px-4 py-3 text-sm
                     font-medium text-[#dceee0] hover:bg-[#285c3a]">
              My profile
            </a>
          </nav>
        </aside>

        <main class="min-w-0 w-full p-4 sm:p-6 lg:p-10">
          <router-outlet />
        </main>
      </div>
    </div>
  `
})
export class AuthenticatedLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  mobileOpen = false;

  logout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => void this.router.navigate(
        ['/login'],
        { queryParams: { reason: 'logout-failed' } }
      )
    });
  }
}