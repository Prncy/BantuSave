<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HealthController extends Controller
{
    /**
     * Health check endpoint for load balancers and uptime monitors.
     *
     * GET /api/v1/health
     *
     * @return JsonResponse
     */
    public function check(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'status' => 'ok',
                'service' => 'BantuSave API',
                'version' => 'v1',
                'environment' => config('app.env'),
                'timestamp' => now()->toIso8601String(),
                'database' => config('database.default'),
                'provider' => config('app.provider'),
                'country' => config('app.country'),
                'currency' => config('app.currency'),
            ],
        ], 200);
    }
}
