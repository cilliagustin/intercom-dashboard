// app/lib/catalog.ts

export const FLAG_CATALOG = [
  "churn_risk",
  "competitor_or_refund",
  "frustration_or_repeat_issue",
  "reporting_or_credit_usage_question",
  "under_usage_despite_paying",
] as const;

export type FlagKey = (typeof FLAG_CATALOG)[number];

export const PRODUCT_CATALOG = [
  "automations",
  "chrome_extension",
  "billing",
  "campaigns",
  "forms",
  "link_tracking",
  "one_on_one_messaging",
  "sequences",
  "translating",
  "voice_ai",
  "voip",
  "other",
] as const;

export type ProductKey = (typeof PRODUCT_CATALOG)[number];

export function isFlagKey(v: string): v is FlagKey {
  return (FLAG_CATALOG as readonly string[]).includes(v);
}

export function isProductKey(v: string): v is ProductKey {
  return (PRODUCT_CATALOG as readonly string[]).includes(v);
}
