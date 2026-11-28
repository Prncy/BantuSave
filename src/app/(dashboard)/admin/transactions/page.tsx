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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/layout/DashboardShell";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "@/components/data/DataState";
import { Filter, ChevronLeft, ChevronRight } from "lucide-react";
import { formatKwacha, formatDate } from "@/lib/format";
import { adminService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { AdminTransaction } from "@/types";

const STATUS_VARIANTS: Record<string, "success" | "secondary" | "destructive" | "warning" | "info" | "default"> = {
  COMPLETED: "success",
  PENDING: "warning",
  PROCESSING: "info",
  FAILED: "destructive",
  CANCELLED: "secondary",
};

const TYPE_VARIANTS: Record<string, "success" | "secondary" | "destructive" | "warning" | "info" | "default"> = {
  CONTRIBUTION: "success",
  LOAN_DISBURSEMENT: "warning",
  LOAN_REPAYMENT: "info",
  WITHDRAWAL: "destructive",
  DIVIDEND: "default",
  FEE: "secondary",
  TRANSFER_IN: "success",
  TRANSFER_OUT: "warning",
  ADJUSTMENT: "secondary",
  OTHER: "secondary",
};

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = React.useState<AdminTransaction[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [type, setType] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);
  const perPage = 20;

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getTransactions({
        type: type || undefined,
        status: status || undefined,
        per_page: perPage,
        page,
      });
      setTransactions(res.transactions);
      setTotal(res.total);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [type, status, page]);

  React.useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.ceil(total / perPage);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Transactions"
        description={`${total} platform ledger entries recorded.`}
        actions={
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <Filter className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
        }
      />

      {/* Filters */}
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <Label className="text-xs">Transaction Type</Label>
            <Select
              className="mt-1.5"
              value={type}
              onChange={(e) => { setType(e.target.value); setPage(1); }}
            >
              <option value="">All types</option>
              <option value="CONTRIBUTION">Contribution</option>
              <option value="LOAN_DISBURSEMENT">Loan Disbursement</option>
              <option value="LOAN_REPAYMENT">Loan Repayment</option>
              <option value="WITHDRAWAL">Withdrawal</option>
              <option value="DIVIDEND">Dividend</option>
              <option value="FEE">Fee</option>
              <option value="TRANSFER_IN">Transfer In</option>
              <option value="TRANSFER_OUT">Transfer Out</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Status</Label>
            <Select
              className="mt-1.5"
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            >
              <option value="">All statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="PENDING">Pending</option>
              <option value="PROCESSING">Processing</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Ledger Entries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8">
              <LoadingState message="Loading transactions…" />
            </div>
          ) : error ? (
            <div className="p-8">
              <ErrorState message={error} onRetry={load} />
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No transactions found"
                message={
                  type || status
                    ? "Try clearing your filters to see more entries."
                    : "Transactions will appear here once activity occurs."
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Txn #</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Group</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {transactions.map((txn) => (
                      <tr key={txn.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {txn.transactionNumber}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={TYPE_VARIANTS[txn.type] ?? "secondary"}
                            className="text-[10px]"
                          >
                            {txn.type.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          {formatKwacha(txn.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={STATUS_VARIANTS[txn.status] ?? "secondary"}
                            className="text-[10px]"
                          >
                            {txn.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {txn.user ? (
                            <div>
                              <div className="font-medium">{txn.user.name}</div>
                              <div className="text-xs text-muted-foreground">{txn.user.email}</div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">System</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {txn.group ? (
                            <span className="font-medium">{txn.group.name}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(txn.transactionDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
                  <div className="text-xs text-muted-foreground">
                    Showing {(page - 1) * perPage + 1} to{" "}
                    {Math.min(page * perPage, total)} of {total} transactions
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1 || loading}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Page {page} of {totalPages}
                    </span>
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
        </CardContent>
      </Card>
    </div>
  );
}
