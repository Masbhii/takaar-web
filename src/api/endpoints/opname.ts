import { apiRequest } from '../client';
import type {
  CreateOpnameSessionRequest,
  OpnameCompleteResponse,
  OpnamePreviewResponse,
  OpnameSessionDetailResponse,
  OpnameSessionResponse,
  PageResponse,
  RecordOpnameCountRequest,
  RecordOpnameCountResponse,
} from '../types';

export interface ListOpnameSessionsParams {
  cursor?: string;
  limit?: number;
}

export async function listOpnameSessions(
  params: ListOpnameSessionsParams = {},
): Promise<PageResponse<OpnameSessionResponse>> {
  const response = await apiRequest<PageResponse<OpnameSessionResponse>>(
    '/api/v1/opname/sessions',
    {
      method: 'GET',
      query: {
        cursor: params.cursor,
        limit: params.limit,
      },
    },
  );
  return response.data;
}

export async function createOpnameSession(
  payload: CreateOpnameSessionRequest,
): Promise<OpnameSessionResponse> {
  const response = await apiRequest<OpnameSessionResponse>('/api/v1/opname/sessions', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function getOpnameSession(id: number): Promise<OpnameSessionDetailResponse> {
  const response = await apiRequest<OpnameSessionDetailResponse>(`/api/v1/opname/sessions/${id}`, {
    method: 'GET',
  });
  return response.data;
}

export async function recordOpnameCount(
  sessionId: number,
  itemId: number,
  payload: RecordOpnameCountRequest,
): Promise<RecordOpnameCountResponse> {
  const response = await apiRequest<RecordOpnameCountResponse>(
    `/api/v1/opname/sessions/${sessionId}/counts/${itemId}`,
    {
      method: 'PUT',
      body: payload,
    },
  );
  return response.data;
}

export async function previewOpnameSession(sessionId: number): Promise<OpnamePreviewResponse> {
  const response = await apiRequest<OpnamePreviewResponse>(
    `/api/v1/opname/sessions/${sessionId}/preview`,
    {
      method: 'GET',
    },
  );
  return response.data;
}

export async function completeOpnameSession(sessionId: number): Promise<OpnameCompleteResponse> {
  const response = await apiRequest<OpnameCompleteResponse>(
    `/api/v1/opname/sessions/${sessionId}/complete`,
    {
      method: 'POST',
    },
  );
  return response.data;
}

export async function cancelOpnameSession(sessionId: number): Promise<OpnameSessionResponse> {
  const response = await apiRequest<OpnameSessionResponse>(
    `/api/v1/opname/sessions/${sessionId}/cancel`,
    {
      method: 'POST',
    },
  );
  return response.data;
}
