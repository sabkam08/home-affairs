export interface DependantResponse {
  citizenRelationshipId: string;
  representativeCitizenId: string;
  subjectCitizenId: string;
  relationshipType: string;
  southAfricanIdNumber?: string | null;
  firstName: string;
  middleNames?: string | null;
  lastName: string;
  dateOfBirth?: string | null;
  sex?: string | null;
  isMinor: boolean;
  isActive: boolean;
  createdAtUtc: string;
  relationshipRowVersion: string;
  subjectRowVersion: string;
}

export interface CreateDependantRequest {
  southAfricanIdNumber: string | null;
  firstName: string;
  middleNames: string | null;
  lastName: string;
  dateOfBirth: string;
  sex: string;
  relationshipType: string;
}
