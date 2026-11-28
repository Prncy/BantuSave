<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\NotificationStatus;
use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * GET /api/v1/notifications
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $notifications = $user->notifications()
            ->with('group:id,name')
            ->latest('sent_at')
            ->paginate($request->integer('per_page', 20));

        $data = $notifications->getCollection()->map(function (Notification $n) {
            return [
                'id' => $n->id,
                'type' => $n->type->value ?? (string) $n->type,
                'title' => $n->title,
                'message' => $n->message,
                'status' => $n->status->value ?? (string) $n->status,
                'group_id' => $n->group_id,
                'group_name' => $n->group?->name,
                'data' => $n->data,
                'sent_at' => $n->sent_at?->toIso8601String() ?? $n->created_at?->toIso8601String(),
                'read_at' => $n->read_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
            'meta' => [
                'current_page' => $notifications->currentPage(),
                'last_page' => $notifications->lastPage(),
                'per_page' => $notifications->perPage(),
                'total' => $notifications->total(),
            ],
        ]);
    }

    /**
     * GET /api/v1/notifications/unread-count
     */
    public function unreadCount(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $count = $user->notifications()
            ->where('status', NotificationStatus::UNREAD->value)
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'count' => $count,
            ],
        ]);
    }

    /**
     * POST /api/v1/notifications/{notification}/read
     */
    public function markAsRead(Request $request, Notification $notification): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ((string) $notification->user_id !== (string) $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized. You cannot modify notifications belonging to other users.',
            ], 403);
        }

        $notification->update([
            'status' => NotificationStatus::READ,
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Notification marked as read.',
        ]);
    }

    /**
     * POST /api/v1/notifications/read-all
     */
    public function markAllAsRead(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $user->notifications()
            ->where('status', NotificationStatus::UNREAD->value)
            ->update([
                'status' => NotificationStatus::READ->value,
                'read_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'All notifications marked as read.',
        ]);
    }
}
