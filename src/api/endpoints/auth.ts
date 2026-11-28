import { apiRequest } from '../client';
import type { LoginRequest, LoginResponse } from '../types';

export async function loginRequest(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: credentials,
    authenticated: false,
  });
  return response.data;
}
