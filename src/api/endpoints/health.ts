import { apiRequest } from '../client';
import type { HealthResponse } from '../types';

export async function getHealthStatus(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await apiRequest<HealthResponse>('/actuator/health', {
    method: 'GET',
    authenticated: false,
    signal,
  });
  return response.data;
}
