// app/customers/page.tsx
"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { ArrowUpDown } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Skeleton } from "../../components/ui/skeleton";
import { Button } from "../../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";

import { useOrganizationNames } from "../hooks/useOrganizationNames";
import { OrgsCell } from "../components/conversations/OrgsCell";

import { useAppLoading } from "../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type CustomerRow = {
  id: string;
  name: string | null;
  email: string | null;
  conversation_count: number | null;
  organization_ids?: string[] | null;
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

type SortBy = "name" | "conversation_count";
type SortDir = "asc" | "desc";

export default function CustomersPage() {
  const { startLoading, stopLoading } = useAppLoading();
  const didShowGlobalLoaderRef = useRef(false);

  const [q, setQ] = useState("");

  const [sortBy, setSortBy] = useState<SortBy>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const pageSize = 20;
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);

  // Fetch customers whenever q/sort/page changes
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      setErr(null);

      // Global loader only on the FIRST fetch for this page
      const useGlobalLoaderThisRun = !didShowGlobalLoaderRef.current;
      if (useGlobalLoaderThisRun) {
        didShowGlobalLoaderRef.current = true;
        startLoading();
      }

      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        params.set("sortBy", sortBy);
        params.set("sortDir", sortDir);
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));

        const json = await fetchJson<CustomersResult>(`/api/customers/search?${params.toString()}`);

        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load customers.");
          setRows([]);
          setTotal(0);
          return;
        }

        const data = json.data;
        setRows(data?.rows ?? []);
        setTotal(typeof data?.total === "number" ? data.total : 0);
      } finally {
        if (mounted) setLoading(false);
        if (useGlobalLoaderThisRun) stopLoading(); // only stop if we started it
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [q, sortBy, sortDir, page, startLoading, stopLoading]);

  const allOrgIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      for (const oid of r.organization_ids ?? []) set.add(oid);
    }
    return Array.from(set);
  }, [rows]);

  const orgNamesResult = useOrganizationNames(allOrgIds);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

  // Reset page when changing inputs, without using an effect
  const onQueryChange = (next: string) => {
    setQ(next);
    setPage(1);
  };

  const toggleSort = (col: SortBy) => {
    if (sortBy !== col) {
      setSortBy(col);
      setSortDir("asc");
      setPage(1);
      return;
    }
    setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    setPage(1);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Search bar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Customers</CardTitle>
          <div className="text-sm text-muted-foreground">Search customers by name</div>
        </CardHeader>

        <CardContent className="space-y-2">
          <div className="max-w-3xl">
            <div className="text-xs text-muted-foreground mb-1">Search Customers</div>
            <Input
              value={q}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Type to filter..."
              title="Search customers"
            />
          </div>

          <div className="text-xs text-muted-foreground">
            {loading ? "Loading..." : `${total} total`}
          </div>
        </CardContent>
      </Card>

      {/* Results table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm">Result List</CardTitle>
            <div className="text-xs text-muted-foreground">Up to {pageSize} customers per page</div>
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

          {!loading && err && <div className="text-sm text-muted-foreground">Could not load customers: {err}</div>}

          {!loading && !err && (
            <div className="w-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-64">
                      <Button
                        type="button"
                        variant="ghost"
                        className="px-0"
                        onClick={() => toggleSort("name")}
                        title="Sort by name"
                      >
                        Name <ArrowUpDown className="ml-2 h-4 w-4" />
                      </Button>
                    </TableHead>

                    <TableHead className="min-w-72">Email</TableHead>

                    <TableHead className="min-w-80">Organizations</TableHead>

                    <TableHead className="min-w-44 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        className="px-0"
                        onClick={() => toggleSort("conversation_count")}
                        title="Sort by conversation count"
                      >
                        Conversations <ArrowUpDown className="ml-2 h-4 w-4" />
                      </Button>
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {rows.map((r) => {
                    const name = (r.name ?? "").trim();
                    const email = (r.email ?? "").trim();
                    const count = r.conversation_count ?? 0;

                    return (
                      <TableRow key={r.id}>
                        <TableCell className="max-w-96">
                          <Link
                            href={`/customers/${r.id}`}
                            className="block truncate underline underline-offset-4 hover:opacity-80"
                            title={name || r.id}
                          >
                            {name || r.id}
                          </Link>
                        </TableCell>

                        <TableCell className="max-w-96">
                          <span className="block truncate text-sm text-muted-foreground" title={email || ""}>
                            {email || "-"}
                          </span>
                        </TableCell>

                        <TableCell>
                          <OrgsCell
                            orgIds={r.organization_ids ?? []}
                            orgNames={orgNamesResult.names}
                            loading={orgNamesResult.loading}
                          />
                        </TableCell>

                        <TableCell className="text-right tabular-nums" title={`${count}`}>
                          {count}
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-sm text-muted-foreground">
                        No results.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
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
    </div>
  );
}
