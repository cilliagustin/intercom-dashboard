// app/conversations/[id]/edit/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Check, Pencil, X } from "lucide-react";
import { useParams } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { normalizeKey } from "@/lib/normalizeKey";
import {
  FLAG_CATALOG,
  PRODUCT_CATALOG,
  isFlagKey,
  isProductKey,
  type FlagKey,
  type ProductKey,
} from "../../../../lib/catalog";

import { useOrganizationNames } from "@/app/hooks/useOrganizationNames";
import { useCustomerNames } from "@/app/hooks/useCustomerNames";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store", ...init });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const errMsg =
      typeof json === "object" &&
      json &&
      "error" in json &&
      typeof (json as { error?: unknown }).error === "string"
        ? (json as { error: string }).error
        : `Request failed: ${res.status}`;
    return { success: false, error: errMsg, details: json };
  }

  return json as ApiResponse<T>;
}

type ConversationRow = {
  id: string;
  customer_id: string;
  organization_ids: string[] | null;
  summary: string | null;
  created_at: string | null;
  last_closed_at: string | null;
  closed_count: number | null;

  sentiment_label: string | null;
  sentiment_reason: string | null;

  flags_detected: string[] | null;
  flag_explanations: Record<string, string> | null;

  products_detected: string[] | null;
  products_explanations: Record<string, string> | null;
};

function safeFormatDateTime(iso?: string | null) {
  if (!iso) return "-";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MM/dd/yyyy HH:mm");
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function extractConversationFromListPayload(payload: unknown, id: string): ConversationRow | null {
  // expected shapes:
  // 1) data: ConversationRow[]
  // 2) data: { rows: ConversationRow[] }
  // 3) data: { data: ConversationRow[] } (rare)
  if (Array.isArray(payload)) {
    const hit = payload.find((x) => isObject(x) && x.id === id);
    return (hit as ConversationRow) ?? null;
  }
  if (isObject(payload) && Array.isArray(payload.rows)) {
    const hit = payload.rows.find((x) => isObject(x) && x.id === id);
    return (hit as ConversationRow) ?? null;
  }
  if (isObject(payload) && Array.isArray(payload.data)) {
    const hit = payload.data.find((x) => isObject(x) && x.id === id);
    return (hit as ConversationRow) ?? null;
  }
  return null;
}

type EditMode = "sentiment" | "flags" | "products" | null;
type SentimentKey = "positive" | "neutral" | "negative";

type FlagReasons = Partial<Record<FlagKey, string>>;
type ProductReasons = Partial<Record<ProductKey, string>>;

function buildFlagReasonsFromRow(row: ConversationRow): FlagReasons {
  const out: FlagReasons = {};
  const src = row.flag_explanations ?? {};
  for (const k of Object.keys(src)) {
    if (isFlagKey(k)) out[k] = String(src[k] ?? "");
  }
  return out;
}

function buildProductReasonsFromRow(row: ConversationRow): ProductReasons {
  const out: ProductReasons = {};
  const src = row.products_explanations ?? {};
  for (const k of Object.keys(src)) {
    if (isProductKey(k)) out[k] = String(src[k] ?? "");
  }
  return out;
}

function selectedBadgeClass(selected: boolean) {
  return selected
    ? "bg-[var(--chart-1)] text-white hover:bg-[var(--chart-1)]/90"
    : "bg-muted text-muted-foreground opacity-70";
}

function pickSelectedFlags(arr: string[] | null | undefined): FlagKey[] {
  return (arr ?? []).filter(isFlagKey);
}

function pickSelectedProducts(arr: string[] | null | undefined): ProductKey[] {
  return (arr ?? []).filter(isProductKey);
}

// keep selected items ordered exactly like the catalog
function orderByCatalog<T extends string>(items: T[], catalog: readonly T[]): T[] {
  const pos = new Map<T, number>(catalog.map((k, i) => [k, i]));
  return [...items].sort((a, b) => (pos.get(a) ?? 1e9) - (pos.get(b) ?? 1e9));
}

export default function ConversationEditPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [conversation, setConversation] = useState<ConversationRow | null>(null);

  // Modal state
  const [mode, setMode] = useState<EditMode>(null);
  const modalOpen = mode !== null;

  // Drafts (only used in modal)
  const [draftSentiment, setDraftSentiment] = useState<SentimentKey>("neutral");
  const [draftSentimentReason, setDraftSentimentReason] = useState("");

  const [draftFlags, setDraftFlags] = useState<FlagKey[]>([]);
  const [draftFlagReasons, setDraftFlagReasons] = useState<FlagReasons>({});

  const [draftProducts, setDraftProducts] = useState<ProductKey[]>([]);
  const [draftProductReasons, setDraftProductReasons] = useState<ProductReasons>({});

  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  // Org names
  const orgIds = useMemo(() => conversation?.organization_ids ?? [], [conversation]);
  const { names: orgNames, loading: orgNamesLoading } = useOrganizationNames(orgIds);

  // Customer name
  const customerIds = useMemo(
    () => (conversation?.customer_id ? [conversation.customer_id] : []),
    [conversation]
  );
  const { names: customerNames, loading: customerNamesLoading } = useCustomerNames(customerIds);
  const customerDisplayName =
    (conversation?.customer_id ? customerNames[conversation.customer_id] : undefined) ??
    conversation?.customer_id ??
    "-";

  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true);
      setErr(null);

      const url = `/api/conversations?search=${encodeURIComponent(
        id
      )}&page=1&pageSize=50&sortBy=last_closed_at&sortDir=desc`;
      const res = await fetchJson<unknown>(url);
      if (!mounted) return;

      if (!res.success) {
        const msg = res.error || "Could not load conversation.";
        setErr(msg);
        setConversation(null);
        setLoading(false);
        toast.error("Failed to load conversation", { description: msg });
        return;
      }

      const row = extractConversationFromListPayload(res.data, id);
      if (!row) {
        setErr("Conversation not found.");
        setConversation(null);
        setLoading(false);
        toast.error("Conversation not found");
        return;
      }

      setConversation(row);
      setLoading(false);
    }

    void load();

    return () => {
      mounted = false;
    };
  }, [id]);

  function openEdit(nextMode: Exclude<EditMode, null>) {
    if (!conversation) return;

    setSaveErr(null);
    setSaving(false);

    const currentSent = (conversation.sentiment_label ?? "neutral").toLowerCase();
    const safeSent: SentimentKey =
      currentSent === "positive" || currentSent === "negative" || currentSent === "neutral"
        ? (currentSent as SentimentKey)
        : "neutral";

    setDraftSentiment(safeSent);
    setDraftSentimentReason(
      (conversation.sentiment_reason ?? "").trim() === "-" ? "" : (conversation.sentiment_reason ?? "")
    );

    setDraftFlags(orderByCatalog(pickSelectedFlags(conversation.flags_detected), FLAG_CATALOG));
    setDraftFlagReasons(buildFlagReasonsFromRow(conversation));

    setDraftProducts(orderByCatalog(pickSelectedProducts(conversation.products_detected), PRODUCT_CATALOG));
    setDraftProductReasons(buildProductReasonsFromRow(conversation));

    setMode(nextMode);
  }

  function closeModal() {
    setMode(null);
    setSaveErr(null);
    setSaving(false);
  }

  function toggleFlag(k: FlagKey) {
    setDraftFlags((prev) => {
      const has = prev.includes(k);
      const next = has ? prev.filter((x) => x !== k) : [...prev, k];
      return orderByCatalog(next, FLAG_CATALOG);
    });

    setDraftFlagReasons((prev) => {
      const next: FlagReasons = { ...prev };
      const isSelected = draftFlags.includes(k);
      if (isSelected) delete next[k];
      else next[k] = next[k] ?? "";
      return next;
    });
  }

  function toggleProduct(k: ProductKey) {
    setDraftProducts((prev) => {
      const has = prev.includes(k);
      const next = has ? prev.filter((x) => x !== k) : [...prev, k];
      return orderByCatalog(next, PRODUCT_CATALOG);
    });

    setDraftProductReasons((prev) => {
      const next: ProductReasons = { ...prev };
      const isSelected = draftProducts.includes(k);
      if (isSelected) delete next[k];
      else next[k] = next[k] ?? "";
      return next;
    });
  }

  function setSentiment(next: SentimentKey) {
    setDraftSentiment((prev) => {
      if (prev === next) return prev;
      setDraftSentimentReason("");
      return next;
    });
  }

  function validateBeforeSave(): string | null {
    if (!mode) return "Nothing to save.";

    if (mode === "sentiment") {
      if (!draftSentimentReason.trim()) return "Sentiment reason cannot be empty.";
      return null;
    }

    if (mode === "flags") {
      // enforce at least 1 flag selected
      if (draftFlags.length === 0) return "You must select at least 1 flag.";
      for (const k of draftFlags) {
        const r = (draftFlagReasons[k] ?? "").trim();
        if (!r) return `Reason cannot be empty for: ${normalizeKey(k)}`;
      }
      return null;
    }

    if (mode === "products") {
      // enforce at least 1 product selected
      if (draftProducts.length === 0) return "You must select at least 1 product.";
      for (const k of draftProducts) {
        const r = (draftProductReasons[k] ?? "").trim();
        if (!r)
          return `Reason cannot be empty for: ${normalizeKey(k, { keepUpper: ["SMS", "AI"] })}`;
      }
      return null;
    }

    return "Invalid edit mode.";
  }

  async function save() {
    if (!conversation || !mode) return;

    const validationError = validateBeforeSave();
    if (validationError) {
      setSaveErr(validationError);
      toast.error("Fix required fields", { description: validationError });
      return;
    }

    setSaving(true);
    setSaveErr(null);

    // Helpful labels for toasts
    const modeLabel = mode === "sentiment" ? "Sentiment" : mode === "flags" ? "Flags" : "Products";

    if (mode === "sentiment") {
      const body = {
        sentiment_label: draftSentiment,
        sentiment_reason: draftSentimentReason.trim(),
      };

      const res = await fetchJson<unknown>(
        `/api/conversations/${encodeURIComponent(conversation.id)}/sentiment`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!res.success) {
        const msg = res.error || "Could not save sentiment.";
        setSaveErr(msg);
        setSaving(false);
        toast.error(`${modeLabel} save failed`, { description: msg });
        return;
      }

      setConversation((prev) =>
        prev
          ? {
              ...prev,
              sentiment_label: draftSentiment,
              sentiment_reason: draftSentimentReason.trim(),
            }
          : prev
      );

      setSaving(false);
      closeModal();
      toast.success(`${modeLabel} updated`);
      return;
    }

    if (mode === "flags") {
      const explanations: Record<string, string> = {};
      for (const k of draftFlags) explanations[k] = (draftFlagReasons[k] ?? "").trim();

      const body = {
        flags_detected: draftFlags,
        flag_explanations: explanations,
      };

      const res = await fetchJson<unknown>(
        `/api/conversations/${encodeURIComponent(conversation.id)}/flags`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!res.success) {
        const msg = res.error || "Could not save flags.";
        setSaveErr(msg);
        setSaving(false);
        toast.error(`${modeLabel} save failed`, { description: msg });
        return;
      }

      setConversation((prev) =>
        prev
          ? {
              ...prev,
              flags_detected: [...draftFlags],
              flag_explanations: { ...explanations },
            }
          : prev
      );

      setSaving(false);
      closeModal();
      toast.success(`${modeLabel} updated`);
      return;
    }

    if (mode === "products") {
      const explanations: Record<string, string> = {};
      for (const k of draftProducts) explanations[k] = (draftProductReasons[k] ?? "").trim();

      const body = {
        products_detected: draftProducts,
        products_explanations: explanations,
      };

      const res = await fetchJson<unknown>(
        `/api/conversations/${encodeURIComponent(conversation.id)}/products`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!res.success) {
        const msg = res.error || "Could not save products.";
        setSaveErr(msg);
        setSaving(false);
        toast.error(`${modeLabel} save failed`, { description: msg });
        return;
      }

      setConversation((prev) =>
        prev
          ? {
              ...prev,
              products_detected: [...draftProducts],
              products_explanations: { ...explanations },
            }
          : prev
      );

      setSaving(false);
      closeModal();
      toast.success(`${modeLabel} updated`);
      return;
    }

    setSaving(false);
  }

  const selectedFlags = pickSelectedFlags(conversation?.flags_detected);
  const selectedProducts = pickSelectedProducts(conversation?.products_detected);

  const currentSentiment = ((conversation?.sentiment_label ?? "neutral").toLowerCase() as string) || "neutral";
  const safeCurrentSentiment: SentimentKey =
    currentSentiment === "positive" || currentSentiment === "negative" || currentSentiment === "neutral"
      ? (currentSentiment as SentimentKey)
      : "neutral";

  const sentimentOptions: SentimentKey[] = ["positive", "neutral", "negative"];
  const flagOptions: FlagKey[] = [...FLAG_CATALOG];
  const productOptions: ProductKey[] = [...PRODUCT_CATALOG];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-2xl font-semibold">Edit conversation</div>
          <div className="text-sm text-muted-foreground">
            Review and correct sentiment, flags, and products.
          </div>
        </div>

        <Button asChild variant="outline">
          <Link href="/conversations">Back to conversations</Link>
        </Button>
      </div>

      {/* Basic info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Basic information</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : err ? (
            <div className="text-sm text-muted-foreground">Could not load: {err}</div>
          ) : !conversation ? (
            <div className="text-sm text-muted-foreground">Conversation not found.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-lg border p-4">
                  <div className="text-xs text-muted-foreground">Conversation ID</div>
                  <div className="mt-1 font-mono text-xs">{conversation.id}</div>
                </div>

                <div className="rounded-lg border p-4">
                  <div className="text-xs text-muted-foreground">Customer</div>
                  <div className="mt-1">
                    <Link
                      href={`/customers/${conversation.customer_id}`}
                      className="underline underline-offset-4 hover:opacity-80"
                      title={customerDisplayName}
                    >
                      {customerNamesLoading ? "Loading..." : customerDisplayName}
                    </Link>
                  </div>
                </div>

                <div className="rounded-lg border p-4 space-y-2">
                  <div>
                    <div className="text-xs text-muted-foreground">Closed count</div>
                    <div className="mt-1 text-sm">{conversation.closed_count ?? 0}</div>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <div className="text-xs text-muted-foreground">First closed at</div>
                      <div className="mt-1 text-sm">{safeFormatDateTime(conversation.created_at)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Last closed at</div>
                      <div className="mt-1 text-sm">{safeFormatDateTime(conversation.last_closed_at)}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <div className="text-xs text-muted-foreground">Organizations</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {orgNamesLoading && orgIds.length > 0 && (
                    <span className="text-sm text-muted-foreground">Loading organizations...</span>
                  )}

                  {!orgNamesLoading && orgIds.length === 0 && (
                    <span className="text-sm text-muted-foreground">None</span>
                  )}

                  {orgIds.map((oid) => {
                    const name = orgNames[oid] ?? oid;
                    return (
                      <Link key={oid} href={`/organizations/${oid}`} className="max-w-65" title={name}>
                        <Badge variant="secondary" className="max-w-65 cursor-pointer">
                          <span className="block max-w-60 truncate">{name}</span>
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <div className="font-medium">Summary</div>
                <div className="mt-2 text-sm leading-6 text-muted-foreground whitespace-pre-wrap">
                  {(conversation.summary ?? "").trim() || "-"}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Sentiment */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Sentiment</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEdit("sentiment")}
              disabled={!conversation}
              className="inline-flex items-center gap-2"
            >
              Edit <Pencil className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {sentimentOptions.map((s) => {
                const selected = conversation ? safeCurrentSentiment === s : false;
                return (
                  <Badge key={s} className={selectedBadgeClass(selected)} title={normalizeKey(s)}>
                    {normalizeKey(s)}
                  </Badge>
                );
              })}
            </div>

            <div className="text-xs text-muted-foreground">
              Reason: {(conversation?.sentiment_reason ?? "").trim() || "-"}
            </div>
          </CardContent>
        </Card>

        {/* Products */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Products</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEdit("products")}
              disabled={!conversation}
              className="inline-flex items-center gap-2"
            >
              Edit <Pencil className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {productOptions.map((p) => {
                const selected = selectedProducts.includes(p);
                return (
                  <Badge
                    key={p}
                    className={selectedBadgeClass(selected)}
                    title={normalizeKey(p, { keepUpper: ["SMS", "AI"] })}
                  >
                    {normalizeKey(p, { keepUpper: ["SMS", "AI"] })}
                  </Badge>
                );
              })}
            </div>

            <div className="text-xs text-muted-foreground">
              Selected: {selectedProducts.length} of {productOptions.length}
            </div>
          </CardContent>
        </Card>

        {/* Flags */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Flags</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEdit("flags")}
              disabled={!conversation}
              className="inline-flex items-center gap-2"
            >
              Edit <Pencil className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {flagOptions.map((f) => {
                const selected = selectedFlags.includes(f);
                return (
                  <Badge key={f} className={selectedBadgeClass(selected)} title={normalizeKey(f)}>
                    {normalizeKey(f)}
                  </Badge>
                );
              })}
            </div>

            <div className="text-xs text-muted-foreground">
              Selected: {selectedFlags.length} of {flagOptions.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={(open) => (!open ? closeModal() : null)}>
        <DialogContent className="max-w-200 w-[85vw] h-[90vh] overflow-y-auto p-0">
          <div className="flex h-full flex-col">
            <DialogHeader className="px-6 pt-6 pb-4 border-b sticky top-0 bg-background z-20">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <DialogTitle className="text-xl">
                    {mode === "sentiment" ? "Edit sentiment" : mode === "flags" ? "Edit flags" : "Edit products"}
                  </DialogTitle>
                  <DialogDescription>
                    {mode === "sentiment"
                      ? "Select one sentiment and provide a reason."
                      : "Select items and provide a reason for each selected item."}
                  </DialogDescription>
                </div>

                <Button variant="ghost" onClick={closeModal} className="h-9 px-2">
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {saveErr && <div className="mt-3 text-sm text-red-600">{saveErr}</div>}
            </DialogHeader>

            <div className="flex-1 overflow-auto px-6 py-5 space-y-5">
              {/* SENTIMENT EDIT */}
              {mode === "sentiment" && (
                <div className="space-y-4">
                  <div className="rounded-lg border p-4">
                    <div className="font-medium">Sentiment</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {sentimentOptions.map((s) => {
                        const selected = draftSentiment === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSentiment(s)}
                            className="text-left"
                            title={normalizeKey(s)}
                          >
                            <Badge className={selectedBadgeClass(selected)}>
                              {selected && <Check className="mr-1 h-3 w-3" />}
                              {normalizeKey(s)}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border p-4 space-y-2">
                    <div className="font-medium">Reason (required)</div>
                    <textarea
                      className="w-full min-h-35 rounded-md border bg-background px-3 py-2 text-sm"
                      placeholder="Why is this sentiment correct?"
                      value={draftSentimentReason}
                      onChange={(e) => setDraftSentimentReason(e.target.value)}
                    />
                    <div className="text-xs text-muted-foreground">
                      Note: changing the sentiment clears this input and you must fill it again.
                    </div>
                  </div>
                </div>
              )}

              {/* FLAGS EDIT */}
              {mode === "flags" && (
                <div className="space-y-5">
                  <div className="rounded-lg border p-4">
                    <div className="font-medium">Flags</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {flagOptions.map((k) => {
                        const selected = draftFlags.includes(k);
                        return (
                          <button key={k} type="button" onClick={() => toggleFlag(k)} className="text-left">
                            <Badge className={selectedBadgeClass(selected)}>
                              {selected && <Check className="mr-1 h-3 w-3" />}
                              {normalizeKey(k)}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 text-xs text-muted-foreground">
                      You must keep at least 1 flag selected.
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-medium">Selected flags</div>

                    {draftFlags.length === 0 ? (
                      <div className="text-sm text-muted-foreground">No flags selected.</div>
                    ) : (
                      <div className="space-y-3">
                        {draftFlags.map((k) => {
                          const reason = draftFlagReasons[k] ?? "";
                          return (
                            <div key={k} className="rounded-lg border p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div className="font-medium">{normalizeKey(k)}</div>
                                <Button type="button" variant="outline" size="sm" onClick={() => toggleFlag(k)}>
                                  Remove
                                </Button>
                              </div>

                              <div className="mt-3">
                                <div className="text-xs text-muted-foreground mb-1">Reason (required)</div>
                                <textarea
                                  className="w-full min-h-27.5 rounded-md border bg-background px-3 py-2 text-sm"
                                  placeholder="Why does this flag apply?"
                                  value={reason}
                                  onChange={(e) =>
                                    setDraftFlagReasons((prev) => ({ ...prev, [k]: e.target.value }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PRODUCTS EDIT */}
              {mode === "products" && (
                <div className="space-y-5">
                  <div className="rounded-lg border p-4">
                    <div className="font-medium">Products</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {productOptions.map((k) => {
                        const selected = draftProducts.includes(k);
                        return (
                          <button key={k} type="button" onClick={() => toggleProduct(k)} className="text-left">
                            <Badge className={selectedBadgeClass(selected)}>
                              {selected && <Check className="mr-1 h-3 w-3" />}
                              {normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 text-xs text-muted-foreground">
                      You must keep at least 1 product selected.
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-medium">Selected products</div>

                    {draftProducts.length === 0 ? (
                      <div className="text-sm text-muted-foreground">No products selected.</div>
                    ) : (
                      <div className="space-y-3">
                        {draftProducts.map((k) => {
                          const reason = draftProductReasons[k] ?? "";
                          return (
                            <div key={k} className="rounded-lg border p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div className="font-medium">
                                  {normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={() => toggleProduct(k)}>
                                  Remove
                                </Button>
                              </div>

                              <div className="mt-3">
                                <div className="text-xs text-muted-foreground mb-1">Reason (required)</div>
                                <textarea
                                  className="w-full min-h-27.5 rounded-md border bg-background px-3 py-2 text-sm"
                                  placeholder="Why does this product apply?"
                                  value={reason}
                                  onChange={(e) =>
                                    setDraftProductReasons((prev) => ({ ...prev, [k]: e.target.value }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeModal} disabled={saving}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={save}
                disabled={saving}
                className="!bg-[var(--chart-1)] hover:!bg-[var(--chart-1)]/90"
              >
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
