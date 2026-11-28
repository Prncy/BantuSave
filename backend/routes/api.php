<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\ContributionController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\GroupController;
use App\Http\Controllers\Api\V1\GroupGovernanceController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\LoanController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\SavingsController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - BantuSave - Version 1
|--------------------------------------------------------------------------
|
| All routes are versioned under /api/v1/ to allow future breaking changes
| without affecting existing clients.
|
*/

Route::prefix('v1')->name('api.v1.')->group(function () {

    // =====================================================
    // Public / no-auth endpoints
    // =====================================================
    Route::get('/health', [HealthController::class, 'check'])->name('health');

    // Authentication (rate-limited to reduce brute-force attempts)
    Route::prefix('auth')->name('auth.')->middleware('throttle:auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])->name('register');
        Route::post('/login', [AuthController::class, 'login'])->name('login');
    });

    // =====================================================
    // Protected endpoints (Sanctum authenticated)
    // =====================================================
    Route::middleware('auth:sanctum')->group(function () {

        Route::prefix('auth')->name('auth.')->group(function () {
            Route::get('/me', [AuthController::class, 'me'])->name('me');
            Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        });

        // Dashboard (Aggregated live overview)
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // Profile
        Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
        Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');

        // Notifications
        Route::prefix('notifications')->name('notifications.')->group(function () {
            Route::get('/', [NotificationController::class, 'index'])->name('index');
            Route::get('/unread-count', [NotificationController::class, 'unreadCount'])->name('unread-count');
            Route::post('/read-all', [NotificationController::class, 'markAllAsRead'])->name('read-all');
            Route::post('/{notification}/read', [NotificationController::class, 'markAsRead'])->name('read');
        });

        // Groups & Governance
        Route::post('/groups/join', [GroupGovernanceController::class, 'join'])->name('groups.join');
        Route::prefix('groups')->name('groups.')->group(function () {
            Route::get('/', [GroupController::class, 'index'])->name('index');
            Route::post('/', [GroupController::class, 'store'])->name('store');
            Route::get('/{group}', [GroupController::class, 'show'])->name('show');
            Route::put('/{group}', [GroupController::class, 'update'])->name('update');
            Route::post('/{group}/members', [GroupController::class, 'addMember'])->name('members.store');
            Route::get('/{group}/members', [GroupGovernanceController::class, 'getMembers'])->name('members.index');
            Route::put('/{group}/members/{member}', [GroupGovernanceController::class, 'updateMember'])->name('members.update');
            Route::get('/{group}/rules', [GroupGovernanceController::class, 'getRules'])->name('rules.index');
            Route::put('/{group}/rules', [GroupGovernanceController::class, 'updateRules'])->name('rules.update');
            Route::get('/{group}/leadership', [GroupGovernanceController::class, 'getLeadership'])->name('leadership.show');
            Route::get('/{group}/leadership/requests', [GroupGovernanceController::class, 'listLeadershipRequests'])->name('leadership.requests.index');
            Route::post('/{group}/leadership/request', [GroupGovernanceController::class, 'createLeadershipRequest'])->name('leadership.requests.store');
            Route::post('/{group}/leadership/requests/{leadershipRequest}/cancel', [GroupGovernanceController::class, 'cancelLeadershipRequest'])->name('leadership.requests.cancel');
        });

        // Savings
        Route::prefix('savings')->name('savings.')->group(function () {
            Route::get('/', [SavingsController::class, 'index'])->name('index');
        });

        // Contributions
        Route::prefix('contributions')->name('contributions.')->group(function () {
            Route::get('/', [ContributionController::class, 'index'])->name('index');
            Route::post('/', [ContributionController::class, 'store'])->name('store');
        });

        // Loans
        Route::prefix('loans')->name('loans.')->group(function () {
            Route::get('/', [LoanController::class, 'index'])->name('index');
            Route::post('/', [LoanController::class, 'store'])->name('store');
            Route::get('/{loan}', [LoanController::class, 'show'])->name('show');
            Route::post('/{loan}/approve', [LoanController::class, 'approve'])->name('approve');
            Route::post('/{loan}/reject', [LoanController::class, 'reject'])->name('reject');
            Route::post('/{loan}/repay', [LoanController::class, 'repay'])->name('repay');
        });

        // Platform Admin Overview & Management
        Route::prefix('admin')->name('admin.')->middleware('admin')->group(function () {
            Route::get('/overview', [AdminController::class, 'overview'])->name('overview');
            Route::get('/users', [AdminController::class, 'users'])->name('users');
            Route::get('/groups', [AdminController::class, 'groups'])->name('groups');
            Route::get('/transactions', [AdminController::class, 'transactions'])->name('transactions');
            Route::get('/leadership-requests', [AdminController::class, 'leadershipRequests'])->name('leadership-requests.index');
            Route::post('/leadership-requests/{leadershipRequest}/approve', [AdminController::class, 'approveLeadershipRequest'])->name('leadership-requests.approve');
            Route::post('/leadership-requests/{leadershipRequest}/reject', [AdminController::class, 'rejectLeadershipRequest'])->name('leadership-requests.reject');
        });
    });
});
