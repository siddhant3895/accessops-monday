export type UserRole = "admin" | "member" | "guest" | "viewer";

export interface MondaySubscription {
  plan_id?: string | null;
  renewal_date?: string | null;
  is_trial?: boolean;
  billing_period?: "monthly" | "yearly" | string | null;
  days_left?: number | null;
  pricing_version?: number | null;
  max_units?: number | null;
}

export type SubscriptionStatus = "active" | "trial" | "expired" | "dev_bypass";

export interface SubscriptionState {
  status: SubscriptionStatus;
  planId: string | null;
  isTrial: boolean;
  daysLeft: number | null;
  renewalDate: string | null;
  billingPeriod: string | null;
  canUseProFeatures: boolean;
}

export interface MondayUser {
  id: string;
  name: string;
  email: string;
  is_admin: boolean;
  is_guest: boolean;
  is_view_only: boolean;
  enabled: boolean;
}

export interface MondayWorkspace {
  id: string;
  name: string;
  kind: string;
}

export interface MondayColumn {
  id: string;
  title: string;
  type: string;
}

export interface MondayBoard {
  id: string;
  name: string;
  board_kind: "public" | "private" | "share" | string;
  permissions: string;
  workspace_id: string | null;
  workspace_name: string;
  owners: Array<{ id: string; name: string; email: string }>;
  subscribers: Array<{ id: string; name: string; email: string; is_guest?: boolean; is_admin?: boolean }>;
  columns: MondayColumn[];
}

export interface AccessMatrixRow {
  key: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  userEnabled: boolean;
  boardId: string;
  boardName: string;
  boardKind: string;
  workspaceId: string;
  workspaceName: string;
  accessLevel: "Owner" | "Subscriber";
}

export interface ActivityLogRow {
  id: string;
  boardId: string;
  boardName: string;
  createdAtIso: string;
  event: string;
  entity: string;
  userId: string;
  userName: string;
  itemName: string;
  columnTitle: string;
  previousValue: string;
  newValue: string;
}

export interface RevokeOutcome {
  boardId: string;
  boardName: string;
  userId: string;
  userName: string;
  status: "revoked" | "skipped_owner" | "error";
  detail: string;
  timestampIso: string;
}
