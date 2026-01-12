import { Conversation } from "../../app/types/conversation";

export type GroupBy = "none" | "organization" | "flag" | "product" | "customer";
export type SortKey = "last_closed_at" | "closed_count" | "customer_id";
export type SortDir = "asc" | "desc";

export type OrgNamesMap = Record<string, string>;

export interface GroupedBucket {
  key: string;
  label: string;
  conversations: Conversation[];
}

/**
 * Sort conversations by a selected field.
 * - last_closed_at: nulls sort last on "desc" (newest first)
 */
export function sortConversations(
  conversations: Conversation[],
  sortKey: SortKey,
  sortDir: SortDir
) {
  const dir = sortDir === "asc" ? 1 : -1;

  const copy = [...conversations];
  copy.sort((a, b) => {
    if (sortKey === "closed_count") {
      return (a.closed_count - b.closed_count) * dir;
    }

    if (sortKey === "customer_id") {
      return a.customer_id.localeCompare(b.customer_id) * dir;
    }

    // last_closed_at
    const aTime = a.last_closed_at ? new Date(a.last_closed_at).getTime() : null;
    const bTime = b.last_closed_at ? new Date(b.last_closed_at).getTime() : null;

    // Put nulls at the end for both directions
    if (aTime === null && bTime === null) return 0;
    if (aTime === null) return 1;
    if (bTime === null) return -1;

    return (aTime - bTime) * dir;
  });

  return copy;
}

/**
 * Group conversations into buckets.
 *
 * Important note about multi-valued fields:
 * - organization_ids, flags_detected, products_detected can have multiple values
 * - We place the same conversation into each matching group
 * - This can duplicate rows if a conversation has multiple orgs/flags/products
 */
export function groupConversations(
  conversations: Conversation[],
  groupBy: GroupBy,
  orgNames: OrgNamesMap
): GroupedBucket[] {
  // Default: everything in one bucket
  if (groupBy === "none") {
    return [
      {
        key: "all",
        label: "All",
        conversations,
      },
    ];
  }

  const map = new Map<string, GroupedBucket>();

  const ensureBucket = (key: string, label: string) => {
    const existing = map.get(key);
    if (existing) return existing;

    const bucket: GroupedBucket = { key, label, conversations: [] };
    map.set(key, bucket);
    return bucket;
  };

  for (const conv of conversations) {
    if (groupBy === "customer") {
      ensureBucket(conv.customer_id, conv.customer_id).conversations.push(conv);
      continue;
    }

    if (groupBy === "organization") {
      const orgIds = conv.organization_ids.length
        ? conv.organization_ids
        : ["(no_org)"];

      for (const id of orgIds) {
        const label = id === "(no_org)" ? "(No organization)" : orgNames[id] || id;
        ensureBucket(id, label).conversations.push(conv);
      }
      continue;
    }

    if (groupBy === "flag") {
      const flags = conv.flags_detected.length ? conv.flags_detected : ["(no_flag)"];
      for (const f of flags) {
        const label = f === "(no_flag)" ? "(No flags)" : f;
        ensureBucket(f, label).conversations.push(conv);
      }
      continue;
    }

    // product
    const products = conv.products_detected.length
      ? conv.products_detected
      : ["(no_product)"];
    for (const p of products) {
      const label = p === "(no_product)" ? "(No products)" : p;
      ensureBucket(p, label).conversations.push(conv);
    }
  }

  // Stable-ish ordering: alphabetical by label
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}
