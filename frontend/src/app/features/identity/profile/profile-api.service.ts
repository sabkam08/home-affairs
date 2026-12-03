import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { API_CONFIG } from '../../../core/api/api-config';
import {
  CitizenProfileRequest,
  CitizenProfileResponse,
  UpdateCitizenProfileRequest
} from './profile.models';

@Injectable({ providedIn: 'root' })
export class ProfileApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);

  getMine() {
    return this.http.get<CitizenProfileResponse>(
      `${this.config.baseUrl}/citizens/me`
    );
  }

  create(request: CitizenProfileRequest) {
    return this.http.post<CitizenProfileResponse>(
      `${this.config.baseUrl}/citizens/me`,
      request
    );
  }

  update(request: UpdateCitizenProfileRequest) {
    return this.http.put<CitizenProfileResponse>(
      `${this.config.baseUrl}/citizens/me`,
      request
    );
  }
}
