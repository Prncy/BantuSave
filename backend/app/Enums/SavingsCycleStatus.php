<?php

namespace App\Enums;

enum SavingsCycleStatus: string
{
    case NOT_STARTED = 'NOT_STARTED';
    case ACTIVE = 'ACTIVE';
    case COMPLETED = 'COMPLETED';
    case CANCELLED = 'CANCELLED';
}
