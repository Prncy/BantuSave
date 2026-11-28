<?php

namespace App\Enums;

enum GroupStatus: string
{
    case ACTIVE = 'ACTIVE';
    case INACTIVE = 'INACTIVE';
    case SUSPENDED = 'SUSPENDED';
    case PENDING_APPROVAL = 'PENDING_APPROVAL';

    public function label(): string
    {
        return match ($this) {
            self::ACTIVE => 'Active',
            self::INACTIVE => 'Inactive',
            self::SUSPENDED => 'Suspended',
            self::PENDING_APPROVAL => 'Pending Approval',
        };
    }
}
