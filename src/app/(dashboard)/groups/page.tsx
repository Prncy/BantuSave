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
  Users,
  Search,
  Filter,
  ArrowRight,
  HandCoins,
  MapPin,
  Calendar,
  TrendingUp,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { formatKwacha } from "@/lib/format";
import { groupService, type CreateGroupPayload } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { Group } from "@/types";

const ZAMBIAN_PROVINCES = [
  "Central",
  "Copperbelt",
  "Eastern",
  "Luapula",
  "Lusaka",
  "Muchinga",
  "Northern",
  "North-Western",
  "Southern",
  "Western",
];

export default function GroupsPage() {
  const [groups, setGroups] = React.useState<Group[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [province, setProvince] = React.useState("");
  const [status, setStatus] = React.useState("");

  // Join modal state
  const [joinModalOpen, setJoinModalOpen] = React.useState(false);
  const [joinCode, setJoinCode] = React.useState("");
  const [joining, setJoining] = React.useState(false);
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const [joinSuccess, setJoinSuccess] = React.useState<string | null>(null);

  // Create modal state
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [createForm, setCreateForm] = React.useState<CreateGroupPayload>({
    name: "",
    description: "",
    max_members: 30,
    province: "Lusaka",
    location: "",
    meeting_day: "Saturday",
    contribution_amount: 100,
    contribution_frequency: "MONTHLY",
  });

  const loadGroups = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await groupService.getAll({
        province: province || undefined,
        status: status || undefined,
      });
      setGroups(data);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load your groups. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [province, status]);

  React.useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinError(null);
    try {
      await groupService.join({ group_code: joinCode.trim() });
      setJoinSuccess("Membership request submitted! Waiting for Group Leader approval.");
      await loadGroups();
      setTimeout(() => {
        setJoinModalOpen(false);
        setJoinSuccess(null);
        setJoinCode("");
      }, 2000);
    } catch (err) {
      setJoinError(getApiErrorMessage(err, "Failed to join group. Please check the code."));
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      await groupService.create(createForm);
      await loadGroups();
      setCreateModalOpen(false);
      setCreateForm({
        name: "",
        description: "",
        max_members: 30,
        province: "Lusaka",
        location: "",
        meeting_day: "Saturday",
        contribution_amount: 100,
        contribution_frequency: "MONTHLY",
      });
    } catch (err) {
      setCreateError(getApiErrorMessage(err, "Failed to create group."));
    } finally {
      setCreating(false);
    }
  };

  const filteredGroups = groups.filter((group) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      group.name.toLowerCase().includes(term) ||
      group.groupCode.toLowerCase().includes(term) ||
      (group.location?.toLowerCase().includes(term) ?? false)
    );
  });

  const totalSavings = groups.reduce((sum, g) => sum + g.currentSavings, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Savings Groups"
        description="Manage all the savings groups you are part of and discover new ones."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setJoinModalOpen(true);
                setJoinError(null);
                setJoinSuccess(null);
                setJoinCode("");
              }}
            >
              <Search className="mr-1.5 h-4 w-4" /> Join by code
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                setCreateModalOpen(true);
                setCreateError(null);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Create new group
            </Button>
          </>
        }
      />

      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <Label className="text-xs">Search</Label>
            <div className="relative mt-1.5">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search groups..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Province</Label>
            <Select
              className="mt-1.5"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            >
              <option value="">All provinces</option>
              {ZAMBIAN_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-xs">Status</Label>
            <Select
              className="mt-1.5"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_APPROVAL">Pending</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button variant="outline" className="w-full" onClick={loadGroups}>
              <Filter className="mr-1.5 h-4 w-4" /> Apply filters
            </Button>
          </div>
        </div>
      </div>

      {!loading && !error && groups.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Your groups
            </div>
            <div className="mt-1 text-2xl font-bold">{groups.length}</div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Total savings
            </div>
            <div className="mt-1 text-2xl font-bold text-kwacha-dark">
              {formatKwacha(totalSavings)}
            </div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Active cycles
            </div>
            <div className="mt-1 text-2xl font-bold">
              {groups.filter((g) => g.activeCycle?.status === "ACTIVE").length}
            </div>
          </div>
        </div>
      )}

      {loading && <LoadingState message="Loading your groups…" />}

      {error && (
        <ErrorState message={error} onRetry={loadGroups} />
      )}

      {!loading && !error && filteredGroups.length === 0 && (
        <EmptyState
          title="You haven't joined a savings group yet."
          message="Join an existing group using an invitation code or create a new group to start saving together."
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setJoinModalOpen(true);
                  setJoinError(null);
                  setJoinSuccess(null);
                }}
              >
                Join with code
              </Button>
              <Button
                variant="success"
                onClick={() => {
                  setCreateModalOpen(true);
                  setCreateError(null);
                }}
              >
                Create group
              </Button>
            </div>
          }
        />
      )}

      {!loading && !error && filteredGroups.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredGroups.map((group) => {
            const cycleProgress = group.activeCycle?.progressPct ?? 0;
            const myRole = group.myMembership?.roleInGroup;

            return (
              <Card
                key={group.id}
                className="overflow-hidden transition-all hover:shadow-md"
              >
                <div className="relative h-24 bg-gradient-to-r from-kwacha via-kwacha to-kwacha-dark">
                  <div className="absolute inset-0 opacity-10">
                    <div className="absolute right-4 top-2 text-6xl font-bold text-white">
                      {group.name.slice(0, 1)}
                    </div>
                  </div>
                  <div className="absolute left-4 top-4">
                    <Badge className="bg-white/90 text-kwacha-dark backdrop-blur">
                      {group.statusLabel ?? group.status}
                    </Badge>
                  </div>
                  {myRole && (
                    <div className="absolute right-4 top-4">
                      <Badge className="bg-white/90 text-kwacha-dark backdrop-blur">
                        {myRole === "GROUP_ADMIN" || myRole === "TREASURER"
                          ? "Group Leader"
                          : "Member"}
                      </Badge>
                    </div>
                  )}
                </div>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{group.name}</CardTitle>
                  {group.description && (
                    <CardDescription className="line-clamp-2">
                      {group.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg bg-muted/40 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Members
                      </div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-semibold">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        {group.memberCount}
                        {group.maxMembers && (
                          <span className="text-xs font-normal text-muted-foreground">
                            /{group.maxMembers}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Contrib.
                      </div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-semibold">
                        <HandCoins className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatKwacha(group.contributionAmount ?? 0)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Savings
                      </div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-semibold text-kwacha-dark">
                        <TrendingUp className="h-3.5 w-3.5" />
                        {formatKwacha(group.currentSavings)}
                      </div>
                    </div>
                  </div>

                  {group.activeCycle && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3" /> Cycle progress
                        </span>
                        <span className="font-medium">{cycleProgress}%</span>
                      </div>
                      <Progress value={cycleProgress} />
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {group.location ?? group.province ?? "Zambia"}
                    </span>
                  </div>
                  {group.meetingDay && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Every {group.meetingDay}
                        {group.meetingTime ? ` at ${group.meetingTime}` : ""}
                      </span>
                    </div>
                  )}

                  <Button asChild className="mt-2 w-full" variant="outline">
                    <Link href={`/groups/${group.id}`}>
                      Open group <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Join Group Modal */}
      {joinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-lg font-semibold">Join a Savings Group</h3>
              <button
                type="button"
                onClick={() => setJoinModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleJoin} className="mt-4 space-y-4">
              <p className="text-sm text-muted-foreground">
                Enter the group invitation code provided by your group leader.
              </p>

              {joinError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {joinError}
                </div>
              )}

              {joinSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {joinSuccess}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="group_code">Group Code</Label>
                <Input
                  id="group_code"
                  placeholder="e.g. BANTU-123456"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  required
                  disabled={joining || !!joinSuccess}
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setJoinModalOpen(false)}
                  disabled={joining}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="success"
                  disabled={joining || !joinCode.trim() || !!joinSuccess}
                >
                  {joining ? "Joining…" : "Join Group"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-lg font-semibold">Create New Savings Group</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {createError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {createError}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="group_name">Group Name *</Label>
                <Input
                  id="group_name"
                  placeholder="e.g. Lusaka East Women Savings"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  disabled={creating}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="group_desc">Description</Label>
                <Input
                  id="group_desc"
                  placeholder="Purpose or mission of this group"
                  value={createForm.description}
                  onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
                  disabled={creating}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="create_province">Province</Label>
                  <Select
                    id="create_province"
                    value={createForm.province}
                    onChange={(e) => setCreateForm((f) => ({ ...f, province: e.target.value }))}
                    disabled={creating}
                  >
                    {ZAMBIAN_PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="create_location">Town / District</Label>
                  <Input
                    id="create_location"
                    placeholder="e.g. Woodlands, Lusaka"
                    value={createForm.location}
                    onChange={(e) => setCreateForm((f) => ({ ...f, location: e.target.value }))}
                    disabled={creating}
                  >
                  </Input>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="create_contrib">Contribution (ZMW)</Label>
                  <Input
                    id="create_contrib"
                    type="number"
                    min="1"
                    value={createForm.contribution_amount}
                    onChange={(e) => setCreateForm((f) => ({ ...f, contribution_amount: Number(e.target.value) }))}
                    disabled={creating}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="create_freq">Frequency</Label>
                  <Select
                    id="create_freq"
                    value={createForm.contribution_frequency}
                    onChange={(e) => setCreateForm((f) => ({ ...f, contribution_frequency: e.target.value }))}
                    disabled={creating}
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="BIWEEKLY">Bi-weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateModalOpen(false)}
                  disabled={creating}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="success"
                  disabled={creating || !createForm.name.trim()}
                >
                  {creating ? "Creating…" : "Create Group"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
