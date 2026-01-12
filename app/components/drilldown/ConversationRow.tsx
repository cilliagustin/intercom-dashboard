"use client";

import { Button } from "@/components/ui/button";
import { Conversation } from "../../types/conversation";
import { highlightText } from "../../../lib/util/highlight";
import { normalizeKey } from "../../../lib/normalizeKey";

export function ConversationRow({
  conv,
  orgNames,
  customerNames,
  search,
  onOpenDetails,
}: {
  conv: Conversation;
  orgNames: Record<string, string>;
  customerNames: Record<string, string>;
  search: string;
  onOpenDetails: () => void;
}) {
  const customerLabel = customerNames[conv.customer_id] || conv.customer_id;

  const orgLabel = conv.organization_ids.length
    ? conv.organization_ids.map((id) => orgNames[id] || id).join(", ")
    : "(No organization)";

  const flagsLabel = conv.flags_detected.length
    ? conv.flags_detected.map((f) => normalizeKey(f)).join(", ")
    : "(No flags)";

  const productsLabel = conv.products_detected.length
    ? conv.products_detected
        .map((p) => normalizeKey(p, { keepUpper: ["SMS", "AI"] }))
        .join(", ")
    : "(No products)";

  return (
    <div className="grid grid-cols-6 gap-4 px-4 py-3 border-b text-sm items-center hover:bg-muted/40">
      {/* Customer */}
      <div className="truncate">{highlightText(customerLabel, search)}</div>

      {/* Organizations */}
      <div className="truncate">{highlightText(orgLabel, search)}</div>

      {/* Flags */}
      <div className="truncate">{highlightText(flagsLabel, search)}</div>

      {/* Products */}
      <div className="truncate">{highlightText(productsLabel, search)}</div>

      {/* Closed Count */}
      <div className="tabular-nums">{conv.closed_count}</div>

      {/* Details */}
      <div className="text-right">
        <Button size="sm" variant="outline" onClick={onOpenDetails}>
          View
        </Button>
      </div>
    </div>
  );
}
