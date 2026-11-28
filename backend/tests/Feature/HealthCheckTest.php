<?php

namespace Tests\Feature;

use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class HealthCheckTest extends TestCase
{
    #[Test]
    public function health_endpoint_returns_ok_service_and_200(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'success',
                'data' => [
                    'status',
                    'service',
                    'version',
                    'environment',
                    'timestamp',
                    'database',
                    'provider',
                    'country',
                    'currency',
                ],
            ])
            ->assertJson([
                'success' => true,
                'data' => [
                    'status' => 'ok',
                    'service' => 'BantuSave API',
                    'version' => 'v1',
                    'provider' => 'BantuSave',
                    'country' => 'Zambia',
                ],
            ]);
    }

    #[Test]
    public function health_currency_is_zmw_kwacha(): void
    {
        $response = $this->getJson('/api/v1/health');

        $this->assertSame('ZMW', $response->json('data.currency.code'));
        $this->assertSame('K', $response->json('data.currency.symbol'));
    }
}
