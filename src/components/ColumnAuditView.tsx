import { useMemo, useState } from "react";
import { Button, Dropdown, Icon, Label, Search, Skeleton, Text } from "@vibe/core";
import { Activity, Download } from "@vibe/icons";
import { ActivityLogRow, MondayBoard } from "../types";

type Option = { value: string; label: string; [key: string]: unknown };

const EVENT_SCOPE_OPTIONS: Option[] = [
  { value: "column_edits", label: "Column edits only" },
  { value: "all", label: "All board events" }
];

interface ColumnAuditViewProps {
  boards: MondayBoard[];
  selectedBoardId: string;
  onSelectBoard: (boardId: string) => void;
  filterText: string;
  onFilterTextChange: (val: string) => void;
  loading: boolean;
  logs: ActivityLogRow[];
  onExportCsv: () => void;
}

export function ColumnAuditView({
  boards,
  selectedBoardId,
  onSelectBoard,
  filterText,
  onFilterTextChange,
  loading,
  logs,
  onExportCsv
}: ColumnAuditViewProps) {
  const [eventScope, setEventScope] = useState<"column_edits" | "all">("all");

  const boardOptions: Option[] = boards.map((b) => ({
    value: b.id,
    label: `${b.name} (${b.workspace_name})`
  }));

  const visibleLogs = useMemo(() => {
    if (eventScope === "all") return logs;
    return logs.filter((l) => l.itemName !== "—" || (l.previousValue !== "—" && l.newValue !== "—"));
  }, [logs, eventScope]);

  return (
    <div className="ao-section">
      <div className="ao-toolbar">
        <div className="ao-board-select-wrap">
          <Dropdown
            size="small"
            clearable={false}
            options={boardOptions}
            value={boardOptions.find((o) => o.value === selectedBoardId) ?? undefined}
            onChange={(opt) => {
              if (opt?.value) onSelectBoard(opt.value as string);
            }}
          />
        </div>

        <div className="ao-dropdown-wrap">
          <Dropdown
            size="small"
            clearable={false}
            options={EVENT_SCOPE_OPTIONS}
            value={EVENT_SCOPE_OPTIONS.find((o) => o.value === eventScope)}
            onChange={(opt) => {
              if (opt?.value === "column_edits" || opt?.value === "all") {
                setEventScope(opt.value);
              }
            }}
          />
        </div>

        <div className="ao-search-box">
          <Search
            size="small"
            placeholder="Filter by column, item, actor, or event"
            value={filterText}
            onChange={(val) => onFilterTextChange(val)}
          />
        </div>

        <div className="ao-toolbar-right">
          <Button
            kind="primary"
            size="small"
            leftIcon={Download}
            onClick={onExportCsv}
            disabled={visibleLogs.length === 0}
          >
            Export Change Log
          </Button>
        </div>
      </div>

      <div className="ao-table-container">
        <table className="ao-table">
          <thead>
            <tr>
              <th>Timestamp (UTC)</th>
              <th>Actor</th>
              <th>Item</th>
              <th>Column / Event</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={5}>
                      <Skeleton fullWidth height={24} />
                    </td>
                  </tr>
                ))
              : visibleLogs.map((log) => {
                  const hasBothEmpty = log.previousValue === "—" && log.newValue === "—";
                  return (
                    <tr key={log.id}>
                      <td>
                        <span className="ao-mono">{log.createdAtIso.replace("T", " ").slice(0, 19)}</span>
                      </td>
                      <td>
                        <Text type="text2" weight="medium">
                          {log.userName}
                        </Text>
                      </td>
                      <td>
                        <Text type="text2">{log.itemName}</Text>
                      </td>
                      <td>
                        <Label text={log.columnTitle} color="dark" kind="line" size="small" />
                      </td>
                      <td>
                        {hasBothEmpty ? (
                          <Text type="text3" color="secondary">
                            {log.event}
                          </Text>
                        ) : (
                          <div className="ao-diff-cell">
                            <span className="ao-diff-old">{log.previousValue}</span>
                            <span className="ao-diff-arrow">→</span>
                            <span className="ao-diff-new">{log.newValue}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
            {!loading && visibleLogs.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <div className="ao-empty">
                    <Icon icon={Activity} size={20} className="ao-muted-icon" />
                    <Text type="text2" weight="medium">
                      No matching changes found
                    </Text>
                    <Text type="text3" color="secondary">
                      Switch to "All board events", select another board, or clear your filter.
                    </Text>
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
