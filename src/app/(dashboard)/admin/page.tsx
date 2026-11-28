"use client";

import * as React from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/layout/DashboardShell";
import {
  Users,
  Building2,
  HandCoins,
  Wallet,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  CircleDollarSign,
  Banknote,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRightLeft,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatKwacha, formatCompactKwacha, formatRelativeTime } from "@/lib/format";
import { adminService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import { StellarTestnetDevTool } from "@/components/stellar";
import type { AdminOverview, LeadershipChangeRequest } from "@/types";
import { cn } from "@/lib/utils";

function MetricCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
  href,
  loading,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
  href?: string;
  loading?: boolean;
}) {
  const accentMap: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-brand-50 text-kwacha-dark",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    rose: "bg-rose-50 text-rose-700",
  };

  const inner = (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="mt-2">
              {loading ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <p className="text-2xl font-bold tracking-tight">{value}</p>
              )}
            </div>
            {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-lg",
              accentMap[accent ?? "blue"]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function AdminOverviewPage() {
  const [overview, setOverview] = React.useState<AdminOverview | null>(null);
  const [leadershipRequests, setLeadershipRequests] = React.useState<LeadershipChangeRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [approveModalReq, setApproveModalReq] = React.useState<LeadershipChangeRequest | null>(null);
  const [rejectModalReq, setRejectModalReq] = React.useState<LeadershipChangeRequest | null>(null);
  const [reviewNotes, setReviewNotes] = React.useState("");
  const [rejectionReason, setRejectionReason] = React.useState("");
  const [actionLoading, setActionLoading] = React.useState(false);
  const [actionFeedback, setActionFeedback] = React.useState<{ success: boolean; message: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewData, reqsData] = await Promise.all([
        adminService.getOverview(),
        adminService.getLeadershipRequests({ status: "PENDING" }),
      ]);
      setOverview(overviewData);
      setLeadershipRequests(reqsData.requests);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load admin overview."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async () => {
    if (!approveModalReq) return;
    setActionLoading(true);
    setActionFeedback(null);
    try {
      await adminService.approveLeadershipRequest(approveModalReq.id, reviewNotes.trim() || undefined);
      setActionFeedback({ success: true, message: "Leadership change approved. Group leadership updated atomically." });
      setApproveModalReq(null);
      setReviewNotes("");
      await load();
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err) {
      setActionFeedback({ success: false, message: getApiErrorMessage(err, "Failed to approve leadership change.") });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectModalReq || !rejectionReason.trim()) return;
    setActionLoading(true);
    setActionFeedback(null);
    try {
      await adminService.rejectLeadershipRequest(rejectModalReq.id, rejectionReason.trim());
      setActionFeedback({ success: true, message: "Leadership change request rejected." });
      setRejectModalReq(null);
      setRejectionReason("");
      await load();
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err) {
      setActionFeedback({ success: false, message: getApiErrorMessage(err, "Failed to reject leadership change.") });
    } finally {
      setActionLoading(false);
    }
  };

  const m = overview?.metrics;
  const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
    CONTRIBUTION: HandCoins,
    LOAN_REPAYMENT: Banknote,
    LOAN_DISBURSEMENT: Wallet,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Overview"
        description="Platform-wide metrics and recent financial activity."
        actions={
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={cn("mr-1.5 h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total users"
          value={m ? String(m.totalUsers) : "—"}
          sub={m ? `${m.activeUsers} active` : undefined}
          icon={Users}
          accent="blue"
          href="/admin/users"
          loading={loading}
        />
        <MetricCard
          title="Total groups"
          value={m ? String(m.totalGroups) : "—"}
          sub={m ? `${m.activeGroups} active` : undefined}
          icon={Building2}
          accent="violet"
          href="/admin/groups"
          loading={loading}
        />
        <MetricCard
          title="Contributions volume"
          value={m ? formatCompactKwacha(m.totalContributionsVolume) : "—"}
          icon={TrendingUp}
          accent="green"
          loading={loading}
        />
        <MetricCard
          title="Loans outstanding"
          value={m ? formatCompactKwacha(m.totalLoansOutstanding) : "—"}
          sub={m ? `${m.activeLoansCount} active loans` : undefined}
          icon={Wallet}
          accent="amber"
          href="/admin/transactions"
          loading={loading}
        />
      </div>

      {actionFeedback && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg border p-4 text-sm",
            actionFeedback.success
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-destructive/40 bg-destructive/5 text-destructive"
          )}
        >
          {actionFeedback.success ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {actionFeedback.message}
        </div>
      )}

      {/* Leadership Change Requests Section */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold">
                Leadership Change Requests
              </CardTitle>
              {leadershipRequests.length > 0 && (
                <Badge variant="warning" className="text-xs">
                  {leadershipRequests.length} pending
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Supervise and authorize group leader transitions requested by groups. Platform Admin approval is required.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {leadershipRequests.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No pending leadership change requests. All groups have an active Group Leader.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3">Current Leader</th>
                    <th className="px-4 py-3">Proposed Leader</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Requested</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {leadershipRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {req.group?.name ?? req.groupId}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {req.group?.groupCode ?? "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {req.currentLeader
                            ? `${req.currentLeader.firstName} ${req.currentLeader.lastName}`
                            : req.currentLeaderId}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {req.currentLeader?.email ?? "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-brand-700">
                          {req.proposedNewLeader
                            ? `${req.proposedNewLeader.firstName} ${req.proposedNewLeader.lastName}`
                            : req.proposedNewLeaderId}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {req.proposedNewLeader?.email ?? "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="truncate text-xs text-foreground" title={req.reason}>
                          {req.reason}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatRelativeTime(req.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <Button
                          variant="success"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => {
                            setApproveModalReq(req);
                            setReviewNotes("");
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => {
                            setRejectModalReq(req);
                            setRejectionReason("");
                          }}
                        >
                          Reject
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Recent platform activity</CardTitle>
              <CardDescription className="text-xs">
                Latest transactions across all groups.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href="/admin/transactions">
                All transactions <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))
            ) : (overview?.recentActivity ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No recent activity.
              </p>
            ) : (
              (overview?.recentActivity ?? []).map((txn) => {
                const Icon = typeIcon[txn.type] ?? CircleDollarSign;
                const isCredit = txn.type === "CONTRIBUTION" || txn.type === "LOAN_DISBURSEMENT";
                return (
                  <div key={txn.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                        isCredit ? "bg-brand-50 text-kwacha" : "bg-amber-50 text-amber-700"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{txn.description ?? txn.type.replace(/_/g, " ")}</p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{txn.groupName ?? "—"}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(txn.transactionDate)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn("text-sm font-semibold", isCredit ? "text-kwacha-dark" : "text-amber-700")}>
                        {isCredit ? "+" : "-"}{formatKwacha(txn.amount)}
                      </p>
                      <Badge variant="outline" className="text-[10px]">{txn.status}</Badge>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick links</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                { href: "/admin/users", label: "Manage users", icon: Users },
                { href: "/admin/groups", label: "Manage groups", icon: Building2 },
                { href: "/admin/transactions", label: "Transaction ledger", icon: HandCoins },
              ].map(({ href, label, icon: Icon }) => (
                <Button key={href} asChild variant="outline" className="w-full justify-start">
                  <Link href={href}>
                    <Icon className="mr-2 h-4 w-4" />
                    {label}
                  </Link>
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Developer Tools: Stellar Testnet Transaction Verification */}
      <div className="pt-2">
        <StellarTestnetDevTool />
      </div>

      {/* Approve Leadership Change Modal */}
      {approveModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-md rounded-xl bg-card p-6 shadow-xl border">
            <button
              onClick={() => setApproveModalReq(null)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4">
              <h3 className="text-lg font-semibold">Approve Leadership Change</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Authorizing this change will atomically transfer group leadership and notify members.
              </p>
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs mb-4">
              <div>
                <span className="text-muted-foreground">Group: </span>
                <span className="font-medium text-foreground">{approveModalReq.group?.name ?? approveModalReq.groupId}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Current Leader: </span>
                <span className="font-medium text-foreground">
                  {approveModalReq.currentLeader
                    ? `${approveModalReq.currentLeader.firstName} ${approveModalReq.currentLeader.lastName}`
                    : approveModalReq.currentLeaderId}
                </span>
                <span className="text-muted-foreground"> (will become Member)</span>
              </div>
              <div>
                <span className="text-muted-foreground">New Leader: </span>
                <span className="font-medium text-brand-700">
                  {approveModalReq.proposedNewLeader
                    ? `${approveModalReq.proposedNewLeader.firstName} ${approveModalReq.proposedNewLeader.lastName}`
                    : approveModalReq.proposedNewLeaderId}
                </span>
                <span className="text-muted-foreground"> (will become Group Leader)</span>
              </div>
              <div>
                <span className="text-muted-foreground">Reason: </span>
                <span className="italic text-foreground">&ldquo;{approveModalReq.reason}&rdquo;</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="reviewNotes" className="text-xs font-medium">
                  Review Notes (Optional)
                </Label>
                <Input
                  id="reviewNotes"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="e.g. Approved per support ticket #1024"
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setApproveModalReq(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="success"
                  size="sm"
                  onClick={handleApprove}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Processing…" : "Confirm Approval"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Leadership Change Modal */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-md rounded-xl bg-card p-6 shadow-xl border">
            <button
              onClick={() => setRejectModalReq(null)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4">
              <h3 className="text-lg font-semibold text-destructive">Reject Leadership Request</h3>
              <p className="text-xs text-muted-foreground mt-1">
                The current Group Leader will remain in place. A documented rejection reason is required.
              </p>
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs mb-4">
              <div>
                <span className="text-muted-foreground">Group: </span>
                <span className="font-medium text-foreground">{rejectModalReq.group?.name ?? rejectModalReq.groupId}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Proposed Leader: </span>
                <span className="font-medium text-foreground">
                  {rejectModalReq.proposedNewLeader
                    ? `${rejectModalReq.proposedNewLeader.firstName} ${rejectModalReq.proposedNewLeader.lastName}`
                    : rejectModalReq.proposedNewLeaderId}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="rejectionReason" className="text-xs font-medium">
                  Rejection Reason (Required)
                </Label>
                <textarea
                  id="rejectionReason"
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this request is being declined…"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectModalReq(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleReject}
                  disabled={actionLoading || !rejectionReason.trim()}
                >
                  {actionLoading ? "Rejecting…" : "Confirm Rejection"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

