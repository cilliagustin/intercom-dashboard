"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type CustomerRow = {
  id: string;
  name: string | null;
  email: string | null;
  conversation_count: number;
};

type CustomersResult = {
  rows: CustomerRow[];
  total: number;
  page: number;
  pageSize: number;
};

async function fetchJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

export function OrganizationCustomersDialog({
  open,
  onOpenChange,
  orgId,
  orgName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string | null;
  orgName: string | null;
}) {
  const pageSize = 20;

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);

  // If you want page reset when opening a new org:
  // Prefer doing it in the parent by giving this dialog a key:
  // <OrganizationCustomersDialog key={activeOrgId ?? "none"} ... />

  useEffect(() => {
    let mounted = true;
    if (!open || !orgId) return;

    const load = async () => {
      setLoading(true);
      setErr(null);

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));

      const json = await fetchJson<CustomersResult>(
        `/api/organizations/${orgId}/customers?${params.toString()}`
      );

      if (!mounted) return;

      if (!json.success) {
        setErr(typeof json.error === "string" ? json.error : "Could not load customers.");
        setRows([]);
        setTotal(0);
        setLoading(false);
        return;
      }

      setRows(json.data.rows ?? []);
      setTotal(typeof json.data.total === "number" ? json.data.total : 0);
      setLoading(false);
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [open, orgId, page]);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

  const title = (orgName ?? "").trim() || "Organization customers";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-xs">
            {loading ? "Loading..." : `${total} customers`}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {!loading && err && (
          <div className="text-sm text-muted-foreground">Could not load customers: {err}</div>
        )}

        {!loading && !err && (
          <div className="w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-56">Customer</TableHead>
                  <TableHead className="min-w-56">Email</TableHead>
                  <TableHead className="min-w-32 text-right">Conversations</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-64">
                      <Link
                        href={`/customers/${c.id}`}
                        className="block truncate underline underline-offset-4 hover:opacity-80"
                        title={c.name ?? c.id}
                      >
                        {(c.name ?? "").trim() || c.id}
                      </Link>
                    </TableCell>

                    <TableCell className="max-w-64">
                      <span className="block truncate text-sm text-muted-foreground" title={c.email ?? ""}>
                        {c.email || "-"}
                      </span>
                    </TableCell>

                    <TableCell className="text-right tabular-nums">{c.conversation_count ?? 0}</TableCell>
                  </TableRow>
                ))}

                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-sm text-muted-foreground">
                      No customers found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {!loading && !err && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>

            <div className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
