<?php

namespace App\Enums;

enum ContributionMethod: string
{
    case CASH = 'CASH';
    case MOBILE_MONEY = 'MOBILE_MONEY';
    case BANK_TRANSFER = 'BANK_TRANSFER';
    case STELLAR = 'STELLAR';
    case OTHER = 'OTHER';
}
