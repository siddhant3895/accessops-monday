import { useCallback, useEffect, useState } from "react";
import mondaySdk from "monday-sdk-js";
import { isInsideMondayIframe } from "../services/mondayApi";
import { MondaySubscription, SubscriptionState } from "../types";

const monday = mondaySdk();

const ENFORCE_IN_LIVE = import.meta.env.VITE_ENFORCE_SUBSCRIPTION === "true";

function normalizeSubscription(sub?: MondaySubscription | null): SubscriptionState {
  if (!sub) {
    if (ENFORCE_IN_LIVE) {
      return {
        status: "expired",
        planId: null,
        isTrial: false,
        daysLeft: 0,
        renewalDate: null,
        billingPeriod: null,
        canUseProFeatures: false
      };
    }
    return {
      status: "dev_bypass",
      planId: null,
      isTrial: false,
      daysLeft: null,
      renewalDate: null,
      billingPeriod: null,
      canUseProFeatures: true
    };
  }

  const daysLeft = typeof sub.days_left === "number" ? sub.days_left : null;
  const isTrial = Boolean(sub.is_trial);
  const planId = sub.plan_id ? String(sub.plan_id) : null;
  const renewalDate = sub.renewal_date ?? null;
  const billingPeriod = sub.billing_period ?? null;

  if (isTrial) {
    const expired = daysLeft !== null && daysLeft <= 0;
    return {
      status: expired ? "expired" : "trial",
      planId,
      isTrial: true,
      daysLeft,
      renewalDate,
      billingPeriod,
      canUseProFeatures: !expired
    };
  }

  if (planId) {
    return {
      status: "active",
      planId,
      isTrial: false,
      daysLeft,
      renewalDate,
      billingPeriod,
      canUseProFeatures: true
    };
  }

  return {
    status: "expired",
    planId: null,
    isTrial: false,
    daysLeft: 0,
    renewalDate,
    billingPeriod,
    canUseProFeatures: false
  };
}

function getDemoSubscription(): SubscriptionState {
  const planParam = new URLSearchParams(window.location.search).get("plan");
  if (planParam === "expired") {
    return {
      status: "expired",
      planId: null,
      isTrial: true,
      daysLeft: 0,
      renewalDate: null,
      billingPeriod: "monthly",
      canUseProFeatures: false
    };
  }
  if (planParam === "active") {
    return {
      status: "active",
      planId: "pro",
      isTrial: false,
      daysLeft: 30,
      renewalDate: null,
      billingPeriod: "monthly",
      canUseProFeatures: true
    };
  }
  return {
    status: "trial",
    planId: "pro_trial",
    isTrial: true,
    daysLeft: 14,
    renewalDate: null,
    billingPeriod: "monthly",
    canUseProFeatures: true
  };
}

export function useSubscription() {
  const [subscription, setSubscription] = useState<SubscriptionState>(() =>
    isInsideMondayIframe() ? normalizeSubscription(undefined) : getDemoSubscription()
  );

  useEffect(() => {
    if (!isInsideMondayIframe()) return;

    let active = true;

    void monday
      .get("context")
      .then((res: { data?: { subscription?: MondaySubscription | null } }) => {
        if (!active) return;
        setSubscription(normalizeSubscription(res?.data?.subscription));
      })
      .catch(() => {
        // Keep default state if context fetch fails
      });

    const unsubscribe = monday.listen("context", (res: { data?: { subscription?: MondaySubscription | null } }) => {
      if (!active) return;
      if (res?.data && "subscription" in res.data) {
        setSubscription(normalizeSubscription(res.data.subscription));
      }
    });

    return () => {
      active = false;
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  const openPlanSelection = useCallback(async () => {
    if (!isInsideMondayIframe()) {
      window.alert("In monday.com, this button opens the native monday.com plan selection modal.");
      return;
    }
    try {
      await monday.execute("openPlanSelection", { isInPlanSelection: false });
    } catch {
      try {
        await monday.execute("notice", {
          message: "Open Apps → Manage Apps in monday.com to select or upgrade your AccessOps plan.",
          type: "info",
          timeout: 6000
        });
      } catch {
        // Ignore if host does not support notice
      }
    }
  }, []);

  return { subscription, openPlanSelection };
}
