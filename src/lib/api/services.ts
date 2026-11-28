/**
 * BantuSave Frontend Service Layer
 *
 * Provides a clean architectural boundary between the Next.js UI
 * and the Laravel API backend.
 */

import { apiClient } from "./client";
import {
  mapApiContribution,
  mapApiGroup,
  mapApiGroupDetail,
  mapApiLoan,
  mapApiSavingsCycle,
  mapApiDashboard,
  mapApiNotification,
  mapApiAdminOverview,
  mapApiAdminTransaction,
  mapApiGroupMember,
  unwrapApiList,
  type ApiDashboardOverview,
  type ApiNotification,
  type ApiAdminOverview,
  type ApiAdminTransaction,
} from "./resource-mapper";
import { ApiUser, mapApiUserToUser } from "./user-mapper";
import type {
  User,
  Group,
  GroupDetail,
  GroupMember,
  GroupRule,
  Contribution,
  Loan,
  LoanRepayment,
  SavingsCycle,
  DashboardOverview,
  Notification,
  AdminOverview,
  AdminTransaction,
  LeadershipChangeRequest,
} from "@/types";

// ============================================================
// Health Service
// ============================================================
export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: string;
  provider: string;
  country: string;
  currency: {
    code: string;
    symbol: string;
    name: string;
  };
}

export const healthService = {
  check: async (): Promise<HealthStatus> => {
    const res = await apiClient.get<HealthStatus>("/health");
    return res.data;
  },
};

// ============================================================
// Auth Service
// ============================================================
export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string;
  password: string;
  password_confirmation?: string;
  city?: string;
  province?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

interface AuthApiResponseData {
  user: ApiUser;
  access_token: string;
  token_type: string;
}

export interface AuthResponseData {
  user: User;
  access_token: string;
  token_type: string;
}

function mapAuthResponse(data: AuthApiResponseData): AuthResponseData {
  return {
    user: mapApiUserToUser(data.user),
    access_token: data.access_token,
    token_type: data.token_type,
  };
}

export const authService = {
  register: async (payload: RegisterPayload): Promise<AuthResponseData> => {
    const res = await apiClient.post<AuthApiResponseData>(
      "/auth/register",
      payload
    );
    if (res.data?.access_token) {
      apiClient.setToken(res.data.access_token);
    }
    return mapAuthResponse(res.data);
  },

  login: async (payload: LoginPayload): Promise<AuthResponseData> => {
    const res = await apiClient.post<AuthApiResponseData>("/auth/login", payload);
    if (res.data?.access_token) {
      apiClient.setToken(res.data.access_token);
    }
    return mapAuthResponse(res.data);
  },

  logout: async (): Promise<void> => {
    try {
      if (apiClient.hasToken()) {
        await apiClient.post("/auth/logout");
      }
    } finally {
      apiClient.clearToken();
    }
  },

  getCurrentUser: async (): Promise<User> => {
    if (!apiClient.hasToken()) {
      throw new Error("Not authenticated");
    }
    const res = await apiClient.get<ApiUser>("/auth/me");
    return mapApiUserToUser(res.data);
  },
};

// ============================================================
// Group Service
// ============================================================
export interface CreateGroupPayload {
  name: string;
  description?: string;
  max_members?: number;
  location?: string;
  province?: string;
  meeting_day?: string;
  meeting_time?: string;
  meeting_location?: string;
  contribution_amount?: number;
  contribution_frequency?: string;
  savings_goal_amount?: number;
}

export const groupService = {
  getAll: async (params?: {
    province?: string;
    status?: string;
  }): Promise<Group[]> => {
    const query = new URLSearchParams(
      params as Record<string, string>
    ).toString();
    const endpoint = query ? `/groups?${query}` : "/groups";
    const res = await apiClient.get<
      Parameters<typeof mapApiGroup>[0][] | { data?: Parameters<typeof mapApiGroup>[0][] }
    >(endpoint);
    return unwrapApiList(res.data).map((item) => mapApiGroup(item));
  },

  getById: async (id: string): Promise<GroupDetail | null> => {
    try {
      const res = await apiClient.get(`/groups/${id}`);
      return mapApiGroupDetail(
        res.data as Parameters<typeof mapApiGroupDetail>[0]
      );
    } catch {
      return null;
    }
  },

  create: async (payload: CreateGroupPayload): Promise<Group> => {
    const res = await apiClient.post("/groups", payload);
    return mapApiGroup(res.data as Parameters<typeof mapApiGroup>[0]);
  },

  addMember: async (
    groupId: string,
    payload: { user_id: string; role_in_group?: string }
  ): Promise<GroupMember> => {
    const res = await apiClient.post(`/groups/${groupId}/members`, payload);
    return res.data as GroupMember;
  },

  getRules: async (groupId: string): Promise<GroupRule[]> => {
    const res = await apiClient.get<{ data: GroupRule[] }>(`/groups/${groupId}/rules`);
    return res.data?.data ?? [];
  },

  updateRules: async (
    groupId: string,
    rules: Array<{ rule_key: string; rule_value: string; rule_type?: string; description?: string }>
  ): Promise<GroupRule[]> => {
    const res = await apiClient.put<{ data: GroupRule[] }>(`/groups/${groupId}/rules`, { rules });
    return res.data?.data ?? [];
  },

  getMembers: async (groupId: string): Promise<GroupMember[]> => {
    const res = await apiClient.get<{ data: Parameters<typeof mapApiGroupMember>[0][] }>(
      `/groups/${groupId}/members`
    );
    const list = res.data?.data ?? [];
    return list.map(mapApiGroupMember);
  },

  updateMember: async (
    groupId: string,
    memberId: string,
    payload: { role_in_group?: string; status?: string }
  ): Promise<GroupMember> => {
    const res = await apiClient.put<{ data: Parameters<typeof mapApiGroupMember>[0] }>(
      `/groups/${groupId}/members/${memberId}`,
      payload
    );
    return mapApiGroupMember(res.data.data);
  },

  join: async (payload: { group_code: string }): Promise<GroupMember> => {
    const res = await apiClient.post<{ data: Parameters<typeof mapApiGroupMember>[0] }>(
      "/groups/join",
      payload
    );
    return mapApiGroupMember(res.data.data);
  },

  getLeadershipRequests: async (groupId: string): Promise<LeadershipChangeRequest[]> => {
    const res = await apiClient.get<{ data: any[] }>(
      `/groups/${groupId}/leadership/requests`
    );
    return (res.data?.data ?? []).map(mapApiLeadershipChangeRequest);
  },

  createLeadershipRequest: async (
    groupId: string,
    payload: { proposed_new_leader_id: string; reason: string }
  ): Promise<LeadershipChangeRequest> => {
    const res = await apiClient.post<{ data: any }>(
      `/groups/${groupId}/leadership/request`,
      payload
    );
    return mapApiLeadershipChangeRequest(res.data?.data);
  },

  cancelLeadershipRequest: async (
    groupId: string,
    requestId: string
  ): Promise<LeadershipChangeRequest> => {
    const res = await apiClient.post<{ data: any }>(
      `/groups/${groupId}/leadership/requests/${requestId}/cancel`
    );
    return mapApiLeadershipChangeRequest(res.data?.data);
  },
};

// ============================================================
// Savings & Contribution Service
// ============================================================
export interface SavingsOverviewData {
  summary: {
    currency: string;
    symbol: string;
    total_saved: string;
    total_expected: string;
    total_outstanding?: string;
    contribution_count: number;
    active_cycles: number;
  };
  cycles: SavingsCycle[];
  recent_contributions: Contribution[];
}

export interface RecordContributionPayload {
  group_id: string;
  group_member_id: string;
  savings_cycle_id?: string;
  expected_amount?: number;
  actual_amount: number;
  status?: string;
  method?: string;
  reference_number?: string;
  notes?: string;
}

interface ApiSavingsOverview {
  summary: SavingsOverviewData["summary"];
  cycles: Parameters<typeof mapApiSavingsCycle>[0][];
  recent_contributions: Parameters<typeof mapApiContribution>[0][];
}

export const savingsService = {
  getOverview: async (): Promise<SavingsOverviewData> => {
    const res = await apiClient.get<ApiSavingsOverview>("/savings");
    const data = res.data;

    return {
      summary: data.summary,
      cycles: (data.cycles ?? []).map(mapApiSavingsCycle),
      recent_contributions: (data.recent_contributions ?? []).map(
        mapApiContribution
      ),
    };
  },

  getContributions: async (params?: {
    group_id?: string;
    status?: string;
  }): Promise<Contribution[]> => {
    const query = new URLSearchParams(
      params as Record<string, string>
    ).toString();
    const endpoint = query ? `/contributions?${query}` : "/contributions";
    const res = await apiClient.get<
      | Parameters<typeof mapApiContribution>[0][]
      | { data?: Parameters<typeof mapApiContribution>[0][] }
    >(endpoint);
    return unwrapApiList(res.data).map((item) => mapApiContribution(item));
  },

  recordContribution: async (
    payload: RecordContributionPayload
  ): Promise<Contribution> => {
    const res = await apiClient.post("/contributions", payload);
    return mapApiContribution(
      res.data as Parameters<typeof mapApiContribution>[0]
    );
  },
};

// ============================================================
// Loan Service — real API, no mock fallback
// ============================================================
export interface StoreLoanPayload {
  group_id: string;
  principal_amount: number;
  loan_term_months: number;
  purpose?: string;
  repayment_frequency?: string;
  security_provided?: string;
}

export interface RepayLoanPayload {
  amount: number;
  method?: string;
  reference_number?: string;
  notes?: string;
}

export interface RejectLoanPayload {
  rejection_reason: string;
}

type ApiLoanResponse = Parameters<typeof mapApiLoan>[0];

export const loanService = {
  getAll: async (params?: { group_id?: string; status?: string }): Promise<Loan[]> => {
    const query = new URLSearchParams(
      Object.fromEntries(
        Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== "")
      ) as Record<string, string>
    ).toString();
    const endpoint = query ? `/loans?${query}` : "/loans";
    const res = await apiClient.get<ApiLoanResponse[] | { data?: ApiLoanResponse[] }>(endpoint);
    return unwrapApiList(res.data).map(mapApiLoan);
  },

  getById: async (id: string): Promise<(Loan & { repayments?: LoanRepayment[] }) | null> => {
    try {
      const res = await apiClient.get<{ data: ApiLoanResponse } | ApiLoanResponse>(`/loans/${id}`);
      const payload = (res.data as { data?: ApiLoanResponse }).data ?? (res.data as ApiLoanResponse);
      return mapApiLoan(payload);
    } catch {
      return null;
    }
  },

  apply: async (payload: StoreLoanPayload): Promise<Loan> => {
    const res = await apiClient.post<{ data: ApiLoanResponse }>("/loans", payload);
    const raw = (res.data as { data?: ApiLoanResponse }).data ?? (res.data as unknown as ApiLoanResponse);
    return mapApiLoan(raw);
  },

  approve: async (loanId: string): Promise<Loan> => {
    const res = await apiClient.post<{ data: ApiLoanResponse }>(`/loans/${loanId}/approve`);
    const raw = (res.data as { data?: ApiLoanResponse }).data ?? (res.data as unknown as ApiLoanResponse);
    return mapApiLoan(raw);
  },

  reject: async (loanId: string, payload: RejectLoanPayload): Promise<Loan> => {
    const res = await apiClient.post<{ data: ApiLoanResponse }>(`/loans/${loanId}/reject`, payload);
    const raw = (res.data as { data?: ApiLoanResponse }).data ?? (res.data as unknown as ApiLoanResponse);
    return mapApiLoan(raw);
  },

  repay: async (loanId: string, payload: RepayLoanPayload): Promise<{ outstanding_balance: number; is_fully_repaid: boolean }> => {
    const res = await apiClient.post<{ data: { outstanding_balance: number; is_fully_repaid: boolean } }>(
      `/loans/${loanId}/repay`,
      payload
    );
    return (res.data as { data?: { outstanding_balance: number; is_fully_repaid: boolean } }).data ?? res.data as unknown as { outstanding_balance: number; is_fully_repaid: boolean };
  },
};

// ============================================================
// Dashboard Service
// ============================================================
export const dashboardService = {
  getOverview: async (): Promise<DashboardOverview> => {
    const res = await apiClient.get<{ data: ApiDashboardOverview }>("/dashboard");
    return mapApiDashboard(res.data.data);
  },
};

// ============================================================
// Notification Service
// ============================================================
export const notificationService = {
  getAll: async (params?: { per_page?: number }): Promise<Notification[]> => {
    const query = params?.per_page ? `?per_page=${params.per_page}` : "";
    const res = await apiClient.get<{ data: ApiNotification[] }>(`/notifications${query}`);
    const items = res.data?.data ?? [];
    return items.map(mapApiNotification);
  },

  getUnreadCount: async (): Promise<number> => {
    try {
      const res = await apiClient.get<{ data: { count: number } }>("/notifications/unread-count");
      return res.data?.data?.count ?? 0;
    } catch {
      return 0;
    }
  },

  markAsRead: async (notificationId: string): Promise<void> => {
    await apiClient.post(`/notifications/${notificationId}/read`);
  },

  markAllAsRead: async (): Promise<void> => {
    await apiClient.post("/notifications/read-all");
  },
};

// ============================================================
// Platform Admin Service
// ============================================================
export const adminService = {
  getOverview: async (): Promise<AdminOverview> => {
    const res = await apiClient.get<{ data: ApiAdminOverview }>("/admin/overview");
    return mapApiAdminOverview(res.data.data);
  },

  getUsers: async (params?: {
    search?: string;
    role?: string;
    is_active?: boolean;
    per_page?: number;
    page?: number;
  }): Promise<{ users: User[]; total: number }> => {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== "")
    );
    const query = new URLSearchParams(cleanParams as Record<string, string>).toString();
    const endpoint = query ? `/admin/users?${query}` : "/admin/users";
    const res = await apiClient.get<{ data: ApiUser[]; meta: { total: number } }>(endpoint);
    return {
      users: (res.data?.data ?? []).map(mapApiUserToUser),
      total: res.data?.meta?.total ?? 0,
    };
  },

  getGroups: async (params?: {
    search?: string;
    status?: string;
    per_page?: number;
    page?: number;
  }): Promise<{ groups: Group[]; total: number }> => {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== "")
    );
    const query = new URLSearchParams(cleanParams as Record<string, string>).toString();
    const endpoint = query ? `/admin/groups?${query}` : "/admin/groups";
    const res = await apiClient.get<{
      data: Parameters<typeof mapApiGroup>[0][];
      meta: { total: number };
    }>(endpoint);
    return {
      groups: (res.data?.data ?? []).map(mapApiGroup),
      total: res.data?.meta?.total ?? 0,
    };
  },

  getTransactions: async (params?: {
    type?: string;
    status?: string;
    per_page?: number;
    page?: number;
  }): Promise<{ transactions: AdminTransaction[]; total: number }> => {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== "")
    );
    const query = new URLSearchParams(cleanParams as Record<string, string>).toString();
    const endpoint = query ? `/admin/transactions?${query}` : "/admin/transactions";
    const res = await apiClient.get<{
      data: ApiAdminTransaction[];
      meta: { total: number };
    }>(endpoint);
    return {
      transactions: (res.data?.data ?? []).map(mapApiAdminTransaction),
      total: res.data?.meta?.total ?? 0,
    };
  },

  getLeadershipRequests: async (params?: {
    status?: string;
    group_id?: string;
    per_page?: number;
    page?: number;
  }): Promise<{ requests: LeadershipChangeRequest[]; total: number }> => {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== "")
    );
    const query = new URLSearchParams(cleanParams as Record<string, string>).toString();
    const endpoint = query ? `/admin/leadership-requests?${query}` : "/admin/leadership-requests";
    const res = await apiClient.get<{
      data: any[];
      meta: { total: number };
    }>(endpoint);
    return {
      requests: (res.data?.data ?? []).map(mapApiLeadershipChangeRequest),
      total: res.data?.meta?.total ?? 0,
    };
  },

  approveLeadershipRequest: async (
    requestId: string,
    reviewNotes?: string
  ): Promise<LeadershipChangeRequest> => {
    const res = await apiClient.post<{ data: any }>(
      `/admin/leadership-requests/${requestId}/approve`,
      { review_notes: reviewNotes }
    );
    return mapApiLeadershipChangeRequest(res.data?.data);
  },

  rejectLeadershipRequest: async (
    requestId: string,
    rejectionReason: string
  ): Promise<LeadershipChangeRequest> => {
    const res = await apiClient.post<{ data: any }>(
      `/admin/leadership-requests/${requestId}/reject`,
      { rejection_reason: rejectionReason }
    );
    return mapApiLeadershipChangeRequest(res.data?.data);
  },
};

function mapApiLeadershipChangeRequest(item: any): LeadershipChangeRequest {
  if (!item) return {} as LeadershipChangeRequest;
  return {
    id: item.id,
    groupId: item.group_id ?? item.groupId,
    currentLeaderId: item.current_leader_id ?? item.currentLeaderId,
    proposedNewLeaderId: item.proposed_new_leader_id ?? item.proposedNewLeaderId,
    reason: item.reason,
    requestedById: item.requested_by_id ?? item.requestedById,
    status: item.status,
    reviewNotes: item.review_notes ?? item.reviewNotes,
    reviewedById: item.reviewed_by_id ?? item.reviewedById,
    reviewedAt: item.reviewed_at ?? item.reviewedAt,
    createdAt: item.created_at ?? item.createdAt,
    updatedAt: item.updated_at ?? item.updatedAt,
    group: item.group
      ? {
          id: item.group.id,
          name: item.group.name,
          groupCode: item.group.group_code ?? item.group.groupCode,
          status: item.group.status,
        }
      : undefined,
    currentLeader: item.current_leader ?? item.currentLeader
      ? {
          id: (item.current_leader ?? item.currentLeader).id,
          firstName: (item.current_leader ?? item.currentLeader).first_name ?? (item.current_leader ?? item.currentLeader).firstName,
          lastName: (item.current_leader ?? item.currentLeader).last_name ?? (item.current_leader ?? item.currentLeader).lastName,
          email: (item.current_leader ?? item.currentLeader).email,
        }
      : undefined,
    proposedNewLeader: item.proposed_new_leader ?? item.proposedNewLeader
      ? {
          id: (item.proposed_new_leader ?? item.proposedNewLeader).id,
          firstName: (item.proposed_new_leader ?? item.proposedNewLeader).first_name ?? (item.proposed_new_leader ?? item.proposedNewLeader).firstName,
          lastName: (item.proposed_new_leader ?? item.proposedNewLeader).last_name ?? (item.proposed_new_leader ?? item.proposedNewLeader).lastName,
          email: (item.proposed_new_leader ?? item.proposedNewLeader).email,
        }
      : undefined,
    requestedBy: item.requested_by ?? item.requestedBy
      ? {
          id: (item.requested_by ?? item.requestedBy).id,
          firstName: (item.requested_by ?? item.requestedBy).first_name ?? (item.requested_by ?? item.requestedBy).firstName,
          lastName: (item.requested_by ?? item.requestedBy).last_name ?? (item.requested_by ?? item.requestedBy).lastName,
          email: (item.requested_by ?? item.requestedBy).email,
        }
      : undefined,
    reviewedBy: item.reviewed_by ?? item.reviewedBy
      ? {
          id: (item.reviewed_by ?? item.reviewedBy).id,
          firstName: (item.reviewed_by ?? item.reviewedBy).first_name ?? (item.reviewed_by ?? item.reviewedBy).firstName,
          lastName: (item.reviewed_by ?? item.reviewedBy).last_name ?? (item.reviewed_by ?? item.reviewedBy).lastName,
          email: (item.reviewed_by ?? item.reviewedBy).email,
        }
      : undefined,
  };
}

// ============================================================
// Profile Service
// ============================================================
export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  city?: string;
  province?: string;
  address?: string;
}

export const profileService = {
  get: async (): Promise<User> => {
    const res = await apiClient.get<ApiUser>("/profile");
    return mapApiUserToUser(res.data);
  },

  update: async (payload: UpdateProfilePayload): Promise<User> => {
    const res = await apiClient.put<ApiUser>("/profile", payload);
    return mapApiUserToUser(res.data);
  },
};

