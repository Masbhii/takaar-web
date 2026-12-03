import { apiRequest } from '../client';
import type {
  CreateSkuPrefixRequest,
  CreateUnitRequest,
  PageResponse,
  SkuPrefixResponse,
  UnitResponse,
  UpdateSkuPrefixRequest,
  UpdateUnitRequest,
} from '../types';

function unwrapList<T>(payload: T[] | PageResponse<T>): T[] {
  return Array.isArray(payload) ? payload : payload.items;
}

export interface MasterDataListParams {
  active?: boolean;
}

export async function listSkuPrefixes(
  params: MasterDataListParams = {},
): Promise<SkuPrefixResponse[]> {
  const response = await apiRequest<SkuPrefixResponse[] | PageResponse<SkuPrefixResponse>>(
    '/api/v1/sku-prefixes',
    {
      method: 'GET',
      query: { active: params.active },
    },
  );
  return unwrapList(response.data);
}

export async function createSkuPrefix(
  payload: CreateSkuPrefixRequest,
): Promise<SkuPrefixResponse> {
  const response = await apiRequest<SkuPrefixResponse>('/api/v1/sku-prefixes', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function updateSkuPrefix(
  id: number,
  payload: UpdateSkuPrefixRequest,
): Promise<SkuPrefixResponse> {
  const response = await apiRequest<SkuPrefixResponse>(`/api/v1/sku-prefixes/${id}`, {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}

export async function deactivateSkuPrefix(id: number): Promise<SkuPrefixResponse> {
  const response = await apiRequest<SkuPrefixResponse>(`/api/v1/sku-prefixes/${id}/deactivate`, {
    method: 'POST',
  });
  return response.data;
}

export async function reactivateSkuPrefix(id: number): Promise<SkuPrefixResponse> {
  const response = await apiRequest<SkuPrefixResponse>(`/api/v1/sku-prefixes/${id}/reactivate`, {
    method: 'POST',
  });
  return response.data;
}

export async function listUnits(params: MasterDataListParams = {}): Promise<UnitResponse[]> {
  const response = await apiRequest<UnitResponse[] | PageResponse<UnitResponse>>('/api/v1/units', {
    method: 'GET',
    query: { active: params.active },
  });
  return unwrapList(response.data);
}

export async function createUnit(payload: CreateUnitRequest): Promise<UnitResponse> {
  const response = await apiRequest<UnitResponse>('/api/v1/units', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function updateUnit(id: number, payload: UpdateUnitRequest): Promise<UnitResponse> {
  const response = await apiRequest<UnitResponse>(`/api/v1/units/${id}`, {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}

export async function deactivateUnit(id: number): Promise<UnitResponse> {
  const response = await apiRequest<UnitResponse>(`/api/v1/units/${id}/deactivate`, {
    method: 'POST',
  });
  return response.data;
}

export async function reactivateUnit(id: number): Promise<UnitResponse> {
  const response = await apiRequest<UnitResponse>(`/api/v1/units/${id}/reactivate`, {
    method: 'POST',
  });
  return response.data;
}
