import type {
  Contribution,
  ContributionMethod,
  ContributionStatus,
  Frequency,
  Group,
  GroupDetail,
  GroupMember,
  GroupMemberStatus,
  GroupRule,
  GroupStatus,
  Loan,
  LoanRepayment,
  LoanRepaymentStatus,
  LoanStatus,
  Notification,
  NotificationStatus,
  NotificationType,
  SavingsCycle,
  SavingsCycleStatus,
  UserRole,
  DashboardOverview,
  AdminOverview,
  AdminTransaction,
} from "@/types";

/** Safely parse decimal strings from the Laravel API. */
export function parseDecimal(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const parsed =
    typeof value === "number" ? value : Number.parseFloat(String(value));

  return Number.isFinite(parsed) ? parsed : 0;
}

export function unwrapApiList<T>(
  payload: T[] | { data?: T[] } | null | undefined
): T[] {
  if (!payload) {
    return [];
  }

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  return [];
}

interface ApiTreasury {
  current_savings?: string;
  total_loans_outstanding?: string;
  cash_on_hand?: string;
}

interface ApiGroup {
  id: string;
  name: string;
  description?: string | null;
  group_code: string;
  member_count: number;
  max_members?: number | null;
  status: GroupStatus;
  status_label?: string;
  location?: string | null;
  province?: string | null;
  meeting_day?: string | null;
  meeting_time?: string | null;
  meeting_location?: string | null;
  contribution_amount?: string | null;
  contribution_frequency?: Frequency | null;
  savings_goal_amount?: string | null;
  treasury?: ApiTreasury;
  current_savings?: string | number;
  total_loans_outstanding?: string | number;
  cash_on_hand?: string | number;
  created_by?: { id?: string };
  created_at?: string;
  members?: ApiGroupMember[];
  savings_cycles?: ApiSavingsCycle[];
  rules?: ApiGroupRule[];
  my_membership?: ApiGroupMember | null;
  active_cycle?: ApiSavingsCycle | null;
}

interface ApiGroupMember {
  id: string;
  user_id: string;
  group_id: string;
  role_in_group: UserRole;
  status: GroupMemberStatus;
  join_date?: string | null;
  shares_owned?: number;
  total_contributed?: string | number;
  total_withdrawn?: string | number;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone_number?: string | null;
    avatar_url?: string | null;
  };
}

interface ApiSavingsCycle {
  id: string;
  group_id: string;
  cycle_number: number;
  name?: string | null;
  description?: string | null;
  status: SavingsCycleStatus;
  start_date?: string | null;
  end_date?: string | null;
  contribution_amount: string;
  contribution_frequency: Frequency;
  total_expected_amount: string;
  total_collected_amount: string;
  progress_pct?: number;
  group?: { id: string; name: string; group_code?: string };
}

interface ApiGroupRule {
  id: string;
  group_id: string;
  rule_type: string;
  rule_key: string;
  rule_value: string;
  description?: string | null;
  is_active: boolean;
}

interface ApiContribution {
  id: string;
  group_member_id: string;
  savings_cycle_id?: string | null;
  user_id: string;
  group_id: string;
  contribution_number?: number | null;
  period_start_date?: string | null;
  period_end_date?: string | null;
  due_date?: string | null;
  expected_amount: string;
  actual_amount: string;
  outstanding_amount: string;
  status: ContributionStatus;
  method?: ContributionMethod | null;
  reference_number?: string | null;
  paid_at?: string | null;
  created_at?: string;
  group?: { id: string; name: string; group_code?: string };
}

export function mapApiGroupMember(api: ApiGroupMember): GroupMember & {
  user?: ApiGroupMember["user"];
} {
  return {
    id: api.id,
    userId: api.user_id,
    groupId: api.group_id,
    roleInGroup: api.role_in_group,
    status: api.status,
    joinDate: api.join_date ?? null,
    sharesOwned: api.shares_owned ?? 0,
    totalContributed: parseDecimal(api.total_contributed),
    totalWithdrawn: parseDecimal(api.total_withdrawn),
    user: api.user,
  };
}

export function mapApiSavingsCycle(api: ApiSavingsCycle): SavingsCycle & {
  progressPct?: number;
  groupName?: string;
} {
  return {
    id: api.id,
    groupId: api.group_id,
    cycleNumber: api.cycle_number,
    name: api.name ?? null,
    status: api.status,
    startDate: api.start_date ?? null,
    endDate: api.end_date ?? null,
    contributionAmount: parseDecimal(api.contribution_amount),
    contributionFrequency: api.contribution_frequency,
    totalExpectedAmount: parseDecimal(api.total_expected_amount),
    totalCollectedAmount: parseDecimal(api.total_collected_amount),
    progressPct: api.progress_pct,
    groupName: api.group?.name,
  };
}

export function mapApiGroupRule(api: ApiGroupRule): GroupRule {
  return {
    id: api.id,
    groupId: api.group_id,
    ruleType: api.rule_type,
    ruleKey: api.rule_key,
    ruleValue: api.rule_value,
    description: api.description ?? null,
    isActive: api.is_active,
  };
}

export function mapApiGroup(api: ApiGroup): Group & {
  statusLabel?: string;
  myMembership?: GroupMember;
  activeCycle?: ReturnType<typeof mapApiSavingsCycle>;
} {
  const treasury = api.treasury;

  return {
    id: api.id,
    name: api.name,
    description: api.description ?? null,
    groupCode: api.group_code,
    memberCount: api.member_count,
    maxMembers: api.max_members ?? null,
    status: api.status,
    location: api.location ?? null,
    province: api.province ?? null,
    meetingDay: api.meeting_day ?? null,
    meetingTime: api.meeting_time ?? null,
    meetingLocation: api.meeting_location ?? null,
    contributionAmount: api.contribution_amount
      ? parseDecimal(api.contribution_amount)
      : null,
    contributionFrequency: api.contribution_frequency ?? null,
    savingsGoalAmount: api.savings_goal_amount
      ? parseDecimal(api.savings_goal_amount)
      : null,
    currentSavings: parseDecimal(
      treasury?.current_savings ?? api.current_savings
    ),
    totalLoansOutstanding: parseDecimal(
      treasury?.total_loans_outstanding ?? api.total_loans_outstanding
    ),
    cashOnHand: parseDecimal(treasury?.cash_on_hand ?? api.cash_on_hand),
    createdById: api.created_by?.id ?? "",
    createdAt: api.created_at ?? new Date().toISOString(),
    statusLabel: api.status_label,
    myMembership: api.my_membership
      ? mapApiGroupMember(api.my_membership)
      : undefined,
    activeCycle: api.active_cycle
      ? mapApiSavingsCycle(api.active_cycle)
      : undefined,
  };
}

export function mapApiGroupDetail(api: ApiGroup): GroupDetail {
  const base = mapApiGroup(api);

  return {
    ...base,
    members: api.members?.map(mapApiGroupMember),
    savingsCycles: api.savings_cycles?.map(mapApiSavingsCycle),
    rules: api.rules?.map(mapApiGroupRule),
  };
}

export function mapApiContribution(
  api: ApiContribution
): Contribution & { groupName?: string } {
  return {
    id: api.id,
    groupMemberId: api.group_member_id,
    savingsCycleId: api.savings_cycle_id ?? null,
    userId: api.user_id,
    groupId: api.group_id,
    contributionNumber: api.contribution_number ?? undefined,
    periodStartDate: api.period_start_date ?? null,
    periodEndDate: api.period_end_date ?? null,
    dueDate: api.due_date ?? null,
    expectedAmount: parseDecimal(api.expected_amount),
    actualAmount: parseDecimal(api.actual_amount),
    outstandingAmount: parseDecimal(api.outstanding_amount),
    status: api.status,
    method: api.method ?? null,
    paidAt: api.paid_at ?? null,
    createdAt: api.created_at ?? new Date().toISOString(),
    groupName: api.group?.name,
  };
}

// ============================================================
// Loan Mappers
// ============================================================

interface ApiLoanRepayment {
  id: string;
  loan_id: string;
  user_id: string;
  installment_number?: number | null;
  due_date?: string | null;
  paid_at?: string | null;
  expected_principal: string;
  expected_interest: string;
  expected_total: string;
  actual_paid: string;
  principal_paid: string;
  interest_paid: string;
  penalty_paid: string;
  status: LoanRepaymentStatus;
  method?: ContributionMethod | null;
  reference_number?: string | null;
  notes?: string | null;
  created_at?: string;
}

interface ApiLoan {
  id: string;
  loan_number: string;
  group_id: string;
  group_member_id: string;
  user_id: string;
  cycle_id?: string | null;
  principal_amount: string;
  interest_rate: string;
  interest_type?: string;
  loan_term_months: number;
  total_repayable: string;
  total_paid: string;
  outstanding_balance: string;
  progress_pct?: number;
  status: LoanStatus;
  purpose?: string | null;
  repayment_frequency: Frequency;
  applied_at?: string | null;
  approved_at?: string | null;
  approved_by_id?: string | null;
  disbursed_at?: string | null;
  expected_first_payment_date?: string | null;
  expected_maturity_date?: string | null;
  fully_paid_at?: string | null;
  rejection_reason?: string | null;
  repayments?: ApiLoanRepayment[];
  group?: { id: string; name: string; group_code?: string };
  created_at?: string;
}

export function mapApiLoanRepayment(api: ApiLoanRepayment): LoanRepayment {
  return {
    id: api.id,
    loanId: api.loan_id,
    userId: api.user_id,
    installmentNumber: api.installment_number ?? null,
    dueDate: api.due_date ?? null,
    paidAt: api.paid_at ?? null,
    expectedPrincipal: parseDecimal(api.expected_principal),
    expectedInterest: parseDecimal(api.expected_interest),
    expectedTotal: parseDecimal(api.expected_total),
    actualPaid: parseDecimal(api.actual_paid),
    principalPaid: parseDecimal(api.principal_paid),
    interestPaid: parseDecimal(api.interest_paid),
    penaltyPaid: parseDecimal(api.penalty_paid),
    status: api.status,
    method: api.method ?? null,
    createdAt: api.created_at ?? new Date().toISOString(),
  };
}

export function mapApiLoan(
  api: ApiLoan
): Loan & { repayments?: LoanRepayment[]; progressPct?: number; rejectionReason?: string | null; groupName?: string } {
  return {
    id: api.id,
    loanNumber: api.loan_number,
    groupId: api.group_id,
    groupMemberId: api.group_member_id,
    userId: api.user_id,
    principalAmount: parseDecimal(api.principal_amount),
    interestRate: parseDecimal(api.interest_rate),
    loanTermMonths: api.loan_term_months,
    totalRepayable: parseDecimal(api.total_repayable),
    totalPaid: parseDecimal(api.total_paid),
    outstandingBalance: parseDecimal(api.outstanding_balance),
    progressPct: api.progress_pct,
    status: api.status,
    purpose: api.purpose ?? null,
    repaymentFrequency: api.repayment_frequency,
    appliedAt: api.applied_at ?? new Date().toISOString(),
    approvedAt: api.approved_at ?? null,
    disbursedAt: api.disbursed_at ?? null,
    expectedFirstPaymentDate: api.expected_first_payment_date ?? null,
    expectedMaturityDate: api.expected_maturity_date ?? null,
    rejectionReason: api.rejection_reason ?? null,
    repayments: api.repayments?.map(mapApiLoanRepayment),
    groupName: api.group?.name,
  };
}

// ============================================================
// Notification Mapper
// ============================================================
export interface ApiNotification {
  id: string;
  user_id?: string;
  group_id?: string | null;
  group_name?: string | null;
  type: NotificationType;
  title: string;
  message?: string | null;
  status: NotificationStatus;
  data?: Record<string, unknown> | null;
  sent_at: string;
  read_at?: string | null;
}

export function mapApiNotification(api: ApiNotification): Notification {
  return {
    id: api.id,
    userId: api.user_id,
    groupId: api.group_id ?? null,
    groupName: api.group_name ?? null,
    type: api.type,
    title: api.title,
    message: api.message ?? null,
    status: api.status,
    data: api.data ?? null,
    sentAt: api.sent_at,
    readAt: api.read_at ?? null,
  };
}

// ============================================================
// Dashboard Overview Mapper
// ============================================================
export interface ApiDashboardOverview {
  currency: string;
  symbol: string;
  total_savings: string;
  active_groups_count: number;
  outstanding_loan_balance: string;
  active_loans_count: number;
  next_contribution?: {
    id: string;
    group_id: string;
    group_name?: string | null;
    amount: string;
    due_date?: string | null;
    status: string;
  } | null;
  next_repayment?: {
    id: string;
    loan_id: string;
    loan_number?: string | null;
    group_name?: string | null;
    amount: string;
    due_date?: string | null;
    status: string;
  } | null;
  recent_activity: Array<{
    id: string;
    transaction_number: string;
    type: string;
    amount: string;
    status: string;
    description: string;
    transaction_date: string;
    group_id?: string | null;
    group_name?: string | null;
    reference_number?: string | null;
  }>;
  group_summaries: Array<{
    id: string;
    name: string;
    role: string;
    role_label: string;
    member_count: number;
    location?: string | null;
    total_saved: string;
    cycle_name?: string | null;
    cycle_progress: number;
    contribution_amount: string;
    contribution_frequency: string;
    status: string;
  }>;
  unread_notifications_count: number;
}

export function mapApiDashboard(api: ApiDashboardOverview): DashboardOverview {
  return {
    currency: api.currency,
    symbol: api.symbol,
    totalSavings: parseDecimal(api.total_savings),
    activeGroupsCount: api.active_groups_count,
    outstandingLoanBalance: parseDecimal(api.outstanding_loan_balance),
    activeLoansCount: api.active_loans_count,
    nextContribution: api.next_contribution
      ? {
          id: api.next_contribution.id,
          groupId: api.next_contribution.group_id,
          groupName: api.next_contribution.group_name ?? null,
          amount: parseDecimal(api.next_contribution.amount),
          dueDate: api.next_contribution.due_date ?? null,
          status: api.next_contribution.status,
        }
      : null,
    nextRepayment: api.next_repayment
      ? {
          id: api.next_repayment.id,
          loanId: api.next_repayment.loan_id,
          loanNumber: api.next_repayment.loan_number ?? null,
          groupName: api.next_repayment.group_name ?? null,
          amount: parseDecimal(api.next_repayment.amount),
          dueDate: api.next_repayment.due_date ?? null,
          status: api.next_repayment.status,
        }
      : null,
    recentActivity: (api.recent_activity ?? []).map((t) => ({
      id: t.id,
      transactionNumber: t.transaction_number,
      type: t.type,
      amount: parseDecimal(t.amount),
      status: t.status,
      description: t.description,
      transactionDate: t.transaction_date,
      groupId: t.group_id ?? null,
      groupName: t.group_name ?? null,
      referenceNumber: t.reference_number ?? null,
    })),
    groupSummaries: (api.group_summaries ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      role: g.role,
      roleLabel: g.role_label,
      memberCount: g.member_count,
      location: g.location ?? null,
      totalSaved: parseDecimal(g.total_saved),
      cycleName: g.cycle_name ?? null,
      cycleProgress: g.cycle_progress,
      contributionAmount: parseDecimal(g.contribution_amount),
      contributionFrequency: g.contribution_frequency,
      status: g.status,
    })),
    unreadNotificationsCount: api.unread_notifications_count ?? 0,
  };
}

// ============================================================
// Admin Mappers
// ============================================================
export interface ApiAdminOverview {
  currency: string;
  symbol: string;
  metrics: {
    total_users: number;
    active_users: number;
    total_groups: number;
    active_groups: number;
    total_contributions_volume: string;
    active_loans_count: number;
    total_loans_outstanding: string;
  };
  recent_activity: Array<{
    id: string;
    transaction_number: string;
    type: string;
    amount: string;
    status: string;
    description?: string | null;
    user_id?: string | null;
    user_name?: string | null;
    group_id?: string | null;
    group_name?: string | null;
    reference_number?: string | null;
    transaction_date: string;
  }>;
}

export function mapApiAdminOverview(api: ApiAdminOverview): AdminOverview {
  return {
    currency: api.currency,
    symbol: api.symbol,
    metrics: {
      totalUsers: api.metrics.total_users,
      activeUsers: api.metrics.active_users,
      totalGroups: api.metrics.total_groups,
      activeGroups: api.metrics.active_groups,
      totalContributionsVolume: parseDecimal(api.metrics.total_contributions_volume),
      activeLoansCount: api.metrics.active_loans_count,
      totalLoansOutstanding: parseDecimal(api.metrics.total_loans_outstanding),
    },
    recentActivity: (api.recent_activity ?? []).map((t) => ({
      id: t.id,
      transactionNumber: t.transaction_number,
      type: t.type,
      amount: parseDecimal(t.amount),
      status: t.status,
      description: t.description ?? null,
      userId: t.user_id ?? null,
      userName: t.user_name ?? null,
      groupId: t.group_id ?? null,
      groupName: t.group_name ?? null,
      referenceNumber: t.reference_number ?? null,
      transactionDate: t.transaction_date,
    })),
  };
}

export interface ApiAdminTransaction {
  id: string;
  transaction_number: string;
  type: string;
  amount: string;
  currency: string;
  status: string;
  reference_number?: string | null;
  description?: string | null;
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
  group?: {
    id: string;
    name: string;
  } | null;
  transaction_date: string;
}

export function mapApiAdminTransaction(api: ApiAdminTransaction): AdminTransaction {
  return {
    id: api.id,
    transactionNumber: api.transaction_number,
    type: api.type,
    amount: parseDecimal(api.amount),
    currency: api.currency,
    status: api.status,
    referenceNumber: api.reference_number ?? null,
    description: api.description ?? null,
    user: api.user ?? null,
    group: api.group ?? null,
    transactionDate: api.transaction_date,
  };
}

