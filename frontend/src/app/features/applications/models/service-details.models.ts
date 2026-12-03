export interface BirthServiceDetails {
  applicationType: string;
  childFirstName: string | null;
  childMiddleNames: string | null;
  childLastName: string | null;
  childDateOfBirth: string | null;
  childSex: string | null;
  placeOfBirth: string | null;
  provinceOfBirth: string | null;
  countryOfBirth: string | null;
  motherFirstName: string | null;
  motherLastName: string | null;
  motherIdNumber: string | null;
  fatherFirstName: string | null;
  fatherLastName: string | null;
  fatherIdNumber: string | null;
  currentCertificateNumber: string | null;
  requestReason: string | null;
  rowVersion: string;
}

export type SaveBirthServiceDetailsRequest = Omit<
  BirthServiceDetails,
  'applicationType' | 'rowVersion'
> & {
  rowVersion: string | null;
};

export interface SmartIdServiceDetails {
  applicationType: string;
  existingSmartIdNumber: string | null;
  requestedFirstName: string | null;
  requestedMiddleNames: string | null;
  requestedLastName: string | null;
  requestedDateOfBirth: string | null;
  requestedSex: string | null;
  replacementReason: string | null;
  incidentDate: string | null;
  policeCaseNumber: string | null;
  policeStation: string | null;
  damageDescription: string | null;
  correctionField: string | null;
  currentValue: string | null;
  requestedValue: string | null;
  requestReason: string | null;
  rowVersion: string;
}

export type SaveSmartIdServiceDetailsRequest = Omit<
  SmartIdServiceDetails,
  'applicationType' | 'rowVersion'
> & {
  rowVersion: string | null;
};
