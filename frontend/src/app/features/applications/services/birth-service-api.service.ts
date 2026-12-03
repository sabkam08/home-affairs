import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { API_CONFIG } from '../../../core/api/api-config';
import {
  BirthServiceDetails,
  SaveBirthServiceDetailsRequest
} from '../models/service-details.models';

@Injectable({ providedIn: 'root' })
export class BirthServiceApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);

  get(applicationId: string) {
    return this.http.get<BirthServiceDetails>(
      `${this.config.baseUrl}/applications/${applicationId}/birth`
    );
  }

  save(applicationId: string, request: SaveBirthServiceDetailsRequest) {
    return this.http.put<BirthServiceDetails>(
      `${this.config.baseUrl}/applications/${applicationId}/birth`,
      request
    );
  }
}
