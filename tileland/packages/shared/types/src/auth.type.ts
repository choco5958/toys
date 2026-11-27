export interface AuthTokenResponse {
  accessToken: string;
  username: string;
}

export interface ApiEnvelope<T> {
  data: T;
}
