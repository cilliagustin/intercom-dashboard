// app/components/drilldown/ConversationDrilldownModal.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { Conversation } from "../../types/conversation";
import { useOrganizationNames } from "../../hooks/useOrganizationNames";
import { useCustomerNames } from "../../hooks/useCustomerNames";
import { useConversationDetails } from "../../hooks/useConversationDetails";

import { ConversationRow } from "./ConversationRow";
import { ConversationDetailsModal } from "./conversation-details-modal";

import {
  GroupBy,
  SortDir,
  SortKey,
  groupConversations,
  sortConversations,
} from "../../../lib/util/groupAndSort";
import { paginate } from "../../../lib/util/paginate";

import { normalizeKey } from "../../../lib/normalizeKey";

/**
 * Drilldown modal
 * - Search across customer/org/flag/product (includes customer name)
 * - Optional grouping (none by default)
 * - Sorting
 * - Pagination (25 rows per page)
 * - Click a row to open a details modal (fetched details)
 */
export function ConversationDrilldownModal({
  title,
  open,
  onClose,
  conversations,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
}) {
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState<GroupBy>("none");

  // Default sort: newest last_closed_at first
  const [sortKey, setSortKey] = useState<SortKey>("last_closed_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Pagination state (page is 1-based)
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  // Selected conversation row (lightweight)
  const [selected, setSelected] = useState<Conversation | null>(null);

  // Fetch full details by selected id (via /api/conversations?search=id&pageSize=1)
  const selectedId = selected?.id ?? null;
  const {
    data: selectedDetails,
    loading: selectedDetailsLoading,
    error: selectedDetailsError,
  } = useConversationDetails(selectedId);

  // Collect org IDs once per conversation list to fetch org names efficiently
  const orgIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of conversations) {
      for (const id of c.organization_ids) set.add(id);
    }
    return Array.from(set);
  }, [conversations]);

  const { names: orgNames, loading: orgNamesLoading } = useOrganizationNames(orgIds);

  // Collect customer IDs once per conversation list to fetch customer names efficiently
  const customerIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of conversations) set.add(c.customer_id);
    return Array.from(set);
  }, [conversations]);

  const { names: customerNames, loading: customerNamesLoading } = useCustomerNames(customerIds);

  /**
   * Filter logic:
   * - Matches customer_id
   * - Matches customer name
   * - Matches org ids or org names
   * - Matches flags
   * - Matches products
   */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;

    return conversations.filter((c) => {
      const customerIdMatch = c.customer_id.toLowerCase().includes(q);
      const customerNameMatch = (customerNames[c.customer_id] || "").toLowerCase().includes(q);

      const orgIdMatch = c.organization_ids.some((id) => id.toLowerCase().includes(q));
      const orgNameMatch = c.organization_ids.some((id) => (orgNames[id] || "").toLowerCase().includes(q));

      const flagMatch = c.flags_detected.some((f) => f.toLowerCase().includes(q));
      const productMatch = c.products_detected.some((p) => p.toLowerCase().includes(q));

      return customerIdMatch || customerNameMatch || orgIdMatch || orgNameMatch || flagMatch || productMatch;
    });
  }, [search, conversations, orgNames, customerNames]);

  /**
   * Group conversations (or keep "All" bucket when groupBy = none)
   */
  const grouped = useMemo(() => {
    const buckets = groupConversations(filtered, groupBy, orgNames);

    // Sort items within each bucket using the chosen sort
    return buckets.map((b) => ({
      ...b,
      conversations: sortConversations(b.conversations, sortKey, sortDir),
    }));
  }, [filtered, groupBy, orgNames, sortKey, sortDir]);

  /**
   * Build a linear list of "display items" for pagination.
   */
  type DisplayItem = {
    groupKey: string;
    groupLabel: string;
    conv: Conversation;
  };

  const displayItems = useMemo(() => {
    const items: DisplayItem[] = [];
    for (const bucket of grouped) {
      for (const conv of bucket.conversations) {
        items.push({ groupKey: bucket.key, groupLabel: bucket.label, conv });
      }
    }
    return items;
  }, [grouped]);

  /**
   * Pagination happens AFTER grouping/sorting.
   */
  const { pageItems, totalPages, clampedPage } = useMemo(() => {
    return paginate(displayItems, page, PAGE_SIZE);
  }, [displayItems, page]);

  // Keep page clamped if filtering/grouping changes the total pages
  useEffect(() => {
    if (clampedPage !== page) setPage(clampedPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clampedPage]);

  /**
   * From the paginated items, rebuild buckets for rendering.
   */
  const bucketsForPage = useMemo(() => {
    const map = new Map<string, { label: string; convs: Conversation[] }>();
    const order: string[] = [];

    for (const item of pageItems) {
      if (!map.has(item.groupKey)) {
        map.set(item.groupKey, { label: item.groupLabel, convs: [] });
        order.push(item.groupKey);
      }
      map.get(item.groupKey)!.convs.push(item.conv);
    }

    return { map, order };
  }, [pageItems]);

  /**
   * Normalize the rendered group header label for flag/product groupings.
   * We do it here so we don't have to change groupConversations() implementation.
   */
  const groupLabelForHeader = useMemo(() => {
    return (raw: string) => {
      if (!raw) return raw;
      if (groupBy === "flag") return normalizeKey(raw);
      if (groupBy === "product") return normalizeKey(raw, { keepUpper: ["SMS", "AI"] });
      return raw;
    };
  }, [groupBy]);

  /**
   * Sorting from header clicks:
   */
  const toggleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
      setPage(1);
      return;
    }
    setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    setPage(1);
  };

  /**
   * Sort preset selector.
   */
  const applySortPreset = (preset: string) => {
    setPage(1);

    const map: Record<string, { key: SortKey; dir: SortDir }> = {
      last_closed_at_desc: { key: "last_closed_at", dir: "desc" },
      last_closed_at_asc: { key: "last_closed_at", dir: "asc" },
      closed_count_desc: { key: "closed_count", dir: "desc" },
      closed_count_asc: { key: "closed_count", dir: "asc" },
      customer_id_asc: { key: "customer_id", dir: "asc" },
      customer_id_desc: { key: "customer_id", dir: "desc" },
    };

    const next = map[preset];
    if (!next) return;

    setSortKey(next.key);
    setSortDir(next.dir);
  };

  // When closing drilldown modal, also close details modal
  const handleClose = () => {
    setSelected(null);
    onClose();
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) handleClose();
        }}
      >
        <DialogContent className="max-w-6xl max-h-[85vh] p-0 overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b sticky top-0 bg-background z-20">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {filtered.length} conversations
              {orgNamesLoading ? " (loading org names)" : ""}
              {customerNamesLoading ? " (loading customer names)" : ""}
            </DialogDescription>

            {/* Controls row */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input
                placeholder="Search customer, org, flag, product..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />

              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={groupBy}
                onChange={(e) => {
                  setGroupBy(e.target.value as GroupBy);
                  setPage(1);
                }}
              >
                <option value="none">Group: None</option>
                <option value="organization">Group: Organization</option>
                <option value="flag">Group: Flag</option>
                <option value="product">Group: Product</option>
                <option value="customer">Group: Customer</option>
              </select>

              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={`${sortKey}_${sortDir}`}
                onChange={(e) => applySortPreset(e.target.value)}
              >
                <option value="last_closed_at_desc">Sort: Last closed (newest)</option>
                <option value="last_closed_at_asc">Sort: Last closed (oldest)</option>
                <option value="closed_count_desc">Sort: Closed count (high)</option>
                <option value="closed_count_asc">Sort: Closed count (low)</option>
                <option value="customer_id_asc">Sort: Customer (A-Z)</option>
                <option value="customer_id_desc">Sort: Customer (Z-A)</option>
              </select>
            </div>
          </DialogHeader>

          <div className="overflow-y-auto max-h-[70vh]">
            <div className="grid grid-cols-6 gap-4 px-4 py-2 text-xs font-medium text-muted-foreground sticky top-0 bg-background border-b">
              <button
                className="text-left hover:text-foreground"
                onClick={() => toggleSort("customer_id")}
                title="Sort by customer"
              >
                Customer
              </button>
              <div>Organizations</div>
              <div>Flags</div>
              <div>Products</div>
              <button
                className="text-left hover:text-foreground"
                onClick={() => toggleSort("closed_count")}
                title="Sort by closed count"
              >
                Closed
              </button>
              <div className="text-right">Details</div>
            </div>

            {bucketsForPage.order.map((groupKey) => {
              const bucket = bucketsForPage.map.get(groupKey);
              if (!bucket) return null;

              return (
                <div key={groupKey}>
                  {groupBy !== "none" && (
                    <div className="px-4 py-2 text-xs font-semibold bg-muted/40 border-b">
                      {groupLabelForHeader(bucket.label)}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({bucket.convs.length})
                      </span>
                    </div>
                  )}

                  {bucket.convs.map((conv) => (
                    <ConversationRow
                      key={`${groupKey}-${conv.id}`}
                      conv={conv}
                      orgNames={orgNames}
                      customerNames={customerNames}
                      search={search}
                      onOpenDetails={() => setSelected(conv)}
                    />
                  ))}
                </div>
              );
            })}

            {filtered.length === 0 && (
              <div className="text-center py-10 text-muted-foreground">
                No conversations found.
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t flex items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">
              Page {clampedPage} of {totalPages}
              <span className="ml-2">({PAGE_SIZE} per page)</span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={clampedPage <= 1}
              >
                Prev
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={clampedPage >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Details modal (dialog) */}
      <ConversationDetailsModal
        open={!!selected}
        onOpenChange={(next) => {
          if (!next) setSelected(null);
        }}
        conversation={selectedDetails ?? selected}
        loading={selectedDetailsLoading}
        error={selectedDetailsError}
        orgNames={orgNames}
        orgNamesLoading={orgNamesLoading}
        customerNames={customerNames}
      />
    </>
  );
}
