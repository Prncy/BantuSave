<?php

namespace Tests\Feature;

use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    protected User $user1;
    protected User $user2;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user1 = User::factory()->create();
        $this->user2 = User::factory()->create();

        Notification::create([
            'user_id' => $this->user1->id,
            'type' => NotificationType::SYSTEM,
            'title' => 'Welcome User 1',
            'message' => 'Hello user 1',
            'status' => NotificationStatus::UNREAD,
            'sent_at' => now(),
        ]);

        Notification::create([
            'user_id' => $this->user1->id,
            'type' => NotificationType::CONTRIBUTION_CONFIRMED,
            'title' => 'Contribution confirmed',
            'message' => 'Your contribution was confirmed',
            'status' => NotificationStatus::UNREAD,
            'sent_at' => now(),
        ]);

        Notification::create([
            'user_id' => $this->user2->id,
            'type' => NotificationType::SYSTEM,
            'title' => 'Welcome User 2',
            'message' => 'Hello user 2',
            'status' => NotificationStatus::UNREAD,
            'sent_at' => now(),
        ]);
    }

    public function test_user_can_list_own_notifications()
    {
        $response = $this->actingAs($this->user1)
            ->getJson('/api/v1/notifications');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['title' => 'Welcome User 1']);
    }

    public function test_user_cannot_access_another_users_notifications()
    {
        $otherNotification = Notification::where('user_id', $this->user2->id)->first();

        // user1 tries to mark user2's notification as read
        $response = $this->actingAs($this->user1)
            ->postJson("/api/v1/notifications/{$otherNotification->id}/read");

        $response->assertForbidden();
    }

    public function test_unread_count_is_correct()
    {
        $response = $this->actingAs($this->user1)
            ->getJson('/api/v1/notifications/unread-count');

        $response->assertOk()
            ->assertJsonPath('data.count', 2);
    }

    public function test_user_can_mark_notification_as_read()
    {
        $notif = Notification::where('user_id', $this->user1->id)->first();

        $response = $this->actingAs($this->user1)
            ->postJson("/api/v1/notifications/{$notif->id}/read");

        $response->assertOk();

        $this->assertDatabaseHas('notifications', [
            'id' => $notif->id,
            'status' => NotificationStatus::READ->value,
        ]);
    }

    public function test_user_can_mark_all_as_read()
    {
        $response = $this->actingAs($this->user1)
            ->postJson('/api/v1/notifications/read-all');

        $response->assertOk();

        $unreadCount = Notification::where('user_id', $this->user1->id)
            ->where('status', NotificationStatus::UNREAD->value)
            ->count();

        $this->assertEquals(0, $unreadCount);
    }
}
