import { AttentionBox, Button, Checkbox, Dropdown, Icon, Label, Text, TextField } from "@vibe/core";
import { Check, Delete, Download, Locked, PersonRound } from "@vibe/icons";
import { AccessMatrixRow, MondayUser, RevokeOutcome } from "../types";

type Option = { value: string; label: string; [key: string]: unknown };

interface BulkOffboardViewProps {
  users: MondayUser[];
  targetUser?: MondayUser;
  targetUserId: string;
  onSelectUser: (userId: string) => void;
  targetBoards: AccessMatrixRow[];
  selectedBoardIds: Set<string>;
  onToggleBoard: (boardId: string) => void;
  onSelectAllRevocable: () => void;
  confirmText: string;
  onConfirmTextChange: (val: string) => void;
  revoking: boolean;
  onExecuteRevoke: () => void;
  outcomes: RevokeOutcome[];
  onExportOutcomes: () => void;
}

export function BulkOffboardView({
  users,
  targetUser,
  targetUserId,
  onSelectUser,
  targetBoards,
  selectedBoardIds,
  onToggleBoard,
  onSelectAllRevocable,
  confirmText,
  onConfirmTextChange,
  revoking,
  onExecuteRevoke,
  outcomes,
  onExportOutcomes
}: BulkOffboardViewProps) {
  const userOptions: Option[] = users.map((u) => ({
    value: u.id,
    label: `${u.name} — ${u.is_guest ? "Guest" : u.is_admin ? "Admin" : "Member"}${!u.enabled ? " (Disabled)" : ""}`
  }));

  const revocableCount = targetBoards.filter((b) => b.accessLevel !== "Owner").length;

  return (
    <div className="ao-section">
      <div className="ao-toolbar">
        <div className="ao-user-select-wrap">
          <Dropdown
            size="small"
            placeholder="Select a user or external guest to review board access..."
            options={userOptions}
            value={userOptions.find((o) => o.value === targetUserId) ?? undefined}
            onChange={(opt) => onSelectUser((opt?.value as string) ?? "")}
          />
        </div>
        {targetUser && revocableCount > 0 && (
          <Button kind="secondary" size="small" onClick={onSelectAllRevocable}>
            Select all non-owner boards ({revocableCount})
          </Button>
        )}
      </div>

      {!targetUser && (
        <div className="ao-empty ao-empty-bordered">
          <Icon icon={PersonRound} size={22} className="ao-muted-icon" />
          <Text type="text2" weight="medium">
            Select a user or guest to offboard
          </Text>
          <Text type="text3" color="secondary">
            Board Owners are automatically protected. Every revocation requires a dry-run review and typed confirmation.
          </Text>
        </div>
      )}

      {targetUser?.is_admin && (
        <div className="ao-alert-spacer">
          <AttentionBox
            type="warning"
            compact
            text={`${targetUser.name} is an Account Admin. Removing board subscriptions will not revoke global admin privileges.`}
          />
        </div>
      )}

      {targetUser && (
        <>
          <div className="ao-table-container">
            <table className="ao-table">
              <thead>
                <tr>
                  <th style={{ width: 44 }} aria-label="Select" />
                  <th>Board</th>
                  <th>Workspace</th>
                  <th>Visibility</th>
                  <th>Current access</th>
                </tr>
              </thead>
              <tbody>
                {targetBoards.map((row) => {
                  const isOwner = row.accessLevel === "Owner";
                  const checked = selectedBoardIds.has(row.boardId);
                  return (
                    <tr key={row.key} className={checked ? "is-selected" : ""}>
                      <td>
                        <Checkbox
                          checked={checked}
                          disabled={isOwner}
                          onChange={() => onToggleBoard(row.boardId)}
                          aria-label={`Select ${row.boardName}`}
                        />
                      </td>
                      <td>
                        <Text type="text2" weight="medium">
                          {row.boardName}
                        </Text>
                      </td>
                      <td>
                        <Text type="text2" color="secondary">
                          {row.workspaceName}
                        </Text>
                      </td>
                      <td>
                        <Text type="text2" color="secondary" className="ao-cap">
                          {row.boardKind === "share" ? "Shareable" : row.boardKind}
                        </Text>
                      </td>
                      <td>
                        {isOwner ? (
                          <div className="ao-inline-icon">
                            <Icon icon={Locked} size={14} className="ao-muted-icon" />
                            <Label text="Owner (Protected)" color="primary" kind="line" size="small" />
                          </div>
                        ) : (
                          <Text type="text2">Subscriber</Text>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {targetBoards.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="ao-empty">
                        <Icon icon={Check} size={20} className="ao-muted-icon" />
                        <Text type="text2" weight="medium">
                          No active board subscriptions
                        </Text>
                        <Text type="text3" color="secondary">
                          {targetUser.name} has no remaining board memberships in this scan.
                        </Text>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {selectedBoardIds.size > 0 && (
            <div className="ao-dryrun-bar">
              <div className="ao-dryrun-copy">
                <Text type="text2" weight="bold">
                  Dry-run confirmation
                </Text>
                <Text type="text2" color="secondary">
                  Remove <strong>{targetUser.name}</strong> from <strong>{selectedBoardIds.size}</strong> board(s). Type{" "}
                  <code>REVOKE</code> to proceed.
                </Text>
              </div>
              <div className="ao-dryrun-controls">
                <div className="ao-confirm-input">
                  <TextField
                    size="small"
                    placeholder="Type REVOKE"
                    value={confirmText}
                    onChange={(val) => onConfirmTextChange(val)}
                  />
                </div>
                <Button
                  color="negative"
                  size="small"
                  leftIcon={Delete}
                  disabled={confirmText !== "REVOKE" || revoking}
                  loading={revoking}
                  onClick={onExecuteRevoke}
                >
                  Revoke {selectedBoardIds.size} board(s)
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {outcomes.length > 0 && (
        <div className="ao-outcomes">
          <div className="ao-outcomes-head">
            <Text type="text2" weight="bold">
              Revocation audit results ({outcomes.length})
            </Text>
            <Button kind="secondary" size="small" leftIcon={Download} onClick={onExportOutcomes}>
              Export Audit CSV
            </Button>
          </div>
          <div className="ao-outcomes-list">
            {outcomes.map((o) => (
              <div key={`${o.boardId}-${o.timestampIso}`} className="ao-outcome-row">
                <Text type="text2" weight="medium">
                  {o.boardName}
                </Text>
                <div className="ao-label-row">
                  <Label
                    text={o.status === "revoked" ? "Revoked" : o.status === "skipped_owner" ? "Protected" : "Error"}
                    color={o.status === "revoked" ? "positive" : o.status === "skipped_owner" ? "dark" : "negative"}
                    kind="line"
                    size="small"
                  />
                  <Text type="text3" color="secondary">
                    {o.detail}
                  </Text>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
