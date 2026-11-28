<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContributionStatus;
use App\Enums\GroupStatus;
use App\Enums\LeadershipChangeRequestStatus;
use App\Enums\LoanStatus;
use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\LeadershipChangeRequest;
use App\Models\Loan;
use App\Models\Transaction;
use App\Models\User;
use App\Services\LeadershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use RuntimeException;

class AdminController extends Controller
{
    public function __construct(
        protected LeadershipService $leadership
    ) {}

    public function overview(): JsonResponse
    {
        $totalUsers = User::count();
        $activeUsers = User::where('is_active', true)->count();

        $totalGroups = Group::count();
        $activeGroups = Group::where('status', GroupStatus::ACTIVE->value)->count();

        $totalContributionsVolume = Contribution::where('status', ContributionStatus::PAID->value)
            ->sum('actual_amount');

        $activeLoans = Loan::where('status', LoanStatus::ACTIVE->value)->get();
        $activeLoansCount = $activeLoans->count();
        $totalLoansOutstanding = $activeLoans->sum(fn ($l) => (float) $l->outstanding_balance);

        $recentTransactions = Transaction::with(['user:id,first_name,last_name,email', 'group:id,name'])
            ->latest('transaction_date')
            ->take(15)
            ->get()
            ->map(function (Transaction $t) {
                return [
                    'id' => $t->id,
                    'transaction_number' => $t->transaction_number,
                    'type' => $t->type->value ?? (string) $t->type,
                    'amount' => (string) $t->amount,
                    'status' => $t->status->value ?? (string) $t->status,
                    'description' => $t->description,
                    'user_id' => $t->user_id,
                    'user_name' => $t->user ? "{$t->user->first_name} {$t->user->last_name}" : null,
                    'group_id' => $t->group_id,
                    'group_name' => $t->group?->name,
                    'reference_number' => $t->reference_number,
                    'transaction_date' => $t->transaction_date?->toIso8601String() ?? $t->created_at?->toIso8601String(),
                ];
            });

        return response()->json([
            'success' => true,
            'data' => [
                'currency' => 'ZMW',
                'symbol' => 'K',
                'metrics' => [
                    'total_users' => $totalUsers,
                    'active_users' => $activeUsers,
                    'total_groups' => $totalGroups,
                    'active_groups' => $activeGroups,
                    'total_contributions_volume' => number_format((float) $totalContributionsVolume, 2, '.', ''),
                    'active_loans_count' => $activeLoansCount,
                    'total_loans_outstanding' => number_format((float) $totalLoansOutstanding, 2, '.', ''),
                ],
                'recent_activity' => $recentTransactions,
            ],
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::query()
            ->withCount('groupMemberships');

        if ($request->filled('search')) {
            $search = '%' . $request->string('search') . '%';
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', $search)
                    ->orWhere('last_name', 'like', $search)
                    ->orWhere('email', 'like', $search)
                    ->orWhere('phone_number', 'like', $search);
            });
        }

        if ($request->filled('role')) {
            $query->where('role', $request->string('role'));
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $users = $query->latest('created_at')->paginate($request->integer('per_page', 20));

        $data = $users->getCollection()->map(function (User $u) {
            return [
                'id' => $u->id,
                'first_name' => $u->first_name,
                'last_name' => $u->last_name,
                'email' => $u->email,
                'phone_number' => $u->phone_number,
                'role' => $u->role->value ?? (string) $u->role,
                'role_label' => $u->role->label(),
                'is_active' => (bool) $u->is_active,
                'is_verified' => (bool) $u->is_verified,
                'country' => $u->country,
                'city' => $u->city,
                'province' => $u->province,
                'memberships_count' => $u->group_memberships_count,
                'created_at' => $u->created_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
            ],
        ]);
    }

    public function groups(Request $request): JsonResponse
    {
        $query = Group::query()
            ->with(['createdBy:id,first_name,last_name,email'])
            ->withCount('members');

        if ($request->filled('search')) {
            $search = '%' . $request->string('search') . '%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
                    ->orWhere('group_code', 'like', $search)
                    ->orWhere('location', 'like', $search);
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $groups = $query->latest('created_at')->paginate($request->integer('per_page', 20));

        $data = $groups->getCollection()->map(function (Group $g) {
            return [
                'id' => $g->id,
                'name' => $g->name,
                'group_code' => $g->group_code,
                'status' => $g->status->value ?? (string) $g->status,
                'location' => $g->location ?? $g->province,
                'member_count' => $g->members_count ?? $g->member_count,
                'max_members' => $g->max_members,
                'current_savings' => (string) $g->current_savings,
                'total_loans_outstanding' => (string) $g->total_loans_outstanding,
                'cash_on_hand' => (string) $g->cash_on_hand,
                'created_by' => $g->createdBy ? "{$g->createdBy->first_name} {$g->createdBy->last_name}" : null,
                'created_at' => $g->created_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
            'meta' => [
                'current_page' => $groups->currentPage(),
                'last_page' => $groups->lastPage(),
                'per_page' => $groups->perPage(),
                'total' => $groups->total(),
            ],
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $query = Transaction::query()
            ->with(['user:id,first_name,last_name,email', 'group:id,name']);

        if ($request->filled('type')) {
            $query->where('type', $request->string('type'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $transactions = $query->latest('transaction_date')->paginate($request->integer('per_page', 20));

        $data = $transactions->getCollection()->map(function (Transaction $t) {
            return [
                'id' => $t->id,
                'transaction_number' => $t->transaction_number,
                'type' => $t->type->value ?? (string) $t->type,
                'amount' => (string) $t->amount,
                'currency' => $t->currency,
                'status' => $t->status->value ?? (string) $t->status,
                'reference_number' => $t->reference_number,
                'description' => $t->description,
                'user' => $t->user ? [
                    'id' => $t->user->id,
                    'name' => "{$t->user->first_name} {$t->user->last_name}",
                    'email' => $t->user->email,
                ] : null,
                'group' => $t->group ? [
                    'id' => $t->group->id,
                    'name' => $t->group->name,
                ] : null,
                'transaction_date' => $t->transaction_date?->toIso8601String() ?? $t->created_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'per_page' => $transactions->perPage(),
                'total' => $transactions->total(),
            ],
        ]);
    }

    public function leadershipRequests(Request $request): JsonResponse
    {
        $query = LeadershipChangeRequest::query()
            ->with([
                'group:id,name,group_code,status',
                'currentLeader:id,first_name,last_name,email',
                'proposedNewLeader:id,first_name,last_name,email',
                'requestedBy:id,first_name,last_name,email',
                'reviewedBy:id,first_name,last_name,email',
            ]);

        if ($request->filled('status')) {
            $status = $request->string('status')->toString();
            if (LeadershipChangeRequestStatus::tryFrom($status)) {
                $query->where('status', $status);
            }
        }

        if ($request->filled('group_id')) {
            $query->where('group_id', $request->string('group_id'));
        }

        $requests = $query
            ->latest('created_at')
            ->paginate($request->integer('per_page', 20));

        return response()->json([
            'success' => true,
            'data' => $requests->items(),
            'meta' => [
                'current_page' => $requests->currentPage(),
                'last_page' => $requests->lastPage(),
                'per_page' => $requests->perPage(),
                'total' => $requests->total(),
            ],
        ]);
    }

    public function approveLeadershipRequest(Request $request, LeadershipChangeRequest $leadershipRequest): JsonResponse
    {
        $request->validate([
            'review_notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        try {
            $result = $this->leadership->approveRequest(
                request: $leadershipRequest,
                reviewedBy: $request->user(),
                reviewNotes: $request->input('review_notes'),
            );
        } catch (InvalidArgumentException | RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Leadership change approved. Group leadership has been updated atomically.',
            'data' => $result,
        ]);
    }

    public function rejectLeadershipRequest(Request $request, LeadershipChangeRequest $leadershipRequest): JsonResponse
    {
        $request->validate([
            'rejection_reason' => ['required', 'string', 'max:2000'],
        ]);

        try {
            $result = $this->leadership->rejectRequest(
                request: $leadershipRequest,
                reviewedBy: $request->user(),
                reason: $request->string('rejection_reason')->toString(),
            );
        } catch (RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Leadership change request rejected.',
            'data' => $result,
        ]);
    }
}
