import { useMemo, useState } from "react";
import { AttentionBox, Button, Dropdown, Icon, Label, Text, TextField } from "@vibe/core";
import { Check, Download, Robot, Send, TextCopy, Wand } from "@vibe/icons";
import { AccessMatrixRow, ActivityLogRow, MondayBoard, MondayUser } from "../types";
import {
  AiProvider,
  answerAuditQuestionLocal,
  askByokLlm,
  computeRiskAssessment
} from "../services/aiAudit";

type Option = { value: string; label: string; [key: string]: unknown };

const PROVIDER_OPTIONS: Option[] = [
  { value: "local", label: "Built-in Local Engine (Zero-egress)" },
  { value: "gemini", label: "Google Gemini (BYOK)" },
  { value: "openai", label: "OpenAI GPT-4o mini (BYOK)" }
];

const QUICK_PROMPTS = [
  "Summarize external guest exposure",
  "Which disabled users still have board access?",
  "Draft a SOC 2 access review brief",
  "List Account Admins and single-owner boards"
];

interface AiAuditCopilotViewProps {
  rows: AccessMatrixRow[];
  boards: MondayBoard[];
  users: MondayUser[];
  logs: ActivityLogRow[];
}

export function AiAuditCopilotView({ rows, boards, users, logs }: AiAuditCopilotViewProps) {
  const [provider, setProvider] = useState<AiProvider>("local");
  const [apiKey, setApiKey] = useState<string>("");
  const [question, setQuestion] = useState<string>("");
  const [answer, setAnswer] = useState<string>("");
  const [asking, setAsking] = useState<boolean>(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const assessment = useMemo(
    () => computeRiskAssessment(rows, boards, users, logs),
    [rows, boards, users, logs]
  );

  const gradeColor =
    assessment.grade === "Critical"
      ? "negative"
      : assessment.grade === "Elevated"
        ? "working_orange"
        : assessment.grade === "Moderate"
          ? "primary"
          : "positive";

  async function handleAsk(promptOverride?: string) {
    const q = (promptOverride ?? question).trim();
    if (!q) return;
    if (promptOverride) setQuestion(promptOverride);
    setAskError(null);
    setAsking(true);

    try {
      if (provider === "local") {
        const localAns = answerAuditQuestionLocal(q, assessment, rows, boards, logs);
        setAnswer(localAns);
      } else {
        const llmAns = await askByokLlm({
          provider,
          apiKey,
          question: q,
          assessment,
          rows
        });
        setAnswer(llmAns);
      }
    } catch (err) {
      setAskError(err instanceof Error ? err.message : String(err));
    } finally {
      setAsking(false);
    }
  }

  function copyBrief() {
    void navigator.clipboard.writeText(assessment.executiveBrief).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function downloadBrief() {
    const blob = new Blob([assessment.executiveBrief], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `accessops-security-brief-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="ao-section">
      <div className="ao-ai-header">
        <div className="ao-ai-score-block">
          <div className="ao-brand-row">
            <Icon icon={Wand} size={18} className="ao-muted-icon" />
            <Text type="text1" weight="bold">
              Workspace Exposure Score: {assessment.score}/100
            </Text>
            <Label text={`${assessment.grade} risk`} color={gradeColor} kind="line" size="small" />
          </div>
          <Text type="text3" color="secondary">
            Automated risk analysis across {assessment.stats.totalBoards} boards and {assessment.stats.totalUsers} users
            — zero data leaves your browser unless BYOK LLM mode is enabled.
          </Text>
        </div>

        <div className="ao-header-actions">
          <Button kind="secondary" size="small" leftIcon={copied ? Check : TextCopy} onClick={copyBrief}>
            {copied ? "Copied brief" : "Copy brief"}
          </Button>
          <Button kind="primary" size="small" leftIcon={Download} onClick={downloadBrief}>
            Export Brief (.md)
          </Button>
        </div>
      </div>

      <div className="ao-table-container">
        <table className="ao-table">
          <thead>
            <tr>
              <th>Severity</th>
              <th>Finding</th>
              <th>Recommended Action</th>
            </tr>
          </thead>
          <tbody>
            {assessment.findings.map((finding) => (
              <tr key={finding.id}>
                <td>
                  <Label
                    text={finding.severity.toUpperCase()}
                    color={
                      finding.severity === "high"
                        ? "negative"
                        : finding.severity === "medium"
                          ? "working_orange"
                          : "positive"
                    }
                    kind="line"
                    size="small"
                  />
                </td>
                <td>
                  <div className="ao-user-meta">
                    <Text type="text2" weight="medium">
                      {finding.title}
                    </Text>
                    <Text type="text3" color="secondary">
                      {finding.detail}
                    </Text>
                  </div>
                </td>
                <td>
                  <Text type="text2">{finding.action}</Text>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ao-ai-copilot-box">
        <div className="ao-ai-copilot-head">
          <div className="ao-brand-row">
            <Icon icon={Robot} size={16} className="ao-muted-icon" />
            <Text type="text1" weight="medium">
              AI Audit Copilot
            </Text>
          </div>
          <div className="ao-ai-provider-row">
            <div className="ao-provider-select-wrap">
              <Dropdown
                size="small"
                clearable={false}
                options={PROVIDER_OPTIONS}
                value={PROVIDER_OPTIONS.find((o) => o.value === provider)}
                onChange={(opt) => {
                  if (opt?.value === "local" || opt?.value === "gemini" || opt?.value === "openai") {
                    setProvider(opt.value);
                    setAskError(null);
                  }
                }}
              />
            </div>
            {provider !== "local" && (
              <div className="ao-apikey-wrap">
                <TextField
                  size="small"
                  type="password"
                  placeholder={provider === "gemini" ? "Paste Gemini API key (memory-only)" : "Paste OpenAI API key (memory-only)"}
                  value={apiKey}
                  onChange={(val) => setApiKey(val)}
                />
              </div>
            )}
          </div>
        </div>

        <div className="ao-quick-prompts">
          {QUICK_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              className="ao-prompt-chip"
              onClick={() => void handleAsk(p)}
              disabled={asking}
            >
              {p}
            </button>
          ))}
        </div>

        <form
          className="ao-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
        >
          <div className="ao-search-box">
            <TextField
              size="small"
              placeholder="Ask about guest exposure, disabled accounts, admins, or SOC 2 remediation..."
              value={question}
              onChange={(val) => setQuestion(val)}
            />
          </div>
          <Button
            type="submit"
            kind="primary"
            size="small"
            leftIcon={Send}
            loading={asking}
            disabled={!question.trim()}
          >
            Ask Copilot
          </Button>
        </form>

        {askError && (
          <AttentionBox type="negative" compact text={askError} onClose={() => setAskError(null)} />
        )}

        {answer && (
          <div className="ao-ai-answer">
            <pre className="ao-ai-answer-text">{answer}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
