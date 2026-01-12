// conversation-sheet.tsx
"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ExternalLink } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { normalizeKey } from "../../../lib/normalizeKey";
import { SentimentBadge } from "../conversations/SentimentBadge"; // adjust path if needed
import { Conversation } from "../../types/conversation";

function safeFormatDateTime(iso?: string | null) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MM/dd/yyyy HH:mm");
}

function toIntercomUrl(conversationId: string) {
  return `https://app.intercom.com/a/inbox/j72xvimv/inbox/conversation/${conversationId}?view=List`;
}

// Fix HTML entities returned like D&#39;Andrea
function decodeHtml(input: string) {
  if (!input) return input;
  if (typeof document === "undefined") return input;
  const el = document.createElement("textarea");
  el.innerHTML = input;
  return el.value;
}

function ReasonList(props: {
  title: string;
  items: string[];
  explanations?: Record<string, string> | null;
}) {
  const { title, items, explanations } = props;

  if (!items.length) {
    return (
      <div className="text-sm text-muted-foreground">
        <div className="font-medium text-foreground">{title}</div>
        <div className="mt-1">None</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="font-medium">{title}</div>

      <div className="flex flex-wrap gap-2">
        {items.map((k) => {
          const reason = explanations?.[k] ?? "";
          return (
            <Badge key={k} variant="secondary" title={reason || normalizeKey(k)}>
              {normalizeKey(k)}
            </Badge>
          );
        })}
      </div>

      <div className="space-y-2">
        {items.map((k) => {
          const reason = (explanations?.[k] ?? "").trim();
          return (
            <div key={k} className="rounded-md border bg-background p-3">
              <div className="text-sm font-medium">{normalizeKey(k)}</div>
              <div className="mt-1 text-sm text-muted-foreground">{reason || "-"}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Slide-over details panel for a single conversation.
 * Uses fetched conversation details from /api/conversations?search=id&pageSize=1.
 */
export function ConversationSheet({
  open,
  conversation,
  loading,
  error,
  onClose,
  orgNames,
  customerNames,
}: {
  open: boolean;
  conversation: Conversation | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  orgNames: Record<string, string>;
  customerNames: Record<string, string>;
}) {
  const conv = conversation;

  const orgIds = conv?.organization_ids ?? [];
  const customerLabelRaw = (
    conv?.customer_name ??
    customerNames[conv?.customer_id ?? ""] ??
    conv?.customer_id ??
    ""
  ).trim();
  const customerLabel = decodeHtml(customerLabelRaw);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent side="right" className="w-[720px] max-w-[92vw] p-0 overflow-hidden">
        <div className="flex h-full flex-col">
          <SheetHeader className="px-6 pt-6 pb-4 border-b">
            <SheetTitle className="text-xl">Conversation details</SheetTitle>

            <SheetDescription className="mt-2">
              {loading && <div className="text-sm text-muted-foreground">Loading details…</div>}

              {!loading && error && (
                <div className="text-sm text-destructive">
                  Failed to load details: {error}
                </div>
              )}

              {conv && !loading && !error && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
                  <div className="font-mono text-xs text-foreground">ID: {conv.id}</div>
                  <SentimentBadge value={conv.sentiment_label ?? "neutral"} />
                  <div className="text-xs">
                    Closed count:{" "}
                    <span className="text-foreground">{conv.closed_count ?? 0}</span>
                  </div>
                </div>
              )}

              {!conv && !loading && !error && "No conversation selected"}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-auto px-6 py-5 space-y-5">
            {!conv && !loading && (
              <div className="text-sm text-muted-foreground">No conversation selected.</div>
            )}

            {conv && (
              <>
                {/* Top meta grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="rounded-lg border p-4">
                    <div className="text-xs text-muted-foreground">Customer</div>
                    <div className="mt-1">
                      <Link
                        href={`/customers/${conv.customer_id}`}
                        className="inline-flex items-center gap-2 underline underline-offset-4 hover:opacity-80"
                        title={customerLabel}
                      >
                        {customerLabel || conv.customer_id}
                      </Link>
                    </div>
                  </div>

                  <div className="rounded-lg border p-4">
                    <div className="text-xs text-muted-foreground">Organizations</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {orgIds.length === 0 ? (
                        <span className="text-sm text-muted-foreground">None</span>
                      ) : (
                        orgIds.map((oid) => {
                          const name = orgNames[oid] ?? oid;
                          return (
                            <Link
                              key={oid}
                              href={`/organizations/${oid}`}
                              title={name}
                              className="max-w-[210px]"
                            >
                              <Badge className="cursor-pointer max-w-[210px]" variant="secondary">
                                <span className="block max-w-[200px] truncate">{name}</span>
                              </Badge>
                            </Link>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border p-4 space-y-2">
                    <div>
                      <div className="text-xs text-muted-foreground">First closed at</div>
                      <div className="mt-1 text-sm">{safeFormatDateTime(conv.created_at) || "-"}</div>
                    </div>

                    <div>
                      <div className="text-xs text-muted-foreground">Last closed at</div>
                      <div className="mt-1 text-sm">
                        {safeFormatDateTime(conv.last_closed_at) || "-"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Summary */}
                <div className="rounded-lg border p-4">
                  <div className="font-medium">Summary</div>
                  <div className="mt-2 text-sm leading-6 text-muted-foreground whitespace-pre-wrap">
                    {decodeHtml((conv.summary ?? "").trim()) || "-"}
                  </div>
                </div>

                {/* Flags + Products */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <ReasonList
                    title="Flags detected"
                    items={conv.flags_detected ?? []}
                    explanations={conv.flag_explanations ?? null}
                  />

                  <ReasonList
                    title="Products detected"
                    items={conv.products_detected ?? []}
                    explanations={conv.products_explanations ?? null}
                  />
                </div>

                {/* Sentiment reason */}
                <div className="rounded-lg border p-4">
                  <div className="font-medium">Sentiment reason</div>
                  <div className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">
                    {decodeHtml((conv.sentiment_reason ?? "").trim()) || "-"}
                  </div>
                </div>

                {/* CTA */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <Button asChild>
                    <a
                      href={toIntercomUrl(conv.id)}
                      target="_blank"
                      rel="noreferrer"
                      title="Open in Intercom"
                      className="inline-flex items-center gap-2"
                    >
                      Intercom <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
