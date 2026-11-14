import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../../core/api/api-config';
import { ApplicationResponse } from '../applications/models/application.models';

export interface WorkItem {
  workItemId: string;
  applicationId: string;
  workItemType: string;
  status: string;
  assignedToUserId?: string | null;
  assignedRoleCode?: string | null;
  createdAtUtc: string;
  reason?: string | null;
  rowVersion: string;
}

@Injectable({ providedIn: 'root' })
export class WorkflowApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  private readonly base = this.config.baseUrl;

  getMine() {
    return this.http.get<WorkItem[]>(`${this.base}/work-items/mine`);
  }

  getSupervisorQueue() {
    return this.http.get<WorkItem[]>(`${this.base}/work-items/supervisor`);
  }

  getAssignedApplications() {
    return this.http.get<ApplicationResponse[]>(`${this.base}/applications/assigned-to-me`);
  }

  getUnassignedApplications() {
    return this.http.get<ApplicationResponse[]>(`${this.base}/applications/unassigned`);
  }

  getAwaitingApproval() {
    return this.http.get<ApplicationResponse[]>(`${this.base}/applications/awaiting-approval`);
  }
}
