import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ErrorService } from '../../../core/api/error.service';
import { ApiError } from '../../../core/api/api-error';
import { ProfileApiService } from './profile-api.service';
import { CitizenProfileResponse } from './profile.models';
import { AddressApiService } from './address-api.service';
import { AddressRequest, AddressResponse } from './address.models';
import { CitizenRelationshipApiService } from './citizen-relationship-api.service';
import { CreateDependantRequest, DependantResponse } from './citizen-relationship.models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [DatePipe, RouterLink, FormsModule],
  template: `
    <div class="w-full max-w-6xl">
      <a routerLink="/applications" class="text-sm font-medium text-[#2f7b4b] hover:underline">
        ← Back to applications
      </a>
      <div class="mt-5">
        <p class="text-sm font-semibold uppercase tracking-wider text-[#2f7b4b]">Account</p>
        <h1 class="mt-2 text-3xl font-semibold tracking-tight text-slate-950">My profile</h1>
        <p class="mt-2 text-slate-600">Your verified citizen information used for applications.</p>
      </div>

      @if (loading()) {
        <div class="mt-8 rounded-2xl border border-[#d8d2c4] bg-white p-8 text-slate-500">Loading profile...</div>
      } @else if (loadError(); as currentError) {
        <div class="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
          <p class="font-medium">{{ currentError.title }}</p>
          <p class="mt-1 text-sm">{{ currentError.message }}</p>
          <button type="button" (click)="load()" class="mt-4 rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-medium text-white">Try again</button>
        </div>
      } @else if (profile(); as citizen) {
        @if (actionError(); as currentActionError) {
          <div class="mt-6 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <div><p class="font-medium">{{ currentActionError.title }}</p><p class="mt-1 text-sm">{{ currentActionError.message }}</p></div>
            <button type="button" (click)="actionError.set(null)" aria-label="Dismiss error" class="font-semibold">×</button>
          </div>
        }
        <section class="mt-8 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <div class="flex items-center gap-4 border-b border-slate-100 pb-6">
            <div class="flex h-14 w-14 items-center justify-center rounded-full bg-[#d6eadb] text-xl font-bold text-[#1f5132]">
              {{ citizen.firstName.charAt(0) }}{{ citizen.lastName.charAt(0) }}
            </div>
            <div>
              <h2 class="text-xl font-semibold text-slate-950">
                {{ citizen.firstName }} {{ citizen.middleNames ? citizen.middleNames + ' ' : '' }}{{ citizen.lastName }}
              </h2>
              <p class="text-sm text-slate-500">Citizen profile</p>
            </div>
          </div>
          <dl class="mt-6 grid gap-6 sm:grid-cols-2">
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">South African ID</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.southAfricanIdNumber || 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Date of birth</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.dateOfBirth ? (citizen.dateOfBirth | date:'longDate') : 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Sex</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.sex || 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Profile status</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.isActive === false ? 'Inactive' : 'Active' }}</dd></div>
          </dl>
        </section>

        <section class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><h2 class="text-xl font-semibold text-slate-950">Addresses</h2><p class="mt-1 text-sm text-slate-500">Keep residential and postal addresses current.</p></div>
            <span class="rounded-full bg-[#edf6ee] px-3 py-1 text-xs font-semibold text-[#1f5132]">{{ addresses().length }} active</span>
          </div>
          <div class="mt-5 grid gap-3 md:grid-cols-2">
            @for (address of addresses(); track address.addressId) {
              <article class="rounded-xl border border-slate-200 p-4">
                <div class="flex items-start justify-between gap-3">
                  <div><p class="text-xs font-semibold uppercase tracking-wide text-[#2f7b4b]">{{ address.addressType }}</p><p class="mt-2 font-medium text-slate-900">{{ address.addressLine1 }}</p><p class="text-sm text-slate-600">{{ address.suburb }}, {{ address.cityOrTown }}, {{ address.province }} {{ address.postalCode }}</p></div>
                  @if (address.isPrimary) { <span class="rounded-full bg-[#d6eadb] px-2 py-1 text-xs font-semibold text-[#1f5132]">Primary</span> }
                </div>
                <button type="button" (click)="removeAddress(address)" class="mt-4 text-sm font-semibold text-red-700 hover:underline">Remove</button>
              </article>
            }
          </div>
          @if (addressError(); as currentAddressError) {
            <p class="mt-4 text-sm text-red-700">{{ currentAddressError.message }}</p>
          }
          @if (!addresses().length) { <p class="mt-5 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No addresses have been added.</p> }
          <form class="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2" (ngSubmit)="addAddress()">
            <label class="text-sm font-medium text-slate-700">Type<select name="addressType" [(ngModel)]="addressDraft.addressType" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="RESIDENTIAL">Residential</option><option value="POSTAL">Postal</option></select></label>
            <label class="text-sm font-medium text-slate-700">Address line 1<input name="addressLine1" [(ngModel)]="addressDraft.addressLine1" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Suburb<input name="suburb" [(ngModel)]="addressDraft.suburb" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">City or town<input name="cityOrTown" [(ngModel)]="addressDraft.cityOrTown" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Province<input name="province" [(ngModel)]="addressDraft.province" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Postal code<input name="postalCode" [(ngModel)]="addressDraft.postalCode" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" name="isPrimary" [(ngModel)]="addressDraft.isPrimary" class="accent-[#1f5132]"> Make this the primary {{ addressDraft.addressType.toLowerCase() }} address</label>
            <button type="submit" [disabled]="addressSaving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ addressSaving() ? 'Saving...' : 'Add address' }}</button>
          </form>
        </section>

        <section class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <h2 class="text-xl font-semibold text-slate-950">People you represent</h2>
          <p class="mt-1 text-sm text-slate-500">These citizens can be selected when creating an application.</p>
          @if (dependantsLoading()) {
            <p class="mt-5 text-sm text-slate-500">Loading represented citizens...</p>
          } @else if (dependantsError(); as dependantError) {
            <div class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>{{ dependantError.message }}</p>
              <button type="button" (click)="loadDependants()" class="mt-3 font-semibold underline">Try again</button>
            </div>
          } @else {
          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            @for (person of dependants(); track person.subjectCitizenId) {
              <div class="rounded-xl border border-slate-200 p-4">
                <p class="font-medium text-slate-900">{{ person.firstName }} {{ person.lastName }}</p>
                <p class="mt-1 text-sm text-slate-500">{{ person.relationshipType }} · {{ person.isMinor ? 'Minor' : 'Adult' }}</p>
                <button type="button" (click)="removeDependant(person)" [disabled]="dependantSaving()" class="mt-3 text-sm font-semibold text-red-700 hover:underline disabled:opacity-50">Remove representation</button>
              </div>
            }
          </div>
          @if (!dependants().length) { <p class="mt-5 text-sm text-slate-500">No active represented citizens.</p> }
          }
          <form class="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2" (ngSubmit)="addDependant()">
            <h3 class="font-semibold text-slate-900 sm:col-span-2">Add a represented minor</h3>
            <label class="text-sm font-medium text-slate-700">First name<input name="dependentFirstName" [(ngModel)]="dependantDraft.firstName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Middle names<input name="dependentMiddleNames" [(ngModel)]="dependantDraft.middleNames" maxlength="200" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Last name<input name="dependentLastName" [(ngModel)]="dependantDraft.lastName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Date of birth<input name="dependentDateOfBirth" type="date" [(ngModel)]="dependantDraft.dateOfBirth" required [max]="today" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Sex<select name="dependentSex" [(ngModel)]="dependantDraft.sex" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Select</option><option value="F">Female</option><option value="M">Male</option><option value="X">Unspecified</option></select></label>
            <label class="text-sm font-medium text-slate-700">Relationship<select name="dependentRelationship" [(ngModel)]="dependantDraft.relationshipType" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="BIOLOGICAL_PARENT">Biological parent</option><option value="ADOPTIVE_PARENT">Adoptive parent</option><option value="LEGAL_GUARDIAN">Legal guardian</option></select></label>
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">South African ID (optional)<input name="dependentIdNumber" [(ngModel)]="dependantDraft.southAfricanIdNumber" inputmode="numeric" pattern="[0-9]{13}" maxlength="13" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <button type="submit" [disabled]="dependantSaving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ dependantSaving() ? 'Saving...' : 'Add represented citizen' }}</button>
          </form>
        </section>
      }
    </div>
  `
})
export class ProfileComponent {
  private readonly api = inject(ProfileApiService);
  private readonly errorService = inject(ErrorService);
  private readonly addressApi = inject(AddressApiService);
  private readonly relationshipApi = inject(CitizenRelationshipApiService);

  readonly profile = signal<CitizenProfileResponse | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<ApiError | null>(null);
  readonly actionError = signal<ApiError | null>(null);
  readonly addressError = signal<ApiError | null>(null);
  readonly dependantsError = signal<ApiError | null>(null);
  readonly addresses = signal<AddressResponse[]>([]);
  readonly dependants = signal<DependantResponse[]>([]);
  readonly addressSaving = signal(false);
  readonly dependantsLoading = signal(false);
  readonly dependantSaving = signal(false);
  readonly today = new Date().toISOString().slice(0, 10);
  dependantDraft: CreateDependantRequest = {
    southAfricanIdNumber: null,
    firstName: '',
    middleNames: null,
    lastName: '',
    dateOfBirth: '',
    sex: '',
    relationshipType: 'BIOLOGICAL_PARENT'
  };
  addressDraft: AddressRequest = {
    addressType: 'RESIDENTIAL',
    addressLine1: '',
    addressLine2: null,
    suburb: '',
    cityOrTown: '',
    province: '',
    postalCode: '',
    countryCode: 'ZA',
    isPrimary: false
  };

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: profile => {
        this.profile.set(profile);
        this.loadAddresses();
        this.loadDependants();
      },
      error: error => this.loadError.set(this.errorService.fromHttpError(error))
    });
  }

  private loadAddresses(): void {
    this.addressError.set(null);
    this.addressApi.list().subscribe({
      next: addresses => this.addresses.set(addresses.filter(item => item.isActive)),
      error: error => this.addressError.set(this.errorService.fromHttpError(error))
    });
  }

  loadDependants(): void {
    this.dependantsLoading.set(true);
    this.dependantsError.set(null);
    this.relationshipApi.list().pipe(finalize(() => this.dependantsLoading.set(false))).subscribe({
      next: dependants => this.dependants.set(dependants.filter(item => item.isActive)),
      error: error => this.dependantsError.set(this.errorService.fromHttpError(error))
    });
  }

  addAddress(): void {
    this.addressSaving.set(true);
    this.addressError.set(null);
    this.addressApi.create(this.addressDraft).pipe(finalize(() => this.addressSaving.set(false))).subscribe({
      next: address => {
        this.addresses.update(items => [...items, address]);
        this.addressDraft = { ...this.addressDraft, addressLine1: '', suburb: '', cityOrTown: '', province: '', postalCode: '' };
      },
      error: error => this.addressError.set(this.errorService.fromHttpError(error))
    });
  }

  removeAddress(address: AddressResponse): void {
    if (!window.confirm(`Remove this ${address.addressType.toLowerCase()} address?`)) return;
    this.addressError.set(null);
    this.addressApi.remove(address).subscribe({
      next: () => this.addresses.update(items => items.filter(item => item.addressId !== address.addressId)),
      error: error => this.addressError.set(this.errorService.fromHttpError(error))
    });
  }

  addDependant(): void {
    this.dependantSaving.set(true);
    this.actionError.set(null);
    this.relationshipApi.create({
      ...this.dependantDraft,
      southAfricanIdNumber: this.dependantDraft.southAfricanIdNumber?.trim() || null,
      middleNames: this.dependantDraft.middleNames?.trim() || null,
      firstName: this.dependantDraft.firstName.trim(),
      lastName: this.dependantDraft.lastName.trim()
    }).pipe(finalize(() => this.dependantSaving.set(false))).subscribe({
      next: dependant => {
        this.dependants.update(items => [...items, dependant]);
        this.dependantDraft = {
          southAfricanIdNumber: null,
          firstName: '',
          middleNames: null,
          lastName: '',
          dateOfBirth: '',
          sex: '',
          relationshipType: 'BIOLOGICAL_PARENT'
        };
      },
      error: error => this.actionError.set(this.errorService.fromHttpError(error))
    });
  }

  removeDependant(dependant: DependantResponse): void {
    if (!window.confirm(`Remove representation for ${dependant.firstName} ${dependant.lastName}?`)) return;
    this.dependantSaving.set(true);
    this.actionError.set(null);
    this.relationshipApi.remove(dependant.subjectCitizenId, dependant.relationshipRowVersion)
      .pipe(finalize(() => this.dependantSaving.set(false)))
      .subscribe({
        next: () => this.dependants.update(items => items.filter(item => item.subjectCitizenId !== dependant.subjectCitizenId)),
        error: error => this.actionError.set(this.errorService.fromHttpError(error))
      });
  }
}
