import { AccessMatrixRow, ActivityLogRow, MondayBoard, MondayUser } from "../types";

export interface RiskFinding {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  action: string;
}

export interface WorkspaceRiskAssessment {
  score: number;
  grade: "Low" | "Moderate" | "Elevated" | "Critical";
  findings: RiskFinding[];
  executiveBrief: string;
  stats: {
    totalBoards: number;
    totalUsers: number;
    guests: number;
    disabledWithAccess: number;
    guestsOnRestricted: number;
    adminCount: number;
    singleOwnerBoards: number;
    recentChanges: number;
  };
}

export type AiProvider = "local" | "gemini" | "openai";

export function computeRiskAssessment(
  rows: AccessMatrixRow[],
  boards: MondayBoard[],
  users: MondayUser[],
  logs: ActivityLogRow[]
): WorkspaceRiskAssessment {
  const disabledUsersWithAccess = Array.from(
    new Map(rows.filter((r) => !r.userEnabled).map((r) => [r.userId, r])).values()
  );
  const restrictedGuestRows = rows.filter(
    (r) => r.userRole === "guest" && (r.boardKind === "private" || r.boardKind === "share")
  );
  const guests = users.filter((u) => u.is_guest);
  const admins = users.filter((u) => u.is_admin && u.enabled);
  const activeUsers = users.filter((u) => u.enabled);
  const singleOwnerBoards = boards.filter((b) => b.owners.length === 1);

  const findings: RiskFinding[] = [];
  let riskPoints = 0;

  if (disabledUsersWithAccess.length > 0) {
    const pts = Math.min(45, disabledUsersWithAccess.length * 25);
    riskPoints += pts;
    const names = disabledUsersWithAccess
      .slice(0, 4)
      .map((u) => u.userName)
      .join(", ");
    findings.push({
      id: "disabled-with-access",
      severity: "high",
      title: `${disabledUsersWithAccess.length} disabled account${disabledUsersWithAccess.length === 1 ? "" : "s"} still listed on active boards`,
      detail: `Inactive accounts (${names}${disabledUsersWithAccess.length > 4 ? ", ..." : ""}) remain attached to active board memberships, creating audit exceptions during SOC 2 / ISO 27001 reviews.`,
      action: "Open Safe Bulk Offboard, select each disabled account, and execute a dry-run revocation with an audit CSV."
    });
  }

  if (restrictedGuestRows.length > 0) {
    const pts = Math.min(30, restrictedGuestRows.length * 10);
    riskPoints += pts;
    const uniqueGuestBoards = new Set(restrictedGuestRows.map((r) => r.boardName)).size;
    findings.push({
      id: "guests-restricted",
      severity: restrictedGuestRows.length >= 3 ? "high" : "medium",
      title: `${restrictedGuestRows.length} external guest membership${restrictedGuestRows.length === 1 ? "" : "s"} on private/shareable boards`,
      detail: `External guests have access across ${uniqueGuestBoards} restricted board${uniqueGuestBoards === 1 ? "" : "s"}. Periodic guest recertification is recommended.`,
      action: "Filter Access Matrix by External Guests, export the SOC 2 CSV, and confirm active engagement with board owners."
    });
  }

  if (activeUsers.length >= 4 && admins.length / activeUsers.length > 0.35) {
    riskPoints += 15;
    findings.push({
      id: "high-admin-ratio",
      severity: "medium",
      title: `Elevated Account Admin ratio (${admins.length} of ${activeUsers.length} active users)`,
      detail: `More than 35% of active workspace users hold Account Admin privileges, increasing blast radius for accidental workspace changes.`,
      action: "Review Account Admin roles in monday.com Administration and downgrade non-admin operators to standard Members."
    });
  }

  if (singleOwnerBoards.length > 0) {
    const pts = Math.min(10, singleOwnerBoards.length * 2);
    riskPoints += pts;
    findings.push({
      id: "single-owner-boards",
      severity: "low",
      title: `${singleOwnerBoards.length} board${singleOwnerBoards.length === 1 ? "" : "s"} have only a single Board Owner`,
      detail: `Boards with a single owner cannot have that owner offboarded without first transferring ownership.`,
      action: "Assign a backup Board Owner on business-critical boards before offboarding transitions."
    });
  }

  if (findings.length === 0) {
    findings.push({
      id: "healthy-baseline",
      severity: "low",
      title: "No critical access anomalies detected",
      detail: `Scanned ${boards.length} active board${boards.length === 1 ? "" : "s"} and ${users.length} user${users.length === 1 ? "" : "s"} with zero disabled-account board memberships or restricted guest exposures.`,
      action: "Export the Access Matrix CSV to archive a point-in-time compliance snapshot."
    });
  }

  const score = Math.min(100, riskPoints);
  const grade: WorkspaceRiskAssessment["grade"] =
    score >= 60 ? "Critical" : score >= 35 ? "Elevated" : score >= 15 ? "Moderate" : "Low";

  const dateStr = new Date().toISOString().slice(0, 10);
  const executiveBrief = [
    `# AccessOps Workspace Security Brief (${dateStr})`,
    "",
    `- **Exposure Score:** ${score}/100 (${grade})`,
    `- **Scope Scanned:** ${boards.length} active boards, ${users.length} total users (${guests.length} external guests, ${admins.length} active admins)`,
    `- **Disabled Accounts w/ Board Access:** ${disabledUsersWithAccess.length}`,
    `- **External Guests on Private/Shareable Boards:** ${restrictedGuestRows.length}`,
    `- **Single-Owner Boards:** ${singleOwnerBoards.length}`,
    "",
    "## Key Findings & Recommended Actions",
    ...findings.map(
      (f, i) => `${i + 1}. **[${f.severity.toUpperCase()}] ${f.title}** — ${f.detail} *Action:* ${f.action}`
    )
  ].join("\n");

  return {
    score,
    grade,
    findings,
    executiveBrief,
    stats: {
      totalBoards: boards.length,
      totalUsers: users.length,
      guests: guests.length,
      disabledWithAccess: disabledUsersWithAccess.length,
      guestsOnRestricted: restrictedGuestRows.length,
      adminCount: admins.length,
      singleOwnerBoards: singleOwnerBoards.length,
      recentChanges: logs.length
    }
  };
}

export function answerAuditQuestionLocal(
  question: string,
  assessment: WorkspaceRiskAssessment,
  rows: AccessMatrixRow[],
  boards: MondayBoard[],
  logs: ActivityLogRow[]
): string {
  const q = question.toLowerCase();

  if (q.includes("guest") || q.includes("external") || q.includes("contractor")) {
    const guestRows = rows.filter((r) => r.userRole === "guest");
    if (guestRows.length === 0) {
      return "No external guests currently hold board memberships in the scanned workspace.";
    }
    const grouped = new Map<string, string[]>();
    for (const r of guestRows) {
      const list = grouped.get(r.userName) ?? [];
      list.push(`${r.boardName} (${r.boardKind})`);
      grouped.set(r.userName, list);
    }
    const lines = Array.from(grouped.entries()).map(([name, bList]) => `- ${name}: ${bList.join(", ")}`);
    return `Found ${grouped.size} external guest(s) across ${guestRows.length} board membership(s):\n${lines.join("\n")}\n\nNext step: Review these entries in Access Matrix or revoke departed contractors via Safe Bulk Offboard.`;
  }

  if (q.includes("disabled") || q.includes("inactive") || q.includes("offboard") || q.includes("departed")) {
    const disabledRows = rows.filter((r) => !r.userEnabled);
    if (disabledRows.length === 0) {
      return "Zero disabled accounts currently retain board access. Your offboarding hygiene is clean.";
    }
    const grouped = new Map<string, string[]>();
    for (const r of disabledRows) {
      const list = grouped.get(r.userName) ?? [];
      list.push(`${r.boardName} [${r.accessLevel}]`);
      grouped.set(r.userName, list);
    }
    const lines = Array.from(grouped.entries()).map(([name, bList]) => `- ${name}: ${bList.join(", ")}`);
    return `Found ${grouped.size} disabled account(s) still attached to active boards:\n${lines.join("\n")}\n\nRecommended action: Open Safe Bulk Offboard, select each user, verify Board Owner protections, and type REVOKE to remove subscriber access.`;
  }

  if (q.includes("change") || q.includes("log") || q.includes("column") || q.includes("activity")) {
    if (logs.length === 0) {
      return "No activity logs are currently loaded. Open the Column Change Audit tab and pick a board to load its recent activity logs, then ask again.";
    }
    const recent = logs.slice(0, 5).map(
      (l) =>
        `- [${l.createdAtIso.slice(0, 16).replace("T", " ")}] ${l.userName} · ${l.itemName} · ${l.columnTitle}: ${l.previousValue} → ${l.newValue}`
    );
    return `Most recent ${recent.length} event(s) on ${logs[0].boardName}:\n${recent.join("\n")}`;
  }

  if (q.includes("admin") || q.includes("owner") || q.includes("privilege")) {
    const adminRows = rows.filter((r) => r.userRole === "admin");
    const uniqueAdmins = Array.from(new Set(adminRows.map((r) => `${r.userName} (${r.userEmail})`)));
    return `Workspace has ${uniqueAdmins.length} Account Admin(s) across ${boards.length} active board(s):\n${uniqueAdmins.map((a) => `- ${a}`).join("\n")}\n\nSingle-owner boards: ${assessment.stats.singleOwnerBoards}.`;
  }

  return assessment.executiveBrief;
}

export async function askByokLlm(params: {
  provider: "gemini" | "openai";
  apiKey: string;
  question: string;
  assessment: WorkspaceRiskAssessment;
  rows: AccessMatrixRow[];
}): Promise<string> {
  const { provider, apiKey, question, assessment, rows } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error("Enter your API key first, or switch back to the Built-in Local Governance Engine.");
  }

  const compactMatrix = rows.slice(0, 60).map((r) => ({
    user: r.userName,
    role: r.userRole,
    enabled: r.userEnabled,
    board: r.boardName,
    kind: r.boardKind,
    access: r.accessLevel
  }));

  const systemPrompt =
    "You are AccessOps AI, a concise enterprise security & governance copilot for monday.com administrators. Answer strictly from the provided workspace snapshot. Be concrete, cite exact user/board names, and recommend actionable remediation steps.";

  const userPrompt = `Workspace Risk Snapshot:\n${assessment.executiveBrief}\n\nSample Access Rows (${rows.length} total):\n${JSON.stringify(compactMatrix)}\n\nAdmin Question: ${question}`;

  if (provider === "gemini") {
    const endpoint =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
      encodeURIComponent(trimmedKey);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini returned an empty response.");
    return text.trim();
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${trimmedKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned an empty response.");
  return text.trim();
}
