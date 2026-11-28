<?php

namespace App\Enums;

enum LoanStatus: string
{
    case PENDING_APPROVAL = 'PENDING_APPROVAL';
    case APPROVED = 'APPROVED';
    case ACTIVE = 'ACTIVE';
    case REPAID = 'REPAID';
    case DEFAULTED = 'DEFAULTED';
    case REJECTED = 'REJECTED';
    case CANCELLED = 'CANCELLED';
}
