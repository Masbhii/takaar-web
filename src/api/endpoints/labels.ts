import { apiRequestBlob } from '../client';
import type { LabelType } from '../types';

export interface FetchLabelsPdfParams {
  itemIds: number[];
  copies: number;
  type: LabelType;
  startPosition: number;
}

export async function fetchLabelsPdf(params: FetchLabelsPdfParams): Promise<Blob> {
  const response = await apiRequestBlob('/api/v1/labels/pdf', {
    method: 'GET',
    query: {
      itemIds: params.itemIds.join(','),
      copies: params.copies,
      type: params.type,
      startPosition: params.startPosition,
    },
  });
  return response.data;
}
