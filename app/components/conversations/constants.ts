// app/components/conversations/constants.ts
export const FLAGS = [
  "reporting_or_credit_usage_question",
  "frustration_or_repeat_issue",
  "under_usage_despite_paying",
  "churn_risk",
  "competitor_or_refund",
] as const;

export const PRODUCTS = [
  "one_on_one_messaging",
  "chrome_extension",
  "campaigns",
  "sequences",
  "voice_ai",
  "voip",
  "automations",
  "forms",
  "link_tracking",
  "translating",
  "billing",
  "other",
] as const;
