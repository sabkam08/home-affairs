import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../../../core/api/api-config';
import { AddressRequest, AddressResponse } from './address.models';

@Injectable({ providedIn: 'root' })
export class AddressApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  private readonly base = `${this.config.baseUrl}/citizens/me/addresses`;

  list() { return this.http.get<AddressResponse[]>(this.base); }
  create(request: AddressRequest) { return this.http.post<AddressResponse>(this.base, request); }
  update(addressId: string, request: AddressRequest, rowVersion: string) {
    return this.http.put<AddressResponse>(`${this.base}/${addressId}`, { ...request, rowVersion });
  }
  remove(address: AddressResponse) {
    return this.http.delete<void>(`${this.base}/${address.addressId}`, { body: { rowVersion: address.rowVersion } });
  }
}
