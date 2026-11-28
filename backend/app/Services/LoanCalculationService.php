<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Collection;

class LoanCalculationService
{
    /**
     * Calculate loan terms using simple interest.
     */
    public function calculateTerms(float $principal, float $interestRate, int $termMonths, string $frequency = 'MONTHLY'): array
    {
        // Interest rate is expected as an annual percentage e.g., 10 for 10%
        // But for group loans it might be flat rate per term. 
        // Let's assume the rate is the total flat rate for the term based on how typical savings groups work, 
        // or a simple monthly rate. 
        // Actually, typical groups use a monthly interest rate.
        // Let's assume interest rate provided is a flat rate for the entire loan duration for simplicity, or monthly.
        // The prompt said: "Principal: K1,000, Interest rate: 10%, Interest: K100, Total: K1,100"
        // This implies the interest rate is a flat rate over the principal, regardless of term length.
        $rateDecimal = $interestRate / 100;
        $totalInterest = $principal * $rateDecimal;
        $totalRepayable = $principal + $totalInterest;

        // Determine number of installments based on frequency and term
        $installments = $this->calculateInstallmentCount($termMonths, $frequency);
        $installmentAmount = $installments > 0 ? $totalRepayable / $installments : $totalRepayable;

        return [
            'principal' => round($principal, 2),
            'interest_rate' => $interestRate,
            'total_interest' => round($totalInterest, 2),
            'total_repayable' => round($totalRepayable, 2),
            'installment_count' => $installments,
            'installment_amount' => round($installmentAmount, 2),
        ];
    }

    /**
     * Generate the repayment schedule.
     */
    public function generateSchedule(float $principal, float $totalInterest, int $installments, Carbon $startDate, string $frequency = 'MONTHLY'): Collection
    {
        $schedule = collect();
        $totalRepayable = $principal + $totalInterest;
        
        $basePrincipal = floor(($principal / $installments) * 100) / 100;
        $baseInterest = floor(($totalInterest / $installments) * 100) / 100;
        $baseTotal = floor(($totalRepayable / $installments) * 100) / 100;

        $accumulatedPrincipal = 0;
        $accumulatedInterest = 0;
        $accumulatedTotal = 0;

        $currentDate = $startDate->copy();

        for ($i = 1; $i <= $installments; $i++) {
            $dueDate = $this->calculateNextDueDate($currentDate, $frequency);
            $currentDate = $dueDate->copy();

            if ($i === $installments) {
                // Last installment takes the remainder to prevent rounding loss
                $expectedPrincipal = round($principal - $accumulatedPrincipal, 2);
                $expectedInterest = round($totalInterest - $accumulatedInterest, 2);
                $expectedTotal = round($totalRepayable - $accumulatedTotal, 2);
            } else {
                $expectedPrincipal = $basePrincipal;
                $expectedInterest = $baseInterest;
                $expectedTotal = round($basePrincipal + $baseInterest, 2);
            }

            $accumulatedPrincipal += $expectedPrincipal;
            $accumulatedInterest += $expectedInterest;
            $accumulatedTotal += $expectedTotal;

            $schedule->push([
                'installment_number' => $i,
                'due_date' => $dueDate->format('Y-m-d'),
                'expected_principal' => $expectedPrincipal,
                'expected_interest' => $expectedInterest,
                'expected_total' => $expectedTotal,
            ]);
        }

        return $schedule;
    }

    private function calculateInstallmentCount(int $termMonths, string $frequency): int
    {
        return match (strtoupper($frequency)) {
            'WEEKLY' => $termMonths * 4,
            'BIWEEKLY' => $termMonths * 2,
            'MONTHLY' => $termMonths,
            default => $termMonths,
        };
    }

    private function calculateNextDueDate(Carbon $date, string $frequency): Carbon
    {
        return match (strtoupper($frequency)) {
            'WEEKLY' => $date->addWeek(),
            'BIWEEKLY' => $date->addWeeks(2),
            'MONTHLY' => $date->addMonth(),
            default => $date->addMonth(),
        };
    }
}
