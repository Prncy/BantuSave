<?php

namespace App\Enums;

enum LoanRepaymentStatus: string
{
    case PENDING = 'PENDING';
    case PAID = 'PAID';
    case PARTIAL = 'PARTIAL';
    case OVERDUE = 'OVERDUE';
    case WAIVED = 'WAIVED';
}
