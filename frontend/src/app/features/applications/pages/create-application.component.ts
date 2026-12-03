import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { ApplicationApiService } from '../services/application-api.service';
import { APPLICATION_TYPES } from '../models/application.models';
import { CitizenRelationshipApiService } from '../../identity/profile/citizen-relationship-api.service';
import { DependantResponse } from '../../identity/profile/citizen-relationship.models';
import { ErrorService } from '../../../core/api/error.service';
import { ApiError } from '../../../core/api/api-error';

@Component({
  selector: 'app-create-application',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="mx-auto w-full max-w-5xl">
      <a routerLink="/applications" class="text-sm font-semibold text-[#2f7b4b] hover:underline">← Back to applications</a>
      <div class="mt-5">
        <p class="text-sm font-semibold uppercase tracking-[0.18em] text-[#2f7b4b]">New application</p>
        <h1 class="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Choose a service</h1>
        <p class="mt-2 text-slate-600">Create a draft now, then complete the service details and supporting documents.</p>
      </div>

      <div class="mt-8 flex items-center gap-2 text-xs font-semibold text-slate-500">
        @for (step of [1, 2, 3]; track step) {
          <span class="flex items-center gap-2">
            <span class="flex h-7 w-7 items-center justify-center rounded-full"
                  [class.bg-[#1f5132]]="currentStep() >= step"
                  [class.text-white]="currentStep() >= step"
                  [class.bg-slate-200]="currentStep() < step">{{ step }}</span>
            @if (step < 3) { <span class="h-px w-8 bg-slate-200 sm:w-16"></span> }
          </span>
        }
      </div>

      @if (error(); as currentError) {
        <div class="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p class="font-semibold">{{ currentError.title }}</p><p class="mt-1">{{ currentError.message }}</p>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="next()" class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm sm:p-8">
        @if (currentStep() === 1) {
          <h2 class="text-xl font-semibold text-slate-950">Which service do you need?</h2>
          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <button type="button" (click)="family.set('BIRTH')" [class.border-[#2f7b4b]]="family() === 'BIRTH'" [class.bg-[#edf6ee]]="family() === 'BIRTH'" class="rounded-xl border border-slate-200 p-5 text-left hover:border-[#8fc5a1]">
              <span class="text-lg font-semibold text-slate-900">Birth services</span><span class="mt-1 block text-sm text-slate-500">Register, amend or replace a birth certificate.</span>
            </button>
            <button type="button" (click)="family.set('SMART_ID')" [class.border-[#2f7b4b]]="family() === 'SMART_ID'" [class.bg-[#edf6ee]]="family() === 'SMART_ID'" class="rounded-xl border border-slate-200 p-5 text-left hover:border-[#8fc5a1]">
              <span class="text-lg font-semibold text-slate-900">Smart ID services</span><span class="mt-1 block text-sm text-slate-500">Apply for or replace a Smart ID card.</span>
            </button>
          </div>
        } @else if (currentStep() === 2) {
          <h2 class="text-xl font-semibold text-slate-950">Select the service</h2>
          <label class="mt-5 block text-sm font-medium text-slate-700">Service
            <select formControlName="applicationType" class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3">
              @for (type of filteredTypes(); track type.code) { <option [value]="type.code">{{ type.label }}</option> }
            </select>
          </label>
        } @else {
          <h2 class="text-xl font-semibold text-slate-950">Who is this application for?</h2>
          <div class="mt-5 space-y-3">
            <label class="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4">
              <input type="radio" formControlName="subject" value="self" class="mt-1 accent-[#1f5132]">
              <span><span class="block font-medium text-slate-900">Myself</span><span class="text-sm text-slate-500">Use my citizen profile.</span></span>
            </label>
            <label class="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4">
              <input type="radio" formControlName="subject" value="dependant" class="mt-1 accent-[#1f5132]">
              <span><span class="block font-medium text-slate-900">A person I represent</span><span class="text-sm text-slate-500">Choose an active dependant or represented citizen.</span></span>
            </label>
          </div>
          @if (form.controls.subject.value === 'dependant') {
          @if (dependantsLoading()) {
            <p class="mt-5 text-sm text-slate-500">Loading represented citizens...</p>
          } @else if (dependantsError(); as currentDependantsError) {
            <div class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>{{ currentDependantsError.message }}</p>
              <button type="button" (click)="loadDependants()" class="mt-3 font-semibold underline">Try again</button>
            </div>
          } @else if (dependants().length) {
              <label class="mt-5 block text-sm font-medium text-slate-700">Represented citizen
                <select formControlName="subjectCitizenId" class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3">
                  <option value="">Select a person</option>
                  @for (person of dependants(); track person.subjectCitizenId) { <option [value]="person.subjectCitizenId">{{ person.firstName }} {{ person.lastName }}{{ person.isMinor ? ' · Minor' : '' }}</option> }
                </select>
              </label>
            } @else {
              <p class="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">You do not have any active represented citizens yet. Add one from your profile first.</p>
            }
          }
        }
        <div class="mt-8 flex flex-wrap justify-between gap-3">
          <button type="button" (click)="back()" [disabled]="currentStep() === 1" class="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 disabled:invisible">Back</button>
          <button type="submit" [disabled]="loading() || !canContinue()" class="rounded-xl bg-[#1f5132] px-5 py-3 text-sm font-semibold text-white hover:bg-[#285c3a] disabled:opacity-50">
            {{ currentStep() === 3 ? (loading() ? 'Creating draft...' : 'Create draft') : 'Continue' }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class CreateApplicationComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApplicationApiService);
  private readonly relationships = inject(CitizenRelationshipApiService);
  private readonly router = inject(Router);
  private readonly errorService = inject(ErrorService);

  readonly allTypes = APPLICATION_TYPES;
  readonly currentStep = signal(1);
  readonly family = signal<'BIRTH' | 'SMART_ID' | ''>('');
  readonly dependants = signal<DependantResponse[]>([]);
  readonly dependantsLoading = signal(false);
  readonly dependantsError = signal<ApiError | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly form = this.fb.nonNullable.group({
    applicationType: ['', Validators.required],
    subject: ['self', Validators.required],
    subjectCitizenId: ['']
  });

  readonly filteredTypes = () => this.allTypes.filter(item =>
    this.family() === 'BIRTH' ? item.code.startsWith('BIRTH') || item.code.startsWith('LATE_') : item.code.startsWith('SMART_ID')
  );

  private dependantsLoaded = false;

  constructor() {
    this.form.controls.subject.valueChanges.subscribe(value => {
      if (value === 'dependant' && !this.dependantsLoaded) {
        this.loadDependants();
      }
    });
  }

  loadDependants(): void {
    this.dependantsLoading.set(true);
    this.dependantsError.set(null);
    this.relationships.list().pipe(finalize(() => this.dependantsLoading.set(false))).subscribe({
      next: items => {
        this.dependants.set(items.filter(item => item.isActive));
        this.dependantsLoaded = true;
      },
      error: error => this.dependantsError.set(this.errorService.fromHttpError(error))
    });
  }

  canContinue(): boolean {
    if (this.currentStep() === 1) return Boolean(this.family());
    if (this.currentStep() === 2) return this.form.controls.applicationType.valid;
    return this.form.controls.subject.value === 'self' || Boolean(this.form.controls.subjectCitizenId.value);
  }

  next(): void {
    if (!this.canContinue()) return;
    if (this.currentStep() < 3) {
      if (this.currentStep() === 1 && !this.form.controls.applicationType.value) {
        this.form.controls.applicationType.setValue(this.filteredTypes()[0]?.code ?? '');
      }
      this.currentStep.update(step => step + 1);
      return;
    }
    this.create();
  }

  back(): void { if (this.currentStep() > 1) this.currentStep.update(step => step - 1); }

  private create(): void {
    this.loading.set(true);
    this.error.set(null);
    const subject = this.form.controls.subject.value === 'self' ? null : this.form.controls.subjectCitizenId.value;
    this.api.create({ applicationType: this.form.controls.applicationType.value, subjectCitizenId: subject })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: application => void this.router.navigate(['/applications', application.applicationId]),
        error: error => this.error.set(this.errorService.fromHttpError(error))
      });
  }
}
