import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../../../core/api/api-config';
import { CreateDependantRequest, DependantResponse } from './citizen-relationship.models';

@Injectable({ providedIn: 'root' })
export class CitizenRelationshipApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  private readonly base = `${this.config.baseUrl}/citizens/me/dependants`;

  list() {
    return this.http.get<DependantResponse[]>(this.base);
  }

  create(request: CreateDependantRequest) {
    return this.http.post<DependantResponse>(this.base, request);
  }

  update(subjectCitizenId: string, relationshipType: string, rowVersion: string) {
    return this.http.put<DependantResponse>(
      `${this.base}/${subjectCitizenId}/relationship`,
      { relationshipType, rowVersion }
    );
  }

  remove(subjectCitizenId: string, rowVersion: string) {
    return this.http.delete<void>(
      `${this.base}/${subjectCitizenId}/relationship`,
      { body: { rowVersion } }
    );
  }
}
