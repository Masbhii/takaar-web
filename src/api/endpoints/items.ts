import { apiRequest, apiRequestBlob, type ApiResponse } from '../client';
import type {
  CreateItemRequest,
  ItemAuditResponse,
  ItemResponse,
  MovementLedgerResponse,
  MovementType,
  PageResponse,
  UpdateItemRequest,
} from '../types';

export interface ListItemsParams {
  q?: string;
  lowStock?: boolean;
  active?: boolean;
  cursor?: string;
  limit?: number;
}

export async function listItems(params: ListItemsParams = {}): Promise<PageResponse<ItemResponse>> {
  const response = await apiRequest<PageResponse<ItemResponse>>('/api/v1/items', {
    method: 'GET',
    query: {
      q: params.q,
      lowStock: params.lowStock,
      active: params.active,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
  return response.data;
}

export interface ExportItemsCsvParams {
  q?: string;
  lowStock?: boolean;
  active?: boolean;
}

export async function exportItemsCsv(
  params: ExportItemsCsvParams = {},
): Promise<ApiResponse<Blob>> {
  return apiRequestBlob(
    '/api/v1/items/export.csv',
    {
      method: 'GET',
      query: {
        q: params.q,
        lowStock: params.lowStock,
        active: params.active,
      },
    },
    'text/csv, application/problem+json',
  );
}

export async function getItem(id: number): Promise<ItemResponse> {
  const response = await apiRequest<ItemResponse>(`/api/v1/items/${id}`, {
    method: 'GET',
  });
  return response.data;
}

export async function createItem(payload: CreateItemRequest): Promise<ItemResponse> {
  const response = await apiRequest<ItemResponse>('/api/v1/items', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function updateItem(id: number, payload: UpdateItemRequest): Promise<ItemResponse> {
  const response = await apiRequest<ItemResponse>(`/api/v1/items/${id}`, {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}

export async function deactivateItem(id: number): Promise<ItemResponse> {
  const response = await apiRequest<ItemResponse>(`/api/v1/items/${id}/deactivate`, {
    method: 'POST',
  });
  return response.data;
}

export async function reactivateItem(id: number): Promise<ItemResponse> {
  const response = await apiRequest<ItemResponse>(`/api/v1/items/${id}/reactivate`, {
    method: 'POST',
  });
  return response.data;
}

export interface ListItemAuditParams {
  cursor?: string;
  limit?: number;
}

export async function listItemAudit(
  id: number,
  params: ListItemAuditParams = {},
): Promise<PageResponse<ItemAuditResponse>> {
  const response = await apiRequest<PageResponse<ItemAuditResponse>>(`/api/v1/items/${id}/audit`, {
    method: 'GET',
    query: {
      cursor: params.cursor,
      limit: params.limit,
    },
  });
  return response.data;
}

export interface ListItemMovementsParams {
  type?: MovementType;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export async function listItemMovements(
  id: number,
  params: ListItemMovementsParams = {},
): Promise<PageResponse<MovementLedgerResponse>> {
  const response = await apiRequest<PageResponse<MovementLedgerResponse>>(
    `/api/v1/items/${id}/movements`,
    {
      method: 'GET',
      query: {
        type: params.type,
        from: params.from,
        to: params.to,
        cursor: params.cursor,
        limit: params.limit,
      },
    },
  );
  return response.data;
}
