import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';

import { ApiError } from '../../../core/api/api-error';
import { ErrorService } from '../../../core/api/error.service';
import { BirthServiceApiService } from '../services/birth-service-api.service';
import { SmartIdServiceApiService } from '../services/smart-id-service-api.service';
import {
  BirthServiceDetails,
  SaveBirthServiceDetailsRequest,
  SaveSmartIdServiceDetailsRequest,
  SmartIdServiceDetails
} from '../models/service-details.models';

@Component({
  selector: 'app-application-service-details',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
      <h2 class="text-xl font-semibold text-slate-950">Service details</h2>
      <p class="mt-1 text-sm text-slate-500">Complete the details for this service. The server validates submission readiness.</p>

      @if (loading()) {
        <p class="mt-5 text-sm text-slate-500">Loading service details...</p>
      } @else if (error(); as currentError) {
        <div class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{{ currentError.message }}</p>
          <button type="button" (click)="load()" class="mt-3 font-semibold underline">Try again</button>
        </div>
      } @else if (isBirth()) {
        <form class="mt-5 grid gap-4 sm:grid-cols-2" (ngSubmit)="saveBirth()">
          @if (isBirthRegistration()) {
            <label class="text-sm font-medium text-slate-700">Child first name<input name="childFirstName" [(ngModel)]="birthDraft.childFirstName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Child middle names<input name="childMiddleNames" [(ngModel)]="birthDraft.childMiddleNames" maxlength="200" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Child last name<input name="childLastName" [(ngModel)]="birthDraft.childLastName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Child date of birth<input name="childDateOfBirth" type="date" [(ngModel)]="birthDraft.childDateOfBirth" required [max]="today" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Child sex<select name="childSex" [(ngModel)]="birthDraft.childSex" required [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Select</option><option value="F">Female</option><option value="M">Male</option><option value="X">Unspecified</option></select></label>
            <label class="text-sm font-medium text-slate-700">Place of birth<input name="placeOfBirth" [(ngModel)]="birthDraft.placeOfBirth" required maxlength="200" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Province of birth<input name="provinceOfBirth" [(ngModel)]="birthDraft.provinceOfBirth" maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Country of birth<input name="countryOfBirth" [(ngModel)]="birthDraft.countryOfBirth" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Mother's first name<input name="motherFirstName" [(ngModel)]="birthDraft.motherFirstName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Mother's last name<input name="motherLastName" [(ngModel)]="birthDraft.motherLastName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Mother's ID number<input name="motherIdNumber" [(ngModel)]="birthDraft.motherIdNumber" maxlength="30" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Father's first name<input name="fatherFirstName" [(ngModel)]="birthDraft.fatherFirstName" maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Father's last name<input name="fatherLastName" [(ngModel)]="birthDraft.fatherLastName" maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Father's ID number<input name="fatherIdNumber" [(ngModel)]="birthDraft.fatherIdNumber" maxlength="30" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
          } @else {
            <label class="text-sm font-medium text-slate-700">Current certificate number<input name="currentCertificateNumber" [(ngModel)]="birthDraft.currentCertificateNumber" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
          }
          @if (isLateBirth() || isBirthCertificateChange()) {
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">Reason for request<textarea name="birthRequestReason" [(ngModel)]="birthDraft.requestReason" required maxlength="1000" [disabled]="!editable" rows="3" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
          }
          @if (editable) {
            <button type="submit" [disabled]="saving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ saving() ? 'Saving...' : 'Save service details' }}</button>
          }
        </form>
      } @else {
        <form class="mt-5 grid gap-4 sm:grid-cols-2" (ngSubmit)="saveSmartId()">
          @if (isSmartIdNew()) {
            <label class="text-sm font-medium text-slate-700">First name<input name="requestedFirstName" [(ngModel)]="smartDraft.requestedFirstName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Middle names<input name="requestedMiddleNames" [(ngModel)]="smartDraft.requestedMiddleNames" maxlength="200" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Last name<input name="requestedLastName" [(ngModel)]="smartDraft.requestedLastName" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Date of birth<input name="requestedDateOfBirth" type="date" [(ngModel)]="smartDraft.requestedDateOfBirth" required [max]="today" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Sex<select name="requestedSex" [(ngModel)]="smartDraft.requestedSex" required [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Select</option><option value="F">Female</option><option value="M">Male</option><option value="X">Unspecified</option></select></label>
          } @else {
            <label class="text-sm font-medium text-slate-700">Existing Smart ID number<input name="existingSmartIdNumber" [(ngModel)]="smartDraft.existingSmartIdNumber" required maxlength="30" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
          }
          @if (isSmartIdReplacement()) {
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">Replacement reason<textarea name="replacementReason" [(ngModel)]="smartDraft.replacementReason" [required]="isLostOrStolen()" maxlength="1000" [disabled]="!editable" rows="3" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
          }
          @if (isStolen()) {
            <label class="text-sm font-medium text-slate-700">Incident date<input name="incidentDate" type="date" [(ngModel)]="smartDraft.incidentDate" required [max]="today" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Police case number<input name="policeCaseNumber" [(ngModel)]="smartDraft.policeCaseNumber" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Police station<input name="policeStation" [(ngModel)]="smartDraft.policeStation" required maxlength="200" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
          }
          @if (isDamaged()) {
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">Damage description<textarea name="damageDescription" [(ngModel)]="smartDraft.damageDescription" required maxlength="1000" [disabled]="!editable" rows="3" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
          }
          @if (isCorrection()) {
            <label class="text-sm font-medium text-slate-700">Field to correct<input name="correctionField" [(ngModel)]="smartDraft.correctionField" required maxlength="100" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Current value<input name="currentValue" [(ngModel)]="smartDraft.currentValue" required maxlength="500" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Requested value<input name="requestedValue" [(ngModel)]="smartDraft.requestedValue" required maxlength="500" [disabled]="!editable" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
          }
          @if (isLostOrStolen() || isCorrection()) {
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">Reason for request<textarea name="smartRequestReason" [(ngModel)]="smartDraft.requestReason" [required]="isCorrection()" maxlength="1000" [disabled]="!editable" rows="3" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
          }
          @if (editable) {
            <button type="submit" [disabled]="saving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ saving() ? 'Saving...' : 'Save service details' }}</button>
          }
        </form>
      }

      @if (saveError(); as saveError) {
        <p class="mt-4 text-sm text-red-700">{{ saveError.message }}</p>
      }
      @if (saved()) {
        <p class="mt-4 text-sm font-medium text-[#1f5132]" role="status">Service details saved.</p>
      }
      @if (!editable) {
        <p class="mt-4 text-sm text-slate-500">Details are read-only after submission.</p>
      }
    </section>
  `
})
export class ApplicationServiceDetailsComponent implements OnChanges {
  @Input({ required: true }) applicationId!: string;
  @Input({ required: true }) applicationType!: string;
  @Input() editable = false;

  private readonly birthApi = inject(BirthServiceApiService);
  private readonly smartIdApi = inject(SmartIdServiceApiService);
  private readonly errorService = inject(ErrorService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly saveError = signal<ApiError | null>(null);
  readonly rowVersion = signal<string | null>(null);
  readonly today = new Date().toISOString().slice(0, 10);

  birthDraft = this.emptyBirthDraft();
  smartDraft = this.emptySmartDraft();
  private loadVersion = 0;
  private saveVersion = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['applicationId'] || changes['applicationType']) {
      this.saveVersion++;
      this.saving.set(false);
      this.load();
    }
  }

  isBirth(): boolean {
    return this.applicationType.startsWith('BIRTH') ||
      this.applicationType.startsWith('LATE_BIRTH');
  }

  isBirthRegistration(): boolean {
    return this.applicationType === 'BIRTH_REGISTRATION' ||
      this.applicationType === 'LATE_BIRTH_REGISTRATION';
  }

  isLateBirth(): boolean {
    return this.applicationType === 'LATE_BIRTH_REGISTRATION';
  }

  isBirthCertificateChange(): boolean {
    return this.applicationType === 'BIRTH_CERTIFICATE_REISSUE' ||
      this.applicationType === 'BIRTH_CERTIFICATE_AMENDMENT';
  }

  isSmartIdNew(): boolean {
    return this.applicationType === 'SMART_ID_NEW';
  }

  isSmartIdReplacement(): boolean {
    return this.applicationType.startsWith('SMART_ID_REPLACEMENT_');
  }

  isLostOrStolen(): boolean {
    return this.applicationType === 'SMART_ID_REPLACEMENT_LOST' ||
      this.applicationType === 'SMART_ID_REPLACEMENT_STOLEN';
  }

  isStolen(): boolean {
    return this.applicationType === 'SMART_ID_REPLACEMENT_STOLEN';
  }

  isDamaged(): boolean {
    return this.applicationType === 'SMART_ID_REPLACEMENT_DAMAGED';
  }

  isCorrection(): boolean {
    return this.applicationType === 'SMART_ID_CORRECTION';
  }

  load(): void {
    if (!this.applicationId || !this.applicationType) {
      return;
    }

    const requestVersion = ++this.loadVersion;
    this.loading.set(true);
    this.error.set(null);
    this.saveError.set(null);
    this.saved.set(false);

    let request: Observable<BirthServiceDetails | SmartIdServiceDetails>;
    if (this.isBirth()) {
      request = this.birthApi.get(this.applicationId);
    } else {
      request = this.smartIdApi.get(this.applicationId);
    }

    request.pipe(finalize(() => {
      if (requestVersion === this.loadVersion) {
        this.loading.set(false);
      }
    })).subscribe({
      next: response => {
        if (requestVersion === this.loadVersion) {
          this.setDetails(response);
        }
      },
      error: error => {
        if (requestVersion !== this.loadVersion) {
          return;
        }
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.rowVersion.set(null);
          this.birthDraft = this.emptyBirthDraft();
          this.smartDraft = this.emptySmartDraft();
          return;
        }

        this.error.set(this.errorService.fromHttpError(error));
      }
    });
  }

  saveBirth(): void {
    const applicationId = this.applicationId;
    const requestVersion = ++this.saveVersion;
    const request: SaveBirthServiceDetailsRequest = {
      childFirstName: this.value(this.birthDraft.childFirstName),
      childMiddleNames: this.value(this.birthDraft.childMiddleNames),
      childLastName: this.value(this.birthDraft.childLastName),
      childDateOfBirth: this.value(this.birthDraft.childDateOfBirth),
      childSex: this.value(this.birthDraft.childSex),
      placeOfBirth: this.value(this.birthDraft.placeOfBirth),
      provinceOfBirth: this.value(this.birthDraft.provinceOfBirth),
      countryOfBirth: this.value(this.birthDraft.countryOfBirth),
      motherFirstName: this.value(this.birthDraft.motherFirstName),
      motherLastName: this.value(this.birthDraft.motherLastName),
      motherIdNumber: this.value(this.birthDraft.motherIdNumber),
      fatherFirstName: this.value(this.birthDraft.fatherFirstName),
      fatherLastName: this.value(this.birthDraft.fatherLastName),
      fatherIdNumber: this.value(this.birthDraft.fatherIdNumber),
      currentCertificateNumber: this.value(this.birthDraft.currentCertificateNumber),
      requestReason: this.value(this.birthDraft.requestReason),
      rowVersion: this.rowVersion()
    };

    this.saving.set(true);
    this.saved.set(false);
    this.saveError.set(null);
    this.birthApi.save(applicationId, request)
      .pipe(finalize(() => {
        if (requestVersion === this.saveVersion) {
          this.saving.set(false);
        }
      }))
      .subscribe({
        next: response => {
          if (requestVersion !== this.saveVersion || applicationId !== this.applicationId) {
            return;
          }
          this.setDetails(response);
          this.saved.set(true);
        },
        error: error => {
          if (requestVersion === this.saveVersion && applicationId === this.applicationId) {
            this.saveError.set(this.errorService.fromHttpError(error));
          }
        }
      });
  }

  saveSmartId(): void {
    const applicationId = this.applicationId;
    const requestVersion = ++this.saveVersion;
    const request: SaveSmartIdServiceDetailsRequest = {
      existingSmartIdNumber: this.value(this.smartDraft.existingSmartIdNumber),
      requestedFirstName: this.value(this.smartDraft.requestedFirstName),
      requestedMiddleNames: this.value(this.smartDraft.requestedMiddleNames),
      requestedLastName: this.value(this.smartDraft.requestedLastName),
      requestedDateOfBirth: this.value(this.smartDraft.requestedDateOfBirth),
      requestedSex: this.value(this.smartDraft.requestedSex),
      replacementReason: this.value(this.smartDraft.replacementReason),
      incidentDate: this.value(this.smartDraft.incidentDate),
      policeCaseNumber: this.value(this.smartDraft.policeCaseNumber),
      policeStation: this.value(this.smartDraft.policeStation),
      damageDescription: this.value(this.smartDraft.damageDescription),
      correctionField: this.value(this.smartDraft.correctionField),
      currentValue: this.value(this.smartDraft.currentValue),
      requestedValue: this.value(this.smartDraft.requestedValue),
      requestReason: this.value(this.smartDraft.requestReason),
      rowVersion: this.rowVersion()
    };

    this.saving.set(true);
    this.saved.set(false);
    this.saveError.set(null);
    this.smartIdApi.save(applicationId, request)
      .pipe(finalize(() => {
        if (requestVersion === this.saveVersion) {
          this.saving.set(false);
        }
      }))
      .subscribe({
        next: response => {
          if (requestVersion !== this.saveVersion || applicationId !== this.applicationId) {
            return;
          }
          this.setDetails(response);
          this.saved.set(true);
        },
        error: error => {
          if (requestVersion === this.saveVersion && applicationId === this.applicationId) {
            this.saveError.set(this.errorService.fromHttpError(error));
          }
        }
      });
  }

  private setDetails(response: BirthServiceDetails | SmartIdServiceDetails): void {
    this.rowVersion.set(response.rowVersion);
    if ('childFirstName' in response) {
      this.birthDraft = this.mapBirth(response);
    } else {
      this.smartDraft = this.mapSmartId(response);
    }
  }

  private mapBirth(details: BirthServiceDetails): BirthServiceDetails {
    return {
      ...details,
      childFirstName: details.childFirstName ?? '',
      childMiddleNames: details.childMiddleNames ?? '',
      childLastName: details.childLastName ?? '',
      childDateOfBirth: details.childDateOfBirth ?? '',
      childSex: details.childSex ?? '',
      placeOfBirth: details.placeOfBirth ?? '',
      provinceOfBirth: details.provinceOfBirth ?? '',
      countryOfBirth: details.countryOfBirth ?? '',
      motherFirstName: details.motherFirstName ?? '',
      motherLastName: details.motherLastName ?? '',
      motherIdNumber: details.motherIdNumber ?? '',
      fatherFirstName: details.fatherFirstName ?? '',
      fatherLastName: details.fatherLastName ?? '',
      fatherIdNumber: details.fatherIdNumber ?? '',
      currentCertificateNumber: details.currentCertificateNumber ?? '',
      requestReason: details.requestReason ?? ''
    };
  }

  private mapSmartId(details: SmartIdServiceDetails): SmartIdServiceDetails {
    return {
      ...details,
      existingSmartIdNumber: details.existingSmartIdNumber ?? '',
      requestedFirstName: details.requestedFirstName ?? '',
      requestedMiddleNames: details.requestedMiddleNames ?? '',
      requestedLastName: details.requestedLastName ?? '',
      requestedDateOfBirth: details.requestedDateOfBirth ?? '',
      requestedSex: details.requestedSex ?? '',
      replacementReason: details.replacementReason ?? '',
      incidentDate: details.incidentDate ?? '',
      policeCaseNumber: details.policeCaseNumber ?? '',
      policeStation: details.policeStation ?? '',
      damageDescription: details.damageDescription ?? '',
      correctionField: details.correctionField ?? '',
      currentValue: details.currentValue ?? '',
      requestedValue: details.requestedValue ?? '',
      requestReason: details.requestReason ?? ''
    };
  }

  private emptyBirthDraft(): BirthServiceDetails {
    return {
      applicationType: this.applicationType,
      childFirstName: '',
      childMiddleNames: '',
      childLastName: '',
      childDateOfBirth: '',
      childSex: '',
      placeOfBirth: '',
      provinceOfBirth: '',
      countryOfBirth: '',
      motherFirstName: '',
      motherLastName: '',
      motherIdNumber: '',
      fatherFirstName: '',
      fatherLastName: '',
      fatherIdNumber: '',
      currentCertificateNumber: '',
      requestReason: '',
      rowVersion: ''
    };
  }

  private emptySmartDraft(): SmartIdServiceDetails {
    return {
      applicationType: this.applicationType,
      existingSmartIdNumber: '',
      requestedFirstName: '',
      requestedMiddleNames: '',
      requestedLastName: '',
      requestedDateOfBirth: '',
      requestedSex: '',
      replacementReason: '',
      incidentDate: '',
      policeCaseNumber: '',
      policeStation: '',
      damageDescription: '',
      correctionField: '',
      currentValue: '',
      requestedValue: '',
      requestReason: '',
      rowVersion: ''
    };
  }

  private value(value: string | null): string | null {
    return value?.trim() || null;
  }
}
