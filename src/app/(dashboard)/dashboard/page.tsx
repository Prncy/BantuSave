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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  HandCoins,
  Users,
  Wallet,
  Calendar,
  ArrowUpRight,
  Plus,
  UsersRound,
  Banknote,
  ArrowRight,
  CircleDollarSign,
  Clock,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "@/components/layout/DashboardShell";
import { cn } from "@/lib/utils";
import {
  formatKwacha,
  formatCompactKwacha,
  formatDate,
  formatRelativeTime,
  daysUntil,
  getInitials,
} from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { getTimeGreeting } from "@/lib/greeting";
import { dashboardService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { DashboardOverview } from "@/types";

function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  accent,
  loading,
}: {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  trend?: string;
  accent?: "green" | "blue" | "amber" | "violet";
  href?: string;
  loading?: boolean;
}) {
  const accentClasses: Record<string, string> = {
    green: "bg-brand-50 text-kwacha-dark",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="mt-2 flex items-baseline gap-2">
              {loading ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <>
                  <p className="text-2xl font-bold tracking-tight">{value}</p>
                  {trend && (
                    <Badge variant="success" className="text-[10px]">
                      <ArrowUpRight className="mr-0.5 h-3 w-3" />
                      {trend}
                    </Badge>
                  )}
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{description}</p>
          </div>
          <div
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-lg",
              accentClasses[accent ?? "green"]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickActions() {
  const actions = [
    {
      label: "Make Contribution",
      icon: HandCoins,
      href: "/savings",
      variant: "success" as const,
    },
    {
      label: "Join Group",
      icon: UsersRound,
      href: "/groups",
      variant: "default" as const,
    },
    {
      label: "Request Loan",
      icon: Banknote,
      href: "/loans",
      variant: "default" as const,
    },
    {
      label: "View Groups",
      icon: Users,
      href: "/groups",
      variant: "outline" as const,
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick actions</CardTitle>
        <CardDescription className="text-xs">
          Common tasks you can do right now.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          {actions.map((action) => (
            <Button
              key={action.label}
              asChild
              variant={action.variant}
              className="h-auto w-full flex-col items-start justify-start gap-2 py-4 text-left"
            >
              <Link href={action.href}>
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-background/20">
                  <action.icon className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium">{action.label}</span>
              </Link>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function RecentActivity({
  items,
  loading,
}: {
  items: DashboardOverview["recentActivity"];
  loading: boolean;
}) {
  const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
    CONTRIBUTION: HandCoins,
    LOAN_REPAYMENT: Banknote,
    LOAN_DISBURSEMENT: Wallet,
  };

  const statusVariant: Record<string, string> = {
    COMPLETED: "success",
    PENDING: "warning",
  };

  return (
    <Card className="h-full">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Recent activity</CardTitle>
          <CardDescription className="text-xs">
            Your latest contributions and loan payments.
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="text-xs">
          <Link href="/savings">
            View all <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="divide-y">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No recent activity yet.
          </p>
        ) : (
          items.map((txn) => {
            const Icon = typeIcon[txn.type] ?? CircleDollarSign;
            const isCredit =
              txn.type === "CONTRIBUTION" || txn.type === "LOAN_DISBURSEMENT";
            return (
              <div
                key={txn.id}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                    isCredit
                      ? "bg-brand-50 text-kwacha"
                      : "bg-amber-50 text-amber-700"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium">
                      {txn.description}
                    </p>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatRelativeTime(txn.transactionDate)}</span>
                    <span>·</span>
                    <Badge
                      variant={(statusVariant[txn.status] ?? "outline") as any}
                      className="text-[10px]"
                    >
                      {txn.status.toLowerCase()}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      isCredit ? "text-kwacha-dark" : "text-amber-700"
                    )}
                  >
                    {isCredit ? "+" : "-"}
                    {formatKwacha(txn.amount)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {txn.transactionNumber}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

function GroupSummaries({
  groups,
  loading,
}: {
  groups: DashboardOverview["groupSummaries"];
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Group overview</CardTitle>
          <CardDescription className="text-xs">
            Savings groups you are part of.
          </CardDescription>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/groups">
            <Plus className="mr-1 h-4 w-4" /> New group
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border p-4 space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-xl" />
                <div className="space-y-1 flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-2 w-full" />
            </div>
          ))
        ) : groups.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            You haven&apos;t joined a group yet.{" "}
            <Link href="/groups" className="text-kwacha hover:underline">
              Browse groups
            </Link>
          </p>
        ) : (
          groups.map((row) => (
            <Link
              key={row.id}
              href={`/groups/${row.id}`}
              className="group block rounded-xl border p-4 transition-all hover:border-kwacha/40 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-kwacha to-kwacha-dark text-white font-bold">
                    {row.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold group-hover:text-kwacha-dark">
                        {row.name}
                      </p>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {row.roleLabel ?? row.role}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground truncate">
                      {row.location ?? "Zambia"} · {row.memberCount} members
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-muted-foreground">Saved</div>
                  <div className="text-sm font-bold text-kwacha-dark">
                    {formatCompactKwacha(row.totalSaved)}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Cycle progress</span>
                  <span className="font-medium">{row.cycleProgress}%</span>
                </div>
                <Progress value={row.cycleProgress} />
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatKwacha(row.contributionAmount)} ·{" "}
                    {row.contributionFrequency}
                  </span>
                  <span className="flex items-center gap-1 text-kwacha-dark group-hover:underline">
                    Open <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = React.useState<DashboardOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load your dashboard. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!user) return null;

  const nextContribDays = overview?.nextContribution?.dueDate
    ? daysUntil(overview.nextContribution.dueDate)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${getTimeGreeting()}, ${user.firstName} 👋`}
        description="Here's a summary of your savings groups, contributions and loans."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/groups">
                <Users className="mr-1.5 h-4 w-4" /> My groups
              </Link>
            </Button>
            {error ? (
              <Button variant="outline" size="sm" onClick={loadDashboard}>
                <RefreshCw className="mr-1.5 h-4 w-4" /> Retry
              </Button>
            ) : (
              <Button asChild variant="success" size="sm">
                <Link href="/savings">
                  <Plus className="mr-1.5 h-4 w-4" /> Make contribution
                </Link>
              </Button>
            )}
          </>
        }
      />

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total savings"
          value={overview ? formatCompactKwacha(overview.totalSavings) : "—"}
          icon={HandCoins}
          description={
            overview
              ? `Across ${overview.activeGroupsCount} active group${overview.activeGroupsCount === 1 ? "" : "s"}`
              : "Loading…"
          }
          accent="green"
          href="/savings"
          loading={loading}
        />
        <StatCard
          title="Active groups"
          value={overview ? String(overview.activeGroupsCount) : "—"}
          icon={Users}
          description="You are a member of these groups"
          accent="blue"
          href="/groups"
          loading={loading}
        />
        <StatCard
          title="Outstanding loan"
          value={
            overview ? formatCompactKwacha(overview.outstandingLoanBalance) : "—"
          }
          icon={Wallet}
          description={
            overview?.activeLoansCount
              ? `${overview.activeLoansCount} active loan${overview.activeLoansCount === 1 ? "" : "s"}`
              : "No active loans"
          }
          accent="amber"
          href="/loans"
          loading={loading}
        />
        <StatCard
          title="Next contribution"
          value={
            overview?.nextContribution
              ? formatCompactKwacha(overview.nextContribution.amount)
              : "—"
          }
          icon={Calendar}
          description={
            nextContribDays !== null
              ? nextContribDays === 0
                ? "Due today"
                : nextContribDays > 0
                ? `In ${nextContribDays} day${nextContribDays === 1 ? "" : "s"}`
                : `${Math.abs(nextContribDays)} day${Math.abs(nextContribDays) === 1 ? "" : "s"} overdue`
              : overview
              ? "No upcoming contribution"
              : "Loading…"
          }
          accent="violet"
          href="/savings"
          loading={loading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {(loading || overview?.nextContribution) && (
            <div className="rounded-xl border bg-gradient-to-br from-kwacha/10 via-background to-background p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <Avatar className="h-14 w-14">
                    <AvatarFallback className="text-lg">
                      {getInitials(user.firstName, user.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    {loading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-5 w-40" />
                        <Skeleton className="h-4 w-56" />
                      </div>
                    ) : overview?.nextContribution ? (
                      <>
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold">
                            {overview.nextContribution.groupName ?? "Your Group"}
                          </h2>
                          <Badge variant="success" className="text-[10px]">
                            Next due
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Savings contribution
                          {overview.nextContribution.dueDate
                            ? ` · due ${formatDate(overview.nextContribution.dueDate)}`
                            : ""}
                        </p>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Amount</div>
                    {loading ? (
                      <Skeleton className="mt-1 h-7 w-24" />
                    ) : (
                      <div className="text-2xl font-bold text-kwacha-dark">
                        {overview?.nextContribution
                          ? formatKwacha(overview.nextContribution.amount)
                          : "—"}
                      </div>
                    )}
                  </div>
                  <Button asChild variant="success" size="lg">
                    <Link href="/savings">
                      Pay now <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          )}

          <RecentActivity
            items={overview?.recentActivity ?? []}
            loading={loading}
          />
        </div>

        <div className="space-y-6">
          <QuickActions />
        </div>
      </div>

      <GroupSummaries
        groups={overview?.groupSummaries ?? []}
        loading={loading}
      />
    </div>
  );
}
