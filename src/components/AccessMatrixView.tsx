import { Avatar, Button, Dropdown, Icon, Label, Search, Skeleton, Text } from "@vibe/core";
import { Board, BoardPrivate, BoardShareable, Download, Info } from "@vibe/icons";
import { AccessMatrixRow, MondayWorkspace, UserRole } from "../types";

type Option = { value: string; label: string; [key: string]: unknown };

interface AccessMatrixViewProps {
  loading: boolean;
  rows: AccessMatrixRow[];
  totalCount: number;
  workspaces: MondayWorkspace[];
  search: string;
  onSearchChange: (val: string) => void;
  roleFilter: "all" | UserRole | "disabled";
  onRoleFilterChange: (val: "all" | UserRole | "disabled") => void;
  boardKindFilter: "all" | "public" | "private" | "share";
  onBoardKindFilterChange: (val: "all" | "public" | "private" | "share") => void;
  workspaceFilter: string;
  onWorkspaceFilterChange: (val: string) => void;
  onResetFilters: () => void;
  onExportCsv: () => void;
}

const ROLE_OPTIONS: Option[] = [
  { value: "all", label: "All roles" },
  { value: "guest", label: "External guests" },
  { value: "disabled", label: "Disabled users" },
  { value: "admin", label: "Admins" },
  { value: "member", label: "Members" },
  { value: "viewer", label: "Viewers" }
];

const BOARD_KIND_OPTIONS: Option[] = [
  { value: "all", label: "All board kinds" },
  { value: "private", label: "Private" },
  { value: "share", label: "Shareable" },
  { value: "public", label: "Public" }
];

function getInitials(name: string): string {
  const parts = name.replace(/\(.*?\)/g, "").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function renderRoleLabel(role: UserRole) {
  switch (role) {
    case "guest":
      return <Label text="Guest" color="dark" kind="line" size="small" />;
    case "admin":
      return <Label text="Admin" color="primary" kind="line" size="small" />;
    case "viewer":
      return <Label text="Viewer" color="dark" kind="line" size="small" />;
    default:
      return <Label text="Member" color="positive" kind="line" size="small" />;
  }
}

function renderBoardKindIcon(kind: string) {
  if (kind === "private") return <Icon icon={BoardPrivate} size={15} className="ao-muted-icon" />;
  if (kind === "share") return <Icon icon={BoardShareable} size={15} className="ao-muted-icon" />;
  return <Icon icon={Board} size={15} className="ao-muted-icon" />;
}

export function AccessMatrixView({
  loading,
  rows,
  totalCount,
  workspaces,
  search,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  boardKindFilter,
  onBoardKindFilterChange,
  workspaceFilter,
  onWorkspaceFilterChange,
  onResetFilters,
  onExportCsv
}: AccessMatrixViewProps) {
  const workspaceOptions: Option[] = [
    { value: "all", label: "All workspaces" },
    ...workspaces.map((w) => ({ value: w.id, label: w.name }))
  ];

  const hasActiveFilters =
    search.trim().length > 0 || roleFilter !== "all" || boardKindFilter !== "all" || workspaceFilter !== "all";

  return (
    <div className="ao-section">
      <div className="ao-toolbar">
        <div className="ao-search-box">
          <Search
            size="small"
            placeholder="Filter by user, email, board, or workspace"
            value={search}
            onChange={(val) => onSearchChange(val)}
          />
        </div>

        <div className="ao-filter-group">
          <div className="ao-dropdown-wrap">
            <Dropdown
              size="small"
              clearable={false}
              searchable={false}
              options={ROLE_OPTIONS}
              value={ROLE_OPTIONS.find((o) => o.value === roleFilter) ?? ROLE_OPTIONS[0]}
              onChange={(opt) =>
                onRoleFilterChange((opt?.value as "all" | UserRole | "disabled") ?? "all")
              }
            />
          </div>

          <div className="ao-dropdown-wrap">
            <Dropdown
              size="small"
              clearable={false}
              searchable={false}
              options={BOARD_KIND_OPTIONS}
              value={BOARD_KIND_OPTIONS.find((o) => o.value === boardKindFilter) ?? BOARD_KIND_OPTIONS[0]}
              onChange={(opt) =>
                onBoardKindFilterChange((opt?.value as "all" | "public" | "private" | "share") ?? "all")
              }
            />
          </div>

          <div className="ao-dropdown-wrap">
            <Dropdown
              size="small"
              clearable={false}
              searchable={false}
              options={workspaceOptions}
              value={workspaceOptions.find((o) => o.value === workspaceFilter) ?? workspaceOptions[0]}
              onChange={(opt) => onWorkspaceFilterChange((opt?.value as string) ?? "all")}
            />
          </div>

          {hasActiveFilters && (
            <Button kind="tertiary" size="small" onClick={onResetFilters}>
              Reset
            </Button>
          )}
        </div>

        <div className="ao-toolbar-right">
          <Text type="text2" color="secondary" className="ao-row-count">
            {rows.length} of {totalCount}
          </Text>
          <Button
            kind="primary"
            size="small"
            leftIcon={Download}
            onClick={onExportCsv}
            disabled={rows.length === 0}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <div className="ao-table-container">
        <table className="ao-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Workspace</th>
              <th>Board</th>
              <th>Visibility</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <Skeleton fullWidth height={26} />
                    </td>
                  </tr>
                ))
              : rows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <div className="ao-user-cell">
                        <Avatar
                          size="small"
                          type="text"
                          text={getInitials(row.userName)}
                          backgroundColor={row.userRole === "guest" ? "sunset" : row.userRole === "admin" ? "royal" : "steel"}
                          aria-label={row.userName}
                        />
                        <div className="ao-user-meta">
                          <Text type="text2" weight="medium" element="div">
                            {row.userName}
                          </Text>
                          <Text type="text3" color="secondary" element="div">
                            {row.userEmail}
                          </Text>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="ao-label-row">
                        {renderRoleLabel(row.userRole)}
                        {!row.userEnabled && <Label text="Disabled" color="negative" kind="fill" size="small" />}
                      </div>
                    </td>
                    <td>
                      <Text type="text2" color="secondary">
                        {row.workspaceName}
                      </Text>
                    </td>
                    <td>
                      <Text type="text2" weight="medium">
                        {row.boardName}
                      </Text>
                    </td>
                    <td>
                      <div className="ao-inline-icon">
                        {renderBoardKindIcon(row.boardKind)}
                        <Text type="text2" color="secondary" className="ao-cap">
                          {row.boardKind === "share" ? "Shareable" : row.boardKind}
                        </Text>
                      </div>
                    </td>
                    <td>
                      <Text type="text2" weight={row.accessLevel === "Owner" ? "medium" : "normal"}>
                        {row.accessLevel}
                      </Text>
                    </td>
                  </tr>
                ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <div className="ao-empty">
                    <Icon icon={Info} size={20} className="ao-muted-icon" />
                    <Text type="text2" weight="medium">
                      No matching access records
                    </Text>
                    <Text type="text3" color="secondary">
                      Adjust or reset your filters to inspect all workspace permissions.
                    </Text>
                    {hasActiveFilters && (
                      <Button kind="secondary" size="small" onClick={onResetFilters}>
                        Reset filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
