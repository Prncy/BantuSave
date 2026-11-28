<?php

namespace App\Enums;

enum UserRole: string
{
    case MEMBER = 'MEMBER';
    case GROUP_ADMIN = 'GROUP_ADMIN';
    case TREASURER = 'TREASURER';
    case PLATFORM_ADMIN = 'PLATFORM_ADMIN';

    public function label(): string
    {
        return match ($this) {
            self::MEMBER => 'Member',
            self::GROUP_ADMIN => 'Group Leader',
            self::TREASURER => 'Group Leader (legacy)',
            self::PLATFORM_ADMIN => 'Platform Admin',
        };
    }
}
