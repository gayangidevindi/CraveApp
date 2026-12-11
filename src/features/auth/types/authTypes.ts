export type AuthProvider = 'firebase' | 'dummyjson' | 'local';

export interface AuthUser {
  id: number | string;
  provider: AuthProvider;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  image?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface RegistrationRequest {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}

export function getAuthStorageId(user: AuthUser): string {
  return user.provider === 'firebase'
    ? `firebase:${user.id}`
    : String(user.id);
}
