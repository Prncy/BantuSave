<?php

namespace App\Enums;

enum ContributionStatus: string
{
    case PENDING = 'PENDING';
    case PAID = 'PAID';
    case OVERDUE = 'OVERDUE';
    case PARTIAL = 'PARTIAL';
    case WAIVED = 'WAIVED';
}
