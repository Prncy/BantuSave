export type UserRole = "MEMBER" | "GROUP_ADMIN" | "TREASURER" | "PLATFORM_ADMIN";

export type GroupStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED"
  | "PENDING_APPROVAL";

export type GroupMemberStatus =
  | "ACTIVE"
  | "PENDING"
  | "SUSPENDED"
  | "REMOVED"
  | "LEFT";

export type SavingsCycleStatus =
  | "NOT_STARTED"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED";

export type ContributionStatus =
  | "PENDING"
  | "PAID"
  | "OVERDUE"
  | "PARTIAL"
  | "WAIVED";

export type ContributionMethod =
  | "CASH"
  | "MOBILE_MONEY"
  | "BANK_TRANSFER"
  | "STELLAR"
  | "OTHER";

export type LoanStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ACTIVE"
  | "REPAID"
  | "DEFAULTED"
  | "REJECTED"
  | "CANCELLED";

export type LoanRepaymentStatus =
  | "PENDING"
  | "PAID"
  | "PARTIAL"
  | "OVERDUE"
  | "WAIVED";

export type TransactionType =
  | "CONTRIBUTION"
  | "LOAN_DISBURSEMENT"
  | "LOAN_REPAYMENT"
  | "WITHDRAWAL"
  | "DIVIDEND"
  | "FEE"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "ADJUSTMENT"
  | "OTHER";

export type TransactionStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "PROCESSING";

export type NotificationType =
  | "CONTRIBUTION_REMINDER"
  | "CONTRIBUTION_CONFIRMED"
  | "LOAN_APPLICATION_RECEIVED"
  | "LOAN_APPROVED"
  | "LOAN_REJECTED"
  | "LOAN_REPAYMENT_REMINDER"
  | "LOAN_REPAYMENT_CONFIRMED"
  | "GROUP_INVITATION"
  | "GROUP_MEMBER_JOINED"
  | "GROUP_ANNOUNCEMENT"
  | "SYSTEM"
  | "APPROVAL_REQUESTED";

export type NotificationStatus = "UNREAD" | "READ" | "DISMISSED";

export type Frequency =
  | "DAILY"
  | "WEEKLY"
  | "BIWEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "ANNUALLY";

export interface User {
  id: string;
  email: string;
  phoneNumber?: string | null;
  firstName: string;
  lastName: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;
  avatarUrl?: string | null;
  country: string;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  createdAt: Date | string;
}

export interface Group {
  id: string;
  name: string;
  description?: string | null;
  groupCode: string;
  memberCount: number;
  maxMembers?: number | null;
  status: GroupStatus;
  statusLabel?: string;
  location?: string | null;
  province?: string | null;
  meetingDay?: string | null;
  meetingTime?: string | null;
  meetingLocation?: string | null;
  contributionAmount?: number | null;
  contributionFrequency?: Frequency | null;
  savingsGoalAmount?: number | null;
  currentSavings: number;
  totalLoansOutstanding: number;
  cashOnHand: number;
  createdById: string;
  createdAt: Date | string;
  myMembership?: GroupMember;
  activeCycle?: SavingsCycle & { progressPct?: number };
}

export interface GroupRule {
  id: string;
  groupId: string;
  ruleType: string;
  ruleKey: string;
  ruleValue: string;
  description?: string | null;
  isActive: boolean;
}

export interface GroupMemberWithUser extends GroupMember {
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone_number?: string | null;
    avatar_url?: string | null;
  };
}

export interface GroupDetail extends Group {
  members?: GroupMemberWithUser[];
  savingsCycles?: (SavingsCycle & { progressPct?: number; groupName?: string })[];
  rules?: GroupRule[];
}

export interface GroupMember {
  id: string;
  userId: string;
  groupId: string;
  roleInGroup: UserRole;
  status: GroupMemberStatus;
  joinDate?: Date | string | null;
  sharesOwned: number;
  totalContributed: number;
  totalWithdrawn: number;
}

export interface SavingsCycle {
  id: string;
  groupId: string;
  cycleNumber: number;
  name?: string | null;
  status: SavingsCycleStatus;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  contributionAmount: number;
  contributionFrequency: Frequency;
  totalExpectedAmount: number;
  totalCollectedAmount: number;
  progressPct?: number;
  groupName?: string;
}

export interface Contribution {
  id: string;
  groupMemberId: string;
  savingsCycleId?: string | null;
  userId: string;
  groupId: string;
  contributionNumber?: number;
  periodStartDate?: Date | string | null;
  periodEndDate?: Date | string | null;
  dueDate?: Date | string | null;
  expectedAmount: number;
  actualAmount: number;
  outstandingAmount: number;
  status: ContributionStatus;
  method?: ContributionMethod | null;
  paidAt?: Date | string | null;
  createdAt: Date | string;
  groupName?: string;
}

export interface Loan {
  id: string;
  groupId: string;
  groupMemberId: string;
  userId: string;
  loanNumber: string;
  principalAmount: number;
  interestRate: number;
  loanTermMonths: number;
  totalRepayable: number;
  totalPaid: number;
  outstandingBalance: number;
  status: LoanStatus;
  purpose?: string | null;
  repaymentFrequency: Frequency;
  appliedAt: Date | string;
  approvedAt?: Date | string | null;
  disbursedAt?: Date | string | null;
  expectedFirstPaymentDate?: Date | string | null;
  expectedMaturityDate?: Date | string | null;
  rejectionReason?: string | null;
  progressPct?: number;
  repayments?: LoanRepayment[];
  groupName?: string;
}

export interface LoanRepayment {
  id: string;
  loanId: string;
  userId: string;
  installmentNumber?: number | null;
  dueDate?: Date | string | null;
  paidAt?: Date | string | null;
  expectedPrincipal: number;
  expectedInterest: number;
  expectedTotal: number;
  actualPaid: number;
  principalPaid: number;
  interestPaid: number;
  penaltyPaid: number;
  status: LoanRepaymentStatus;
  method?: ContributionMethod | null;
  createdAt: Date | string;
}

export interface Notification {
  id: string;
  userId?: string;
  groupId?: string | null;
  groupName?: string | null;
  type: NotificationType;
  title: string;
  message?: string | null;
  status: NotificationStatus;
  data?: Record<string, unknown> | null;
  sentAt: Date | string;
  readAt?: Date | string | null;
}

export interface DashboardOverview {
  currency: string;
  symbol: string;
  totalSavings: number;
  activeGroupsCount: number;
  outstandingLoanBalance: number;
  activeLoansCount: number;
  nextContribution?: {
    id: string;
    groupId: string;
    groupName?: string | null;
    amount: number;
    dueDate?: string | null;
    status: string;
  } | null;
  nextRepayment?: {
    id: string;
    loanId: string;
    loanNumber?: string | null;
    groupName?: string | null;
    amount: number;
    dueDate?: string | null;
    status: string;
  } | null;
  recentActivity: Array<{
    id: string;
    transactionNumber: string;
    type: string;
    amount: number;
    status: string;
    description: string;
    transactionDate: string;
    groupId?: string | null;
    groupName?: string | null;
    referenceNumber?: string | null;
  }>;
  groupSummaries: Array<{
    id: string;
    name: string;
    role: string;
    roleLabel: string;
    memberCount: number;
    location?: string | null;
    totalSaved: number;
    cycleName?: string | null;
    cycleProgress: number;
    contributionAmount: number;
    contributionFrequency: string;
    status: string;
  }>;
  unreadNotificationsCount: number;
}

export interface AdminOverview {
  currency: string;
  symbol: string;
  metrics: {
    totalUsers: number;
    activeUsers: number;
    totalGroups: number;
    activeGroups: number;
    totalContributionsVolume: number;
    activeLoansCount: number;
    totalLoansOutstanding: number;
  };
  recentActivity: Array<{
    id: string;
    transactionNumber: string;
    type: string;
    amount: number;
    status: string;
    description?: string | null;
    userId?: string | null;
    userName?: string | null;
    groupId?: string | null;
    groupName?: string | null;
    referenceNumber?: string | null;
    transactionDate: string;
  }>;
}

export interface AdminTransaction {
  id: string;
  transactionNumber: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  referenceNumber?: string | null;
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
  transactionDate: string;
}

export interface Transaction {
  id: string;
  transactionNumber: string;
  transactionDate: Date | string;
  type: TransactionType;
  status: TransactionStatus;
  groupId?: string | null;
  userId?: string | null;
  amount: number;
  currency: string;
  description?: string | null;
  referenceNumber?: string | null;
  createdAt: Date | string;
}

export interface AuditLog {
  id: string;
  timestamp: Date | string;
  actorId?: string | null;
  groupId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown> | null;
}

export type LeadershipChangeRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export interface LeadershipChangeRequest {
  id: string;
  groupId: string;
  currentLeaderId: string;
  proposedNewLeaderId: string;
  reason: string;
  requestedById: string;
  status: LeadershipChangeRequestStatus;
  reviewNotes?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  group?: {
    id: string;
    name: string;
    groupCode?: string;
    status?: string;
  };
  currentLeader?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  proposedNewLeader?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  requestedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  reviewedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}
