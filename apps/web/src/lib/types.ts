/** Shapes returned by the Avelora API. */

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  homeCity: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
}
