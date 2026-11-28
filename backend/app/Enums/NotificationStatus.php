<?php

namespace App\Enums;

enum NotificationStatus: string
{
    case UNREAD = 'UNREAD';
    case READ = 'READ';
    case DISMISSED = 'DISMISSED';
}
