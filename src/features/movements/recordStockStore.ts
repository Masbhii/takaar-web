import { createContext, useContext } from 'react';
import type { ItemResponse, MovementType } from '../../api/types';

export interface RecordStockRequest {
  item?: ItemResponse;
  itemId?: number;
  initialType?: MovementType;
  initialReason?: string;
  correctionOfId?: number;
}

export interface RecordStockContextValue {
  openRecordStock: (request?: RecordStockRequest) => void;
}

export const RecordStockContext = createContext<RecordStockContextValue | null>(null);

export function useRecordStock(): RecordStockContextValue {
  const context = useContext(RecordStockContext);
  if (!context) {
    throw new Error('useRecordStock must be used within RecordStockProvider');
  }
  return context;
}
