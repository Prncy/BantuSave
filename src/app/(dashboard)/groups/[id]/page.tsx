"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
} from "@/components/data/DataState";
import {
  ArrowLeft,
  Users,
  HandCoins,
  Calendar,
  MapPin,
  TrendingUp,
  Plus,
  Download,
  MoreHorizontal,
  CheckCircle2,
  AlertCircle,
  Shield,
  ShieldCheck,
  Save,
  Trash2,
  Clock,
  ArrowRightLeft,
  X,
} from "lucide-react";
import { formatKwacha, formatDate, formatRelativeTime } from "@/lib/format";
import { groupService, savingsService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import type { Contribution, GroupDetail, LeadershipChangeRequest } from "@/types";

function formatGroupRole(role?: string | null): string {
  if (!role) return "Member";
  if (role === "GROUP_ADMIN" || role === "TREASURER") {
    return "Group Leader";
  }
  return "Member";
}

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const { user } = useAuth();

  const [group, setGroup] = React.useState<GroupDetail | null>(null);
  const [contributions, setContributions] = React.useState<Contribution[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = React.useState<"overview" | "governance">("overview");

  // Rules governance state
  const [editableRules, setEditableRules] = React.useState<
    Array<{ rule_key: string; rule_value: string; rule_type?: string; description?: string }>
  >([]);
  const [savingRules, setSavingRules] = React.useState(false);
  const [rulesSuccess, setRulesSuccess] = React.useState(false);
  const [rulesError, setRulesError] = React.useState<string | null>(null);

  // Member governance state
  const [updatingMemberId, setUpdatingMemberId] = React.useState<string | null>(null);
  const [memberFeedback, setMemberFeedback] = React.useState<{
    id: string;
    success: boolean;
    message: string;
  } | null>(null);

  // Leadership change state
  const [leadershipRequests, setLeadershipRequests] = React.useState<LeadershipChangeRequest[]>([]);
  const [leadershipModalOpen, setLeadershipModalOpen] = React.useState(false);
  const [proposedLeaderId, setProposedLeaderId] = React.useState("");
  const [changeReason, setChangeReason] = React.useState("");
  const [submittingLeadership, setSubmittingLeadership] = React.useState(false);
  const [cancellingRequestId, setCancellingRequestId] = React.useState<string | null>(null);
  const [leadershipError, setLeadershipError] = React.useState<string | null>(null);
  const [leadershipSuccess, setLeadershipSuccess] = React.useState<string | null>(null);

  const loadGroup = React.useCallback(async () => {
    if (!groupId) return;

    setLoading(true);
    setError(null);

    try {
      const [groupData, contributionData] = await Promise.all([
        groupService.getById(groupId),
        savingsService.getContributions({ group_id: groupId }),
      ]);

      if (!groupData) {
        setError("This group was not found or you do not have access.");
        setGroup(null);
        return;
      }

      setGroup(groupData);
      setContributions(contributionData);

      // Load leadership change requests if user is leader or admin
      try {
        const reqs = await groupService.getLeadershipRequests(groupId);
        setLeadershipRequests(reqs);
      } catch {
        // Silently catch if not allowed
      }

      // Initialize editable rules
      const rules = (groupData.rules ?? []).map((r) => ({
        rule_key: r.ruleKey,
        rule_value: r.ruleValue,
        rule_type: r.ruleType,
        description: r.description ?? undefined,
      }));
      setEditableRules(
        rules.length > 0
          ? rules
          : [
              { rule_key: "max_loan_ratio", rule_value: "3.0", description: "Max multiplier of member savings" },
              { rule_key: "interest_rate", rule_value: "10.0", description: "Standard flat interest percentage" },
              { rule_key: "max_loan_duration_months", rule_value: "6", description: "Maximum term in months" },
            ]
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load this group. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  React.useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  const canManageGroup =
    group?.myMembership?.roleInGroup === "GROUP_ADMIN" ||
    group?.myMembership?.roleInGroup === "TREASURER" ||
    user?.role === "PLATFORM_ADMIN";

  const isCurrentLeader =
    group?.myMembership?.roleInGroup === "GROUP_ADMIN" ||
    group?.myMembership?.roleInGroup === "TREASURER";

  const pendingLeadershipRequest = leadershipRequests.find(
    (r) => r.status === "PENDING"
  );

  const eligibleCandidates = (group?.members ?? []).filter(
    (m) =>
      m.status === "ACTIVE" &&
      m.roleInGroup === "MEMBER" &&
      m.userId !== user?.id
  );

  const handleCreateLeadershipRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId || !proposedLeaderId || !changeReason.trim()) return;
    setSubmittingLeadership(true);
    setLeadershipError(null);
    try {
      await groupService.createLeadershipRequest(groupId, {
        proposed_new_leader_id: proposedLeaderId,
        reason: changeReason.trim(),
      });
      setLeadershipSuccess("Leadership change request submitted for Platform Admin review.");
      setLeadershipModalOpen(false);
      setProposedLeaderId("");
      setChangeReason("");
      await loadGroup();
      setTimeout(() => setLeadershipSuccess(null), 4000);
    } catch (err) {
      setLeadershipError(getApiErrorMessage(err, "Failed to submit leadership request."));
    } finally {
      setSubmittingLeadership(false);
    }
  };

  const handleCancelLeadershipRequest = async (requestId: string) => {
    if (!groupId) return;
    setCancellingRequestId(requestId);
    try {
      await groupService.cancelLeadershipRequest(groupId, requestId);
      setLeadershipSuccess("Leadership change request cancelled.");
      await loadGroup();
      setTimeout(() => setLeadershipSuccess(null), 4000);
    } catch (err) {
      alert(getApiErrorMessage(err, "Failed to cancel request."));
    } finally {
      setCancellingRequestId(null);
    }
  };

  const handleSaveRules = async () => {
    if (!groupId) return;
    setSavingRules(true);
    setRulesError(null);
    setRulesSuccess(false);

    try {
      const validRules = editableRules.filter((r) => r.rule_key.trim() && r.rule_value.trim());
      const updated = await groupService.updateRules(groupId, validRules);
      setGroup((prev) => (prev ? { ...prev, rules: updated } : prev));
      setRulesSuccess(true);
      setTimeout(() => setRulesSuccess(false), 4000);
    } catch (err) {
      setRulesError(getApiErrorMessage(err, "Failed to save group rules."));
    } finally {
      setSavingRules(false);
    }
  };

  const handleUpdateMember = async (
    memberId: string,
    payload: { role_in_group?: string; status?: string }
  ) => {
    if (!groupId) return;
    setUpdatingMemberId(memberId);
    setMemberFeedback(null);

    try {
      const updated = await groupService.updateMember(groupId, memberId, payload);
      if (payload.role_in_group === "GROUP_ADMIN") {
        await loadGroup();
      } else {
        setGroup((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            members: prev.members?.map((m) =>
              m.id === memberId
                ? { ...m, roleInGroup: updated.roleInGroup, status: updated.status }
                : m
            ),
          };
        });
      }
      setMemberFeedback({ id: memberId, success: true, message: "Member updated" });
      setTimeout(() => setMemberFeedback(null), 3000);
    } catch (err) {
      setMemberFeedback({
        id: memberId,
        success: false,
        message: getApiErrorMessage(err, "Failed to update member"),
      });
      setTimeout(() => setMemberFeedback(null), 4000);
    } finally {
      setUpdatingMemberId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Group" description="" />
        <LoadingState message="Loading group details…" />
      </div>
    );
  }

  if (error || !group) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Groups", href: "/groups" },
            { label: "Group" },
          ]}
          title="Group unavailable"
          description=""
          actions={
            <Button asChild variant="outline">
              <Link href="/groups">
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to groups
              </Link>
            </Button>
          }
        />
        <ErrorState
          message={error ?? "This group was not found or you do not have access."}
          onRetry={loadGroup}
        />
      </div>
    );
  }

  const savingsGoalPct = group.savingsGoalAmount
    ? Math.min(
        100,
        Math.round((group.currentSavings / group.savingsGoalAmount) * 100)
      )
    : 0;

  const roleCounts = (group.members ?? []).reduce<Record<string, number>>(
    (acc, member) => {
      const role = formatGroupRole(member.roleInGroup);
      acc[role] = (acc[role] ?? 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Groups", href: "/groups" },
          { label: group.name },
        ]}
        title={group.name}
        description={group.description ?? undefined}
        actions={
          <>
            <Button variant="outline" size="sm">
              <Download className="mr-1.5 h-4 w-4" /> Export
            </Button>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
            <Button asChild variant="success" size="sm">
              <Link href="/savings#record-contribution">
                <Plus className="mr-1.5 h-4 w-4" /> Contribute
              </Link>
            </Button>
          </>
        }
      />

      {/* Tabs navigation */}
      <div className="flex border-b gap-4">
        <button
          onClick={() => setActiveTab("overview")}
          className={cn(
            "pb-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
            activeTab === "overview"
              ? "border-kwacha text-kwacha font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Group Overview
        </button>
        {canManageGroup && (
          <button
            onClick={() => setActiveTab("governance")}
            className={cn(
              "pb-2.5 text-sm font-medium border-b-2 -mb-px flex items-center gap-1.5 transition-colors",
              activeTab === "governance"
                ? "border-kwacha text-kwacha font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <ShieldCheck className="h-4 w-4" /> Governance & Admin
          </button>
        )}
      </div>

      {activeTab === "overview" ? (
        <>
          <div className="rounded-xl border bg-gradient-to-br from-kwacha/15 via-background to-background p-6 shadow-sm">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Badge variant="success">
                    {group.statusLabel ?? group.status}
                  </Badge>
                  <Badge variant="outline">{group.groupCode}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {group.location ?? group.province ?? "Zambia"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {group.meetingDay ?? "TBD"}
                    {group.meetingTime ? ` at ${group.meetingTime}` : ""}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    {group.memberCount} members
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-xs text-muted-foreground">Current savings</div>
                  <div className="mt-1 text-xl font-bold text-kwacha-dark">
                    {formatKwacha(group.currentSavings)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Loans outstanding</div>
                  <div className="mt-1 text-xl font-bold text-amber-700">
                    {formatKwacha(group.totalLoansOutstanding)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Cash on hand</div>
                  <div className="mt-1 text-xl font-bold">
                    {formatKwacha(group.cashOnHand)}
                  </div>
                </div>
              </div>
            </div>
            {group.savingsGoalAmount && (
              <div className="mt-6">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <TrendingUp className="h-3.5 w-3.5" /> Savings goal progress
                  </span>
                  <span className="font-medium">
                    {formatKwacha(group.currentSavings)} /{" "}
                    {formatKwacha(group.savingsGoalAmount)}
                    <span className="ml-1 text-muted-foreground">
                      ({savingsGoalPct}%)
                    </span>
                  </span>
                </div>
                <Progress value={savingsGoalPct} />
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Members</CardTitle>
                  <CardDescription className="text-xs">
                    Active members in this savings group.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(group.members ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No members loaded for this group.
                    </p>
                  ) : (
                    group.members?.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between rounded-lg border bg-muted/20 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">
                            {member.user
                              ? `${member.user.first_name} ${member.user.last_name}`
                              : member.userId}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatGroupRole(member.roleInGroup)} ·{" "}
                            {member.status}
                          </div>
                        </div>
                        <div className="text-right text-sm font-semibold text-kwacha-dark">
                          {formatKwacha(member.totalContributed)}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Recent contributions</CardTitle>
                    <CardDescription className="text-xs">
                      Database-backed contribution activity for this group.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="divide-y">
                  {contributions.length === 0 ? (
                    <p className="py-4 text-sm text-muted-foreground">
                      No contributions recorded yet for this group.
                    </p>
                  ) : (
                    contributions.slice(0, 8).map((contribution) => (
                      <div
                        key={contribution.id}
                        className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-kwacha">
                            <HandCoins className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-medium">
                              {contribution.method ?? "Contribution"} ·{" "}
                              {formatKwacha(contribution.actualAmount)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {contribution.paidAt
                                ? formatRelativeTime(contribution.paidAt)
                                : formatDate(contribution.dueDate)}{" "}
                              · {contribution.status}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold text-kwacha-dark">
                            +{formatKwacha(contribution.actualAmount)}
                          </div>
                          <Badge variant="success" className="mt-0.5 text-[10px]">
                            <CheckCircle2 className="mr-0.5 h-3 w-3" />
                            {contribution.status}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Governance & roles</CardTitle>
                  <CardDescription className="text-xs">
                    Role distribution from group membership records.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {Object.entries(roleCounts).map(([role, count]) => (
                    <div
                      key={role}
                      className="flex items-center justify-between rounded-lg border px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-muted-foreground" />
                        <div className="text-sm font-medium">{role}</div>
                      </div>
                      <Badge variant="outline">{count}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {group.activeCycle && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Current cycle</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="font-semibold">
                      {group.activeCycle.name ??
                        `Cycle ${group.activeCycle.cycleNumber}`}
                    </div>
                    <div className="text-muted-foreground">
                      {group.activeCycle.contributionFrequency} ·{" "}
                      {formatKwacha(group.activeCycle.contributionAmount)}
                    </div>
                    <Progress value={group.activeCycle.progressPct ?? 0} />
                  </CardContent>
                </Card>
              )}

              {(group.rules ?? []).length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Group rules</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {group.rules?.map((rule) => (
                      <div key={rule.id} className="rounded-lg border px-3 py-2.5">
                        <div className="font-medium">{rule.ruleKey}</div>
                        <div className="text-muted-foreground">{rule.ruleValue}</div>
                        {rule.description && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            {rule.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Meeting info</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {group.meetingLocation && (
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div>
                        <div className="text-xs text-muted-foreground">Venue</div>
                        <div>{group.meetingLocation}</div>
                      </div>
                    </div>
                  )}
                  {group.contributionAmount && (
                    <div className="flex items-start gap-2">
                      <HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div>
                        <div className="text-xs text-muted-foreground">
                          Contribution ({group.contributionFrequency ?? "cycle"})
                        </div>
                        <div className="font-semibold text-kwacha-dark">
                          {formatKwacha(group.contributionAmount)}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="border-t pt-2 space-y-1 text-xs text-muted-foreground">
                    {(() => {
                      const leader = (group.members ?? []).find(
                        (m) => m.roleInGroup === "GROUP_ADMIN" || m.roleInGroup === "TREASURER"
                      );
                      return (
                        <div>
                          Group Leader:{" "}
                          <span className="font-medium text-foreground">
                            {leader?.user
                              ? `${leader.user.first_name} ${leader.user.last_name}`
                              : "Active"}
                          </span>
                        </div>
                      );
                    })()}
                    <div>Group created on {formatDate(group.createdAt)}</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : (
        /* Governance & Admin Tab */
        <div className="space-y-6">
          {leadershipSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {leadershipSuccess}
            </div>
          )}

          {pendingLeadershipRequest && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-sm">Leadership Change Request Pending</div>
                    <p className="text-xs text-amber-800 mt-1">
                      Proposed new leader:{" "}
                      <span className="font-medium">
                        {pendingLeadershipRequest.proposedNewLeader
                          ? `${pendingLeadershipRequest.proposedNewLeader.firstName} ${pendingLeadershipRequest.proposedNewLeader.lastName}`
                          : pendingLeadershipRequest.proposedNewLeaderId}
                      </span>
                      . Awaiting review and approval by BantuSave Platform Admin. You remain active Group Leader until approved.
                    </p>
                    <p className="text-xs text-amber-700 mt-1 italic">
                      &ldquo;{pendingLeadershipRequest.reason}&rdquo;
                    </p>
                  </div>
                </div>
                {(isCurrentLeader ||
                  pendingLeadershipRequest.requestedById === user?.id ||
                  user?.role === "PLATFORM_ADMIN") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs border-amber-300 hover:bg-amber-100 text-amber-900 shrink-0"
                    disabled={cancellingRequestId === pendingLeadershipRequest.id}
                    onClick={() => handleCancelLeadershipRequest(pendingLeadershipRequest.id)}
                  >
                    {cancellingRequestId === pendingLeadershipRequest.id
                      ? "Cancelling…"
                      : "Cancel Request"}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Member Management */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">Member Management</CardTitle>
                <CardDescription className="text-xs">
                  Manage roles and statuses for members of this savings group. Changes take effect immediately.
                </CardDescription>
              </div>
              {isCurrentLeader && !pendingLeadershipRequest && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLeadershipModalOpen(true);
                    setLeadershipError(null);
                  }}
                >
                  <ArrowRightLeft className="mr-1.5 h-4 w-4" /> Request Leadership Change
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Contributed</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(group.members ?? []).map((member) => {
                      const isUpdating = updatingMemberId === member.id;
                      const feedback = memberFeedback?.id === member.id ? memberFeedback : null;

                      return (
                        <tr key={member.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium">
                              {member.user
                                ? `${member.user.first_name} ${member.user.last_name}`
                                : member.userId}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {member.user?.email ?? "—"}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              value={member.roleInGroup}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleUpdateMember(member.id, { role_in_group: e.target.value })
                              }
                              className="h-8 text-xs max-w-[140px]"
                            >
                              <option
                                value="MEMBER"
                                disabled={member.roleInGroup === "GROUP_ADMIN"}
                              >
                                Member
                              </option>
                              <option value="GROUP_ADMIN">Group Leader</option>
                              {member.roleInGroup === "TREASURER" && (
                                <option value="TREASURER" disabled>Group Leader (legacy)</option>
                              )}
                            </Select>
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              value={member.status}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleUpdateMember(member.id, { status: e.target.value })
                              }
                              className="h-8 text-xs max-w-[130px]"
                            >
                              <option value="ACTIVE">Active</option>
                              <option
                                value="SUSPENDED"
                                disabled={member.roleInGroup === "GROUP_ADMIN"}
                              >
                                Suspended
                              </option>
                              <option
                                value="REMOVED"
                                disabled={member.roleInGroup === "GROUP_ADMIN"}
                              >
                                Removed
                              </option>
                              <option
                                value="LEFT"
                                disabled={member.roleInGroup === "GROUP_ADMIN"}
                              >
                                Left
                              </option>
                            </Select>
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            {formatKwacha(member.totalContributed)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isUpdating && (
                              <span className="text-xs text-muted-foreground animate-pulse">
                                Updating…
                              </span>
                            )}
                            {feedback && (
                              <span
                                className={cn(
                                  "text-xs font-medium",
                                  feedback.success ? "text-green-600" : "text-destructive"
                                )}
                              >
                                {feedback.message}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Group Rules Configuration */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">Group Rules Configuration</CardTitle>
                <CardDescription className="text-xs">
                  Configure lending ratios, interest rates, and constraints. Rules apply only to future operations.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setEditableRules((prev) => [
                    ...prev,
                    { rule_key: "", rule_value: "", description: "" },
                  ])
                }
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add Rule
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {rulesSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Group rules updated successfully. Future loans and operations will use these rules.
                </div>
              )}

              {rulesError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {rulesError}
                </div>
              )}

              <div className="space-y-3">
                {editableRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 sm:grid-cols-12 items-center rounded-lg border p-3 bg-muted/20"
                  >
                    <div className="sm:col-span-4">
                      <Label className="text-[10px] uppercase text-muted-foreground">
                        Rule Key
                      </Label>
                      <Input
                        value={rule.rule_key}
                        onChange={(e) =>
                          setEditableRules((rules) =>
                            rules.map((r, i) =>
                              i === idx ? { ...r, rule_key: e.target.value } : r
                            )
                          )
                        }
                        placeholder="e.g. max_loan_ratio"
                        className="h-8 text-xs font-mono mt-1"
                        disabled={savingRules}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[10px] uppercase text-muted-foreground">
                        Value
                      </Label>
                      <Input
                        value={rule.rule_value}
                        onChange={(e) =>
                          setEditableRules((rules) =>
                            rules.map((r, i) =>
                              i === idx ? { ...r, rule_value: e.target.value } : r
                            )
                          )
                        }
                        placeholder="e.g. 3.0"
                        className="h-8 text-xs mt-1"
                        disabled={savingRules}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <Label className="text-[10px] uppercase text-muted-foreground">
                        Description
                      </Label>
                      <Input
                        value={rule.description ?? ""}
                        onChange={(e) =>
                          setEditableRules((rules) =>
                            rules.map((r, i) =>
                              i === idx ? { ...r, description: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Description of this rule"
                        className="h-8 text-xs mt-1"
                        disabled={savingRules}
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end pt-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setEditableRules((rules) => rules.filter((_, i) => i !== idx))
                        }
                        disabled={savingRules}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t">
                <p className="text-xs text-muted-foreground">
                  Active and historical loans will remain protected under their original agreement.
                </p>
                <Button
                  variant="success"
                  size="sm"
                  onClick={handleSaveRules}
                  disabled={savingRules || editableRules.length === 0}
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  {savingRules ? "Saving Rules…" : "Save Rules"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Request Leadership Change Modal */}
      {leadershipModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-md rounded-xl bg-card p-6 shadow-xl border">
            <button
              onClick={() => setLeadershipModalOpen(false)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4">
              <h3 className="text-lg font-semibold">Request Leadership Change</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Initiate a formal leadership transition. The Platform Admin will review your request. You remain active Group Leader until approved.
              </p>
            </div>

            {leadershipError && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {leadershipError}
              </div>
            )}

            <form onSubmit={handleCreateLeadershipRequest} className="space-y-4">
              <div>
                <Label className="text-xs font-medium">Current Group Leader</Label>
                <div className="mt-1 rounded-md border bg-muted/40 px-3 py-2 text-sm text-foreground">
                  {user ? `${user.firstName} ${user.lastName}` : "You"} (Current Leader)
                </div>
              </div>

              <div>
                <Label htmlFor="proposedLeader" className="text-xs font-medium">
                  Select Proposed New Leader
                </Label>
                <Select
                  id="proposedLeader"
                  value={proposedLeaderId}
                  onChange={(e) => setProposedLeaderId(e.target.value)}
                  className="mt-1 w-full text-sm"
                  required
                >
                  <option value="">Choose an active group member…</option>
                  {eligibleCandidates.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user ? `${m.user.first_name} ${m.user.last_name}` : m.userId} ({m.user?.email ?? "Member"})
                    </option>
                  ))}
                </Select>
                {eligibleCandidates.length === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    No eligible active members available to nominate.
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="changeReason" className="text-xs font-medium">
                  Reason for Leadership Change
                </Label>
                <textarea
                  id="changeReason"
                  rows={3}
                  required
                  placeholder="e.g. Stepping down due to relocation, personal circumstances, or member consensus…"
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLeadershipModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={submittingLeadership || !proposedLeaderId || !changeReason.trim()}
                >
                  {submittingLeadership ? "Submitting…" : "Submit Request"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
