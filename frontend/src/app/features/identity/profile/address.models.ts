export interface AddressResponse {
  addressId: string;
  citizenId: string;
  addressType: 'RESIDENTIAL' | 'POSTAL';
  addressLine1: string;
  addressLine2?: string | null;
  suburb: string;
  cityOrTown: string;
  province: string;
  postalCode: string;
  countryCode: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc?: string | null;
  rowVersion: string;
}

export interface AddressRequest {
  addressType: 'RESIDENTIAL' | 'POSTAL';
  addressLine1: string;
  addressLine2: string | null;
  suburb: string;
  cityOrTown: string;
  province: string;
  postalCode: string;
  countryCode: string;
  isPrimary: boolean;
}
