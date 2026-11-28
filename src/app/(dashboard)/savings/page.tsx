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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/layout/DashboardShell";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "@/components/data/DataState";
import {
  Plus,
  HandCoins,
  Calendar,
  Users,
  Loader2,
} from "lucide-react";
import { formatKwacha, formatDate, formatRelativeTime } from "@/lib/format";
import { parseDecimal } from "@/lib/api/resource-mapper";
import { cn } from "@/lib/utils";
import {
  groupService,
  savingsService,
  type SavingsOverviewData,
} from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { Contribution, Group } from "@/types";

export default function SavingsPage() {
  const [overview, setOverview] = React.useState<SavingsOverviewData | null>(
    null
  );
  const [contributions, setContributions] = React.useState<Contribution[]>([]);
  const [groups, setGroups] = React.useState<Group[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedGroupId, setSelectedGroupId] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [method, setMethod] = React.useState("CASH");
  const [referenceNumber, setReferenceNumber] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [formSuccess, setFormSuccess] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewData, contributionData, groupData] = await Promise.all([
        savingsService.getOverview(),
        savingsService.getContributions(),
        groupService.getAll(),
      ]);
      setOverview(overviewData);
      setContributions(contributionData);
      setGroups(groupData);

      if (groupData.length > 0) {
        setSelectedGroupId((current) => {
          const nextId = current || groupData[0].id;
          const nextGroup =
            groupData.find((g) => g.id === nextId) ?? groupData[0];
          if (nextGroup.contributionAmount) {
            setAmount(String(nextGroup.contributionAmount));
          }
          return nextId;
        });
      }
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load your savings. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);
  const membershipId = selectedGroup?.myMembership?.id;

  const handleGroupChange = (groupId: string) => {
    setSelectedGroupId(groupId);
    const group = groups.find((g) => g.id === groupId);
    if (group?.contributionAmount) {
      setAmount(String(group.contributionAmount));
    }
  };

  const handleRecordContribution = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFormSuccess(null);

    if (!selectedGroupId || !membershipId) {
      setFormError("Select a group you belong to before recording a contribution.");
      return;
    }

    const parsedAmount = parseDecimal(amount);
    if (parsedAmount <= 0) {
      setFormError("Enter a valid contribution amount.");
      return;
    }

    setSubmitting(true);
    try {
      await savingsService.recordContribution({
        group_id: selectedGroupId,
        group_member_id: membershipId,
        savings_cycle_id: selectedGroup?.activeCycle?.id,
        actual_amount: parsedAmount,
        status: "PAID",
        method,
        reference_number: referenceNumber || undefined,
      });

      setFormSuccess("Contribution recorded successfully.");
      setReferenceNumber("");
      await loadData();
    } catch (err) {
      setFormError(
        getApiErrorMessage(
          err,
          "Unable to record your contribution. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { variant: "success" | "secondary" | "destructive" | "warning"; label: string }> = {
      PAID: { variant: "success", label: "Paid" },
      PENDING: { variant: "secondary", label: "Pending" },
      OVERDUE: { variant: "destructive", label: "Overdue" },
      PARTIAL: { variant: "warning", label: "Partial" },
    };
    const s = map[status] ?? map.PENDING;
    return (
      <Badge variant={s.variant} className="text-[10px]">
        {s.label}
      </Badge>
    );
  };

  const totalSaved = parseDecimal(overview?.summary.total_saved);
  const totalExpected = parseDecimal(overview?.summary.total_expected);
  const totalOutstanding = parseDecimal(
    overview?.summary.total_outstanding ?? "0"
  );
  const upcoming = contributions.filter((c) => c.status !== "PAID");

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Savings"
          description="Track your contributions, savings cycles, and outstanding amounts across all your groups."
        />
        <LoadingState message="Loading your savings…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Savings" description="" />
        <ErrorState message={error} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Savings"
        description="Track your contributions, savings cycles, and outstanding amounts across all your groups."
        actions={
          <Button asChild variant="success" size="sm">
            <Link href="#record-contribution">
              <Plus className="mr-1.5 h-4 w-4" /> Record contribution
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Total saved (you)
            </p>
            <p className="mt-2 text-2xl font-bold text-kwacha-dark">
              {formatKwacha(totalSaved)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Database-backed contributions recorded in Kwacha
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Expected
            </p>
            <p className="mt-2 text-2xl font-bold">
              {formatKwacha(totalExpected)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {overview?.summary.contribution_count ?? 0} scheduled contributions
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Outstanding
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-700">
              {formatKwacha(totalOutstanding)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {upcoming.length} upcoming
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Active cycles
            </p>
            <p className="mt-2 text-2xl font-bold text-kwacha-dark">
              {overview?.summary.active_cycles ?? 0}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Across your groups
            </p>
          </CardContent>
        </Card>
      </div>

      <Card id="record-contribution">
        <CardHeader>
          <CardTitle className="text-base">Record a contribution</CardTitle>
          <CardDescription>
            Database-backed flow: Frontend → Laravel API → MySQL. Stellar
            settlement is not used in this phase.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {groups.length === 0 ? (
            <EmptyState
              title="No groups available"
              message="Join a savings group before recording a contribution."
            />
          ) : (
            <form
              onSubmit={handleRecordContribution}
              className="grid gap-4 md:grid-cols-4"
            >
              {formError && (
                <div className="md:col-span-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="md:col-span-4 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                  {formSuccess}
                </div>
              )}
              <div>
                <Label>Group</Label>
                <Select
                  className="mt-1.5"
                  value={selectedGroupId}
                  onChange={(e) => handleGroupChange(e.target.value)}
                  disabled={submitting}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Amount (ZMW)</Label>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="mt-1.5"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div>
                <Label>Method</Label>
                <Select
                  className="mt-1.5"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  disabled={submitting}
                >
                  <option value="CASH">Cash (given to group leader)</option>
                  <option value="MOBILE_MONEY">Mobile Money (MTN / Airtel)</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div>
                <Label>Reference (optional)</Label>
                <Input
                  className="mt-1.5"
                  placeholder="Mobile money ref"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="md:col-span-4 flex justify-end">
                <Button type="submit" variant="success" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Recording…
                    </>
                  ) : (
                    <>
                      <HandCoins className="mr-2 h-4 w-4" />
                      Record payment
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Contribution history</CardTitle>
            <CardDescription className="text-xs">
              Your scheduled and completed contributions from the database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {contributions.length === 0 ? (
              <EmptyState
                title="No contributions recorded yet."
                message="Your savings will appear here after your first contribution."
              />
            ) : (
              <div className="overflow-hidden rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">
                        Contribution
                      </th>
                      <th className="px-4 py-2.5 text-left font-medium">
                        Group
                      </th>
                      <th className="px-4 py-2.5 text-left font-medium">
                        Due
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        Expected
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        Paid
                      </th>
                      <th className="px-4 py-2.5 text-center font-medium">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {contributions.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {c.contributionNumber
                              ? `Cycle · #${c.contributionNumber}`
                              : `#${c.id.slice(-4)}`}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {c.method ?? "—"}
                            {c.paidAt ? ` · ${formatRelativeTime(c.paidAt)}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">
                              {c.groupName ?? c.groupId}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm">{formatDate(c.dueDate)}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          {formatKwacha(c.expectedAmount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={cn(
                              "font-semibold",
                              c.actualAmount > 0
                                ? "text-kwacha-dark"
                                : "text-muted-foreground"
                            )}
                          >
                            {c.actualAmount > 0
                              ? formatKwacha(c.actualAmount)
                              : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {statusBadge(c.status)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Savings cycles</CardTitle>
              <CardDescription className="text-xs">
                Active cycles you are contributing into.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(overview?.cycles ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active savings cycles yet.
                </p>
              ) : (
                overview?.cycles.map((cyc) => {
                  const pct =
                    cyc.progressPct ??
                    (cyc.totalExpectedAmount > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (cyc.totalCollectedAmount /
                              cyc.totalExpectedAmount) *
                              100
                          )
                        )
                      : 0);

                  return (
                    <div
                      key={cyc.id}
                      className="rounded-lg border bg-muted/20 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">
                            {cyc.name ?? `Cycle ${cyc.cycleNumber}`}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {cyc.groupName ?? cyc.groupId}
                          </div>
                        </div>
                        <Badge
                          variant={
                            cyc.status === "ACTIVE" ? "success" : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {cyc.status}
                        </Badge>
                      </div>
                      <div className="mb-1.5 mt-3 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Collected</span>
                        <span className="font-medium">
                          {formatKwacha(cyc.totalCollectedAmount)} /{" "}
                          {formatKwacha(cyc.totalExpectedAmount)}
                        </span>
                      </div>
                      <Progress value={pct} />
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" />
                          {cyc.contributionFrequency}
                        </div>
                        <div className="flex items-center justify-end gap-1 text-muted-foreground">
                          <HandCoins className="h-3.5 w-3.5" />
                          {formatKwacha(cyc.contributionAmount)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
