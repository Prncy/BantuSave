<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContributionStatus;
use App\Enums\SavingsCycleStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ContributionResource;
use App\Http\Resources\SavingsCycleResource;
use App\Models\Contribution;
use App\Models\SavingsCycle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SavingsController extends Controller
{
    /**
     * GET /api/v1/savings
     *
     * Aggregated savings overview from authoritative database records.
     */
    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $groupIds = $request->user()->groupMemberships()->pluck('group_id');

        $contributionQuery = Contribution::query()->where('user_id', $userId);

        $totalSaved = (clone $contributionQuery)
            ->where('status', ContributionStatus::PAID->value)
            ->sum('actual_amount');

        $totalExpected = (clone $contributionQuery)->sum('expected_amount');

        $contributionCount = (clone $contributionQuery)->count();

        $recentContributions = Contribution::with(['group:id,name,group_code'])
            ->where('user_id', $userId)
            ->latest('due_date')
            ->limit(30)
            ->get();

        $cycles = SavingsCycle::with(['group:id,name,group_code'])
            ->whereIn('group_id', $groupIds)
            ->latest('start_date')
            ->limit(12)
            ->get();

        $activeCycles = $cycles->where('status', SavingsCycleStatus::ACTIVE->value)->count();

        $totalOutstanding = (clone $contributionQuery)
            ->whereIn('status', [
                ContributionStatus::PENDING->value,
                ContributionStatus::OVERDUE->value,
                ContributionStatus::PARTIAL->value,
            ])
            ->sum('outstanding_amount');

        return $this->success([
            'summary' => [
                'currency' => 'ZMW',
                'symbol' => 'K',
                'total_saved' => number_format((float) $totalSaved, 2, '.', ''),
                'total_expected' => number_format((float) $totalExpected, 2, '.', ''),
                'total_outstanding' => number_format((float) $totalOutstanding, 2, '.', ''),
                'contribution_count' => $contributionCount,
                'active_cycles' => $activeCycles,
            ],
            'cycles' => SavingsCycleResource::collection($cycles),
            'recent_contributions' => ContributionResource::collection($recentContributions),
        ]);
    }
}
