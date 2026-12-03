import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { API_CONFIG } from '../../../core/api/api-config';
import {
  SaveSmartIdServiceDetailsRequest,
  SmartIdServiceDetails
} from '../models/service-details.models';

@Injectable({ providedIn: 'root' })
export class SmartIdServiceApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);

  get(applicationId: string) {
    return this.http.get<SmartIdServiceDetails>(
      `${this.config.baseUrl}/applications/${applicationId}/smart-id`
    );
  }

  save(applicationId: string, request: SaveSmartIdServiceDetailsRequest) {
    return this.http.put<SmartIdServiceDetails>(
      `${this.config.baseUrl}/applications/${applicationId}/smart-id`,
      request
    );
  }
}
