<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function __construct(protected AuditService $audit)
    {
    }

    /**
     * POST /api/v1/auth/register
     *
     * Creates a new BantuSave user account.
     * NOTE: Full business validation (phone verification, KYC, etc.)
     * to be added in the next development phases.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create([
            'first_name' => $request->string('first_name'),
            'last_name' => $request->string('last_name'),
            'email' => $request->string('email'),
            'phone_number' => $request->string('phone_number'),
            'password' => $request->string('password'),
            'city' => $request->string('city', null),
            'province' => $request->string('province', null),
            'role' => UserRole::MEMBER->value,
            'country' => 'Zambia',
            'is_verified' => false,
            'is_active' => true,
        ]);

        $token = $user->createToken('bantusave-auth-token');

        $this->audit->log(
            action: 'USER_REGISTERED',
            entityType: 'user',
            entityId: $user->id,
            userId: $user->id,
            actor: $user,
        );

        return response()->json([
            'success' => true,
            'message' => 'Account created successfully.',
            'data' => [
                'user' => new UserResource($user),
                'access_token' => $token->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ], 201);
    }

    /**
     * POST /api/v1/auth/login
     *
     * Issues a Sanctum bearer token to a valid user.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $credential = $request->only('email', 'password');

        if (! Auth::attempt($credential)) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        /** @var User $user */
        $user = Auth::user();

        if (! $user->is_active) {
            return $this->error('Your account has been suspended. Please contact support.', 403);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('bantusave-auth-token');

        $this->audit->log(
            action: 'USER_LOGGED_IN',
            entityType: 'user',
            entityId: $user->id,
            userId: $user->id,
            actor: $user,
        );

        return response()->json([
            'success' => true,
            'message' => 'Login successful.',
            'data' => [
                'user' => new UserResource($user),
                'access_token' => $token->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    /**
     * GET /api/v1/auth/me
     *
     * Returns the currently authenticated user.
     */
    public function me(Request $request): JsonResponse
    {
        return $this->success(new UserResource($request->user()));
    }

    /**
     * POST /api/v1/auth/logout
     *
     * Revokes the current Sanctum token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user !== null) {
            $accessToken = $user->currentAccessToken();

            if ($accessToken instanceof PersonalAccessToken) {
                $accessToken->delete();
            } elseif ($plainToken = $request->bearerToken()) {
                PersonalAccessToken::findToken($plainToken)?->delete();
            }
        }

        return $this->success(null, 'Logged out successfully.');
    }
}
