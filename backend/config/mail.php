<?php

return [
    'mailers' => [
        'log' => [
            'transport' => 'log',
            'channel' => env('MAIL_LOG_CHANNEL'),
        ],
    ],
    'from' => [
        'address' => env('MAIL_FROM_ADDRESS', 'support@bantusave.co.zm'),
        'name' => env('MAIL_FROM_NAME', 'BantuSave'),
    ],
];
