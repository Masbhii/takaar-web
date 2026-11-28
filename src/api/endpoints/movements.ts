import { apiRequest, type ApiResponse } from '../client';
import type {
  CreateMovementRequest,
  MovementLedgerResponse,
  MovementResponse,
  MovementType,
  PageResponse,
} from '../types';

export interface ListMovementsParams {
  type?: MovementType;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export async function listMovements(
  params: ListMovementsParams = {},
): Promise<PageResponse<MovementLedgerResponse>> {
  const response = await apiRequest<PageResponse<MovementLedgerResponse>>('/api/v1/movements', {
    method: 'GET',
    query: {
      type: params.type,
      from: params.from,
      to: params.to,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
  return response.data;
}

export async function createItemMovement(
  itemId: number,
  payload: CreateMovementRequest,
  idempotencyKey: string,
): Promise<ApiResponse<MovementResponse>> {
  return apiRequest<MovementResponse>(`/api/v1/items/${itemId}/movements`, {
    method: 'POST',
    body: payload,
    idempotencyKey,
  });
}
