import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { API_CONFIG } from '../../../core/api/api-config';
import { ContactDetailRequest, ContactDetailResponse } from './contact.models';

@Injectable({ providedIn: 'root' })
export class ContactApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  private readonly base = `${this.config.baseUrl}/citizens/me/contacts`;

  list() {
    return this.http.get<ContactDetailResponse[]>(this.base);
  }

  create(request: ContactDetailRequest) {
    return this.http.post<ContactDetailResponse>(this.base, request);
  }

  update(contactId: string, request: ContactDetailRequest, rowVersion: string) {
    return this.http.put<ContactDetailResponse>(`${this.base}/${contactId}`, {
      ...request,
      rowVersion
    });
  }

  remove(contact: ContactDetailResponse) {
    return this.http.delete<void>(`${this.base}/${contact.contactDetailId}`, {
      body: { rowVersion: contact.rowVersion }
    });
  }
}
