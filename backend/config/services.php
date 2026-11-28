<?php

return [
    'stellar' => [
        'network' => env('STELLAR_NETWORK', 'testnet'),
        'horizon_url' => env('STELLAR_HORIZON_URL', 'https://horizon-testnet.stellar.org'),
        'rpc_url' => env('STELLAR_RPC_URL', 'https://soroban-testnet.stellar.org'),
        'issuer_public_key' => env('STELLAR_ISSUER_PUBLIC_KEY'),
        'usdc_asset_code' => env('USDC_ASSET_CODE', 'USDC'),
        'usdc_asset_issuer' => env('USDC_ASSET_ISSUER'),
    ],
    'financial' => [
        'precision' => 15,
        'scale' => 2,
        'default_currency' => 'ZMW',
        'default_currency_symbol' => 'K',
    ],
];
