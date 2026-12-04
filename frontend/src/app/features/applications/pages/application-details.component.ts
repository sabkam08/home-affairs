import {
  DestroyRef,
  Component,
  inject,
  signal
} from '@angular/core';
import {
  DatePipe
} from '@angular/common';
import {
  ActivatedRoute,
  Router
} from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ApplicationApiService } from '../services/application-api.service';
import {
  ApplicationResponse,
  ApplicationStatusHistoryResponse,
  APPLICATION_TYPES,
  applicationTypeLabel
} from '../models/application.models';
import { AuthService } from '../../../core/auth/auth.service';
import { ErrorService } from '../../../core/api/error.service';
import { ApiError } from '../../../core/api/api-error';
import { ApplicationDocumentsComponent } from '../../documents/components/application-documents.component';
import { DocumentReadinessResponse } from '../../documents/models/document.models';
import { ApplicationServiceDetailsComponent } from './application-service-details.component';
import { AvailableWorkflowTransition, WorkflowApiService } from '../../workflow/workflow-api.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-application-details',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    ApplicationDocumentsComponent,
    ApplicationServiceDetailsComponent
  ],
  template: `
    @if (loading()) {
      <p class="text-slate-500">
        Loading application...
      </p>
    } @else if (application(); as item) {
      <div class="flex flex-wrap items-start
                  justify-between gap-4">
        <div>
          <p class="text-sm font-medium uppercase
                    tracking-wider text-[#2f7b4b]">
            {{ item.applicationNumber }}
          </p>

          <h1 class="mt-2 text-3xl font-semibold text-slate-950">
            {{ label(item.applicationType) }}
          </h1>
        </div>

        <span
          class="rounded-full bg-slate-200 px-4 py-2
                 text-sm font-semibold text-slate-800">
          {{ item.status }}
        </span>
      </div>

      @if (error()) {
        <div class="mt-6 rounded-xl border p-4"
             [class.border-amber-300]="error()?.status === 409"
             [class.bg-amber-50]="error()?.status === 409"
             [class.border-red-200]="error()?.status !== 409"
             [class.bg-red-50]="error()?.status !== 409">

          <p class="font-medium">
            {{ error()?.title }}
          </p>

          <p class="mt-1 text-sm">
            {{ error()?.message }}
          </p>

          @if (error()?.status === 409) {
            <button
              type="button"
              (click)="reload()"
              class="mt-3 rounded-lg bg-slate-900
                     px-4 py-2 text-sm text-white">
              Reload latest state
            </button>
          }
        </div>
      }

      <div class="mt-8 grid gap-6 lg:grid-cols-3">
        <section
          class="rounded-2xl border border-slate-200
                 bg-white p-6 lg:col-span-2">

          <h2 class="font-semibold text-slate-950">
            Application summary
          </h2>

          <dl class="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <dt class="text-xs uppercase text-slate-500">
                Created
              </dt>
              <dd class="mt-1 text-sm text-slate-900">
                {{ item.createdAtUtc | date:'medium' }}
              </dd>
            </div>

            <div>
              <dt class="text-xs uppercase text-slate-500">
                Submitted
              </dt>
              <dd class="mt-1 text-sm text-slate-900">
                {{
                  item.submittedAtUtc
                    ? (item.submittedAtUtc | date:'medium')
                    : 'Not submitted'
                }}
              </dd>
            </div>

            <div>
              <dt class="text-xs uppercase text-slate-500">
                Application type
              </dt>
              <dd class="mt-1 text-sm text-slate-900">
                {{ item.applicationType }}
              </dd>
            </div>

            <div>
              <dt class="text-xs uppercase text-slate-500">
                Applicant
              </dt>
              <dd class="mt-1 text-sm text-slate-900">
                {{
                  item.isSelfApplication
                    ? 'Applying for myself'
                    : 'Represented citizen'
                }}
              </dd>
            </div>
          </dl>
        </section>

        <section
          class="rounded-2xl border border-slate-200
                 bg-white p-6">

          <h2 class="font-semibold text-slate-950">
            Actions
          </h2>

          @if (item.status === 'DRAFT') {
            <div class="mt-5 space-y-3">
              <label class="block text-left">
                <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Service
                </span>
                <select
                  [(ngModel)]="draftType"
                  class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  @for (type of applicationTypes; track type.code) {
                    <option [value]="type.code">{{ type.label }}</option>
                  }
                </select>
              </label>
              <button
                type="button"
                (click)="saveDraft()"
                [disabled]="mutating() || draftType === item.applicationType"
                class="w-full rounded-xl border border-[#2f7b4b] px-4 py-3 font-medium text-[#1f5132] disabled:opacity-50">
                Save draft changes
              </button>
              <button
                type="button"
                (click)="submitApplication()"
                [disabled]="mutating() || documentReadiness()?.isReady !== true || !hasTransition('SUBMIT')"
                class="w-full rounded-xl bg-[#1f5132]
                       px-4 py-3 font-medium text-white
                       disabled:opacity-50">
                Submit application
              </button>
              @if (documentReadiness()?.isReady !== true) {
                <p class="text-xs text-amber-800">
                  Complete the required documents below before submitting.
                </p>
              }
              @if (workflowError(); as workflowError) {
                <p class="text-xs text-red-700">{{ workflowError.message }}</p>
                <button type="button" (click)="reloadTransitions()" class="text-xs font-semibold underline">Retry workflow actions</button>
              }

              <textarea
                [(ngModel)]="cancelReason"
                rows="3"
                placeholder="Reason for cancellation"
                class="w-full rounded-xl border border-slate-300
                       px-3 py-2 text-sm">
              </textarea>

              <button
                type="button"
                (click)="cancelApplication()"
                [disabled]="mutating() || !cancelReason.trim() || !hasTransition('CANCEL')"
                class="w-full rounded-xl border border-red-300
                       px-4 py-3 font-medium text-red-700
                       disabled:opacity-50">
                Cancel application
              </button>
            </div>
          } @else {
            <p class="mt-4 text-sm text-slate-500">
              This application is no longer editable as a draft.
            </p>
          }
        </section>
      </div>

      <app-application-service-details
        [applicationId]="item.applicationId"
        [applicationType]="item.applicationType"
        [editable]="item.status === 'DRAFT'" />

      <section class="mt-6">
        <app-application-documents
          [applicationId]="item.applicationId"
          (readinessChange)="documentReadiness.set($event)" />
      </section>

      <section class="mt-8 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
        <h2 class="text-xl font-semibold text-slate-950">Status history</h2>
        @if (historyLoading()) {
          <p class="mt-4 text-sm text-slate-500">Loading status history...</p>
        } @else if (historyError(); as currentHistoryError) {
          <div class="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{{ currentHistoryError.message }}</p>
            <button type="button" (click)="reloadHistory()" class="mt-3 font-semibold underline">Try again</button>
          </div>
        } @else if (history().length === 0) {
          <p class="mt-4 text-sm text-slate-500">No status changes recorded yet.</p>
        } @else {
          <ol class="mt-5 space-y-5 border-l border-[#b7d9c2] pl-5">
            @for (event of history(); track event.applicationStatusHistoryId) {
              <li class="relative">
                <span class="absolute -left-[1.65rem] top-1 h-3 w-3 rounded-full bg-[#2f7b4b] ring-4 ring-[#edf6ee]"></span>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="font-medium text-slate-900">
                    {{ event.fromStatus }} → {{ event.toStatus }}
                  </p>
                  <time class="text-xs text-slate-500">{{ event.changedAtUtc | date:'medium' }}</time>
                </div>
                <p class="mt-1 text-sm text-slate-600">{{ event.reason }}</p>
              </li>
            }
          </ol>
        }
      </section>

      @if (auth.hasPermission('APPLICATION.PROCESS') || auth.hasPermission('APPLICATION.APPROVE')) {
        <section class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-sm font-semibold uppercase tracking-wide text-[#2f7b4b]">Staff actions</p>
              <h2 class="mt-1 text-xl font-semibold text-slate-950">Move this application forward</h2>
              <p class="mt-1 text-sm text-slate-500">Actions remain subject to backend permission and workflow validation.</p>
              @if (workflowError(); as currentWorkflowError) {
                <p class="mt-2 text-sm text-red-700">{{ currentWorkflowError.message }}</p>
                <button type="button" (click)="reloadTransitions()" class="mt-1 text-sm font-semibold underline">Retry workflow actions</button>
              }
            </div>
            <div class="flex flex-wrap gap-2">
              @if (auth.hasPermission('APPLICATION.PROCESS') && item.status === 'IN_PROGRESS' && hasTransition('REQUEST_INFORMATION')) {
                <button type="button" (click)="requestInformation()" [disabled]="mutating()" class="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50">Request information</button>
              }
              @if (auth.hasPermission('APPLICATION.PROCESS') && item.status === 'IN_PROGRESS' && hasTransition('SEND_FOR_APPROVAL')) {
                <button type="button" (click)="sendForApproval()" [disabled]="mutating()" class="rounded-lg bg-[#1f5132] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Send for approval</button>
              }
              @if (auth.hasPermission('APPLICATION.PROCESS') && item.status === 'AWAITING_INFORMATION' && hasTransition('RESUME_PROCESSING')) {
                <button type="button" (click)="resumeProcessing()" [disabled]="mutating()" class="rounded-lg bg-[#1f5132] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Resume processing</button>
              }
              @if (auth.hasPermission('APPLICATION.APPROVE') && item.status === 'AWAITING_APPROVAL' && hasTransition('APPROVE')) {
                <button type="button" (click)="approve()" [disabled]="mutating()" class="rounded-lg bg-[#1f5132] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button>
              }
              @if (auth.hasPermission('APPLICATION.APPROVE') && item.status === 'AWAITING_APPROVAL' && hasTransition('REJECT')) {
                <button type="button" (click)="reject()" [disabled]="mutating()" class="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Reject</button>
              }
            </div>
          </div>
        </section>
      }
    } @else if (error(); as currentError) {
      <div class="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
        <p class="font-semibold">{{ currentError.title }}</p>
        <p class="mt-1 text-sm">{{ currentError.message }}</p>
        <button type="button" (click)="reload()" class="mt-4 rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white">
          Try again
        </button>
      </div>
    }
  `
})
export class ApplicationDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(ApplicationApiService);
  private readonly workflowApi = inject(WorkflowApiService);
  private readonly errorService = inject(ErrorService);
  readonly auth = inject(AuthService);

  readonly application =
    signal<ApplicationResponse | null>(null);

  readonly loading = signal(true);
  readonly mutating = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly history = signal<ApplicationStatusHistoryResponse[]>([]);
  readonly documentReadiness = signal<DocumentReadinessResponse | null>(null);
  readonly availableTransitions = signal<AvailableWorkflowTransition[]>([]);
  readonly workflowError = signal<ApiError | null>(null);
  readonly historyLoading = signal(true);
  readonly historyError = signal<ApiError | null>(null);

  readonly label = applicationTypeLabel;
  readonly applicationTypes = APPLICATION_TYPES;

  cancelReason = '';
  staffReason = '';
  draftType = '';

  private applicationId = '';
  private transitionRequestVersion = 0;

  constructor() {
    this.route.paramMap.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(params => {
      const applicationId = params.get('applicationId');
      if (!applicationId) {
        void this.router.navigate(['/not-found']);
        return;
      }

      this.applicationId = applicationId;
      this.application.set(null);
      this.documentReadiness.set(null);
      this.reload();
      this.reloadHistory();
    });
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);

    const request = this.auth.hasPermission('APPLICATION.PROCESS')
      ? this.api.getAssignedApplication(this.applicationId)
      : this.api.getById(this.applicationId);

    request
      .pipe(
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: application =>
          (this.application.set(application), this.draftType = application.applicationType, this.reloadTransitions()),

        error: error => {
          if (error.status === 404) {
            void this.router.navigate(['/not-found']);
            return;
          }

          this.error.set(
            this.errorService.fromHttpError(error)
          );
        }
      });
  }

  reloadHistory(): void {
    this.historyLoading.set(true);
    this.historyError.set(null);
    this.api.getHistory(this.applicationId).pipe(
      finalize(() => this.historyLoading.set(false))
    ).subscribe({
      next: history => this.history.set(history),
      error: error => this.historyError.set(this.errorService.fromHttpError(error))
    });
  }

  reloadTransitions(): void {
    if (!this.applicationId) {
      return;
    }

    const applicationId = this.applicationId;
    const requestVersion = ++this.transitionRequestVersion;
    this.workflowError.set(null);
    this.availableTransitions.set([]);
    this.workflowApi.getAvailableTransitions(applicationId).subscribe({
      next: transitions => {
        if (requestVersion === this.transitionRequestVersion && applicationId === this.applicationId) {
          this.availableTransitions.set(transitions);
        }
      },
      error: error => {
        if (requestVersion === this.transitionRequestVersion && applicationId === this.applicationId) {
          this.workflowError.set(this.errorService.fromHttpError(error));
        }
      }
    });
  }

  hasTransition(actionCode: string): boolean {
    return this.availableTransitions().some(
      transition => transition.actionCode === actionCode
    );
  }

  saveDraft(): void {
    const application = this.application();
    if (!application || !this.draftType || this.draftType === application.applicationType) {
      return;
    }

    this.mutating.set(true);
    this.error.set(null);
    this.api.update(application.applicationId, {
      applicationType: this.draftType,
      subjectCitizenId: application.isSelfApplication ? null : application.subjectCitizenId,
      rowVersion: application.rowVersion
    }).pipe(finalize(() => this.mutating.set(false))).subscribe({
      next: updated => {
        this.application.set(updated);
        this.draftType = updated.applicationType;
        this.reloadTransitions();
      },
      error: error => this.error.set(this.errorService.fromHttpError(error))
    });
  }

  submitApplication(): void {
    const application = this.application();

    if (!application) {
      return;
    }

    this.mutating.set(true);
    this.error.set(null);

    this.api.submit(
      application.applicationId,
      application.rowVersion
    )
    .pipe(
      finalize(() => this.mutating.set(false))
    )
    .subscribe({
      next: response => {
        // IMPORTANT:
        // replace the complete object so we retain
        // the NEW server rowVersion.
        this.application.set(response);
        this.reloadTransitions();
        this.reloadHistory();
      },
      error: error => {
        this.error.set(
          this.errorService.fromHttpError(error)
        );
      }
    });
  }

  cancelApplication(): void {
    const application = this.application();
    const reason = this.cancelReason.trim();

    if (!application || !reason) {
      return;
    }

    this.mutating.set(true);
    this.error.set(null);

    this.api.cancel(
      application.applicationId,
      application.rowVersion,
      reason
    )
    .pipe(
      finalize(() => this.mutating.set(false))
    )
    .subscribe({
      next: response => {
        this.application.set(response);
        this.cancelReason = '';
        this.reloadTransitions();
        this.reloadHistory();
      },
      error: error => {
        this.error.set(
          this.errorService.fromHttpError(error)
        );
      }
    });
  }

  requestInformation(): void {
    const item = this.application();
    const reason = window.prompt('What information is required?')?.trim() ?? '';
    if (!item || !reason) return;
    this.runStaffAction(this.api.requestInformation(item.applicationId, item.rowVersion, reason));
  }

  resumeProcessing(): void {
    const item = this.application();
    if (item) this.runStaffAction(this.api.resumeProcessing(item.applicationId, item.rowVersion));
  }

  sendForApproval(): void {
    const item = this.application();
    if (item) this.runStaffAction(this.api.sendForApproval(item.applicationId, item.rowVersion));
  }

  approve(): void {
    const item = this.application();
    if (item) this.runStaffAction(this.api.approve(item.applicationId, item.rowVersion, 'Approved after review.'));
  }

  reject(): void {
    const item = this.application();
    const reason = window.prompt('Provide a reason for rejection.')?.trim() ?? '';
    if (item && reason) this.runStaffAction(this.api.reject(item.applicationId, item.rowVersion, reason));
  }

  private runStaffAction(request: ReturnType<ApplicationApiService['resumeProcessing']>): void {
    this.mutating.set(true);
    this.error.set(null);
    request.pipe(finalize(() => this.mutating.set(false))).subscribe({
      next: updated => {
        this.application.set(updated);
        this.reloadTransitions();
        this.reloadHistory();
      },
      error: error => this.error.set(this.errorService.fromHttpError(error))
    });
  }
}