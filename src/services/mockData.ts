import { ActivityLogRow, MondayBoard, MondayUser, MondayWorkspace } from "../types";

export const MOCK_WORKSPACES: MondayWorkspace[] = [
  { id: "ws-101", name: "Client Delivery", kind: "open" },
  { id: "ws-102", name: "Finance & Legal", kind: "closed" },
  { id: "ws-103", name: "Product Engineering", kind: "open" }
];

export const MOCK_USERS: MondayUser[] = [
  { id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io", is_admin: true, is_guest: false, is_view_only: false, enabled: true },
  { id: "u-2", name: "Priya Nair", email: "priya@acme.io", is_admin: false, is_guest: false, is_view_only: false, enabled: true },
  { id: "u-3", name: "Liam Carter (Agency)", email: "liam@external-agency.com", is_admin: false, is_guest: true, is_view_only: false, enabled: true },
  { id: "u-4", name: "Sofia Alvarez (Contractor)", email: "sofia@freelance.co", is_admin: false, is_guest: true, is_view_only: false, enabled: true },
  { id: "u-5", name: "Devon Brooks (Former)", email: "devon@acme.io", is_admin: false, is_guest: false, is_view_only: false, enabled: false }
];

export const MOCK_BOARDS: MondayBoard[] = [
  {
    id: "b-201",
    name: "Q4 Client Onboarding Tracker",
    board_kind: "share",
    permissions: "everyone",
    workspace_id: "ws-101",
    workspace_name: "Client Delivery",
    owners: [{ id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io" }],
    subscribers: [
      { id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io", is_admin: true, is_guest: false },
      { id: "u-2", name: "Priya Nair", email: "priya@acme.io", is_admin: false, is_guest: false },
      { id: "u-3", name: "Liam Carter (Agency)", email: "liam@external-agency.com", is_admin: false, is_guest: true },
      { id: "u-5", name: "Devon Brooks (Former)", email: "devon@acme.io", is_admin: false, is_guest: false }
    ],
    columns: [
      { id: "status", title: "Status", type: "status" },
      { id: "owner", title: "Owner", type: "people" },
      { id: "budget", title: "Budget", type: "numbers" }
    ]
  },
  {
    id: "b-202",
    name: "Vendor Contracts & Renewal Approvals",
    board_kind: "private",
    permissions: "owners",
    workspace_id: "ws-102",
    workspace_name: "Finance & Legal",
    owners: [{ id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io" }],
    subscribers: [
      { id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io", is_admin: true, is_guest: false },
      { id: "u-4", name: "Sofia Alvarez (Contractor)", email: "sofia@freelance.co", is_admin: false, is_guest: true },
      { id: "u-5", name: "Devon Brooks (Former)", email: "devon@acme.io", is_admin: false, is_guest: false }
    ],
    columns: [
      { id: "status", title: "Approval Stage", type: "status" },
      { id: "renewal", title: "Renewal Date", type: "date" }
    ]
  },
  {
    id: "b-203",
    name: "Core Platform Sprint Backlog",
    board_kind: "public",
    permissions: "collaborators",
    workspace_id: "ws-103",
    workspace_name: "Product Engineering",
    owners: [{ id: "u-2", name: "Priya Nair", email: "priya@acme.io" }],
    subscribers: [
      { id: "u-1", name: "Aarav Mehta", email: "aarav@acme.io", is_admin: true, is_guest: false },
      { id: "u-2", name: "Priya Nair", email: "priya@acme.io", is_admin: false, is_guest: false },
      { id: "u-3", name: "Liam Carter (Agency)", email: "liam@external-agency.com", is_admin: false, is_guest: true }
    ],
    columns: [
      { id: "status", title: "Sprint Status", type: "status" },
      { id: "priority", title: "Priority", type: "status" }
    ]
  }
];

export const MOCK_ACTIVITY_LOGS: ActivityLogRow[] = [
  {
    id: "act-1",
    boardId: "b-201",
    boardName: "Q4 Client Onboarding Tracker",
    createdAtIso: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    event: "update_column_value",
    entity: "pulse",
    userId: "u-3",
    userName: "Liam Carter (Agency)",
    itemName: "Northstar Corp Rollout",
    columnTitle: "Status",
    previousValue: "Working on it",
    newValue: "Approved for Go-Live"
  },
  {
    id: "act-2",
    boardId: "b-202",
    boardName: "Vendor Contracts & Renewal Approvals",
    createdAtIso: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
    event: "update_column_value",
    entity: "pulse",
    userId: "u-2",
    userName: "Priya Nair",
    itemName: "AWS Enterprise Addendum",
    columnTitle: "Approval Stage",
    previousValue: "Legal Review",
    newValue: "Signed"
  },
  {
    id: "act-3",
    boardId: "b-201",
    boardName: "Q4 Client Onboarding Tracker",
    createdAtIso: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    event: "update_column_value",
    entity: "pulse",
    userId: "u-1",
    userName: "Aarav Mehta",
    itemName: "Northstar Corp Rollout",
    columnTitle: "Budget",
    previousValue: "$42,000",
    newValue: "$48,500"
  }
];
