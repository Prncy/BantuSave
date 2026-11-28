<?php

return [
    'defaults' => [
        'broadcaster' => env('BROADCAST_DRIVER', 'log'),
    ],
    'connections' => [
        'log' => [
            'driver' => 'log',
        ],
    ],
];
