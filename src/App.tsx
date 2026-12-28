import { useEffect, useMemo, useState } from "react";
import {
  AttentionBox,
  Button,
  Heading,
  Icon,
  IconButton,
  Label,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  TabsContext,
  Text
} from "@vibe/core";
import { Activity, Delete, Moon, Retry, Security, Sun, Team, Wand } from "@vibe/icons";
import {
  AccessMatrixRow,
  ActivityLogRow,
  MondayBoard,
  MondayUser,
  MondayWorkspace,
  RevokeOutcome,
  UserRole
} from "./types";
import { fetchBoardActivityLogs, isInsideMondayIframe, loadAccessSnapshot, revokeBoardSubscriber } from "./services/mondayApi";
import { downloadCsv } from "./utils/csv";
import { useMondayTheme } from "./hooks/useMondayTheme";
import { useSubscription } from "./hooks/useSubscription";
import { SummaryStrip } from "./components/SummaryStrip";
import { AccessMatrixView } from "./components/AccessMatrixView";
import { BulkOffboardView } from "./components/BulkOffboardView";
import { ColumnAuditView } from "./components/ColumnAuditView";
import { AiAuditCopilotView } from "./components/AiAuditCopilotView";
import { ProGateCard, SubscriptionBanner } from "./components/SubscriptionBanner";

function resolveUserRole(user?: MondayUser, fallbackGuest?: boolean, fallbackAdmin?: boolean): UserRole {
  if (user?.is_admin || fallbackAdmin) return "admin";
  if (user?.is_guest || fallbackGuest) return "guest";
  if (user?.is_view_only) return "viewer";
  return "member";
}

export default function App() {
  const { theme, setTheme } = useMondayTheme();
  const { subscription, openPlanSelection } = useSubscription();
  const [activeTabIndex, setActiveTabIndex] = useState<number>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "revoke") return 1;
    if (t === "audit") return 2;
    if (t === "ai") return 3;
    return 0;
  });

  const [mode, setMode] = useState<"live" | "demo">(() => (isInsideMondayIframe() ? "live" : "demo"));
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [users, setUsers] = useState<MondayUser[]>([]);
  const [workspaces, setWorkspaces] = useState<MondayWorkspace[]>([]);
  const [boards, setBoards] = useState<MondayBoard[]>([]);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole | "disabled">("all");
  const [boardKindFilter, setBoardKindFilter] = useState<"all" | "public" | "private" | "share">("all");
  const [workspaceFilter, setWorkspaceFilter] = useState<string>("all");

  const [targetUserId, setTargetUserId] = useState<string>("");
  const [selectedBoardIds, setSelectedBoardIds] = useState<Set<string>>(new Set());
  const [confirmText, setConfirmText] = useState<string>("");
  const [revoking, setRevoking] = useState<boolean>(false);
  const [revokeOutcomes, setRevokeOutcomes] = useState<RevokeOutcome[]>([]);

  const [auditBoardId, setAuditBoardId] = useState<string>("");
  const [auditLogs, setAuditLogs] = useState<ActivityLogRow[]>([]);
  const [auditLoading, setAuditLoading] = useState<boolean>(false);
  const [auditColumnFilter, setAuditColumnFilter] = useState<string>("");

  const usersById = useMemo(() => {
    const map = new Map<string, MondayUser>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  async function refreshAll() {
    setLoading(true);
    setError(null);
    try {
      const snap = await loadAccessSnapshot();
      setMode(snap.mode);
      setUsers(snap.users);
      setWorkspaces(snap.workspaces);
      setBoards(snap.boards);
      if (!auditBoardId && snap.boards.length > 0) {
        setAuditBoardId(snap.boards[0].id);
      }
      if (!targetUserId && snap.mode === "demo") {
        const guestOrDisabled = snap.users.find((u) => !u.enabled || u.is_guest);
        if (guestOrDisabled) setTargetUserId(guestOrDisabled.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  const matrixRows = useMemo<AccessMatrixRow[]>(() => {
    const rows: AccessMatrixRow[] = [];
    for (const board of boards) {
      const ownerIds = new Set(board.owners.map((o) => o.id));
      const seenUserIds = new Set<string>();

      for (const owner of board.owners) {
        seenUserIds.add(owner.id);
        const full = usersById.get(owner.id);
        rows.push({
          key: `${board.id}:${owner.id}`,
          userId: owner.id,
          userName: full?.name ?? owner.name,
          userEmail: full?.email ?? owner.email,
          userRole: resolveUserRole(full),
          userEnabled: full ? full.enabled : true,
          boardId: board.id,
          boardName: board.name,
          boardKind: board.board_kind,
          workspaceId: board.workspace_id ?? "main",
          workspaceName: board.workspace_name,
          accessLevel: "Owner"
        });
      }

      for (const sub of board.subscribers) {
        if (seenUserIds.has(sub.id)) continue;
        const full = usersById.get(sub.id);
        rows.push({
          key: `${board.id}:${sub.id}`,
          userId: sub.id,
          userName: full?.name ?? sub.name,
          userEmail: full?.email ?? sub.email,
          userRole: resolveUserRole(full, sub.is_guest, sub.is_admin),
          userEnabled: full ? full.enabled : true,
          boardId: board.id,
          boardName: board.name,
          boardKind: board.board_kind,
          workspaceId: board.workspace_id ?? "main",
          workspaceName: board.workspace_name,
          accessLevel: ownerIds.has(sub.id) ? "Owner" : "Subscriber"
        });
      }
    }
    return rows;
  }, [boards, usersById]);

  const filteredMatrix = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matrixRows.filter((row) => {
      if (roleFilter === "disabled" && row.userEnabled) return false;
      if (roleFilter !== "all" && roleFilter !== "disabled" && row.userRole !== roleFilter) return false;
      if (boardKindFilter !== "all" && row.boardKind !== boardKindFilter) return false;
      if (workspaceFilter !== "all" && row.workspaceId !== workspaceFilter) return false;
      if (!q) return true;
      return (
        row.userName.toLowerCase().includes(q) ||
        row.userEmail.toLowerCase().includes(q) ||
        row.boardName.toLowerCase().includes(q) ||
        row.workspaceName.toLowerCase().includes(q)
      );
    });
  }, [matrixRows, search, roleFilter, boardKindFilter, workspaceFilter]);

  const metrics = useMemo(() => {
    const guests = users.filter((u) => u.is_guest).length;
    const disabledWithAccess = new Set(matrixRows.filter((r) => !r.userEnabled).map((r) => r.userId)).size;
    const restrictedBoards = boards.filter((b) => b.board_kind === "private" || b.board_kind === "share").length;
    return {
      totalBoards: boards.length,
      totalUsers: users.length,
      guests,
      disabledWithAccess,
      restrictedBoards
    };
  }, [boards, users, matrixRows]);

  const targetUser = targetUserId ? usersById.get(targetUserId) : undefined;
  const targetUserBoards = useMemo(() => {
    if (!targetUserId) return [];
    return matrixRows.filter((r) => r.userId === targetUserId);
  }, [matrixRows, targetUserId]);

  function handleQuickFilter(filter: "all" | "guest" | "disabled" | "private") {
    setActiveTabIndex(0);
    if (filter === "all") {
      setRoleFilter("all");
      setBoardKindFilter("all");
      setWorkspaceFilter("all");
      setSearch("");
    } else if (filter === "guest") {
      setRoleFilter("guest");
      setBoardKindFilter("all");
    } else if (filter === "disabled") {
      setRoleFilter("disabled");
      setBoardKindFilter("all");
    } else if (filter === "private") {
      setRoleFilter("all");
      setBoardKindFilter("private");
    }
  }

  function resetMatrixFilters() {
    setSearch("");
    setRoleFilter("all");
    setBoardKindFilter("all");
    setWorkspaceFilter("all");
  }

  function toggleBoardSelection(boardId: string) {
    setSelectedBoardIds((prev) => {
      const next = new Set(prev);
      if (next.has(boardId)) next.delete(boardId);
      else next.add(boardId);
      return next;
    });
  }

  function selectAllRevocableBoards() {
    const revocable = targetUserBoards.filter((r) => r.accessLevel !== "Owner").map((r) => r.boardId);
    setSelectedBoardIds(new Set(revocable));
  }

  async function executeBulkRevoke() {
    if (!targetUser || confirmText !== "REVOKE" || selectedBoardIds.size === 0) return;
    setRevoking(true);
    const outcomes: RevokeOutcome[] = [];

    for (const row of targetUserBoards) {
      if (!selectedBoardIds.has(row.boardId)) continue;
      if (row.accessLevel === "Owner") {
        outcomes.push({
          boardId: row.boardId,
          boardName: row.boardName,
          userId: row.userId,
          userName: row.userName,
          status: "skipped_owner",
          detail: "Protected: Board Owners cannot be auto-revoked without transferring ownership.",
          timestampIso: new Date().toISOString()
        });
        continue;
      }

      try {
        await revokeBoardSubscriber(row.boardId, row.userId);
        outcomes.push({
          boardId: row.boardId,
          boardName: row.boardName,
          userId: row.userId,
          userName: row.userName,
          status: "revoked",
          detail: mode === "demo" ? "Simulated revoke (demo mode)" : "Subscriber removed from board",
          timestampIso: new Date().toISOString()
        });
      } catch (err) {
        outcomes.push({
          boardId: row.boardId,
          boardName: row.boardName,
          userId: row.userId,
          userName: row.userName,
          status: "error",
          detail: err instanceof Error ? err.message : String(err),
          timestampIso: new Date().toISOString()
        });
      }
    }

    setRevokeOutcomes(outcomes);
    setConfirmText("");
    setSelectedBoardIds(new Set());
    setRevoking(false);

    const revokedBoardIds = new Set(outcomes.filter((o) => o.status === "revoked").map((o) => o.boardId));
    if (revokedBoardIds.size > 0) {
      setBoards((prev) =>
        prev.map((b) =>
          revokedBoardIds.has(b.id)
            ? { ...b, subscribers: b.subscribers.filter((s) => s.id !== targetUser.id) }
            : b
        )
      );
    }
  }

  async function loadAuditForBoard(boardId: string) {
    const board = boards.find((b) => b.id === boardId);
    if (!board) return;
    setAuditLoading(true);
    try {
      const logs = await fetchBoardActivityLogs(board, usersById, 100);
      setAuditLogs(logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAuditLoading(false);
    }
  }

  useEffect(() => {
    if (activeTabIndex === 2 && auditBoardId && boards.length > 0) {
      void loadAuditForBoard(auditBoardId);
    }
  }, [activeTabIndex, auditBoardId, boards.length]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditColumnFilter.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.columnTitle.toLowerCase().includes(q) ||
        l.userName.toLowerCase().includes(q) ||
        l.itemName.toLowerCase().includes(q) ||
        l.event.toLowerCase().includes(q)
    );
  }, [auditLogs, auditColumnFilter]);

  function exportAccessCsv() {
    if (!subscription.canUseProFeatures) {
      void openPlanSelection();
      return;
    }
    downloadCsv(
      `accessops-matrix-${new Date().toISOString().slice(0, 10)}.csv`,
      ["User Name", "Email", "Role", "Account Enabled", "Workspace", "Board", "Board Kind", "Access Level"],
      filteredMatrix.map((r) => [
        r.userName,
        r.userEmail,
        r.userRole,
        r.userEnabled ? "Yes" : "Disabled",
        r.workspaceName,
        r.boardName,
        r.boardKind,
        r.accessLevel
      ])
    );
  }

  function exportAuditCsv() {
    downloadCsv(
      `accessops-changelog-${auditBoardId}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp (UTC)", "Board", "Actor", "Event", "Item", "Column", "Previous Value", "New Value"],
      filteredAuditLogs.map((l) => [
        l.createdAtIso,
        l.boardName,
        l.userName,
        l.event,
        l.itemName,
        l.columnTitle,
        l.previousValue,
        l.newValue
      ])
    );
  }

  function exportRevokeCsv() {
    downloadCsv(
      `accessops-revocation-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp (UTC)", "User", "Board", "Status", "Detail"],
      revokeOutcomes.map((o) => [o.timestampIso, o.userName, o.boardName, o.status, o.detail])
    );
  }

  const activeQuickFilter =
    roleFilter === "guest"
      ? "guest"
      : roleFilter === "disabled"
        ? "disabled"
        : boardKindFilter === "private"
          ? "private"
          : null;

  return (
    <div className="ao-shell">
      <header className="ao-header">
        <div className="ao-brand">
          <div className="ao-brand-mark" aria-hidden="true">
            <Icon icon={Security} size={18} />
          </div>
          <div>
            <div className="ao-brand-row">
              <Heading type="h3" weight="bold" className="ao-title">
                AccessOps
              </Heading>
              <Label
                text={mode === "live" ? "Live workspace" : "Demo mode"}
                color={mode === "live" ? "positive" : "primary"}
                kind="line"
                size="small"
              />
              {subscription.status === "trial" && (
                <Label
                  text={subscription.daysLeft !== null ? `Trial · ${subscription.daysLeft}d left` : "14-day trial"}
                  color="primary"
                  kind="line"
                  size="small"
                />
              )}
              {subscription.status === "active" && (
                <Label text="Pro plan" color="positive" kind="line" size="small" />
              )}
              {subscription.status === "expired" && (
                <Label text="Trial ended" color="negative" kind="line" size="small" />
              )}
            </div>
            <Text type="text3" color="secondary">
              Board permissions, external guest auditing, and column change logs
            </Text>
          </div>
        </div>

        <div className="ao-header-actions">
          {mode === "demo" && (
            <IconButton
              icon={theme === "light" ? Moon : Sun}
              kind="tertiary"
              size="small"
              aria-label="Toggle light or dark theme preview"
              tooltipContent={`Switch to ${theme === "light" ? "Dark" : "Light"} theme`}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            />
          )}
          <Button kind="secondary" size="small" leftIcon={Retry} loading={loading} onClick={() => void refreshAll()}>
            Rescan
          </Button>
        </div>
      </header>

      <SubscriptionBanner subscription={subscription} onUpgrade={() => void openPlanSelection()} />

      {error && (
        <div className="ao-alert-spacer">
          <AttentionBox type="negative" compact text={error} onClose={() => setError(null)} />
        </div>
      )}

      <SummaryStrip metrics={metrics} activeQuickFilter={activeQuickFilter} onQuickFilter={handleQuickFilter} />

      <div className="ao-workspace">
        <TabsContext activeTabId={activeTabIndex}>
          <div className="ao-tabs-bar">
            <TabList size="sm" onTabChange={(idx) => setActiveTabIndex(idx)}>
              <Tab icon={Team}>{`Access Matrix (${filteredMatrix.length})`}</Tab>
              <Tab icon={Delete}>Safe Bulk Offboard</Tab>
              <Tab icon={Activity}>Column Change Audit</Tab>
              <Tab icon={Wand}>AI Security Brief</Tab>
            </TabList>
          </div>

          <TabPanels>
            <TabPanel>
              <AccessMatrixView
                loading={loading}
                rows={filteredMatrix}
                totalCount={matrixRows.length}
                workspaces={workspaces}
                search={search}
                onSearchChange={setSearch}
                roleFilter={roleFilter}
                onRoleFilterChange={setRoleFilter}
                boardKindFilter={boardKindFilter}
                onBoardKindFilterChange={setBoardKindFilter}
                workspaceFilter={workspaceFilter}
                onWorkspaceFilterChange={setWorkspaceFilter}
                onResetFilters={resetMatrixFilters}
                onExportCsv={exportAccessCsv}
              />
            </TabPanel>

            <TabPanel>
              {subscription.canUseProFeatures ? (
                <BulkOffboardView
                  users={users}
                  targetUser={targetUser}
                  targetUserId={targetUserId}
                  onSelectUser={(id) => {
                    setTargetUserId(id);
                    setSelectedBoardIds(new Set());
                    setConfirmText("");
                    setRevokeOutcomes([]);
                  }}
                  targetBoards={targetUserBoards}
                  selectedBoardIds={selectedBoardIds}
                  onToggleBoard={toggleBoardSelection}
                  onSelectAllRevocable={selectAllRevocableBoards}
                  confirmText={confirmText}
                  onConfirmTextChange={setConfirmText}
                  revoking={revoking}
                  onExecuteRevoke={() => void executeBulkRevoke()}
                  outcomes={revokeOutcomes}
                  onExportOutcomes={exportRevokeCsv}
                />
              ) : (
                <ProGateCard
                  featureName="Safe Bulk Offboard"
                  description="Revoke departed members or external guests across multiple boards in one audited pass with Board Owner protection and a downloadable revocation log."
                  onUpgrade={() => void openPlanSelection()}
                />
              )}
            </TabPanel>

            <TabPanel>
              {subscription.canUseProFeatures ? (
                <ColumnAuditView
                  boards={boards}
                  selectedBoardId={auditBoardId}
                  onSelectBoard={setAuditBoardId}
                  filterText={auditColumnFilter}
                  onFilterTextChange={setAuditColumnFilter}
                  loading={auditLoading}
                  logs={filteredAuditLogs}
                  onExportCsv={exportAuditCsv}
                />
              ) : (
                <ProGateCard
                  featureName="Column Change Audit"
                  description="Inspect structured Previous → New column diffs from board activity logs and export audit-ready CSVs for compliance reviews."
                  onUpgrade={() => void openPlanSelection()}
                />
              )}
            </TabPanel>

            <TabPanel>
              {subscription.canUseProFeatures ? (
                <AiAuditCopilotView rows={matrixRows} boards={boards} users={users} logs={auditLogs} />
              ) : (
                <ProGateCard
                  featureName="AI Security Brief & Audit Copilot"
                  description="Generate automated workspace exposure scores, prioritized security findings, and natural-language governance answers with optional BYOK Gemini or OpenAI models."
                  onUpgrade={() => void openPlanSelection()}
                />
              )}
            </TabPanel>
          </TabPanels>
        </TabsContext>
      </div>
    </div>
  );
}
