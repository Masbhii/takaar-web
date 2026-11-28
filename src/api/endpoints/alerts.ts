import { apiRequest } from '../client';
import type { AlertResponse, AlertStatusFilter, ItemResponse, PageResponse } from '../types';

export interface CursorParams {
  cursor?: string;
  limit?: number;
}

export async function listLowStockItems(
  params: CursorParams = {},
): Promise<PageResponse<ItemResponse>> {
  const response = await apiRequest<PageResponse<ItemResponse>>('/api/v1/alerts/low-stock', {
    method: 'GET',
    query: {
      cursor: params.cursor,
      limit: params.limit,
    },
  });
  return response.data;
}

export interface ListAlertsParams extends CursorParams {
  status?: AlertStatusFilter;
}

export async function listAlerts(
  params: ListAlertsParams = {},
): Promise<PageResponse<AlertResponse>> {
  const response = await apiRequest<PageResponse<AlertResponse>>('/api/v1/alerts', {
    method: 'GET',
    query: {
      status: params.status,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
  return response.data;
}

export async function acknowledgeAlert(alertId: number): Promise<AlertResponse> {
  const response = await apiRequest<AlertResponse>(`/api/v1/alerts/${alertId}/acknowledge`, {
    method: 'POST',
  });
  return response.data;
}
