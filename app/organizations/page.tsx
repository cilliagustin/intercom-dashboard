// app/organizations/page.tsx
"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";

import { OrganizationCustomersDialog } from "../components/organizations/OrganizationCustomersDialog";
import { useAppLoading } from "../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type OrgRow = {
  id: string;
  name: string | null;
  conversation_count: number;
  closed_conversation_count: number;
  last_closed_at: string | null;
  customer_count: number;
  total_count: number;
};

type OrgsResult = {
  rows: OrgRow[];
  total: number;
  page: number;
  pageSize: number;
};

async function fetchJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

function safeFormatDateTime(iso?: string | null) {
  if (!iso) return "-";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MM/dd/yyyy HH:mm");
}

export default function OrganizationsPage() {
  const { startLoading, stopLoading } = useAppLoading();
  const didShowGlobalLoaderRef = useRef(false);

  const pageSize = 20;

  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<OrgRow[]>([]);
  const [total, setTotal] = useState(0);

  // Customers modal state
  const [customersOpen, setCustomersOpen] = useState(false);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [activeOrgName, setActiveOrgName] = useState<string | null>(null);

  // Fetch orgs whenever q/page changes
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const useGlobalLoaderThisRun = !didShowGlobalLoaderRef.current;
      if (useGlobalLoaderThisRun) {
        didShowGlobalLoaderRef.current = true;
        startLoading();
      }

      setLoading(true);
      setErr(null);

      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));

        const json = await fetchJson<OrgsResult>(`/api/organizations/search?${params.toString()}`);
        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load organizations.");
          setRows([]);
          setTotal(0);
          return;
        }

        setRows(json.data.rows ?? []);
        setTotal(typeof json.data.total === "number" ? json.data.total : 0);
      } finally {
        if (mounted) setLoading(false);
        if (useGlobalLoaderThisRun) stopLoading();
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [q, page, startLoading, stopLoading, pageSize]);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

  const openCustomers = (org: OrgRow) => {
    setActiveOrgId(org.id);
    setActiveOrgName((org.name ?? "").trim() || org.id);
    setCustomersOpen(true);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Organizations</CardTitle>
          <div className="text-sm text-muted-foreground">
            Search organizations by name and browse key stats.
          </div>
        </CardHeader>
      </Card>

      {/* Search */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Search</CardTitle>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="w-full md:max-w-md">
            <Input
              placeholder="Search organization name..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="text-xs text-muted-foreground">
            {loading ? "Loading..." : `${total} results`}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-sm">Results</CardTitle>
            <div className="text-xs text-muted-foreground">Up to {pageSize} organizations per page</div>
          </div>

          <div className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </div>
        </CardHeader>

        <CardContent>
          {loading && (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}

          {!loading && err && (
            <div className="text-sm text-muted-foreground">Could not load organizations: {err}</div>
          )}

          {!loading && !err && (
            <div className="w-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-80">Organization</TableHead>
                    <TableHead className="min-w-44">Last closed</TableHead>
                    <TableHead className="min-w-32 text-right">Conversations</TableHead>
                    <TableHead className="min-w-36 text-right">Customers</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {rows.map((r) => {
                    const orgLabel = (r.name ?? "").trim() || r.id;
                    const cCount = r.customer_count ?? 0;
                    const customerLabel = `${cCount} customer${cCount === 1 ? "" : "s"}`;

                    return (
                      <TableRow key={r.id}>
                        <TableCell className="max-w-[520px]">
                          <Link
                            href={`/organizations/${r.id}`}
                            className="block truncate underline underline-offset-4 hover:opacity-80"
                            title={orgLabel}
                          >
                            {orgLabel}
                          </Link>
                        </TableCell>

                        <TableCell className="text-xs" title={r.last_closed_at ?? ""}>
                          {safeFormatDateTime(r.last_closed_at)}
                        </TableCell>

                        <TableCell className="text-right tabular-nums">
                          {r.conversation_count ?? 0}
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-8"
                            onClick={() => openCustomers(r)}
                            disabled={cCount === 0}
                            title="View customers"
                          >
                            {customerLabel}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-sm text-muted-foreground">
                        No organizations found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {!loading && !err && (
            <div className="flex items-center justify-between gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                title="Previous page"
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
                title="Next page"
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <OrganizationCustomersDialog
        key={activeOrgId ?? "none"}
        open={customersOpen}
        onOpenChange={setCustomersOpen}
        orgId={activeOrgId}
        orgName={activeOrgName}
      />
    </div>
  );
}
