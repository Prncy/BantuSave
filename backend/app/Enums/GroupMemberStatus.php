<?php

namespace App\Enums;

enum GroupMemberStatus: string
{
    case ACTIVE = 'ACTIVE';
    case PENDING = 'PENDING';
    case SUSPENDED = 'SUSPENDED';
    case REMOVED = 'REMOVED';
    case LEFT = 'LEFT';
}
