<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Contribution\StoreContributionRequest;
use App\Http\Resources\ContributionResource;
use App\Models\Contribution;
use App\Services\ContributionService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContributionController extends Controller
{
    public function __construct(
        protected ContributionService $contributions,
        protected NotificationService $notifications
    ) {
    }

    /**
     * GET /api/v1/contributions
     */
    public function index(Request $request): JsonResponse
    {
        $query = Contribution::with(['group:id,name,group_code', 'user:id,first_name,last_name', 'savingsCycle:id,name,cycle_number']);

        if (! $request->user()->isPlatformAdmin()) {
            $query->where('user_id', $request->user()->id);
        }

        if ($request->filled('group_id')) {
            $groupId = $request->string('group_id');

            abort_unless(
                $request->user()->isPlatformAdmin() ||
                    $request->user()->groupMemberships()->where('group_id', $groupId)->exists(),
                403,
                'You do not have access to this group\'s contributions.'
            );

            $query->where('group_id', $groupId);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $contributions = $query->latest('due_date')->paginate($request->integer('per_page', 20));

        return $this->success(ContributionResource::collection($contributions));
    }

    /**
     * POST /api/v1/contributions
     *
     * Database-backed contribution flow (not Stellar).
     */
    public function store(StoreContributionRequest $request): JsonResponse
    {
        $contribution = $this->contributions->record(
            $request->user(),
            $request->validated(),
        );

        $this->notifications->contributionRecorded($contribution);

        return response()->json([
            'success' => true,
            'message' => 'Contribution recorded successfully.',
            'data' => new ContributionResource($contribution),
        ], 201);
    }
}
