export interface ContactDetailResponse {
  contactDetailId: string;
  citizenId: string;
  contactType: string;
  contactValue: string;
  isPrimary: boolean;
  isVerified: boolean;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string | null;
  rowVersion: string;
}

export interface ContactDetailRequest {
  contactType: string;
  contactValue: string;
  isPrimary: boolean;
}
