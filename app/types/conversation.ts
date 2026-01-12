export interface Conversation {
  id: string;

  customer_id: string;
  customer_name?: string | null;

  organization_ids: string[];

  sentiment_label?: "positive" | "neutral" | "negative" | string | null;
  sentiment_reason?: string | null;

  flags_detected: string[];
  flag_explanations?: Record<string, string> | null;

  products_detected: string[];
  products_explanations?: Record<string, string> | null;

  summary?: string | null;

  closed_count: number;
  last_closed_at: string | null;

  created_at?: string | null;
}
