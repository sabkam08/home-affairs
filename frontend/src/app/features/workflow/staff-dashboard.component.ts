import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ApplicationResponse, applicationTypeLabel } from '../applications/models/application.models';
import { AssignableStaffMember, WorkItem, WorkflowApiService } from './workflow-api.service';
import { ErrorService } from '../../core/api/error.service';
import { ApiError } from '../../core/api/api-error';
import { ApplicationApiService } from '../applications/services/application-api.service';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-staff-dashboard',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="space-y-8">
      <header>
        <p class="text-sm font-semibold uppercase tracking-[0.18em] text-[#2f7b4b]">Operations</p>
        <h1 class="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{{ supervisor() ? 'Supervisor review' : 'Practitioner workspace' }}</h1>
        <p class="mt-2 text-slate-600">Work items and applications requiring your attention.</p>
      </header>
      @if (loading()) {
        <div class="rounded-2xl border border-[#d8d2c4] bg-white p-8 text-slate-500">Loading operational queue...</div>
      } @else if (error(); as currentError) {
        <div class="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
          <p class="font-semibold">{{ currentError.title }}</p>
          <p class="mt-1 text-sm">{{ currentError.message }}</p>
          <button type="button" (click)="load()" class="mt-4 rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white">Try again</button>
        </div>
      } @else {
        <section class="grid gap-4 sm:grid-cols-3">
          @for (stat of stats(); track stat.label) {
            <div class="rounded-2xl border border-[#d8d2c4] bg-white p-5 shadow-sm">
              <p class="text-sm text-slate-500">{{ stat.label }}</p>
              <p class="mt-2 text-3xl font-semibold text-slate-950">{{ stat.value }}</p>
            </div>
          }
        </section>
        <section class="rounded-2xl border border-[#d8d2c4] bg-white shadow-sm">
          <div class="border-b border-slate-100 px-5 py-4">
            <h2 class="font-semibold text-slate-950">{{ supervisor() ? 'Awaiting approval' : 'Assigned applications' }}</h2>
          </div>
          @if (!applications().length) {
            <p class="p-8 text-center text-sm text-slate-500">There are no applications in this queue.</p>
          } @else {
            <div class="divide-y divide-slate-100">
              @for (application of applications(); track application.applicationId) {
                <a [routerLink]="['/applications', application.applicationId]" class="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-[#f7faf6]">
                  <div>
                    <p class="font-medium text-slate-900">{{ application.applicationNumber }}</p>
                    <p class="mt-1 text-sm text-slate-500">{{ label(application.applicationType) }}</p>
                  </div>
                  <div class="text-right">
                    <span class="rounded-full bg-[#edf6ee] px-3 py-1 text-xs font-semibold text-[#1f5132]">{{ application.status }}</span>
                    <p class="mt-2 text-xs text-slate-500">{{ application.createdAtUtc | date:'mediumDate' }}</p>
                  </div>
                </a>
              }
            </div>
          }
        </section>
        @if (!supervisor() && unassigned().length) {
          <section class="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h2 class="font-semibold text-amber-950">Unassigned queue</h2>
            <p class="mt-1 text-sm text-amber-800">{{ unassigned().length }} applications are waiting for assignment.</p>
            <div class="mt-4 divide-y divide-amber-200 rounded-xl bg-white">
              @for (application of unassigned(); track application.applicationId) {
                <div class="flex flex-wrap items-center justify-between gap-3 p-4">
                  <a [routerLink]="['/applications', application.applicationId]" class="min-w-0 hover:underline">
                    <span class="font-medium text-slate-900">{{ application.applicationNumber }}</span>
                    <span class="mt-1 block text-sm text-slate-600">{{ label(application.applicationType) }} · {{ application.status }}</span>
                  </a>
                  @if (auth.hasPermission('APPLICATION.REASSIGN')) {
                    <div class="flex flex-wrap items-end gap-2">
                      @if (auth.currentUser()?.userId; as userId) {
                        <button type="button" (click)="assignToMe(application, userId)" [disabled]="assigningId() === application.applicationId" class="rounded-lg border border-[#2f7b4b] px-3 py-2 text-sm font-semibold text-[#1f5132] disabled:opacity-50">Assign to me</button>
                      }
                      <label class="text-xs font-semibold text-slate-600">Practitioner or supervisor
                        <select [value]="selectedAssignees()[application.applicationId] ?? ''" (change)="selectAssignee(application.applicationId, $event)" class="mt-1 block min-w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal">
                          <option value="">Select staff member</option>
                          @for (staffMember of assignableStaff(); track staffMember.userId) {
                            <option [value]="staffMember.userId">{{ staffMember.firstName }} {{ staffMember.lastName }} · {{ staffMember.roleCodes.join(', ') }}</option>
                          }
                        </select>
                      </label>
                      <button type="button" (click)="assignSelected(application)" [disabled]="assigningId() === application.applicationId || !selectedAssignees()[application.applicationId]" class="rounded-lg bg-[#1f5132] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Assign</button>
                    </div>
                  }
                </div>
              }
            </div>
            @if (assignmentError(); as currentAssignmentError) {
              <div class="border-t border-amber-200 p-4 text-sm text-red-700">
                <p>{{ currentAssignmentError.message }}</p>
                <button type="button" (click)="loadAssignableStaff()" class="mt-2 font-semibold underline">Retry staff list</button>
              </div>
            }
          </section>
        }
      }
    </div>
  `
})
export class StaffDashboardComponent {
  private readonly api = inject(WorkflowApiService);
  private readonly applicationsApi = inject(ApplicationApiService);
  private readonly errorService = inject(ErrorService);
  private readonly auth = inject(AuthService);
  readonly loading = signal(true);
  readonly error = signal<ApiError | null>(null);
  readonly assignmentError = signal<ApiError | null>(null);
  readonly assigningId = signal<string | null>(null);
  readonly applications = signal<ApplicationResponse[]>([]);
  readonly unassigned = signal<ApplicationResponse[]>([]);
  readonly workItems = signal<WorkItem[]>([]);
  readonly assignableStaff = signal<AssignableStaffMember[]>([]);
  readonly selectedAssignees = signal<Record<string, string>>({});
  readonly label = applicationTypeLabel;
  readonly supervisor = () => this.auth.hasPermission('APPLICATION.APPROVE');
  readonly stats = () => [
    { label: this.supervisor() ? 'Approval queue' : 'Open work items', value: this.applications().length },
    { label: 'Active work items', value: this.workItems().filter(item => ['OPEN', 'CLAIMED'].includes(item.status)).length },
    { label: 'Unassigned', value: this.unassigned().length }
  ];

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const requests = {
      applications: this.supervisor()
        ? this.api.getAwaitingApproval()
        : this.api.getAssignedApplications(),
      workItems: this.supervisor()
        ? this.api.getSupervisorQueue()
        : this.api.getMine(),
      unassigned: this.supervisor()
        ? of<ApplicationResponse[]>([])
        : this.api.getUnassignedApplications()
    };
    forkJoin(requests).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        this.applications.set(result.applications);
        this.workItems.set(result.workItems);
        this.unassigned.set(result.unassigned);
        if (this.auth.hasPermission('APPLICATION.REASSIGN')) {
          this.loadAssignableStaff();
        }
      },
      error: error => this.error.set(this.errorService.fromHttpError(error))
    });
  }

  assignToMe(application: ApplicationResponse, userId: string): void {
    this.assignApplication(application, userId);
  }

  assignSelected(application: ApplicationResponse): void {
    const userId = this.selectedAssignees()[application.applicationId];
    if (userId) {
      this.assignApplication(application, userId);
    }
  }

  selectAssignee(applicationId: string, event: Event): void {
    const userId = (event.target as HTMLSelectElement).value;
    this.selectedAssignees.update(current => ({
      ...current,
      [applicationId]: userId
    }));
  }

  loadAssignableStaff(): void {
    this.assignmentError.set(null);
    this.api.getAssignableStaff().subscribe({
      next: staff => this.assignableStaff.set(staff),
      error: error => this.assignmentError.set(this.errorService.fromHttpError(error))
    });
  }

  private assignApplication(application: ApplicationResponse, userId: string): void {
    this.assigningId.set(application.applicationId);
    this.error.set(null);
    this.applicationsApi.assign(application.applicationId, userId, application.rowVersion, 'Assigned from the unassigned queue.')
      .pipe(finalize(() => this.assigningId.set(null)))
      .subscribe({
        next: () => this.load(),
        error: error => this.error.set(this.errorService.fromHttpError(error))
      });
  }
}
