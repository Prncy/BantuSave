<?php

namespace App\Enums;

enum Frequency: string
{
    case DAILY = 'DAILY';
    case WEEKLY = 'WEEKLY';
    case BIWEEKLY = 'BIWEEKLY';
    case MONTHLY = 'MONTHLY';
    case QUARTERLY = 'QUARTERLY';
    case ANNUALLY = 'ANNUALLY';
}
