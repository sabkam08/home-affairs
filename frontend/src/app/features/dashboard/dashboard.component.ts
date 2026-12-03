import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ApplicationApiService } from '../applications/services/application-api.service';
import {
  ApplicationResponse,
  applicationTypeLabel
} from '../applications/models/application.models';
import { AuthService } from '../../core/auth/auth.service';
import { ErrorService } from '../../core/api/error.service';
import { ApiError } from '../../core/api/api-error';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="space-y-8">
      <header class="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-[#2f7b4b]">
            Home Affairs portal
          </p>
          <h1 class="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Good to see you{{ firstName() ? ', ' + firstName() : '' }}.
          </h1>
          <p class="mt-2 max-w-2xl text-slate-600">
            Keep your applications moving and find the next action at a glance.
          </p>
        </div>
        @if (auth.hasPermission('APPLICATION.CREATE')) {
          <a routerLink="/applications/new"
             class="rounded-xl bg-[#1f5132] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#285c3a]">
            Start an application
          </a>
        }
      </header>

      @if (loading()) {
        <div class="rounded-2xl border border-[#d8d2c4] bg-white p-8 text-slate-500">
          Loading your dashboard...
        </div>
      } @else if (error(); as currentError) {
        <div class="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
          <p class="font-semibold">{{ currentError.title }}</p>
          <p class="mt-1 text-sm">{{ currentError.message }}</p>
          <button type="button" (click)="load()" class="mt-4 rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white">
            Try again
          </button>
        </div>
      } @else {
        <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          @for (stat of stats(); track stat.label) {
            <div class="rounded-2xl border border-[#d8d2c4] bg-white p-5 shadow-sm">
              <p class="text-sm text-slate-500">{{ stat.label }}</p>
              <p class="mt-3 text-3xl font-semibold text-slate-950">{{ stat.value }}</p>
              <p class="mt-2 text-xs text-slate-500">{{ stat.detail }}</p>
            </div>
          }
        </section>

        @if (actionRequired().length) {
          <section class="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div class="flex items-start gap-3">
              <span class="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-amber-200 font-bold text-amber-900">!</span>
              <div>
                <h2 class="font-semibold text-amber-950">Action required</h2>
                <p class="mt-1 text-sm text-amber-800">
                  These applications need information or an update from you.
                </p>
              </div>
            </div>
            <div class="mt-4 grid gap-2 sm:grid-cols-2">
              @for (application of actionRequired(); track application.applicationId) {
                <a [routerLink]="['/applications', application.applicationId]"
                   class="rounded-xl border border-amber-200 bg-white px-4 py-3 hover:border-amber-400">
                  <span class="text-sm font-semibold text-slate-900">{{ application.applicationNumber }}</span>
                  <span class="mt-1 block text-xs text-slate-600">{{ label(application.applicationType) }}</span>
                </a>
              }
            </div>
          </section>
        }

        <section class="rounded-2xl border border-[#d8d2c4] bg-white shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 class="font-semibold text-slate-950">Recent applications</h2>
              <p class="mt-1 text-sm text-slate-500">Your latest Home Affairs activity.</p>
            </div>
            <a routerLink="/applications" class="text-sm font-semibold text-[#2f7b4b] hover:underline">View all</a>
          </div>
          @if (!recent().length) {
            <div class="p-8 text-center">
              <p class="font-medium text-slate-900">No applications yet</p>
              <p class="mt-1 text-sm text-slate-500">Start an application when you are ready.</p>
            </div>
          } @else {
            <div class="divide-y divide-slate-100">
              @for (application of recent(); track application.applicationId) {
                <a [routerLink]="['/applications', application.applicationId]"
                   class="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-[#f7faf6]">
                  <div>
                    <p class="font-medium text-slate-900">{{ application.applicationNumber }}</p>
                    <p class="mt-1 text-sm text-slate-500">{{ label(application.applicationType) }}</p>
                  </div>
                  <div class="text-right">
                    <span class="rounded-full bg-[#edf6ee] px-3 py-1 text-xs font-semibold text-[#1f5132]">{{ application.status }}</span>
                    <p class="mt-2 text-xs text-slate-500">{{ application.updatedAtUtc || application.createdAtUtc | date:'mediumDate' }}</p>
                  </div>
                </a>
              }
            </div>
          }
        </section>
      }
    </div>
  `
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApplicationApiService);
  private readonly errorService = inject(ErrorService);

  readonly applications = signal<ApplicationResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<ApiError | null>(null);
  readonly label = applicationTypeLabel;
  readonly firstName = computed(() => {
    const user = this.auth.currentUser();
    const name = user?.['firstName'];
    return typeof name === 'string' ? name : '';
  });
  readonly recent = computed(() => this.applications().slice(0, 5));
  readonly actionRequired = computed(() =>
    this.applications().filter(item => item.status === 'AWAITING_INFORMATION')
  );
  readonly stats = computed(() => {
    const items = this.applications();
    return [
      { label: 'Total applications', value: items.length, detail: 'All applications in your account' },
      { label: 'In progress', value: items.filter(item => ['SUBMITTED', 'IN_PROGRESS'].includes(item.status)).length, detail: 'Being reviewed by Home Affairs' },
      { label: 'Action required', value: this.actionRequired().length, detail: 'Need information from you' },
      { label: 'Completed', value: items.filter(item => ['APPROVED', 'REJECTED', 'CANCELLED'].includes(item.status)).length, detail: 'Final decisions and closed items' }
    ];
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getMine().subscribe({
      next: applications => {
        this.applications.set([...applications].sort((a, b) =>
          new Date(b.updatedAtUtc || b.createdAtUtc).getTime() -
          new Date(a.updatedAtUtc || a.createdAtUtc).getTime()
        ));
        this.loading.set(false);
      },
      error: error => {
        this.error.set(this.errorService.fromHttpError(error));
        this.loading.set(false);
      }
    });
  }
}
