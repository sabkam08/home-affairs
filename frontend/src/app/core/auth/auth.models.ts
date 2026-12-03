export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  accessToken: string;
  accessTokenExpiresAtUtc: string;
}

export interface CurrentUser {
  userId?: string;
  email?: string;
  role?: string;
  roles?: string[];

  [key: string]: unknown;
}

export type PermissionResponse =
  | string[]
  | {
      permissions: string[];
    };

export interface AuthSession {
  userId: string;
  accessToken: string;
  expiresAtUtc: string | null;
  roles: string[];
}