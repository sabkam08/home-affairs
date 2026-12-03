import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ErrorService } from '../../../core/api/error.service';
import { ApiError } from '../../../core/api/api-error';
import { ProfileApiService } from './profile-api.service';
import { CitizenProfileRequest, CitizenProfileResponse } from './profile.models';
import { AddressApiService } from './address-api.service';
import { AddressRequest, AddressResponse } from './address.models';
import { CitizenRelationshipApiService } from './citizen-relationship-api.service';
import { CreateDependantRequest, DependantResponse } from './citizen-relationship.models';
import { ContactApiService } from './contact-api.service';
import { ContactDetailRequest, ContactDetailResponse } from './contact.models';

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
      } @else if (profileMissing()) {
        <section class="mt-8 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <h2 class="text-xl font-semibold text-slate-950">Create your citizen profile</h2>
          <p class="mt-1 text-sm text-slate-500">A citizen profile is required before you can manage contact details or submit applications.</p>
          <form class="mt-5 grid gap-3 sm:grid-cols-2" (ngSubmit)="createProfile()">
            <label class="text-sm font-medium text-slate-700">First name<input name="newFirstName" [(ngModel)]="profileDraft.firstName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Middle names<input name="newMiddleNames" [(ngModel)]="profileDraft.middleNames" maxlength="200" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Last name<input name="newLastName" [(ngModel)]="profileDraft.lastName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Date of birth<input name="newDateOfBirth" type="date" [(ngModel)]="profileDraft.dateOfBirth" required [max]="today" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Sex<select name="newSex" [(ngModel)]="profileDraft.sex" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Select</option><option value="F">Female</option><option value="M">Male</option><option value="X">Unspecified</option></select></label>
            <label class="text-sm font-medium text-slate-700">South African ID (optional)<input name="newIdNumber" [(ngModel)]="profileDraft.southAfricanIdNumber" inputmode="numeric" pattern="[0-9]{13}" maxlength="13" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            @if (actionError(); as currentActionError) { <p class="text-sm text-red-700 sm:col-span-2">{{ currentActionError.message }}</p> }
            <button type="submit" [disabled]="profileSaving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ profileSaving() ? 'Saving...' : 'Create profile' }}</button>
          </form>
        </section>
      } @else if (profile(); as citizen) {
        @if (actionError(); as currentActionError) {
          <div class="mt-6 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <div><p class="font-medium">{{ currentActionError.title }}</p><p class="mt-1 text-sm">{{ currentActionError.message }}</p></div>
            <button type="button" (click)="actionError.set(null)" aria-label="Dismiss error" class="font-semibold">×</button>
          </div>
        }
        <section class="mt-8 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
            <div class="flex items-center gap-4">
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
            @if (!profileEditing()) {
              <button type="button" (click)="editProfile(citizen)" class="rounded-lg border border-[#2f7b4b] px-3 py-2 text-sm font-semibold text-[#1f5132]">Edit personal details</button>
            }
          </div>
          @if (profileEditing()) {
            <form class="mt-6 grid gap-3 sm:grid-cols-2" (ngSubmit)="saveProfile()">
              <label class="text-sm font-medium text-slate-700">First name<input name="editFirstName" [(ngModel)]="profileDraft.firstName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
              <label class="text-sm font-medium text-slate-700">Middle names<input name="editMiddleNames" [(ngModel)]="profileDraft.middleNames" maxlength="200" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
              <label class="text-sm font-medium text-slate-700">Last name<input name="editLastName" [(ngModel)]="profileDraft.lastName" required maxlength="100" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
              <label class="text-sm font-medium text-slate-700">Date of birth<input name="editDateOfBirth" type="date" [(ngModel)]="profileDraft.dateOfBirth" required [max]="today" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
              <label class="text-sm font-medium text-slate-700">Sex<select name="editSex" [(ngModel)]="profileDraft.sex" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="F">Female</option><option value="M">Male</option><option value="X">Unspecified</option></select></label>
              <label class="text-sm font-medium text-slate-700">South African ID<input name="editIdNumber" [(ngModel)]="profileDraft.southAfricanIdNumber" inputmode="numeric" pattern="[0-9]{13}" maxlength="13" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
              @if (actionError(); as currentActionError) { <p class="text-sm text-red-700 sm:col-span-2">{{ currentActionError.message }}</p> }
              <div class="flex gap-2 sm:col-span-2">
                <button type="submit" [disabled]="profileSaving()" class="rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ profileSaving() ? 'Saving...' : 'Save details' }}</button>
                <button type="button" (click)="profileEditing.set(false)" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              </div>
            </form>
          } @else {
          <dl class="mt-6 grid gap-6 sm:grid-cols-2">
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">South African ID</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.southAfricanIdNumber || 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Date of birth</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.dateOfBirth ? (citizen.dateOfBirth | date:'longDate') : 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Sex</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.sex || 'Not provided' }}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Profile status</dt><dd class="mt-1 text-sm text-slate-900">{{ citizen.isActive === false ? 'Inactive' : 'Active' }}</dd></div>
          </dl>
          }
        </section>

        <section class="mt-6 rounded-2xl border border-[#d8d2c4] bg-white p-6 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><h2 class="text-xl font-semibold text-slate-950">Contact details</h2><p class="mt-1 text-sm text-slate-500">Manage email addresses and telephone numbers.</p></div>
            <span class="rounded-full bg-[#edf6ee] px-3 py-1 text-xs font-semibold text-[#1f5132]">{{ contacts().length }} active</span>
          </div>
          @if (contactError(); as currentContactError) {
            <div class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p>{{ currentContactError.message }}</p>
              <button type="button" (click)="loadContacts()" class="mt-2 font-semibold underline">Retry contacts</button>
            </div>
          }
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            @for (contact of contacts(); track contact.contactDetailId) {
              <article class="rounded-xl border border-slate-200 p-4">
                <p class="text-xs font-semibold uppercase tracking-wide text-[#2f7b4b]">{{ contact.contactType }}</p>
                <p class="mt-1 font-medium text-slate-900">{{ contact.contactValue }}</p>
                <p class="mt-1 text-xs text-slate-500">{{ contact.isVerified ? 'Verified' : 'Not verified' }}{{ contact.isPrimary ? ' · Primary' : '' }}</p>
                <div class="mt-3 flex gap-3">
                  <button type="button" (click)="editContact(contact)" class="text-sm font-semibold text-[#1f5132] hover:underline">Edit</button>
                  <button type="button" (click)="removeContact(contact)" class="text-sm font-semibold text-red-700 hover:underline">Remove</button>
                </div>
              </article>
            }
          </div>
          <form class="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2" (ngSubmit)="saveContact()">
            <h3 class="font-semibold text-slate-900 sm:col-span-2">{{ editingContactId() ? 'Edit contact detail' : 'Add contact detail' }}</h3>
            <label class="text-sm font-medium text-slate-700">Type<select name="contactType" [(ngModel)]="contactDraft.contactType" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="EMAIL">Email</option><option value="MOBILE">Mobile</option><option value="LANDLINE">Landline</option><option value="ALTERNATIVE">Alternative</option></select></label>
            <label class="text-sm font-medium text-slate-700">Value<input name="contactValue" [type]="contactDraft.contactType === 'EMAIL' ? 'email' : 'tel'" [(ngModel)]="contactDraft.contactValue" required maxlength="200" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" name="contactPrimary" [(ngModel)]="contactDraft.isPrimary" class="accent-[#1f5132]"> Make this the primary contact</label>
            <div class="flex gap-2">
              <button type="submit" [disabled]="contactSaving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ contactSaving() ? 'Saving...' : editingContactId() ? 'Save contact' : 'Add contact' }}</button>
              @if (editingContactId()) { <button type="button" (click)="cancelContactEdit()" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button> }
            </div>
          </form>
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
                <div class="mt-4 flex gap-3">
                  <button type="button" (click)="editAddress(address)" class="text-sm font-semibold text-[#1f5132] hover:underline">Edit</button>
                  <button type="button" (click)="removeAddress(address)" class="text-sm font-semibold text-red-700 hover:underline">Remove</button>
                </div>
              </article>
            }
          </div>
          @if (addressError(); as currentAddressError) {
            <p class="mt-4 text-sm text-red-700">{{ currentAddressError.message }}</p>
          }
          @if (!addresses().length) { <p class="mt-5 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No addresses have been added.</p> }
          <form class="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2" (ngSubmit)="saveAddress()">
            <h3 class="font-semibold text-slate-900 sm:col-span-2">{{ editingAddressId() ? 'Edit address' : 'Add address' }}</h3>
            <label class="text-sm font-medium text-slate-700">Type<select name="addressType" [(ngModel)]="addressDraft.addressType" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="RESIDENTIAL">Residential</option><option value="POSTAL">Postal</option></select></label>
            <label class="text-sm font-medium text-slate-700">Address line 1<input name="addressLine1" [(ngModel)]="addressDraft.addressLine1" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Suburb<input name="suburb" [(ngModel)]="addressDraft.suburb" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">City or town<input name="cityOrTown" [(ngModel)]="addressDraft.cityOrTown" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Province<input name="province" [(ngModel)]="addressDraft.province" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="text-sm font-medium text-slate-700">Postal code<input name="postalCode" [(ngModel)]="addressDraft.postalCode" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
            <label class="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" name="isPrimary" [(ngModel)]="addressDraft.isPrimary" class="accent-[#1f5132]"> Make this the primary {{ addressDraft.addressType.toLowerCase() }} address</label>
            <div class="flex gap-2">
              <button type="submit" [disabled]="addressSaving()" class="w-fit rounded-lg bg-[#1f5132] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ addressSaving() ? 'Saving...' : editingAddressId() ? 'Save address' : 'Add address' }}</button>
              @if (editingAddressId()) { <button type="button" (click)="cancelAddressEdit()" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button> }
            </div>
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
                <p class="mt-1 text-sm text-slate-500">{{ person.isMinor ? 'Minor' : 'Adult' }}</p>
                <label class="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">Relationship
                  <select [name]="'relationship-' + person.subjectCitizenId" [(ngModel)]="relationshipTypes[person.subjectCitizenId]" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case">
                    <option value="BIOLOGICAL_PARENT">Biological parent</option><option value="ADOPTIVE_PARENT">Adoptive parent</option><option value="LEGAL_GUARDIAN">Legal guardian</option>
                  </select>
                </label>
                @if (relationshipTypes[person.subjectCitizenId] !== person.relationshipType) {
                  <button type="button" (click)="updateDependantRelationship(person)" [disabled]="dependantSaving()" class="mt-3 text-sm font-semibold text-[#1f5132] hover:underline disabled:opacity-50">Save relationship</button>
                }
                <button type="button" (click)="removeDependant(person)" [disabled]="dependantSaving()" class="mt-3 ml-4 text-sm font-semibold text-red-700 hover:underline disabled:opacity-50">Remove representation</button>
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
  private readonly contactApi = inject(ContactApiService);

  readonly profile = signal<CitizenProfileResponse | null>(null);
  readonly loading = signal(true);
  readonly profileMissing = signal(false);
  readonly profileEditing = signal(false);
  readonly profileSaving = signal(false);
  readonly loadError = signal<ApiError | null>(null);
  readonly actionError = signal<ApiError | null>(null);
  readonly addressError = signal<ApiError | null>(null);
  readonly contactError = signal<ApiError | null>(null);
  readonly dependantsError = signal<ApiError | null>(null);
  readonly addresses = signal<AddressResponse[]>([]);
  readonly contacts = signal<ContactDetailResponse[]>([]);
  readonly dependants = signal<DependantResponse[]>([]);
  readonly addressSaving = signal(false);
  readonly editingAddressId = signal<string | null>(null);
  readonly contactSaving = signal(false);
  readonly editingContactId = signal<string | null>(null);
  readonly dependantsLoading = signal(false);
  readonly dependantSaving = signal(false);
  readonly today = new Date().toISOString().slice(0, 10);
  relationshipTypes: Record<string, string> = {};
  profileDraft: CitizenProfileRequest = this.emptyProfileDraft();
  contactDraft: ContactDetailRequest = {
    contactType: 'EMAIL',
    contactValue: '',
    isPrimary: false
  };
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
    this.profileMissing.set(false);
    this.api.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: profile => {
        this.profile.set(profile);
        this.loadAddresses();
        this.loadContacts();
        this.loadDependants();
      },
      error: error => {
        if (error.status === 404) {
          this.profile.set(null);
          this.profileMissing.set(true);
          return;
        }
        this.loadError.set(this.errorService.fromHttpError(error));
      }
    });
  }

  createProfile(): void {
    this.profileSaving.set(true);
    this.actionError.set(null);
    this.api.create(this.normalizedProfileDraft())
      .pipe(finalize(() => this.profileSaving.set(false)))
      .subscribe({
        next: profile => {
          this.profile.set(profile);
          this.profileMissing.set(false);
          this.profileDraft = this.profileRequest(profile);
          this.loadAddresses();
          this.loadContacts();
          this.loadDependants();
        },
        error: error => this.actionError.set(this.errorService.fromHttpError(error))
      });
  }

  editProfile(profile: CitizenProfileResponse): void {
    this.profileDraft = this.profileRequest(profile);
    this.profileEditing.set(true);
    this.actionError.set(null);
  }

  saveProfile(): void {
    const profile = this.profile();
    if (!profile?.rowVersion) {
      this.actionError.set({
        status: 409,
        title: 'Profile cannot be updated',
        message: 'Reload the profile to get its latest concurrency token.',
        validationErrors: {}
      });
      return;
    }

    this.profileSaving.set(true);
    this.actionError.set(null);
    this.api.update({
      ...this.normalizedProfileDraft(),
      rowVersion: profile.rowVersion
    }).pipe(finalize(() => this.profileSaving.set(false))).subscribe({
      next: updated => {
        this.profile.set(updated);
        this.profileEditing.set(false);
      },
      error: error => this.actionError.set(this.errorService.fromHttpError(error))
    });
  }

  private emptyProfileDraft(): CitizenProfileRequest {
    return {
      southAfricanIdNumber: null,
      firstName: '',
      middleNames: null,
      lastName: '',
      dateOfBirth: '',
      sex: ''
    };
  }

  private profileRequest(profile: CitizenProfileResponse): CitizenProfileRequest {
    return {
      southAfricanIdNumber: profile.southAfricanIdNumber ?? null,
      firstName: profile.firstName,
      middleNames: profile.middleNames ?? null,
      lastName: profile.lastName,
      dateOfBirth: profile.dateOfBirth ?? '',
      sex: profile.sex ?? ''
    };
  }

  private normalizedProfileDraft(): CitizenProfileRequest {
    return {
      ...this.profileDraft,
      southAfricanIdNumber: this.profileDraft.southAfricanIdNumber?.trim() || null,
      middleNames: this.profileDraft.middleNames?.trim() || null,
      firstName: this.profileDraft.firstName.trim(),
      lastName: this.profileDraft.lastName.trim()
    };
  }

  private loadAddresses(): void {
    this.addressError.set(null);
    this.addressApi.list().subscribe({
      next: addresses => this.addresses.set(addresses.filter(item => item.isActive)),
      error: error => this.addressError.set(this.errorService.fromHttpError(error))
    });
  }

  loadContacts(): void {
    this.contactError.set(null);
    this.contactApi.list().subscribe({
      next: contacts => this.contacts.set(contacts.filter(item => item.isActive)),
      error: error => this.contactError.set(this.errorService.fromHttpError(error))
    });
  }

  loadDependants(): void {
    this.dependantsLoading.set(true);
    this.dependantsError.set(null);
    this.relationshipApi.list().pipe(finalize(() => this.dependantsLoading.set(false))).subscribe({
      next: dependants => {
        const activeDependants = dependants.filter(item => item.isActive);
        this.dependants.set(activeDependants);
        this.relationshipTypes = Object.fromEntries(
          activeDependants.map(item => [item.subjectCitizenId, item.relationshipType])
        );
      },
      error: error => this.dependantsError.set(this.errorService.fromHttpError(error))
    });
  }

  editAddress(address: AddressResponse): void {
    this.editingAddressId.set(address.addressId);
    this.addressDraft = {
      addressType: address.addressType,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 ?? null,
      suburb: address.suburb,
      cityOrTown: address.cityOrTown,
      province: address.province,
      postalCode: address.postalCode,
      countryCode: address.countryCode,
      isPrimary: address.isPrimary
    };
    this.addressError.set(null);
  }

  cancelAddressEdit(): void {
    this.editingAddressId.set(null);
    this.addressDraft = this.emptyAddressDraft();
  }

  saveAddress(): void {
    this.addressSaving.set(true);
    this.addressError.set(null);
    const addressId = this.editingAddressId();
    const address = this.addresses().find(item => item.addressId === addressId);
    const request = address
      ? this.addressApi.update(address.addressId, this.addressDraft, address.rowVersion)
      : this.addressApi.create(this.addressDraft);
    request.pipe(finalize(() => this.addressSaving.set(false))).subscribe({
      next: address => {
        this.addresses.update(items => {
          const currentItems = address.isPrimary
            ? items.map(item => ({ ...item, isPrimary: false }))
            : items;
          const index = currentItems.findIndex(item => item.addressId === address.addressId);
          return index < 0
            ? [...currentItems, address]
            : currentItems.map(item => item.addressId === address.addressId ? address : item);
        });
        this.cancelAddressEdit();
      },
      error: error => this.addressError.set(this.errorService.fromHttpError(error))
    });
  }

  private emptyAddressDraft(): AddressRequest {
    return {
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

  updateDependantRelationship(dependant: DependantResponse): void {
    const relationshipType = this.relationshipTypes[dependant.subjectCitizenId];
    if (!relationshipType || relationshipType === dependant.relationshipType) {
      return;
    }

    this.dependantSaving.set(true);
    this.actionError.set(null);
    this.relationshipApi.update(
      dependant.subjectCitizenId,
      relationshipType,
      dependant.relationshipRowVersion
    ).pipe(finalize(() => this.dependantSaving.set(false))).subscribe({
      next: updated => {
        this.dependants.update(items => items.map(item =>
          item.subjectCitizenId === updated.subjectCitizenId ? updated : item
        ));
        this.relationshipTypes[updated.subjectCitizenId] = updated.relationshipType;
      },
      error: error => this.actionError.set(this.errorService.fromHttpError(error))
    });
  }

  editContact(contact: ContactDetailResponse): void {
    this.editingContactId.set(contact.contactDetailId);
    this.contactDraft = {
      contactType: contact.contactType,
      contactValue: contact.contactValue,
      isPrimary: contact.isPrimary
    };
    this.contactError.set(null);
  }

  cancelContactEdit(): void {
    this.editingContactId.set(null);
    this.contactDraft = { contactType: 'EMAIL', contactValue: '', isPrimary: false };
  }

  saveContact(): void {
    this.contactSaving.set(true);
    this.contactError.set(null);
    const contactId = this.editingContactId();
    const contact = this.contacts().find(item => item.contactDetailId === contactId);
    const request = contact
      ? this.contactApi.update(contact.contactDetailId, this.contactDraft, contact.rowVersion)
      : this.contactApi.create(this.contactDraft);

    request.pipe(finalize(() => this.contactSaving.set(false))).subscribe({
      next: saved => {
        this.contacts.update(items => {
          const currentItems = saved.isPrimary
            ? items.map(item => ({ ...item, isPrimary: false }))
            : items;
          const index = currentItems.findIndex(item => item.contactDetailId === saved.contactDetailId);
          return index < 0
            ? [...currentItems, saved]
            : currentItems.map(item => item.contactDetailId === saved.contactDetailId ? saved : item);
        });
        this.cancelContactEdit();
      },
      error: error => this.contactError.set(this.errorService.fromHttpError(error))
    });
  }

  removeContact(contact: ContactDetailResponse): void {
    if (!window.confirm(`Remove this ${contact.contactType.toLowerCase()} contact?`)) return;
    this.contactError.set(null);
    this.contactApi.remove(contact).subscribe({
      next: () => this.contacts.update(items => items.filter(item => item.contactDetailId !== contact.contactDetailId)),
      error: error => this.contactError.set(this.errorService.fromHttpError(error))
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
