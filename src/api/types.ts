export type UserRole = 'ADMIN' | 'STAFF' | 'VIEWER';

export interface AuthUser {
  username: string;
  role: UserRole;
  exp: number;
}

export interface HealthResponse {
  status: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
}

export interface PageResponse<T> {
  items: T[];
  nextCursor: string | null;
}

export type CreateItemRequest =
  | {
      sku: string;
      name: string;
      unit?: string;
      reorderLevel?: number;
    }
  | {
      prefixId: number;
      name: string;
      unit?: string;
      reorderLevel?: number;
    };

export interface SkuPrefixResponse {
  id: number;
  code: string;
  name: string;
  nextNumber: number;
  nextPreview: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSkuPrefixRequest {
  code: string;
  name: string;
}

export interface UpdateSkuPrefixRequest {
  name: string;
}

export interface UnitResponse {
  id: number;
  code: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUnitRequest {
  code: string;
  name: string;
}

export interface UpdateUnitRequest {
  name: string;
}

export interface UpdateItemRequest {
  name?: string;
  unit?: string;
  reorderLevel?: number;
}

export interface ItemResponse {
  id: number;
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  lowStock: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ItemAuditAction = 'CREATE' | 'UPDATE' | 'DEACTIVATE' | 'REACTIVATE';

export interface ItemAuditResponse {
  id: number;
  itemId: number;
  action: ItemAuditAction;
  actor: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export type MovementType = 'IN' | 'OUT' | 'ADJUSTMENT';

export interface CreateMovementRequest {
  type: MovementType;
  quantity: number;
  reason?: string;
  reference?: string;
}

export interface MovementResponse {
  movementId: number;
  itemId: number;
  type: MovementType;
  delta: number;
  balanceAfter: number;
  createdAt: string;
}

export interface MovementLedgerResponse {
  id: number;
  itemId: number;
  sku: string;
  type: MovementType;
  delta: number;
  balanceAfter: number;
  reason: string;
  reference: string;
  actor: string;
  createdAt: string;
}

export type AlertStatusFilter = 'open' | 'acknowledged' | 'all';

export interface AlertResponse {
  id: number;
  itemId: number;
  sku: string;
  itemName: string;
  movementId: number;
  quantity: number;
  reorderLevel: number;
  createdAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
}

export type OpnameSessionStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';

export interface CreateOpnameSessionRequest {
  name: string;
}

export interface OpnameSessionResponse {
  id: number;
  name: string;
  status: OpnameSessionStatus;
  createdBy: string;
  createdAt: string;
  completedBy: string | null;
  completedAt: string | null;
}

export interface OpnameCountLine {
  itemId: number;
  sku: string;
  itemName: string;
  systemQty: number;
  countedQty: number;
  variance: number;
  countedBy: string;
  countedAt: string;
}

export interface OpnameSessionDetailResponse extends OpnameSessionResponse {
  lines: OpnameCountLine[];
}

export interface RecordOpnameCountRequest {
  countedQty: number;
}

export interface RecordOpnameCountResponse {
  itemId: number;
  systemQty: number;
  countedQty: number;
  variance: number;
}

export interface OpnameAdjustmentPreview {
  itemId: number;
  delta: number;
}

export interface OpnameConflict {
  itemId: number;
  variance: number;
  available: number;
}

export interface OpnamePreviewResponse {
  sessionId: number;
  canComplete: boolean;
  adjustments: OpnameAdjustmentPreview[];
  conflicts: OpnameConflict[];
}

export interface OpnameCompleteResponse {
  session: OpnameSessionResponse;
  adjustments: MovementResponse[];
}

export type LabelType = 'CODE128' | 'QR';

export interface ProblemFieldError {
  field: string;
  message: string;
}

export type ProblemCode =
  | 'VALIDATION_FAILED'
  | 'INVALID_CURSOR'
  | 'LABEL_LIMIT_EXCEEDED'
  | 'IDEMPOTENCY_KEY_REQUIRED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'ITEM_NOT_FOUND'
  | 'ALERT_NOT_FOUND'
  | 'OPNAME_NOT_FOUND'
  | 'SKU_ALREADY_EXISTS'
  | 'ITEM_INACTIVE'
  | 'INSUFFICIENT_STOCK'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'OPNAME_ALREADY_OPEN'
  | 'OPNAME_NOT_OPEN'
  | 'OPNAME_CONFLICT'
  | 'INTERNAL_ERROR';

export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  errors?: ProblemFieldError[];
  available?: number;
  requested?: number;
  maxAllowed?: number;
  conflicts?: OpnameConflict[];
}
