import mondaySdk from "monday-sdk-js";
import { ActivityLogRow, MondayBoard, MondayUser, MondayWorkspace } from "../types";
import { MOCK_ACTIVITY_LOGS, MOCK_BOARDS, MOCK_USERS, MOCK_WORKSPACES } from "./mockData";

const MONDAY_API_VERSION = "2026-10";
const monday = mondaySdk({ apiVersion: MONDAY_API_VERSION });

export function isInsideMondayIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executeGraphQL<T>(query: string, variables?: Record<string, unknown>, retries = 3): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      const options: Record<string, unknown> = { apiVersion: MONDAY_API_VERSION };
      if (variables) options.variables = variables;
      const response = (await monday.api(query, options)) as {
        data?: T;
        errors?: Array<{ message?: string; extensions?: { code?: string; retry_in_seconds?: number } }>;
      };

      if (response.errors && response.errors.length > 0) {
        const first = response.errors[0];
        const code = first.extensions?.code ?? "";
        const isRateLimited =
          code === "COMPLEXITY_BUDGET_EXHAUSTED" ||
          code === "RATE_LIMIT_EXCEEDED" ||
          (first.message ?? "").toLowerCase().includes("complexity");

        if (isRateLimited && attempt <= retries) {
          const waitSec = first.extensions?.retry_in_seconds ?? attempt * 2;
          await sleep(waitSec * 1000);
          continue;
        }
        const detail = response.errors
          .map((e) => e.message)
          .filter(Boolean)
          .join(" | ");
        throw new Error(detail || "monday.com GraphQL error");
      }

      if (!response.data) {
        throw new Error("Empty GraphQL response from monday.com");
      }
      return response.data;
    } catch (err) {
      if (attempt <= retries && String(err).toLowerCase().includes("429")) {
        await sleep(attempt * 2000);
        continue;
      }
      throw err;
    }
  }
}

interface RawMondayUser {
  id: string;
  name: string;
  email: string;
  kind?: string | null;
  status?: string | null;
}

interface RawBoardSubscriber {
  id: string;
  name: string;
  email: string;
  kind?: string | null;
}

interface RawMondayBoard {
  id: string;
  name: string;
  board_kind: string;
  permissions: string;
  workspace_id: string | null;
  owners: Array<{ id: string; name: string; email: string }>;
  subscribers: RawBoardSubscriber[];
  columns: Array<{ id: string; title: string; type: string }>;
}

export async function loadAccessSnapshot(): Promise<{
  mode: "live" | "demo";
  users: MondayUser[];
  workspaces: MondayWorkspace[];
  boards: MondayBoard[];
}> {
  if (!isInsideMondayIframe()) {
    return {
      mode: "demo",
      users: MOCK_USERS,
      workspaces: MOCK_WORKSPACES,
      boards: MOCK_BOARDS
    };
  }

  const metaQuery = `
    query AccessOpsMeta {
      users(limit: 500) {
        id
        name
        email
        kind
        status
      }
      workspaces(limit: 100) {
        id
        name
        kind
      }
    }
  `;

  const meta = await executeGraphQL<{
    users: RawMondayUser[];
    workspaces: MondayWorkspace[];
  }>(metaQuery);

  const wsMap = new Map<string, string>();
  for (const ws of meta.workspaces ?? []) {
    wsMap.set(String(ws.id), ws.name);
  }

  const allBoards: MondayBoard[] = [];
  let page = 1;
  const pageSize = 50;

  while (page <= 20) {
    const boardsQuery = `
      query AccessOpsBoards($page: Int!, $limit: Int!) {
        boards(page: $page, limit: $limit, state: active) {
          id
          name
          board_kind
          permissions
          workspace_id
          owners {
            id
            name
            email
          }
          subscribers {
            id
            name
            email
            kind
          }
          columns {
            id
            title
            type
          }
        }
      }
    `;

    const res = await executeGraphQL<{
      boards: RawMondayBoard[];
    }>(boardsQuery, { page, limit: pageSize });

    const batch = res.boards ?? [];
    for (const b of batch) {
      const wsId = b.workspace_id ? String(b.workspace_id) : null;
      allBoards.push({
        id: String(b.id),
        name: b.name,
        board_kind: b.board_kind,
        permissions: b.permissions,
        workspace_id: wsId,
        workspace_name: wsId ? wsMap.get(wsId) ?? `Workspace ${wsId}` : "Main Workspace",
        owners: (b.owners ?? []).map((o) => ({ ...o, id: String(o.id) })),
        subscribers: (b.subscribers ?? []).map((s) => {
          const kind = String(s.kind ?? "").toLowerCase();
          return {
            id: String(s.id),
            name: s.name,
            email: s.email,
            is_guest: kind === "guest",
            is_admin: kind === "admin"
          };
        }),
        columns: b.columns ?? []
      });
    }

    if (batch.length < pageSize) break;
    page += 1;
  }

  const normalizedUsers: MondayUser[] = (meta.users ?? []).map((u) => {
    const kind = String(u.kind ?? "").toLowerCase();
    const status = String(u.status ?? "ACTIVE").toUpperCase();
    return {
      id: String(u.id),
      name: u.name,
      email: u.email,
      is_admin: kind === "admin",
      is_guest: kind === "guest",
      is_view_only: kind === "view_only",
      enabled: status === "ACTIVE"
    };
  });

  return {
    mode: "live",
    users: normalizedUsers,
    workspaces: (meta.workspaces ?? []).map((w) => ({ ...w, id: String(w.id) })),
    boards: allBoards
  };
}

function formatEventLabel(event: string): string {
  const known: Record<string, string> = {
    update_column_value: "Column updated",
    create_column: "Column created",
    delete_column: "Column deleted",
    change_column_title: "Column renamed",
    create_pulse: "Item created",
    create_item: "Item created",
    delete_pulse: "Item deleted",
    archive_pulse: "Item archived",
    update_name: "Renamed",
    create_board: "Board created",
    create_board_view: "View added",
    delete_board_view: "View removed",
    move_board_to_workspace: "Moved workspace",
    subscribe: "Subscriber added",
    unsubscribe: "Subscriber removed"
  };
  if (known[event]) return known[event];
  return event
    ? event
        .replace(/_/g, " ")
        .replace(/^\w/, (c) => c.toUpperCase())
    : "Activity";
}

function extractReadableValue(raw: unknown): string {
  if (raw == null) return "—";
  if (typeof raw === "string") return raw.trim() || "—";
  if (typeof raw === "number" || typeof raw === "boolean") {
    return String(raw);
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (obj.label && typeof obj.label === "object" && "text" in (obj.label as Record<string, unknown>)) {
      const txt = (obj.label as Record<string, unknown>).text;
      return txt != null && String(txt).trim() !== "" ? String(txt) : "—";
    }
    if ("checked" in obj && typeof obj.checked === "boolean") {
      return obj.checked ? "Checked" : "Unchecked";
    }
    if ("from" in obj && "to" in obj && (obj.from || obj.to)) {
      return `${obj.from ?? "—"} to ${obj.to ?? "—"}`;
    }
    if ("personsAndTeams" in obj && Array.isArray(obj.personsAndTeams)) {
      const count = obj.personsAndTeams.length;
      return count === 0 ? "Unassigned" : `${count} assignee${count === 1 ? "" : "s"}`;
    }
    if ("view_type" in obj && typeof obj.name === "string" && obj.name.trim()) {
      return `View: ${obj.name.trim()}`;
    }
    if ("name" in obj) {
      return obj.name != null && String(obj.name).trim() !== "" ? String(obj.name) : "—";
    }
    if ("workspace_id" in obj) {
      return obj.workspace_id != null ? `Workspace ${obj.workspace_id}` : "—";
    }
    if ("value" in obj && obj.value != null && String(obj.value).trim() !== "") return String(obj.value);
    if ("text" in obj && obj.text != null && String(obj.text).trim() !== "") return String(obj.text);
    if ("date" in obj && obj.date != null && String(obj.date).trim() !== "") return String(obj.date);

    const nonNullEntries = Object.entries(obj).filter(([, v]) => v != null && String(v).trim() !== "");
    if (nonNullEntries.length === 0) return "—";
    return nonNullEntries
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
      .join(", ");
  }
  return String(raw);
}

export async function fetchBoardActivityLogs(
  board: MondayBoard,
  usersById: Map<string, MondayUser>,
  limit = 100
): Promise<ActivityLogRow[]> {
  if (!isInsideMondayIframe()) {
    return MOCK_ACTIVITY_LOGS.filter((row) => row.boardId === board.id);
  }

  const query = `
    query BoardActivityLogs($boardId: [ID!], $limit: Int!) {
      boards(ids: $boardId) {
        activity_logs(limit: $limit) {
          id
          event
          entity
          user_id
          created_at
          data
        }
      }
    }
  `;

  const res = await executeGraphQL<{
    boards: Array<{
      activity_logs: Array<{
        id: string;
        event: string;
        entity: string;
        user_id: string;
        created_at: string;
        data: string;
      }>;
    }>;
  }>(query, { boardId: [board.id], limit });

  const logs = res.boards?.[0]?.activity_logs ?? [];
  return logs.map((entry) => {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = entry.data ? (JSON.parse(entry.data) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    let createdAtIso = "";
    const num = Number(entry.created_at);
    if (!Number.isNaN(num) && num > 0) {
      const ms = num > 1e15 ? Math.floor(num / 10000) : num > 1e12 ? num : num * 1000;
      createdAtIso = new Date(ms).toISOString();
    } else {
      createdAtIso = String(entry.created_at ?? "");
    }

    const userId = String(entry.user_id ?? "");
    const user = usersById.get(userId);
    const columnTitle = parsed.column_title ?? parsed.column_id;
    const eventLabel = formatEventLabel(entry.event ?? "");

    return {
      id: String(entry.id),
      boardId: board.id,
      boardName: board.name,
      createdAtIso,
      event: eventLabel,
      entity: entry.entity ?? "",
      userId,
      userName: user ? user.name : userId ? `User ${userId}` : "System / Automation",
      itemName: String(parsed.pulse_name ?? parsed.item_name ?? "—"),
      columnTitle: columnTitle ? String(columnTitle) : eventLabel,
      previousValue: extractReadableValue(parsed.previous_value),
      newValue: extractReadableValue(parsed.value)
    };
  });
}

export async function revokeBoardSubscriber(boardId: string, userId: string): Promise<void> {
  if (!isInsideMondayIframe()) {
    await sleep(250);
    return;
  }

  const mutation = `
    mutation RevokeSubscriber($boardId: ID!, $userIds: [ID!]!) {
      delete_subscribers_from_board(board_id: $boardId, user_ids: $userIds) {
        id
      }
    }
  `;

  await executeGraphQL<{ delete_subscribers_from_board: Array<{ id: string }> }>(mutation, {
    boardId,
    userIds: [userId]
  });
}
