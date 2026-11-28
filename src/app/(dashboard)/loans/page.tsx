"use client";

import { useCallback, useEffect, useState } from "react";
import {
  loanService,
  type StoreLoanPayload,
  type RepayLoanPayload,
  type RejectLoanPayload,
} from "@/lib/api/services";
import { groupService } from "@/lib/api/services";
import type { Loan, LoanRepayment, Group, LoanStatus } from "@/types";
import { PageHeader } from "@/components/layout/DashboardShell";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number, sym = "K") {
  return `${sym}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-ZM", { year: "numeric", month: "short", day: "numeric" });
}

const STATUS_META: Record<LoanStatus, { label: string; cls: string }> = {
  PENDING_APPROVAL: { label: "Pending", cls: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  APPROVED:         { label: "Approved", cls: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  ACTIVE:           { label: "Active", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  REPAID:           { label: "Repaid", cls: "bg-green-500/15 text-green-400 border-green-500/30" },
  DEFAULTED:        { label: "Defaulted", cls: "bg-red-500/15 text-red-400 border-red-500/30" },
  REJECTED:         { label: "Rejected", cls: "bg-slate-500/15 text-slate-400 border-slate-500/30" },
  CANCELLED:        { label: "Cancelled", cls: "bg-slate-500/15 text-slate-400 border-slate-500/30" },
};

const REPAYMENT_STATUS_META: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Due", cls: "text-amber-400" },
  PARTIAL: { label: "Partial", cls: "text-orange-400" },
  PAID:    { label: "Paid", cls: "text-emerald-400" },
  OVERDUE: { label: "Overdue", cls: "text-red-400" },
  WAIVED:  { label: "Waived", cls: "text-slate-400" },
};

// ─── Spinner ─────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
    </div>
  );
}

// ─── Apply Loan Modal ─────────────────────────────────────────────────────────
interface ApplyModalProps {
  groups: Group[];
  onClose: () => void;
  onSuccess: () => void;
}

function ApplyLoanModal({ groups, onClose, onSuccess }: ApplyModalProps) {
  const [form, setForm] = useState<StoreLoanPayload>({
    group_id: "",
    principal_amount: 0,
    loan_term_months: 6,
    purpose: "",
    repayment_frequency: "MONTHLY",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof StoreLoanPayload, v: string | number) =>
    setForm((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await loanService.apply(form);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string; reason?: string } } })?.response?.data?.reason
        || (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        || "Failed to submit loan application.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <h2 className="mb-1 text-xl font-semibold text-white">Apply for a Loan</h2>
        <p className="mb-5 text-sm text-slate-400">Eligibility and interest are calculated by the server.</p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-slate-300">Group</label>
            <select
              id="apply-group-id"
              required
              value={form.group_id}
              onChange={(e) => set("group_id", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select a group…</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm text-slate-300">Amount (K)</label>
              <input
                id="apply-principal"
                type="number"
                min={1}
                step={50}
                required
                value={form.principal_amount || ""}
                onChange={(e) => set("principal_amount", parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="1000"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-slate-300">Term (months)</label>
              <input
                id="apply-term"
                type="number"
                min={1}
                max={60}
                required
                value={form.loan_term_months}
                onChange={(e) => set("loan_term_months", parseInt(e.target.value) || 1)}
                className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm text-slate-300">Repayment Frequency</label>
            <select
              id="apply-frequency"
              value={form.repayment_frequency}
              onChange={(e) => set("repayment_frequency", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="MONTHLY">Monthly</option>
              <option value="WEEKLY">Weekly</option>
              <option value="BIWEEKLY">Bi-weekly</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-slate-300">Purpose <span className="text-slate-500">(optional)</span></label>
            <textarea
              id="apply-purpose"
              rows={2}
              value={form.purpose || ""}
              onChange={(e) => set("purpose", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              placeholder="Business capital, school fees…"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              id="apply-cancel"
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              id="apply-submit"
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading ? "Submitting…" : "Submit Application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Repay Modal ──────────────────────────────────────────────────────────────
interface RepayModalProps {
  loan: Loan;
  onClose: () => void;
  onSuccess: () => void;
}

function RepayModal({ loan, onClose, onSuccess }: RepayModalProps) {
  const [form, setForm] = useState<RepayLoanPayload>({ amount: 0, notes: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.amount <= 0) { setError("Amount must be positive."); return; }
    setLoading(true);
    setError(null);
    try {
      await loanService.repay(loan.id, form);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Repayment failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <h2 className="mb-1 text-xl font-semibold text-white">Make a Repayment</h2>
        <p className="mb-1 text-sm text-slate-400">Loan #{loan.loanNumber}</p>
        <p className="mb-5 text-sm text-slate-300">
          Outstanding: <span className="font-semibold text-red-400">{fmt(loan.outstandingBalance)}</span>
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-slate-300">Amount (K)</label>
            <input
              id="repay-amount"
              type="number"
              min={0.01}
              step={0.01}
              max={loan.outstandingBalance}
              required
              value={form.amount || ""}
              onChange={(e) => setForm((p) => ({ ...p, amount: parseFloat(e.target.value) || 0 }))}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder={`Max: ${loan.outstandingBalance}`}
            />
            <button
              type="button"
              className="mt-1 text-xs text-indigo-400 hover:underline"
              onClick={() => setForm((p) => ({ ...p, amount: loan.outstandingBalance }))}
            >
              Pay full balance ({fmt(loan.outstandingBalance)})
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm text-slate-300">Notes <span className="text-slate-500">(optional)</span></label>
            <input
              id="repay-notes"
              type="text"
              value={form.notes || ""}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="e.g. Cash payment at meeting"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              id="repay-cancel"
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              id="repay-submit"
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Processing…" : "Record Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Reject Modal ─────────────────────────────────────────────────────────────
interface RejectModalProps {
  loan: Loan;
  onClose: () => void;
  onSuccess: () => void;
}

function RejectModal({ loan, onClose, onSuccess }: RejectModalProps) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setError("Rejection reason is required."); return; }
    setLoading(true);
    setError(null);
    try {
      await loanService.reject(loan.id, { rejection_reason: reason } as RejectLoanPayload);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Rejection failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <h2 className="mb-1 text-xl font-semibold text-white">Reject Loan Application</h2>
        <p className="mb-5 text-sm text-slate-400">Loan #{loan.loanNumber}</p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-slate-300">Rejection Reason</label>
            <textarea
              id="reject-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              placeholder="Explain why the loan is being rejected…"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              id="reject-cancel"
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              id="reject-submit"
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
            >
              {loading ? "Rejecting…" : "Reject Loan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Repayment Schedule Panel ─────────────────────────────────────────────────
function RepaymentSchedule({ repayments }: { repayments: LoanRepayment[] }) {
  if (!repayments.length) {
    return <p className="text-sm text-slate-500 italic">No repayment schedule available yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left text-xs text-slate-500 uppercase tracking-wider">
            <th className="pb-2 pr-4">#</th>
            <th className="pb-2 pr-4">Due Date</th>
            <th className="pb-2 pr-4 text-right">Expected</th>
            <th className="pb-2 pr-4 text-right">Paid</th>
            <th className="pb-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {repayments
            .sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0))
            .map((r) => {
              const meta = REPAYMENT_STATUS_META[r.status] ?? { label: r.status, cls: "text-slate-400" };
              const isOverdue =
                (r.status === "PENDING" || r.status === "PARTIAL") &&
                r.dueDate &&
                new Date(r.dueDate) < new Date();
              return (
                <tr key={r.id} className="border-b border-white/5 last:border-0">
                  <td className="py-2.5 pr-4 text-slate-400">{r.installmentNumber ?? "—"}</td>
                  <td className={`py-2.5 pr-4 ${isOverdue ? "text-red-400" : "text-slate-300"}`}>
                    {fmtDate(r.dueDate)}
                    {isOverdue && <span className="ml-1 text-xs">⚠</span>}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-slate-300">{fmt(r.expectedTotal)}</td>
                  <td className="py-2.5 pr-4 text-right text-slate-300">{fmt(r.actualPaid)}</td>
                  <td className={`py-2.5 font-medium ${meta.cls}`}>{meta.label}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Loan Card ────────────────────────────────────────────────────────────────
interface LoanCardProps {
  loan: Loan & { repayments?: LoanRepayment[]; rejectionReason?: string | null; progressPct?: number };
  onRepay: (loan: Loan) => void;
  onApprove: (loan: Loan) => void;
  onReject: (loan: Loan) => void;
}

function LoanCard({ loan, onRepay, onApprove, onReject }: LoanCardProps) {
  const [expanded, setExpanded] = useState(false);
  const meta = STATUS_META[loan.status] ?? { label: loan.status, cls: "bg-slate-500/15 text-slate-400 border-slate-500/30" };
  const progress = loan.progressPct ?? (loan.totalRepayable > 0 ? (loan.totalPaid / loan.totalRepayable) * 100 : 0);
  const canRepay = loan.status === "APPROVED" || loan.status === "ACTIVE";
  const isPending = loan.status === "PENDING_APPROVAL";

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/80 backdrop-blur overflow-hidden transition hover:border-white/20">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-medium text-slate-300">{loan.loanNumber}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.cls}`}>
              {meta.label}
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{fmt(loan.principalAmount)}</p>
          {loan.purpose && <p className="mt-0.5 text-sm text-slate-400 truncate">{loan.purpose}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-slate-500">Outstanding</p>
          <p className={`text-lg font-bold ${loan.outstandingBalance > 0 ? "text-red-400" : "text-emerald-400"}`}>
            {fmt(loan.outstandingBalance)}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-px border-t border-white/5 bg-white/5">
        {[
          { label: "Total Repayable", value: fmt(loan.totalRepayable) },
          { label: "Total Paid", value: fmt(loan.totalPaid) },
          { label: "Term", value: `${loan.loanTermMonths}mo` },
        ].map((s) => (
          <div key={s.label} className="bg-slate-900/80 px-4 py-3">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-200">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Progress */}
      {canRepay && (
        <div className="px-5 pt-4">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Repayment progress</span>
            <span>{progress.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Rejection reason */}
      {loan.status === "REJECTED" && loan.rejectionReason && (
        <div className="mx-5 mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">
          Reason: {loan.rejectionReason}
        </div>
      )}

      {/* Actions + schedule toggle */}
      <div className="flex items-center gap-2 p-4 pt-3">
        {canRepay && (
          <button
            id={`repay-btn-${loan.id}`}
            onClick={() => onRepay(loan)}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
          >
            Make Repayment
          </button>
        )}
        {isPending && (
          <>
            <button
              id={`approve-btn-${loan.id}`}
              onClick={() => onApprove(loan)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
            >
              Approve
            </button>
            <button
              id={`reject-btn-${loan.id}`}
              onClick={() => onReject(loan)}
              className="rounded-lg bg-red-600/20 border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-600/30"
            >
              Reject
            </button>
          </>
        )}
        {loan.repayments && loan.repayments.length > 0 && (
          <button
            id={`toggle-schedule-${loan.id}`}
            onClick={() => setExpanded((v) => !v)}
            className="ml-auto text-xs text-indigo-400 hover:underline"
          >
            {expanded ? "Hide schedule" : `View schedule (${loan.repayments.length})`}
          </button>
        )}
      </div>

      {/* Repayment Schedule */}
      {expanded && loan.repayments && (
        <div className="border-t border-white/10 bg-slate-950/50 px-5 py-4">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Repayment Schedule
          </h4>
          <RepaymentSchedule repayments={loan.repayments} />
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LoansPage() {
  const [loans, setLoans] = useState<(Loan & { repayments?: LoanRepayment[]; rejectionReason?: string | null; progressPct?: number })[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [showApply, setShowApply] = useState(false);
  const [repayTarget, setRepayTarget] = useState<Loan | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Loan | null>(null);
  const [approving, setApproving] = useState<string | null>(null);

  const loadLoans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loansData, groupsData] = await Promise.all([
        loanService.getAll(),
        groupService.getAll(),
      ]);
      setLoans(loansData as (Loan & { repayments?: LoanRepayment[]; rejectionReason?: string | null; progressPct?: number })[]);
      setGroups(groupsData);
    } catch {
      setError("Failed to load loans. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadLoans(); }, [loadLoans]);

  async function handleApprove(loan: Loan) {
    setApproving(loan.id);
    try {
      await loanService.approve(loan.id);
      await loadLoans();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Approval failed.";
      alert(msg);
    } finally {
      setApproving(null);
    }
  }

  const stats = {
    total: loans.length,
    active: loans.filter((l) => l.status === "APPROVED" || l.status === "ACTIVE").length,
    pending: loans.filter((l) => l.status === "PENDING_APPROVAL").length,
    outstanding: loans.reduce((sum, l) => sum + l.outstandingBalance, 0),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Loans"
        description="Track your group-backed loans, repayments, and schedules."
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Loans", value: stats.total, cls: "text-white" },
          { label: "Active", value: stats.active, cls: "text-blue-400" },
          { label: "Pending Approval", value: stats.pending, cls: "text-amber-400" },
          { label: "Outstanding Balance", value: fmt(stats.outstanding), cls: "text-red-400" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-white/10 bg-slate-900/80 p-4">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className={`mt-1 text-xl font-bold ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Apply button */}
      <div className="flex justify-end">
        <button
          id="apply-for-loan-btn"
          onClick={() => setShowApply(true)}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 shadow-lg shadow-indigo-500/20"
        >
          + Apply for a Loan
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <Spinner />
      ) : loans.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 py-16 text-center">
          <p className="text-2xl mb-2">🏦</p>
          <p className="text-slate-400">You have no loans yet.</p>
          <p className="mt-1 text-sm text-slate-500">Apply for a loan from one of your groups to get started.</p>
          <button
            id="apply-empty-btn"
            onClick={() => setShowApply(true)}
            className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            Apply Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => (
            <LoanCard
              key={loan.id}
              loan={loan}
              onRepay={setRepayTarget}
              onApprove={approving === loan.id ? () => {} : handleApprove}
              onReject={setRejectTarget}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {showApply && (
        <ApplyLoanModal
          groups={groups}
          onClose={() => setShowApply(false)}
          onSuccess={loadLoans}
        />
      )}
      {repayTarget && (
        <RepayModal
          loan={repayTarget}
          onClose={() => setRepayTarget(null)}
          onSuccess={loadLoans}
        />
      )}
      {rejectTarget && (
        <RejectModal
          loan={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onSuccess={loadLoans}
        />
      )}
    </div>
  );
}
