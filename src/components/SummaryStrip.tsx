import { Text } from "@vibe/core";

export interface SummaryMetrics {
  totalBoards: number;
  totalUsers: number;
  guests: number;
  disabledWithAccess: number;
  restrictedBoards: number;
}

interface SummaryStripProps {
  metrics: SummaryMetrics;
  activeQuickFilter: string | null;
  onQuickFilter: (filter: "all" | "guest" | "disabled" | "private") => void;
}

export function SummaryStrip({ metrics, activeQuickFilter, onQuickFilter }: SummaryStripProps) {
  const items: Array<{
    id: "all" | "guest" | "disabled" | "private";
    label: string;
    value: number;
    tone?: "default" | "warn" | "danger";
  }> = [
    { id: "all", label: "Active boards", value: metrics.totalBoards },
    { id: "all", label: "Total users", value: metrics.totalUsers },
    { id: "guest", label: "External guests", value: metrics.guests, tone: metrics.guests > 0 ? "warn" : "default" },
    {
      id: "disabled",
      label: "Disabled w/ access",
      value: metrics.disabledWithAccess,
      tone: metrics.disabledWithAccess > 0 ? "danger" : "default"
    },
    { id: "private", label: "Private & shareable", value: metrics.restrictedBoards }
  ];

  return (
    <div className="ao-summary-strip" role="region" aria-label="Account access overview">
      {items.map((item, idx) => {
        const isActive = activeQuickFilter === item.id && idx >= 2;
        return (
          <button
            key={item.label}
            type="button"
            className={`ao-summary-cell ${isActive ? "is-active" : ""}`}
            onClick={() => onQuickFilter(item.id)}
          >
            <Text type="text2" color="secondary" className="ao-summary-label">
              {item.label}
            </Text>
            <span className={`ao-summary-value tone-${item.tone ?? "default"}`}>{item.value}</span>
          </button>
        );
      })}
    </div>
  );
}
