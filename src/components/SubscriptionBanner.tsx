import { Button, Icon, Text } from "@vibe/core";
import { Locked, Upgrade } from "@vibe/icons";
import { SubscriptionState } from "../types";

interface SubscriptionBannerProps {
  subscription: SubscriptionState;
  onUpgrade: () => void;
}

export function SubscriptionBanner({ subscription, onUpgrade }: SubscriptionBannerProps) {
  if (subscription.status !== "trial" && subscription.status !== "expired") {
    return null;
  }

  const isExpired = subscription.status === "expired";
  const daysText =
    subscription.daysLeft === 1
      ? "1 day left in your 14-day free trial."
      : subscription.daysLeft !== null
        ? `${subscription.daysLeft} days left in your 14-day free trial.`
        : "Your 14-day free trial is active.";

  return (
    <div className={`ao-sub-banner ${isExpired ? "is-expired" : "is-trial"}`} role="status">
      <div className="ao-sub-banner-copy">
        <Icon icon={isExpired ? Locked : Upgrade} size={16} className="ao-sub-banner-icon" />
        <Text type="text2" weight={isExpired ? "medium" : "normal"}>
          {isExpired
            ? "Your AccessOps free trial has ended. Access Matrix remains read-only; upgrade to restore bulk offboarding, column change logs, and CSV exports."
            : `${daysText} All features—including Safe Bulk Offboard, Column Change Audit, and SOC 2 CSV exports—are unlocked.`}
        </Text>
      </div>
      <Button
        kind={isExpired ? "primary" : "secondary"}
        size="small"
        leftIcon={Upgrade}
        onClick={onUpgrade}
      >
        {isExpired ? "Choose plan" : "View plans"}
      </Button>
    </div>
  );
}

interface ProGateCardProps {
  featureName: string;
  description: string;
  onUpgrade: () => void;
}

export function ProGateCard({ featureName, description, onUpgrade }: ProGateCardProps) {
  return (
    <div className="ao-empty ao-empty-bordered ao-pro-gate">
      <Icon icon={Locked} size={24} className="ao-muted-icon" />
      <Text type="text1" weight="medium">
        {featureName} requires an active AccessOps plan
      </Text>
      <Text type="text2" color="secondary" className="ao-pro-gate-desc">
        {description}
      </Text>
      <Button kind="primary" size="small" leftIcon={Upgrade} onClick={onUpgrade}>
        Upgrade via monday.com
      </Button>
    </div>
  );
}
