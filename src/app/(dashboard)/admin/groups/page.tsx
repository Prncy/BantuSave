"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/layout/DashboardShell";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "@/components/data/DataState";
import { Search, Filter, Building2, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { formatKwacha, formatDate } from "@/lib/format";
import { adminService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { Group } from "@/types";

const STATUS_VARIANTS: Record<string, string> = {
  ACTIVE: "success",
  INACTIVE: "secondary",
  SUSPENDED: "destructive",
  PENDING_APPROVAL: "warning",
};

export default function AdminGroupsPage() {
  const [groups, setGroups] = React.useState<Group[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);
  const perPage = 20;

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getGroups({
        search: search || undefined,
        status: status || undefined,
        per_page: perPage,
        page,
      });
      setGroups(res.groups);
      setTotal(res.total);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load groups."));
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  React.useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.ceil(total / perPage);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Groups"
        description={`${total} savings groups registered.`}
        actions={
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <Filter className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
        }
      />

      {/* Filters */}
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <Label className="text-xs">Search</Label>
            <div className="relative mt-1.5">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Group name or code…"
                className="pl-9"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Status</Label>
            <Select
              className="mt-1.5"
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            >
              <option value="">All</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_APPROVAL">Pending</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button variant="outline" className="w-full" onClick={() => { setSearch(""); setStatus(""); setPage(1); }}>
              Clear filters
            </Button>
          </div>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading groups…" />
      ) : groups.length === 0 ? (
        <EmptyState title="No groups found" message="Try adjusting your search filters." />
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Groups ({total})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Name</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Code</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Members</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Savings</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Loans</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {groups.map((g) => (
                      <tr key={g.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-medium">{g.name}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{g.groupCode}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={(STATUS_VARIANTS[g.status] ?? "outline") as any}
                            className="text-[10px]"
                          >
                            {g.statusLabel ?? g.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="flex items-center justify-end gap-1">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {g.memberCount}
                            {g.maxMembers ? `/${g.maxMembers}` : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-kwacha-dark">
                          {formatKwacha(g.currentSavings)}
                        </td>
                        <td className="px-4 py-3 text-right text-amber-700">
                          {formatKwacha(g.totalLoansOutstanding)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(g.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages} · {total} groups
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || loading}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

